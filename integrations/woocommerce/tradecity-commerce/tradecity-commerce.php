<?php
/**
 * Plugin Name: TradeCity Commerce
 * Description: Publish a WooCommerce collection and receive reviewed TradeCity orders.
 * Version: 1.2.0
 * Update URI: https://tradecity.app/businesses/tradecity-commerce/
 * Requires PHP: 8.1
 * Requires Plugins: woocommerce
 */
defined('ABSPATH') || exit;
require_once __DIR__.'/catalog.php';
require_once __DIR__.'/settings.php';
require_once __DIR__.'/markets.php';
require_once __DIR__.'/sales.php';
final class TC_Store {
    use TC_Catalog, TC_Settings, TC_Markets, TC_Sales;
    const VERSION='1.2.0';
    static function sandbox() {
        return defined('TRADECITY_CONNECT_SANDBOX') && TRADECITY_CONNECT_SANDBOX === true;
    }
    static function authorised($req) {
        if (strlen(self::key())<40 || (!is_ssl() && !self::sandbox())) return false;
        if ($req->get_method()!=='POST' || !$req->is_json_content_type() || $req->get_query_params() || is_user_logged_in() || !empty($_COOKIE) || strlen($req->get_body())>8192) return false;
        $when = $req->get_header('x-tc-time');
        return ctype_digit((string)$when) && abs(time()-(int)$when)<90 &&
            hash_equals(hash_hmac('sha256',$when.'.'.$req->get_body(),self::key()),(string)$req->get_header('x-tc-signature'));
    }
    private static function fail($code){
        return new WP_Error($code,'Unable to complete checkout.', ['status'=>409]);
    }
    private static function paystack_enabled($gateway){
        return $gateway && $gateway->enabled==='yes' && !$gateway->testmode && !$gateway->split_payment
            && !self::sandbox() && str_starts_with((string)$gateway->secret_key,'sk_live_');
    }
    private static function payment_api($gateway,$reference,$input=null){
        if(!self::paystack_enabled($gateway))return null;
        $request=['timeout'=>9,'redirection'=>0,'sslverify'=>true,
            'headers'=>['Authorization'=>'Bearer '.$gateway->secret_key,'Content-Type'=>'application/json']];
        if($input!==null){
            $request['body']=wp_json_encode($input);
            $result=wp_remote_post('https://api.paystack.co/transaction/initialize',$request);
        }else{
            $result=wp_remote_get('https://api.paystack.co/transaction/verify/'.rawurlencode($reference),$request);
        }
        if(is_wp_error($result)||wp_remote_retrieve_response_code($result)!==200)return null;
        $body=json_decode(wp_remote_retrieve_body($result),true);
        if(($body['status']??false)!==true || ($body['data']['reference']??null)!==$reference)return null;
        return $body['data'];
    }
    private static function begin_payment($order,$gateway){
        $id=$order->get_id();
        $ref='TC-'.bin2hex(random_bytes(16));
        $order->update_meta_data('_tradecity_reference',$ref);
        $order->save();
        $params=['reference'=>$ref,'email'=>$order->get_billing_email(),'currency'=>$order->get_currency(),
            'amount'=>self::paystack_amount($order),'metadata'=>['woo_order_id'=>$id,'source'=>'TradeCity']];
        $channels=apply_filters('wc_paystack_payment_channels',$gateway->payment_channels??[],'paystack',$order);
        if($channels)$params['channels']=array_values((array)$channels);
        $data=self::payment_api($gateway,$ref,$params);
        $code=$data['access_code']??'';
        if(!preg_match('/^[a-zA-Z0-9._=-]{6,160}$/D',$code)){
            // No payment window could be opened. Do not retain a payable order or its reserved stock.
            $order->update_status('cancelled','TradeCity could not initialize Paystack.');
            return self::fail('payment_unavailable');
        }
        set_transient('tc_pay_'.$id,$code,30*MINUTE_IN_SECONDS);
        // Also reconcile when the customer closes the tab during a MoMo approval.
        foreach([75,240,600,1200,1740] as $delay)
            wp_schedule_single_event(time()+$delay,'tc_haven_reconcile',[$id,$delay]);
        return self::receipt($order);
    }
    static function reconcile($id){
        global $wpdb;
        $lock='tc_pay_'.(int)$id;
        if((int)$wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s,0)',$lock))!==1)return;
        try{
            $order=wc_get_order($id);
            if(!$order||$order->get_created_via()!=='tradecity'||$order->get_payment_method()!=='paystack'
                ||!$order->has_status('pending')||!self::supported_paystack($order->get_currency(),$order->get_total()))return;
            $currency=$order->get_currency();
            $ref=$order->get_meta('_tradecity_reference');
            if(!preg_match('/^TC-[0-9a-f]{32}$/D',$ref))return;
            $gateway=WC()->payment_gateways()->payment_gateways()['paystack']??null;
            $txn=self::payment_api($gateway,$ref);
            if(($txn['status']??'')!=='success'||($txn['domain']??'')!=='live'||($txn['currency']??'')!==$currency
                ||($txn['amount']??null)!==self::paystack_amount($order)
                ||strcasecmp($txn['customer']['email']??'',$order->get_billing_email())!==0)return;
            $order=wc_get_order($id);
            if(!$order->has_status('pending')||$order->get_meta('_tradecity_reference')!==$ref
                ||self::paystack_amount($order)!==$txn['amount']||$order->get_currency()!==$currency)return;
            $order->update_meta_data('_paystack_txn_ref',$ref);
            $order->payment_complete($ref);
            delete_transient('tc_pay_'.$id);
        }finally{
            $wpdb->get_var($wpdb->prepare('SELECT RELEASE_LOCK(%s)',$lock));
        }
    }
    private static function receipt($order){
        if(!$order || $order->get_created_via()!=='tradecity')return self::fail('pending');
        $out=['order'=>$order->get_id(),'currency'=>$order->get_currency(),'total'=>self::amount($order->get_total(),$order->get_currency()),
            'method'=>$order->get_payment_method(),'state'=>$order->get_status()];
        if($order->get_payment_method()==='paystack'){
            if($order->has_status('pending')){
                $code=get_transient('tc_pay_'.$order->get_id());
                return $code?($out+['accessCode'=>$code]):self::fail('pending');
            }
            if($order->has_status(['cancelled','failed','refunded']))return self::fail('closed');
            if(!$order->is_paid()||!$order->get_transaction_id()||$order->get_transaction_id()!==$order->get_meta('_tradecity_reference'))return self::fail('pending');
        }
        return $order->has_status(['processing','on-hold','completed'])?$out:self::fail('pending');
    }
    static function handle($req){
        if (!function_exists('WC')) return self::fail('unavailable');
        if (($req->get_json_params()['action']??'')==='catalog'){
            $nonce=$req->get_json_params()['challenge']??'';
            if(!preg_match('/^[a-zA-Z0-9_-]{32}$/D',$nonce))return self::fail('invalid');
            $data=self::catalog($req->get_json_params()['cursor']??'0:0');
            if(is_wp_error($data))return $data;
            if(($req->get_json_params()['cursor']??'0:0')==='0:0'){
                $data['version']=self::VERSION;
                $data['sales']=self::sales($req->get_json_params()['check']??[]);
                $message='release.'.$nonce.'.'.self::VERSION.'.'.wp_json_encode($data['sales'],JSON_UNESCAPED_SLASHES);
                $data['attestation']=hash_hmac('sha256',$message,self::key());
                $policy=$req->get_json_params()['policy']??null;
                if(is_array($policy)&&preg_match('/^\d+\.\d+\.\d+$/D',$policy['latest']??'')){
                    update_option('tc_release_notice',['latest'=>$policy['latest'],'blocked'=>in_array(self::VERSION,$policy['retired']??[],true)],false);
                }
            }
            $data['proof']=hash_hmac('sha256','catalog.'.$nonce,self::key());
            return $data;
        }

        $p=$req->get_json_params();
        // Server calls have no browser session to resume. Discard transient Woo
        // cart data after this request, including delivery fields used for quotes.
        add_action('shutdown',static function(){
            if(WC()->session)WC()->session->destroy_session();
        }, 1);
        if (!in_array($p['action']??'', ['quote','order','status'],true))return self::fail('unavailable');
        $placing=$p['action']!=='quote';
        if (!$placing) return self::run($p,false);
        if (!preg_match('/^[a-f0-9]{64}$/D',$p['attempt']??''))return self::fail('changed');
        // An atomic claim prevents a lost response or double tap creating a second order.
        $key='tc_haven_'. $p['attempt'];
        $fingerprint=hash_hmac('sha256',wp_json_encode($p),self::key());
        // Do not use add_option's upsert. A simultaneous request must never overwrite
        // an existing claim, even if both callers read an empty cache.
        global $wpdb;
        if($p['action']==='status'){
            $row=$wpdb->get_var($wpdb->prepare("SELECT option_value FROM {$wpdb->options} WHERE option_name=%s",$key));
            if(!$row)return self::fail('missing');
            [, $id]=maybe_unserialize($row);
            if(!$id)return self::fail('pending');
            $order=wc_get_order($id);
            if(!$order||!hash_equals((string)$order->get_meta('_tradecity_attempt'),$p['attempt']))return self::fail('pending');
            if($order->has_status('pending')&&$order->get_payment_method()==='paystack')self::reconcile($id);
            return self::receipt(wc_get_order($id));
        }
        $inserted=$wpdb->query($wpdb->prepare(
            "INSERT IGNORE INTO {$wpdb->options} (option_name,option_value,autoload) VALUES (%s,%s,'no')",
            $key, maybe_serialize([$fingerprint,0])
        ));
        if($inserted!==1){
            $row=$wpdb->get_var($wpdb->prepare("SELECT option_value FROM {$wpdb->options} WHERE option_name=%s",$key));
            if(!$row)return self::fail('pending');
            [$original,$id]=maybe_unserialize($row);
            if(!hash_equals($original,$fingerprint))return self::fail('changed');
            return $id?self::receipt(wc_get_order($id)):self::fail('pending');
        }
        $out=self::run($p,true);
        if(is_wp_error($out)){
            if($out->get_error_code()!=='pending')$wpdb->delete($wpdb->options,['option_name'=>$key]);
        } else {
            $wpdb->update($wpdb->options,['option_value'=>maybe_serialize([$fingerprint,$out['order']])],['option_name'=>$key]);
        }
        return $out;
    }
    private static function run($p,$placing){
        if (!did_action('woocommerce_load_cart_from_session')) wc_load_cart();
        if(!is_array($p['lines']??null)||count($p['lines'])>10||count(array_unique(array_column($p['lines'],'sku')))!==count($p['lines'])
            || !in_array($p['destination']['type']??'',['pickup','delivery'],true))return self::fail('unavailable');
        $cart=WC()->cart;
        if (!$cart || !$cart->is_empty())return self::fail('unavailable');
        $dest=$p['destination']??[];
        $pickup=($dest['type']??'')==='pickup';
        $currency=get_woocommerce_currency();
        if(!preg_match('/^[A-Z]{3}$/D',$currency)||($p['currency']??$currency)!==$currency)return self::fail('changed');
        $address=self::destination($dest);
        if(!$address)return self::fail('shipping');
        foreach ($address as $field=>$value) {
            WC()->customer->{"set_shipping_$field"}($value);
            WC()->customer->{"set_billing_$field"}($value);
        }
        WC()->customer->set_calculated_shipping(true);
        $items=[];
        foreach ($p['lines'] as $line){
            $sku=$line['sku'];
            $product=self::resolve($sku);
            $qty=$line['qty']??0;
            if (!is_int($qty)||$qty<1||$qty>20||!$product||!self::visible($product))return self::fail('unavailable');
            // Two variations may draw from the same parent stock.
            $source=$product->get_stock_managed_by_id();
            $required[$source]=($required[$source]??0)+$qty;
            [$state,$eta]=self::stock($product,$required[$source]);
            if($state==='out')return self::fail('unavailable');
            $variation=$product->is_type('variation');
            $key=$variation?$cart->add_to_cart($product->get_parent_id(),$qty,$product->get_id(),$product->get_variation_attributes()):
                $cart->add_to_cart($product->get_id(),$qty);
            if(!$key||$cart->get_cart_item($key)['quantity']!==$qty)return self::fail('unavailable');
            $item=['sku'=>$sku,'qty'=>$qty,'price'=>self::amount(wc_get_price_excluding_tax($product))];
            if($eta)$item['eta']=$eta;
            $items[]=$item;
        }
        if (!$items || count($cart->get_cart())!==count($items) || is_wp_error($cart->check_cart_item_stock()))return self::fail('unavailable');
        $cart->calculate_totals();
        $packages=WC()->shipping()->get_packages();
        if(count($packages)!==1)return self::fail('shipping');
        $rates=array_filter($packages[0]['rates'],static function($r)use($pickup){
            return $pickup?$r->get_method_id()==='local_pickup':self::delivery_method($r->get_method_id());
        });
        if(!$rates)return self::fail('shipping');
        uasort($rates,static fn($a,$b)=>(float)$a->get_cost()<=>(float)$b->get_cost());
        $rate=reset($rates)->get_id();
        WC()->session->set('chosen_shipping_methods',[$rate]);
        $cart->calculate_totals();
        $gateways=WC()->payment_gateways()->get_available_payment_gateways();
        if(get_woocommerce_currency()!==$currency)return self::fail('changed');
        $allowed=self::supported_paystack($currency,$cart->get_total('edit'))&&self::paystack_enabled($gateways['paystack']??null)?['paystack','cod','bacs']:['cod','bacs'];
        $methods=array_values(array_intersect(self::sandbox()?['cheque']:$allowed,array_keys($gateways)));
        if(!$methods)return self::fail('shipping');
        $quote=['currency'=>$currency,'items'=>$items,'rate'=>$rate,'shipping'=>self::amount($cart->get_shipping_total()),
            'serviceFee'=>self::amount($cart->get_total_tax()),
            'total'=>self::amount($cart->get_total('edit')),'methods'=>$methods];
        if(array_sum(array_map(static fn($i)=>$i['price']*$i['qty'],$items))+$quote['shipping']+$quote['serviceFee']!==$quote['total'])return self::fail('changed');
        if(!in_array(reset($rates)->get_method_id(),['flat_rate','local_pickup','free_shipping'],true))
            $quote['service']=self::plain(reset($rates)->get_label(),100);
        $quote['quote']=hash_hmac('sha256',wp_json_encode([$quote,$address]),self::key());
        if(!$placing)return $quote;
        if(!hash_equals($quote['quote'],$p['quote']) || $rate!==$p['rate'] || $quote['total']!==$p['total'] ||
            !in_array($p['method'],$methods,true) || !is_email($p['email']))return self::fail('changed');
        $address+=['first_name'=>sanitize_text_field($p['first']),'last_name'=>sanitize_text_field($p['last'])];
        $data=['payment_method'=>$p['method'],'shipping_method'=>[$rate],'ship_to_different_address'=>true,
            'billing_phone'=>$p['phone'],'billing_email'=>$p['email'],'order_comments'=>'TradeCity'.(self::sandbox()?' sandbox test':'')];
        foreach($address as $field=>$value)$data['billing_'.$field]=$data['shipping_'.$field]=$value;
        $id=WC()->checkout()->create_order($data);
        if(!$id||is_wp_error($id))return self::fail('pending');
        $order=wc_get_order($id);
        if(!$order||$order->get_currency()!==$currency||self::amount($order->get_total())!==$quote['total'])return self::fail('pending');
        $order->update_meta_data('_tradecity_attempt',$p['attempt']);
        $order->set_created_via('tradecity');
        $order->save();
        // create_order already reserved stock via woocommerce_checkout_order_created.
        if($p['method']==='paystack')return self::begin_payment($order,$gateways['paystack']);
        $result=$gateways[$p['method']]->process_payment($id);
        if(($result['result']??'')!=='success')return self::fail('pending');
        return self::receipt(wc_get_order($id));
    }
}
TC_Store::hooks();
add_action('plugins_loaded',static function(){
    if(!class_exists('TC_Haven'))add_action('tc_haven_reconcile',['TC_Store','reconcile']);
});
add_action('rest_api_init',static function(){
    register_rest_route('tradecity/v2','/checkout',['methods'=>'POST','permission_callback'=>['TC_Store','authorised'],'callback'=>['TC_Store','handle']]);
});

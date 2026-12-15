<?php
/**
 * Plugin Name: TradeCity – Nkuto Haven checkout
 * Description: Accepts signed quotes and reviewed Paystack, cash or transfer orders for the Haven shelf.
 * Version: 1.0.0
 */
defined('ABSPATH') || exit;

final class TC_Haven {
    const SLUGS = ['big-jar-500g','nkuto-balance-350g','nkuto-glo-350g','nkuto-tea-tree-and-honey-350g',
        'nkuto-haven-sweet-almond-vitamin-e','nkuto-haven-oil-blends','nkuto-haven-luxe-shimmer',
        'nkuto-haven-lip-therapy-set','nkuto-haven-mini-box','nkuto-haven-box'];
    static function sandbox() {
        return defined('TRADECITY_CONNECT_SANDBOX') && TRADECITY_CONNECT_SANDBOX === true;
    }
    static function authorised($req) {
        if (!defined('TC_HAVEN_KEY') || strlen(TC_HAVEN_KEY)<40 || (!is_ssl() && !self::sandbox())) return false;
        if ($req->get_method()!=='POST' || !$req->is_json_content_type() || $req->get_query_params() || is_user_logged_in() || !empty($_COOKIE) || strlen($req->get_body())>8192) return false;
        $when = $req->get_header('x-tc-time');
        return ctype_digit((string)$when) && abs(time()-(int)$when)<90 &&
            hash_equals(hash_hmac('sha256',$when.'.'.$req->get_body(),TC_HAVEN_KEY),(string)$req->get_header('x-tc-signature'));
    }
    private static function fail($code){
        return new WP_Error($code,'Unable to complete checkout.', ['status'=>409]);
    }
    private static function amount($value){
        return (int)round(100*(float)$value);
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
        $params=['reference'=>$ref,'email'=>$order->get_billing_email(),'currency'=>'GHS',
            'amount'=>self::amount($order->get_total()),'metadata'=>['woo_order_id'=>$id,'source'=>'TradeCity']];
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
                ||!$order->has_status('pending')||$order->get_currency()!=='GHS')return;
            $ref=$order->get_meta('_tradecity_reference');
            if(!preg_match('/^TC-[0-9a-f]{32}$/D',$ref))return;
            $gateway=WC()->payment_gateways()->payment_gateways()['paystack']??null;
            $txn=self::payment_api($gateway,$ref);
            if(($txn['status']??'')!=='success'||($txn['domain']??'')!=='live'||($txn['currency']??'')!=='GHS'
                ||($txn['amount']??null)!==self::amount($order->get_total())
                ||strcasecmp($txn['customer']['email']??'',$order->get_billing_email())!==0)return;
            $order=wc_get_order($id);
            if(!$order->has_status('pending')||$order->get_meta('_tradecity_reference')!==$ref
                ||self::amount($order->get_total())!==$txn['amount']||$order->get_currency()!=='GHS')return;
            $order->update_meta_data('_paystack_txn_ref',$ref);
            $order->payment_complete($ref);
            delete_transient('tc_pay_'.$id);
        }finally{
            $wpdb->get_var($wpdb->prepare('SELECT RELEASE_LOCK(%s)',$lock));
        }
    }
    private static function receipt($order){
        if(!$order || $order->get_created_via()!=='tradecity')return self::fail('pending');
        $out=['order'=>$order->get_id(),'currency'=>$order->get_currency(),'total'=>self::amount($order->get_total()),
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
        if (!function_exists('WC') || get_woocommerce_currency()!=='GHS')return self::fail('unavailable');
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
        $fingerprint=hash_hmac('sha256',wp_json_encode($p),TC_HAVEN_KEY);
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
        $region=$pickup?'AA':($dest['region']??'');
        if(!isset(WC()->countries->get_states('GH')[$region]))return self::fail('shipping');
        $address=['country'=>'GH','state'=>$region,'city'=>$pickup?'Awoshie':sanitize_text_field($dest['city']),
            'address_1'=>$pickup?'Store pickup':sanitize_text_field($dest['address'])];
        foreach ($address as $field=>$value) {
            WC()->customer->{"set_shipping_$field"}($value);
            WC()->customer->{"set_billing_$field"}($value);
        }
        WC()->customer->set_calculated_shipping(true);
        $items=[];
        foreach ($p['lines'] as $line){
            $sku=$line['sku'];
            if (!in_array($sku,self::SLUGS,true) || !is_int($line['qty']) || $line['qty']<1 || $line['qty']>20)return self::fail('unavailable');
            $slug=self::sandbox()?(['big-jar-500g'=>'market-tote','nkuto-balance-350g'=>'desk-tray'][$sku]??''):$sku;
            $post=$slug?get_page_by_path($slug,OBJECT,'product'):null;
            $product=$post?wc_get_product($post->ID):false;
            if(!$product || $post->post_password || $post->post_status!=='publish' || !$product->is_type('simple') ||
                $product->get_catalog_visibility()==='hidden' || !$product->is_purchasable() || !$product->is_in_stock() ||
                !$product->has_enough_stock($line['qty']) || !$cart->add_to_cart($product->get_id(),$line['qty']))return self::fail('unavailable');
            $items[]=['sku'=>$sku,'qty'=>$line['qty'],'price'=>self::amount(wc_get_price_excluding_tax($product))];
        }
        if (!$items || is_wp_error($cart->check_cart_item_stock()))return self::fail('unavailable');
        $cart->calculate_totals();
        $packages=WC()->shipping()->get_packages();
        if(count($packages)!==1)return self::fail('shipping');
        $rates=array_filter($packages[0]['rates'],static function($r)use($pickup){
            return in_array($r->get_method_id(),$pickup?['local_pickup']:['free_shipping','flat_rate'],true);
        });
        if(!$rates)return self::fail('shipping');
        uasort($rates,static fn($a,$b)=>(float)$a->get_cost()<=>(float)$b->get_cost());
        $rate=reset($rates)->get_id();
        WC()->session->set('chosen_shipping_methods',[$rate]);
        $cart->calculate_totals();
        $gateways=WC()->payment_gateways()->get_available_payment_gateways();
        $allowed=self::paystack_enabled($gateways['paystack']??null)?['paystack','cod','bacs']:['cod','bacs'];
        $methods=array_values(array_intersect(self::sandbox()?['cheque']:$allowed,array_keys($gateways)));
        if(!$methods)return self::fail('shipping');
        $quote=['currency'=>'GHS','items'=>$items,'rate'=>$rate,'shipping'=>self::amount($cart->get_shipping_total()),
            'serviceFee'=>self::amount($cart->get_total_tax()),
            'total'=>self::amount($cart->get_total('edit')),'methods'=>$methods];
        if(array_sum(array_map(static fn($i)=>$i['price']*$i['qty'],$items))+$quote['shipping']+$quote['serviceFee']!==$quote['total'])return self::fail('changed');
        $quote['quote']=hash_hmac('sha256',wp_json_encode([$quote,$address]),TC_HAVEN_KEY);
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
        if(!$order||self::amount($order->get_total())!==$quote['total'])return self::fail('pending');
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
add_action('tc_haven_reconcile',['TC_Haven','reconcile']);
add_action('rest_api_init',static function(){
    register_rest_route('tc-haven/v1','/checkout',['methods'=>'POST','permission_callback'=>['TC_Haven','authorised'],'callback'=>['TC_Haven','handle']]);
});

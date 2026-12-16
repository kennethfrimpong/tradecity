<?php
defined('ABSPATH') || exit;

trait TC_Settings {
    static function settings(){
        return (array)get_option('tc_commerce',[]);
    }
    static function key(){
        $s=self::settings();
        if(!empty($s['bridge'])&&defined('TC_HAVEN_KEY'))return TC_HAVEN_KEY;
        if(empty($s['sealed']))return '';
        $data=base64_decode($s['sealed'],true);
        if(!$data||strlen($data)<29)return '';
        return openssl_decrypt(substr($data,28),'aes-256-gcm',hash('sha256',wp_salt('auth'),true),
            OPENSSL_RAW_DATA,substr($data,0,12),substr($data,12,16),$s['slot'])?:'';
    }
    private static function remote($action,$data,$key=''){
        $body=wp_json_encode($data);
        $headers=['Content-Type'=>'application/json','Origin'=>'https://tradecity.app'];
        if($key){
            $headers['x-tc-time']=(string)time();
            $headers['x-tc-signature']=hash_hmac('sha256','event.'.$headers['x-tc-time'].'.'.$body,$key);
        }
        $response=wp_remote_post('https://tradecity.app/api/shops/woo/'.$action,
            ['body'=>$body,'headers'=>$headers,'sslverify'=>true,'redirection'=>0,'timeout'=>5,'limit_response_size'=>2048]);
        if(is_wp_error($response)||wp_remote_retrieve_response_code($response)!==200)return false;
        return json_decode(wp_remote_retrieve_body($response),true);
    }
    static function hooks(){
        add_action('admin_menu',static function(){
            $page=add_submenu_page('woocommerce','TradeCity','TradeCity','manage_woocommerce','tc-commerce',['TC_Store','screen']);
            if($page)add_action('load-'.$page,static function(){
                wp_enqueue_style('tc-store',plugins_url('studio.css',__FILE__),[],'1.2.0');
                wp_enqueue_script('tc-store',plugins_url('studio.js',__FILE__),[],'1.2.0',true);
            });
        });
        add_filter('plugin_action_links_'.plugin_basename(__DIR__.'/tradecity-commerce.php'),static function($links){
            array_unshift($links,'<a href="'.esc_url(admin_url('admin.php?page=tc-commerce')).'">Set up TradeCity</a>');
            return $links;
        });
        add_action('wp_ajax_tc_store_search',['TC_Store','search']);
        foreach(['woocommerce_order_refunded','woocommerce_order_status_changed'] as $action)
            add_action($action,['TC_Store','sale_changed']);
        foreach(['woocommerce_update_product','woocommerce_new_product','woocommerce_update_product_variation',
            'woocommerce_product_set_stock','woocommerce_variation_set_stock','woocommerce_product_set_stock_status',
            'woocommerce_variation_set_stock_status','woocommerce_delete_product','woocommerce_delete_product_variation'] as $hook)
            add_action($hook,['TC_Store','dirty']);
        add_action('transition_post_status',static function($new,$old,$post){
            if($new!==$old&&in_array($post->post_type,['product','product_variation'],true))self::dirty();
        },10,3);
        add_action('tc_commerce_notify',['TC_Store','notify']);
    }
    static function dirty(){
        static $queued=false;
        if($queued||!self::key())return;
        $queued=true;
        update_option('tc_catalog_revision',wp_generate_uuid4(),false);
        // No remote request on a merchant product save, order or inventory transaction.
        if(!wp_next_scheduled('tc_commerce_notify'))wp_schedule_single_event(time()+2,'tc_commerce_notify');
    }
    static function notify(){
        $key=self::key();
        if(!$key||self::sandbox())return false;
        $r=self::remote('event',['slot'=>self::settings()['slot'],'event'=>bin2hex(random_bytes(16))],$key);
        update_option('tc_commerce_event',!empty($r['ok'])?'Delivered':'Retry via periodic refresh',false);
        return !empty($r['ok']);
    }
    private static function summary($id){
        $p=wc_get_product($id);
        if(!$p||$p->get_status()!=='publish'||!$p->is_type(['simple','variable','variation']))return null;
        $parent=$p->is_type('variation')?wc_get_product($p->get_parent_id()):$p;
        if(!$parent||$parent->get_status()!=='publish'||$parent->get_catalog_visibility()==='hidden'||
            get_post_field('post_password',$parent->get_id())||get_post_field('post_password',$id)||
            $p->is_virtual()||$p->is_downloadable()||$p->get_price()===''||
            ($p->is_type('variation')&&in_array('',$p->get_variation_attributes(),true)))return null;
        return ['id'=>(int)$id,'name'=>self::plain($p->get_name(),140),'type'=>$p->get_type(),
            'image'=>wp_get_attachment_image_url($p->get_image_id(),'thumbnail')?:'',
            'stock'=>$p->get_stock_status(),'price'=>get_woocommerce_currency().' '.wc_format_localized_price($p->get_price())];
    }
    static function search(){
        if(!current_user_can('manage_woocommerce'))wp_send_json_error(null,403);
        check_ajax_referer('tc_store_search','nonce');
        $q=mb_substr(sanitize_text_field(wp_unslash($_POST['q']??'')),0,100);
        $page=max(1,min(10000,absint($_POST['page_no']??1)));
        $filter=[];
        if(isset($_POST['chosen'])){
            $ids=array_filter(wp_parse_id_list(wp_unslash($_POST['chosen'])));
            if(!$ids)wp_send_json_success(['rows'=>[],'more'=>false]);
            $filter['post__in']=array_values($ids);
        }
        $query=new WP_Query($filter+['post_type'=>['product','product_variation'],'post_status'=>'publish','has_password'=>false,
            's'=>$q,'orderby'=>'ID','order'=>'DESC','fields'=>'ids','posts_per_page'=>12,'paged'=>$page]);
        wp_send_json_success(['rows'=>array_values(array_filter(array_map([self::class,'summary'],$query->posts))),
            'more'=>$page<$query->max_num_pages]);
    }
    private static function save($input,$s){
        if(isset($input['disconnect'])){
            if(!empty($s['bridge'])||empty($input['confirm_disconnect']))throw new InvalidArgumentException('Confirm removal before disconnecting.');
            if(self::key()&&!self::sandbox()){
                $reply=self::remote('event',['slot'=>$s['slot'],'event'=>bin2hex(random_bytes(16)),'disconnect'=>true],self::key());
                if(empty($reply['ok']))throw new InvalidArgumentException('Could not confirm removal. Retry or ask TradeCity to revoke this connection.');
            }
            delete_option('tc_commerce');delete_option('tc_commerce_last');delete_option('tc_commerce_event');
            wp_clear_scheduled_hook('tc_commerce_notify');
            return 'Store disconnected. Existing WooCommerce orders are unchanged.';
        }
        if(isset($input['sync'])){
            if(!self::notify())throw new InvalidArgumentException('Refresh could not start. Check the connection and try again.');
            return 'Refresh requested. Check Studio for the result.';
        }
        if(isset($input['pair'])){
            if(self::key()||!empty($s['bridge'])||self::sandbox()||!is_ssl()||!get_option('permalink_structure')||
                untrailingslashit(rest_url('tradecity/v2/checkout'))!==home_url('/wp-json/tradecity/v2/checkout')||
                wp_parse_url(home_url(),PHP_URL_PATH)&&trim(wp_parse_url(home_url(),PHP_URL_PATH),'/'))
                throw new InvalidArgumentException('Use HTTPS, a root WordPress site and non-plain permalinks to connect.');
            $code=trim($input['code']??'');
            if(!preg_match('/^[A-Za-z0-9_-]{43}$/D',$code))throw new InvalidArgumentException('Paste the full 43-character pairing code from Studio.');
            $secret=bin2hex(random_bytes(32));
            $result=self::remote('pair',['host'=>wp_parse_url(home_url(),PHP_URL_HOST),'code'=>$code,'secret'=>$secret]);
            if(empty($result['slot']))throw new InvalidArgumentException('Pairing failed. Check the approved domain and try a new code from Studio.');
            $s['slot']=$result['slot'];
            $iv=random_bytes(12);
            $cipher=openssl_encrypt($secret,'aes-256-gcm',hash('sha256',wp_salt('auth'),true),OPENSSL_RAW_DATA,$iv,$tag,$s['slot']);
            if(!$cipher)throw new InvalidArgumentException('Could not secure credentials. Ask TradeCity to revoke the connection.');
            $s['sealed']=base64_encode($iv.$tag.$cipher);
            $s+=['auto'=>false,'ids'=>[],'models'=>[],'shelves'=>[],'categories'=>[],'eta'=>''];
            update_option('tc_commerce',$s,false);
            self::dirty();
            return 'Store paired. Choose your products below before requesting publication.';
        }
        $draft=json_decode($input['collection']??'',true);
        if(!is_array($draft)||!is_array($draft['items']??null)||!is_array($draft['ids']??null)||
            !in_array($input['scope']??'',['all','manual','category'],true))throw new InvalidArgumentException('Reload this page and try again.');
        $s['auto']=$input['scope']!=='manual';
        $s['categories']=$input['scope']==='category'?array_values(array_filter(wp_parse_id_list($input['categories']??[]))):[];
        if($input['scope']==='category'&&!$s['categories'])throw new InvalidArgumentException('Choose at least one category.');
        $s['ids']=array_values(array_filter(wp_parse_id_list($draft['ids'])));
        if(!$s['auto']&&!$s['ids']&&empty($input['empty']))throw new InvalidArgumentException('Choose a product or confirm that the collection should be empty.');
        $s['eta']=isset($input['allow'])?mb_substr(sanitize_text_field($input['eta']??''),0,100):'';
        if(isset($input['allow'])&&!$s['eta'])throw new InvalidArgumentException('Enter a dispatch estimate for backorders.');
        $s['models']=$s['shelves']=[];
        foreach($draft['items'] as $id=>$row){
            if(!ctype_digit((string)$id)||!in_array($row['form']??'',['photo','jar','bottle','box','pouch'],true)||
                !is_int($row['shelf']??null)||$row['shelf']<0||$row['shelf']>10)throw new InvalidArgumentException('Check packaging and shelf settings.');
            if($row['shelf']&&in_array($row['shelf'],$s['shelves'],true))throw new InvalidArgumentException('Choose a different featured position for each item.');
            $s['shelves'][$id]=$row['shelf'];$s['models'][$id]=$row['form'];
        }
        update_option('tc_commerce',$s,false);self::dirty();
        return self::key()?'Collection saved. Changes are queued for sync.':'Draft saved on this site. Pair your store to share the selection.';
    }
    static function screen(){
        if(!current_user_can('manage_woocommerce'))wp_die('Forbidden');
        if(!function_exists('WC')){echo '<p>Activate WooCommerce before setting up your store.</p>';return;}
        $s=self::settings();$message='';$issue=false;
        if($_SERVER['REQUEST_METHOD']==='POST'){
            check_admin_referer('tc_commerce_settings');
            try{$message=self::save(wp_unslash($_POST),$s);}
            catch(InvalidArgumentException $e){$message=$e->getMessage();$issue=true;}
            $s=self::settings();
        }
        $connected=(bool)self::key();
        $items=[];
        foreach($s['models']??[] as $id=>$form)$items[$id]=['form'=>$form,'shelf'=>$s['shelves'][$id]??0];
        $draft=['ids'=>array_values($s['ids']??[]),'items'=>(object)$items];
        $categories=get_terms(['taxonomy'=>'product_cat','hide_empty'=>false]);
        $scope=empty($s['auto'])?'manual':(empty($s['categories'])?'all':'category');
        $last=get_option('tc_commerce_last');
        $host=wp_parse_url(home_url(),PHP_URL_HOST);
        $url='https://tradecity.app/businesses/?woocommerce='.rawurlencode($host).'#woocommerce';
        $ready=is_ssl()&&get_option('permalink_structure')&&untrailingslashit(rest_url('tradecity/v2/checkout'))===home_url('/wp-json/tradecity/v2/checkout')&&!trim((string)wp_parse_url(home_url(),PHP_URL_PATH),'/');
        $methods=self::checkout_methods();
        require __DIR__.'/studio.php';
    }
    private static function checkout_methods(){
        $methods=[];
        foreach(WC()->payment_gateways()->payment_gateways() as $g){
            if($g->enabled!=='yes')continue;
            if(in_array($g->id,['cod','bacs'],true)||($g->id==='paystack'&&self::paystack_enabled($g)&&
                self::supported_paystack(get_woocommerce_currency(),1000))||($g->id==='cheque'&&self::sandbox()))$methods[]=$g->get_method_title();
        }
        return $methods;
    }
}

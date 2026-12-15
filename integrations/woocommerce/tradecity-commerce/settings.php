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
            add_submenu_page('woocommerce','TradeCity','TradeCity','manage_woocommerce','tc-commerce',['TC_Store','screen']);
        });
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
        // No remote request on a merchant product save, order or inventory transaction.
        if(!wp_next_scheduled('tc_commerce_notify'))wp_schedule_single_event(time()+2,'tc_commerce_notify');
    }
    static function notify(){
        $key=self::key();
        if(!$key||self::sandbox())return;
        $r=self::remote('event',['slot'=>self::settings()['slot'],'event'=>bin2hex(random_bytes(16))],$key);
        update_option('tc_commerce_event',!empty($r['ok'])?'Delivered':'Retry via periodic refresh',false);
    }
    static function screen(){
        if(!current_user_can('manage_woocommerce'))wp_die('Forbidden');
        $s=self::settings();
        if($_SERVER['REQUEST_METHOD']==='POST'){
            check_admin_referer('tc_commerce_settings');
            $input=wp_unslash($_POST);
            if(isset($input['disconnect'])){
                if(!empty($s['bridge']))wp_die('Use the managed migration rollback.');
                if(self::key())self::remote('event',['slot'=>$s['slot'],'event'=>bin2hex(random_bytes(16)),'disconnect'=>true],self::key());
                delete_option('tc_commerce');
                wp_clear_scheduled_hook('tc_commerce_notify');
                $s=[];
            }else{
                $s['auto']=isset($input['auto']);
                foreach(['ids','categories'] as $field){
                    $value=trim($input[$field]??'');
                    if($value!==''&&!preg_match('/^[1-9]\d*(?:\s*,\s*[1-9]\d*)*$/D',$value))wp_die('Enter comma-separated numeric IDs.');
                    $s[$field]=wp_parse_id_list($value);
                }
                if(!$s['auto']&&!$s['ids'])wp_die('Select products or enable automatic publishing.');
                $s['eta']=isset($input['allow'])?mb_substr(sanitize_text_field($input['eta']??''),0,100):'';
                if(isset($input['allow'])&&!$s['eta'])wp_die('Enter a dispatch estimate for backorders.');
                $s['models']=$s['shelves']=[];
                foreach(preg_split('/\R/',trim($input['display']??'')) as $line){
                    if(trim($line)==='')continue;
                    if(!preg_match('/^([1-9]\d*)\s+(photo|jar|bottle|box|pouch)\s+([0-9]|10)$/D',trim($line),$m))wp_die('Check the shelf format.');
                    if((int)$m[3]&&in_array((int)$m[3],$s['shelves'],true))wp_die('Each featured shelf needs a unique position.');
                    $s['models'][(int)$m[1]]=$m[2];
                    $s['shelves'][(int)$m[1]]=(int)$m[3];
                }
                if(!empty($input['code'])){
                    if(self::sandbox()||!is_ssl()||!empty($s['bridge']))wp_die('Pair only from an approved HTTPS shop.');
                    $secret=bin2hex(random_bytes(32));
                    $result=self::remote('pair',['host'=>wp_parse_url(home_url(),PHP_URL_HOST),'code'=>trim($input['code']),'secret'=>$secret]);
                    if(empty($result['slot']))wp_die('Pairing failed. Check the site address and request a fresh code.');
                    $s['slot']=$result['slot'];
                    $iv=random_bytes(12);
                    $cipher=openssl_encrypt($secret,'aes-256-gcm',hash('sha256',wp_salt('auth'),true),OPENSSL_RAW_DATA,$iv,$tag,$s['slot']);
                    if(!$cipher)wp_die('Could not secure credentials. Revoke the connection in Studio.');
                    $s['sealed']=base64_encode($iv.$tag.$cipher);
                }
                update_option('tc_commerce',$s,false);
                self::dirty();
            }
            echo '<div class="notice notice-success"><p>Settings saved.</p></div>';
        }
        $last=get_option('tc_commerce_last');
        echo '<div class="wrap"><h1>TradeCity Commerce</h1><p>'.esc_html(self::key()?'Connected to '.$s['slot']:'Disconnected').
            ' · Last catalog read '.esc_html($last?wp_date('M j, H:i',$last):'never').' · Notifications '.esc_html(get_option('tc_commerce_event','pending')).'</p><form method="post">';
        wp_nonce_field('tc_commerce_settings');
        if(empty($s['bridge']))echo '<p><label>One-time Studio code <input type="password" name="code" autocomplete="off"></label> Leave blank to keep the current connection.</p>';
        echo '<p><label><input type="checkbox" name="auto" '.checked(!empty($s['auto']),true,false).'> Automatically publish eligible products, including new arrivals</label></p>';
        foreach(['ids'=>'Product IDs when automatic publishing is off','categories'=>'Restrict to category IDs (optional)'] as $field=>$label)
            echo '<p><label>'.esc_html($label).' <input name="'.esc_attr($field).'" value="'.esc_attr(implode(',',$s[$field]??[])).'"></label></p>';
        echo '<p>Up to 200 published physical items including variations. Hidden, protected and incomplete options are excluded.</p>';
        echo '<p><label><input type="checkbox" name="allow" '.checked(!empty($s['eta']),true,false).'> Offer WooCommerce backorders</label> <label>Dispatch estimate <input name="eta" maxlength="100" value="'.esc_attr($s['eta']??'').'"></label></p>';
        $lines=[];
        foreach($s['models']??[] as $id=>$model)$lines[]=$id.' '.$model.' '.($s['shelves'][$id]??0);
        echo '<label>Featured collection positions and packaging<br>One per line, e.g. 32 jar 1. Use photo, jar, bottle, box or pouch and 0 for arrivals or 1–10 for a featured position.<br><textarea rows="8" cols="42" name="display">'.esc_textarea(implode("\n",$lines)).'</textarea></label>';
        submit_button('Save collection');
        if(self::key()&&empty($s['bridge']))submit_button('Disconnect','secondary','disconnect');
        echo '</form></div>';
    }
}

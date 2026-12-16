<?php
if(PHP_SAPI!=='cli')exit(1);
define('DISABLE_WP_CRON',true);
$_SERVER['HTTP_HOST']='127.0.0.1:18491';
$_SERVER['REQUEST_URI']='/';
require 'wp-load.php';
if(!defined('TRADECITY_CONNECT_SANDBOX')||TRADECITY_CONNECT_SANDBOX!==true||!TC_Store::sandbox())exit(2);
add_filter('pre_wp_mail','__return_true');
add_filter('pre_http_request',static fn()=>new WP_Error('offline'));
add_filter('pre_option_tc_commerce',static fn()=>['auto'=>true]);
add_filter('pre_update_option_tc_commerce_last',static fn($new,$old)=>$old,10,2);
$created=[];
try{
    for($i=0;$i<206;$i++){
        $p=new WC_Product_Simple();
        $p->set_name('TradeCity temporary batch '.$i);
        $p->set_status('publish');
        $p->set_regular_price('24.99');
        $created[]=$p->save();
    }
    $cursor='0:0';$seen=[];$pages=0;
    do{
        $data=TC_Store::catalog($cursor);
        if(is_wp_error($data)||++$pages>10||count($data['products'])>48)throw new Exception('Page failed');
        foreach($data['products'] as $row){
            if(isset($seen[$row['sku']]))throw new Exception('Repeated item');
            $seen[$row['sku']]=true;
        }
        $cursor=$data['next'];
    }while($cursor);
    foreach($created as $id)if(!isset($seen['wc-'.$id]))throw new Exception('Product skipped');
    echo 'PASS '.count($seen).' unique items, '.$pages.' pages'.PHP_EOL;
}finally{
    foreach($created as $id)wc_get_product($id)->delete(true);
    echo 'Temporary items removed: '.count($created).PHP_EOL;
}

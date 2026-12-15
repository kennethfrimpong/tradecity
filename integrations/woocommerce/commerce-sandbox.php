<?php
// Run only in the local WordPress test container, from the WordPress root.
if(PHP_SAPI!=='cli')exit(1);
define('DISABLE_WP_CRON',true);
define('TC_HAVEN_KEY',bin2hex(random_bytes(32)));
$_SERVER['HTTP_HOST']='127.0.0.1:18491';
$_SERVER['REQUEST_URI']='/';
require 'wp-load.php';
if(!defined('TRADECITY_CONNECT_SANDBOX')||TRADECITY_CONNECT_SANDBOX!==true||!TC_Store::sandbox())exit(2);
add_filter('pre_wp_mail','__return_true');
add_filter('pre_http_request',static fn()=>new WP_Error('offline'));
$s=['bridge'=>true,'slot'=>'sandbox','auto'=>true,'aliases'=>[ 'big-jar-500g'=>10 ]];
add_filter('pre_option_tc_commerce',static function()use(&$s){return $s;});
function ok($cond,$name){
    if(!$cond)throw new Exception('Failed '.$name);
    echo 'PASS '.$name.PHP_EOL;
}
function tc_test($data,$auth=false){
    if(WC()->cart)WC()->cart->empty_cart();
    $_COOKIE=[];
    $r=new WP_REST_Request('POST','/tradecity/v2/checkout');
    $r->set_header('Content-Type','application/json');
    if($data['action']==='catalog')$data['challenge']=str_repeat('a',32);
    $body=wp_json_encode($data);
    $r->set_body($body);
    foreach([time()-200,time()] as $now){
        $r->set_header('x-tc-time',(string)$now);
        $r->set_header('x-tc-signature',hash_hmac('sha256',$now.'.'.$body,TC_HAVEN_KEY));
        if($auth)ok(TC_Store::authorised($r)===($now>time()-90),'signature window');
    }
    if($auth){
        $r->set_body($body.' ');ok(!TC_Store::authorised($r),'body integrity');$r->set_body($body);
    }
    return rest_do_request($r)->get_data();
}
function products(){
    $res=tc_test(['action'=>'catalog']);
    return array_column($res['products'],'state','sku');
}
function tc_quote($sku,$qty=1){
    return ['action'=>'quote','lines'=>[['sku'=>$sku,'qty'=>$qty]],'destination'=>['type'=>'delivery','region'=>'AA','city'=>'Accra','address'=>'Sandbox']];
}
function tc_submit($input,$quote){
    return ['action'=>'order','quote'=>$quote['quote'],'total'=>$quote['total'],'rate'=>$quote['rate'],'method'=>'cheque',
        'attempt'=>bin2hex(random_bytes(32)),'email'=>'sandbox@example.test','phone'=>'0200000000','first'=>'Test','last'=>'Order']+$input;
}
$before=get_option('tc_commerce_last');
$fixture=null;$order=null;$claim=null;
try{
    $out=tc_test(['action'=>'catalog'],true);
    ok(hash_equals(hash_hmac('sha256','catalog.'.str_repeat('a',32),TC_HAVEN_KEY),$out['proof']),'merchant key proof');
    ok($out['sandbox']&&count($out['products'])>=7,'catalog');
    ok(products()['wc-28']==='out'&&products()['wc-26']==='low','variation availability');
    $q=tc_test(tc_quote('big-jar-500g'));
    ok(($q['total']??0)===6000&&$q['methods']===['cheque'],'preserved product identity and shipping');
    ok((tc_test(tc_quote('wc-10'))['code']??'')==='unavailable','no alias duplicates');
    ok(isset(tc_test(tc_quote('wc-14'))['quote']),'specific variation');
    ok((tc_test(tc_quote('wc-28'))['code']??'')==='unavailable','unavailable variation');
    $fixture=new WC_Product_Simple();
    $fixture->set_name('TradeCity temporary integration check');
    $fixture->set_regular_price('20');
    $fixture->set_manage_stock(true);
    $fixture->set_stock_quantity(2);
    $fixture->set_status('publish');
    $id=$fixture->save();$sku='wc-'.$id;
    ok(isset(products()[$sku]),'new arrival');
    $s['auto']=false;$s['ids']=[10];
    ok(!isset(products()[$sku])&&isset(products()['big-jar-500g'])&&isset(tc_test(tc_quote($sku))['code']),'manual listing and cart policy');
    $s['auto']=true;$s['categories']=[999999];
    ok(!isset(products()[$sku]),'category filter');unset($s['categories']);
    $input=tc_quote($sku);
    $quote=tc_test($input);$old=tc_submit($input,$quote);
    $fixture->set_regular_price('25');$fixture->save();
    ok((tc_test($old)['code']??'')==='changed','price change requires review');
    $fixture->set_stock_quantity(0);$fixture->save();
    ok(products()[$sku]==='out'&&isset(tc_test($input)['code']),'sold out');
    $fixture->set_backorders('notify');$fixture->save();
    ok(products()[$sku]==='out'&&isset(tc_test($input)['code']),'backorders off');
    $s['eta']='Ships in 2 weeks';
    ok(products()[$sku]==='backorder'&&tc_test($input)['items'][0]['eta']===$s['eta'],'explicit backorder estimate');
    $fixture->set_backorders('no');$fixture->set_stock_quantity(8);$fixture->save();
    ok(products()[$sku]==='in','restocked');
    $fixture->set_catalog_visibility('hidden');$fixture->save();
    ok(!isset(products()[$sku])&&isset(tc_test($input)['code']),'hidden products disappear');
    $fixture->set_catalog_visibility('visible');$fixture->save();
    $purchase=tc_submit($input,tc_test($input));
    $claim='tc_haven_'.$purchase['attempt'];
    $receipt=tc_test($purchase);
    ok(isset($receipt['order'])&&$receipt['total']===4000,'test checkout');
    $order=wc_get_order($receipt['order']);
    ok(tc_test($purchase)===$receipt,'idempotent replay');
    ok(tc_test(['action'=>'status','attempt'=>$purchase['attempt']])===$receipt,'payment status recovery');
    ok((tc_test(['first'=>'Different']+$purchase)['code']??'')==='changed','changed retry rejected');
    $order->update_status('cancelled');
    ok(wc_get_product($id)->get_stock_quantity()===8,'cancel and restore inventory');
    $fixture->delete(true);
    ok(!isset(products()[$sku]),'deleted product removed');
}finally{
    if($order){if(!$order->has_status('cancelled'))$order->update_status('cancelled');$order->delete(true);}
    if($claim)delete_option($claim);
    if($fixture&&$fixture->get_id())$fixture->delete(true);
    if($before===false)delete_option('tc_commerce_last');else update_option('tc_commerce_last',$before,false);
}

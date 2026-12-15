#!/bin/sh
# Run only inside the isolated WooCommerce fixture. No orders, mail or persistent rate changes.
set -eu
cd "$(dirname "$0")"
{
cat <<'PHP'
<?php
define('DISABLE_WP_CRON',true);
define('TC_HAVEN_KEY',bin2hex(random_bytes(32)));
$_SERVER['HTTP_HOST']='127.0.0.1:18491';
$_SERVER['REQUEST_URI']='/';
require '/var/www/html/wp-load.php';
if(!defined('TRADECITY_CONNECT_SANDBOX') || TRADECITY_CONNECT_SANDBOX!==true)throw new Exception('Expected WooCommerce test site');
add_filter('pre_wp_mail','__return_true');
PHP
sed '1d' nkuto-checkout/nkuto-checkout.php
cat <<'PHP'
function check_haven($value,$message){
    if(!$value)throw new Exception($message);
}
function quote_haven($destination,$qty=1){
    $_COOKIE=[];
    if(WC()->cart)WC()->cart->empty_cart();
    $req=new WP_REST_Request('POST','/tc-haven/v1/checkout');
    $body=wp_json_encode(['action'=>'quote','destination'=>$destination,'lines'=>[['sku'=>'big-jar-500g','qty'=>$qty]]]);
    $req->set_body($body);
    $req->set_header('Content-Type','application/json');
    check_haven(!TC_Haven::authorised($req),'Missing signature');
    foreach([time()-300,time()] as $when){
        $req->set_header('x-tc-time',(string)$when);
        $req->set_header('x-tc-signature',hash_hmac('sha256',$when.'.'.$body,TC_HAVEN_KEY));
        check_haven(TC_Haven::authorised($req)===($when>time()-90),'Signature window');
    }
    $req->set_body($body.' ');
    check_haven(!TC_Haven::authorised($req),'Changed body');
    $req->set_body($body);
    return rest_do_request($req)->get_data();
}
// Offer a test pickup and a free delivery tier for this process only.
add_filter('woocommerce_package_rates',static function($rates,$package){
    if($package['destination']['state']==='AA'){
        $rates['local_pickup:9']=new WC_Shipping_Rate('local_pickup:9','Test collection',0,[],'local_pickup',9);
    }
    if($package['contents_cost']>=90){
        $rates['free_shipping:2']=new WC_Shipping_Rate('free_shipping:2','Test free delivery',0,[],'free_shipping',2);
    }
    return $rates;
},100,2);
$delivery=['type'=>'delivery','region'=>'AA','address'=>'QA only','city'=>'Accra'];
foreach([[$delivery,1,'flat_rate:1',6000],[['type'=>'pickup'],1,'local_pickup:9',4500],[$delivery,2,'free_shipping:2',9000]] as [$to,$n,$rate,$total]){
    $q=quote_haven($to,$n);
    check_haven(($q['rate']??'')===$rate&&$q['total']===$total&&$q['methods']===['cheque'],'Check '.$rate.' '.wp_json_encode($q));
    echo $rate.' '.$total.' pesewas OK'.PHP_EOL;
}
check_haven(quote_haven(['region'=>'XX']+$delivery)['code']==='shipping','Unsupported region');
echo 'Signed quotes and invalid region checks passed'.PHP_EOL;
PHP
} | ssh onerun 'docker exec -i -w /var/www/html tradecity-woo-test-wordpress-1 php'

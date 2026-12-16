<?php
// Offline contract test. No WordPress boot, credentials, network or real orders.
if(PHP_SAPI!=='cli'||defined('ABSPATH'))exit;
define('ABSPATH',__DIR__);
define('MINUTE_IN_SECONDS',60);
function add_action(...$args){}
function add_filter(...$args){}
function plugin_basename($name){return basename($name);}
function apply_filters($hook,$value,...$args){return $value;}
function wp_json_encode($x){return json_encode($x);}
function is_wp_error($x){return false;}
function wp_remote_retrieve_response_code($x){return 200;}
function wp_remote_retrieve_body($x){return json_encode(['status'=>true,'data'=>$x]);}
function wp_remote_post($url,$options){
    $in=json_decode($options['body'],true);
    check($in['currency']==='GHS'&&$in['amount']===12050&&$in['email']==='buyer@example.test','initialize data');
    check($options['sslverify']&&$options['redirection']===0,'secure request');
    return ['reference'=>$in['reference'],'access_code'=>'fixture-001'];
}
function wp_remote_get($url,$options){global $payment;return $payment;}
function set_transient($name,$value,$ttl){global $access;$access=$value;}
function get_transient($name){global $access;return $access;}
function delete_transient($name){global $access;$access=null;}
function wp_schedule_single_event(...$args){}
function wc_get_order($id){global $order;return $order;}
function WC(){global $shop;return $shop;}
function check($value,$label){if(!$value)throw new Exception($label);}
$wpdb=new class{
    function prepare($q,...$params){return $q;}
    function get_var($q){return 1;}
};
$shop=new class{
    function payment_gateways(){global $shop,$gateway;return $this===$shop?new class{
        function payment_gateways(){global $gateway;return ['paystack'=>$gateway];}
    }:null;}
};
$order=new class{
    public array $meta=[];
    public int $paid=0;
    function get_id(){return 3;}
    function get_billing_email(){return 'buyer@example.test';}
    function get_total(){return '120.50';}
    function update_meta_data($name,$value){$this->meta[$name]=$value;}
    function get_meta($name){return $this->meta[$name]??'';}
    function save(){}
    function get_payment_method(){return 'paystack';}
    function get_currency(){return 'GHS';}
    function get_created_via(){return 'tradecity';}
    function get_status(){return $this->paid?'processing':'pending';}
    function has_status($s){return in_array($this->get_status(),(array)$s,true);}
    function payment_complete($r){$this->paid++;}
};
$gateway=(object)['enabled'=>'yes','testmode'=>false,'split_payment'=>false,'secret_key'=>'sk_live_'.'fixture'];
if(in_array('--universal',$argv,true)){
    require __DIR__.'/tradecity-commerce/tradecity-commerce.php';
    class_alias('TC_Store','TC_Haven');
}else require __DIR__.'/nkuto-checkout/nkuto-checkout.php';
$start=new ReflectionMethod('TC_Haven','begin_payment');
$r=$start->invoke(null,$order,$gateway);
check($r['state']==='pending'&&$r['accessCode']==='fixture-001','start');
$verified=['status'=>'success','domain'=>'live','currency'=>'GHS','amount'=>12050,
    'reference'=>$order->get_meta('_tradecity_reference'),'customer'=>['email'=>'buyer@example.test']];
foreach([['status'=>'pending'],['status'=>'failed'],['domain'=>'test'],['currency'=>'USD'],['amount'=>12000],
    ['reference'=>'different'],['customer'=>['email'=>'other@example.test']]] as $change){
    $payment=$change+$verified;
    TC_Haven::reconcile(3);
    check(!$order->paid,'mismatch');
}
$payment=$verified;
TC_Haven::reconcile(3);
TC_Haven::reconcile(3);
check($order->paid===1&&!$access,'exactly once');
echo "Paystack fixture passed, including seven mismatches and duplicate verification.\n";

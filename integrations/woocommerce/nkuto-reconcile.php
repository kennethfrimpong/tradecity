<?php
// CLI only, outside the web root. Run via the merchant PHP container as www-data.
if(PHP_SAPI!=='cli' || defined('ABSPATH'))exit(1);
define('DISABLE_WP_CRON',true);
$_SERVER['HTTP_HOST']='nkutohaven.com';
$_SERVER['HTTPS']='on';
$_SERVER['REQUEST_URI']='/';
require '/var/www/nkutohaven.com/wp-load.php';
$handler=class_exists('TC_Store')?'TC_Store':'TC_Haven';
if(!class_exists($handler)||$handler::sandbox())exit(1);
$count=0;
foreach(wp_get_ready_cron_jobs() as $when=>$events){
    foreach(($events['tc_haven_reconcile']??[]) as $event){
        $id=$event['args'][0]??0;
        if(!is_int($id)||$id<1)continue;
        $handler::reconcile($id);
        wp_unschedule_event($when,'tc_haven_reconcile',$event['args']);
        if(++$count>=12)break 2;
    }
}
if(class_exists('TC_Store')){
    $due=wp_next_scheduled('tc_commerce_notify');
    if($due && $due<=time() && wp_unschedule_event($due,'tc_commerce_notify',[]))TC_Store::notify();
}
echo "TradeCity reconciliation events processed: ".$count.PHP_EOL;

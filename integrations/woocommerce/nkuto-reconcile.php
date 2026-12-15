<?php
// CLI only, outside the web root. Run via the merchant PHP container as www-data.
if(PHP_SAPI!=='cli' || defined('ABSPATH'))exit(1);
define('DISABLE_WP_CRON',true);
$_SERVER['HTTP_HOST']='nkutohaven.com';
$_SERVER['HTTPS']='on';
$_SERVER['REQUEST_URI']='/';
require '/var/www/nkutohaven.com/wp-load.php';
if(!class_exists('TC_Haven')||TC_Haven::sandbox())exit(1);
$count=0;
foreach(wp_get_ready_cron_jobs() as $when=>$events){
    foreach(($events['tc_haven_reconcile']??[]) as $event){
        $id=$event['args'][0]??0;
        if(!is_int($id)||$id<1)continue;
        TC_Haven::reconcile($id);
        wp_unschedule_event($when,'tc_haven_reconcile',$event['args']);
        if(++$count>=12)break 2;
    }
}
echo "TradeCity reconciliation events processed: ".$count.PHP_EOL;

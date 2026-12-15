#!/usr/bin/env bash
# Run only inside the disposable Woo test store. No plugin activation, orders or catalog writes.
set -euo pipefail
cd "$(dirname "$0")"
{
  echo '<?php require "/var/www/html/wp-load.php";'
  sed -e '1d' -e 's/TradeCity_Connect/TradeCity_Connect_Drill/g' -e '/TradeCity_Connect_Drill::init();/d' tradecity-connect/tradecity-connect.php
  cat <<'PHP'
$token = bin2hex(random_bytes(32));
add_filter('pre_option_tradecity_connect_connection', fn()=> hash('sha256',$token));
add_filter('pre_option_tradecity_connect_store_id', fn()=> 'catalog-check');
$catalog = TradeCity_Connect_Drill::catalog()->get_data();
if (!$catalog['products'] || !$catalog['variations']) throw new Exception('Expected a populated test catalog');
$request = new WP_REST_Request('POST');
$request->set_header('x-tradecity-connector','Bearer '.$token);
function check_item($product,$request,$pass) {
    $order = new WC_Order();
    $line = new WC_Order_Item_Product();
    $line->set_product($product);
    $order->add_item($line);
    try {
        TradeCity_Connect_Drill::mark_order($order,$request);
        if (!$pass || 'catalog-check' !== $order->get_meta('_tradecity_connector')) throw new Exception('Unexpected acceptance');
    } catch (Automattic\WooCommerce\StoreApi\Exceptions\RouteException $e) {
        if ($pass) throw $e;
    }
}
foreach ($catalog['variations'] as $variant) {
    $product = wc_get_product($variant);
    if (!$product->is_in_stock() || !$product->is_purchasable()) continue;
    check_item($product,$request,true);
    $parent = $product->get_parent_id();
    $exclude = static fn($ids)=>array_diff($ids,[$parent]);
    add_filter('option_tradecity_connect_products',$exclude);
    check_item($product,$request,false);
    remove_filter('option_tradecity_connect_products',$exclude);
    $request->set_header('x-tradecity-connector','invalid');
    check_item($product,$request,false);
    printf("Verified %d parents, %d variants. Accepted selected variant and rejected removed parent and invalid connection.\n",count($catalog['products']),count($catalog['variations']));
    exit(0);
}
throw new Exception('No available variant');
PHP
} | ssh -o BatchMode=yes onerun 'docker exec -i tradecity-woo-test-wordpress-1 php'

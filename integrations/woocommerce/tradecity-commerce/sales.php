<?php defined('ABSPATH') || exit;
trait TC_Sales {
    static function sale_changed($id){
        $order=wc_get_order($id);
        if($order&&$order->get_created_via()==='tradecity')self::dirty();
    }
    // The server asks only for opaque attempts that originated in its checkout.
    private static function sales($attempts){
        $out=[];
        if(!is_array($attempts))return $out;
        foreach(array_slice($attempts,0,24) as $attempt){
            if(!is_string($attempt)||!preg_match('/^[a-f0-9]{64}$/D',$attempt))continue;
            $ref=get_option('tc_haven_'.$attempt);
            if(empty($ref[1]))continue;
            $order=wc_get_order($ref[1]);
            if(!$order||$order->get_created_via()!=='tradecity'||!hash_equals($attempt,(string)$order->get_meta('_tradecity_attempt')))continue;
            $currency=$order->get_currency();
            $method=$order->get_payment_method();
            $total=self::amount($order->get_total(),$currency);
            $goods=0;
            foreach($order->get_items() as $item)$goods+=self::amount($item->get_total(),$currency);
            $refunded=min($total,max(0,self::amount($order->get_total_refunded(),$currency)));
            $state='pending';
            if($order->has_status(['failed','cancelled']))$state='void';
            elseif($order->has_status('refunded')||($total&&$refunded===$total)){
                $state='refunded';$refunded=$total;
            }elseif($order->has_status('completed')||($method!=='cod'&&$order->is_paid()&&$order->get_date_paid())){
                $state='paid';
            }
            if($method==='paystack'&&$state==='paid'&&(!$order->get_transaction_id()||
               $order->get_transaction_id()!==$order->get_meta('_tradecity_reference')))$state='pending';
            // Shipping and taxes are excluded. Unallocated refunds reduce goods conservatively.
            $other=self::amount($order->get_total_shipping_refunded()+$order->get_total_tax_refunded(),$currency);
            $net=$state==='paid'?max(0,min($total-$refunded,$goods-max(0,$refunded-$other))):0;
            $out[]=['attempt'=>$attempt,'order'=>(int)$order->get_id(),'currency'=>$currency,'method'=>$method,
                    'gross'=>$total,'goods'=>$goods,'refunded'=>$refunded,'net'=>$net,'state'=>$state];
        }
        return $out;
    }
}

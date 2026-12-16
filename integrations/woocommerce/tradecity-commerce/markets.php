<?php
defined('ABSPATH') || exit;

trait TC_Markets {
    // ISO minor units for the catalog and orders. Paystack's wire convention for XOF differs.
    private static function digits($currency){
        if(in_array($currency,explode(' ','BIF CLP DJF GNF ISK JPY KMF KRW PYG RWF UGX VND VUV XAF XOF XPF'),true))return 0;
        if(in_array($currency,explode(' ','BHD IQD JOD KWD LYD OMR TND'),true))return 3;
        if(in_array($currency,['CLF','UYW'],true))return 4;
        return 2;
    }
    private static function amount($value,$currency=null){
        return (int)round((10**self::digits($currency??get_woocommerce_currency()))*(float)$value);
    }
    private static function paystack_amount($order){
        return (int)round(100*(float)$order->get_total());
    }
    private static function supported_paystack($currency,$total){
        $minimum=['NGN'=>5000,'USD'=>200,'GHS'=>10,'ZAR'=>100,'KES'=>300,'XOF'=>100];
        return isset($minimum[$currency])&&round(100*$total)>=$minimum[$currency]&&
            ($currency!=='XOF'||(float)$total===floor((float)$total));
    }
    private static function delivery_method($method){
        // Include live carrier quotes as well as flat and free shipping.
        return $method!==''&&!in_array($method,['local_pickup','pickup_location'],true);
    }
    private static function shipping_fields($country){
        $wc=WC()->countries;
        $locale=$wc->get_address_fields($country,'shipping_');
        $state=$locale['shipping_state']??[];
        $post=$locale['shipping_postcode']??[];
        $regions=$wc->get_states($country);
        return ['regions'=>(object)($regions?:[]),
            'state'=>!$state||!empty($state['hidden'])||($state['type']??'')==='hidden'?'hidden':(!empty($state['required'])?'required':'optional'),
            'postcode'=>!$post||!empty($post['hidden'])||($post['type']??'')==='hidden'?'hidden':(!empty($post['required'])?'required':'optional')];
    }
    static function markets(){
        $wc=WC()->countries;
        $allowed=array_intersect_key($wc->get_shipping_countries(),$wc->get_allowed_countries());
        // Standalone carrier plugins can cover the fallback zone without any zone instances.
        // Use allowed countries here and the actual package rates for final eligibility.
        $countries=[];
        foreach($allowed as $code=>$name){
            $countries[$code]=['name'=>self::plain($name,100)]+self::shipping_fields($code);
        }
        return ['base'=>$wc->get_base_country(),'countries'=>(object)$countries];
    }
    private static function destination($dest){
        $wc=WC()->countries;
        $pickup=$dest['type']==='pickup';
        $country=$pickup?$wc->get_base_country():($dest['country']??'GH');
        if(!$pickup&&(!isset($wc->get_shipping_countries()[$country])||!isset($wc->get_allowed_countries()[$country])))return false;
        $region=$pickup?$wc->get_base_state():sanitize_text_field($dest['region']??'');
        $postcode=$pickup?($country==='GH'?'':$wc->get_base_postcode()):sanitize_text_field($dest['postcode']??'');
        if(!$pickup){
            $rules=self::shipping_fields($country);
            $states=(array)$rules['regions'];
            if(($rules['state']==='required'&&$region==='')||($region!==''&&$states&&!isset($states[$region])))return false;
            if(($rules['postcode']==='required'&&$postcode==='')||($postcode!==''&&!WC_Validation::is_postcode($postcode,$country)))return false;
        }
        $address=['country'=>$country,'state'=>$region,'city'=>$pickup?$wc->get_base_city():sanitize_text_field($dest['city']),
            'address_1'=>$pickup?'Store pickup':sanitize_text_field($dest['address'])];
        if($postcode!=='')$address['postcode']=wc_format_postcode($postcode,$country);
        return $address;
    }
}

<?php
defined('ABSPATH') || exit;

trait TC_Catalog {
    private static function resolve($sku){
        $aliases=self::settings()['aliases']??[];
        if(isset($aliases[$sku]))return wc_get_product((int)$aliases[$sku]);
        if(!preg_match('/^wc-([1-9][0-9]{0,9})$/D',$sku,$m)||in_array((int)$m[1],$aliases,true))return false;
        return wc_get_product((int)$m[1]);
    }
    private static function visible($p){
        if(!$p||!$p->is_type(['simple','variation'])||$p->get_status()!=='publish'||$p->is_virtual()||
            $p->is_downloadable()||$p->get_price()===''||get_post_field('post_password',$p->get_id()))return false;
        $parent=$p;
        if($p->is_type('variation')){
            $parent=wc_get_product($p->get_parent_id());
            // "Any" options need a separate customer selection. Never guess a size or colour.
            if(!$parent||!$parent->is_type('variable')||in_array('',$p->get_variation_attributes(),true))return false;
        }
        if($parent->get_status()!=='publish'||$parent->get_catalog_visibility()==='hidden'||
            get_post_field('post_password',$parent->get_id()))return false;
        $s=self::settings();
        if(empty($s['auto'])&&!in_array($parent->get_id(),$s['ids']??[],true)&&!in_array($p->get_id(),$s['ids']??[],true))return false;
        return empty($s['categories'])||array_intersect($s['categories'],$parent->get_category_ids());
    }
    private static function stock($p,$qty){
        if(!$p->is_purchasable()||!$p->is_in_stock()||!$p->has_enough_stock($qty))return ['out',''];
        if($p->is_on_backorder($qty)||$p->get_stock_status()==='onbackorder'){
            $eta=self::settings()['eta']??'';
            return $p->backorders_allowed()&&$eta?['backorder',$eta]:['out',''];
        }
        return [$p->managing_stock()&&$p->get_stock_quantity()<=wc_get_low_stock_amount($p)?'low':'in',''];
    }
    private static function plain($s,$length){
        return mb_substr(trim(preg_replace('/\s+/u',' ',html_entity_decode(wp_strip_all_tags(strip_shortcodes($s)),ENT_QUOTES,'UTF-8'))),0,$length);
    }
    static function catalog(){
        $s=self::settings();
        $products=[];
        $query=['status'=>'publish','type'=>['simple','variable'],'limit'=>201,'orderby'=>'date','order'=>'DESC','return'=>'ids'];
        if(empty($s['auto'])){
            if(empty($s['ids']))return self::fail('selection');
            $query['include']=array_unique(array_map(static fn($id)=>wp_get_post_parent_id($id)?:$id,$s['ids']));
        }
        if(!empty($s['categories']))$query['product_category_id']=$s['categories'];
        $ids=wc_get_products($query);
        if(count($ids)>200)return self::fail('limit');
        foreach($ids as $id){
            $parent=wc_get_product($id);
            if(!$parent)continue;
            $children=$parent->is_type('variable')?$parent->get_children():[$id];
            if(count($children)>200)return self::fail('limit');
            foreach($children as $child){
                $p=$child===$id?$parent:wc_get_product($child);
                if(!self::visible($p))continue;
                if(count($products)>=200)return self::fail('limit');
                $sku=array_search($child,$s['aliases']??[],true)?:'wc-'.$child;
                [$state,$eta]=self::stock($p,1);
                $image=$p->get_image_id()?:$parent->get_image_id();
                $photos=[];
                foreach(array_slice(array_unique(array_filter(array_merge([$image],$parent->get_gallery_image_ids()))),0,4) as $attachment){
                    $url=wp_get_attachment_image_url($attachment,'large');
                    if($url&&wp_parse_url($url,PHP_URL_HOST)===wp_parse_url(home_url(),PHP_URL_HOST)&&wp_parse_url($url,PHP_URL_SCHEME)==='https')$photos[]=$url;
                }
                $specs=$p->is_type('variation')?wc_get_formatted_variation($p,true,true,false):'';
                if($p->get_weight()!=='')$specs.=($specs?' · ':'').wc_format_weight($p->get_weight());
                $products[]=['sku'=>$sku,'name'=>self::plain($parent->get_name(),150),
                    'specs'=>self::plain($specs,180),'description'=>self::plain($parent->get_short_description()?:$parent->get_description(),500),
                    'images'=>$photos,'price'=>self::amount(wc_get_price_excluding_tax($p)),'state'=>$state,'eta'=>$eta,
                    'form'=>$s['models'][$child]??$s['models'][$id]??'photo','shelf'=>$s['shelves'][$child]??0];
            }
        }
        update_option('tc_commerce_last',time(),false);
        return ['currency'=>get_woocommerce_currency(),'sandbox'=>self::sandbox(),'products'=>$products];
    }
}

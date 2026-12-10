<?php
require_once ABSPATH . 'wp-admin/includes/file.php';
require_once ABSPATH . 'wp-admin/includes/image.php';
require_once ABSPATH . 'wp-admin/includes/media.php';

function sandbox_art( $name, $alt ) {
	$existing = get_posts( [
		'post_type' => 'attachment', 'post_status' => 'inherit', 'fields' => 'ids',
		'meta_key' => '_tradecity_sandbox_art', 'meta_value' => $name,
		'posts_per_page' => 1,
	] );
	if ( $existing ) {
		return $existing[0];
	}
	$filename = $name . '.jpg';
	$temporary = wp_tempnam( $filename );
	if ( ! $temporary || ! copy( '/setup/art/' . $filename, $temporary ) ) {
		WP_CLI::error( 'Could not stage ' . $filename );
	}
	$image = media_handle_sideload( [ 'name' => $filename, 'tmp_name' => $temporary ], 0, $alt );
	if ( is_wp_error( $image ) ) {
		WP_CLI::error( $image->get_error_message() );
	}
	update_post_meta( $image, '_tradecity_sandbox_art', $name );
	update_post_meta( $image, '_wp_attachment_image_alt', $alt );
	return $image;
}

function sandbox_term( $name, $taxonomy ) {
	$term = term_exists( $name, $taxonomy ) ?: wp_insert_term( $name, $taxonomy );
	if ( is_wp_error( $term ) ) {
		WP_CLI::error( $term->get_error_message() );
	}
	return (int) $term['term_id'];
}

function sandbox_product( $sku ) {
	$product = wc_get_product( wc_get_product_id_by_sku( $sku ) );
	if ( ! $product ) {
		WP_CLI::error( 'Sandbox product missing for ' . $sku );
	}
	return $product;
}

function sandbox_details( $product, $data ) {
	[ $short, $description, $category, $tags, $weight, $length, $width, $height ] = $data;
	$product->set_short_description( $short );
	$product->set_description( $description );
	$product->set_category_ids( [ sandbox_term( $category, 'product_cat' ) ] );
	$product->set_tag_ids( array_map( fn( $tag ) => sandbox_term( $tag, 'product_tag' ), $tags ) );
	$product->set_weight( $weight );
	$product->set_length( $length );
	$product->set_width( $width );
	$product->set_height( $height );
}

$tote = sandbox_product( 'TC-TEST-TOTE' );
sandbox_details( $tote, [
	'A natural cotton tote with wide handles and an interior pocket.',
	'<p>Heavy canvas with a flat base and a small stitched side pocket. The long handles sit comfortably over the shoulder.</p><p>Natural cotton with a navy city print. Spot clean and air dry.</p>',
	'Bags & accessories', [ 'Canvas', 'Reusable' ], '.22', '38', '34', '12',
] );
$tote->set_image_id( sandbox_art( 'tote', 'Natural market tote with a navy city print' ) );
$tote->set_gallery_image_ids( [ sandbox_art( 'tote-detail', 'Close-up of the market tote print and handle' ) ] );
$tote->save();

$tray = sandbox_product( 'TC-TEST-TRAY' );
sandbox_details( $tray, [
	'A walnut-tone tray for keys, earbuds, or loose change.',
	'<p>A shallow rectangular tray with soft corners and a hand-finished grain. Place it by an entryway or on a desk.</p><p>Wipe clean using a dry cloth.</p>',
	'Home & desk', [ 'Wood', 'Desk' ], '.28', '20', '12', '2.5',
] );
$tray->set_regular_price( '40' );
$tray->set_sale_price( '32' );
$tray->set_image_id( sandbox_art( 'tray', 'Walnut-tone catch-all tray' ) );
$tray->save();

$pin = sandbox_product( 'TC-TEST-PIN' );
sandbox_details( $pin, [
	'A brass-tone enamel pin inspired by the TradeCity skyline.',
	'<p>Dark green enamel with a brass-tone outline and a butterfly clasp. Attaches to jackets and bags.</p><p>This listing is intentionally sold out.</p>',
	'Bags & accessories', [ 'Enamel', 'Collectible' ], '.02', '3', '3', '.5',
] );
$pin->set_image_id( sandbox_art( 'pin', 'Green and brass city skyline pin' ) );
$pin->save();

$mug = sandbox_product( 'TC-TEST-MUG' );
sandbox_details( $mug, [
	'Glazed stoneware in two colors and two sizes.',
	'<p>A rounded stoneware mug with a small city mark and a comfortable handle. Each glaze has a different finish.</p><p>Choose 250 mL for a smaller cup or 350 mL for a longer drink. Dishwasher and microwave safe.</p>',
	'Home & desk', [ 'Ceramic', 'Drinkware' ], '.35', '11', '8', '9',
] );
$mug->set_image_id( sandbox_art( 'mug-indigo-350', 'Indigo stoneware mug, 350 mL' ) );
$mug->set_gallery_image_ids( [ sandbox_art( 'mug-detail', 'Indigo mug with its rim and handle in view' ) ] );
$attributes = [];
foreach ( [ 'Color' => [ 'Indigo', 'Clay' ], 'Size' => [ '250 mL', '350 mL' ] ] as $position => $options ) {
	$attribute = new WC_Product_Attribute();
	$attribute->set_name( $position );
	$attribute->set_options( $options );
	$attribute->set_position( count( $attributes ) );
	$attribute->set_visible( true );
	$attribute->set_variation( true );
	$attributes[] = $attribute;
}
$mug->set_attributes( $attributes );
$mug->set_default_attributes( [ 'color' => 'Indigo', 'size' => '350 mL' ] );
$mug->save();

foreach ( [
	[ 'TC-TEST-MUG-INDIGO', 'Indigo', '350', '55', 8 ],
	[ 'TC-TEST-MUG-CLAY', 'Clay', '350', '60', 6 ],
	[ 'TC-TEST-MUG-INDIGO-250', 'Indigo', '250', '48', 2 ],
	[ 'TC-TEST-MUG-CLAY-250', 'Clay', '250', '50', 0 ],
] as [ $sku, $color, $size, $price, $stock ] ) {
	$existing = wc_get_product_id_by_sku( $sku );
	$variant = $existing ? wc_get_product( $existing ) : new WC_Product_Variation();
	$variant->set_parent_id( $mug->get_id() );
	$variant->set_sku( $sku );
	$variant->set_attributes( [ 'color' => $color, 'size' => $size . ' mL' ] );
	$variant->set_status( 'publish' );
	$variant->set_regular_price( $price );
	$variant->set_manage_stock( true );
	if ( ! $existing ) {
		$variant->set_stock_quantity( $stock );
		$variant->set_stock_status( $stock ? 'instock' : 'outofstock' );
	}
	$variant->set_weight( '250' === $size ? '.26' : '.35' );
	$variant->set_length( '250' === $size ? '10' : '11' );
	$variant->set_width( '250' === $size ? '7.5' : '8' );
	$variant->set_height( '250' === $size ? '8' : '9' );
	$variant->set_description( $color . ' glaze · ' . $size . ' mL capacity.' );
	$variant->set_image_id( sandbox_art( 'mug-' . strtolower( $color ) . '-' . $size, $color . ' mug, ' . $size . ' mL' ) );
	$variant->save();
}
WC_Product_Variable::sync( $mug->get_id() );
WP_CLI::success( 'Updated four sandbox products and all four Mug variants.' );

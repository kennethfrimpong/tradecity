<?php
/**
 * Plugin Name: TradeCity Connect
 * Description: Publish a selected WooCommerce catalog and report the status of TradeCity orders.
 * Version: 0.2.0
 * Requires at least: 6.5
 * Requires PHP: 8.1
 * Requires Plugins: woocommerce
 */

defined( 'ABSPATH' ) || exit;

final class TradeCity_Connect {
	const CATALOG = 'tradecity_connect_products';
	const PAIR = 'tradecity_connect_pair';
	const CONNECTION = 'tradecity_connect_connection';
	const ORDER_MARK = '_tradecity_connector';

	public static function init(): void {
		add_action( 'admin_menu', [ self::class, 'menu' ] );
		add_action( 'rest_api_init', [ self::class, 'register_routes' ] );
		add_action( 'woocommerce_store_api_checkout_update_order_from_request', [ self::class, 'mark_order' ], 10, 2 );
		add_action( 'before_woocommerce_init', static function () {
			if ( class_exists( \Automattic\WooCommerce\Utilities\FeaturesUtil::class ) ) {
				\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', __FILE__, true );
			}
		} );
	}

	public static function menu(): void {
		add_submenu_page( 'woocommerce', 'TradeCity Connect', 'TradeCity Connect', 'manage_woocommerce', 'tradecity-connect', [ self::class, 'settings' ] );
	}

	public static function issue_pair_code(): string {
		if ( get_option( self::CONNECTION ) ) {
			throw new RuntimeException( 'Disconnect the current connection before pairing.' );
		}
		$code = bin2hex( random_bytes( 24 ) );
		update_option( self::PAIR, [ 'hash' => hash( 'sha256', $code ), 'expires' => time() + 600 ], false );
		return $code;
	}

	public static function settings(): void {
		if ( ! current_user_can( 'manage_woocommerce' ) ) {
			wp_die( esc_html( 'You do not have access to TradeCity Connect.' ), '', [ 'response' => 403 ] );
		}
		$code = '';
		$message = '';
		if ( 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
			check_admin_referer( 'tradecity_connect_settings' );
			$action = sanitize_key( wp_unslash( $_POST['tradecity_action'] ?? '' ) );
			switch ( $action ) {
				case 'pair':
					try {
						$code = self::issue_pair_code();
					} catch ( RuntimeException $e ) {
						$message = $e->getMessage();
					}
					break;
				case 'disconnect':
					delete_option( self::PAIR );
					delete_option( self::CONNECTION );
					$message = 'Disconnected.';
					break;
				case 'catalog':
					$input = wp_unslash( $_POST['tradecity_products'] ?? '' );
					if ( is_string( $input ) && preg_match( '/\A[\d,\s]{0,1200}\z/', $input ) ) {
						$ids = array_unique( array_filter( array_map( 'absint', preg_split( '/[\s,]+/', $input ) ) ) );
						if ( count( $ids ) > 50 || array_diff( $ids, array_filter( $ids, [ self::class, 'shareable' ] ) ) ) {
							$message = 'Catalog unchanged. Choose up to 50 public, visible, unprotected simple or variable products.';
							break;
						}
						update_option( self::CATALOG, array_values( $ids ), false );
						$message = 'Catalog saved.';
					} else {
						$message = 'Enter product IDs separated by commas.';
					}
					break;
			}
		}
		$connected = (bool) get_option( self::CONNECTION );
		?>
		<div class="wrap">
			<h1>TradeCity Connect</h1>
			<p>Status: <?php echo esc_html( $connected ? 'Connected' : 'Disconnected' ); ?></p>
			<?php if ( $message ) : ?><p role="status"><?php echo esc_html( $message ); ?></p><?php endif; ?>
			<?php if ( $code ) : ?>
				<p>Enter this one-time code in the TradeCity connector within 10 minutes.</p>
				<p><code><?php echo esc_html( $code ); ?></code></p>
			<?php endif; ?>
			<form method="post">
				<?php wp_nonce_field( 'tradecity_connect_settings' ); ?>
				<button class="button button-primary" name="tradecity_action" value="<?php echo $connected ? 'disconnect' : 'pair'; ?>">
					<?php echo esc_html( $connected ? 'Disconnect TradeCity' : 'Generate pairing code' ); ?>
				</button>
			</form>
			<form method="post">
				<?php wp_nonce_field( 'tradecity_connect_settings' ); ?>
				<h2>Shared catalog</h2>
				<p>Choose up to 50 products. Use the parent ID for a variable product. Clear the list to unpublish everything.</p>
				<p><label for="tradecity_products">WooCommerce product IDs to publish, separated by commas</label></p>
				<input class="regular-text" id="tradecity_products" name="tradecity_products" value="<?php echo esc_attr( implode( ', ', get_option( self::CATALOG, [] ) ) ); ?>">
				<button class="button" name="tradecity_action" value="catalog">Save catalog</button>
			</form>
			<?php if ( get_option( self::CATALOG, [] ) ) : ?>
				<table class="widefat striped">
					<caption class="screen-reader-text">Products selected for TradeCity</caption>
					<thead><tr><th>ID</th><th>Product</th><th>Visibility</th><th>Stock</th></tr></thead>
					<tbody>
					<?php foreach ( get_option( self::CATALOG, [] ) as $id ) :
						$product = wc_get_product( $id );
						$listed = self::shareable( $id );
						?>
						<tr>
							<td><?php echo esc_html( $id ); ?></td>
							<td><?php echo esc_html( $product ? $product->get_name() : 'Removed' ); ?></td>
							<td><?php echo esc_html( $listed ? ( $connected ? 'Shared' : 'Ready to share' ) : 'Excluded' ); ?></td>
							<td><?php echo esc_html( $product ? str_replace( [ 'instock', 'outofstock', 'onbackorder' ], [ 'In stock', 'Out of stock', 'Backorder' ], $product->get_stock_status() ) : '—' ); ?></td>
						</tr>
					<?php endforeach; ?>
					</tbody>
				</table>
			<?php endif; ?>
		</div>
		<?php
	}

	private static function token( WP_REST_Request $request, string $header = 'authorization' ): string {
		return preg_match( '/\ABearer ([a-f0-9]{48}|[a-f0-9]{64})\z/', (string) $request->get_header( $header ), $match ) ? $match[1] : '';
	}

	private static function transport_allowed(): bool {
		return is_ssl() || ( defined( 'TRADECITY_CONNECT_SANDBOX' ) && true === TRADECITY_CONNECT_SANDBOX );
	}

	public static function register_routes(): void {
		$namespace = 'tradecity-connect/v1';
		register_rest_route( $namespace, '/pair', [
			'methods' => 'POST', 'callback' => [ self::class, 'pair' ],
			'permission_callback' => [ self::class, 'pair_allowed' ],
		] );
		register_rest_route( $namespace, '/catalog', [
			'methods' => 'GET', 'callback' => [ self::class, 'catalog' ],
			'permission_callback' => [ self::class, 'connection_allowed' ],
		] );
		register_rest_route( $namespace, '/orders/(?P<id>[1-9][0-9]{0,9})', [
			'methods' => 'GET', 'callback' => [ self::class, 'order_status' ],
			'permission_callback' => [ self::class, 'connection_allowed' ],
		] );
	}

	public static function pair_allowed( WP_REST_Request $request ): bool {
		$pair = get_option( self::PAIR );
		return self::transport_allowed() && $pair && $pair['expires'] > time()
			&& hash_equals( $pair['hash'], hash( 'sha256', self::token( $request ) ) );
	}

	public static function pair( WP_REST_Request $request ) {
		global $wpdb;
		$pair = get_option( self::PAIR );
		if ( get_option( self::CONNECTION ) || ! self::pair_allowed( $request ) ||
			1 !== $wpdb->delete( $wpdb->options, [ 'option_name' => self::PAIR, 'option_value' => maybe_serialize( $pair ) ] ) ) {
			return new WP_Error( 'tradecity_pair_unavailable', 'Pairing code unavailable.', [ 'status' => 409 ] );
		}
		wp_cache_delete( self::PAIR, 'options' );
		$token = bin2hex( random_bytes( 32 ) );
		$store = get_option( 'tradecity_connect_store_id' );
		if ( ! $store ) {
			add_option( 'tradecity_connect_store_id', wp_generate_uuid4(), '', false );
			$store = get_option( 'tradecity_connect_store_id' );
		}
		if ( ! add_option( self::CONNECTION, hash( 'sha256', $token ), '', false ) ) {
			return new WP_Error( 'tradecity_pair_unavailable', 'The store already has a connection.', [ 'status' => 409 ] );
		}
		return self::response( [ 'store' => $store, 'token' => $token ] );
	}

	private static function valid_token( string $token ): bool {
		$hash = get_option( self::CONNECTION );
		return self::transport_allowed() && strlen( $token ) === 64 && is_string( $hash ) && hash_equals( $hash, hash( 'sha256', $token ) );
	}

	public static function connection_allowed( WP_REST_Request $request ): bool {
		return self::valid_token( self::token( $request ) );
	}

	private static function shareable( int $id ): bool {
		$product = wc_get_product( $id );
		return $product && $product->is_type( [ 'simple', 'variable' ] )
			&& 'publish' === $product->get_status() && 'hidden' !== $product->get_catalog_visibility()
			&& '' === (string) get_post_field( 'post_password', $id, 'raw' ) && $product->is_visible();
	}

	public static function catalog(): WP_REST_Response {
		$products = [];
		$variants = [];
		foreach ( get_option( self::CATALOG, [] ) as $id ) {
			$product = wc_get_product( $id );
			if ( ! self::shareable( $id ) ) {
				continue;
			}
			$products[] = $product->get_id();
			if ( $product->is_type( 'variable' ) ) {
				$variants = array_merge( $variants, $product->get_visible_children() );
			}
		}
		return self::response( [ 'products' => $products, 'variations' => $variants ] );
	}

	public static function mark_order( WC_Order $order, WP_REST_Request $request ): void {
		$token = self::token( $request, 'x-tradecity-connector' );
		if ( null === $request->get_header( 'x-tradecity-connector' ) ) {
			return;
		}
		if ( ! self::valid_token( $token ) ) {
			throw new \Automattic\WooCommerce\StoreApi\Exceptions\RouteException( 'tradecity_disconnected', 'TradeCity must reconnect before checkout.', 403 );
		}
		$allowed = self::catalog()->get_data();
		foreach ( $order->get_items() as $item ) {
			$parent = $item->get_product_id();
			$variant = $item->get_variation_id();
			$product = $item->get_product();
			if ( ! in_array( $parent, $allowed['products'], true ) || ! $product
				|| ! $product->is_purchasable() || ! $product->is_in_stock()
				|| ( ! $variant && ! $product->is_type( 'simple' ) )
				|| ( $variant && ( ! in_array( $variant, $allowed['variations'], true )
					|| $product->get_parent_id() !== $parent || ! $product->variation_is_visible() ) ) ) {
				throw new \Automattic\WooCommerce\StoreApi\Exceptions\RouteException( 'tradecity_product_unavailable', 'Remove the unavailable product from your TradeCity basket.', 409 );
			}
		}
		$order->update_meta_data( self::ORDER_MARK, get_option( 'tradecity_connect_store_id' ) );
	}

	public static function order_status( WP_REST_Request $request ) {
		$order = wc_get_order( (int) $request['id'] );
		$store = get_option( 'tradecity_connect_store_id' );
		if ( ! $order || ! $store || $store !== $order->get_meta( self::ORDER_MARK ) ) {
			return new WP_Error( 'tradecity_order_missing', 'Order unavailable.', [ 'status' => 404 ] );
		}
		$status = [
			'id'       => $order->get_id(),
			'status'   => $order->get_status(),
			'paid'     => null !== $order->get_date_paid(),
			'refunded' => (string) $order->get_total_refunded(),
			'currency' => $order->get_currency(),
		];
		$message = implode( '|', [ $status['id'], $status['status'], $status['paid'] ? '1' : '0', $status['refunded'], $status['currency'] ] );
		$response = self::response( $status );
		$response->header( 'X-TradeCity-Order-Signature', hash_hmac( 'sha256', $message, self::token( $request ) ) );
		return $response;
	}

	private static function response( array $data ): WP_REST_Response {
		$response = new WP_REST_Response( $data );
		$response->header( 'Cache-Control', 'no-store, private' );
		return $response;
	}
}

TradeCity_Connect::init();

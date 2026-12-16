# TradeCity Commerce

Install the same plugin directory for each approved shop. The older test connector and the Nkuto v1 checkout have separate routes. No WooCommerce administrator or REST key goes into TradeCity.

## Connect a shop

1. Request your private ZIP directly from Frimpong Studios. Verify its SHA-256 with the operator. Install it from Plugins → Add Plugin → Upload in WordPress. Open WooCommerce → TradeCity. Use PHP 8.1+, HTTPS, a root WordPress installation and non-plain permalinks.
2. At https://tradecity.app/businesses/#woocommerce request a location with your verified email and store domain. An operator checks ownership independently and chooses your application and map location in Admin → WooCommerce. Approval lets the owner pair a private draft. Orders and payments stay with the shop.
3. Select products, categories or automatic listings in WordPress. Choose a packaging style and optional featured positions. Save your draft. After approval return to Open Studio, generate a one-use code and paste it into WordPress within ten minutes. Never send the code to support.
4. Refresh from Admin. Check the shop and collection before publishing. Publishing enables real orders, including cash and transfer if the merchant offers them. Test in a separate WordPress environment first. Revoke before reassigning a slot or changing credentials. Do not change keys with unresolved payments.
5. Stock and publication changes queue a signed notification with no order contents. WordPress cron must run. TradeCity also checks every five minutes, retries after failures and marks data stale after fifteen minutes. Stores retain authority at quote and checkout. Allow outbound HTTPS POSTs to tradecity.app and signed inbound requests at /wp-json/tradecity/v2/checkout. Use an origin with a public IPv4 address and a valid certificate. No redirects.

## Scope

The catalog, review and receipt use the merchant’s ISO currency. Each shop sets its own selling and shipping countries. Eligible physical products and fully specified variations sync in pages of 48. A complete refresh replaces the last good snapshot only after every page validates. Orders support ten different items each. No downloadable, hidden, password-protected or wildcard variations. Products without a position appear in New arrivals. Set featured positions 1–10 on individual purchasable IDs. Standard packaging illustrates a form and brand. Existing custom models keep their permanent identities. Merchant photos must use the approved HTTPS host under /wp-content/uploads/. Product images can contact the shop directly.

WooCommerce calculates live rates for the address, including standalone shipping plugins. A country in the list does not guarantee the carrier will quote that address. Checkout selects the lowest quoted delivery fee for one shipping package. Local pickup is separate. Paystack requires a compatible unsplit live WooCommerce gateway, with cash or bank transfer as configured by the merchant. Paystack availability also depends on the gateway, account and supported currency. No FX conversion is performed. Unsupported totals or methods fail closed. Backorders need WooCommerce permission, plugin opt-in and a dispatch estimate. Shoppers see the estimate before submission. Payment details stay with the merchant and Paystack. Names, contact information and delivery fields go directly through the API to WooCommerce without copying them into the catalog.

## Operations

Run large-catalog-sandbox.php to test 206 temporary items. Run commerce-sandbox.php on stdin from the disposable test WordPress root only. Test mode disables remote pairing and accepts only cheque. Run php integrations/woocommerce/nkuto-payments-test.php --universal for the offline Paystack contract. Never test a real charge using a production credential.

For the managed Nkuto migration the original WP key and pinned TLS connection preserve existing order attempts. Keep v1 installed for rollback. Run node commerce/scripts/haven-bridge.ts stage then publish from the configured service workspace after comparing signed v1 and v2 quotes. The initial parity check is specific to the original ten products. Use rollback to restore v1 before deactivating v2. This leaves WooCommerce orders and stock intact. The scoped cron runner handles both payment checks and outstanding inventory notifications.

For updates, back up your site, test the replacement ZIP on staging, then upload the verified release in Plugins → Add Plugin → Upload and choose Replace current with uploaded. Keep the existing settings. A retired connector must be updated before TradeCity shopping can resume. Contact the operator to rotate credentials if compromise is suspected.

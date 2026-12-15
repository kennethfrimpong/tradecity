# Nkuto Haven in-app orders

This connector is separate from the generic TradeCity Connect sandbox. Installing it changes the merchant's WooCommerce site. The live store owner must approve activation. The plugin accepts a signed server request only and does not expose WooCommerce admin credentials to TradeCity.

## Scope

* Guests can browse, then verify an email on TradeCity at checkout. The server supplies the email and rejects a submission if the signed-in account changes after review.
* The ten shelf IDs map to WooCommerce product slugs. Only published, visible, in-stock simple products can be ordered. A sandbox maps two shelf IDs to test products. Its prices and shipping are fixtures.
* The merchant calculates prices, stock and eligible Ghana delivery rates. Pickup uses the store's Greater Accra zone. The cheapest eligible flat or free shipping rate wins for delivery. There is no international checkout in this release.
* The quote is bound to the line items, address, prices, delivery rate and available payment methods. Checkout recalculates these before creating the order. Unrepresented fees or discounts cause review to stop.
* Live methods are Paystack, cash on delivery or collection and manual transfer where enabled by WooCommerce. Bank transfer instructions depend on the merchant's email settings. WooCommerce receives the order and manages fulfilment, payment, cancellation and refunds. TradeCity does not collect or pay out these funds. Paystack initialization and transaction verification use the shop’s existing live Paystack gateway. Split payments are unsupported and disable Paystack. The connector checks the live domain, successful status, reference, customer email, exact amount and currency before WooCommerce payment completion. The browser uses InlineJS and never reports payment as authoritative.
* TradeCity forwards address details for shipping quotes and contact details on submission. It does not insert these details in its order database. In WooCommerce, orders are tagged with `created_via=tradecity`. A non-autoloaded claim holds a keyed fingerprint and the order number to reconcile retries. Keep request bodies and signing headers out of logs.
* After an ambiguous network response, retry from the same open visit. The original attempt stays in memory until confirmation. A tab reload loses the bag but retains the random attempt ID in session storage. A fresh bag can check the last attempt for the same account. Closing the tab loses that reference. Check the merchant's order list before reordering after a reload. If a claim stays pending, reconcile against WooCommerce before allowing another attempt.

## Validation

Run `cd commerce && node --test test/nkuto.test.ts` for the TradeCity boundary. From the repository root, `sh integrations/woocommerce/nkuto-checkout-test.sh` runs quote checks through the WordPress REST dispatcher on the isolated test shop over SSH. This requires the existing local onerun SSH alias. No plugin activation or real orders are involved. Two process-local fixtures add pickup and free shipping. The sandbox accepts only the offline test gateway.

For a persistent development setup use the isolated sandbox with `TRADECITY_CONNECT_SANDBOX` set to boolean true and a separate signing key. Set `NKUTO_CHECKOUT_SANDBOX=on` and point `NKUTO_CHECKOUT_URL` at the loopback tunnel ending in `/wp-json/tc-haven/v1/checkout`. Never share keys with production.

## Production activation

1. Check that the merchant approves the deployment, accepted payment methods, pickup venue and times. Verify the current shipping zones, transfer instructions and email delivery.
2. Install the plugin folder on the merchant's WordPress site. Set `TC_HAVEN_KEY` in its private configuration using a new random secret of at least 32 random bytes encoded in hexadecimal. Leave the sandbox constant unset. Require HTTPS, including correct proxy TLS signalling.
3. Ensure the TradeCity service can POST to the exact REST endpoint without a browser challenge. Keep the origin restricted, signature validation, rate limits and all unrelated site protections in place. Do not disable Cloudflare globally.
4. Set `NKUTO_CHECKOUT_SECRET` on the commerce service only to the same value and `NKUTO_CHECKOUT_URL=https://nkutohaven.com/wp-json/tc-haven/v1/checkout`. Set `NKUTO_CHECKOUT_LIVE=on`. The service requires the exact public HTTPS origin and production mode or the email-verified public host. Other platform payments remain separate. Set `NKUTO_CHECKOUT_PRIVATE=on` only on onerun, where the local TLS reverse proxy serves the merchant certificate. Leave `NKUTO_CHECKOUT_SANDBOX` unset. No Vite or browser secrets.
5. Test quotes using live product slugs, Greater Accra, another region and pickup before exposing ordering. The availability endpoint reports configuration only. It does not verify the connection. Any live test order needs separate permission.
6. To stop new orders, remove both checkout settings and restart commerce. Reconcile any outstanding submissions in WooCommerce before dismantling the connector. Disabling the integration does not cancel existing orders.

## Reconciliation

The checkout uses its own random transaction reference and does not depend on a browser callback for completion. The signed status endpoint asks the merchant to verify it directly. A scoped scheduled worker is required if WordPress loopback cron is blocked. Only scheduled TradeCity reconciliation events should be processed by that worker. Pending customers should use Check payment status before retrying. Paystack initiation failure cancels the new unpaid order. Investigate late approvals on cancelled or expired attempts with the merchant before fulfilment. Never mark a transaction paid from a client event.

Run `php integrations/woocommerce/nkuto-payments-test.php` for the offline gateway contract. This fixture makes no network requests.

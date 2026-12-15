# TradeCity Commerce

Install the same plugin directory for each approved shop. The older test connector and the Nkuto v1 checkout have separate routes. No WooCommerce administrator or REST key goes into TradeCity.

## Connect a shop

1. Verify the merchant, their HTTPS domain and the existing map slot. In Admin → WooCommerce enter the bare domain, slot, public name, optional linked Studio vendor ID and the confirmed pickup details. The site must serve WordPress REST at its root.
2. Generate a one-use code from Admin or the approved owner's Store panel. It expires after ten minutes. A new code cancels the old one. Do not send the code to support.
3. Install this folder as a ZIP through WordPress Plugins. In WooCommerce → TradeCity paste the code. Choose specific numeric product IDs or opt in to automatic listings. Optional category IDs narrow the selection. Prefer a small test collection first.
4. Refresh from Admin. Check the shop and collection before publishing. Publishing enables real orders, including cash and transfer if the merchant offers them. Test in a separate WordPress environment first. Revoke before reassigning a slot or changing credentials. Do not change keys with unresolved payments.
5. Stock and publication changes queue a signed notification with no order contents. WordPress cron must run. TradeCity also checks every five minutes, retries after failures and marks data stale after fifteen minutes. Stores retain authority at quote and checkout. Allow outbound HTTPS POSTs to tradecity.app and signed inbound requests at /wp-json/tradecity/v2/checkout. Use an origin with a public IPv4 address and a valid certificate. No redirects.

## Scope

This release supports GHS, Ghana addresses, simple physical goods and fully specified variations, with up to 200 entries per collection and ten different items per order. No downloadable, hidden, password-protected or wildcard variations. Products without a position appear in New arrivals. Set featured positions 1–10 on individual purchasable IDs. Standard packaging illustrates a form and brand. Existing custom models keep their permanent identities. Merchant photos must use the approved HTTPS host under /wp-content/uploads/. Product images can contact the shop directly.

Quotes use eligible flat, free and local pickup rates for one package. Paystack requires a compatible unsplit live WooCommerce gateway, with cash or bank transfer as configured by the merchant. Unsupported totals or methods fail closed. Backorders need WooCommerce permission, plugin opt-in and a dispatch estimate. Shoppers see the estimate before submission. Payment details stay with the merchant and Paystack. Names, contact information and delivery fields go directly through the API to WooCommerce without copying them into the catalog.

## Operations

Run commerce-sandbox.php on stdin from the disposable test WordPress root only. Test mode disables remote pairing and accepts only cheque. Run php integrations/woocommerce/nkuto-payments-test.php --universal for the offline Paystack contract. Never test a real charge using a production credential.

For the managed Nkuto migration the original WP key and pinned TLS connection preserve existing order attempts. Keep v1 installed for rollback. Run node commerce/scripts/haven-bridge.ts stage then publish from the configured service workspace after comparing signed v1 and v2 quotes. The initial parity check is specific to the original ten products. Use rollback to restore v1 before deactivating v2. This leaves WooCommerce orders and stock intact. The scoped cron runner handles both payment checks and outstanding inventory notifications.

# Merchant phase · 15 December 2026

The app changes below are local. They require commerce migrations 024 through 028 and a matching web build. The existing preview gate on the vendor page and APIs remains in place. No commercial prices, real payments, customer site settings or external advertising accounts were changed.

| Priority | Implemented and tested | Remaining |
| --- | --- | --- |
| 9 · WooCommerce | Connector 0.2.0 shows shared products and stock, rejects invalid selections and checks variations against the selected parent at checkout. Sandbox tested with four products and four variations. | Install on a clean staging site, test the chosen gateway, delivery, cancellation, refunds and reconnect, then review for customer release. |
| 10 · Fulfilment | Pickup and delivery filters, order pages of 100, lightweight ten-second queue check and new payment notification. Order tests cover acceptance, ready, completion and refunds. | Real phone and multi-staff acceptance, including notifications when a browser is backgrounded. |
| 11 · Merchant onboarding | Signed-in application, pending and declined states, single review, private store draft and owner membership. | Keep applications closed until the intake channel and operator review process are ready. Studio must check commission, payouts, products and fulfilment before publishing. |
| 12 · Advertising | One UTC window per placement, country visibility, artwork access and impression eligibility. Start is inclusive and end is exclusive. | See the preview booking workflow below. Commercial rates, live billing, refund terms and operator approval remain open. |
| 13 · Merchant insights | 7, 30 and 90 UTC days. Session activity, conversion rates, order outcomes and top ten products. Studio splits traffic by merchant and viewer country. | Collect real traffic after rollout. No historical attribution is inferred for visits recorded before migration. |
| 14 · Regional shops | One live local merchant can replace the worldwide tenant for a generic slot. Pausing restores the worldwide listing on the next load. Dedicated branded interiors are excluded from regional reassignment. | Test on real country connections. Delivery eligibility, currency, taxes and checkout remain merchant-specific work. |
| 15 · Wardrobe | City Starter preview includes Clementine, City Bicycle and a choice of nameplate. The $3.26 USD test price is illustrative. Verified receipts grant the saved contents. Duplicate and overlapping purchases are blocked. Pending previews can be retried or cancelled. Returning a test bundle revokes its grants. Late payment callbacks cannot resurrect it. | Final prices, real refund handling and provider approval. |

## Platform and merchant currencies

TradeCity prices private rooms, subscriptions, Wardrobe items and new ad bookings in USD. Wardrobe and booking previews verify the quoted amount and currency. Historical receipts and accepted quotes keep their original currency.

Each shop displays its own selling currency regardless of the visitor's country or the shop's shipping range. Nkuto Haven, Waakye Wura and Sips & Munchies use GHS. Sips products without a published price are unavailable for purchase. No exchange rate applies to merchant prices, order totals or payouts.

The current native checkout uses Paystack Ghana and stores integer pesewas. Store prices, minimum orders, delivery fees, receipts, messages and merchant reports use GHS. Checkout rejects a mismatched expected currency before creating the payment. Enabling additional native settlement currencies requires provider and ledger support. Shopify and WooCommerce show the currency provided by the merchant's storefront for each price and total.

## Preview booking workflow

- In Studio, open Ad bookings and set a test daily rate on a blank, enabled placement. In Merchant Insights, a verified owner of a live store can choose Advertise in the city, submit artwork and request 1–30 UTC days within the next 180 days, worldwide or in one country.
- A submission does not reserve inventory. A different Studio reviewer can approve it, creating a hold for up to 24 hours or until the start date, whichever comes first. An overlapping worldwide booking blocks every market. Two non-overlapping countries can share the same dates.
- The owner can withdraw before payment or complete a simulated payment at the submitted price. Studio can stop a campaign with a reason. The booking list shows scheduled, live and past campaigns, with eligible session impressions per creative. The payment stand-in is isolated from real funds.
- The wardrobe return control also operates on preview receipts only. No money is refunded by that control.

## Shopify pilot

The [development store guide](integrations/shopify/README.md) covers a merchant-selected collection, separate variant basket and Shopify-hosted checkout. Fixture tests and mobile browser checks passed. A real development store is still needed for a test order, cancellation and refund.

## Reading the report

- A store visit requires a second in the shop. Counter opens, product inspections and basket additions are separate actions. A shopper can skip steps. Merchant reports use anonymous session totals. Browser privacy preferences, blocked requests or repeat visits from different devices affect these estimates.
- Counter to checkout divides sessions reaching checkout at or after opening the counter by sessions opening the counter in the period. Events received in the same batch have the same timestamp. Orders paid divides created orders with a payment timestamp by all orders created in the period. Those payments include later refunds.
- Product views count deliberate detail opens or menu selections. Adds count sessions adding that product. Units count quantity in completed orders created during the period. No payment reference or buyer contact is passed through activity tracking. The reports do not claim that a particular ad produced a sale.
- Discoverability uses the country supplied by the trusted proxy. Keep direct access to the API private. Country targeting is separate from the merchant's own service area.

## Verification

The 15 December local verification passed 181 server and tooling tests, 94 commerce tests and nine operations tests. Commerce type checking and the production build passed. The commerce suite exercised artwork upload and targeted delivery, competing approvals, duplicate test payments, cancellation and return of test receipts, and Shopify market isolation. Vite still warns about large game chunks over 500 kB after minification. Measure cold loads on a phone before drawing conclusions about performance.

Run `bash ops/verify.sh` from the repository root and the sandbox checks in [the connector notes](integrations/woocommerce/README.md). Test merchant applications with `VENDOR_APPLICATIONS=on` in an isolated environment. Use one verified email to apply, a different admin to review, and a second merchant to check account isolation. Confirm the applicant sees a draft and a public shopper cannot see it. Run a test pickup and a delivery, switch filters and compare the Insights totals with the order history. Use test data throughout.

Headless Chrome checks used synthetic data at 360 and 390 px and 1220 and 1270 px desktop viewports. They covered form submission, reporting periods, light and dark mode, product details, sold-out state, basket and checkout entry, a scheduled ad expiring offline, merchant campaign submission, Studio review and simulated booking payment. A separate 390 px check covered Shopify variant selection, quantity edits and preservation of the TradeCity basket through handoff. The preview showed a $2.09 daily ad rate, a $6.27 three-day booking, GHS 33.00 pickup and GHS 45.00 delivery totals. Separate mobile catalog checks covered all three Ghanaian brands. They do not replace physical phone, controller or multi-network play testing.

## Operations and later phases

The production backup and health timers are enabled. The isolated on-host rehearsal restored the current production archive with 23 migrations, eight orders and two visit records. There were no media records to exercise that part of recovery. Encrypted off-host copies, retention policy, outbound alerts and a recovery test with real uploads remain open.

Live Xsolla and Google H5 activation are pending external approval. The gameplay and realism phase, regional infrastructure, localisation and growth work remain separate workstreams.

## Paystack for city hosting

Private City costs USD 3.99 per event. Clubhouse is USD 9.99 per 30 days, with manual renewal. No plan IDs are needed. The signed-in buyer reviews a GHS quote based on the daily ExchangeRate-API USD feed and has 10 minutes to start a hosted payment. A started payment remains tied to its original amount. Rate data older than 36 hours blocks new quotes.

Keep the preview simulator separate. Use an isolated test service with CITY_PAYSTACK=test, a Paystack test secret and a separate database. For real purchases the production API requires CITY_PAYSTACK=live, its own PAYSTACK_SECRET_KEY, https://api.paystack.co, PUBLIC_ORIGIN set to the deployed HTTPS site, a shared BOUTIQUE_ROOM_KEY of at least 32 characters and Xsolla switched off. Configure the account webhook at /api/webhooks/paystack. The service verifies transactions before fulfilment. A processed refund revokes the pass. Confirm the merchant category and currencies on the merchant account before taking real payments. Check all other uses of the platform key before connecting a live account. Real inventory, vendor payouts, wardrobe and ad bookings have separate launch requirements.

## Launch overrides

The active catalog is limited to three pets and four rides. Base avatar clothing is separate. Previous grants remain valid. No live purchases are enabled by the preview deployment. Advertising is enquiry-only. Customers can request a location from /advertise/ or a demo counter. Review enquiries under Studio → Enquiries. Legacy preview tests explicitly opt into older catalog and campaign workflows, which remain unavailable in production.

Studio → Order SMS accepts a write-only Nalo key and sender ID. No SMS is sent through Nalo on the preview. Production uses the Nalo JSON endpoint for Ghana order notices when enabled. Login codes use the existing separate authentication driver. Configure a stable, private encryption key before saving credentials. Accepted submission is not proof of delivery.

# Shopify development store preview

One merchant can offer an additional collection at an existing TradeCity counter. TradeCity reads a [Shopify Storefront collection](https://shopify.dev/docs/api/storefront/latest/queries/collection) by handle. The shopper chooses variants in a separate basket. TradeCity asks Shopify to [create a cart](https://shopify.dev/docs/api/storefront/latest/mutations/cartCreate) and shows the returned subtotal before offering the merchant's checkout link. Payment, tax, shipping and order confirmation stay with Shopify. There is no TradeCity order, settlement, automatic stock deduction or paid event from following that link.

## Setup

Use an isolated TradeCity preview and a Shopify development store with **test payments only**. TradeCity cannot verify payment mode on an external checkout. The local payment stand-in covers TradeCity payments only. Do not use a live shop or real card details.

1. Create a preview merchant with an active local product, a live generic stall and ordering enabled. Use its numeric vendor ID. The dedicated Waakye Wura and Nkuto Haven spaces are excluded. The market settings on the stall also govern the collection.
2. Select a small collection in Shopify. Publish the products to the relevant storefront. See [Shopify authentication](https://shopify.dev/docs/api/usage/authentication) for the public Storefront access token. Use product listing and cart access. Keep credentials in the commerce server environment. Never enter an Admin token or prefix this configuration with VITE.
3. Set the following values on the preview commerce process and restart it. Use your own development store settings.

| Setting | Example or source |
| --- | --- |
| TRADECITY_PREVIEW | on |
| PAYSTACK_BASE_URL | http://standin:8788 |
| PAYSTACK_SECRET_KEY | sk_test_tradecity_preview |
| SHOPIFY_PREVIEW_DOMAIN | sample-store.myshopify.com |
| SHOPIFY_PREVIEW_VENDOR | 31 |
| SHOPIFY_PREVIEW_COLLECTION | city-editions |
| SHOPIFY_PREVIEW_STOREFRONT_TOKEN | Storefront token from the development store |
| SHOPIFY_PREVIEW_CHECKOUT_HOST | Optional exact custom checkout hostname. Defaults to the store domain. |

4. Visit the merchant and select **Shopify collection**. Choose an option and add it to the basket. Check the quantity and subtotal, then continue on Shopify. Confirm the test order appears once in the development store. Return to TradeCity and check the native basket is unchanged.
5. Exercise unavailable variants, a price change, changing the audience, closing the shop, test cancellation and a refund. Clear the Shopify settings and restart the preview to disconnect.

## Limits and verification

The pilot uses Storefront API 2026-10. It accepts up to 20 products with up to 30 variants each and skips products requiring a selling plan. Oversize collections return a clear error. Only Shopify CDN thumbnails are shown. The preview basket lasts until the shopper leaves the collection or refreshes it. It accepts up to 20 distinct variants and 20 units of each. A server cache lasts 30 seconds. Checkout rereads the collection, checks the quoted price and currency for each available variant, and verifies the resulting quantities and exact checkout hostname. Shopify may apply discounts at checkout.

Run `cd commerce && node --test test/shopify.test.ts` for the local fixture tests. These cover the request and response contract and do not exercise Shopify's live GraphQL schema, payment provider, delivery or order emails. Test those in a development store before expanding access. A production rollout also needs a merchant authorization and removal process, regional pricing decisions, and a decision on order and refund synchronization.

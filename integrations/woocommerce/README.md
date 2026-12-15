# TradeCity Connect sandbox

Install the `tradecity-connect` folder as a WordPress plugin and activate it. Open **WooCommerce → TradeCity Connect**, enter the WooCommerce product IDs to publish, and generate a one-time pairing code.

The TradeCity pilot uses the isolated sandbox on onerun through `ssh -N -L 127.0.0.1:18491:127.0.0.1:18491 onerun`. The sandbox WordPress installation sets `TRADECITY_CONNECT_SANDBOX` to permit HTTP on that private path. The plugin package ships with the HTTPS requirement active.

From the TradeCity repository, pass the pairing code on standard input to `node tools/pair-woo-sandbox.mjs`. Keep the ignored `.env.woo-sandbox.local` file private. Start the paired preview with:

```sh
node --env-file=.env.woo-sandbox.local node_modules/vite/bin/vite.js --host 127.0.0.1
```

Open **Visit a shop → WooCommerce Test Store** on the loopback preview. Product IDs select parent products and their visible variants. WooCommerce owns cart totals, delivery rates and orders. The preview uses its offline payment method and checks signed order status through the connector. The status endpoint serves only TradeCity orders and returns a minimal receipt status.

**Disconnect TradeCity** revokes the connector token. Keep the connector disabled on customer storefronts until their production connection and payment gateway have been tested.

## 0.2.0 sandbox validation

The settings screen lists product names, visibility and stock for the saved selection. An invalid selection or a list over 50 items leaves the last selection unchanged. Password-protected, hidden, unpublished or unsupported products are excluded. Checkout rechecks the parent, variation membership, visibility, stock and purchase eligibility. The ordinary WooCommerce checkout path remains independent when no connector header is present.

From this folder, run the following checks before distributing the sandbox build.

```sh
php -l tradecity-connect/tradecity-connect.php
bash verify-sandbox.sh
COPYFILE_DISABLE=1 zip -X /private/tmp/tradecity-connect-0.2.0.zip tradecity-connect/tradecity-connect.php
unzip -t /private/tmp/tradecity-connect-0.2.0.zip
```

The sandbox check loads a uniquely named copy into one PHP process in the Woo test container. It uses temporary process filters and unsaved orders, with no installation or change to saved credentials. A connected, populated store with a purchasable variation is required for the positive case. Production checkout, revocation, refunds and the merchant's real payment method still need end-to-end acceptance before distribution to customers.

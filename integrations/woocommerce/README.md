# TradeCity Connect sandbox

Install the `tradecity-connect` folder as a WordPress plugin and activate it. Open **WooCommerce → TradeCity Connect**, enter the WooCommerce product IDs to publish, and generate a one-time pairing code.

The TradeCity pilot uses the isolated sandbox on onerun through `ssh -N -L 127.0.0.1:18491:127.0.0.1:18491 onerun`. The sandbox WordPress installation sets `TRADECITY_CONNECT_SANDBOX` to permit HTTP on that private path. The plugin package ships with the HTTPS requirement active.

From the TradeCity repository, pass the pairing code on standard input to `node tools/pair-woo-sandbox.mjs`. Keep the ignored `.env.woo-sandbox.local` file private. Start the paired preview with:

```sh
node --env-file=.env.woo-sandbox.local node_modules/vite/bin/vite.js --host 127.0.0.1
```

Open **Visit a shop → WooCommerce Test Store** on the loopback preview. Product IDs select parent products and their visible variants. WooCommerce owns cart totals, delivery rates and orders. The preview uses its offline payment method and checks signed order status through the connector. The status endpoint serves only TradeCity orders and returns a minimal receipt status.

**Disconnect TradeCity** revokes the connector token. Keep the connector disabled on customer storefronts until their production connection and payment gateway have been tested.

// Only the loopback development preview can reach the separate WooCommerce sandbox.
const prefix = '/__woo-sandbox/';
const storeApi = 'http://127.0.0.1:18491/wp-json/wc/store/v1/';
const routes = {
  'GET products': 'products?per_page=100',
  'GET variations': 'products?per_page=100&type=variation',
  'GET cart': 'cart',
  'POST cart/add-item': 'cart/add-item',
  'POST cart/update-item': 'cart/update-item',
  'POST cart/remove-item': 'cart/remove-item',
  'POST cart/update-customer': 'cart/update-customer',
  'POST cart/select-shipping-rate': 'cart/select-shipping-rate',
  'POST checkout': 'checkout',
};

export function wooSandbox() {
  return {
    name: 'tradecity-woo-sandbox',
    config: (_, { command }) => ({
      define: { __WOO_SANDBOX__: JSON.stringify(command === 'serve' && process.env.TRADECITY_WOO_SANDBOX === '1') },
    }),
    configureServer(server) {
      if (process.env.TRADECITY_WOO_SANDBOX !== '1') return;
      server.middlewares.use(async (request, response, next) => {
        if (!request.url.startsWith(prefix)) return next();
        const send = (status, message) => response.writeHead(status, {
          'Content-Type': 'application/json', 'Cache-Control': 'no-store',
        }).end(JSON.stringify({ message }));
        const host = request.headers.host ?? '';
        const post = request.method === 'POST';
        if (!/^127\.0\.0\.1:\d+$/.test(host) || request.socket.remoteAddress !== '127.0.0.1' ||
            (post && request.headers.origin !== 'http://' + host)) {
          return send(403, 'Open this preview on 127.0.0.1 to use test checkout.');
        }
        const target = routes[request.method + ' ' + request.url.slice(prefix.length)];
        if (!target) return send(404, 'Sandbox route unavailable.');

        const headers = { Accept: 'application/json' };
        if (request.headers['cart-token']) headers['Cart-Token'] = request.headers['cart-token'];
        let body;
        if (post) {
          if (request.headers['content-type'] !== 'application/json') return send(415, 'Expected a JSON request.');
          try {
            let size = 0;
            const chunks = [];
            for await (const chunk of request) {
              size += chunk.length;
              if (size > 8192) return send(413, 'The checkout request is too large.');
              chunks.push(chunk);
            }
            const data = JSON.parse(Buffer.concat(chunks));
            if (!data || typeof data !== 'object' || Array.isArray(data)) return send(400, 'Invalid checkout request.');
            // This preview uses WooCommerce’s offline method for every checkout.
            if (target === 'checkout') {
              data.payment_method = 'cheque';
              data.payment_data = [];
            }
            headers['Content-Type'] = 'application/json';
            body = JSON.stringify(data);
          } catch {
            return send(400, 'Invalid checkout request.');
          }
        }

        try {
          const upstream = await fetch(storeApi + target, {
            method: request.method, headers, body, redirect: 'error', signal: AbortSignal.timeout(12000),
          });
          const text = await upstream.text();
          const reply = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
          const token = upstream.headers.get('Cart-Token');
          if (token) reply['Cart-Token'] = token;
          response.writeHead(upstream.status, reply).end(text);
        } catch {
          send(502, 'The test store is unavailable. Check the private SSH connection.');
        }
      });
    },
  };
}

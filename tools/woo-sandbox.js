// Only the loopback development preview can reach the separate WooCommerce sandbox.
import { createHmac, timingSafeEqual } from 'node:crypto';

const prefix = '/__woo-sandbox/';
const storeApi = 'http://127.0.0.1:18491/wp-json/wc/store/v1/';
const connectorApi = 'http://127.0.0.1:18491/wp-json/tradecity-connect/v1/';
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

async function connector(path, token) {
  const result = await fetch(connectorApi + path, {
    headers: { Authorization: 'Bearer ' + token },
    redirect: 'error', signal: AbortSignal.timeout(8000),
  });
  if (!result.ok) throw new Error('The sandbox connector is unavailable.');
  const data = await result.json();
  if (path.startsWith('orders/')) {
    const message = [data.id, data.status, data.paid ? '1' : '0', data.refunded, data.currency].join('|');
    const expected = createHmac('sha256', token).update(message).digest();
    const signature = result.headers.get('X-TradeCity-Order-Signature') ?? '';
    if (!/^[a-f0-9]{64}$/.test(signature) || !timingSafeEqual(expected, Buffer.from(signature, 'hex'))) {
      throw new Error('WooCommerce order status could not be verified.');
    }
  }
  return data;
}

export function wooSandbox() {
  return {
    name: 'tradecity-woo-sandbox',
    config: (_, { command }) => ({
      define: { __WOO_SANDBOX__: JSON.stringify(command === 'serve' && process.env.TRADECITY_WOO_SANDBOX === '1') },
    }),
    configureServer(server) {
      if (process.env.TRADECITY_WOO_SANDBOX !== '1') return;
      const credential = process.env.TRADECITY_WOO_CONNECTOR_TOKEN?.trim();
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
        if (!/^[a-f0-9]{64}$/.test(credential ?? '')) return send(503, 'Pair the sandbox with TradeCity Connect first.');

        const headers = { Accept: 'application/json' };
        if (request.headers['cart-token']) headers['Cart-Token'] = request.headers['cart-token'];
        let data;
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
            data = JSON.parse(Buffer.concat(chunks));
            if (!data || typeof data !== 'object' || Array.isArray(data)) return send(400, 'Invalid checkout request.');
            // This preview uses WooCommerce’s offline method for every checkout.
            if (target === 'checkout') {
              data.payment_method = 'cheque';
              data.payment_data = [];
              headers['X-TradeCity-Connector'] = 'Bearer ' + credential;
            }
            headers['Content-Type'] = 'application/json';
          } catch {
            return send(400, 'Invalid checkout request.');
          }
        }

        try {
          const { products, variations } = await connector('catalog', credential);
          const allowed = new Set([...products, ...variations]);
          if (target === 'cart/add-item' && !allowed.has(data.id)) {
            return send(403, 'This product is outside the TradeCity catalog.');
          }
          if (target === 'checkout') {
            if (!headers['Cart-Token']) return send(400, 'The basket is missing.');
            const current = await fetch(storeApi + 'cart', {
              headers: { 'Cart-Token': headers['Cart-Token'] },
              redirect: 'error', signal: AbortSignal.timeout(8000),
            });
            if (!current.ok) return send(409, 'Reload your basket before checkout.');
            const { items } = await current.json();
            if (!items.length || items.some(item => !allowed.has(item.id))) {
              return send(409, 'Remove unavailable products before checkout.');
            }
          }
          const upstream = await fetch(storeApi + target, {
            method: request.method, headers, body: post ? JSON.stringify(data) : undefined,
            redirect: 'error', signal: AbortSignal.timeout(12000),
          });
          let result = await upstream.json();
          if (upstream.ok && target.startsWith('products?')) {
            const ids = new Set(target.includes('type=variation') ? variations : products);
            result = result.filter(product => ids.has(product.id));
          } else if (upstream.ok && target === 'checkout') {
            const order = await connector('orders/' + result.order_id, credential);
            if (order.id !== result.order_id || order.status !== 'on-hold' || order.paid) {
              return send(502, 'Check Orders in WooCommerce for the result before trying again.');
            }
            result = { order_id: order.id, status: order.status, payment_result: { payment_status: result.payment_result?.payment_status } };
          }
          const reply = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
          const token = upstream.headers.get('Cart-Token');
          if (token) reply['Cart-Token'] = token;
          response.writeHead(upstream.status, reply).end(JSON.stringify(result));
        } catch {
          send(502, 'The test store is unavailable. Check the private SSH connection.');
        }
      });
    },
  };
}

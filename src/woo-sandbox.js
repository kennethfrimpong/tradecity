import { merchantPrice } from '../commerce/src/lib/merchant-money.ts';
import { clear, h } from './business/kit.js';

export const wooSandboxName = 'WooCommerce Test Store';
export const wooSandboxEnabled = typeof __WOO_SANDBOX__ !== 'undefined' && __WOO_SANDBOX__ && import.meta.env.DEV;
export const wooSandboxHref = '?city=tradecity&arrival=arcade&woo-sandbox=1';

const destinations = {
  GH: { label: 'Ghana', address_1: '1 Test Market Lane', city: 'Accra', state: 'AA', postcode: '' },
  US: { label: 'United States', address_1: '10 Fictional Street', city: 'Albany', state: 'NY', postcode: '12207' },
};

function testAddress(country) {
  const { label, ...address } = destinations[country];
  return {
    ...address, country, first_name: 'TradeCity', last_name: 'Test',
    company: '', address_2: '', phone: country === 'GH' ? '0200000000' : '5185550142',
  };
}

function money(amount, { currency_code, currency_minor_unit }) {
  return merchantPrice(Number(amount) / 10 ** currency_minor_unit, currency_code);
}

function description(value) {
  const page = document.createElement('template');
  page.innerHTML = value ?? '';
  return [...page.content.childNodes].map(node => node.textContent.trim()).filter(Boolean).join(' ');
}

function photo(image, full = false) {
  const source = (full ? image?.src : image?.thumbnail) || image?.src;
  if (!source || !URL.canParse(source)) return null;
  const url = new URL(source);
  if (url.origin !== 'http://127.0.0.1:18491' || !url.pathname.startsWith('/wp-content/uploads/')) return null;
  return h('img', { src: url.href, alt: image.alt || '', loading: 'lazy', decoding: 'async' });
}

export function createWooSandbox(dialog, cue) {
  let token, groups, cart, order, receiptCart;
  let view = 'shop', busy = false, error = '', country = 'GH', quotedCountry;
  let checkoutUnconfirmed = false;
  let detail;
  const selections = new Map();

  async function api(path, payload) {
    const headers = token ? { 'Cart-Token': token } : {};
    if (payload) headers['Content-Type'] = 'application/json';
    const response = await fetch('/__woo-sandbox/' + path, {
      method: payload ? 'POST' : 'GET', headers, body: payload && JSON.stringify(payload),
    });
    const responseToken = response.headers.get('Cart-Token');
    if (responseToken) token = responseToken;
    const result = await response.json();
    if (!response.ok) throw Object.assign(new Error(result.message || 'WooCommerce rejected this request.'), { status: response.status });
    return result;
  }

  async function work(action, focus) {
    if (busy) return;
    busy = true;
    error = '';
    render(false);
    try { await action(); }
    catch (problem) { error = problem.message; }
    finally { busy = false; render(focus ?? true); }
  }

  async function load() {
    const [products, variants] = await Promise.all([api('products'), api('variations')]);
    cart = await api('cart');
    const byId = new Map(variants.map(variant => [variant.id, variant]));
    groups = products.map(product => ({
      ...product,
      choices: product.type === 'variable'
        ? product.variations.filter(variant => byId.has(variant.id)).map(variant => ({
          ...byId.get(variant.id),
          options: new Map(variant.attributes.map(attribute => [attribute.name, attribute.value])),
        }))
        : [product],
    }));
  }

  const inCart = id => cart?.items.find(item => item.id === id);
  const selected = group => group.choices.find(choice => choice.id === selections.get(group.id)) ?? group.choices[0];
  const productAvailable = product => product?.is_purchasable && product.is_in_stock;

  function optionFields(group, variant) {
    return group.attributes.filter(attribute => attribute.has_variations).map(attribute => {
      const key = attribute.name;
      const variants = group.choices.filter(choice => choice.options?.has(key));
      const values = [...new Set(variants.map(choice => choice.options.get(key)))];
      if (!values.length) return null;
      const focus = 'option-' + group.id + '-' + key;
      return h('label.woo-sandbox-variant', key, h('select', {
        disabled: busy, 'aria-label': group.name + ' ' + key.toLowerCase(), 'data-focus': focus,
        onchange(event) {
          const matching = variants.filter(choice => choice.options.get(key) === event.target.value);
          const exact = matching.find(choice => [...choice.options].every(([name, value]) => name === key || variant?.options.get(name) === value));
          selections.set(group.id, (exact ?? matching[0]).id);
          render(focus);
        },
      }, values.map(value => h('option', { value, selected: variant?.options.get(key) === value }, value))));
    });
  }

  function itemPrice(product) {
    if (!product) return null;
    const prices = product.prices;
    return h('small.woo-sandbox-price',
      product.on_sale && h('s', money(prices.regular_price, prices)),
      h('strong', money(prices.price, prices)),
      !productAvailable(product) ? 'Sold out' : product.low_stock_remaining ? product.low_stock_remaining + ' left' : null);
  }

  function change(product, delta, focus) {
    return work(async () => {
      const item = inCart(product.id);
      cart = !item
        ? await api('cart/add-item', { id: product.id, quantity: 1 })
        : delta === -1 && item.quantity === 1
          ? await api('cart/remove-item', { key: item.key })
          : await api('cart/update-item', { key: item.key, quantity: item.quantity + delta });
      quotedCountry = undefined;
    }, focus);
  }

  async function quote() {
    quotedCountry = undefined;
    const shipping = testAddress(country);
    cart = await api('cart/update-customer', {
      shipping_address: shipping,
      billing_address: { ...shipping, email: 'woo-test@example.invalid' },
    });
    const rates = cart.shipping_rates[0]?.shipping_rates ?? [];
    const rate = rates.find(item => item.selected) ?? rates[0];
    if (!rate) throw new Error('WooCommerce did not return a delivery rate.');
    if (!rate.selected) cart = await api('cart/select-shipping-rate', {
      package_id: cart.shipping_rates[0].package_id, rate_id: rate.rate_id,
    });
    quotedCountry = country;
  }

  async function placeOrder() {
    const shipping = testAddress(country);
    try {
      const result = await api('checkout', {
        shipping_address: shipping,
        billing_address: { ...shipping, email: 'woo-test@example.invalid' },
        expected_total: cart.totals.total_price,
      });
      if (!result.order_id || result.status !== 'on-hold' || result.payment_result?.payment_status !== 'success') {
        throw new Error('WooCommerce did not confirm the test order.');
      }
      order = result;
      receiptCart = cart;
      view = 'receipt';
      cue('order-paid');
    } catch (problem) {
      if (!problem.status || problem.status >= 500) {
        checkoutUnconfirmed = true;
        throw new Error('The order result could not be verified. Check the sandbox’s Orders screen before placing another test order.');
      }
      throw problem;
    }
  }

  const button = (label, onclick, options = {}) => h('button.real-secondary', { type: 'button', onclick, ...options }, label);
  const primary = (label, onclick, disabled = false) => h('button.district-primary', { type: 'button', onclick, disabled }, label);
  const total = (amount, totals) => h('div.real-basket-total', h('small', 'Basket subtotal'), h('strong', money(amount, totals)));
  const actions = (...children) => h('footer.real-actions', children);

  function productRow(group) {
    const product = selected(group);
    const qty = product ? inCart(product.id)?.quantity ?? 0 : 0;
    const image = photo(product?.images[0] ?? group.images[0]);
    const controls = product && h('div.quantity',
      h('button', {
        type: 'button', 'aria-label': 'Remove ' + group.name, disabled: busy || !qty,
        'data-focus': 'remove-' + group.id, onclick: () => change(product, -1, 'remove-' + group.id),
      }, '−'),
      h('span', qty),
      h('button', {
        type: 'button', 'aria-label': 'Add ' + group.name, disabled: busy || !productAvailable(product) || qty >= 20,
        'data-focus': 'add-' + group.id, onclick: () => change(product, 1, 'add-' + group.id),
      }, '+'));
    return h('li.woo-sandbox-item',
      image && button(image, () => { detail = group; render(); }, { className: 'woo-sandbox-photo', 'aria-label': 'View ' + group.name }),
      h('div.woo-sandbox-copy', button(group.name, () => { detail = group; render(); }, { className: 'woo-sandbox-item-name' }),
        h('small', description(group.short_description)), optionFields(group, product), itemPrice(product)), controls);
  }

  function productDetails(group) {
    const product = selected(group) ?? group;
    const images = [...new Map([...product.images, ...group.images].map(image => [image.id, image])).values()];
    const facts = [
      ['SKU', product.sku],
      ['Category', group.categories.map(category => description(category.name)).join(', ')],
      ['Weight', product.weight && product.formatted_weight],
      ['Dimensions', Object.values(product.dimensions).some(Boolean) && product.formatted_dimensions],
    ];
    return [
      h('div.woo-sandbox-gallery', images.map(image => photo(image, true))),
      h('p.real-hint', description(group.description)), optionFields(group, product),
      product !== group && h('p.real-hint', description(product.description)),
      itemPrice(product),
      h('dl.woo-sandbox-facts', facts.filter(([, value]) => value).map(([label, value]) => h('div', h('dt', label), h('dd', value)))),
    ];
  }

  function summary(orderCart, delivery) {
    const totals = orderCart.totals;
    return h('ul.real-summary',
      orderCart.items.map(item => {
        const variation = item.variation.map(attribute => attribute.value).filter(value => !item.name.includes(value)).join(' · ');
        return h('li', h('span', item.quantity + ' × ' + item.name, variation ? ' · ' + variation : ''),
          h('span', money(item.totals.line_total, totals)));
      }),
      delivery && h('li', h('span', 'Delivery'), h('span', money(totals.total_shipping, totals))),
      h('li.total', h('span', delivery ? 'Total' : 'Subtotal'),
        h('span', money(delivery ? totals.total_price : totals.total_items, totals))));
  }

  function render(focus = true) {
    if (!dialog.open) return;
    const title = h('h1', { tabIndex: -1 }, detail?.name || (view === 'receipt' ? 'Test order confirmed' : view === 'review' ? 'Test checkout' : wooSandboxName));
    const header = h('header.atlas-head', h('div', h('small', 'WooCommerce sandbox'), title),
      h('button.district-close', { type: 'button', 'aria-label': 'Close shop', onclick: () => dialog.close() }, '×'));
    const note = h('p.real-note', 'Test orders use sample details and no payment is taken.');
    let content, footer;
    if (detail) {
      const product = selected(detail);
      footer = actions(button('Back to shop', () => { detail = null; render(); }),
        primary('Add to basket', () => change(product, 1), busy || !productAvailable(product) || (inCart(product?.id)?.quantity ?? 0) >= 20));
      content = productDetails(detail);
      if (inCart(product?.id)) content.push(h('p.real-hint', inCart(product.id).quantity + ' in your basket'));
    } else if (view === 'receipt') {
      content = [h('p.real-receipt-meta', h('strong', 'WooCommerce order #' + order.order_id), h('span.real-chip.s-paid', 'On hold')),
        note, summary(receiptCart, true)];
      footer = actions(primary('Start another test order', () => work(async () => {
        token = undefined;
        await load();
        checkoutUnconfirmed = false;
        view = 'shop';
      }), busy));
    } else if (view === 'review') {
      const address = testAddress(country);
      const quoted = quotedCountry === country;
      content = [note, h('div.real-form', h('label', 'Ship to', h('select', {
        'data-focus': 'country', disabled: busy || checkoutUnconfirmed,
        onchange(event) { country = event.target.value; work(quote, 'country'); },
      }, Object.entries(destinations).map(([code, { label }]) => h('option', { value: code, selected: country === code }, label))))),
      h('p.real-hint', 'Sample address · ' + address.address_1 + ', ' + address.city), summary(cart, quoted)];
      footer = actions(button('Back to shop', () => { view = 'shop'; render(); }, { disabled: busy || checkoutUnconfirmed }),
        !quoted && error && primary('Retry delivery quote', () => work(quote), busy),
        primary('Place test order', () => work(placeOrder), busy || !quoted || checkoutUnconfirmed));
    } else if (groups) {
      content = [note, h('ul.stock-list.real-list', groups.map(productRow)),
        cart.items.length ? h('p.real-hint', 'Delivery is calculated at checkout.') : null];
      footer = actions(total(cart.totals.total_items, cart.totals), primary('Review basket', () => work(async () => {
        view = 'review';
        await quote();
      }), busy || !cart.items.length));
    } else {
      content = [h('p.real-hint', busy ? 'Loading the WooCommerce catalog…' : 'The test catalog could not load.')];
      footer = !busy && actions(primary('Retry catalog', () => work(load)));
    }

    clear(dialog, header, h('div.real-body', content, error && h('p.real-error', { role: 'alert' }, error),
      busy && groups && h('p.real-hint', { role: 'status' }, 'Updating WooCommerce…')), footer);
    if (typeof focus === 'string') {
      (dialog.querySelector(`[data-focus="${focus}"]:not(:disabled)`) ?? title).focus({ preventScroll: true });
    } else if (focus) {
      dialog.scrollTop = 0;
      title.focus();
    }
  }

  return {
    open() {
      dialog.classList.add('real-counter', 'woo-sandbox-counter');
      dialog.showModal();
      if (!groups && !busy) work(load);
      else render();
    },
    close() {
      if (dialog.classList.contains('woo-sandbox-counter')) dialog.classList.remove('real-counter', 'woo-sandbox-counter');
    },
  };
}

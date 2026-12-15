import { merchantPrice } from '../commerce/src/lib/merchant-money.ts';
// This basket belongs to a development store. Its variants and prices must never
// enter the native order flow, even if a shopper also has a TradeCity basket.
import { api, clear, h } from './business/kit.js';
import './shopify-counter.css';

function money(price) {
  return merchantPrice(Number(price.amount),price.currencyCode);
}
const options = variant => variant.selectedOptions
  .filter(o => o.value !== 'Default Title')
  .map(o => o.value).join(' / ');

export function openShopify(dialog, store, { head, actions, secondary, canOrder, back }) {
  const path = '/shops/' + store.vendorId + '/shopify';
  const cart = new Map();
  const body = h('div.real-body.shopify-preview');
  const footer = actions();
  const attached = () => dialog.open && dialog.contains(body);
  const backButton = secondary('Back to shop', { onclick: back });
  const review = h('button.district-primary', { onclick: () => showReview() });
  const status = h('p', { role: 'status' });
  const heading = head(store.name, 'Shopify collection');
  clear(dialog, heading, body, footer);
  heading.querySelector('h1')?.focus();
  let shelf;

  function browse() {
    if (!body.contains(shelf)) {
      clear(body, shelf);
      clear(footer, backButton, review);
    }
    const count = [...cart.values()].reduce((sum, item) => sum + item.quantity, 0);
    review.textContent = 'Review basket (' + count + ')';
    review.disabled = !count;
  }

  function card(product) {
    const variants = product.variants;
    const select = h('select', { 'aria-label': product.title + ' options', onchange: update },
      variants.map(v => h('option', { value: v.id },
        [options(v), money(v.price), v.availableForSale ? '' : 'Sold out'].filter(Boolean).join(' · '))));
    select.selectedIndex = Math.max(0, variants.findIndex(v => v.availableForSale));
    const image = h('div');
    const add = h('button.real-secondary', { onclick: () => {
      const variant = variants[select.selectedIndex];
      const quantity = (cart.get(variant.id)?.quantity ?? 0) + 1;
      cart.set(variant.id, { title: product.title, variant, quantity });
      if (cart.size === 20) cards.forEach(c => c.update());
      else update();
      browse();
      add.focus({ preventScroll: true });
    } });
    function update() {
      const v = variants[select.selectedIndex];
      const count = cart.get(v.id)?.quantity ?? 0;
      clear(image, v.image ? h('img', { alt: product.title, src: v.image, loading: 'lazy', referrerPolicy: 'no-referrer' }) : null);
      add.disabled = !canOrder() || !v.availableForSale || count >= 20 || (!count && cart.size >= 20);
      add.textContent = !v.availableForSale ? 'Sold out' : count ? 'Add another · ' + count + ' in basket' : 'Add to basket';
    }
    update();
    return { update, node: h('article', image, h('h3', product.title),
      product.description ? h('details', h('summary', 'Details'), h('p', product.description)) : null,
      select, add) };
  }

  let cards = [];
  function showReview() {
    const edit = secondary('Edit selection', { onclick: () => {
      cards.forEach(c => c.update());
      browse();
      review.focus();
    } });
    const rows = [...cart.values()].map(({ title, variant, quantity }) => {
      const remove = secondary('−', { 'aria-label': 'Remove one ' + title, onclick: () => {
        if (quantity === 1) cart.delete(variant.id);
        else cart.get(variant.id).quantity--;
        if (cart.size) showReview();
        else edit.click();
      } });
      return h('div.shopify-line', h('div', h('b', [title, options(variant)].filter(Boolean).join(' · ')),
        h('div', quantity + ' × ' + money(variant.price))), remove);
    });
    const submit = h('button.district-primary', { disabled: !canOrder(), onclick: async () => {
      const lines = [...cart.values()].map(({variant, quantity}) => ({ id: variant.id, price: variant.price, quantity }));
      body.inert = true;
      submit.disabled = edit.disabled = true;
      status.textContent = 'Checking prices and stock…';
      try {
        const result = await api(path + '/checkout', { method: 'POST', body: { lines } });
        if (!attached()) return;
        status.textContent = 'Shopify subtotal ' + money(result.subtotal) + '. Review shipping and taxes on Shopify.';
        clear(footer, edit, h('a.district-primary', { href: result.checkoutUrl, target: '_blank',
          rel: 'noopener noreferrer' }, 'Continue to Shopify'));
      } catch (error) {
        if (!attached()) return;
        status.textContent = error.message;
        clear(footer, edit, secondary('Refresh collection', { onclick: load }));
      } finally {
        body.inert = false;
        edit.disabled = false;
      }
    } }, 'Check availability');
    status.textContent = 'Development store. Checkout opens on Shopify. Use test payments only.';
    clear(body, h('h2', 'Shopify basket'), rows, status);
    clear(footer, edit, submit);
    body.querySelector('h2').tabIndex = -1;
    body.querySelector('h2').focus();
  }

  async function load() {
    clear(footer, backButton);
    clear(body, h('p', { role: 'status' }, 'Loading collection…'));
    try {
      const data = await api(path + '/collection');
      if (!attached()) return;
      cart.clear();
      cards = data.products.map(card);
      shelf = h('section', h('h2', data.title),
        h('p', 'Development store · Separate basket and checkout on Shopify.'),
        !canOrder() ? h('p.real-note', 'Ordering is paused.') : null,
        cards.length ? h('div.shopify-grid', cards.map(c => c.node)) : h('p', 'No products in this collection.'));
      browse();
    } catch (error) {
      if (attached()) clear(body, h('p', { role: 'alert' }, error.message), secondary('Try again', { onclick: load }));
    }
  }
  load();
}

import {merchantActivity} from './merchant-activity.js';
import {shopAction} from './city-visit.js';
// Buying from a real store in the street: the counter shows the vendor's own products, photos
// and prices; checkout signs the shopper in (SMS or email code), takes pickup or delivery,
// and pays through Paystack. Real orders never touch the play wallet. "My orders" follows
// them afterwards. Vendor text is always set as text, never as HTML.
import './real-shop.css';
import { senderPanel } from './meal-invite.js';
import { mealNotice } from './wura-packs.js';
import { kioskShelf, kioskState, productGroup, warmKiosk } from './store-kiosk.js';
import { uploadedThumbnail } from './store-photos.js';
import { shopHeading } from './shop-identity.js';
import { shopReachBadge, shopServiceArea } from './shop-reach.js';
import { feature } from './platform-features.js';
import { api, shopPrice, clear, h, STATUS } from './business/kit.js';

let me = null;                                   // the signed-in shopper, once known
let preview = false;
async function whoAmI() {
  if (!me) {
    const session = await api('/auth/me');
    preview = Boolean(session.preview);
    me = session.user;
  }
  return me;
}
const baskets = new Map();                       // vendor id → Map(product id → qty)
const localPhone = phone => phone?.startsWith('+233') ? '0' + phone.slice(4) : phone ?? '';
export const SHOPPER_STATUS = { ...STATUS, paid: 'Waiting for the store', accepted: 'Accepted — being prepared' };
const chip = status => h(`span.real-chip.s-${status}`, SHOPPER_STATUS[status] ?? status);

function realShelf(shop) {
  return {products:shop.real.products,group:p=>productGroup(p,shop.id),
    photo:p=>uploadedThumbnail(p.photo),price:p=>p.price,available:p=>p.stock!==0};
}

// Paystack's popup script loads only when someone pays.
let paystackScript;
export function paystackPopup() {
  paystackScript ??= new Promise((done, fail) => {
    const s = h('script', { src: 'https://js.paystack.co/v2/inline.js', async: true, onload: done, onerror: () => { paystackScript = null; fail(new Error('Couldn’t reach Paystack. Check your connection.')); } });
    document.head.append(s);
  });
  return paystackScript.then(() => new window.PaystackPop());
}

export function createRealCounter(dialog, viewOrder, shopHelp, cue = () => {}) {
  const pending = new Map();
  let store,view,shelf,catalog,identity,returnToMenu,treat;
  let wura=false;
  const active = () => pending.get(store?.vendorId);
  const redraw = attempt => { if (active() === attempt && view === 'paying') draw(); };
  const basket = () => { if (!baskets.has(store.vendorId)) baskets.set(store.vendorId, new Map()); return baskets.get(store.vendorId); };
  const lines = () => store.products.filter(p => basket().get(p.id)).map(p => ({ ...p, qty: basket().get(p.id) }));
  const subtotal = () => lines().reduce((sum, l) => sum + l.price * l.qty, 0);
  const canOrder = () => !(store.preview && import.meta.env.PROD) && feature('ordering').enabled && store.open && store.acceptingOrders;

  const head = (kicker, title, badge = false) => h('header.atlas-head', shopHeading(identity,
    h('div.real-kicker', badge ? h('span.merchant-mark', store.preview ? 'Demo orders' : 'Real shop') : null, h('small', kicker), shopReachBadge(store.serviceArea)),
    h('h1', { tabIndex: -1 }, title)),
    h('button.district-close', { 'data-close': '', 'aria-label': 'Close shop' }, '×'));
  const content = (...children) => h('div.real-body', children);
  const actions = (...buttons) => h('footer.real-actions', buttons);
  const secondary = (label, props) => h('button.real-secondary', props, label);
  function draw(focus = true) {
    // A payment can finish after the shopper has walked away; the receipt waits for next time.
    if (!dialog.open || !store) return;
    clear(dialog, ({ browse, checkout, paying })[view]());
    if (focus) dialog.querySelector('h1')?.focus();
  }

  function browse() {
    const cart = basket();
    const card = (p,loading) => {
      const qty = cart.get(p.id) ?? 0, max = Math.min(20, p.stock ?? 20), soldOut = p.stock === 0;
      const change = d => () => {
        if(d>0)merchantActivity(store,'basket_add',p.id);
        if(wura&&d>0)shopAction(store.preview?'wura-demo-bag':'wura-bag');
        const n = Math.max(0, Math.min(max, qty + d)); n ? cart.set(p.id, n) : cart.delete(p.id); draw(false); dialog.querySelector(`[data-p="${p.id}${d}"]`)?.focus(); };
      const inspect=()=>{
        merchantActivity(store,'product_view',p.id);
        const back=secondary('Back to products',{onclick:()=>{
          draw(false);
          dialog.querySelector(`[data-inspect="${p.id}"]`)?.focus();
        }});
        const add=h('button.district-primary',{disabled:soldOut||qty>=max||!canOrder(),onclick:change(1)},
          soldOut?'Sold out':qty>=max?'Basket limit reached':!canOrder()?'Orders paused':'Add to basket');
        clear(dialog,head(store.name,p.name),content(h('section.real-product-focus',
          p.photo?h('img',{src:p.photo,alt:p.name}):null,
          h('div',h('strong',shopPrice(p.price)),p.unit?h('p',p.unit):null,
            p.description?h('p',p.description):null,qty?h('small',qty+' in basket'):null))),
          actions(back,add));
        dialog.querySelector('h1')?.focus();
      };
      return h('article.kiosk-item-card', { dataset: { inBasket: qty > 0, soldOut } }, qty ? h('span.kiosk-in-basket', { 'aria-label': `${qty} in basket` }, qty) : null, p.photo ? h('button.real-inspect-photo',{type:'button',onclick:inspect,'aria-label':'View '+p.name},
          h('img', {loading,decoding:'async',src:shelf.photo(p),alt:''})) : null,
        h('div.kiosk-item-text',h('button.real-inspect-name',{type:'button',dataset:{inspect:p.id},onclick:inspect},p.name),p.unit?h('small',p.unit):null,p.description?h('small',p.description):null,h('b',shopPrice(p.price)),
          soldOut?h('small.kiosk-stock',{dataset:{level:'out'}},'Sold out'):p.stock!==null&&p.stock<=5?h('small.kiosk-stock',{dataset:{level:'low'}},`${p.stock} left`):null,
          h('div.quantity', h('button', { 'aria-label': `Remove ${p.name}`, 'data-p': `${p.id}-1`, disabled: !qty, onclick: change(-1) }, '−'), h('span', qty),
            h('button', { 'aria-label': `Add ${p.name}`, 'data-p': `${p.id}1`, disabled: soldOut || qty >= max || !canOrder(), onclick: change(1) }, '+'))));
    };
    const closed = !feature('ordering').enabled ? feature('ordering').message || 'New orders are paused.' : !store.acceptingOrders ? `${store.name} isn’t taking orders right now.` : !store.open ? `${store.name} is closed now. You can look, and order when it opens.` : null;
    return [head(store.category ?? 'TradeCity', store.name, true),
      content(store.tagline ? h('p.real-tagline', store.tagline) : null, closed ? h('p.real-note', closed) : null,
        store.shopify && !import.meta.env.PROD ? secondary('Shopify collection', { style:'margin-bottom:14px', onclick: async event => {
          const trigger = event.currentTarget;
          trigger.disabled = true;
          try {
            const {openShopify} = await import('./shopify-counter.js');
            if (dialog.open && dialog.contains(trigger)) openShopify(dialog, store, {
              head, actions, secondary, canOrder, back: () => draw(),
            });
          } catch {
            trigger.disabled = false;
            trigger.textContent = 'Retry Shopify collection';
          }
        } }) : null,
        shopHelp?.link(store),kioskShelf({...shelf,state:catalog,card})),
      actions(h('div.real-basket-total', h('small', 'Basket total'), h('strong', shopPrice(subtotal()))),
        h('button.district-primary', { disabled: !lines().length || !canOrder(), onclick: () => { view = 'checkout'; draw(); } }, 'Checkout'))];
  }

  // One page: sign in if needed, then how to get it, a contact number, and the total.
  function checkout() {
    merchantActivity(store,'checkout_start');
    if(wura)shopAction(store.preview?'wura-demo-checkout':'wura-checkout');
    const body = content(h('p.real-hint', 'Loading checkout…'));
    const help=shopHelp?.link(store);
    const footer = actions(secondary(returnToMenu?'Edit order':'Back to shop', { onclick: () => {
      if(returnToMenu)return returnToMenu();
      view = 'browse'; draw();
    } }));
    // A different tab may have switched accounts since the last checkout.
    me=null;
    whoAmI().then(user => {
      if(preview && import.meta.env.PROD)return clear(body,h('p.real-hint','The store is not taking orders yet.'));
      if (dialog.open && dialog.contains(body)) user ? details(body, footer, user) : signIn(body, footer);
    }).catch(e => clear(body, h('p.real-error', e.message)));
    return [head(store.name, treat?'Treat a friend':'Checkout'), help, body, footer];
  }

  // Signing in shouldn't hide what you're about to buy.
  const basketSummary = () => h('ul.real-summary.real-basket-preview', lines().map(l => h('li', h('span', `${l.qty} × ${l.name}`), h('span', shopPrice(l.price * l.qty)))),
    h('li.total', h('span', 'Basket total'), h('span', shopPrice(subtotal()))));

  function signIn(body, footer) {
    if (preview) {
      const problem = h('p.real-error');
      clear(body, basketSummary(), h('h2', 'Try a demo order'), h('p.real-hint', 'Use sample details. Checkout simulates payment without charging you.'),
        h('button.district-primary', { onclick: async e => {
          const button = e.currentTarget;
          button.disabled = true;
          try {
            const { user } = await api('/auth/guest', { method: 'POST' });
            me = user;
            if (dialog.open && dialog.contains(body)) details(body, footer, user);
          } catch (err) { problem.textContent = err.message; button.disabled = false; }
        } }, 'Continue to test checkout'), problem);
      return;
    }
    const address = h('input', { type: 'text', autocomplete: 'tel email', placeholder: '024 123 4567 or you@example.com', required: true });
    const code = h('input', { type: 'text', inputMode: 'numeric', autocomplete: 'one-time-code', maxLength: 6, placeholder: '6-digit code', required: true });
    const note = h('p.real-hint', 'Ghana numbers get a text with a code; anyone else, an email.');
    const problem = h('p.real-error');
    const step2 = h('form.real-form', { hidden: true, onsubmit: async e => {
      e.preventDefault(); problem.textContent = '';
      try {
        await api('/auth/verify', { method: 'POST', body: { address: address.value, code: code.value } });
        me = null;
        const user = await whoAmI();
        if (dialog.open && dialog.contains(body)) details(body, footer, user);
      }
      catch (err) { problem.textContent = err.message; }
    } }, h('label', 'Code', code), h('button.district-primary', { type: 'submit' }, 'Continue'));
    const step1 = h('form.real-form', { onsubmit: async e => {
      e.preventDefault(); problem.textContent = '';
      try {
        const r = await api('/auth/code', { method: 'POST', body: { address: address.value } });
        note.textContent = `We sent a code to ${r.sentTo}.`; step1.hidden = true; step2.hidden = false; code.focus();
      } catch (err) { problem.textContent = err.message; }
    } }, h('label', 'Your phone number or email', address), h('button.district-primary', { type: 'submit' }, 'Send me a code'));
    clear(body, basketSummary(), h('h2', 'Sign in to order'), note, step1, step2, problem);
    address.focus();
  }

  function details(body, footer, user) {
    if(treat) return senderPanel({body,footer,preview,store,items:lines().map(l=>({productId:l.id,qty:l.qty})),
      summary:basketSummary(),submit:placeOrder,back:returnToMenu});
    const zones = store.delivery.enabled ? store.delivery.zones : [];
    const ways = [store.pickup.enabled && 'pickup', zones.length && 'delivery'].filter(Boolean);
    let way = ways[0];
    const zone = h('select', zones.map(z => h('option', { value: z.id }, `${z.name} · ${shopPrice(z.fee)}${z.eta ? ' · ' + z.eta : ''}`)));
    const address = h('textarea', { rows: 2, maxLength: 300, value: preview ? '12 Sample Street' : '', placeholder: 'House number, street, landmark', required: true, readOnly: preview });
    const phone = h('input', { type: 'tel', value: preview ? '020 000 0000' : localPhone(user.phone), placeholder: '024 123 4567', required: true, readOnly: preview, autocomplete: preview ? 'off' : 'tel' });
    const sms=h('input',{type:'checkbox'});
    const service = lines().some(l => l.kind === 'service');
    const note = h('textarea', { rows: 2, maxLength: 300, placeholder: service ? 'Preferred day and time' : 'Anything the store should know' });
    const where = h('div.real-fulfilment'), summary = h('div.real-order-summary'), problem = h('p.real-error', { role: 'alert' });
    const pay = h('button.district-primary', { type: 'submit', form: 'real-checkout-form' });
    const fee = () => way === 'delivery' ? zones.find(z => String(z.id) === zone.value)?.fee ?? 0 : 0;
    function refresh() {
      clear(where, way === 'pickup'
        ? h('p.real-hint', 'Collect from the store', store.pickup.address ? `: ${store.pickup.address}` : '', store.pickup.notes ? `. ${store.pickup.notes}` : '.')
        : [h('label', 'Deliver to', zone), h('label', 'Address', address)]);
      const short = store.minOrder && subtotal() < store.minOrder;
      clear(summary, h('h2', 'Order summary'), h('ul.real-summary', lines().map(l => h('li', h('span', `${l.qty} × ${l.name}`), h('span', shopPrice(l.price * l.qty)))),
        way === 'delivery' ? h('li', h('span', 'Delivery'), h('span', shopPrice(fee()))) : null,
        h('li.total', h('span', 'Total'), h('span', shopPrice(subtotal() + fee())))),
        short ? h('p.real-error', `${store.name} takes orders from ${shopPrice(store.minOrder)}.`) : null);
      pay.textContent = `${preview ? 'Test pay' : 'Pay'} ${shopPrice(subtotal() + fee())}`; pay.disabled = Boolean(short);
    }
    zone.onchange = refresh;
    const choice = ways.length > 1 ? h('div.real-ways', { role: 'group', 'aria-label': 'Pickup or delivery' }, ways.map(w =>
      h('button', { type: 'button', 'aria-pressed': String(w === way), onclick: e => { way = w; for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); refresh(); } },
        w === 'pickup' ? 'Pickup' : 'Delivery'))) : null;
    const form = h('form.real-form', { id: 'real-checkout-form', onsubmit: async e => {
      e.preventDefault();
      const items = lines().map(l => ({ productId: l.id, qty: l.qty }));
      await placeOrder({
        vendorId: store.vendorId, items, expectedCurrency: store.currency, expectedTotal: subtotal()+fee(), fulfilment: way,
        zoneId: way === 'delivery' ? Number(zone.value) : undefined, address: way === 'delivery' ? address.value : undefined,
        contactPhone: phone.value, smsUpdates:!preview&&sms.checked, note: note.value || undefined,
      });
    } }, h('h2', 'Pickup or delivery'), choice, where, h('label', preview ? 'Sample contact phone' : 'Contact phone', phone),
      preview?null:h('label',sms,' Text order updates to this Ghana number'),
      service ? h('label', 'When would you like it?', note)
        : h('details.real-note-field', h('summary', 'Add a note'), h('label', 'Note for the store', note)),
      summary, returnToMenu ? h('p.real-hint', mealNotice) : null, problem,
      h('p.real-hint', preview ? 'Test payment only. Use sample details.' : 'Pay with MoMo or card through Paystack. The store confirms your order after payment.'));
    if (!ways.length) return clear(body, h('p.real-error', `${store.name} isn’t set up for pickup or delivery yet.`));
    clear(body, form);
    footer.append(pay);
    refresh();
  }

  async function placeOrder(payload) {
    if (active()) return;
    const attempt = { vendorId: store.vendorId, error: '', busy: true };
    pending.set(attempt.vendorId, attempt);
    view = 'paying';
    draw();
    try {
      const r = await api('/orders', { method: 'POST', body: payload });
      attempt.code = r.code;
      await startPaying(attempt, r);
    } catch (err) { attempt.error = err.message; if(active()===attempt&&dialog.open)cue('order-failed'); }
    finally { attempt.busy = false; redraw(attempt); }
  }

  // Paystack's popup on the real service; on this machine's stand-in, its own test page.
  async function startPaying(attempt, r) {
    attempt.error = '';
    attempt.accessCode = r.accessCode;
    attempt.authorizationUrl = r.authorizationUrl;
    if (active() !== attempt || !dialog.open) {
      attempt.error = 'Open checkout when you’re ready to pay.';
      return;
    }
    if(preview){
      await api('/orders/'+attempt.code+'/test-checkout',{method:'POST'});
      await verify(attempt);
      return;
    }
    if (r.accessCode.startsWith('dev_')) {
      attempt.error = 'Open the test checkout to finish payment.';
      return;
    }
    const popup = await paystackPopup();
    if (active() !== attempt || !dialog.open) {
      attempt.error = 'Open checkout when you’re ready to pay.';
      return;
    }
    popup.resumeTransaction(r.accessCode, {
      onSuccess: () => verify(attempt),
      onCancel: () => verify(attempt),
      onError: e => verify(attempt, e?.message ?? 'Payment failed.', true),
    });
  }

  async function verify(attempt, pendingMessage = 'Payment is still pending.', declined = false) {
    if (pending.get(attempt.vendorId) !== attempt || attempt.checking) return;
    attempt.checking = true;
    try {
      const { order } = await api(`/orders/${attempt.code}/verify`, { method: 'POST' });
      if (pending.get(attempt.vendorId) !== attempt) return;
      const wasPaid=Boolean(attempt.order?.paidAt);
      attempt.order = order;
      if (order.paidAt) baskets.delete(attempt.vendorId);
      if(active()===attempt&&dialog.open){
        if(order.paidAt&&!wasPaid)cue('order-paid');
        else if(!order.paidAt&&declined)cue('order-failed');
      }
      attempt.error = pendingMessage;
    } catch (err) { attempt.error = err.message; }
    finally { attempt.checking = false; redraw(attempt); }
  }

  function paying() {
    const attempt = active();
    if (attempt.order?.paidAt) return receipt(attempt.order);
    const closed = attempt.order && attempt.order.status !== 'pending_payment';
    const back = () => {
      pending.delete(attempt.vendorId);
      if(returnToMenu)return returnToMenu();
      view = 'browse'; draw();
    };
    if (closed || (attempt.error && !attempt.code)) return [head(store.name, 'Checkout'),
      content(closed ? chip(attempt.order.status) : h('p.real-error', attempt.error)),
      actions(secondary('Back to shop', { onclick: back }))];
    if (attempt.busy) return [head(store.name, 'Opening checkout'), content(h('div.real-spinner', { 'aria-hidden': true }))];
    return [head(store.name, 'Payment'), content(h('p.real-hint', attempt.error || 'Finish the payment in the Paystack window.')),
      actions(
        secondary('Cancel order', { disabled: attempt.checking, onclick: async e => {
          e.currentTarget.disabled = true;
          try { await api(`/orders/${attempt.code}/cancel`, { method: 'POST' }); }
          catch (err) { await verify(attempt, err.message); return; }
          if (active() === attempt) back();
          else pending.delete(attempt.vendorId);
        } }),
        secondary('Check payment', { disabled: attempt.checking, onclick: e => { e.currentTarget.disabled = true; verify(attempt); } }),
        preview||attempt.accessCode&&!attempt.accessCode.startsWith('dev_') ? h('button.district-primary',{disabled:attempt.checking,onclick:async()=>{
          attempt.busy=true;redraw(attempt);
          try{await startPaying(attempt,attempt);}catch(err){attempt.error=err.message;}
          finally{attempt.busy=false;redraw(attempt);}
        }},'Resume payment') :
        h('a.district-primary', { href: attempt.authorizationUrl, target: '_blank', rel: 'noopener', onclick: () => { attempt.hosted = true; } }, 'Open checkout'))];
  }

  function receipt(o) {
    const placed = ['paid', 'accepted', 'ready', 'out_for_delivery', 'completed'].includes(o.status);
    return [head(`Order ${o.code}`, placed ? 'Order placed' : 'Order status'), content(
      h('div.real-receipt-meta', h('strong', o.store), chip(o.status)),
      h('ul.real-summary', o.items.map(i => h('li', h('span', `${i.qty} × ${i.name}`), h('span', shopPrice(i.price * i.qty)))),
        o.deliveryFee ? h('li', h('span', `Delivery${o.zone?' · '+o.zone:''}`), h('span', shopPrice(o.deliveryFee))) : null,
        h('li.total', h('span', preview ? 'Test total' : 'Total paid'), h('span', shopPrice(o.total)))),
      placed ? h('p.real-hint', o.treat?'Your friend can track this meal from the invitation.':o.fulfilment === 'pickup' ? `Pickup${o.pickup?.address ? ` at ${o.pickup.address}` : ' at the store'}` : `Delivery to ${o.address}`) : null),
    actions(secondary(returnToMenu ? (dialog.closest('.at-supper')?'Back to table':'Back to restaurant') : 'Back to street', { 'data-close': '' }), h('button.district-primary', { onclick: () => {
      dialog.close();
      viewOrder(o.code);
    } }, 'Track order'))];
  }

  dialog.addEventListener('click', e => { if (store && e.target.closest('[data-close]')) dialog.close(); });
  window.addEventListener('focus', () => {
    const attempt = active();
    if (!dialog.open || !attempt?.hosted || attempt.order?.paidAt) return;
    attempt.hosted = false;
    verify(attempt, attempt.error || undefined);
  });
  return {
    prepare(shop) { warmKiosk(realShelf(shop)); },
    open(shop, items, branding, returnMenu, gift=false) {
      wura=shop.id==='ama'&&/^waakye wura(\b|$)/i.test(shop.real.name);
      if(wura)shopAction('wura-menu');
      treat=gift;
      returnToMenu=returnMenu;
      store={...shop.real,serviceArea:shopServiceArea(shop)};shelf=realShelf(shop);catalog=kioskState();identity=branding;
      merchantActivity(store,'counter_open');
      dialog.classList.add('real-counter','store-kiosk');
      const attempt = active();
      if(items && !attempt) {
        const cart=basket();
        if(returnMenu)cart.clear();
        for(const {productId,qty} of items)if(store.products.some(product=>product.id===productId))
          cart.set(productId,qty);
      }
      view = attempt ? 'paying' : items && lines().length && canOrder() ? 'checkout' : 'browse';
      if(!dialog.open)dialog.showModal();
      draw();
      if (attempt?.code && !attempt.busy && !attempt.order?.paidAt) verify(attempt, attempt.error || undefined);
    },
    close() { if (active()?.order?.paidAt) pending.delete(store.vendorId); store = null; dialog.classList.remove('real-counter','store-kiosk'); },
  };
}

// ── My orders ─────────────────────────────────────────────────────────────────────────────
export function createMyOrders(dialog, onClose) {
  let timer, revision = 0, showing = null, rendered = '';
  const head = title => h('header.atlas-head', h('div', h('small', 'TradeCity'), h('h1', { tabIndex: -1 }, title)),
    h('button.district-close', { 'aria-label': 'Close', onclick: () => dialog.close() }, '×'));
  const current = request => dialog.open && request === revision;
  const changed = (request, value) => {
    if (!current(request)) return false;
    const snapshot = JSON.stringify([showing, value]);
    if (snapshot === rendered) return false;
    rendered = snapshot;
    return true;
  };
  async function list(request) {
    const user = await whoAmI();
    if (!current(request)) return;
    if (!user) {
      if (changed(request, null)) clear(dialog, head('My orders'), h('p.real-hint', 'Orders you place at real shops in the street appear here. You sign in when you check out.'));
      return;
    }
    const { orders } = await api('/orders');
    if (!changed(request, orders)) return;
    const problem = h('p.real-error', { role: 'status' });
    clear(dialog, head('My orders'), orders.length ? h('ul.stock-list.real-orders', orders.map(o => h('li', h('button', { onclick: () => navigate(o.code) },
      h('div', h('strong', o.store), h('small', `${o.code} · ${new Date(o.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`)),
      h('div', chip(o.status), h('small', shopPrice(o.total)))))))
      : h('p.real-hint', 'No orders yet. Real shops have a “Real shop” tag at the counter.'),
      problem, h('footer.atlas-foot', h('button', { onclick: async () => {
        try { await api('/auth/signout', { method: 'POST' }); me = null; if (current(request)) navigate(); }
        catch (e) { problem.textContent = e.message; }
      } }, 'Sign out'), h('span')));
  }
  async function detail(code, request) {
    const { order: o } = await api(`/orders/${code}`);
    if (!changed(request, o)) return;
    clear(dialog, head(o.store), h('p', h('b', o.code), ' ', chip(o.status)),
      h('ul.real-summary', o.items.map(i => h('li', h('span', `${i.qty} × ${i.name}`), h('span', shopPrice(i.price * i.qty)))),
        o.deliveryFee ? h('li', h('span', `Delivery${o.zone?' · '+o.zone:''}`), h('span', shopPrice(o.deliveryFee))) : null,
        h('li.total', h('span', 'Total'), h('span', shopPrice(o.total)))),
      o.treat ? h('p.real-hint','Treat for a friend · '+o.fulfilment) : o.fulfilment === 'pickup' ? h('p.real-hint', 'Pickup', o.pickup?.address ? ` at ${o.pickup.address}` : '', o.pickup?.notes ? `. ${o.pickup.notes}` : '') : h('p.real-hint', `Delivery to ${o.address}`),
      o.refund ? h('p.real-hint', `Refund: ${o.refund === 'processed' ? 'sent back to you' : o.refund}`) : null,
      h('ol.real-timeline', o.events.map(e => h('li', h('b', SHOPPER_STATUS[e.status] ?? e.status), h('small', new Date(e.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))))),
      h('footer.atlas-foot', h('button', { onclick: () => navigate() }, 'All orders'), h('span')));
  }
  const load = (code, request) => code ? detail(code, request) : list(request);
  function refresh(code, request) {
    timer = setTimeout(async () => {
      if (!current(request)) return;
      await load(code, request).catch(() => {});
      if (current(request)) refresh(code, request);
    }, 15_000);
  }
  async function navigate(code, fromPayment = false) {
    const request = ++revision;
    showing = code;
    rendered = '';
    clearTimeout(timer);
    clear(dialog, head('My orders'), h('div.real-spinner'));
    try {
      if (fromPayment) await api(`/orders/${code}/verify`, { method: 'POST' }).catch(() => {});
      if (current(request)) await load(code, request);
    } catch (e) {
      if (current(request)) clear(dialog, head('My orders'), h('p.real-error', e.message),
        code ? h('button', { onclick: () => navigate() }, 'All orders') : h('button', { onclick: () => navigate() }, 'Try again'));
    }
    if (current(request)) {
      dialog.querySelector('h1')?.focus();
      refresh(code, request);
    }
  }
  dialog.addEventListener('close', () => { ++revision; clearTimeout(timer); onClose(); });
  return {
    open(code, fromPayment = false) {
      dialog.showModal();
      return navigate(code, fromPayment);
    },
  };
}

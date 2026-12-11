// Shared by the vendor dashboard and the admin console: talking to the commerce API, building
// elements, money, times, and the sign-in card.
import { tradeCityMark } from '../tradecity-mark.js';

// ── API ────────────────────────────────────────────────────────────────────────────────────
export class ApiError extends Error {
  constructor(status, body) { super(body?.message || `Request failed (${status})`); this.status = status; this.code = body?.error; this.field = body?.field; }
}
export async function api(path, { method = 'GET', body, form, signal } = {}) {
  const res = await fetch('/api' + path, {
    method, credentials: 'same-origin',
    signal,
    headers: body !== undefined ? { 'content-type': 'application/json' } : {},
    body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch {}
  if (!res.ok) throw new ApiError(res.status, json);
  return json;
}

// ── Elements ───────────────────────────────────────────────────────────────────────────────
// h('button.primary', { onclick }, 'Save') — tag with optional .classes, then props, then children.
export function h(spec, props = {}, ...children) {
  if (typeof props !== 'object' || props === null || props instanceof Node || Array.isArray(props)) { children.unshift(props); props = {}; }
  const [tag, ...classes] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key in el && key !== 'list' && key !== 'form') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) if (child !== null && child !== undefined && child !== false) el.append(child instanceof Node ? child : String(child));
  return el;
}
export const clear = (el, ...children) => { el.replaceChildren(); for (const c of children.flat(Infinity)) if (c) el.append(c); return el; };

export const signInBrand = () => h('p.kicker', h('img', { src: tradeCityMark, alt: '', width: 28, height: 28,
  style: 'display:inline-block;vertical-align:middle;margin-inline-end:.5em' }), 'TRADECITY');

// ── Money and time ─────────────────────────────────────────────────────────────────────────
export function cedis(pesewas) {
  if (pesewas === null || pesewas === undefined) return '—';
  const sign = pesewas < 0 ? '-' : '', p = Math.abs(pesewas);
  return `${sign}₵${Math.floor(p / 100).toLocaleString('en-GH')}${p % 100 ? '.' + String(p % 100).padStart(2, '0') : ''}`;
}
// "12", "12.5", "₵1,200.50" → pesewas; null if it isn't an amount.
export function toPesewas(text) {
  const clean = String(text).replace(/[₵,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(parseFloat(clean) * 100);
}
export const forInput = pesewas => pesewas === null || pesewas === undefined ? '' : (pesewas / 100).toFixed(pesewas % 100 ? 2 : 0);
export function ago(when) {
  const s = Math.max(0, (Date.now() - new Date(when).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(when).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
export const clock = when => new Date(when).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const STATUS = {
  pending_payment: 'Awaiting payment', paid: 'New', accepted: 'Accepted', declined: 'Declined', ready: 'Ready for pickup',
  out_for_delivery: 'Out for delivery', completed: 'Completed', cancelled: 'Cancelled', expired: 'Expired', refunded: 'Refunded',
};
export const statusChip = status => h(`span.chip.s-${status}`, STATUS[status] ?? status);

// ── Feedback ───────────────────────────────────────────────────────────────────────────────
let toastTimer;
export function toast(message, kind = 'ok') {
  let el = document.querySelector('.toast');
  if (!el) el = h('div.toast', { role: 'status' });
  // An open modal sits above everything else, so the toast goes inside it.
  const host = [...document.querySelectorAll('dialog[open]')].pop() ?? document.body;
  if (el.parentNode !== host) host.append(el);
  el.className = `toast ${kind}`; el.textContent = message; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, kind === 'error' ? 6000 : 3000);
}
// Runs an action from a button: disables it meanwhile and reports errors.
export async function busy(button, work) {
  if (button) button.disabled = true;
  try { return await work(); }
  catch (error) { toast(error.message, 'error'); throw error; }
  finally { if (button) button.disabled = false; }
}
export function sheet(title, ...body) {
  const dialog = h('dialog.sheet', h('header', h('h2', title), h('button.icon', { 'aria-label': 'Close', onclick: () => dialog.close() }, '×')), h('div.sheet-body', ...body));
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

// Asks for a short reason in a sheet; resolves to the text ('' if left empty), or null if dismissed.
export function ask(title, label, confirmLabel, kind = 'danger') {
  return new Promise(resolve => {
    let answer = null;
    const input = h('textarea', { maxLength: 300, rows: 3 });
    const dialog = sheet(title, h('form.stack', { onsubmit: e => { e.preventDefault(); answer = input.value.trim(); dialog.close(); } },
      field(label, input), h('div.actions', h(`button.${kind}`, { type: 'submit' }, confirmLabel), h('button.secondary', { type: 'button', onclick: () => dialog.close() }, 'Back'))));
    dialog.addEventListener('close', () => resolve(answer));
    input.focus();
  });
}

// ── Form fields ────────────────────────────────────────────────────────────────────────────
export const field = (label, input, hint) => h('label.field', h('span', label), input, hint ? h('small', hint) : null);
export const toggle = (label, checked, onchange) => h('label.toggle', h('input', { type: 'checkbox', checked, onchange }), h('span', label));

// ── Sign-in ────────────────────────────────────────────────────────────────────────────────
export function signInCard(root, { title, intro, onSignedIn, emailOnly = false, compact = false }) {
  const address = h('input', { type: emailOnly?'email':'text', autocomplete: emailOnly?'email':'tel email', inputMode: 'email', placeholder: emailOnly?'you@example.com':'024 123 4567 or you@example.com', required: true });
  const code = h('input', { type: 'text', inputMode: 'numeric', autocomplete: 'one-time-code', maxLength: 6, pattern: '\\d{6}', placeholder: '6-digit code', required: true });
  const note = h('p.muted', { role: 'status' });
  const send = h(compact?'button.district-primary':'button.primary', { type: 'submit' }, compact?'Send code':'Send me a code');
  const verify = h(compact?'button.district-primary':'button.primary', { type: 'submit' }, compact?'Verify code':'Sign in');
  async function submit(button, work) {
    if (!compact) return busy(button, work);
    button.disabled = true;
    note.textContent = '';
    try { await work(); }
    catch (error) { note.textContent = error.message; }
    finally { button.disabled = false; }
  }
  const step2 = h('form.stack', { hidden: true, onsubmit: async e => {
    e.preventDefault();
    await submit(verify, async () => { await api('/auth/verify', { method: 'POST', body: { address: address.value, code: code.value } }); onSignedIn(); });
  } }, field('Code', code), verify, h(compact?'button.player-secondary':'button.link', { type: 'button', onclick: () => {
    step2.hidden = true; step1.hidden = false; note.textContent = ''; address.focus();
  } }, emailOnly?'Use another email':'Use a different number or email'));
  const step1 = h('form.stack', { onsubmit: async e => {
    e.preventDefault();
    await submit(send, async () => {
      const r = await api('/auth/code', { method: 'POST', body: { address: address.value } });
      note.textContent = `We sent a code to ${r.sentTo}.`;
      step1.hidden = true; step2.hidden = false; code.focus();
    });
  } }, field(emailOnly?'Email address':'Phone number or email',address,emailOnly?null:'Use email if you don’t have a Ghana phone number.'),send);
  clear(root, h(compact?'section.world-vote-auth':'section.signin.board', compact?null:signInBrand(),
    h(compact?'h3':'h1', title), h('p', intro), step1, note, step2));
  address.focus();
}

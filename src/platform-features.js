import { api } from './business/kit.js';

let current = {};
const listeners = new Set();
export const feature = key => current[key] ?? { enabled: true, message: '' };
export function onFeaturesChanged(listener) { listeners.add(listener); }
async function refresh() {
  if (document.hidden) return;
  try {
    const { features } = await api('/features');
    if (JSON.stringify(features) === JSON.stringify(current)) return;
    current = features;
    for (const listener of listeners) listener();
  } catch {}
}
export function watchFeatures() {
  refresh();
  setInterval(refresh, 15_000);
  window.addEventListener('focus', refresh);
}

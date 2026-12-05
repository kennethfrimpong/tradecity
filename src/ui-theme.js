// Light, dark, or follow the device ("Auto"). The choice is saved on this device and
// read by ui-system.css through <html data-theme>.
const key = 'tradecity.theme';
const modes = ['auto', 'light', 'dark'];
const labels = { auto: 'Auto', light: 'Light', dark: 'Dark' };

function stored() {
  try { return localStorage.getItem(key); } catch { return null; }
}

export const currentTheme = () => modes.includes(stored()) ? stored() : 'auto';

export function applyTheme(mode = currentTheme()) {
  if (mode === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.dataset.theme = mode;
}

export function setTheme(mode) {
  try { mode === 'auto' ? localStorage.removeItem(key) : localStorage.setItem(key, mode); } catch {}
  applyTheme(mode);
}

applyTheme();

// The street menu's Settings get one more row, which cycles Auto → Light → Dark.
function addSwitch() {
  const group = document.querySelector('.hud-menu-settings .hud-menu-group');
  if (!group) return false;
  if (group.querySelector('#visit-theme')) return true;
  const button = document.createElement('button');
  const value = document.createElement('b');
  button.type = 'button';
  button.id = 'visit-theme';
  button.className = 'visit-sound';
  const sync = () => {
    value.textContent = labels[currentTheme()];
    button.replaceChildren('Appearance ', value);
    button.setAttribute('aria-label', `Appearance: ${labels[currentTheme()]}`);
  };
  button.onclick = () => { setTheme(modes[(modes.indexOf(currentTheme()) + 1) % modes.length]); sync(); };
  sync();
  group.insertBefore(button, group.querySelector('a'));
  return true;
}

if (!addSwitch()) {
  const watch = new MutationObserver(() => { if (addSwitch()) watch.disconnect(); });
  watch.observe(document.documentElement, { childList: true, subtree: true });
}

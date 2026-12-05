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

export const themeLabel = () => labels[currentTheme()];

applyTheme();

// Any button marked data-theme-cycle switches Auto → Light → Dark and shows the result
// in its <b>. One listener for the page, so buttons in re-rendered menus keep working.
function syncSwitches() {
  for (const button of document.querySelectorAll('[data-theme-cycle]')) {
    const value = button.querySelector('b');
    if (value) value.textContent = themeLabel();
    button.setAttribute('aria-label', `Appearance: ${themeLabel()}`);
  }
}
document.addEventListener('click', event => {
  if (!event.target.closest?.('[data-theme-cycle]')) return;
  setTheme(modes[(modes.indexOf(currentTheme()) + 1) % modes.length]);
  syncSwitches();
});

// The street menu's Settings get one more row.
function addSwitch() {
  const group = document.querySelector('.hud-menu-settings .hud-menu-group');
  if (!group) return false;
  if (group.querySelector('#visit-theme')) return true;
  const button = document.createElement('button');
  const value = document.createElement('b');
  button.type = 'button';
  button.id = 'visit-theme';
  button.className = 'visit-sound';
  button.dataset.themeCycle = '';
  button.replaceChildren('Appearance ', value);
  group.insertBefore(button, group.querySelector('a'));
  syncSwitches();
  return true;
}

// The street builds its menu after this module runs, so watch for it; pages without
// a street menu (the homepage has its own switch) stop watching after a minute.
if (!addSwitch()) {
  const watch = new MutationObserver(() => { if (addSwitch()) watch.disconnect(); });
  watch.observe(document.documentElement, { childList: true, subtree: true });
  setTimeout(() => watch.disconnect(), 60000);
}

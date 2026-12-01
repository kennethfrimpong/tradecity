import { api, h } from './business/kit.js';
import { clearPlayerProfile, playerOutfit, savedPlayerProfile, showWardrobe } from './player-setup.js';
import { readVoicePreferences, saveVoicePreferences } from './voice-preferences.js';

const button = (label, onclick) => h('button', { type: 'button', onclick }, label);

export function mountHomePlayer(dock, dialog, enterWithVoice) {
  const profile = savedPlayerProfile();
  const name = profile ? 'Welcome back, ' + profile.name : 'Guest player';
  const outfit = playerOutfit(profile);
  const actions = h('div.home-profile-actions',
    button(profile ? 'Outfit' : 'Create character', () => showWardrobe(dialog, {
      profile: profile ?? { name: '', look: 0 },
      finish: refresh, back: () => dialog.close(),
    })),
    button('Voice', showVoice),
    profile ? button('Sign out', signOut) : null);
  dock.replaceChildren(h('div.home-profile-copy', h('b', name), outfit ? h('small', outfit) : null), actions);

  function refresh() {
    mountHomePlayer(dock, dialog, enterWithVoice);
    dock.querySelector('button').focus({ preventScroll: true });
  }

  function open(title, ...content) {
    dialog.className = 'home-player-sheet';
    dialog.setAttribute('aria-labelledby', 'home-player-title');
    dialog.replaceChildren(
      h('header', h('h2', { id: 'home-player-title' }, title), button('Close', () => dialog.close())),
      ...content);
    dialog.showModal();
  }

  function showVoice() {
    const preferences = readVoicePreferences();
    const choice = (label, key, options) => {
      const select = h('select', { name: key }, options.map(([id, text]) => h('option', { value: id }, text)));
      select.value = preferences[key];
      return h('label', label, select);
    };
    const note = h('p', 'Choose your settings here, then activate your microphone in Accra.');
    const form = h('form.home-voice-form',
      choice('Who can talk with you', 'audience', [['all', 'Anyone nearby'], ['friends', 'Friends only']]),
      choice('Microphone', 'mode', [['hold', 'Hold to talk'], ['tap', 'Tap to toggle'], ['off', 'Listen only']]),
      h('label', 'Voice volume', h('input', { name: 'volume', type: 'range', min: 0, max: 100, value: preferences.volume })),
      h('footer', button('Enter Accra & open voice', () => {
        saveVoicePreferences(Object.fromEntries(new FormData(form)));
        enterWithVoice();
      }), h('button', { type: 'submit' }, 'Save settings')));
    form.onsubmit = event => {
      event.preventDefault();
      saveVoicePreferences(Object.fromEntries(new FormData(form)));
      dialog.close();
    };
    open('Nearby voice', note, form);
  }

  function signOut() {
    const status = h('p', { role: 'status' }, 'Clear your saved character and end your shopping session on this device.');
    const confirm = button('Sign out', async () => {
      confirm.disabled = true;
      try {
        await api('/auth/signout', { method: 'POST' });
        clearPlayerProfile();
        dialog.close();
        refresh();
      } catch (error) {
        status.textContent = error.message;
        confirm.disabled = false;
      }
    });
    open('Sign out?', status, h('footer', confirm));
  }
}

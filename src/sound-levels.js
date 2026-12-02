import { readVoicePreferences, saveVoicePreferences } from './voice-preferences.js';

const environmentKey = 'tradecity.environment.volume';
const changed = 'tradecity-sound-levels';

export function soundLevels() {
  let environment = 100;
  try { environment = Number(localStorage.getItem(environmentKey) ?? 100); } catch {}
  return {
    environment: Number.isFinite(environment) ? Math.max(0, Math.min(100, environment)) : 100,
    voice: readVoicePreferences().volume,
  };
}

export function setSoundLevel(channel, value) {
  const level = Math.max(0, Math.min(100, Number(value)));
  if (!Number.isFinite(level)) return;
  if (channel === 'voice') saveVoicePreferences({ volume: level });
  else try { localStorage.setItem(environmentKey, String(level)); } catch {}
  window.dispatchEvent(new CustomEvent(changed, { detail: { ...soundLevels(), [channel]: level } }));
}

export function onSoundLevels(callback) {
  window.addEventListener(changed, event => callback(event.detail));
  window.addEventListener('storage', event => {
    if (event.key === environmentKey || event.key === 'tradecity.voice.volume') callback(soundLevels());
  });
}

const titles = { voice: 'Voice chat', environment: 'Environment' };
export function soundSliders() {
  const values = soundLevels();
  return Object.entries(titles).map(([key, title]) => `
    <label class="sound-level"><span>${title}</span><output aria-hidden="true">${values[key]}%</output>
      <input type="range" min="0" max="100" value="${values[key]}" data-sound-level="${key}">
    </label>`).join('');
}

export function connectSoundSliders(root) {
  root.addEventListener('input', ({ target }) => {
    const channel = target.dataset.soundLevel;
    if (channel) setSoundLevel(channel, target.value);
  });
  onSoundLevels(values => {
    for (const slider of root.querySelectorAll('[data-sound-level]')) {
      const value = values[slider.dataset.soundLevel];
      slider.value = value;
      slider.previousElementSibling.value = value + '%';
    }
  });
}

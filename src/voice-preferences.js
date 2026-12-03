const prefix = 'tradecity.voice.';

export function readVoicePreferences() {
  let audience, mode, volume, enabled;
  try {
    enabled = localStorage.getItem(prefix + 'enabled') === 'true';
    audience = localStorage.getItem(prefix + 'audience');
    mode = localStorage.getItem(prefix + 'mode');
    volume = Number(localStorage.getItem(prefix + 'volume') ?? 85);
  } catch {}
  return {
    enabled: Boolean(enabled),
    audience: ['friends', 'invite'].includes(audience) ? 'friends' : 'all',
    mode: ['off', 'hold', 'tap', 'open'].includes(mode) ? mode : 'hold',
    volume: Number.isFinite(volume) ? Math.max(0, Math.min(100, volume)) : 85,
  };
}

export function saveVoicePreferences(preferences) {
  try {
    for (const [key, value] of Object.entries(preferences)) localStorage.setItem(prefix + key, value);
  } catch {}
}

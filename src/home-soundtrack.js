import { onSoundLevels, soundLevels } from './sound-levels.js';
import { createMusicRotation, recordings } from './recorded-music.js';

// TradeCity is one world with city districts, so the home screen has one soundtrack wherever you
// browse: modern, upbeat instrumentals rather than a single city's sound. The districts keep their
// own music in the street.
const homeTracks = ['groove-grove','urban-theme','chill-wave'];
const AudioOutput = window.AudioContext ?? window.webkitAudioContext;
const preference = name => 'tradecity.home.' + name;

export function homeAudioPreference(name) {
  try { return localStorage.getItem(preference(name)) !== 'off'; }
  catch { return true; }
}

export function saveHomeAudioPreference(name, enabled) {
  try { localStorage.setItem(preference(name), enabled ? 'on' : 'off'); }
  catch {}
}

export function createHomeSoundtrack(onChange) {
  const audio = new Audio();
  audio.preload = 'none';
  audio.volume = 0;
  const next = createMusicRotation();
  let enabled = homeAudioPreference('music'), suspended = false, city, current, dialogue = false;
  let revision = 0, fadeFrame, fadeUntil = 0, pending = false, trustedAttempt = false, status = '', context, gain;

  function attachMixer() {
    if (!AudioOutput || context) return;
    try {
      context = new AudioOutput();
      gain = context.createGain();
      gain.gain.value = 0;
      context.createMediaElementSource(audio).connect(gain).connect(context.destination);
      audio.volume = 1;
    } catch { gain = undefined; }
  }

  function level(target, seconds = 0) {
    if (gain) {
      const now = context.currentTime;
      const volume = gain.gain;
      if (volume.cancelAndHoldAtTime) volume.cancelAndHoldAtTime(now);
      else {
        const current = volume.value;
        volume.cancelScheduledValues(now);
        volume.setValueAtTime(current, now);
      }
      if (seconds) volume.linearRampToValueAtTime(target, now + seconds);
      else volume.setValueAtTime(target, now);
      return;
    }
    cancelAnimationFrame(fadeFrame);
    const from = audio.volume, start = performance.now();
    if (!seconds) { audio.volume = target; return; }
    const frame = now => {
      const mix = Math.min(1, (now - start) / (seconds * 1000));
      audio.volume = from + (target - from) * mix;
      if (mix < 1) fadeFrame = requestAnimationFrame(frame);
    };
    fadeFrame = requestAnimationFrame(frame);
  }

  // The first song of a visit swells in: barely there for a couple of seconds, then slowly up to
  // full level, so music that starts on its own never startles anyone. Later songs fade in quickly.
  const SWELL = 16;
  let swelled = false;
  function swell(target) {
    if (!gain) { level(target, SWELL); return; }
    const now = context.currentTime, volume = gain.gain;
    volume.cancelScheduledValues(now);
    volume.setValueAtTime(0, now);
    volume.linearRampToValueAtTime(target * .25, now + 2.5);
    volume.linearRampToValueAtTime(target, now + SWELL);
  }

  let environment = soundLevels().environment / 100;
  const targetVolume = () => (dialogue ? .16 : .36) * environment;
  onSoundLevels(levels => { environment = levels.environment / 100; if (status === 'playing') level(targetVolume(), .18); });
  async function start(changeTrack = false, gesture = false) {
    if (!enabled || suspended || document.hidden || (pending && (!gesture || trustedAttempt))) return;
    const request = ++revision;
    pending = true;
    trustedAttempt = gesture;
    if (!current || changeTrack) {
      current = next(homeTracks.map(key => recordings[key]).filter(Boolean));
      if (!current) { pending = false; return; }
      audio.src = current.url;
    }
    attachMixer();
    level(0);
    try {
      const resumed = gesture && gain && context.state !== 'running' ? context.resume() : null;
      // Start both operations inside the trusted input event where the browser requires it.
      await Promise.all([audio.play(), resumed]);
      if (request !== revision) return;
      if (gain && context.state !== 'running') {
        audio.pause();
        status = 'blocked';
      } else {
        status = 'playing';
        const first = !swelled;
        swelled = true;
        fadeUntil = performance.now() + (first ? SWELL : 3) * 1000;
        if (first) swell(targetVolume());
        else level(targetVolume(), 3);
      }
    } catch (error) {
      if (request !== revision) return;
      status = error.name === 'NotAllowedError' ? 'blocked' : 'unavailable';
    }
    if (request === revision) {
      pending = false;
      onChange();
    }
  }

  function pause() {
    revision++;
    pending = false;
    audio.pause();
    level(0);
    status = '';
  }

  audio.addEventListener('ended', () => start(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else start(); });
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', event => { if (event.persisted) start(); });
  return {
    get enabled() { return enabled; },
    get current() { return current; },
    get status() { return status; },
    select(id) {
      if (city === id) return;
      const first = city === undefined;
      city = id;
      // Browsing another district keeps the same song going.
      if (!first) return;
      current = null;
      pause();
      if (enabled) start(true);
      else onChange();
    },
    unlock() {
      if (enabled && audio.paused && (status === 'blocked' || status === '')) start(false, true);
    },
    toggle() {
      enabled = !enabled;
      saveHomeAudioPreference('music', enabled);
      if (enabled) start(false, true);
      else pause();
      onChange();
    },
    suspend(active) {
      suspended = active;
      if (active) pause();
      else start();
    },
    duck(active) {
      if (dialogue === active) return;
      dialogue = active;
      if (status === 'playing') level(targetVolume(), Math.max(.55, (fadeUntil - performance.now()) / 1000));
    },
  };
}

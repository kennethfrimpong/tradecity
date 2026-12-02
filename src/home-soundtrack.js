import { createMusicRotation, recordings } from './recorded-music.js';

const cityTracks = {
  tradecity:['accralate','kumasi-groove-plus-flugelhorn','bassa-island-game-loop'],
  lagos:['bassa-island-game-loop','kumasi-groove','accralate'],
  london:['lobby-time','backbay-lounge','jazz-brunch'],
  'new-york':['night-on-the-docks-trumpet','jazz-brunch','backbay-lounge'],
};
const generic = ['with-these-hands','lobby-time'];

export function createHomeSoundtrack(onChange) {
  const audio = new Audio();
  audio.preload = 'none';
  const next = createMusicRotation();
  let enabled = false, suspended = false, city, current, dialogue = false, revision = 0;
  const volume = () => { audio.volume = dialogue ? .16 : .36; };
  function choose(id) {
    return next((cityTracks[id] ?? generic).map(key => recordings[key]).filter(Boolean));
  }
  async function start(changeTrack = false) {
    const request = ++revision;
    if (!enabled || suspended || document.hidden) return;
    if (!current || changeTrack) {
      current = choose(city);
      if (!current) return;
      audio.src = current.url;
    }
    volume();
    try { await audio.play(); }
    catch {
      if (request === revision) enabled = false;
    }
    if (request === revision) onChange();
  }
  function pause() { revision++; audio.pause(); }
  audio.addEventListener('ended', () => start(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else start(); });
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', event => { if (event.persisted) start(); });
  return {
    get enabled() { return enabled; },
    get current() { return current; },
    select(id) {
      if (city === id) return;
      city = id;
      current = null;
      pause();
      if (enabled) start(true);
      else onChange();
    },
    toggle() {
      enabled = !enabled;
      if (enabled) start();
      else pause();
      onChange();
    },
    suspend(active) {
      suspended = active;
      if (active) pause();
      else start();
    },
    duck(active) {
      dialogue = active;
      volume();
    },
  };
}

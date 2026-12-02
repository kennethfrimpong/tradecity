// Graphics quality. "Auto" picks a level for the device and, if the first few seconds
// run slowly, steps down to Battery saver once. Players can pin High or Battery saver.

const KEY = 'tc-quality';
export const qualityModes = [
  ['auto', 'Auto'],
  ['high', 'High'],
  ['saver', 'Battery saver'],
];

// ratio: highest device pixel ratio drawn; shadowSize: sun shadow map; lights: nearby lamps
// lit at once; fps: frame cap (0 = the screen's own rate); reach: how close people and cars
// must be to the player to cast a sun shadow; crowd: how far away people are still drawn
// (both in metres).
const levels = {
  high: { ratio: 2, shadows: true, shadowSize: 2048, lights: 4, fps: 0, reach: 60, crowd: Infinity },
  desktop: { ratio: 1.6, shadows: true, shadowSize: 2048, lights: 4, fps: 0, reach: 28, crowd: Infinity },
  phone: { ratio: 1.25, shadows: true, shadowSize: 1024, lights: 3, fps: 0, reach: 16, crowd: 45 },
  ride: { ratio: 1, shadows: true, shadowSize: 1024, lights: 3, fps: 0, reach: 13, crowd: 43 },
  saver: { ratio: 1, shadows: false, shadowSize: 1024, lights: 2, fps: 30, reach: 0, crowd: 26 },
};

export function createQuality({ phone, apply }) {
  let mode = 'auto';
  try { mode = localStorage.getItem(KEY) || 'auto'; } catch {}
  if (!qualityModes.some(([key]) => key === mode)) mode = 'auto';
  let slowDevice = false;
  let riding = false;
  const resolve = () => mode === 'auto' ? (slowDevice ? 'saver' : riding ? 'ride' : phone() ? 'phone' : 'desktop') : mode;
  let level = resolve();

  // Watches frame times from 3 s to 9 s after start; Auto drops to Battery saver
  // if the median frame took longer than ~36 ms (under ~28 fps).
  const samples = [];
  let started = 0, measured = false;
  function sample(timestamp, dt) {
    if (mode !== 'auto' || measured) return;
    started ||= timestamp;
    if (timestamp - started < 3000) return;
    samples.push(dt);
    if (samples.length === 360 || timestamp - started > 9000) {
      const median = samples.slice().sort((a, b) => a - b)[samples.length >> 1];
      measured = true;
      if (median > .036) { slowDevice = true; refresh(); }
    }
  }

  function refresh() {
    level = resolve();
    apply(levels[level], level);
  }

  return {
    get mode() { return mode; },
    get level() { return level; },
    get settings() { return levels[level]; },
    setRide(on) {
      riding = on;
      if(resolve()!==level)refresh();
    },
    set(next) {
      mode = next;
      try { localStorage.setItem(KEY, next); } catch {}
      refresh();
    },
    refresh,
    sample,
  };
}

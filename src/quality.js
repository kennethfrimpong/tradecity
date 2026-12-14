// Auto adjusts to sustained frame times. Explicit choices stay pinned.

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
  balanced: { ratio: 1, shadows: false, shadowSize: 1024, lights: 2, fps: 0, reach: 0, crowd: 33 },
  light: { ratio: .8, shadows: false, shadowSize: 1024, lights: 1, fps: 0, reach: 0, crowd: 26 },
  saver: { ratio: 1, shadows: false, shadowSize: 1024, lights: 2, fps: 30, reach: 0, crowd: 26 },
};

export function createQuality({ phone, apply }) {
  let mode = 'auto';
  try { mode = localStorage.getItem(KEY) || 'auto'; } catch {}
  if (!qualityModes.some(([key]) => key === mode)) mode = 'auto';
  let reduced=0,pressure=0,riding=false;
  const resolve=()=>mode==='auto'?(reduced===2?'light':reduced?'balanced':riding?'ride':phone()?'phone':'desktop'):mode;
  let level=resolve();
  // Sample continuously so entering a crowded district can reduce cost even
  // after a fast start. Require longer headroom to restore expensive shadows.
  let frames=0,slow=0,elapsed=0,healthy=0,last=0;
  function resetWindow(){frames=slow=elapsed=0;}
  function sample(timestamp,dt){
    if(mode!=='auto')return;
    if(timestamp-last>500||!(dt>0&&dt<.5)){resetWindow();healthy=pressure=0;last=timestamp;return;}
    last=timestamp;
    elapsed+=dt;frames++;
    if(dt>.025)slow++;
    if(elapsed<2.5)return;
    const share=slow/frames;
    resetWindow();
    pressure=share>.5?pressure+1:0;
    healthy=share<.06?healthy+1:0;
    if(reduced<2 && pressure>=(reduced?3:1)){
      reduced++;healthy=pressure=0;refresh();
    }else if(reduced && healthy>=(reduced===2?3:6)){
      reduced--;healthy=pressure=0;refresh();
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
      resetWindow();reduced=pressure=healthy=0;
      try { localStorage.setItem(KEY, next); } catch {}
      refresh();
    },
    refresh,
    sample,
  };
}

// Bound the GPU workload independently of the HUD's CSS resolution.
// A single shader compile or a tab switch should never reduce quality.
export function raceResolution(){
  let scale=1,healthy=0,frames=0,slow=0,elapsed=0;
  return {
    ratio(width,height,settings){
      return Math.min(settings.ratio,Math.sqrt(1250000/(width*height)))*scale;
    },
    sample(dt){
      if(!(dt>0&&dt<.5)){elapsed=frames=slow=healthy=0;return false;}
      elapsed+=dt;frames++;
      if(dt>.025)slow++;
      if(elapsed<2)return false;
      const reduce=frames>=10&&slow>frames*.55;
      healthy=frames>=10&&slow<frames*.06?healthy+1:0;
      elapsed=frames=slow=0;
      const previous=scale;
      if(reduce)scale=Math.max(.7,scale-.15);
      if(healthy>=3){scale=Math.min(1,scale+.15);healthy=0;}
      return previous!==scale;
    }
  };
}

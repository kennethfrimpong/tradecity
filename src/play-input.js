import {family,layout,symbols} from './controller-bindings.js';
// Standard Gamepad mapping. Face confirm and right trigger share one edge so a
// second button cannot accidentally release a held action.
const axis=v=>Math.abs(v||0)>.16?Math.sign(v)*Math.min(1,(Math.abs(v)-.16)/.84):0;
export function playInput(pad,b,old,dt){
  const down=i=>!!b[i]&&!old[i],held=!!(b[0]||b[7]),before=!!(old[0]||old[7]);
  const direction=(plus,minus)=>Number(!!b[plus])-Number(!!b[minus]);
  const kind=family(pad),bindings=layout(kind);
  return {glyph:i=>symbols[kind][bindings[i]],dt:Math.min(.05,Math.max(0,dt)),down,held,press:held&&!before,release:before&&!held,
    x:direction(15,14)||axis(pad.axes[0]),y:direction(13,12)||axis(pad.axes[1]),
    zoom:axis(pad.axes[3]),brake:b[6]||b[2],back:down(1)};
}

// Bounded, non-interactive particle layer inside the active dialog's top layer.
export function flourish(host,tone){
  if(!host||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const win=tone==='win'||tone==='complete';
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:12;width:100%;height:100%;';
  host.append(canvas);
  const ctx=canvas.getContext('2d');
  if(!ctx){canvas.remove();return;}
  const w=canvas.width=Math.min(1400,host.clientWidth||innerWidth),h=canvas.height=host.clientHeight||innerHeight;
  const colors=win?['#fff6bf','#ffcb3f','#ff4277','#65ecdd','#c5a3ff']:tone==='draw'?['#bafff9','#58b5ef']:['#e7927c','#a893c6'];
  const particles=Array.from({length:win?116:35},(_,i)=>({
    x:i%2?w:0,y:win?h*.74:Math.random()*h*.45,
    dx:(i%2?-1:1)*(.05+Math.random()*.6)*w,dy:win?-(.65+Math.random()*1.02)*h:h*.1,
    lag:Math.random()*.46,r:Math.random()*8,color:colors[i%colors.length]
  }));
  const at=performance.now();
  function frame(t){
    if(!canvas.isConnected||t-at>2650){canvas.remove();return;}
    ctx.clearRect(0,0,w,h);
    for(const p of particles){
      const u=(t-at)*.001-p.lag;if(u<0)continue;
      ctx.save();ctx.translate(p.x+p.dx*u,p.y+p.dy*u+(win?.79:.28)*h*u*u);
      ctx.rotate(p.r+u*6);ctx.globalAlpha=Math.min(win?1:.55,Math.max(0,2.1-u));
      ctx.fillStyle=p.color;ctx.fillRect(-4,-2,9,5*Math.cos(p.r*u*2));ctx.restore();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

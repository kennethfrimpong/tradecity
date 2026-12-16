import {pulse} from './game-touch.js';
import * as T from 'three';
import {fieldX,fieldZ,distances,fieldRound} from './east-field.js';
import {flourish} from './finish-flourish.js';

const clamp=n=>Math.max(-1.74,Math.min(1.74,n));
const ease=t=>t*t*(3-2*t);
function face(){
  const c=document.createElement('canvas');c.width=c.height=1024;
  const ctx=c.getContext('2d');ctx.translate(512,512);
  ctx.lineWidth=2;
  for(let j=10;j>0;j--){
    ctx.beginPath();ctx.arc(0,0,j*49.5,0,Math.PI*2);
    ctx.fillStyle=['#ffcd29','#e73132','#138ed1','#192334','#fffbee'][Math.floor((j-1)/2)];
    ctx.fill();ctx.strokeStyle=j>6&&j<9?'#f5f1df':'#1d2532';ctx.stroke();
    if(j===1)break;
    ctx.fillStyle=j>6&&j<9?'#fff':'#141829';ctx.font='bold 21px system-ui';ctx.textAlign='center';
    for(const d of [-1,1])ctx.fillText(11-j,d*(j-.5)*49.5,7);
  }
  ctx.fillText('+',0,7);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
export function eastField(scene,dialog,audio,music,match){
  const root=new T.Group(),board=new T.Group();
  root.position.set(fieldX,1.7,fieldZ);scene.add(root);root.add(board);
  const night=0x0b1b2c,yellow=0xffcb28,red=0xf64b31,wood=0xb77c45;
  const materials=new Map(),map=face();
  function add(parent,geo,c,x,y,z){
    if(!materials.has(c))materials.set(c,new T.MeshBasicMaterial(c===map?{map}:{color:c}));
    const o=new T.Mesh(geo,materials.get(c));parent.add(o);o.position.set(x,y,z);return o;
  }
  const box=(p,c,x,y,z,w,h,d)=>add(p,new T.BoxGeometry(w,h,d),c,x,y,z);
  for(const s of [-1,1]){
    box(board,wood,s*.74,-.84,.32,.17,1.82,.17).rotation.z=s*.16;
    box(board,night,s*.833,-1.57,.32,.24,.19,.33);
  }
  box(board,wood,0,-1,.3,1.62,.17,.17);
  add(board,new T.CylinderGeometry(1.356,1.356,.31,96),wood,0,0,.18).rotation.x=Math.PI/2;
  add(board,new T.CircleGeometry(1.339,96),night,0,0,.018).rotation.y=Math.PI;
  add(board,new T.CircleGeometry(1.293,96),map,0,0,0).rotation.y=Math.PI;
  const arrow=()=>{
    const g=new T.Group();root.add(g);
    add(g,new T.CylinderGeometry(.016,.016,.97,12),night,0,0,-.5).rotation.x=Math.PI/2;
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3;
      box(g,i?yellow:red,Math.cos(a)*.03,Math.sin(a)*.03,-.83,.064,.009,.218).rotation.z=a;
    }
    add(g,new T.CylinderGeometry(.02,.02,.053,12),red,0,0,-.67).rotation.x=Math.PI/2;
    add(g,new T.SphereGeometry(.027,10,8),yellow,0,0,-.99);
    return g;
  };
  const arrows=[arrow(),arrow(),arrow()];
  const cursor=new T.Group();root.add(cursor);
  for(const [r,c] of [[.101,night],[.084,0xffffff]])add(cursor,new T.RingGeometry(r-.017,r,36),c,0,0,-.001*(r>.09?1:2)).rotation.y=Math.PI;
  add(cursor,new T.CircleGeometry(.012,14),night,0,0,0).rotation.y=Math.PI;
  const abort=new AbortController(),held=new Set(),home=new T.Vector3(),look=new T.Vector3();
  let replay=-1,waitingTurn=-1;
  const rounds=match?.state.names.map(()=>fieldRound());
  let round=fieldRound(),stage=0,n=0,t=0,a=0,phase='ready',finger,wind=0,x=.36,y=-.14,endX,endY,z=18,sign=1;
  dialog.dataset.sport='gallery';
  dialog.innerHTML='<section class="sport-scene field-match"><div class="sport-top"><div><strong id="park-event-title">East Field</strong><span></span></div><button>Leave</button></div><div class="sport-call"></div><div class="sport-bottom"><div class="sport-help"></div><div class="sport-keys"><button class="go">Hold &amp; release</button></div></div></section>';
  const ui=dialog.firstChild,[exit,action]=ui.querySelectorAll('button');
  const help=ui.querySelector('.sport-help'),score=ui.querySelector('span'),call=ui.querySelector('.sport-call'),title=ui.querySelector('strong');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const set=(el,v)=>{if(el.textContent!==v)el.textContent=v;};
  function status(){
    set(title,'East Field   ·   '+z+' m');
    set(score,'Stage '+(stage+1)+'/4   ·   '+round.total+' pts');
    const shots=round.hits.filter(h=>h.level===stage).map(h=>h.score);
    set(help,phase==='done'?'18 / 32 / 50 / 70 m   ·   '+round.total+' of 120':
      'Breeze '+(wind>0?'←':'→')+' '+Math.abs(wind).toFixed(1)+'   ·   '+[0,1,2].map(i=>shots[i]??'○').join('   '));
    set(action,phase==='done'?'New round':phase==='advance'?'Next · '+distances[stage+1]+' m':matchMedia('(pointer:fine)').matches?'WASD / arrows · Hold Space and release':'Drag to aim · Release');
  }
  function ready(){
    phase='ready';a=0;finger=null;set(call,'');action.hidden=false;
    stage=round.level;z=distances[stage];n=round.hits.length%3;
    if(!n)arrows.forEach(o=>o.visible=false);
    wind=sign*(1.2+stage*.76+.74*Math.cos(round.hits.length*2.18));
    sign*=-1;x=sign*(.28+stage*.08);y=-.24*Math.cos(n*2);
    status();
  }
  ready();
  exit.onclick=()=>dialog.close();
  function start(e){
    if(finger||e?.target===exit||match&&!match.ready)return;
    if(phase==='done'||phase==='advance'){
      if(phase==='done')round=fieldRound();
      ready();return;
    }
    if(phase!=='ready')return;
    if(e)ui.setPointerCapture(e.pointerId);
    finger={id:e?.pointerId,x:e?.clientX,y:e?.clientY,u:x,v:y,at:t};
  }
  ui.onpointerdown=start;
  ui.onpointermove=e=>{
    if(!finger||e.pointerId!==finger.id)return;
    const scale=3.55/Math.min(innerWidth,innerHeight);
    x=clamp(finger.u+(finger.x-e.clientX)*scale);
    y=clamp(finger.v+(finger.y-e.clientY)*scale);
  };
  function release(e){
    if(!finger||finger.id!==e?.pointerId)return;
    finger=null;phase='flight';a=0;
    endX=cursor.position.x+wind*(.044+stage*.024);
    endY=cursor.position.y;
    if(match){phase='ready';match.play({x:endX,y:endY});return;}
    action.hidden=true;audio()?.play('game-pool-cushion',{rate:1.79,gain:.39});
  }
  ui.onpointerup=release;ui.onpointercancel=()=>finger=null;
  action.onclick=e=>{if(!e.detail){start();release();}};
  const key=e=>{
    const code=({KeyA:'ArrowLeft',KeyD:'ArrowRight',KeyW:'ArrowUp',KeyS:'ArrowDown'})[e.code]??e.code;
    if(document.querySelector('.coach[open],.pad-guide[open]')||!['Space','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(code))return;
    e.stopImmediatePropagation();e.preventDefault();
    if(e.type==='keydown'){held.add(code);if(code==='Space'&&!e.repeat)start();}
    else{held.delete(code);if(code==='Space')release();}
  };
  for(const type of ['keydown','keyup'])window.addEventListener(type,key,{capture:true,signal:abort.signal});
  window.addEventListener('blur',()=>{held.clear();finger=null;},{signal:abort.signal});
  let zoom=0;
  return {
    clearPad(){finger=null;status();},
    gamepad(p){
      if(phase==='ready'){
        x=clamp(x-p.x*p.dt*1.52);y=clamp(y-p.y*p.dt*1.52);
        set(action,'Left stick · Hold '+p.glyph(7)+' and release');
      }
      if(p.press)start();
      if(p.release)release();
      return true;
    },
    render(camera,dt){
    dt=Math.min(dt,.075);t+=dt;a+=dt;
    if(match){
      const {last,current,turn,ready:begin,scores}=match.state;
      if(last&&replay!==last.id){
        replay=last.id;round=rounds[last.seat];
        stage=last.level;n=last.number%3;z=distances[stage];
        endX=last.x;endY=last.y;
        finger=null;phase='flight';a=0;arrows.forEach(o=>o.visible=false);
      }
      if(match.now()>=begin&&waitingTurn!==turn){
        waitingTurn=turn;round=rounds[current];
        const i=Math.floor(turn/rounds.length);
        while(round.hits.length<i&&!round.complete)round.land(2,2);
        sign=i%2?-1:1;ready();arrows.forEach(o=>o.visible=false);
      }
      action.hidden=!match.ready;
      set(score,'Stage '+(stage+1)+'/4   ·   '+scores[current]+' pts');
    }
    board.position.z=z;
    const focus=finger?1:0,aspect=camera.aspect;
    zoom+=(focus-zoom)*(1-Math.exp(-dt*7));
    const focusWidth=Math.min(1,aspect),sway=(1-.66*zoom)*(.06+.021*stage);
    const current=arrows[n];
    current.visible=true;cursor.visible=phase==='ready'&&(!match||match.ready);
    let view=5.65-zoom*1.8,follow=0,lookX=0,lookY=0;
    if(phase==='ready'){
      x=clamp(x+(held.has('ArrowLeft')-held.has('ArrowRight'))*dt*1.25);
      y=clamp(y+(held.has('ArrowUp')-held.has('ArrowDown'))*dt*1.25);
      cursor.position.set(x+sway*Math.sin(2.86*t),y+sway*Math.cos(2.16*t),z-.045);
      // Keep the feathered arrow in the lower foreground even on a narrow screen.
      const ratio=18/z*(1-.31*zoom);
      current.position.set(.068*ratio,-.106*ratio,1.64);
      current.rotation.set(-.105*ratio,-.102*ratio,0);
      current.scale.set(.4*ratio,.4*ratio,.72);
      if(!reduced)view+=Math.max(0,1-a*1.6)**2*6;
    }else if(phase==='flight'){
      const u=Math.min(1,a/(.76+stage*.153));
      current.scale.setScalar(1);
      current.position.set(endX*u-.12*Math.sin(u*Math.PI),(.74+.09*stage)*Math.sin(Math.PI*u)+endY*u,1.64+(z-1.64)*u);
      current.rotation.set(-Math.atan2((.74+.09*stage)*Math.PI*Math.cos(Math.PI*u)+endY,z),endX/z,0);
      if(!reduced){follow=1-(1-u)**3;view=5-1.46*u;}
      if(u>=1){
        const hit=round.land(endX,endY)??match?.state.last;
        phase='impact';a=0;
        set(call,hit.score?hit.score===10?'10 · Gold':'+'+hit.score:'Miss');
        if(hit.score){
          audio()?.feedback?.('streak',{step:Math.ceil(hit.score/2),finish:hit.score===10,call:hit.score===10?'archery-ten':null});
          if(!match||match.state.last?.seat===match.mine)pulse(hit.score===10?'home':'score');
        }else audio()?.feedback?.('foul');
        status();
      }
    }else{
      follow=reduced?0:1;view=3.7;current.rotation.x=.09+Math.sin(a*53)*.054*Math.exp(-a*7);
      if(a>.85&&phase==='impact'){
        if(match){set(call,'');}
        else if(round.complete){
          phase='done';action.hidden=false;
          set(call,round.total>=80?'Gold':round.total>=60?'Silver':'Bronze');
          flourish(dialog,round.total>=80?'win':'complete');music?.(round.total>=80?'win':'draw');status();
        }else if(n===2){phase='advance';action.hidden=false;set(call,'');status();}
        else ready();
      }
    }
    const eyeZ=follow?Math.min(z-3.65,(current.position.z-3.3)*follow):0;
    home.set(.47*follow,.28*follow,eyeZ);
    lookX=current.position.x*follow;lookY=current.position.y*follow;
    camera.position.copy(home).add(root.position);
    camera.clearViewOffset();
    camera.fov=2*Math.atan(view/2/Math.max(.44,focusWidth)/(z-eyeZ))*180/Math.PI;
    camera.lookAt(look.set(lookX,lookY,z).add(root.position));camera.updateProjectionMatrix();
  },dispose(){
    abort.abort();root.removeFromParent();root.traverse(o=>o.geometry?.dispose());for(const m of materials.values())m.dispose();map.dispose();
    delete dialog.dataset.sport;dialog.replaceChildren();
  }};
}

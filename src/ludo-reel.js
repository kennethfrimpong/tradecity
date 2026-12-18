import {h} from './business/kit.js';
import {printTrack,inks} from './ludo-print.js';
import {ludoCell,ludoRoute} from './terrace-rules.js';
import {commentaryMode,commentaryLanguage} from './commentary.js';
import {LINES} from './voice-lines.js';
import {casting} from './venue-cast.js';
import {playResultSound,playFeedbackSound} from './game-sound-cues.js';
import './ludo-reel.css';

const W=896,H=504;
const ink='#100f26',cream='#fff6dc',amber='#ffcf52';
const frameTitle=(ctx,text,x,y,size,color=cream,align='left')=>{
  ctx.font='900 '+size+'px system-ui,sans-serif';ctx.textAlign=align;
  ctx.fillStyle=color;ctx.fillText(text,x,y);
};
function skyline(ctx){
  const gradient=ctx.createLinearGradient(0,0,0,330);
  gradient.addColorStop(0,'#251442');gradient.addColorStop(.56,'#ac426a');gradient.addColorStop(1,'#ffaf5b');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,W,H);
  for(let i=0;i<41;i++){
    const x=i*23,y=119+i*73%106;
    ctx.fillStyle=i%2?'#49284d':'#342246';ctx.fillRect(x,y,27,200);
    ctx.fillStyle='#ffbb6480';
    for(let j=0;j<7;j++)if((i*j)%3)ctx.fillRect(x+5,y+6+j*12,14,3);
  }
  for(let i=0;i<39;i++){
    const x=i*24,y=23+50*Math.sin(x/147)**2;
    ctx.fillStyle='#261828';ctx.fillRect(x-12,y,25,3);
    ctx.fillStyle='#ffda7e';ctx.beginPath();ctx.arc(x,y+6,4,0,Math.PI*2);ctx.fill();
  }
}
function renderPlay(g,play,t){
  const {move:m,region}=play;
  const route=ludoRoute(m),u=Math.min(1,t/1.28)*(route.length-1);
  g.fillStyle=ink;g.fillRect(0,0,W,H);
  printTrack(g,32,29,region);
  for(let i=0;i<4;i++){
    const x=44+(i===1||i===2?261:0),y=44+(i>=2?261:0);
    g.fillStyle=ink;g.fillRect(x,y,150,150);
    g.fillStyle=inks[i]+'45';g.fillRect(x+5,y+5,140,140);
    frameTitle(g,['RED','GOLD','GREEN','BLUE'][i],x+75,y+33,19,cream,'center');
    for(let j=0;j<4;j++){
      const home=play.tokens[i][j]===56&&!(m.seat===i&&m.index===j&&t<1.8);
      g.beginPath();g.arc(x+48+54*(j%2),y+66+48*Math.floor(j/2),18,0,2*Math.PI);
      g.fillStyle=home?inks[i]:ink;g.fill();
      if(home)frameTitle(g,'★',x+48+54*(j%2),y+72+48*Math.floor(j/2),18,i===1?ink:cream,'center');
    }
  }
  function disc(s,i,a,b=a,f=0,jump=0){
    const x=32+29*(a[0]+(b[0]-a[0])*f+.5),y=32+29*(a[1]+(b[1]-a[1])*f+.5)-jump;
    g.beginPath();g.arc(x,y,14,0,2*Math.PI);g.fillStyle=inks[s];g.fill();
    g.strokeStyle='#141226';g.lineWidth=3;g.stroke();g.strokeStyle='#fff';g.lineWidth=1;g.stroke();
    frameTitle(g,i+1,x,y+6,17,s===1?ink:'#fff','center');
  }
  const cell=(s,v,i)=>v===-1?[(s===1||s===2?9:0)+1.57+1.86*(i%2),(s>=2?9:0)+2.19+1.65*Math.floor(i/2)]:ludoCell(s,v,i);
  play.tokens.forEach((tokens,s)=>tokens.forEach((v,i)=>{
    if(s===m.seat&&i===m.index||v===56)return;
    const back=m.returns?.find(r=>r.seat===s&&r.index===i);
    if(back)disc(s,i,ludoCell(s,back.from,i),cell(s,v,i),Math.max(0,Math.min(1,(t-1.28)*2.1)));
    else disc(s,i,cell(s,v,i));
  }));
  const n=Math.floor(u),point=p=>cell(m.seat,p,m.index);
  if(m.banked&&t>1.28)disc(m.seat,m.index,point(m.to),[7,7],Math.min(1,(t-1.28)*2.1));
  else disc(m.seat,m.index,point(route[n]),point(route[n+1]??m.to),u-n,11*Math.sin(Math.PI*(u-n)));
  const label=m.side!=null?'Sidekick':m.to<m.from?'Backkick':m.captured?'Capture':m.home?'Home run':'On the move';
  frameTitle(g,'TRADECITY     /     LUDO',506,99,22,amber);
  frameTitle(g,label,502,206,53);
  frameTitle(g,['Red','Gold','Green','Blue'][m.seat]+'   •   Rolled '+m.roll,506,264,29,cream);
  frameTitle(g,region==='NG'?'Nigeria   /   Two dice':'Ghana   /   One die',506,357,23,amber);
  frameTitle(g,'tradecity.app/games/ludo',506,441,21);
}
function compose(g,plan,t,image){
  skyline(g);
  if(image)g.drawImage(image,0,0,W,H);
  if(plan.win)for(let i=0;i<84;i++){
    const x=(i*177+18*Math.cos(i+3*t))%W,y=((i*101+t*(143+i%32))%620)-110;
    if(x>340&&x<550&&y<290)continue;
    g.save();g.translate(x,y);g.rotate(i+3*t);g.fillStyle=[amber,cream,'#ff619b','#65ecdd'][i%4];
    g.fillRect(-4,-8,8,15*Math.sin(i+7*t));g.restore();
  }
  const grad=g.createLinearGradient(0,365,0,H);
  grad.addColorStop(0,'#0d082000');grad.addColorStop(1,'#0d0820ee');
  g.fillStyle=grad;g.fillRect(0,365,W,139);
  frameTitle(g,plan.win?'VICTORY':'DEFEAT   /   '+plan.level,30,421,21,amber);
  frameTitle(g,plan.title,28,471,40);
  frameTitle(g,'tradecity.app',W-26,469,22,cream,'right');
}
function fileFromCanvas(c){
  return new Promise(resolve=>c.toBlob(b=>resolve(b&&new File([b],'TradeCity.png',{type:'image/png'}))));
}
async function shareFile(file){
  if(navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file],title:'TradeCity'});return;}
    catch(e){if(e.name==='AbortError')return;}
  }
  const link=h('a',{href:URL.createObjectURL(file),download:file.name});
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

// Capture only the canvas and the cue bus we own. The microphone and voice
// chat are never connected to this stream.
function recording(canvas){
  if(!canvas.captureStream||!window.MediaRecorder)return;
  const mimeType=['video/webm;codecs=vp8,opus','video/mp4','video/webm'].find(v=>MediaRecorder.isTypeSupported(v));
  if(!mimeType)return;
  const stream=canvas.captureStream(24),chunks=[];
  let audio,bus;
  const dispose=()=>{stream.getTracks().forEach(t=>t.stop());audio?.close().catch(()=>{});};
  try{
    if(window.AudioContext&&navigator.userActivation?.isActive){
      audio=new AudioContext();
      audio.resume().catch(()=>{});bus=audio.createMediaStreamDestination();
      stream.addTrack(bus.stream.getAudioTracks()[0]);
    }
    const recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:2600000});
    const file=new Promise(resolve=>{
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      recorder.onerror=()=>{dispose();resolve(null);};
      recorder.onstop=()=>{
        dispose();
        resolve(chunks.length?new File(chunks,['TradeCity.',mimeType.includes('mp4')?'mp4':'webm'].join(''),{type:mimeType.split(';')[0]}):null);
      };
    });
    recorder.start(500);
    return {sound(kind){
      if(!audio||audio.state!=='running')return;
      if(kind==='win'||kind==='loss')playResultSound(audio,bus,'arcade',kind);
      else playFeedbackSound(audio,bus,kind);
    },stop(){if(recorder.state!=='inactive')recorder.stop();return Promise.race([file,new Promise(resolve=>setTimeout(()=>{dispose();resolve(null);},3000))]);}};
  }catch{dispose();}
}

export function resultReel({tone,look,play,cue,game,plan,compact=false,live=false}){
  if(plan&&!plan.win)plan={...plan,...casting(game,plan.guard,plan.level,commentaryLanguage(),plan.multiple)};
  if(!plan)return;
  const canvas=h('canvas',{width:W,height:H,'aria-label':plan.title});
  const g=canvas.getContext('2d');
  if(!g)return;
  const status=h('span',{role:'status'});
  const action=(label,onclick)=>h('button',{type:'button',onclick},label);
  const replay=action('Watch',()=>busy?finish():start(false));
  const share=action('Make clip',()=>file?shareFile(file):start(true));
  const card=action('Save image',async()=>{const image=await fileFromCanvas(canvas);if(image)await shareFile(image);});
  const panel=h('div.ludo-reel',canvas,h('div.reel-tools',replay,share,card),status);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let busy=false,film,rec,file,raf,run=0;
  const present=()=>panel.isConnected&&panel.closest('dialog')?.open!==false&&!document.hidden;
  const pause=()=>{if(document.hidden)finish();};
  if(compact)panel.querySelector('.reel-tools').hidden=true;
  function finish(){
    run++;cancelAnimationFrame(raf);busy=false;
    document.removeEventListener('visibilitychange',pause);
    if(!file)share.textContent='Make clip';
    film?.dispose();film=null;
    if(rec){rec.stop();rec=null;}
    replay.textContent='Replay';share.disabled=card.disabled=false;status.textContent='';
  }
  async function start(exporting){
    if(busy)return;
    canvas.hidden=false;
    const id=++run;
    document.addEventListener('visibilitychange',pause);
    if(!file)share.textContent=exporting?'Recording…':'Playing…';
    busy=true;share.disabled=card.disabled=true;replay.textContent=exporting?'Cancel':'Skip';
    status.textContent=exporting?'Preparing your highlight…':'';
    try{
      const {terraceFilm}=await import('./terrace-film.js');
      if(id!==run)return;
      const fresh=await terraceFilm({...plan,look,compact});
      if(id!==run){fresh.dispose();return;}
      film=fresh;
      if(!present()){finish();return;}
      if(exporting){
        rec=recording(canvas);
        if(!rec){finish();share.hidden=true;status.textContent='Video unavailable. Save a still instead.';return;}
      }
      const began=performance.now(),intro=exporting&&play?2:0;
      let next=0,started=false,finale=false,impact=false;
      function frame(now){
        if(id!==run)return;
        if(!present()){finish();return;}
        const elapsed=(now-began)/1000,t=elapsed-intro;
        if(elapsed>=next){
          next=elapsed+1/(compact?24:31);
          if(t<0){
            renderPlay(g,play,elapsed);
            if(elapsed>1.28&&!impact){impact=true;rec.sound(play.move.captured?'knock':'home');}
          }else{
            if(!started){
              started=true;rec?.sound(tone);
              if(!exporting&&!plan.win&&commentaryMode()==='banter'){
                status.textContent=plan.name+' · '+LINES[plan.line].text;
                cue?.('terrace-line',{key:plan.line});
              }
            }
            if(t>2.33&&!finale){
              finale=true;
              if(exporting)rec.sound(plan.win?'promotion':'terrace-toss');
              else{
                cue?.(plan.win?'terrace-cheer':'terrace-toss');
                if(!plan.win&&commentaryLanguage()==='en'&&commentaryMode()==='banter'&&plan.level>1){
                  const key='call-escort-'+plan.spectator;
                  status.textContent=LINES[key].text;cue?.('terrace-line',{key});
                }
              }
            }
            compose(g,plan,t,film.frame(t));
          }
        }
        const end=plan.win?4.1:2.34+.72+.115*plan.level+1.52;
        if(t<end){raf=requestAnimationFrame(frame);return;}
        if(!rec){finish();return;}
        const done=rec.stop();rec=null;
        done.then(output=>{
          if(id!==run)return;
          finish();file=output;
          if(file)share.textContent=navigator.canShare?.({files:[file]})?'Share clip':'Save clip';
          else status.textContent='Recording unavailable. Try saving an image.';
        });
      }
      raf=requestAnimationFrame(frame);
    }catch{if(id===run){finish();status.textContent='Scene unavailable.';share.hidden=true;}}
  }
  if(play)renderPlay(g,play,1.9);else compose(g,plan,0,null);
  if(!canvas.captureStream||!window.MediaRecorder)share.hidden=true;
  if(live){
    canvas.hidden=true;
    card.disabled=true;
    replay.textContent='Highlight';
    status.textContent=plan.name+' · '+LINES[plan.line].text;
  }
  if(!reduced&&!live)requestAnimationFrame(()=>{if(present()&&!busy)start(false);});
  return panel;
}

import {h} from './business/kit.js';
import {venues} from './venue-cast.js';
import {characterPortrait} from './character-portraits.js';
import {uiIcon} from './ui-icons.js';
import victoryType from './assets/victory-type.svg';
import './ludo-reel.css';

const titles={kart:'Go-kart racing',boat:'Speedboat racing',bowling:'Bowling',golf:'Golf',football:'Foosball',hoops:'Free throw'};
const text=value=>[value].flat().map(v=>v?.textContent??v).join('').trim();

// Static lights and haze sit behind a transparent, live 3D character.
// Paint the light banks once instead of recomputing blur every frame.
function lights(){
  const canvas=h('canvas.win-lights',{width:900,height:900,'aria-hidden':'true'});
  const g=canvas.getContext('2d');
  if(!g)return canvas;
  const glow=(x,y,r,color)=>{
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,color);grad.addColorStop(1,'transparent');
    g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);
  };
  g.globalCompositeOperation='lighter';
  glow(450,405,480,'#138dae');
  for(const side of [-1,1]){
    g.save();
    g.translate(450+side*264,200);g.rotate(side*-.32);
    glow(0,0,164,'#62d7f3');
    for(let i=0;i<6;i++)for(let j=0;j<3;j++){
      const x=i*22-55,y=j*22-22;
      glow(x,y,22,'#84c8e0');
      glow(x,y,10,'#ffffff');
    }
    g.restore();
  }
  for(let i=0;i<400;i++){
    const x=Math.abs(Math.sin(23*i)*1483)%900,y=523+Math.sin(x/900*Math.PI)*96+Math.abs(Math.sin(i*2.9)*1453)%111;
    glow(x,y,2+i%6,i%3?'#2c828d':'#d7a759');
  }
  glow(450,850,260,'#1a7580');
  return canvas;
}
function foil(g,t,ludo){
  for(let i=0;i<85;i++){
    const x=(i*317+35*Math.sin(t+i))%900,y=(i*163+t*(83+i%70))%1000-65;
    if(Math.abs(x-(ludo?525:450))<160&&y<635)continue;
    const r=i%7===0?1.6:.72;
    g.save();g.translate(x,y);g.scale(r,r);g.rotate(i+t*2.4);
    g.fillStyle=['#eb9123','#ffeea6','#efaf22','#f9d43a'][i%4];
    g.fillRect(-3,-10,6*Math.cos(4*t+i),20);
    g.restore();
  }
}

export function victoryStage({look,outfit,extras,cue,plan,game,stats=[],detail,region,preset,title,ludo,results}){
  if(!plan?.win)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const size=Math.min(1200,Math.max(700,Math.round(innerHeight*devicePixelRatio)));
  const canvas=h('canvas.win-player',{width:size,height:size,'aria-hidden':'true'});
  const portrait=h('img.win-portrait',{src:characterPortrait(look)??characterPortrait(0),alt:''});
  const g=canvas.getContext('2d');
  const sport=titles[game]??venues[game]?.[0]??'TradeCity';
  const rules=game==='ludo'?preset?.name??(region==='NG'?'Nigeria':'Ghana'):null;
  const name=h('div.win-sport',h('i'),sport,rules?[h('span','/'),rules]:null);
  const headline=title==='Challenge complete'?h('div.win-complete',title):h('img.win-type',{src:victoryType,alt:'Victory'});
  const ribbon=ludo?h('div.win-ribbon',ludo.home.length===4?
    (ludo.finishLine||'All four home!'):ludo.timedOut?'Time up':'Match won'):null;
  const board=h('div.win-score');
  const rows=stats.map(([value,label],i)=>({name:text(label),value:text(value),i}));
  if(results){
    const order=results.rows.map(row=>row.seat);
    rows.sort((a,b)=>order.indexOf(a.i)-order.indexOf(b.i));
  }else rows.sort((a,b)=>Number(b.name==='You')-Number(a.name==='You'));
  for(const {name,value,i} of rows.slice(0,4)){
    board.append(h('div',{dataset:{self:results?results.seat===i:name==='You',side:i}},h('span',name),h('b',value)));
  }
  const summary=!ludo&&detail&&detail.length<68&&!detail.startsWith('You beat ')?h('div.win-detail',detail):null;
  const report=h('button.win-next',{type:'button',onclick:()=>{
    const host=panel.parentElement;
    panel.hidden=true;
    if(host.matches('.venue-solo')){host.remove();return;}
    host.scrollTop=0;
    host.querySelector('.rec-primary,.go,.arena-main,button:not(.win-next)')?.focus({preventScroll:true});
  }},'Continue',uiIcon('back'));
  const panel=h('section.win-screen',{dataset:{game},'aria-label':'Victory · '+sport},
    h('div.win-court',ludo?null:lights(),portrait,canvas),
    h('div.win-copy',name,h('div.win-heading',ribbon,headline),summary,board,report));
  const present=()=>panel.isConnected&&!panel.hidden&&panel.closest('dialog')?.open!==false;
  async function start(){
    if(!g||!present())return;
    if(ludo&&!reduced)cue?.('victory-ludo-ready');
    let actor;
    try{
      const {celebration}=await import('./terrace-film.js');
      if(!present())return;
      actor=await celebration({look,outfit,extras,style:plan.style,size,ludo});
      let previous=performance.now(),t=0,next=0,finale=false,landed=false;
      function frame(now){
        if(!present()){actor.dispose();return;}
        if(!document.hidden&&!panel.closest('.venue-observing')){
          t+=Math.min(.1,Math.max(0,now-previous)/1000);
          if(t>=next){
            next=t+1/30;
            if(ludo?.home.length&&t>=.72&&!landed&&!reduced){landed=true;cue?.('victory-ludo-stack');}
            if(t>2.43&&!finale&&!reduced){finale=true;cue?.('terrace-cheer',{ludo:!!ludo});}
            const shot=actor.frame(reduced?4:t);
            g.setTransform(size/900,0,0,size/900,0,0);
            g.clearRect(0,0,900,900);g.drawImage(shot,0,0,900,900);foil(g,t,ludo);
            if(portrait.isConnected)portrait.remove();
            if(t>=4.35||reduced){actor.dispose();return;}
          }
        }
        previous=now;
        requestAnimationFrame(frame);
      }
      frame(previous);
    }catch{
      actor?.dispose();
      canvas.replaceWith(portrait);
    }
  }
  requestAnimationFrame(()=>{if(present()){report.focus({preventScroll:true});start();}});
  return panel;
}

import {h} from './business/kit.js';
import {progress} from './progress.js';
import {waakyeShop} from './district.js';
import {places,tableEntry,water,checkFor,mealStage,biteDuration,bites,menu} from './wura-tables.js';
import {createDining} from '../server/wura-service.mjs';
import './wura-host.css';

export function createHost({root,online,player,social,seat,sit,stand,notice,retail,shopDialog,link,audio,reset,pad}){
  const dock=h('section.supper',{hidden:true,'aria-label':'Dining at Waakye Wura'});
  const label=h('small'),status=h('strong',{role:'status'}),actions=h('div.supper-actions');
  dock.append(h('div.supper-title',label,status),actions);root.append(dock);
  let me,enabled=false,party=[],offset=0,key='',pending,check,issued=0,awaiting=false;
  let view=0,inviteTimer,guestOf,lockedUntil=0,waiting=0;
  const offline={id:1,name:'Guest',room:{players:new Map()},socket:{}};
  offline.room.players.set(1,offline);
  const local=online?null:createDining((_,msg)=>receive(msg));
  const mine=()=>party.find(p=>p.id===me);
  const now=()=>performance.now()+offset;
  const seated=()=>seat()?.place!=null;
  const taken=i=>party.some(g=>g.place===i&&g.id!==me);
  const button=(text,on,primary=false)=>h('button'+(primary?'.main':''),{type:'button',onclick:on},text);
  function send(message){
    if(local){
      offline.at=[player.x,player.y,player.z,0,0,(player.pose??0)<<1];
      local.receive(offline,message);local.tick(offline.room);return true;
    }
    if(enabled&&social().diningAction?.(message))return true;
    notice('Waiting for the room to reconnect.');return false;
  }
  function resetCheck(){
    pending=null;check=null;issued=0;waiting=0;view=0;awaiting=false;
    lockedUntil=0;key='';clearTimeout(inviteTimer);
  }
  function leave(){
    resetCheck();
    if(enabled)send({t:'dine-leave'});
    dock.hidden=true;root.classList.remove('at-supper');
  }
  function connection(connected,id){
    if(seated()||awaiting||mine()){
      if(shopDialog.open&&!shopDialog.classList.contains('real-counter'))shopDialog.close();
      stand();
    }
    resetCheck();party=[];enabled=connected;me=id;
  }
  function receive(msg){
    if(msg.t==='dine-error'){
      awaiting=false;pending=null;key='';notice(msg.error);
      if(shopDialog.open)shopDialog.close();
    }else if(msg.t==='dine-seat'){
      if(!awaiting||!sit(places[msg.place])){leave();return;}
      awaiting=false;guestOf=null;audio.cue('tick');
    }else if(msg.t==='dine-ticket'){
      if(!pending||msg.number===issued||pending.item!==msg.item||pending.drink!==msg.drink||pending.total!==msg.total)return;
      const bill=pending;pending=null;issued=msg.number;
      if(!progress.purchase('ama',bill.total,bill.lines.map(p=>({name:p.name,qty:1})))){
        stand();notice('Insufficient play money.');return;
      }
      check=bill;
      if(shopDialog.open)shopDialog.close();
      key='';
    }else if(msg.t==='dine-world'){
      const hadSeat=mine();
      party=msg.seats;offset=msg.now-performance.now();
      if(hadSeat&&!mine()&&seated()){
        if(shopDialog.open&&!shopDialog.classList.contains('real-counter'))shopDialog.close();
        stand();notice('Your table has been released.');
      }
    }
  }
  if(local)connection(true,1);
  function invite(place,button){
    const other=place.place^1;
    const href=link(other);
    if(!href)return notice('Join a shared room to invite friends.');
    navigator.clipboard?.writeText(href).then(()=>{
      button.textContent='Link copied';
      clearTimeout(inviteTimer);inviteTimer=setTimeout(()=>button.textContent='Invite friend',2400);
    }).catch(()=>fallback(href))??fallback(href);
  }
  function fallback(href){
    if(navigator.share)navigator.share({title:'Meet me at Waakye Wura',url:href}).catch(()=>{});
    else window.prompt('Copy your table link',href);
  }
  function sitAt(place){
    if(!place||awaiting||seated()||!player.grounded)return;
    if(!enabled)return notice('Join a room to dine with friends.');
    if(taken(place.place))return notice('Please choose an open chair.');
    reset();awaiting=true;waiting=performance.now();
    if(!send({t:'dine-sit',place:place.place}))awaiting=false;
  }
  function openMenu(){
    if(!seated()||shopDialog.open||!mine())return;
    const place=places[seat().place];
    const order=mine().order;
    const stage=mealStage(order,now());
    reset();
    retail.open(waakyeShop,{table:{
      number:place.table.number,check,canOrder:stage==='finished'||stage==='menu',
      pay(item,drink){
        const bill=checkFor(item,drink);
        if(!bill||!seated()||pending||!progress.canAfford(bill.total))return false;
        pending=bill;
        if(send({t:'dine-order',item,drink,previous:order?.number??0}))return true;
        pending=null;return false;
      },
    }});
  }
  function taste(action){
    if(now()<lockedUntil)return;
    lockedUntil=now()+biteDuration;
    send(action==='cheers'?{t:'dine-toast'}:{t:'dine-taste',number:mine()?.order?.number,action});
  }
  function primary(){dock.querySelector('button.main')?.click();}
  function suggest(){
    const scored=places.filter(p=>!p.resident&&!taken(p.place)).map(p=>{
      const reach=Math.hypot(player.x-p.x,player.z-p.z);
      const facing=(player.x-p.x)*p.table.side;
      const sameSide=facing<0&&Math.abs(player.x)<2.93;
      const canWalk=sameSide&&Math.abs(p.z-player.z)<2.9&&Math.abs(player.x)<2.32;
      if(reach>4.45||(!canWalk&&reach>1.09))return;
      // From the entrance, favour a free pair so friends can sit together.
      // Walking right up to a chair or following an invite overrides that.
      const occupied=places[p.place^1].resident||taken(p.place^1);
      const preferPair=online&&occupied&&reach>1.09;
      return {p,score:reach-(guestOf===p.place?12:0)+(preferPair?5:0)};
    }).filter(Boolean);
    return scored.sort((a,b)=>a.score-b.score)[0]?.p;
  }
  function update(available){
    if(awaiting&&performance.now()-waiting>6500){awaiting=false;notice('Please try your seat again.');}
    const active=seated();
    if(root.classList.contains('at-supper')!==active)root.classList.toggle('at-supper',active);
    dock.hidden=!available||!enabled||(!active&&(player.z< -3.1||player.z>2.55||player.x< -4.96||player.x>5.4||Math.abs(player.y)>.3));
    if(dock.hidden){key='';return;}
    const glyph=pad('confirm')||(matchMedia('(pointer:coarse)').matches?'':'E');
    if(!active){
      if(guestOf!=null&&taken(guestOf)){
        guestOf=null;notice('The invited seat is taken. Choose another table nearby.');
      }
      const target=suggest();
      if(!target){key='';dock.hidden=true;return;}
      const join=taken(target.place^1);
      const action=places[target.place^1].resident?'Dine with Esi':join?'Join table':'Dine here';
      const next=[glyph,target.place,join,awaiting].join();
      if(key===next)return;
      key=next;label.textContent='WAAKYE WURA';status.textContent=target.table.name+' · Table '+target.table.number;
      actions.replaceChildren(button(awaiting?'Seating…':glyph+'  '+action,()=>sitAt(target),true));
      return;
    }
    const place=places[seat().place],guest=mine(),order=guest?.order;
    const t=now(),stage=mealStage(order,t);
    const friend=taken(place.place^1),resident=places[place.place^1].resident;
    const partner=party.find(g=>g.place===(place.place^1));
    const name=friend?social().dinerName?.(partner.id):'';
    const busy=t<Math.max(lockedUntil,(order?.actionAt||0)+biteDuration,(guest?.toast||0)+2300);
    const cheersBack=partner?.toast&&t-partner.toast<2000;
    const next=['in',glyph,place.place,stage,busy,order?.number,order?.sips,order?.bites,friend,view,guest?.toast&&t-guest.toast<3400,cheersBack,name].join();
    if(key===next)return;
    key=next;
    label.textContent='TABLE '+place.table.number+'  ·  '+(resident?'WITH ESI':friend?(name?'WITH '+name:'TWO SEATED'):'WAAKYE WURA');
    const eat=stage==='served'&&order.item!==water&&order.bites<bites;
    const sip=stage==='served'&&(order.drink||order.item===water)&&order.sips<2;
    status.textContent=({menu:'Welcome to dinner',kitchen:'Preparing your order',service:'On its way',served:order?menu[order.item].name:'',finished:'How was your meal?'})[stage];
    const main=button(glyph+'  '+(eat?'Take a bite':sip?'Sip water':stage==='menu'||stage==='finished'?'Menu':'My check'),
      eat?()=>taste('bite'):sip?()=>taste('sip'):openMenu,true);
    main.disabled=busy&&(eat||sip);
    actions.replaceChildren(main);
    if(eat||sip)actions.append(button('My check',openMenu));
    if(!friend&&!resident&&online)actions.append(button('Invite friend',e=>invite(place,e.currentTarget)));
    else {
      const cheers=button(cheersBack?'Cheers back':'Cheers',()=>taste('cheers'));
      cheers.disabled=busy||(guest?.toast&&t-guest.toast<3400);
      actions.append(cheers);
    }
    actions.append(button(view?'Table view':'Closer',()=>{view=1-view;}),button('Stand',stand));
  }
  return {update,receive,connection,leave,taken,sitAt,primary,
    get visible(){return !dock.hidden;},get seated(){return seated();},
    invited(i){guestOf=i;},
    route(p){
      if(Math.hypot(player.x-p.x,player.z-p.z)<1.1)return [];
      const approach=tableEntry(p.place);
      return [[p.x-p.table.side*1.48,p.z],[approach.x,approach.z]];
    },
    frame(){return {party,me,time:now(),place:seated()?places[seat().place]:null,view};},
    gamepad(buttons,prev){
      if(!seated()||dock.hidden)return false;
      const list=[...actions.children].filter(b=>!b.disabled);
      const i=list.indexOf(document.activeElement);
      if(buttons[0]&&!prev[0])i<0?primary():list[i].click();
      else if(buttons[1]&&!prev[1])stand();
      else if(buttons[2]&&!prev[2])openMenu();
      else if(buttons[3]&&!prev[3])view=1-view;
      else if(buttons[14]&&!prev[14]||buttons[15]&&!prev[15]){
        const dir=buttons[14]?-1:1;
        list[(Math.max(0,i)+dir+list.length)%list.length]?.focus({preventScroll:true});audio.cue('tick');
      }
      return true;
    },
  };
}

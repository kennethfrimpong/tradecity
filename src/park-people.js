import { commentatorLines } from './recreation-sound.js';
import { MathUtils, Vector3 } from 'three';
import { accraPark, parkBenchSeat, parkBenches } from './accra-park-layout.js';
import { arm } from './character-poses.js';
import { CHATS } from './chatter.js';
import { PITCHES, talker, voiceOf } from './district-talk.js';
import { gazeAt, turnToward, walkVelocity } from './pedestrian-motion.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { actor } from './visit-people.js';

// Stops are biased towards things people actually use. The middle of the maze entrance and
// the lawn paths stay open; the park regulars meet off to the sides.
const meetingSpots={
  commonsEntry:{point:[5.2,77.4],look:[-3.2,80.1],pause:1},
  commonsPool:{point:[.65,80.4],look:[-3.2,80.1],pause:7},
  commonsPavilion:{point:[-11.7,76.9],look:[-11.65,80],pause:5},
  commonsSouth:{point:[-8.9,86.15],look:[-3.2,80.1],pause:6},
  gate:{point:[26.0,106.7],look:[25.8,100],pause:2},
  exchange:{point:[28.65,96.7],look:[30,81],pause:5},
  walk:{point:[36.1,111.2],look:[51.5,116],pause:0},
  mazeLeft:{point:[22.65,113.2],look:[26,115.7],pause:8},
  mazeRight:{point:[30.55,112.9],look:[26,115.7],pause:8},
  lawnEntry:{point:[51.3,116.8],look:[61,124],pause:2},
  lawnSouth:{point:[55.3,120.1],look:[63,125],pause:0},
  terraceEntry:{point:[62.3,111.3],look:[64.6,115.4],pause:4},
  terraceEast:{point:[68.2,115.4],look:[64.6,115.4],pause:5},
  terraceSouth:{point:[52.0,121.9],look:[60.65,120.3],pause:5,shelter:true},
  terraceNorth:{point:[51.95,128.85],look:[60.65,128.7],pause:6,shelter:true},
  lawnWest:{point:[51.7,130.9],look:[65,128],pause:0},
  poolGallery:{point:[11.7,108.02],look:[11.6,104.9],pause:6},
  cardGallery:{point:[35.9,107.8],look:[37.25,105.1],pause:4},
  puttingGallery:{point:[31.6,166.6],look:[32.5,163.7],pause:7},
  refreshmentApproach:{point:[69.9,117.5],look:[73.35,117.5],pause:5},
  tokensApproach:{point:[70.6,129.25],look:[73.8,129.25],pause:6},
  lawnEast:{point:[74.4,131.8],look:[63,124],pause:0},
  fountainWest:{point:[57.8,136.8],look:[61.2,138.75],pause:8},
  fountainEast:{point:[65.5,137.7],look:[61.2,138.75],pause:8},
  lakeView:{point:[60.0,144.3],look:[64.6,158],pause:12},
  lakeEast:{point:[76.9,151.8],look:[64.6,158],pause:5},
  lakeWest:{point:[50.5,153.6],look:[64.6,158],pause:4},
  bridgeWest:{point:[51.5,163.4],look:[63.6,163.4],pause:1},
  bridgeEast:{point:[74.2,163.4],look:[63.6,163.4],pause:1},
  lakeBack:{point:[60.4,171.3],look:[64.6,158],pause:6},
  trees:{point:[42.0,165.2],look:[38,159],pause:2},
  mazeExit:{point:[41.5,158.6],look:[38,157],pause:5},
};

const walking=[
  ['Esiwa','customer','measured','#957347','#445348','braids','gate','walk',['walk','terraceSouth','lawnWest','mazeRight','gate']],
  ['Kwadwo','visitor','long','#7b8a73','#37495a','crop','exchange','gate',['gate','mazeLeft','walk','lawnEntry','gate','exchange']],
  ['Abrafi','reader','stroll','#7f465a','#51557a','puff','mazeRight','mazeRight',['mazeRight','terraceNorth','fountainWest','lawnWest','walk']],
  ['Nartey','neighbor','measured','#9c745c','#454447','cap','walk','gate',['gate','exchange','walk','lawnEntry','mazeRight']],
  ['Araba','customer','quick','#6d687f','#51413a','wrap','terraceEast','terraceEast',['terraceEast','refreshmentApproach','terraceSouth','fountainEast','lawnEast','lawnEntry','walk']],
  ['Korkoi','reader','stroll','#b48c56','#4b5251','braids','fountainWest','fountainWest',['fountainWest','lakeView','lakeWest','trees','lawnWest']],
  ['Kobby','browser','long','#658071','#5c4839','cap','terraceEntry','terraceEntry',['terraceEntry','lawnEntry','terraceSouth','terraceNorth','tokensApproach','fountainEast','lawnEast']],
  ['Dede','customer','measured','#807288','#3d5552','braids','lakeView','lakeView',['lakeView','lakeWest','bridgeWest','bridgeEast','lakeEast']],
  ['Kojo','visitor','quick','#895947','#494047','crop','bridgeWest','bridgeEast',['bridgeEast','lakeBack','trees','lakeWest','bridgeWest']],
  ['Akua','reader','stroll','#4f797a','#50495b','wrap','lakeEast','lakeEast',['lakeEast','bridgeEast','bridgeWest','lakeBack','lawnEast']],
  ['Atta','neighbor','long','#a08b63','#394544','crop','mazeLeft','mazeLeft',['mazeLeft','gate','walk','mazeRight','walk']],
  ['Afriyie','reader','stroll','#935641','#4b5259','puff','terraceNorth','terraceNorth',['terraceNorth','lakeView','fountainEast','lawnSouth','terraceSouth','terraceEntry']],
  ['Ato','browser','quick','#4c6078','#565144','cap','trees','mazeExit',['mazeExit','lakeWest','fountainWest','lawnEntry','lawnWest']],
  ['Selorm','customer','measured','#58714c','#655344','wrap','fountainEast','fountainEast',['fountainEast','lakeEast','bridgeEast','lakeBack','lawnEast']],
  ['Delali','browser','stroll','#9b7052','#3a4757','crop','poolGallery','poolGallery',['poolGallery','gate','cardGallery','walk']],
  ['Aba','reader','measured','#735c8b','#524638','wrap','cardGallery','cardGallery',['cardGallery','gate','poolGallery','walk']],
  ['Adjei','neighbor','long','#79583e','#3b4b3f','cap','puttingGallery','puttingGallery',['puttingGallery','mazeExit','trees','lawnWest']],
  ['Binta','reader','measured','#827264','#435455','braids','commonsPavilion','commonsPavilion',['commonsPavilion','commonsSouth','commonsPool','commonsEntry']],
  ['Mensah','browser','stroll','#5d806c','#443946','crop','commonsEntry','commonsEntry',['commonsEntry','commonsPool','commonsPavilion','commonsSouth']],
];

const seated=[
  {name:'Nana Kofi',model:'neighbor',top:'#c39954',bottom:'#49504f',hair:'crop',seat:parkBenchSeat(parkBenches[2],1)},
  {name:'Uncle Nii',model:'visitor',top:'#6c677d',bottom:'#4c433a',hair:'cap',seat:parkBenchSeat(parkBenches[3],-1)},
  {name:'Adoma',model:'reader',top:'#925e55',bottom:'#394c62',hair:'wrap',seat:parkBenchSeat(parkBenches[10],-1)},
  {name:'Afi',model:'customer',top:'#5c816c',bottom:'#66483b',hair:'braids',seat:parkBenchSeat(parkBenches[11],-1)},
  {name:'Afia',model:'reader',top:'#897546',bottom:'#50526b',hair:'puff',seat:parkBenchSeat(parkBenches[1],-1)},
  {name:'Mawuli',model:'neighbor',top:'#5b767e',bottom:'#57463e',hair:'crop',seat:parkBenchSeat(parkBenches[4],-1)},
  {name:'Akweley',model:'customer',top:'#9a586d',bottom:'#54564e',hair:'wrap',seat:parkBenchSeat(parkBenches[7],-1)},
];
const parkChats=CHATS.filter(lines=>['Chale, how far?','Ei! Long time!','Did you watch the match yesterday?','Are you coming for the wedding on Saturday?'].includes(lines[0]));
const nearPark=({x,z})=>(z>62&&z<92&&x>-23&&x<13)||z>accraPark.front-19&&z<accraPark.back+7&&x>accraPark.left-4&&x<accraPark.right+6;
const distance=(p,[x,z])=>Math.hypot(x-p.x,z-p.z);

export function parkPeople(scene,speech){
  let physics,findRoute,preparing,people=[],resting=[],positions=[];
  let renderDistance=48,shadowDistance=22,clock=0,nextChat=3.5,nextPath=0;
  let lastPlayer=null, audienceTable, audienceCaption=null, remark=null, nextRemark=0;
  let audienceMembers=[];
  const visible=(npc,player)=>{
    const point=npc.person.group.position;
    const range=Math.hypot(point.x-player.x,point.z-player.z);
    const hour=speech.hour??12;
    npc.person.group.visible=range<renderDistance&&(!npc.daytimeOnly||(hour>6.5&&hour<20));
    const shadow=npc.person.group.visible&&range<shadowDistance;
    if(npc.shadow!==shadow){
      npc.shadow=shadow;
      npc.person.body.traverse(mesh=>{if(mesh.isSkinnedMesh)mesh.castShadow=shadow;});
    }
  };
  function warm(){
    if(preparing)return preparing;
    preparing=Promise.all([
      Promise.all(walking.map(async ([name,model,gait,top,bottom,hair,origin,first,visits],i)=>{
        const person=await actor(scene,model,'Idle',{gait,relaxedStanding:true});
        const outfit={top,bottom,hair,print:i%5===0?1:undefined,accessories:i%4===1?['satchel']:[]};
        dressStreetPerson(person,outfit);
        const [x,z]=meetingSpots[origin].point;
        person.group.position.set(x,.02,z);
        person.group.scale.setScalar([.98,1.03,.95,1.01,1.00,1.04,.97][i%7]);
        const [toX,toZ]=origin===first?meetingSpots[first].look:meetingSpots[first].point;
        person.group.rotation.y=Math.atan2(x-toX,z-toZ);
        person.group.visible=false;
        const body=physics.character(x,z,.024,.20,true);
        return {person,body,visits,name,voice:voiceOf(outfit),pitch:PITCHES[i%PITCHES.length],id:'park-'+i,
          gesture:arm(person,'Right'),pace:[1.13,1.37,.94,1.20,1.23,1.04,1.31][i%7],strideOffset:i*2.22,talk:talker(person,arm(person,'Right')),
          daytimeOnly:i===4||i===12||i===13,step:0,path:[],index:1,wait:0,activity:'walking',stall:0,retry:0};
      })),
      Promise.all(seated.map(async (spec,i)=>{
        const person=await actor(scene,spec.model,'Idle',{rides:true,relaxedStanding:true});
        dressStreetPerson(person,{...spec,print:i===2?1:undefined});
        const {seat}=spec;
        person.group.position.set(seat.x,seat.y,seat.z);
        person.group.rotation.y=-seat.facing;
        person.group.visible=false;
        return {person,seat,name:spec.name,voice:voiceOf(spec),pitch:PITCHES[i]};
      })),
    ]).then(([walkers,sitters])=>{
      people=walkers;resting=sitters;
      positions=[...walkers,...sitters].map(({person})=>person.group.position);
    });
    return preparing;
  }
  function start(engine,route,visitor){
    physics=engine;findRoute=route;
    if(visitor&&nearPark(visitor))return warm().then(()=>{
      for(const npc of people)visible(npc,visitor);
      for(const npc of resting){visible(npc,visitor);sit(npc,visitor,1/60);}
    }).catch(error=>console.warn('Accra Park visitors could not load:',error));
  }
  function createPath(npc,goal){
    const p=npc.person.group.position;
    npc.path=findRoute([p.x,p.z],{point:goal.point},true);
    npc.index=1;
    if(!npc.path.length)npc.retry=.85;
  }
  function stop(npc,goal){
    npc.activity='resting';
    npc.path=[];
    npc.wait=goal.pause*(.78+(npc.strideOffset%2)*.23);
    npc.vx=npc.vz=0;
    npc.body.move(0,0);
  }
  function walk(npc,visitor,neighbors,dt,canRoute){
    const {person}=npc,p=person.group.position;
    if(npc.talk.hold(dt,visitor)){npc.body.move(0,0);return 0;}
    const meeting=meetingSpots[npc.visits[npc.step]];
    const goal=npc.audience??(meeting.shelter?{
      ...meeting,point:[meeting.point[0]+(Math.round(npc.strideOffset/2.22)%3-1)*.77,
        meeting.point[1]+(Math.round(npc.strideOffset/2.22)%2-.5)*.96],
    }:meeting);
    if(npc.audience&&npc.activity==='watching'){
      turnToward(person,goal.look[0]-p.x,goal.look[1]-p.z,dt,3);
      person.animate(dt,0,Math.sin(clock*.71+npc.strideOffset)*.18,0,.19+Math.sin(clock*.53+npc.strideOffset)*.07);
      if(npc.reactionAt>clock){
        const phase=(npc.reactionAt-clock)/1.1;
        gesturePoint.set(p.x+(goal.look[0]-p.x)*.19,p.y+1.29,p.z+(goal.look[1]-p.z)*.19);
        npc.gesture(gesturePoint,Math.sin(Math.PI*Math.min(1,phase))*.55);
      }
      npc.body.move(0,0);
      return 0;
    }
    if(npc.activity==='resting'){
      npc.wait-=dt;
      const [x,z]=goal.look;
      turnToward(person,x-p.x,z-p.z,dt,3.1);
      person.animate(dt,0,gazeAt(person,visitor)*.22,0,.04);
      if(npc.wait<=0){
        npc.activity='walking';
        npc.step=(npc.step+1)%npc.visits.length;
      }
      return 0;
    }
    if(distance(p,goal.point)<.32){
      if(npc.audience&&neighbors.some(other=>other!==p&&Math.abs(other.y-p.y)<.8&&Math.hypot(other.x-p.x,other.z-p.z)<.83)){
        npc.vx=npc.vz=0;
        npc.body.move(0,0);
        person.animate(dt,0,0,0,.08);
        return 0;
      }
      stop(npc,goal);
      if(npc.audience)npc.activity='watching';
      return 0;
    }
    let used=0;
    if(!npc.path.length){
      if(npc.retry>0){npc.retry-=dt;person.animate(dt,0);return used;}
      if(!canRoute){person.animate(dt,0);return used;}
      createPath(npc,goal);used=1;
      if(!npc.path.length){if(!npc.audience)npc.step=(npc.step+1)%npc.visits.length;return used;}
    }
    let last=npc.index>=npc.path.length-1;
    if(!last&&distance(p,npc.path[npc.index])<.32){npc.index++;last=npc.index>=npc.path.length-1;}
    const aim=npc.path[npc.index]??goal.point;
    const pace=walkVelocity(npc,p,...aim,npc.pace,dt,neighbors,last,{person,next:npc.path[npc.index+1],freedom:last?.12:.52,precision:Boolean(npc.audience&&last)});
    const step=npc.body.move(npc.vx,npc.vz);
    const moved=Math.hypot(p.x-step.x,p.z-step.z);
    p.set(step.x,step.y,step.z);
    person.animate(dt,moved/dt,gazeAt(person,visitor)*.31);
    npc.stall=pace>.19&&moved<.0014?npc.stall+dt:0;
    if(npc.stall>1.2){npc.path=[];npc.stall=0;npc.retry=.28;}
    return used;
  }
  function sit(npc,visitor,dt){
    const {person}=npc;
    if(person.group.visible)person.animate(dt,0,gazeAt(person,visitor)*.62,1,.05,false,1);
  }
  function chatter(visitor){
    if(clock<nextChat)return;
    nextChat=clock+8;
    const nearby=[...people.filter(npc=>npc.activity==='resting'&&!npc.talk.state.engaged),...resting]
      .filter(npc=>npc.person.group.visible&&npc.person.group.position.distanceTo(visitorPosition.set(visitor.x,visitor.y,visitor.z))<14);
    for(const a of nearby){
      const b=nearby.find(other=>other!==a&&other.person.group.position.distanceTo(a.person.group.position)<2.8);
      if(!b)continue;
      const pair=[a,b],lines=speech.pick(parkChats);
      nextChat=clock+27+speech.random()*17;
      const say=i=>{
        const npc=pair[i%2];
        if(i>=lines.length||!pair.every(n=>n.person.group.visible&&!n.talk?.state.engaged))return;
        const duration=speech.say(npc.person,lines[i],{voice:npc.voice,cast:i%2?'crowd2':'crowd1',rate:npc.pitch});
        speech.after(duration+.35,()=>say(i+1));
      };
      say(0);break;
    }
  }
  const gesturePoint=new Vector3();
  function releaseAudience() {
    for(const npc of audienceMembers){
      npc.audience=null;
      npc.commentaryTable=null;
      npc.activity='walking';
      npc.path=[];
      npc.retry=0;
    }
    audienceMembers=[];
  }
  function audience(table) {
    if(!table&&remark&&['finish','draw'].includes(remark.cue)&&clock<remark.expires)return;
    if(table?.tableId!==audienceTable?.tableId){
      releaseAudience();
      remark=null;
      audienceCaption=null;
      audienceTable=table;
      nextRemark=clock+1;
    }
    if(!table||audienceMembers.length>=3||!people.length)return;
    const [x,z]=[table.x,table.z];
    const side=table.station==='A'||table.station==='C'?1:-1;
    const across=lastPlayer?.z>z?-1:1;
    // Keep the chair approach clear and give the onlookers a shallow arc around the table.
    const targets=[[x+side*1.56,z+across*1.43],[x-side*1.54,z+across*1.53],[x+side*1.91,z+across*2.55]];
    const current=audienceMembers.map(npc=>npc.audience.point);
    const empty=targets.filter(point=>!current.some(other=>distance({x:point[0],z:point[1]},other)<.1));
    const nearby=people.filter(npc=>!npc.audience&&npc.person.group.visible&&!npc.talk.state.engaged&&distance(npc.person.group.position,[x,z])<15)
      .sort((a,b)=>distance(a.person.group.position,[x,z])-distance(b.person.group.position,[x,z]));
    for(const [index,npc] of nearby.slice(0,empty.length).entries()){
      npc.audience={point:empty[index],look:[x,z],pause:0};
      npc.activity='walking';
      npc.path=[];
      npc.retry=0;
      audienceMembers.push(npc);
    }
  }
  function reaction(table,cue) {
    if(table!==audienceTable?.tableId)return false;
    const watcher=audienceMembers.find(npc=>npc.activity==='watching'&&!npc.talk.state.engaged);
    if(!watcher)return false;
    if(cue==='start'&&!remark)return true;
    if(cue==='finish'||cue==='draw')nextRemark=Math.min(nextRemark,clock+.5);
    remark={cue,expires:clock+6};
    return true;
  }
  function audienceTalk(){
    if(clock<nextRemark||!audienceTable)return;
    const watchers=audienceMembers.filter(npc=>npc.activity==='watching'&&npc.person.group.visible&&!npc.talk.state.engaged&&!speech.talking(npc.person));
    if(!watchers.length)return;
    const cue=remark?.expires>clock?remark.cue:audienceCaption?.table===audienceTable.tableId?null:'start';
    remark=null;
    if(!cue)return;
    const recording='game-commentator-'+cue;
    const script=commentatorLines[recording];
    if(!script)return;
    // The commentator voice stays with the first onlooker who speaks at this table.
    const current=audienceMembers.find(npc=>npc.commentaryTable===audienceTable.tableId);
    const npc=current?watchers.find(candidate=>candidate===current):watchers[0];
    if(!npc)return;
    const text=script.replace(/^\[[^\]]+\] /,'');
    npc.commentaryTable=audienceTable.tableId;
    npc.reactionAt=clock+1.1;
    speech.say(npc.person,text,{voice:npc.voice,rate:npc.pitch,recording});
    audienceCaption={table:audienceTable.tableId,name:npc.name,line:text,until:clock+4.6};
    nextRemark=clock+10;
  }
  const visitorPosition=new Vector3();
  function tick(dt,visitor,companions){
    clock+=dt;lastPlayer=visitor;
    if(!nearPark(visitor)){
      for(const npc of [...people,...resting])npc.person.group.visible=false;
      return;
    }
    if(!preparing){void warm().catch(error=>console.warn('Accra Park visitors could not load:',error));return;}
    const close=[visitor,...positions,...companions];
    let canRoute=clock>=nextPath;
    for(const npc of people){
      visible(npc,visitor);
      if(!npc.person.group.visible)continue;
      if(walk(npc,visitor,close,dt,canRoute)){canRoute=false;nextPath=clock+.10;}
    }
    for(const npc of resting){visible(npc,visitor);sit(npc,visitor,dt);}
    audienceTalk();
    chatter(visitor);
  }
  const find=id=>people.find(npc=>npc.id===id)?.talk;
  return {start,tick,audience,reaction,
    audienceSize:()=>audienceMembers.filter(npc=>npc.activity==='watching'&&npc.person.group.visible).length,
    audienceCaption:()=>audienceCaption?.until>clock?audienceCaption:null,
    quality({crowd,reach,shadows}){renderDistance=Math.min(48,crowd);shadowDistance=shadows?reach:0;},
    seatTaken:seat=>Boolean(lastPlayer&&nearPark(lastPlayer)&&resting.some(npc=>
      Math.abs(npc.seat.x-seat.x)<.10&&Math.abs(npc.seat.z-seat.z)<.10)),
    talkers:()=>people.filter(npc=>npc.person.group.visible).map(npc=>({
      id:npc.id,name:npc.name,voice:npc.voice,pitch:npc.pitch,person:npc.person,p:npc.person.group.position,who:'park',
    })),
    engage:id=>find(id)?.engage(),release:id=>find(id)?.release(),point:(id,x,z)=>find(id)?.point(x,z),
    state:()=>[...people,...resting].map(npc=>({name:npc.name,activity:npc.activity??'sitting',watchPoint:npc.audience?.point,
      visible:npc.person.group.visible,position:npc.person.group.position.toArray().map(v=>+v.toFixed(2))})),
  };
}

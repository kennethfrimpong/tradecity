import { parkGamePlace, parkGameTables } from './accra-park-layout.js';
import { boardCast, boardLines } from './board-game-cast.js';
import { nameTag } from './player-name-tag.js';
import { actor } from './visit-people.js';
import { arm } from './character-poses.js';
import { Vector3 } from 'three';

export function createBoardGameWorld(scene, speech, player) {
  let shared = [], practice = null, challenges = [];
  const performers = new Map(), flags = new Map(), cues = new Map();
  const reach = new Vector3();
  const lastLine=new Map();
  let time = 0, caption;
  function update() {
    const wanted = new Map();
    for(const {table, bots} of [...shared, ...(practice ? [practice] : [])]){
      const layout = parkGameTables.find(item=>item.tableId===table);
      if(!layout)continue;
      for(const [order,index] of bots.entries())wanted.set(table+':'+index,{layout,index,order});
    }
    for(const [key, entry] of performers){
      if(wanted.has(key)){entry.expires=0;continue;}
      if(cues.get(entry.layout.tableId)?.cue==='finish'){entry.expires=time+5;continue;}
      if(entry.person){speech.stop(entry.person);entry.person.dispose();}
      performers.delete(key);
    }
    for(const [key, {layout,index,order}] of wanted) {
      if(performers.has(key))continue;
      const [name,model,voice] = boardCast[layout.id][order % boardCast[layout.id].length];
      const spot = parkGamePlace(layout.tableId,index);
      const entry = {layout,name,voice,spot,index};
      performers.set(key,entry);
      actor(scene,model,'Idle',{rides:true}).then(person=>{
        if(performers.get(key)!==entry){person.dispose();return;}
        person.group.position.set(spot.x,spot.y,spot.z);
        person.group.rotation.y=-spot.facing;
        entry.person=person;
        entry.hand=arm(person,'Right');
        person.animate(.4,0,0,1,.23,false,1);
      }).catch(()=>performers.delete(key));
    }
  }
  function say(table, cue, index) {
    const layout=parkGameTables.find(item=>item.tableId===table);
    const line=layout&&boardLines[layout.id]?.[cue];
    if(!line||time-(lastLine.get(line)??-Infinity)<60)return;
    lastLine.set(line,time);
    cues.set(table,{cue,index,line,until:time+5});
  }
  return {
    practice(table, enabled){
      const layout=parkGameTables.find(item=>item.tableId===table);
      // Seat only the opponents the game has (Ludo three, everything else one, opposite you), not every spare chair.
      const opponents=layout?.id==='ludo'?3:1;
      practice=enabled&&layout?{table,bots:Array.from({length:Math.min(opponents,layout.seats-1)},(_,i)=>i+1)}:null;
      update();
    },
    sync(games, offers, me){
      shared=games; challenges=offers;
      update();
      const incoming = new Map(offers.filter(offer=>offer.by!==me&&offer.to===undefined).map(offer=>[offer.table,offer]));
      for(const [table,flag] of flags){
        if(incoming.has(table))continue;
        scene.remove(flag);
        flag.userData.dispose();
        flags.delete(table);
      }
      for(const [id] of incoming){
        if(flags.has(id))continue;
        const table=parkGameTables.find(item=>item.tableId===id);
        if(!table)continue;
        const flag=nameTag('Looking for a player');
        flag.scale.set(1.6,.35,1);
        flag.position.set(table.x,1.69,table.z);
        scene.add(flag);
        flags.set(id,flag);
      }
    },
    say,
    tick(dt){
      time += dt;
      for(const flag of flags.values()){
        const distance = Math.hypot(flag.position.x-player.x,flag.position.z-player.z);
        flag.material.opacity = Math.max(0,Math.min(1,(13-distance)/4));
        flag.visible = flag.material.opacity > .01;
      }
      for(const [table, cue] of cues){
        if(cue.until<=time){cues.delete(table);continue;}
        const options=[...performers.values()].filter(entry=>entry.person&&entry.layout.tableId===table);
        const entry=options.find(option=>option.index===cue.index)??options[0];
        if(entry){entry.line = {text:cue.line, until:cue.until}; cues.delete(table);}
      }
      for(const entry of performers.values()){
        const {person,layout,spot,voice}=entry;
        if(entry.expires&&entry.expires<=time){
          speech.stop(person);
          person?.dispose();
          performers.delete(layout.tableId+':'+entry.index);
          continue;
        }
        if(!person)continue;
        person.group.visible=Math.hypot(spot.x-player.x,spot.z-player.z)<30;
        if(!person.group.visible)continue;
        if(entry.line){
          if(entry.line.until>time && !speech.talking(person)){
            speech.say(person,entry.line.text,{cast:'table-'+voice});
            caption={table:layout.tableId,line:entry.line.text,name:entry.name,until:time+4.5};
            entry.gesture = 1.3;
          }
          entry.line=null;
        }
        person.animate(dt,0,Math.sin(time*.52+spot.z)*.09,1,.21,false,1);
        entry.gesture=Math.max(0,(entry.gesture??0)-dt);
        if(entry.gesture>0){
          reach.set((layout.x+spot.x)/2,.89,(layout.z+spot.z)/2);
          entry.hand(reach,Math.sin(entry.gesture/1.3*Math.PI)*.63);
        }
      }
    },
    hasPractice:table=>practice?.table===table,
    active:table=>practice?.table===table||shared.some(game=>game.table===table),
    caption:table=>caption&&caption.table===table&&caption.until>time?caption:null,
    info:()=>({challenges, actors:[...performers.values()].map(({name,spot,person})=>({name,at:spot,visible:Boolean(person?.group.visible)}))}),
  };
}

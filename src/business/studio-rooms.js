import {api,busy,field,h,sheet,toast} from './kit.js';
import {rowLink,section,table} from './operations.js';

const format=new Intl.NumberFormat('en');
function inviteUrl(code){
  const url=new URL('https://tradecity.app/');
  url.search=new URLSearchParams({city:'tradecity',enter:'1',online:'1'});
  url.hash=new URLSearchParams({studioRoom:code});
  return url.href;
}

function showInvite(room){
  const link=inviteUrl(room.code);
  const input=h('input',{readOnly:true,type:'url',value:link});
  const copy=h('button.primary',{type:'button',async onclick(){
    try{await navigator.clipboard.writeText(link);copy.textContent='Copied';}
    catch{input.focus();input.select();}
  }},'Copy invite');
  sheet(room.name,h('div.stack',h('p','Room code ',h('code',room.code)),field('Invite link',input),h('div.actions',
    h('a.secondary',{href:link,target:'_blank',rel:'noopener'},'Open room'),copy)));
}

function editRoom(rooms,room,refresh){
  const name=h('input',{required:true,minLength:2,maxLength:48,value:room?.name??'',placeholder:'Community meetup'});
  const region=h('select',{disabled:Boolean(room)},rooms.map(({id,label})=>h('option',{value:id,selected:id===room?.region},label)));
  const count=h('input',{type:'number',required:true,min:1,step:1,value:room?.capacity??24});
  const countField=field('Concurrent seats',count);
  const limit=h('small.muted');
  const voice=h('input',{type:'checkbox',checked:room?.voice??true});
  function refreshLimit(){
    const selected=rooms.find(candidate=>candidate.id===region.value);
    count.max=selected.capacity;
    limit.textContent=`This server supports up to ${format.format(selected.capacity)} seats per custom room.`;
  }
  region.onchange=refreshLimit;
  refreshLimit();
  const save=h('button.primary',{type:'submit'},room?'Save changes':'Create room');
  const dialog=sheet(room?'Edit room':'Create custom room',h('form.stack',{onsubmit:async event=>{
    event.preventDefault();
    const values={name:name.value.trim(),capacity:count.valueAsNumber,voice:voice.checked};
    await busy(save,async()=>{
      const result=await api('/admin/studio-rooms'+(room?'/'+room.id:''),{method:room?'PATCH':'POST',
        body:room?values:{...values,region:region.value}});
      dialog.close();
      await refresh();
      if(!room)showInvite(result);
    }).catch(()=>{});
  }},field('Room name',name),field('Server region',region),countField,limit,
    h('label.ops-room-check',voice,'Allow nearby voice'),h('div.actions',save)));
}

function endRoom(room,refresh){
  const end=h('button.danger',{type:'button',onclick:()=>busy(end,async()=>{
    await api('/admin/studio-rooms/'+room.id+'/end',{method:'POST'});
    dialog.close();toast('Room ended.');await refresh();
  }).catch(()=>{})},'End room');
  const dialog=sheet(`End ${room.name}?`,h('div.stack',
    h('p','This closes the room, disconnects its players, and retires its invite link.'),
    h('div.actions',h('button.secondary',{type:'button',onclick:()=>dialog.close()},'Cancel'),end)));
}

export function customRoomPanel(data,refresh){
  if(!data)return section('Custom rooms',null,h('p.empty','Custom room controls are temporarily unavailable.'));
  const {rooms,regions}=data, info=new Map(regions.map(server=>[server.id,server.label]));
  return section('Custom rooms',h('button.primary',{type:'button',disabled:regions.length===0,onclick:()=>editRoom(regions,null,refresh)},'Create room'),
    table('Custom rooms',['Name','Code','Server region','Seats','Voice','Actions'],rooms.map(room=>[
      rowLink(room.name,()=>showInvite(room)),h('code',room.code),info.get(room.region)??room.region,format.format(room.capacity),room.voice?'On':'Off',
      h('div.ops-player-actions',h('button.secondary',{type:'button',disabled:!info.has(room.region),onclick:()=>editRoom(regions,room,refresh)},'Edit'),
        h('button.danger',{type:'button',onclick:()=>endRoom(room,refresh)},'End')),
    ]),'Create an invite-only room for an event or a group.'));
}

// Only finished server rounds call this. No user-supplied targets or trips
// across rooms. Keep the streak on the live player, never on a public profile.
export function venueVerdicts(send,visible=()=>true,random=Math.random,now=Date.now){
  function verdict(game,players,outcome){
    const room=players.find(p=>p?.room&&!p.bot)?.room;
    if(!room)return;
    const cast=Math.floor(random()*8);
    const results=[];
    const tones=players.map((p,i)=>p&&!p.bot&&!p.offline&&room.players.get(p.id)===p?outcome(p,i):null);
    const multiple=tones.filter(v=>v==='loss').length>1;
    let losses=0;
    players.forEach((p,i)=>{
      if(!p||p.bot||p.offline||p.room!==room||room.players.get(p.id)!==p)return;
      const tone=tones[i];
      if(!['win','loss','draw'].includes(tone))return;
      const level=p.exitLevel=tone==='loss'?Math.min(5,(p.exitLevel??0)+1):0;
      const slot=level?losses++:0;
      const candidate=(cast+slot*2)%8;
      const guard=!multiple&&p.lastGuard===candidate?(candidate+1)%8:candidate;
      if(level)p.lastGuard=guard;
      p.exitPass=level?{game,guard,level,slot,multiple,room,until:now()+90000}:null;
      results.push({p,data:level?{id:p.id,name:p.name,look:p.look,level,guard,slot,multiple}:{id:p.id,level}});
    });
    if(!results.length)return;
    for(const viewer of room.players.values()){
      if(!viewer.name)continue;
      const rows=results.filter(({p,data})=>(data.level||p===viewer)&&visible(viewer,p)).map(r=>r.data);
      if(rows.length)send(viewer.socket,{t:'chair-verdict',game,rows});
    }
  };

  // Clients can only announce their own one-time exit after a real loss.
  // Movement remains on the ordinary position channel.
  verdict.begin=(p,message)=>{
    const pass=p.exitPass;
    if(!pass||pass.room!==p.room||pass.until<now()||message.game!==pass.game||!p.at||
       !Number.isFinite(message.yaw)||!Number.isFinite(message.walk)||message.walk<0||message.walk>2.4)return;
    // Origins come from the live position stream. A path start only controls
    // the guards, never another player's position or camera target.
    const start=message.start??p.at.slice(0,3);
    if(!Array.isArray(start)||start.length!==3||!start.every(Number.isFinite)||
      Math.abs(start[1]-p.at[1])>.45||Math.hypot(start[0]-p.at[0],start[2]-p.at[2])>7)return;
    p.exitPass=null;
    const packet={t:'chair-escort',id:p.id,game:pass.game,level:pass.level,guard:pass.guard,
      slot:pass.slot,multiple:pass.multiple,seated:(p.at[5]>>1)===1,facing:-(p.at[3]||0),start,
      arrival:Number.isFinite(message.arrival)?Math.min(9,Math.max(1.56,message.arrival)):1.56,
      length:Number.isFinite(message.length)?Math.min(16,Math.max(message.walk,message.length)):4.2,
      yaw:Math.atan2(Math.sin(message.yaw),Math.cos(message.yaw)),walk:message.walk,width:message.width===.53?.53:.67,origin:p.at.slice(0,3)};
    for(const v of p.room.players.values())if(v!==p&&v.name&&visible(v,p))send(v.socket,packet);
  };
  return verdict;
}

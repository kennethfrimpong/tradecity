// Index is also the small cast number sent in a room verdict.
export const guards=[
  ['Atlas','visitor','#202d41','crop',0x161723,'glasses','guard','deadpan','You brought a plan. Where did you leave it?','The door remembers you.'],
  ['Solo','neighbor','#15413c','cap',0x0d2326,null,'mate','chuckling','I had a chair ready. Outside.','Round trip again, boss?'],
  ['Ace','customer','#4e2230','braids',0x221418,'earrings','esi','dryly','I blinked. Was that the strategy?','Your ride is here. It’s us.'],
  ['Chief','neighbor','#273445','crop',0x928376,'glasses','kofi','politely firm','Lovely entrance. Time for the exit.','Send the long car. Same passenger.'],
  ['Nova','ama','#3f2a5d','puff',0x180f12,null,'adwoa','teasing','We were rooting for you. Briefly.','You’re collecting exits now?'],
  ['Tank','visitor','#45331f','cap',0x905b24,'glasses','kwame','matter of fact','We’ll take it from here.','You know the drill. Feet together.'],
  ['Rio','neighbor','#193653','braids',0x19100b,null,'yaw','amused','You warmed up the seat nicely.','Express service. No stops.'],
  ['Jet','visitor','#262631','crop',0xb8a381,null,'shopM','quietly','That was a very short meeting.','Clear the runway. Our regular is back.']
].map(([name,model,top,hair,hairColor,accessory,speaker,direction,first,again])=>
  ({name,model,top,hair,hairColor,accessory,speaker,direction,first,again}));

export const venues={
  ludo:['LUDO','Four pieces and you’re the one going home.'],
  chess:['CHESS','The king stays. You go.'],
  oware:['OWARE','Leave the seeds. Take the hint.'],
  dame:['CHECKERS','One more jump. Over the exit.'],
  dominoes:['DOMINOES','That’s the last tile. Mind the step.'],
  dots:['DOTS & BOXES','One more box. For your things.'],
  'eight-ball':['8-BALL','Wrong pocket. Right exit.'],
  golf:['LAKESIDE','You needed a lift after that drive.'],
  'mini-golf':['MINI GOLF','You missed the cup. We won’t miss the gate.'],
  kart:['MOTOR PARK','Finally, some acceleration.'],
  bowling:['SUNSET LANES','The pins are still standing. You won’t be.'],
  pilolo:['PILOLO','Found the exit for you.'],
  hide_and_seek:['CITY HUNTER','Try hiding from us next time.'],
  hockey:['AIR HOCKEY','The puck stays. You slide.'],
  tennis:['TABLE TENNIS','We’ll handle this return.'],
  football:['FOOSBALL','A substitution has been requested.'],
  hoops:['FREE THROW','Our turn to shoot.'],
  darts:['DARTS','Watch how we hit the target.'],
  beat:['PULSE','At least land on the beat.'],
  archery:['EAST FIELD','Hold still. We’ve got the range.'],
  boat:['EAST BEACH','Next stop, dry land.'],
  hedge_maze:['HEDGE MAZE','We know a shortcut.']
};

// Two takes per language plus the game-specific English cast.
const translations={
  es:['La salida te recuerda.','¿Otra vez por aquí?'],
  fr:['La sortie se souvient de toi.','Encore toi ? On décolle.'],
  pt:['A saída se lembra de você.','De volta tão cedo?'],
  de:['Der Ausgang kennt dich noch.','Schon wieder da? Abflug!'],
  hi:['बाहर का रास्ता तो याद है ना?','फिर आ गए? चलो, उड़ान भरें।'],
  zh:['出口还记得你呢。','又见面了，准备起飞！']
};
export function guardScript(){
  const lines={};
  for(const [i,g] of guards.entries()){
    const prefix='call-escort-'+g.name+'-';
    for(const k of ['first','again'])lines[prefix+k]=[g.speaker,'['+g.direction+'] '+g[k]];
    for(const [game,[,text]] of Object.entries(venues))
      if(i===guardFor(game))lines[prefix+game]=[g.speaker,'['+g.direction+'] '+text];
  }
  for(const [lang,takes] of Object.entries(translations))
    takes.forEach((text,i)=>{lines['call-'+lang+'-escort-'+i]=['callsGuard','[dryly] '+text,lang];});
  return lines;
}
const guardFor=game=>Object.keys(venues).indexOf(game)%guards.length;
export function casting(game,guard,level,lang,multiple=false){
  const topical=!multiple&&level%2===1&&venues[game]&&guard%2===0;
  const lead=topical?guardFor(game):guard;
  const partner=(lead+1)%guards.length;
  const actor=guards[lead],script=topical?game:level>1?'again':'first';
  return {lead,partner,name:actor.name,venue:venues[game]?.[0]??'TRADECITY',
    line:translations[lang]?'call-'+lang+'-escort-'+(level===1?0:1):'call-escort-'+actor.name+'-'+script};
}

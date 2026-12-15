// All geometry is expressed in the same coordinate system as the callouts.
// Physical positions stay fixed when the player remaps an action.
const left=[6,4,8,12,14,15,13,10],right=[7,5,9,3,2,1,0,11];
export const positions=[...left,...right];
export const contexts={
  'On foot':['Interact / jump','Sit · back','Talk','Map','Voice chat','—','—','Run','Controls','Menu','Move','Look','Phone','Navigate','Navigate','Navigate'],
  'Nkuto Haven':['Inspect / jump','Back','Browse all','Bag','Voice chat','Park / call cart','—','Run','Controls','Menu','Move','Look','Phone','Navigate','Navigate','Navigate'],
  'City Hunter':['Capture','Crouch','Power','Climb','Voice chat','Rally','Change size','Run','Controls','Round menu','Move','Look','Phone','Navigate','Navigate','Navigate'],
  'Karting':['Accelerate','Exit','Brake','Camera','Reset kart','—','Brake','Accelerate','Controls','—','Steer','—','—','—','Steer left','Steer right'],
  'Golf':['Swing','Return','Go to ball','Course view','Previous club','Next club','—','Swing','Controls','Leave round','Aim / power','Zoom','Power +','Power −','Aim left','Aim right'],
  'Arcade':['Action','Leave','—','—','—','—','—','Action','Controls','—','Aim / move','—','Up','Down','Left','Right'],
  'Speedboat':['Gas','Leave','Brake','Race / cruise','—','—','Brake','Gas','Controls','—','Steer','—','—','—','Steer left','Steer right'],
  'Bowling':['Release','Exit','—','—','—','—','—','Release','Controls','—','Aim / hook','—','Hook +','Hook −','Aim left','Aim right']
};
export function diagram(ps){
  const dx=ps?397:476,dy=ps?185:264,lx=ps?477:395,ly=ps?265:182;
  const pt=[[703,225],[744,184],[662,184],[703,143],[403,85],[697,85],[410,57],[690,57],
    [ps?468:508,ps?137:169],[ps?632:592,ps?137:169],[lx,ly],[623,265],[dx,dy-32],[dx,dy+32],[dx-32,dy],[dx+32,dy]];
  const face=ps?['×','○','□','△']:['A','B','X','Y'];
  const touches=pt.map(([x,y],i)=>{
    let shape;
    if(i<4)shape='<circle r="23" fill="url(#tcButton)" stroke="#080d17" stroke-width="3"/><text y="1" fill="'+(ps?'#edf5ff':['#95dfaa','#ff886d','#81c8ff','#f8d672'][i])+'">'+face[i]+'</text>';
    else if(i<8)shape='<rect x="-36" y="-12" width="72" height="24" rx="11" fill="url(#tcButton)"/><text y="1" class="tiny">'+(ps?['L1','R1','L2','R2']:['LB','RB','LT','RT'])[i-4]+'</text>';
    else if(i<10)shape='<rect x="-10" y="-16" width="20" height="32" rx="10" fill="url(#tcButton)"/><path d="M-5 -4h10M-5 0h10M-5 4h10" stroke="white" stroke-width="1.6"/>';
    else if(i<12)shape='<circle r="49" fill="#080d16" stroke="#414c5d" stroke-width="3"/><g class="pad-thumb"><circle r="39" fill="url(#tcButton)" stroke="#0c121c" stroke-width="3"/><circle r="34" fill="none" stroke="#8893a3" stroke-dasharray="1 3" stroke-width="3"/><circle r="29" fill="url(#tcStick)"/></g>';
    else shape='<path transform="rotate('+[0,180,-90,90][i-12]+')" d="M-15 -14Q-15 -19 -10 -19H10Q15 -19 15 -14V10L0 24 -15 10Z" fill="url(#tcButton)" stroke="#162033" stroke-width="3"/><path transform="rotate('+[0,180,-90,90][i-12]+')" d="M-6 -2L0 -9 6 -2Z" fill="#c9d4e4"/>';
    return '<g data-button="'+i+'" transform="translate('+x+' '+y+')">'+shape+'<circle class="pad-halo" r="'+(i===10||i===11?42:i<4?20:14)+'"/></g>';
  }).join('');
  const paths=positions.map((key,i)=>{
    const [x,y]=pt[key],sign=i<8?-1:1,y1=42+(i%8)*52;
    const start=550+sign*320,elbow=550+sign*(277-Math.abs(i%8-3)*9);
    const tx=x+sign*(key<4?19:key<8?32:key<10?8:key<12?33:12);
    return '<g data-wire="'+key+'"><path d="M'+start+' '+y1+' H'+elbow+' L'+(tx+sign*15)+' '+y+' H'+tx+'"/><circle cx="'+tx+'" cy="'+y+'" r="3.5"/></g>';
  }).join('');
  const shell=ps?'M409 93 Q370 88 351 119 C322 156 290 302 295 367 Q300 421 338 411 C368 397 381 344 424 307 Q445 289 471 296 H629 Q655 289 676 307 C719 344 732 397 762 411 Q800 421 805 367 C810 302 778 156 749 119 Q730 88 691 93Z':
    'M407 94 Q358 93 334 161 C301 252 281 380 316 405 C362 438 398 318 456 312 H644 C702 318 738 438 784 405 C819 380 799 252 766 161 Q742 93 693 94Z';
  return `<svg class="pad-vector" viewBox="0 0 1100 448" aria-hidden="true">
  <defs>
    <linearGradient id="tcPearl" x2=".22" y2="1"><stop stop-color="#fcfdff"/><stop offset=".54" stop-color="#c1cbd9"/><stop offset=".95" stop-color="#808ea6"/><stop offset="1" stop-color="#5b6573"/></linearGradient>
    <linearGradient id="tcButton" x2=".12" y2="1"><stop stop-color="#48556c"/><stop offset=".37" stop-color="#273348"/><stop offset="1" stop-color="#0a101b"/></linearGradient>
    <radialGradient id="tcStick"><stop stop-color="#101928"/><stop offset=".8" stop-color="#253040"/><stop offset="1" stop-color="#31394b"/></radialGradient>
    <pattern id="tcTexture" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".8" fill="#0e1a2b" opacity=".21"/></pattern>
  </defs>
  <path fill="#152139" d="M364 121L379 49H446L460 125H640L654 49H721L736 121Z"/>
  <path d="${shell}" fill="url(#tcPearl)" stroke="#e2eaff" stroke-width="2"/>
  <path d="${shell}" fill="url(#tcTexture)"/>
  ${ps?`<path d="M478 96H622L651 118L638 193C636 222 678 239 678 268L708 348Q664 310 635 317H465Q436 310 392 348L422 268C422 239 464 222 462 193L449 118Z" fill="#111a2b"/>
    <path d="M480 116Q479 102 494 102H606Q621 102 620 116L611 187Q610 195 603 195H497Q490 195 489 187Z" fill="url(#tcPearl)" stroke="#488bff" stroke-width="5"/>
    <path d="M528 211H572M534 219H566" stroke="#73839d" stroke-width="4" stroke-dasharray="2 5"/>
    <rect x="532" y="283" width="36" height="6" rx="3" fill="#67cfff"/>`:'<circle cx="550" cy="126" r="24" fill="#222f46"/>'}
  <g transform="translate(550 ${ps?251:126}) rotate(-6)"><rect x="-13" y="-13" width="12" height="12" rx="3" fill="#ffd067"/><rect x="1" y="-13" width="12" height="12" rx="3" fill="#ab8aeb"/><rect x="-13" y="1" width="12" height="12" rx="3" fill="#81ceb5"/><rect x="1" y="1" width="12" height="12" rx="3" fill="#f89b7c"/></g>
  ${touches}<g class="pad-wires">${paths}</g></svg>`;
}

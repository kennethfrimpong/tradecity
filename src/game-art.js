// Original spot illustrations. No external requests or additional WebGL contexts.
const ball=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/><path d="M${x-r*.62} ${y-r*.14}q${r*.11} ${-r*.4} ${r*.52} ${-r*.5}" stroke="#fff" opacity=".65" fill="none"/>`;
const pins='<path d="M-5 0Q-13-9-6-22Q-2-28-5-38C-9-53 9-53 5-38Q2-28 6-22Q13-9 5 0Z" fill="#fff"/><path d="M-4-30h8" stroke="#fb405d" stroke-width="5"/>';
const pin=(x,y,a)=>`<g transform="translate(${x} ${y}) rotate(${a})">${pins}</g>`;
const tile=(x,y,a)=>`<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-14" y="-28" width="28" height="56" rx="5" fill="#fff9e3"/><path d="M-12 0h24"/><g stroke-width="5"><path d="M-6-20h0M6-8h0M-6 8h0M6 19h0M-6 19h0M6 8h0"/></g></g>`;
const arrows='<path d="m47 41 37-28m-11 8 1-9 13-7-2 8 9 1-14 9z" fill="#ffcc44"/>';
const checker='<path fill="#161234" stroke="#fff" d="M8 8h13v13H8zm26 0h13v13H34zM21 21h13v13H21zM8 34h13v13H8zm26 0h13v13H34z" stroke-width="1"/>';
const flag='<path d="M18 64V7l39 8-39 14" fill="#ff4266"/>';
const soccer=`${ball(51,39,29,'#fff')}<path d="m42 30 14-4 8 12-11 11-13-6zm0 0-8-12m22 8 4-13m4 25 15-1M53 49l3 16M40 43l-13 6" fill="#231c50"/>`;
const golf=flag+ball(60,46,23,'#fff')+'<path stroke="#a095d9" d="M72 40h1m-6 9h1m-11 9h1m12-1h1m-9-18h1m-8 10h1"/>';
const art={
  golf,'mini-golf':golf,
  kart:`<g transform="rotate(14 29 29)"><rect x="8" y="8" width="39" height="39" fill="#fff"/>${checker}<path d="M8 7v60"/></g>`+ball(64,46,23,'#26213d')+ball(64,46,12,'#bba9fc')+ball(64,46,5,'#ffce43'),
  bowling:pin(63,60,27)+pin(49,55,4)+pin(76,68,58)+ball(34,47,23,'#8177ff')+'<path d="M29 39h0m11-3h0m-3 10h0" stroke-width="6"/>',
  dominoes:tile(35,40,-20)+tile(65,40,15),
  dame:`<g transform="rotate(-10 40 40)"><rect x="8" y="8" width="52" height="52" fill="#fff"/>${checker}<path fill="#161234" d="M47 21h13v13H47zM21 47h13v13H21zM47 47h13v13H47z"/></g>`+ball(69,50,19,'#ff5368')+'<circle cx="69" cy="50" r="12" fill="none" stroke="#ffbc74"/>',
  dots:'<path d="M17 12h54v54H17Z" fill="#ffe150"/><path d="M44 12v54m-27-27h54" stroke="#ff3379"/><path d="M17 12h0m27 0h0m27 0h0M17 39h0m27 0h0m27 0h0M17 66h0m27 0h0m27 0h0" stroke-width="9"/>',
  'eight-ball':ball(70,27,18,'#ffcf38')+ball(39,45,28,'#28243f')+ball(43,39,16,'#fff')+'<g fill="none" stroke-width="4"><circle cx="43" cy="34" r="4"/><circle cx="43" cy="44" r="5"/></g>',
  pilolo:'<path d="m20 54 35-44 8 6-35 45z" fill="#6affda"/><path d="m36 62 40-36 6 7-39 37z" fill="#ffce40"/><path d="M20 23h15m-8-8v15m36 29h17m-8-8v17" stroke="#fff"/>',
  maze:'<path d="M79 66H14V12h65v35H33V29h29m-11 0v18m12 0v19" fill="none" stroke="#78ffe2" stroke-width="8"/>'+ball(77,64,8,'#ffcb45'),
  seek:'<path d="M10 22Q10 69 45 44ZM90 22Q90 69 55 44Z" fill="#ffb240"/><path d="m27 34 2 12m44-12-2 12" stroke-width="6"/>',
  hoops:ball(50,40,31,'#ff8b38')+'<g fill="none"><path d="M19 40h62M50 9v62M27 20q26 20 0 40m46-40q-26 20 0 40"/></g>',
  football:soccer,
  tennis:'<g transform="rotate(35 40 35)"><rect x="34" y="36" width="13" height="40" rx="3" fill="#ffca4d"/><rect x="17" y="5" width="46" height="48" rx="18" fill="#ff4666"/></g>'+ball(77,51,12,'#fff'),
  hockey:'<path d="M10 25v15a21 11 0 0 0 42 0V25" fill="#b5a5ff"/><ellipse cx="31" cy="25" rx="21" ry="11" fill="#262142"/><ellipse cx="65" cy="57" rx="27" ry="13" fill="#fa476e"/><path d="M54 54V36a11 9 0 0 1 22 0v18q-11 7-22 0Z" fill="#ff7070"/>',
  beat:ball(28,60,12,'#ffcb3a')+ball(70,46,12,'#ffcb3a')+'<path d="M40 60V19L82 7v39M40 31l40-12" stroke="#ffca3e" stroke-width="7"/>',
  boat:'<path d="M8 37h37l40-12-20 30H21Z" fill="#ff585e"/><path d="m25 37 7-18h17l14 13-18 5Z" fill="#e4f5ff"/><path d="M8 59q9 10 18 0t18 0 18 0 18 0" stroke="#46dbff" stroke-width="7" fill="none"/>',
  archery:ball(42,41,31,'#fff')+ball(42,41,23,'#3ecce1')+ball(42,41,15,'#ff5567')+ball(42,41,7,'#ffd449')+arrows,
  darts:ball(42,41,31,'#252342')+ball(42,41,24,'#61ddb8')+ball(42,41,18,'#fff')+ball(42,41,9,'#ff4f60')+arrows
};
export function gameArt(game){
  const picture=document.createElementNS('http://www.w3.org/2000/svg','svg');
  picture.setAttribute('viewBox','0 0 100 80');
  picture.setAttribute('aria-hidden','true');
  picture.setAttribute('class','event-art');
  picture.innerHTML=`<path d="m2 52 16-17L9 9l35 10L66 1l2 22 31-6-17 29 14 20-34-5-21 18-9-17-29 9Z" fill="${game==='seek'?'#782131':'#ff4085'}"/><g stroke="#161230" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">${art[game]??flag}</g>`;
  return picture;
}

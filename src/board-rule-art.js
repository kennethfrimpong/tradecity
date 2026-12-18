// Miniatures use the same dark keyline and warm highlights as the physical counters.
// Only this fixed palette and geometry go into SVG markup, never user preset names.
const ink='#1a1534',cream='#fffbdf',red='#fc4657',gold='#ffca36',mint='#42d7a2',sky='#60b7ff',purple='#af91ff';
const path=(d,c=cream)=>'<path d="'+d+'" fill="'+c+'"/>';
const line=d=>path(d,'none');
const dot=(x,y,r,c=ink)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="none" fill="'+c+'"/>';
const rect=(x,y,w,h,c,r=3)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>';
const at=(x,y,k,art,angle=0)=>'<g transform="translate('+x+' '+y+') scale('+k+') rotate('+angle+')" stroke-width="'+2.4/k+'">'+art+'</g>';
const die=(x,y,k,n,c,a)=>at(x,y,k,rect(-13,-10,26,26,ink,5)+rect(-13,-13,26,26,c,5)+
  [[-6,-6],[6,6],...n===3?[[0,0]]:[[6,-6],[-6,6]],...n===6?[[6,0],[-6,0]]:[]].map(([u,v])=>dot(u,v,2.5)).join(''),a);
const counter=(x,y,c,k=1)=>at(x,y,k,'<ellipse cy="3" rx="11" ry="7" fill="'+c+'"/><ellipse rx="11" ry="7" fill="'+c+'"/>'+dot(0,0,3.2,cream));
const arrow=path('M3 8h15V3l10 9-10 9v-5H3Z',mint);
const pawn=path('M-6 0Q0-3-4-8C-12-15 1-24 6-15Q9-10 4-7Q2-4 7 0Z',cream)+rect(-9,0,18,5,gold);
const star=path('M20 3 25 13 37 15 28 23 30 35 20 29 10 35 12 23 3 15 15 13Z',gold);
const seed=(x,y,c)=>at(x,y,1,path('M-6 1Q-5-7 3-5Q10-2 3 5Q-5 8-6 1Z',c)+dot(-1,-2,1.4,cream));
const pips=(x,y)=>dot(x,y,2.1)+dot(x+6,y+6,2.1);
const art={
 race:rect(8,3,24,5,gold)+rect(8,32,24,5,gold)+path('M11 8h18q0 8-7 12 7 4 7 12H11q0-8 7-12-7-4-7-12Z',cream)+path('M15 13h10l-5 5Zm-1 17 6-6 6 6Z',red),
 die:die(20,19,1,3,cream,-12),
 pair:die(26,13,.75,4,red,10)+die(13,24,.76,3,cream,-9),
 six:die(16,21,.9,6,gold,-7)+path('M29 4v6h-6v6h6v6h6v-6h4v-6h-4V4Z',mint),
 double:die(13,15,.78,6,gold,-12)+die(26,24,.79,6,gold,8),
 limit:die(13,15,.69,6,cream,-10)+die(26,14,.69,6,cream,8)+die(18,25,.7,6,cream,0)+path('M27 18l4 4 4-4 4 4-4 4 4 4-4 4-4-4-4 4-4-4 4-4-4-4Z',red),
 side:counter(11,28,sky,.78)+counter(30,28,red,.77)+path('M6 18V5h16V1l13 8-13 9v-4h-8v4Z',gold),
 back:counter(27,28,red,.85)+path('M16 3 2 14l14 11v-7h6q9 0 11 6 6-15-11-15h-6Z',sky),
 stars:path('M20 2 36 8v10q0 13-16 20Q4 31 4 18V8Z',mint)+at(7,6,.65,star),
 bank:path('M2 17 19 3l16 14h-4v18H8V17Z',gold)+rect(15,20,9,15,cream,1)+counter(29,27,red,.8),
 wall:counter(14,27,purple)+counter(14,20,purple)+counter(14,13,purple)+rect(28,5,7,30,red),
 target:rect(5,4,30,31,mint,5)+path('M5 14h10V4h10v10h10v10H25v11H15V24H5Z',cream)+counter(20,18,red,.7),
 timer:rect(15,2,10,6,gold)+line('M30 10l4-4')+'<circle cx="20" cy="22" r="15" fill="'+sky+'"/>'+path('M20 22V11q8 0 10 7Z',cream)+dot(20,22,2.7),
 mate:path('M16 4h7v4h5v6h-5v5h-7v-5h-5V8h5Z',gold)+path('M6 17q1-7 14 1 11-8 14-1l-5 13H11Z',cream)+rect(9,30,22,6,red),
 castle:path('M4 6h7v6h5V6h7v6h5V6h7v12l-6 5v10H10V23l-6-5Z',purple)+rect(6,30,28,6,cream)+line('M11 22h17'),
 passant:at(11,31,.81,pawn)+at(29,25,.82,pawn.replace(cream,red))+at(-2,11,.83,arrow,-25),
 pawn:at(15,29,1.06,pawn)+path('M30 3 21 16h6v11h6V16h6Z',gold),
 diagonal:counter(13,28,red,.94)+at(2,20,1.05,arrow,-42),
 chain:counter(11,27,sky,.74)+counter(29,27,sky,.74)+path('M3 19q6-24 16-8 9-13 14 0l4-2-2 11-11-3 4-3q-3-7-9 5-8-16-10 0Z',gold),
 crown:path('M4 9 13 17 20 4l7 13 9-8-5 20H9Z',gold)+rect(8,28,24,7,red)+dot(20,21,3,cream),
 seed:path('M3 20q18-10 34 0-3 26-34 0Z','#e8924b')+line('M4 21q16 8 32 0')+seed(12,17,cream)+seed(28,17,gold)+seed(20,8,mint),
 feed:seed(12,10,gold)+seed(26,11,cream)+at(5,16,1,arrow),
 harvest:path('M3 21h34q-2 16-17 16T3 21Z',mint)+seed(12,19,gold)+seed(28,19,gold)+seed(20,9,gold),
 domino:rect(2,12,17,19,cream)+rect(20,12,17,19,gold)+pips(7,18)+pips(25,18),
 square:rect(7,7,26,26,sky)+[7,33].map(x=>[7,33].map(y=>dot(x,y,4)).join('')).join('')+path('M12 21l4-4 4 4 7-9 4 4-11 13Z',cream)
};
export const ruleArt=Object.fromEntries(Object.entries(art).map(([key,drawing])=>[key,
  '<svg viewBox="0 0 40 40" stroke="'+ink+'" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+drawing+'</svg>']));

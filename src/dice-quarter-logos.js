const square=(content,transform='')=>`<g transform="${transform}">${content}</g>`;
const dollar=(ink)=>`<path d="M26 15h-9a4 4 0 0 0 0 8h4a4 4 0 0 1 0 8h-9m7-21v26" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`;
const pips=(ink)=>`<g fill="${ink}"><circle cx="11" cy="12" r="3"/><circle cx="21" cy="22" r="3"/><circle cx="31" cy="32" r="3"/></g>`;
const skyline=(ink)=>`<path fill="${ink}" d="M6 34V19h8v15zm11 0V9h9v25zm12 0V15h8v19zM4 37h35v2H4z"/>`;
const gamepad=(ink,bg)=>`<path d="M14 14h14c5 0 8 4 10 10l1 5c1 6-5 9-8 5l-4-5H15l-5 5c-4 4-9 1-8-5l1-5c1-7 6-10 11-10z" fill="${ink}"/>
  <path d="M12 19v9m-4-5h8m13-2h.1m5 5h.1" fill="none" stroke="${bg}" stroke-width="2.6" stroke-linecap="round"/>`;
const letter=(ink)=>`<path fill="${ink}" d="M7 8h29v8H25v20h-8V16H7z"/>`;
const awning=(ink,bg)=>`<path fill="${ink}" d="M7 17h29v18H7zM11 9h21l7 11H4z"/><path fill="${bg}" d="M12 24h8v7h-8zm12 0h7v11h-7zM14 9h3l-2 10h-4zm9 0h3l2 10h-5z"/>`;
const board=(ink)=>`<path fill="none" stroke="${ink}" stroke-width="2.4" d="M9 9h24v24H9zm8 0v24m8-24v24M9 17h24M9 25h24"/><path fill="${ink}" d="M10 10h6v6h-6zm8 8h6v6h-6zm8 8h6v6h-6z"/>`;
const cube=(top,left,right,{over,west,east})=>`
  <path fill="${top}" d="M48 6l38 21-38 21L10 27z"/>
  <path fill="${left}" d="M10 27l38 21v42L10 69z"/>
  <path fill="${right}" d="M48 48l38-21v42L48 90z"/>
  ${square(over,'matrix(.905 .5 -.905 .5 48 6)')}
  ${square(west,'matrix(.905 .5 0 1 10 27)')}
  ${square(east,'matrix(.905 -.5 0 1 48 48)')}`;

export const diceQuarterLogos=[
  {id:'quarter-exchange',label:'Quarter Exchange',paper:'#211f42',text:'#eee9ff',word:'spaced',mark:
    cube('#c4b0ff','#987ee7','#624ca9',{over:dollar('#332453'),west:skyline('#21183c'),east:gamepad('#fff2ce','#624ca9')})},
  {id:'t-quarter',label:'T Quarter',paper:'#131e27',text:'#e3efdf',word:'heavy',mark:
    cube('#cfe8ae','#86b79d','#426f68',{over:letter('#18362a'),west:awning('#18362a','#86b79d'),east:pips('#eaf4ca')})},
  {id:'city-roll',label:'City Roll',paper:'#28234a',text:'#f5e5ff',word:'spaced',mark:`
    <path fill="#c2afff" d="M48 10l35 19-35 19-35-19z"/>
    <path fill="#9378ec" d="M13 29l35 19v39L13 68z"/><path fill="#543baa" d="M48 48l35-19v39L48 87z"/>
    <path fill="#2d2050" d="m36 24 8-4 19 10-8 4-6-3-10 5-5-3 10-5z"/>
    <path fill="#2d2050" d="m21 51 7 4v10l-7-4zm10-2 9 5v18l-9-5z"/>
    <g fill="#eedbff"><circle cx="59" cy="54" r="3"/><circle cx="71" cy="53" r="3"/><circle cx="66" cy="65" r="3"/></g>`},
  {id:'merchant-tile',label:'Merchant Tile',paper:'#fbebcf',text:'#65342d',word:'editorial',mark:`
    <rect x="14" y="13" width="68" height="70" rx="14" fill="#bb5343"/>
    <path d="M21 55h54v22H21z" fill="#683b35"/>
    ${square(awning('#fff0c5','#bb5343'),'matrix(.86 0 0 .86 15 12)')}
    ${square(dollar('#ffe2a0'),'matrix(.66 0 0 .66 49 43)')}
    <path d="M28 61h17m-8 0v12" fill="none" stroke="#f6dfa9" stroke-width="5" stroke-linecap="square"/>`},
  {id:'block-t',label:'Block T',paper:'#ede8ff',text:'#352d56',word:'heavy',mark:`
    <path fill="#7860c5" d="M48 8 87 29 48 50 9 29z"/><path fill="#4c3a82" d="M48 50 87 29v39L48 89z"/>
    <path fill="#ad99ea" d="M9 29l39 21v39L9 68z"/>
    <path fill="#f5e8ff" d="M20 34l26 14v9l-9-5v27l-8-4V48l-9-5zm28 14 27-14v9l-18 10v28l-9 5z"/>
    <path fill="#332751" d="m38 27 10-5 10 5-10 6zm-13 6 7-4 8 4-8 4zm33 0 8-4 7 4-7 4z"/>`},
  {id:'trade-table',label:'Trade Table',paper:'#183441',text:'#ebf6ef',word:'tight',mark:
    cube('#c3e4de','#6db8b1','#247976',{over:board('#254c55'),west:letter('#173e45'),east:dollar('#fee4a6')})},
  {id:'arcade-block',label:'Arcade Block',paper:'#442043',text:'#ffe7ef',word:'spaced',mark:
    cube('#f8bdba','#e48695','#b65378',{over:gamepad('#582e57','#f8bdba'),west:skyline('#5f284c'),east:letter('#ffe5c9')})},
  {id:'corner-dice',label:'Corner Dice',paper:'#ede8db',text:'#263940',word:'heavy',mark:`
    <path fill="#253b44" d="M14 19h31v26H14zm37 0h31v26H51zM14 51h31v26H14zm37 0h31v26H51z"/>
    <path fill="#edb65e" d="M19 24h58v9H53v39H43V33H19z"/>
    <path fill="#ecf2db" d="M58 52h7v13h-7zm10-4h7v17h-7z"/>
    <g fill="#ecf2db"><circle cx="23" cy="53" r="3"/><circle cx="32" cy="61" r="3"/><circle cx="39" cy="69" r="3"/></g>`},
];

import {h} from './business/kit.js';
import {characterPortrait} from './character-portraits.js';
import {enamel,countries} from './board-rules-ui.js';
import {gameSponsor} from './game-advertising.js';
import cup from './assets/terrace-cup.svg';
import './ludo-report.css';

export function ludoReport({story,stats,standings,actions,offer,stamp,prompt,note,detail,castLooks}){
  const {rows,winner,seat,timed,margin,looks}=story.results;
  const mine=winner===seat,draw=winner===-1;
  const leader=stats[winner]?.[1];
  const title=draw?'Draw':mine?'You won!':leader+' won';
  const reason=draw?(timed?'Level on pieces and spaces.':'The match ended level.'):
    margin?margin+' ahead of '+(rows[1].seat===seat?'you':stats[rows[1].seat][1])+'.':
    rows[0].home===4?'All four pieces home.':detail===leader+' won the match.'?null:detail;
  const label=story.preset?.name??countries[story.region??'GH'];
  const custom=!!story.preset;
  const heading=h('header.ludo-head',
    h('div.ludo-event','Ludo',h('span'),timed?'Time up':'Final result'),
    h('h2',title),reason?h('p',reason):null,
    draw?null:h('img',{src:cup,alt:''}));
  const table=h('table.ludo-places',{'aria-label':'Final board'},
    h('thead',h('tr',h('th',{scope:'col'},'Player'),h('th',{scope:'col'},'Home'),timed?h('th',{scope:'col'},'Spaces'):null)),
    h('tbody',rows.map(({seat:i,home,spaces})=>{
      const name=stats[i][1];
      const portrait=characterPortrait(looks?.[i]??(i===seat?story.look:castLooks[name]));
      return h('tr',{dataset:{side:i,winner:i===winner,mine:i===seat}},
        h('th',{scope:'row'},h('div',
          h('span.ludo-face',{'aria-hidden':'true'},portrait?h('img',{src:portrait,alt:''}):name.slice(0,1)),
          h('span.ludo-name',{title:name},name))),
        h('td',home,h('small','/4')),timed?h('td',String(spaces)):null);
    })));
  return h('div.ludo-summary',heading,
    h('div.ludo-format',enamel(custom?'custom':story.region??'GH'),h('strong',label),custom?h('span','Unranked'):null),
    table,
    !custom?h('div.ludo-week',standings.map(([value,key])=>h('span',key,h('b',value)))):null,
    note?h('aside.match-result-note',h('strong',note.title),h('span',note.detail)):null,
    h('div.match-result-actions',actions),stamp,prompt,offer,gameSponsor('park-game-results'));
}

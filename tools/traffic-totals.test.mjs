import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roomAnalytics} from '../server/room-analytics.mjs';
import {trafficTotals} from '../src/business/traffic-totals.js';

test('worker counters are reported once across repeated samples, midnight and restarts',()=>{
  const live=roomAnalytics();
  const observe=(date,id,n)=>live.observe({ok:true,at:Date.parse(date),players:2,rooms:1},[[id,
    {roomStarts:1,countryJoins:{GH:n},entries:{GH:n},games:{'eight-ball-started':n,'eight-ball-finished':n-1}}]]);
  observe('2026-12-01',1,2);observe('2026-12-01',1,2);
  observe('2026-12-02',1,3);observe('2026-12-02',2,1);
  const [a,b]=live.history();
  assert.equal(a.entries.GH,2);
  assert.equal(b.entries.GH,2);
  assert.equal(b.games['eight-ball-started'],2);
  const data=trafficTotals([],live.history(),{from:'2026-12-01',to:'2026-12-02'});
  assert.deepEqual(data.games,[{game:'eight-ball',started:4,finished:2}]);
  assert.equal(data.entries,4);
  assert.equal(data.roomsOpened,2);
  assert.equal(data.rate,null);
});
test('country filters never manufacture users or count silence as an explicit decision',()=>{
  const day='2026-12-02',scope={from:day,to:day,selected:'GH',countries:['GH','NG']};
  const rows=[{day,country:'GH',requests:80,allowed:0,essential:0},{day,country:'--',requests:0,allowed:3,essential:1}];
  const room=[{date:day,entries:{GH:10,NG:1,US:4},countries:{GH:14,NG:2},peakPlayers:7,peakRooms:2}];
  const data=trafficTotals(rows,room,scope);
  assert.equal(data.rate,75);assert.equal(data.entries,10);assert.equal(data.joins,14);assert.equal(data.requests,80);
  assert.deepEqual(data.geo.map(row=>row.country),['GH','NG']);
  assert.equal(trafficTotals(rows,null,scope).joins,null);
  assert.equal(trafficTotals(rows,[{...room[0],entries:undefined}],scope).entries,null);
});

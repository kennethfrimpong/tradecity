import { api,busy, clear, clock, field, h, sheet, toast } from './kit.js';
import { rowLink, section, table } from './operations.js';
import './room-analytics.css';
import {customRoomPanel} from './studio-rooms.js';
import { formatRoomCode } from '../../server/room-names.mjs';

const regions = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
let sectionId='live';
const seats=(room,data)=>room.capacity??data.capacity;
const count = value => value?.toLocaleString('en-GB') ?? '—';
const actionLabel = { kick:'Kick', move:'Move', block:'Block account', unblock:'Unblock account' };
const showCode = room => formatRoomCode(room.code) || room.code;
const roomFetch = async (path, body) => {
  const response = await fetch(`/_ops/${path}`, { cache: 'no-store', signal: AbortSignal.timeout(body ? 11500 : 5000),
    ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || 'Room operations are unavailable. Open Studio again to reconnect.');
  return data;
};

const stat = (label, value) => h('div.ops-system-stat', h('small', label), h('strong', value));
const mb = value => value == null ? '—' : `${count(Math.round(value / 1_048_576))} MB`;

function trafficPanel(data) {
  const span=h('select',{'aria-label':'Traffic period'},[7,30,90].map(days=>h('option',{value:days},days+' days')));
  const content=h('div.ops-room-history');
  function render() {
    const days=(data.traffic??[]).slice(-Number(span.value));
    const totals=new Map(), live=new Map();
    for(const day of days)for(const [country,joins] of Object.entries(day.countries)){
      totals.set(country,(totals.get(country)??0)+joins);
    }
    for(const room of data.roomList)for(const player of room.players){
      const country=player.country??'ZZ';
      if(!live.has(country))live.set(country,{players:0,latencies:[]});
      const row=live.get(country);
      row.players++;
      if(Number.isFinite(player.rttMs))row.latencies.push(player.rttMs);
    }
    const countries=[...new Set([...totals.keys(),...live.keys()])].sort((a,b)=>(totals.get(b)??0)-(totals.get(a)??0));
    const top=Math.max(1,...days.map(day=>Math.max(day.peakPlayers,day.peakRooms)));
    const total=(key)=>days.reduce((value,day)=>value+day[key],0);
    const charts=days.length?h('div.ops-traffic-chart',{'role':'img','aria-label':'Daily peak players and rooms'},days.map(day=>
      h('div.ops-traffic-day',{title:`${day.date} · ${day.peakPlayers} players · ${day.peakRooms} rooms`},
        h('i',{style:`--height:${day.peakPlayers/top*100}%`}),
        h('i',{style:`--height:${day.peakRooms/top*100}%`})))):
      h('p.muted','Traffic history starts when the room server begins collecting it.');
    const samples=days.map(day=>[day.date,count(day.peakPlayers),count(day.peakRooms),count(day.roomsOpened),count(day.joins)]);
    clear(content,h('div.ops-system-grid',stat('Players online',count(data.players)),stat('Rooms open',count(data.rooms)),
      stat('Room openings',count(total('roomsOpened'))),stat('Player connections',count(total('joins')))),
    charts,days.length?h('div.ops-traffic-legend',h('span','Peak players'),h('span','Peak rooms'),h('small',days[0].date+' to '+days.at(-1).date)):null,
    days.length?h('details',h('summary','View daily totals'),
      table('Daily room activity',['UTC day','Peak players','Peak rooms','Opened','Connections'],samples.reverse(),'No activity recorded.')):null,
    h('h3','Player countries'),
    table('Player countries',['Country','Connections','Online now','Average current ping'],countries.map(country=>{
      const row=live.get(country), pings=row?.latencies??[];
      const ping=pings.length?Math.round(pings.reduce((a,b)=>a+b,0)/pings.length)+' ms':'—';
      return [country==='ZZ'?'Unknown':(regions.of(country)??country),count(totals.get(country)??0),count(row?.players??0),ping];
    }),'Country data will appear as players connect.'),
    h('small.muted','Connections include returning players. Ping is measured from the current room server.'));
  }
  span.addEventListener('change',render);
  render();
  return section('Player traffic',span,content);
}

function capacityPanel(data) {
  const automatic = data.autoCapacity ?? data.capacity;
  const open = data.automaticOpenSeats ?? data.openSeats;
  const target = h('input', { type: 'number', min: 0, max: 100000, value: Math.max(data.projectedPeak ?? 0, data.observedPeak + data.capacity) });
  const output = h('output', { 'aria-live': 'polite' });
  function estimate() {
    if(data.admission && target.valueAsNumber>data.admission.limit){
      output.textContent=count(target.valueAsNumber-data.admission.limit)+' over the node limit. Add server capacity before opening more rooms.';
      return;
    }
    const additional = Math.ceil(Math.max(0, target.valueAsNumber - data.players - open) / automatic);
    output.textContent = Number.isFinite(additional) ? `${count(additional)} additional ${additional === 1 ? 'room' : 'rooms'}` : 'Enter a player count';
  }
  target.addEventListener('input', estimate);
  estimate();
  return section('Room capacity', null,
    h('div.ops-system-grid', stat('Seats per room', count(data.capacity)), stat('Automatic seats per room', count(automatic)), stat('Open automatic seats', count(open)), stat('Observed peak players', count(data.observedPeak))),
    data.admission&&h('div.ops-system-grid',
      stat('Node limit',count(data.admission.limit)),stat('Waiting',count(data.admission.waiting)),
      stat('Unclaimed passes',count(data.admission.held)),stat('Refused since restart',count(data.admission.rejected))),
    h('div.ops-capacity', h('p.muted', `${count(data.samples)} one-minute samples collected since ${clock(data.since)}.`),
      h('p', data.projectedPeak === null ? 'A 30-minute estimate appears after 10 samples.' : `30-minute trend estimate: ${count(data.projectedPeak)} concurrent players.`),
      field('Target concurrent players', target), output,
      h('small.muted', 'Seat estimate based on open rooms and the current room size.')));
}

function hardwarePanel(data) {
  const { resources = {} } = data;
  const usedCores = resources.usedCores == null ? '—' : `${count(resources.usedCores)} / ${count(resources.limitCores ?? resources.availableCores)} cores`;
  const memory = resources.memoryBytes == null ? `${count(data.rssMb)} MB process RSS` : `${mb(resources.memoryBytes)} / ${mb(resources.memoryLimit)}`;
  return section('Room server resources', null, h('div.ops-system-grid', stat('CPU allocation in use', usedCores),
    stat('Memory used / limit', memory), stat('Latest peak worker lag', `${count(data.lagMs)} ms`),
    stat('Latest peak tick', `${count(data.tickMs)} ms`), stat('Workers reporting', count(data.workers)), stat('Rate-limit removals', count(data.dropped))));
}

function historyPanel(room) {
  return section('Room activity', room.closedAt ? h('small.muted', 'Closed ' + clock(room.closedAt)) : null,
    h('div.ops-system-grid', stat('Opened', clock(room.createdAt)), stat('Peak occupancy', count(room.peak)), stat('Connections', count(room.joins))),
    table('Recent occupancy changes', ['Time', 'Players online', 'Connections so far'],
      [...(room.activity ?? [])].reverse().map(point => [clock(point.at), count(point.players), count(point.joins)]),
      'Activity will appear as players connect.'));
}

async function openRoom(id, openedAt, refreshPage, defaultName = `Room ${id}`) {
  const body = h('div', h('p.muted', 'Loading room…'));
  const dialog = sheet(defaultName, body);
  async function render() {
    const data = await roomFetch('snapshot');
    if (!dialog.open) return;
    const matchesRoom = room => room.id === id && room.createdAt === openedAt;
    const room = data.roomList.find(matchesRoom);
    if (!room) {
      const past = data.roomHistory?.find(matchesRoom);
      clear(body, past ? historyPanel(past) : h('p.empty', 'This room closed after the last player left.'));
      return;
    }
    const candidates = data.roomList.filter(other => other.id !== id && other.players.length + (other.reserved ?? 0) < seats(other,data));
    const code = showCode(room);
    clear(body, h('div.ops-room-meta',
      h('div.ops-cell-stack', h('span', `${room.players.length} / ${seats(room,data)} players · Worker ${room.worker}`),
        code && h('span', 'Room code ', h('code', code), ' ', h('button.secondary', { type:'button',
          onclick: () => navigator.clipboard.writeText(code).then(() => toast('Room code copied.')).catch(() => toast('Select the code to copy it.', 'error')),
        }, 'Copy'))),
      h('button.secondary', { onclick: () => render().catch(error => toast(error.message, 'error')) }, 'Refresh roster')),
    table('Room players', ['Player', 'Country', 'Joined', 'Ping', 'Actions'], room.players.map(player => [
      h('div.ops-cell-stack', player.name ?? 'Connecting…', h('small.muted', [player.account ? 'Account' : 'Guest', player.away && 'Away'].filter(Boolean).join(' · '))), h('div.ops-cell-stack', (player.country && regions.of(player.country)) || 'Country unavailable',
        player.zone ? h('small.muted', player.zone) : null), clock(player.joinedAt), player.rttMs == null ? '—' : `${player.rttMs} ms`,
      h('div.ops-player-actions', h('button.secondary', { onclick: () => confirmAction('move', room, player, candidates, updated) }, 'Move'),
        h('button.danger', { onclick: () => confirmAction('kick', room, player, candidates, updated) }, 'Kick'),
        player.account && h('button.danger', { onclick: () => confirmAction('block', room, player, candidates, updated) }, 'Block account')),
    ]), 'No players are connected.'),
    room.blocked?.length ? section('Blocked accounts', null,
      table('Blocked accounts', ['Player', 'Blocked at', 'Action'], room.blocked.map(player => [
        player.name, clock(player.at), h('button.secondary', { onclick: () => confirmAction('unblock', room, player, candidates, updated) }, 'Unblock'),
      ]))) : null,
    historyPanel(room.history ?? room));
  }
  async function updated() { await render(); refreshPage(); }
  try { await render(); } catch (error) { if (dialog.open) clear(body, h('p.empty', error.message)); }
}

function confirmAction(action, room, player, candidates, update) {
  const name = player.name ?? 'connecting player';
  const move = action === 'move';
  const block = action === 'block';
  const unblock = action === 'unblock';
  const destination = move ? h('select', h('option', { value: 'new' }, 'New room on this worker'),
    candidates.map(other => h('option', { value: other.id }, `${other.name ?? other.id} · ${other.players.length} players`))) : null;
  const reason = h('textarea', { required: true, maxLength: 240, rows: 3 });
  const button = h(`button.${move || unblock ? 'primary' : 'danger'}`, { type: 'submit' }, move ? 'Move player' : actionLabel[action]);
  const dialog = sheet(actionLabel[action] + ' · ' + name, h('form.stack', { onsubmit: async event => {
    event.preventDefault();
    await busy(button, async () => {
      const result = await roomFetch('moderate', { action, room: room.id, player: player.id, reason: reason.value.trim(), destination: destination?.value });
      dialog.close();
      toast(move ? `${name} moved to ${result.room}.` : `${actionLabel[action]} completed for ${name}.`);
      await update();
    }).catch(() => {});
  } }, destination ? field('Destination', destination, 'Rooms with an open seat.') : h('p.muted', block
    ? 'This removes the signed-in account and blocks it until this room session closes or a moderator unblocks it.'
    : unblock ? 'This account can rejoin the room.' : 'This ends the current connection. The player can rejoin by reloading.'),
  field('Reason for the moderation log', reason), h('div.actions', button)));
}

function voicePanel(data, refresh) {
  if (!data.enabled) return section('Nearby voice', null, h('p.muted', 'Voice is disabled on the room server.'));
  const newReports = data.reports.filter(entry => !entry.decision).length;
  return section('Device-based voice reports', h('small.muted', `${newReports} open reports`),
    h('p.muted', 'Account reports and appeals are available in Voice safety.'),
    table('Device-based voice reports', ['Reported player', 'Reported by', 'Reason', 'Room', 'Received', 'Review'], data.reports.map(entry => [
      entry.name, entry.reporterName, entry.reason, entry.room, clock(entry.at),
      entry.decision ? (entry.decision === 'restrict' ? `Restricted until ${clock(entry.until)}` : 'Dismissed') :
        h('button.secondary', { onclick: () => reviewReport(entry, refresh) }, 'Review'),
    ]), 'No voice reports yet.'));
}

function reviewReport(entry, refresh) {
  const time = h('select', [5, 15, 60, 240, 1440].map(minutes => h('option', { value: minutes }, `${minutes} minutes`)));
  const restrict = h('button.danger', { type: 'submit' }, 'Restrict voice');
  const dismiss = h('button.secondary', { type: 'button', onclick: () => submit(dismiss, 'dismiss') }, 'Dismiss report');
  const dialog = sheet(`Review report about ${entry.name}`, h('form.stack', {
    onsubmit: event => { event.preventDefault(); submit(restrict, 'restrict'); },
  }, h('p', `${entry.reporterName} reported ${entry.reason.toLowerCase()} in room ${entry.room}.`),
  field('Temporary restriction', time), h('div.actions', dismiss, restrict)));
  function submit(button, decision) {
    return busy(button, async () => {
      await roomFetch('voice-review', { id: entry.id, decision, minutes: Number(time.value) });
      dialog.close();
      refresh();
    }).catch(() => {});
  }
}

export async function rooms(target) {
  const [data,voice,custom]=await Promise.all([
    roomFetch('snapshot').catch(()=>null),roomFetch('voice-reports').catch(()=>null),
    api('/admin/studio-rooms').catch(()=>null),
  ]);
  const refresh=()=>rooms(target).catch(error=>toast(error.message,'error'));
  const live=data?section('Active rooms',h('small.muted',`Updated ${clock(data.at)}`),
    table('Active rooms',['Room','Code','Occupancy','Opened','Worker'],data.roomList.map(room=>[
      h('div.ops-cell-stack',rowLink(room.name||room.id,()=>openRoom(room.id,room.createdAt,refresh,room.name)),
        h('small.muted',room.kind==='custom'?'Custom':room.kind==='clubhouse'?'Clubhouse':room.kind||room.theme?'Private':'Public')),
      showCode(room) ? h('code', showCode(room)) : '—',
      h('div.ops-room-load',h('span',`${room.players.length} / ${seats(room,data)}`),
        h('meter',{value:room.players.length,min:0,max:Math.max(room.players.length,seats(room,data)),'aria-label':'Occupied seats'}),
        room.reserved?h('small.muted',room.reserved+' reserved'):null),
      clock(room.createdAt),room.worker,
    ]),'No rooms are active right now.')):
    section('Active rooms',null,h('p.empty','The room server is unavailable. Refresh to try again.'));
  const sections=[
    ['live','Live rooms',h('div.ops-room-view',live,voice?.reports.length?voicePanel(voice,refresh):null)],
    ['custom','Custom rooms',customRoomPanel(custom,refresh)],
    ['traffic','Traffic',data?trafficPanel(data):h('p.empty','Traffic data is unavailable.')],
    ['history','Room history',data?section('Recently closed rooms',null,
      table('Closed rooms',['Room','Opened','Closed','Peak','Connections'],(data.roomHistory??[]).map(room=>[
        rowLink(room.name||room.id,()=>sheet(room.name||room.id,historyPanel(room))),clock(room.createdAt),clock(room.closedAt),count(room.peak),count(room.joins),
      ]),'Closed rooms will appear here as the server records them.')):h('p.empty','Room history is unavailable.')],
    ['server','Server & moderation',data?h('div.ops-room-view',
      h('div.ops-system-layout',capacityPanel(data),hardwarePanel(data)),
      section('Moderation history',null,table('Room moderation history',
        ['Action','Room','Destination','Operator','Reason','Outcome','Time'],data.actions.map(event=>[
          actionLabel[event.action]??event.action,event.room,event.destination??'—',`Account #${event.operator}`,
          event.reason,event.outcome,clock(event.at),
        ]),'No room moderation actions yet.'))):h('p.empty','Server details are unavailable.')],
  ];
  const current=sections.find(([key])=>key===sectionId);
  clear(target,h('div.ops-room-view',
    data?h('div.ops-room-summary',stat('Players online',count(data.players)),stat('Rooms open',count(data.rooms)),
      stat('Public seats available',count(data.automaticOpenSeats??data.openSeats)),stat('Server',data.region==='global'||!data.region?'Global':data.region)):null,
    h('nav.ops-room-tabs',{'aria-label':'Rooms views'},sections.map(([key,name])=>
      h('button.secondary',{type:'button','aria-pressed':key===sectionId,onclick:event=>{
        if(key===sectionId)return;
        sectionId=key;
        for(const child of event.currentTarget.parentElement.children)child.setAttribute('aria-pressed',String(child===event.currentTarget));
        outlet.replaceChildren(sections.find(([id])=>id===key)[2]);
      }},name))),
    h('div.ops-room-outlet',current[2])));
  const outlet=target.querySelector('.ops-room-outlet');
}

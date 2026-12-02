import { busy, clear, clock, field, h, sheet, toast } from './kit.js';
import { rowLink, section, table } from './operations.js';

const regions = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
const count = value => value?.toLocaleString('en-GB') ?? '—';
const roomFetch = async (path, body) => {
  const response = await fetch(`/_ops/${path}`, { cache: 'no-store', signal: AbortSignal.timeout(body ? 11500 : 5000),
    ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || 'Room operations are unavailable. Open Studio again to reconnect.');
  return data;
};

const stat = (label, value) => h('div.ops-system-stat', h('small', label), h('strong', value));
const mb = value => value == null ? '—' : `${count(Math.round(value / 1_048_576))} MB`;

function capacityPanel(data) {
  const automatic = data.autoCapacity ?? data.capacity;
  const open = data.automaticOpenSeats ?? data.openSeats;
  const target = h('input', { type: 'number', min: 0, max: 100000, value: Math.max(data.projectedPeak ?? 0, data.observedPeak + data.capacity) });
  const output = h('output', { 'aria-live': 'polite' });
  function estimate() {
    const additional = Math.ceil(Math.max(0, target.valueAsNumber - data.players - open) / automatic);
    output.textContent = Number.isFinite(additional) ? `${count(additional)} additional ${additional === 1 ? 'room' : 'rooms'}` : 'Enter a player count';
  }
  target.addEventListener('input', estimate);
  estimate();
  return section('Room capacity', null,
    h('div.ops-system-grid', stat('Seats per room', count(data.capacity)), stat('Automatic seats per room', count(automatic)), stat('Open automatic seats', count(open)), stat('Observed peak players', count(data.observedPeak))),
    h('div.ops-capacity', h('p.muted', `${count(data.samples)} one-minute samples collected since ${clock(data.since)}.`),
      h('p', data.projectedPeak === null ? 'A 30-minute estimate appears after 10 samples.' : `30-minute trend estimate: ${count(data.projectedPeak)} concurrent players.`),
      field('Target concurrent players', target), output,
      h('small.muted', 'Seat estimate based on open rooms and the current room size.')));
}

function benchmarkPanel() {
  return section('Movement load test', h('small.muted', '1 Dec 2026 · onerun rehearsal'),
    h('div.ops-system-grid', stat('Simulated players', '480'), stat('Concurrent rooms', '20'), stat('95th percentile update interval', '107 ms'),
      stat('Peak process RSS', '310 MB'), stat('Failed connections', '0'), stat('Workers', '3')),
    h('div.ops-capacity', h('small.muted', 'Three 20-second stages at 120, 240 and 480 clients, with 3.5 CPU cores and 768 MB assigned. Voice and internet latency were outside this test.')));
}

function hardwarePanel(data) {
  const { resources = {} } = data;
  const usedCores = resources.usedCores == null ? '—' : `${count(resources.usedCores)} / ${count(resources.limitCores ?? resources.availableCores)} cores`;
  const memory = resources.memoryBytes == null ? `${count(data.rssMb)} MB process RSS` : `${mb(resources.memoryBytes)} / ${mb(resources.memoryLimit)}`;
  return section('Room server resources', null, h('div.ops-system-grid', stat('CPU allocation in use', usedCores),
    stat('Memory used / limit', memory), stat('Latest peak worker lag', `${count(data.lagMs)} ms`),
    stat('Latest peak tick', `${count(data.tickMs)} ms`), stat('Workers reporting', count(data.workers)), stat('Rate-limit removals', count(data.dropped))));
}

async function openRoom(id, refreshPage, defaultName = `Room ${id}`) {
  const body = h('div', h('p.muted', 'Loading room…'));
  const dialog = sheet(defaultName, body);
  async function render() {
    const data = await roomFetch('snapshot');
    if (!dialog.open) return;
    const room = data.roomList.find(room => room.id === id);
    if (!room) { clear(body, h('p.empty', 'This room closed after the last player left.')); return; }
    const candidates = data.roomList.filter(other => other.id !== id && other.players.length + (other.reserved ?? 0) < data.capacity);
    clear(body, h('div.ops-room-meta', h('span', `${room.players.length} / ${data.capacity} players · Worker ${room.worker}`),
      h('button.secondary', { onclick: () => render().catch(error => toast(error.message, 'error')) }, 'Refresh roster')),
    table('Room players', ['Player', 'Connection', 'Joined', 'Latency', 'Actions'], room.players.map(player => [
      h('div.ops-cell-stack', player.name ?? 'Connecting…', player.away ? h('small.muted','Away') : null), h('div.ops-cell-stack', (player.country && regions.of(player.country)) || 'Country unavailable',
        player.zone ? h('small.muted', `Device · ${player.zone}`) : null), clock(player.joinedAt), player.rttMs == null ? '—' : `${player.rttMs} ms`,
      h('div.ops-player-actions', h('button.secondary', { onclick: () => confirmAction('move', room, player, candidates, updated) }, 'Move'),
        h('button.danger', { onclick: () => confirmAction('kick', room, player, candidates, updated) }, 'Kick')),
    ]), 'No players are connected.'));
  }
  async function updated() { await render(); refreshPage(); }
  try { await render(); } catch (error) { if (dialog.open) clear(body, h('p.empty', error.message)); }
}

function confirmAction(action, room, player, candidates, update) {
  const name = player.name ?? 'connecting player';
  const move = action === 'move';
  const destination = move ? h('select', h('option', { value: 'new' }, 'New room on this worker'),
    candidates.map(other => h('option', { value: other.id }, `${other.id} · Worker ${other.worker} · ${other.players.length} players`))) : null;
  const reason = h('textarea', { required: true, maxLength: 240, rows: 3 });
  const button = h(`button.${move ? 'primary' : 'danger'}`, { type: 'submit' }, move ? 'Move player' : 'Remove from room');
  const dialog = sheet(move ? `Move ${name}` : `Kick ${name}`, h('form.stack', { onsubmit: async event => {
    event.preventDefault();
    await busy(button, async () => {
      const result = await roomFetch('moderate', { action, room: room.id, player: player.id, reason: reason.value.trim(), destination: destination?.value });
      dialog.close();
      toast(move ? `${name} moved to ${result.room}.` : `${name} was removed from ${room.id}.`);
      await update();
    }).catch(() => {});
  } }, destination ? field('Destination', destination, 'Rooms with an open seat.') : h('p.muted', 'This ends the current connection. The player can rejoin by reloading.'),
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
  const [data, voice] = await Promise.all([roomFetch('snapshot'), roomFetch('voice-reports').catch(() => null)]);
  const refresh = () => rooms(target).catch(error => toast(error.message, 'error'));
  clear(target, section('Active rooms', h('small.muted', `${count(data.players)} connected · ${clock(data.at)}`),
    table('Active rooms', ['Room', 'Occupied seats', 'Worker', 'Opened'], data.roomList.map(room => [
      rowLink((room.name || room.id) + (room.theme ? ' · Private' : ''), () => openRoom(room.id, refresh, room.name)), `${room.players.length} / ${data.capacity}`, room.worker, clock(room.createdAt),
    ]), 'No rooms are active. Rooms open when players connect.')),
  h('div.ops-system-layout', capacityPanel(data), hardwarePanel(data)),
  benchmarkPanel(),
  voice?.reports.length ? voicePanel(voice, refresh) : null,
  section('Room moderation history', null, table('Room moderation history', ['Action', 'Room', 'Destination', 'Operator', 'Reason', 'Outcome', 'Time'],
    data.actions.map(event => [event.action === 'kick' ? 'Kick' : 'Move', event.room, event.destination ?? '—', `Account #${event.operator}`,
      event.reason, event.outcome, clock(event.at)]), 'No room moderation actions yet.')));
}

import { huntVoicePair } from './hide-seek.mjs';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import { businessAt } from '../src/high-street.js';
import { floorNumber, floorShop, insideMall } from '../src/mall-layout.js';
import { exchangeShop, inExchange } from '../src/garden-layout.js';

const secret = process.env.ROOMS_VOICE_SECRET;
const turn = process.env.ROOMS_VOICE_TURN_URL;
const turnSecret = process.env.ROOMS_VOICE_TURN_SECRET;
export const voiceEnabled = secret?.length >= 32 && turnSecret?.length >= 32 && Boolean(turn);
const lifetime = 24 * 60 * 60 * 1000;
const reasons = new Set(['Harassment', 'Hate speech', 'Threats', 'Disruptive audio', 'Other']);
const mac = value => createHmac('sha256', secret).update(value).digest('base64url');
const uuid = value => typeof value === 'string' && /^[a-f0-9-]{36}$/.test(value);
function issue(kind, id, expires) {
  const body = `${kind}.${id}.${expires}`;
  return `${body}.${mac(body)}`;
}
function verify(token, kind) {
  if (typeof token !== 'string' || token.length > 130) return null;
  const [type, id, expires, signature, extra] = token.split('.');
  if (type !== kind || extra !== undefined || !uuid(id) || !/^\d{13}$/.test(expires) || Number(expires) <= Date.now()
    || !signature || signature.length !== 43) return null;
  const expected = Buffer.from(mac(`${type}.${id}.${expires}`));
  const provided = Buffer.from(signature);
  return provided.length === expected.length && timingSafeEqual(expected, provided) ? { id, expires: Number(expires) } : null;
}
function area([x, y, z]) {
  if (insideMall(x, z)) return `mall:${floorNumber(y)}:${floorShop(x, z, y)?.id ?? 'hall'}`;
  if (inExchange(x, z)) return exchangeShop(x, z)?.id ?? 'exchange';
  if (z < 2.51 && x > -5.14 && x < 5.61) return 'waakye';
  return businessAt(x, z)?.id ?? 'street';
}

export function voiceWorker(send, report, accountFor, allowsPublic = () => false) {
  const restricted = new Map();
  let accountRestrictions=new Map();
  let socialAccounts=new Set(), friendPairs=new Set(), blockPairs=new Set(), socialUntil=0;
  const pairKey=(a,b)=>`${Math.min(a,b)}:${Math.max(a,b)}`;
  const restrictedAccount=account=>(accountRestrictions.get(account)??0)>Date.now();
  const knows=(list,voice)=>list.has(voice.id) || (voice.legacyId && list.has(voice.legacyId));
  const blocked=(id,legacyId)=>Math.max(restricted.get(id)??0,restricted.get(legacyId)??0)>Date.now();
  const eligible=p=>p.voice?.expires>Date.now() && !blocked(p.voice.id,p.voice.legacyId) && !restrictedAccount(p.voice.account);
  const group=p=>p.terraceTable?.id??p.parkEvent?.table??p.watchingTable?.id??p.watchingTable?.table??p.chair?.table??null;
  const inReach = (a, b) => a && b && a !== b && eligible(a) && eligible(b) && a.voice.id !== b.voice.id && group(a)===group(b) && huntVoicePair(a,b) &&
    a.at && b.at && Math.abs(a.at[1] - b.at[1]) < 1.6 && Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) < 16 &&
    area(a.at) === area(b.at) && !knows(a.voice.blocks,b.voice) && !knows(b.voice.blocks,a.voice);
  const pair = (a,b) => {
    if (!inReach(a,b) || Date.now()>=socialUntil) return false;
    const first=Number(a.voice.account), second=Number(b.voice.account);
    if (!socialAccounts.has(first) || !socialAccounts.has(second) || first===second) return false;
    const key=pairKey(first,second);
    return !blockPairs.has(key) && (friendPairs.has(key) ||
      (allowsPublic() && !a.voice.friendsOnly && !b.voice.friendsOnly && a.voice.adult && b.voice.adult));
  };
  function refresh(room) {
    for (const p of room.players.values()) {
      if (!p.voice) continue;
      if (!eligible(p)) {
        send(p.socket, { t: 'voice-error', error: 'Your voice session ended or was restricted.' });
        p.voice = null;
        continue;
      }
      for (const [id, record] of p.voice.recent) if (Date.now() - record.at > 120_000) p.voice.recent.delete(id);
      const reachable = [...room.players.values()].filter(other => pair(p, other));
      const contacts = reachable.slice().sort((a,b) => a.id-b.id).map(other => [other.id, other.name, other.voice.id]);
      const key = JSON.stringify(contacts);
      if (key !== p.voice.roster) {
        p.voice.roster = key;
        send(p.socket, {t:'voice-people', people:contacts});
      }
      const nearby = reachable
        .sort((a, b) => Math.hypot(a.at[0] - p.at[0], a.at[2] - p.at[2]) - Math.hypot(b.at[0] - p.at[0], b.at[2] - p.at[2]))
        .slice(0, 6).sort((a, b) => a.id - b.id);
      for (const other of nearby) p.voice.recent.set(other.voice.id, { at: Date.now(), name: other.name, account:other.voice.account });
      const next = nearby.map(other => other.id);
      if (p.voice.peers.join() === next.join()) continue;
      p.voice.peers = next;
      send(p.socket, { t: 'voice-near', peers: nearby.map(other => [other.id, other.name, other.voice.id]) });
    }
  }
  function receive(p, m) {
    if (!voiceEnabled || !p.name) return;
    if (m.t === 'voice-join') {
      if (p.voice || !p.at) {
        if (!p.voice) send(p.socket, { t: 'voice-error', error: 'Wait until you are on the street and try again.' });
        return;
      }
      const existing = verify(m.pass, 'player');
      const identity=accountFor?.(m.identity);
      if(!identity || !/^\d+$/.test(identity.account) || !uuid(identity.id)){
        send(p.socket,{t:'voice-error',error:'Sign in to use nearby voice.'});
        return;
      }
      if(restrictedAccount(identity.account)){
        send(p.socket,{t:'voice-error',error:'Your voice access is restricted. Open Voice safety to appeal.'});
        return;
      }
      const id=identity.id, legacyId=existing?.id;
      if (blocked(id,legacyId)) {
        send(p.socket, { t: 'voice-error', error: 'A moderator has temporarily restricted this voice session.' }); return;
      }
      const expires = Math.min(Date.now() + 3600_000, identity.expires);
      p.voice = { id, legacyId, expires, account:identity.account, adult:identity.adult===true, friendsOnly: m.audience !== 'all', peers: [], blocks: new Set(Array.isArray(m.blocks) ? m.blocks.slice(0, 32).filter(uuid) : []),
        recent: new Map(), nextReport: 0 };
      const username = `${Math.floor(expires / 1000)}:${id}`;
      send(p.socket, { t: 'voice-ready', authenticated:true, adult:p.voice.adult,
        ice: { urls: [turn + '?transport=udp', turn + '?transport=tcp'], username,
          credential: createHmac('sha1', turnSecret).update(username).digest('base64') } });
      return;
    }
    if (m.t === 'voice-leave') { p.voice = null; return; }
    if (!eligible(p)) return;
    if (m.t === 'voice-audience' && ['friends', 'invite', 'all'].includes(m.audience)) {
      p.voice.friendsOnly = m.audience !== 'all';
      refresh(p.room);
    } else if (m.t === 'voice-block' && uuid(m.user) && p.voice.blocks.size < 32) {
      p.voice.blocks.add(m.user);
      refresh(p.room);
    } else if (m.t === 'voice-report' && reasons.has(m.reason)) {
      const prior = p.voice.recent.get(m.user);
      if (prior && Date.now() >= p.voice.nextReport) {
        p.voice.nextReport = Date.now() + 30_000;
        report(p,m.user,prior.name,m.reason,prior.account,typeof m.details==='string'?m.details.trim().slice(0,1200):'');
      } else send(p.socket, { t: 'voice-note', message: 'Reports are available for recent nearby players, once every 30 seconds.' });
    } else if (m.t === 'voice-signal' || m.t === 'voice-talk') {
      const other = p.room.players.get(m.to);
      if (!pair(p, other) || !p.voice.peers.includes(m.to) || !other.voice.peers.includes(p.id)) return;
      if (m.t === 'voice-talk' && typeof m.active === 'boolean') send(other.socket, { t: m.t, from: p.id, active: m.active });
      const signal = m.signal;
      if (m.t === 'voice-signal' && signal && uuid(signal.session) &&
        ((['offer', 'answer'].includes(signal.type) && typeof signal.sdp === 'string' && signal.sdp.length <= 7000) ||
        (signal.type === 'ice' && typeof signal.candidate === 'string' && signal.candidate.length <= 512 && (signal.sdpMid === null || signal.sdpMid === '0') && signal.sdpMLineIndex === 0))) {
        send(other.socket, { t: m.t, from: p.id, signal });
      }
    }
  }
  return { refresh,receive,restrict(id,until){restricted.set(id,until);},
    relationships(accounts,{ friends, blocks }) {
      socialAccounts=new Set(accounts);
      friendPairs=new Set(friends.map(([a,b])=>pairKey(a,b)));
      blockPairs=new Set(blocks.map(([a,b])=>pairKey(a,b)));
      socialUntil=Date.now()+10_000;
    },
    accountPolicy(rows){accountRestrictions=new Map(rows.map(row=>[row.account,Date.parse(row.until)]));} };
}

export function voiceOperator(path, notify) {
  if (!voiceEnabled) return null;
  const reports = new Map(), restricted = new Map();
  function apply(event) {
    if (event.type === 'report') reports.set(event.id, event);
    if (event.type === 'decision') {
      const report = reports.get(event.id);
      if (report) Object.assign(report, { decision: event.decision, operator: event.operator, until: event.until });
      if (event.until > Date.now() && report) {
        restricted.set(report.target, event.until);
        notify(report.target, event.until);
      }
    }
  }
  try {
    for (const line of readFileSync(path, 'utf8').trim().split('\n').filter(Boolean)) {
      try { apply(JSON.parse(line)); } catch { console.error('Invalid voice moderation log entry'); }
    }
  } catch (error) { if (error.code !== 'ENOENT') console.error('Could not read voice moderation log'); }
  function save(event) {
    appendFileSync(path, JSON.stringify(event) + '\n', { mode: 0o600 });
    apply(event);
  }
  return {
    restrictions: () => [...restricted].filter(([, until]) => until > Date.now()),
    invite() {
      const expires = Date.now() + lifetime;
      return { invite: issue('invite', randomUUID(), expires), expires };
    },
    list: () => [...reports.values()].slice(-60).reverse(),
    report(data) { save({ type: 'report', id: randomUUID(), ...data, at: new Date().toISOString() }); },
    decide({ id, decision, minutes }, operator) {
      const report = reports.get(id);
      if (!report || report.decision) return { error: 'This report has already been reviewed or expired.' };
      if (!['dismiss', 'restrict'].includes(decision) ||
        (decision === 'restrict' && (!Number.isInteger(minutes) || minutes < 5 || minutes > 1440))) return { error: 'Choose a restriction of 5 to 1,440 minutes.' };
      save({ type: 'decision', id, decision, operator, until: decision === 'restrict' ? Date.now() + minutes * 60000 : null, at: new Date().toISOString() });
      return { ok: true };
    },
  };
}

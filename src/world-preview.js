// Mock-ups only: three "world-first" home screens for TradeCity as one world with city districts.
// Nothing here is wired to the game; counts, names and votes are illustrative.
import './ui-system.css';
import './world-preview.css';
import './ui-theme.js';
import { tradeCityMark } from './tradecity-mark.js';
import { recordings } from './recorded-music.js';
import mallStreet from './assets/cities/home/arcade.webp';
import night from './assets/cities/home/night.webp';
import market from './assets/cities/home/market.webp';
import mazeShot from './assets/world-preview/maze.jpg';
import gamesShot from './assets/world-preview/games.jpg';
import lagos from './assets/cities/home/lagos.webp';
import london from './assets/cities/home/london.webp';
import landShape from './assets/cities/home/atlas-hud.webp';
import relief from './assets/cities/atlas-relief.jpg';
import { projectWorldPoint } from './world-map.js';
import voiceDemo from './assets/cities/home/nearby-voice-demo.mp4';

const portraits = import.meta.glob('./assets/cities/home/portraits/*.webp', { eager: true, query: '?url', import: 'default' });
const face = n => portraits[`./assets/cities/home/portraits/${n}.webp`];

const svg = body => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const icons = {
  voice: svg('<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  pool: svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>'),
  maze: svg('<path d="M4 4h16v16H4zM8 4v8h4M16 8v12M8 16h4"/>'),
  bike: svg('<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-8h5l3 8M10 8h-2M13 8l-3 8"/>'),
  paw: svg('<circle cx="7" cy="9" r="1.8"/><circle cx="12" cy="7" r="1.8"/><circle cx="17" cy="9" r="1.8"/><path d="M8 17c0-3 2-5 4-5s4 2 4 5c0 2-2 2-4 2s-4 0-4-2Z"/>'),
  bag: svg('<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
  play: svg('<path d="M8 5l11 7-11 7V5Z" fill="currentColor"/>'),
  pause: svg('<path d="M8 5v14M16 5v14"/>'),
  friends: svg('<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M15 14.5c3 0 6 2 6 5.5"/>'),
  globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>'),
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  vote: svg('<path d="M12 4l2.5 5 5.5.8-4 3.9.9 5.5L12 16.6 7.1 19.2l.9-5.5-4-3.9 5.5-.8L12 4Z"/>'),
};

const activities = [
  ['voice', 'Talk to anyone nearby', 'Walk up and say hi. Voice fades with distance.'],
  ['pool', 'Pool & board games', 'Pool, chess, Ludo, mancala, dominoes.'],
  ['maze', 'Hedge maze runs', 'Race the clock, solo or as a team.'],
  ['bike', 'Ride across town', 'Bicycles, motorbikes, trotro rides.'],
  ['paw', 'Play as a pet', 'A beagle, a cat, a squirrel. Walks like you.'],
  ['bag', 'Real shops, real food', 'Order from real Accra vendors.'],
];

const districts = [
  { id: 'accra', name: 'Accra', image: mallStreet, state: 'open', note: 'Open now', detail: 'Mango Junction Mall · Market Lane · Accra Park', count: 214 },
  { id: 'lagos', name: 'Lagos', image: lagos, state: 'next', note: 'Opening next', detail: '61% of votes', votes: 61 },
  { id: 'london', name: 'London', image: london, state: 'vote', note: 'Vote to open', detail: '27% of votes', votes: 27 },
];

// Illustrative arrivals for the "live" feel; real ones would come from the room server.
const arrivals = [
  ['Mia', 'Sydney', 3], ['Kofi', 'Kumasi', 7], ['Lucas', 'São Paulo', 1], ['Aisha', 'Lagos', 4],
  ['Jae', 'Seoul', 9], ['Tom', 'Manchester', 2], ['Priya', 'Toronto', 11], ['Yaw', 'Accra', 0],
];

// The atlas images share the game's Robinson projection (world-map.js), so places go on by
// longitude and latitude. The SVG overlay uses a 1000-wide box at the map's aspect.
const MAP_W = 1000, MAP_H = 1000 * 1826 / 3600;
const at = ([lon, lat]) => { const [x, y] = projectWorldPoint([lon, lat]); return [x * MAP_W, y * MAP_H]; };
const pct = ([lon, lat]) => { const [x, y] = projectWorldPoint([lon, lat]); return `--x:${(x * 100).toFixed(2)}%;--y:${(y * 100).toFixed(2)}%`; };
const accraAt = [-0.19, 5.6], lagosAt = [3.38, 6.52], londonAt = [-0.13, 51.5];
// Where the illustrative arrivals came from: Sydney, Seoul, São Paulo, Toronto, Manchester.
const origins = [[151.2, -33.87], [126.98, 37.57], [-46.63, -23.55], [-79.38, 43.65], [-2.24, 53.48]];
function graticule() {
  const line = points => 'M' + points.map(p => at(p).map(v => v.toFixed(1)).join(' ')).join('L');
  const paths = [];
  for (let lat = -60; lat <= 60; lat += 30) paths.push(line(Array.from({ length: 37 }, (_, i) => [-180 + i * 10, lat])));
  for (let lon = -180; lon <= 180; lon += 30) paths.push(line(Array.from({ length: 19 }, (_, i) => [lon, -90 + i * 10])));
  return paths;
}
const outline = () => 'M' + [...Array.from({ length: 19 }, (_, i) => [-180, -90 + i * 10]), ...Array.from({ length: 19 }, (_, i) => [180, 90 - i * 10])]
  .map(p => at(p).map(v => v.toFixed(1)).join(' ')).join('L') + 'Z';
function arc(from, to) {
  const [x1, y1] = at(from), [x2, y2] = at(to);
  const lift = Math.min(160, Math.hypot(x2 - x1, y2 - y1) * .35);
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${((x1 + x2) / 2).toFixed(1)} ${(Math.min(y1, y2) - lift).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}
function worldAtlas() {
  return `<figure class="wp-map" data-atlas="flat" aria-label="World map: players arriving in Accra from around the world">
        <svg class="wp-atlas-sea" viewBox="0 0 ${MAP_W} ${MAP_H.toFixed(1)}" aria-hidden="true"><path d="${outline()}"/>${graticule().map(d => `<path class="grid" d="${d}"/>`).join('')}</svg>
        <span class="wp-atlas-land" style="--land:url('${landShape}')"></span>
        <img class="wp-atlas-relief" src="${relief}" alt="">
        <svg class="wp-arcs" viewBox="0 0 ${MAP_W} ${MAP_H.toFixed(1)}" aria-hidden="true">
          ${origins.map((o, i) => `<path d="${arc(o, accraAt)}" style="--i:${i}"/>`).join('')}
          ${origins.map(o => { const [x, y] = at(o); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5"/>`; }).join('')}
        </svg>
        <span class="wp-pin is-open" style="${pct(accraAt)}"><b>Accra</b><small>214 inside</small></span>
        <span class="wp-pin is-next is-below" style="${pct(lagosAt)}"><b>Lagos</b><small>next</small></span>
        <span class="wp-pin is-vote" style="${pct(londonAt)}"><b>London</b><small>vote</small></span>
        <span class="wp-atlas-switch" role="group" aria-label="Map style (review only)"><button type="button" data-atlas-style="flat" aria-pressed="true">Flat</button><button type="button" data-atlas-style="relief" aria-pressed="false">Relief</button></span>
        FEEDSLOT
      </figure>`;
}

const brand =`<a class="wp-brand" href="#" aria-label="TradeCity home"><img class="wp-mark" src="${tradeCityMark}" width="28" height="28" alt="">TradeCity</a>`;
const people = (n = 5) => `<span class="wp-faces" aria-hidden="true">${[0, 7, 16, 4, 19, 11, 2].slice(0, n).map(i => `<img src="${face(i)}" alt="">`).join('')}</span>`;
const live = text => `<span class="wp-live"><span class="wp-dot"></span>${text}</span>`;
// Each lobby tile drops you straight at that spot in the world, using the game's own ?arrival= points.
const spawnAt = (arrival, voice = false) => `/?city=tradecity&enter=1&arrival=${arrival}${voice ? '&voice=1' : ''}`;
const tile = (kind, arrival, place, media, body, voice = false, bg = '') =>
  `<a class="wp-tile ${kind}" href="${spawnAt(arrival, voice)}"${bg ? ` style="--bg:url('${bg}')"` : ''}>${media}<div>${body}<span class="wp-spawn"><span>Spawn at </span>${place}${icons.arrow}</span></div></a>`;
const primary = (label, extra = '') => `<a class="wp-btn wp-btn-primary ${extra}" href="#">${label}${icons.arrow}</a>`;
const secondary = (label, icon = 'friends') => `<a class="wp-btn wp-btn-secondary" href="#">${icons[icon]}${label}</a>`;

function districtCards(compact = false) {
  return `<div class="wp-districts${compact ? ' is-compact' : ''}" role="list" aria-label="Districts">${districts.map(d => `
    <article class="wp-district is-${d.state}" role="listitem">
      <img src="${d.image}" alt="">
      <div><strong>${d.name}</strong><span class="wp-district-note">${d.state === 'open' ? live(`${d.note} · ${d.count} inside`) : `${icons.vote}${d.note}`}</span>
      ${compact ? '' : `<small>${d.detail}</small>`}
      ${d.state === 'open' ? '' : `<span class="wp-meter" aria-label="${d.votes}% of votes"><i style="width:${d.votes}%"></i></span>`}</div>
    </article>`).join('')}</div>`;
}

const concepts = {
  street: {
    label: 'A · Walk in',
    note: 'Closest to today: the live street stays the hero, the copy changes from "where" to "what you do". Accra becomes a district card.',
    html: () => `
    <section class="wp-street" style="--bg:url('${night}')">
      <header class="wp-top">${brand}<nav>${secondary('Sign in', 'friends')}</nav></header>
      <div class="wp-hero">
        ${live('2,184 people playing · 38 countries')}
        <h1>Walk in.<br><span>Say hi.</span><br>Play anything.</h1>
        <p>A living city you share with people from everywhere. Talk to whoever's nearby, shoot pool, race the hedge maze, ride across town, or play as a beagle. Free, in your browser.</p>
        <div class="wp-actions">${primary('Play now').replace('href="#"', `href="${spawnAt('arcade')}"`)}${secondary('Join a friend')}</div>
        <ul class="wp-chips">${activities.slice(0, 5).map(([i, t]) => `<li>${icons[i]}${t}</li>`).join('')}</ul>
      </div>
      <aside class="wp-side"><h2>Districts</h2>${districtCards(true)}<p class="wp-fine">Real-shop orders deliver in Accra.</p></aside>
    </section>`,
  },
  world: {
    label: 'B · One world',
    note: 'Leads with the world and the people in it: a map of districts, arrivals from everywhere, and a vote for the next district.',
    html: () => `
    <section class="wp-world">
      <header class="wp-top">${brand}<nav>${secondary('Sign in', 'friends')}</nav></header>
      <div class="wp-world-head">
        ${live('2,184 people online now')}
        <h1>One city.<br><span>People from everywhere.</span></h1>
        <p>Hang out, talk, play games and explore one shared world, with districts inspired by real cities.</p>
        <div class="wp-actions">${primary('Drop in')}${secondary('Vote for the next district', 'vote')}</div>
      </div>
      ${worldAtlas().replace('FEEDSLOT', `<figcaption class="wp-feed"><h2>Just arrived</h2><ul>${arrivals.slice(0, 4).map(([n, c, m], i) => `
          <li><img src="${face([3, 12, 6, 1][i])}" alt=""><span><b>${n}</b> from ${c}</span><small>${m ? m + ' min' : 'now'}</small></li>`).join('')}</ul></figcaption>`)}
      <div class="wp-world-districts">${districtCards()}</div>
    </section>`,
  },
  lobby: {
    label: 'C · Game lobby',
    note: 'Feels like a game launcher: each tile spawns you right at that spot in the world (try them). Places come second.',
    html: () => `
    <section class="wp-lobby">
      <header class="wp-top">${brand}<nav>${live('2,184 online')}${secondary('Sign in', 'friends')}</nav></header>
      <div class="wp-lobby-head">
        <h1>Pick a spot.<br><span>Drop in.</span></h1>
        <div class="wp-actions">${primary('Play now').replace('href="#"', `href="${spawnAt('arcade')}"`)}${secondary('Join a friend')}</div>
      </div>
      <div class="wp-tiles">
        ${tile('is-wide', 'arcade', 'the Mall', `<video src="${voiceDemo}" autoplay muted loop playsinline></video>`, `<span class="wp-tag">${icons.voice}Nearby voice</span><h2>Talk to whoever's around</h2><p>${people(4)} 46 conversations right now</p>`, true)}
        ${tile('', 'accra-park', 'Maze gate', '', `<span class="wp-tag">${icons.maze}Hedge maze</span><h2>This week's best: 1:06</h2>`, false, mazeShot)}
        ${tile('', 'games-terrace', 'Games Terrace', '', `<span class="wp-tag">${icons.pool}Board games</span><h2>12 tables open</h2>`, false, gamesShot)}
        ${tile('', 'market', 'Market Lane', '', `<span class="wp-tag">${icons.bag}Market</span><h2>Haggle, shop, order real food</h2>`, false, market)}
        ${tile('is-pets', 'accra-park', 'Accra Park', '', `<span class="wp-tag">${icons.paw}Pets</span><h2>Play as a pet</h2><p>${[12, 14, 18, 19].map(i => `<img src="${face(i)}" alt="">`).join('')}</p>`, false, face(18))}
      </div>
      <footer class="wp-lobby-foot"><span>${icons.globe}Districts:</span>${districts.map(d => `<span class="is-${d.state}">${d.name} <small>${d.note}</small></span>`).join('')}</footer>
    </section>`,
  },
};

const music = [
  ['current', 'Today: Accralate', 'accralate', 'West African percussion (current Accra rotation)'],
  ['urban', 'Urban Theme', 'urban-theme', 'Bright, loopable city instrumental · 1:28'],
  ['groove', 'Groove Grove', 'groove-grove', 'Laid-back instrumental groove · 3:26'],
  ['chill', 'Chill Wave', 'chill-wave', 'Downtempo electronic · 4:00'],
  ['beach', 'Beach Bum', 'beach-bum', 'Sunny guitar groove · 0:52'],
  ['lobby', 'Lobby Time', 'lobby-time', 'Smooth lounge (today\'s London rotation) · 3:13'],
];

const root = document.querySelector('#world-preview');
let active = location.hash.slice(1) in concepts ? location.hash.slice(1) : 'street';
const audio = new Audio(); audio.loop = true; audio.volume = .5;
let playing = null;

function render() {
  root.innerHTML = `
    <div class="wp-review" role="region" aria-label="Review controls">
      <div class="wp-tabs" role="tablist">${Object.entries(concepts).map(([id, c]) => `<button type="button" role="tab" aria-selected="${id === active}" data-concept="${id}">${c.label}</button>`).join('')}</div>
      <p>${concepts[active].note}</p>
      <details class="wp-music"><summary>${icons.play}Home music</summary><ul>${music.map(([id, title, key, about]) => `
        <li><button type="button" data-track="${key}" aria-pressed="${playing === key}">${playing === key ? icons.pause : icons.play}<span><b>${title}</b><small>${about}</small></span></button></li>`).join('')}</ul></details>
      <button type="button" class="wp-theme" data-theme-cycle>Light / dark</button>
    </div>
    <main class="wp-stage" data-concept="${active}">${concepts[active].html()}</main>`;
  const details = root.querySelector('.wp-music');
  if (playing) details.open = true;
}

root.addEventListener('click', event => {
  const tab = event.target.closest('[data-concept]');
  if (tab) { active = tab.dataset.concept; history.replaceState(null, '', '#' + active); render(); return; }
  const track = event.target.closest('[data-track]');
  if (track) {
    const key = track.dataset.track;
    if (playing === key) { audio.pause(); playing = null; }
    else { audio.src = recordings[key]?.url; audio.currentTime = 0; audio.play().catch(() => {}); playing = key; }
    render(); return;
  }
  const style = event.target.closest('[data-atlas-style]');
  if (style) {
    const map = style.closest('.wp-map'); map.dataset.atlas = style.dataset.atlasStyle;
    map.querySelectorAll('[data-atlas-style]').forEach(b => b.setAttribute('aria-pressed', String(b === style)));
    return;
  }
  if (event.target.closest('a[href="#"]')) event.preventDefault();
});
window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id in concepts && id !== active) { active = id; render(); } });
render();

import './game-ui.css';
import './city-atlas.css';
import './theme.css';
import cityMark from './assets/brand/tradecity-city-blocks.png';
import { cities } from './cities.js';
import { createWorldMap } from './world-map.js';

const root = document.querySelector('#app');
const compass = '<div class="map-compass" aria-hidden="true"><b>N</b><i></i></div>';
let current = null;
let arrival = null;
let trigger = null;
let reveal = 0;

root.innerHTML = `<main class="city-atlas">
  <section class="world-map" aria-label="Interactive world map" aria-describedby="atlas-keys" tabindex="0">
    <canvas aria-hidden="true"></canvas>
    <div class="map-points"></div>
    ${compass}
    <div class="map-controls" aria-label="Map controls">
      <button type="button" aria-label="Zoom in" data-zoom-in>+</button>
      <button type="button" aria-label="Zoom out" data-zoom-out>−</button>
      <button type="button" aria-label="Fit world map" data-fit-world><i aria-hidden="true"></i></button>
    </div>
    <p hidden class="terrain-status" role="status"></p>
  </section>
  <header class="world-title">
    <h1 class="game-display"><img src="${cityMark}" alt=""> <span class="city-wordmark">Trade<span>City</span></span></h1>
    <span class="atlas-mode">World Atlas <i aria-hidden="true">·</i> tradecity.app</span>
    <p>Explore shops, market stalls and services on foot.</p>
  </header>
  <div class="atlas-city-dock" aria-label="Playable cities">
    ${cities.map(city => `<button class="dock-city" type="button" data-city="${city.id}" aria-label="Explore ${city.name}, ${city.country}">
      <i class="travel-symbol" aria-hidden="true"></i><span><strong>${city.name}</strong><small>${city.country}</small></span><span class="dock-arrow" aria-hidden="true">↗</span>
    </button>`).join('')}
  </div>
  <footer class="world-footer">
    <span class="desktop-help">Drag to pan <i></i> Scroll to zoom</span>
    <span class="touch-help">Drag to pan <i></i> Pinch to zoom</span>
    <a href="./credits.txt" target="_blank" rel="noopener">Map credits</a>
  </footer>
  <span id="atlas-keys" class="atlas-sr">Use arrow keys to pan, plus and minus to zoom, and Home to fit the world.</span>
  <section class="city-view" aria-label="City arrivals" hidden>
    <div class="arrival-map">
      <canvas aria-hidden="true"></canvas>
      <div class="arrival-pins"></div>
      ${compass}
    </div>
    <header class="city-title">
      <button type="button" class="atlas-back">← World Atlas</button>
      <h2 class="game-display" tabindex="-1"></h2>
      <span class="atlas-mode"></span>
    </header>
    <form class="arrival-form"></form>
  </section>
</main>`;

const page = root.querySelector('.city-atlas');
const surface = page.querySelector('.world-map');
const cityView = page.querySelector('.city-view');
const canvas = cityView.querySelector('canvas');
const pins = cityView.querySelector('.arrival-pins');
const form = cityView.querySelector('form');
const title = cityView.querySelector('h2');
const worldChrome = [surface, ...page.querySelectorAll('.world-title, .atlas-city-dock, .world-footer')];
// TradeCity is a single invented city, so there is no real-world globe to fly across:
// the page opens straight onto its arrival picker. The world map returns once there are more cities.
const singleCity = cities.length === 1;
const map = singleCity ? { focus() {}, reset() {} }
  : createWorldMap({ surface, cities, onPick: openCity, onReset: reset, selected: () => current });
page.classList.toggle('single-city', singleCity);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function showCity(city) {
  cityView.hidden = false;
  for (const element of worldChrome) element.inert = true;
  title.textContent = city.name;
  cityView.querySelector('.atlas-mode').textContent = singleCity ? `${city.district} · pick where you arrive` : `${city.district} · ${city.country}`;
  pins.innerHTML = city.arrivals.map((stop, index) => `<button type="button" class="arrival-pin" data-stop="${stop.id}" aria-label="${stop.name} on the map">
    <i aria-hidden="true">${index + 1}</i><span>${stop.name}</span>
  </button>`).join('');
  form.innerHTML = `<fieldset><legend>Choose your arrival</legend>
    ${city.arrivals.map((stop, index) => `<label>
      <input type="radio" name="arrival" value="${stop.id}" ${stop === arrival ? 'checked' : ''}>
      <b aria-hidden="true">${index + 1}</b><span><strong>${stop.name}</strong><small>${stop.description}</small></span>
    </label>`).join('')}
  </fieldset>
  <button type="submit" class="enter-city">Enter ${city.name}<span aria-hidden="true">↗</span></button>`;
  drawArrival();
  title.focus({ preventScroll: true });
}

function openCity(city) {
  if (!city || current) return;
  trigger = document.activeElement;
  current = city;
  arrival = city.arrivals[0];
  if (reduceMotion.matches) showCity(city);
  else {
    map.focus(city);
    reveal = setTimeout(() => showCity(city), 360);
  }
}

function drawArrival() {
  if (!current || cityView.hidden) return;
  const layout = current.drawMap(canvas);
  if (!layout) return;
  for (const [index, pin] of Array.from(pins.children).entries()) {
    const stop = current.arrivals[index];
    const x = layout.X(stop.x), y = layout.Z(stop.z);
    pin.style.transform = `translate(${x}px,${y}px)`;
    const labelWidth = pin.lastElementChild.offsetWidth;
    pin.classList.toggle('label-left', x + 22 + labelWidth > canvas.clientWidth - 9);
    pin.setAttribute('aria-pressed', String(stop === arrival));
  }
}

function choose(id) {
  const stop = current?.arrivals.find(option => option.id === id);
  if (!stop) return;
  arrival = stop;
  form.elements.arrival.value = stop.id;
  drawArrival();
}

function reset() {
  clearTimeout(reveal);
  const hadCity = Boolean(current);
  current = null;
  arrival = null;
  cityView.hidden = true;
  for (const element of worldChrome) element.inert = false;
  map.reset();
  if (hadCity) (trigger?.hidden || !trigger ? surface : trigger).focus({ preventScroll: true });
  trigger = null;
}

page.querySelector('.atlas-city-dock').addEventListener('click', event => {
  const id = event.target.closest('[data-city]')?.dataset.city;
  openCity(cities.find(city => city.id === id));
});
pins.addEventListener('click', event => choose(event.target.closest('[data-stop]')?.dataset.stop));
form.addEventListener('change', () => choose(new FormData(form).get('arrival')));
form.addEventListener('submit', event => {
  event.preventDefault();
  if (!current || !arrival) return;
  const url = new URL(location.href);
  url.searchParams.delete('atlas');
  url.searchParams.set('city', current.id);
  url.searchParams.set('arrival', arrival.id);
  location.assign(url.href);
});
cityView.querySelector('.atlas-back').onclick = reset;
cityView.querySelector('.atlas-back').hidden = singleCity;
page.addEventListener('keydown', event => {
  if (event.key === 'Escape' && current && !singleCity) reset();
});
if (singleCity) {
  for (const element of worldChrome) element.hidden = true;
  current = cities[0];
  arrival = current.arrivals[0];
  showCity(current);
}
new ResizeObserver(drawArrival).observe(canvas);
document.fonts.ready.then(drawArrival);

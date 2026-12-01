import './game-ui.css';
import './city-atlas.css';
import './theme.css';
import cityMark from './assets/brand/tradecity-city-blocks.png';
import { cities, futureCities } from './cities.js';
import { createWorldMap } from './world-map.js';

const root = document.querySelector('#app');
const compass = '<div class="map-compass" aria-hidden="true"><b>N</b><i></i></div>';
let current = null;
let arrival = null;
let trigger = null;
let reveal = 0;
let upcoming = null;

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
    <span class="atlas-mode">City Atlas</span>
    <p>Explore markets and shops, city by city.</p>
  </header>
  <div class="atlas-city-dock" aria-label="Cities">
    ${cities.map(city => `<button class="dock-city" type="button" data-city="${city.id}" aria-label="Explore ${city.name}, ${city.country}">
      <i class="travel-symbol" aria-hidden="true"></i><span><strong>${city.name}</strong><small>${city.country} · Play now</small></span><span class="dock-arrow" aria-hidden="true">↗</span>
    </button>`).join('')}
    <div class="upcoming-cities">
      <h2>Coming soon</h2>
      <div class="upcoming-list" aria-label="Future TradeCity destinations">
        ${futureCities.map(city => `<button type="button" data-city="${city.id}" aria-pressed="false">${city.label}</button>`).join('')}
      </div>
      <p class="upcoming-status" role="status" hidden></p>
    </div>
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
      <button type="button" class="atlas-back">← City Atlas</button>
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
const allCities = [...cities, ...futureCities];
const map = createWorldMap({ surface, cities: allCities, onPick: openCity, onReset: reset, selected: () => current ?? upcoming });
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function showCity(city) {
  cityView.hidden = false;
  for (const element of worldChrome) element.inert = true;
  title.textContent = city.name;
  cityView.querySelector('.atlas-mode').textContent = `${city.district} · ${city.country}`;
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
  if (city.upcoming) {
    upcoming = city;
    updateUpcoming();
    map.focus(city);
    return;
  }
  trigger = document.activeElement;
  current = city;
  arrival = city.arrivals[0];
  if (reduceMotion.matches) showCity(city);
  else {
    map.focus(city);
    reveal = setTimeout(() => showCity(city), 360);
  }
}

function updateUpcoming() {
  for (const button of page.querySelectorAll('.upcoming-list button')) {
    button.setAttribute('aria-pressed', String(button.dataset.city === upcoming?.id));
  }
  const status = page.querySelector('.upcoming-status');
  status.textContent = upcoming ? `${upcoming.name} · ${upcoming.country}` : '';
  status.hidden = !upcoming;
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
  upcoming = null;
  updateUpcoming();
  cityView.hidden = true;
  for (const element of worldChrome) element.inert = false;
  map.reset();
  if (hadCity) (trigger?.hidden || !trigger ? surface : trigger).focus({ preventScroll: true });
  trigger = null;
}

page.querySelector('.atlas-city-dock').addEventListener('click', event => {
  const id = event.target.closest('[data-city]')?.dataset.city;
  openCity(allCities.find(city => city.id === id));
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
page.addEventListener('keydown', event => {
  if (event.key === 'Escape' && (current || upcoming)) reset();
});
new ResizeObserver(drawArrival).observe(canvas);
document.fonts.ready.then(drawArrival);

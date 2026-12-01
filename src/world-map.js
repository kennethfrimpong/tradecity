const TERRAIN = new URL('./assets/cities/atlas-relief.jpg', import.meta.url).href;
const MAP_ASPECT = 3600 / 1826;
const MAX_ZOOM = 12;
const { min, max, hypot } = Math;
const clamp = (number, low, high) => min(high, max(low, number));

// Robinson projection, sampled at five-degree intervals. The terrain uses the same grid.
const robinsonX = [1, .9986, .9954, .99, .9822, .973, .96, .9427, .9216, .8962, .8679, .835, .7986, .7597, .7186, .6732, .6213, .5722, .5322];
const robinsonY = [0, .062, .124, .186, .248, .31, .372, .434, .4958, .5571, .6176, .6769, .7346, .7903, .8435, .8936, .9394, .9761, 1];

function project([longitude, latitude]) {
  const band = Math.abs(latitude) / 5;
  const index = min(17, Math.floor(band));
  const fraction = band - index;
  const sample = table => table[index] + (table[index + 1] - table[index]) * fraction;
  return [.5 + longitude * sample(robinsonX) / 360, .5 - Math.sign(latitude) * sample(robinsonY) / 2];
}

export { project as projectWorldPoint };

const places = [
  ['North America', -105, 43], ['South America', -58, -26],
  ['Europe', 18, 51], ['Africa', 22, 13], ['Asia', 89, 40],
  ['Oceania', 138, -27], ['Antarctica', 10, -79],
  ['Pacific Ocean', -137, -11, 'ocean'], ['Atlantic Ocean', -37, 28, 'ocean'],
  ['Indian Ocean', 77, -27, 'ocean'],
  ['Ghana', -1.15, 8.25, 'region'], ['Côte d’Ivoire', -6.55, 7.6, 'region'],
  ['Burkina Faso', -1.68, 12.52, 'region'], ['Togo', 1.18, 8.75, 'region'],
  ['Nigeria', 8.1, 9.58, 'region'], ['Gulf of Guinea', -2.5, 1.6, 'water'],
];

function graticule(spacing) {
  const path = new Path2D();
  function trace(pointAt, start, end) {
    path.moveTo(...project(pointAt(start)));
    for (let i = start + 2; i <= end; i += 2) path.lineTo(...project(pointAt(i)));
  }
  for (let longitude = -180; longitude <= 180; longitude += spacing) {
    trace(latitude => [longitude, latitude], -90, 90);
  }
  for (let latitude = -90 + spacing; latitude < 90; latitude += spacing) {
    trace(longitude => [longitude, latitude], -180, 180);
  }
  return path;
}

export function createWorldMap({ surface, cities, onPick, onReset, selected }) {
  const canvas = surface.querySelector('canvas');
  const points = surface.querySelector('.map-points');
  const ctx = canvas.getContext('2d');
  const terrain = new Image();
  const worldGrid = graticule(30);
  const regionalGrid = graticule(10);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const zoomIn = surface.querySelector('[data-zoom-in]');
  const zoomOut = surface.querySelector('[data-zoom-out]');
  const pointers = new Map();
  const labels = places.map(([name, lon, lat, kind = 'land']) => {
    const label = document.createElement('span');
    label.className = 'geo-label ' + kind;
    label.textContent = name;
    label.setAttribute('aria-hidden', 'true');
    points.append(label);
    return { element: label, point: project([lon, lat]), kind };
  });
  const markers = cities.map(city => {
    const marker = document.createElement('button');
    marker.type = 'button';
    marker.className = city.upcoming ? 'atlas-marker atlas-marker-future' : 'atlas-marker';
    marker.setAttribute('aria-label', city.name + ', ' + city.country + (city.upcoming ? ', coming soon' : ' on the map'));
    const dot = document.createElement('i');
    dot.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span');
    name.textContent = city.label;
    marker.append(dot, name);
    marker.addEventListener('click', () => onPick(city));
    points.append(marker);
    return { element: marker, label: name, point: project(city.coordinates), city };
  });

  const view = { width: 0, height: 0, base: 1, density: 1 };
  let camera = { x: .5, y: .5, zoom: surface.clientWidth < surface.clientHeight * .72 ? 1.64 : 1 };
  let animation = 0;

  function dimensions(level) {
    const width = view.base * level;
    return [width, width / MAP_ASPECT];
  }
  function constrain(next) {
    const [width, height] = dimensions(next.zoom);
    const marginX = min(.5, view.width / (width * 2));
    const marginY = min(.5, view.height / (height * 2));
    return {
      x: clamp(next.x, marginX, 1 - marginX),
      y: clamp(next.y, marginY, 1 - marginY),
      zoom: next.zoom,
    };
  }
  function draw() {
    if (!view.width || !view.height) return;
    const [width, height] = dimensions(camera.zoom);
    const left = view.width / 2 - camera.x * width;
    const top = view.height / 2 - camera.y * height;
    ctx.setTransform(view.density, 0, 0, view.density, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);
    if (terrain.naturalWidth) {
      ctx.drawImage(terrain, left, top, width, height);
      ctx.save();
      ctx.translate(left, top);
      ctx.scale(width, height);
      ctx.lineWidth = .85 / width;
      ctx.strokeStyle = camera.zoom > 3 ? 'rgba(167, 215, 197, .23)' : 'rgba(167, 215, 197, .19)';
      ctx.stroke(camera.zoom > 3 ? regionalGrid : worldGrid);
      ctx.restore();
    }
    const occupied = [];
    for (const { element, point, city, width: markerWidth } of markers) {
      const x = left + point[0] * width;
      const y = top + point[1] * height;
      element.hidden = x < 18 || x > view.width - 18 || y < 20 || y > view.height - 20;
      element.setAttribute('aria-pressed', String(selected() === city));
      if (!element.hidden) {
        const labelLeft = x > view.width - markerWidth + 21;
        element.classList.toggle('label-left', labelLeft);
        element.style.transform = `translate(${x}px,${y}px)`;
        occupied.push({ x1: x - (labelLeft ? markerWidth - 20 : 14), x2: x + (labelLeft ? 14 : markerWidth - 20), y1: y - 14, y2: y + 14 });
      }
    }
    const showRegion = camera.zoom > 4;
    for (const { element, point, kind, width: textWidth, height: textHeight } of labels) {
      const regional = kind === 'region' || kind === 'water';
      if (regional !== showRegion) {
        element.hidden = true;
        continue;
      }
      const x = left + point[0] * width;
      const y = top + point[1] * height;
      const box = { x1: x - textWidth / 2 - 3, x2: x + textWidth / 2 + 3, y1: y - textHeight / 2 - 1, y2: y + textHeight / 2 + 1 };
      element.hidden = box.x1 < 4 || box.y1 < 4 || box.x2 > view.width - 4 || box.y2 > view.height - 4 ||
        occupied.some(other => box.x1 < other.x2 && box.x2 > other.x1 && box.y1 < other.y2 && box.y2 > other.y1);
      if (!element.hidden) {
        occupied.push(box);
        element.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
      }
    }
    zoomIn.disabled = camera.zoom >= MAX_ZOOM - .01;
    zoomOut.disabled = camera.zoom <= 1.01;
  }
  function resize() {
    const { clientWidth: width, clientHeight: height } = surface;
    const density = min(devicePixelRatio || 1, 2);
    Object.assign(view, { width, height, density, base: max(1, min(width * .965, height * MAP_ASPECT * .86)) });
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    const mapPoints = [...markers, ...labels];
    for (const point of mapPoints) point.element.hidden = false;
    for (const point of mapPoints) {
      point.width = point.label ? point.label.offsetWidth + 44 : point.element.offsetWidth;
      point.height = point.element.offsetHeight;
    }
    camera = constrain(camera);
    draw();
  }
  function transition(destination) {
    cancelAnimationFrame(animation);
    destination = constrain(destination);
    if (motion.matches) {
      camera = destination;
      draw();
      return;
    }
    const from = camera;
    const start = performance.now();
    function frame(now) {
      const progress = min(1, (now - start) / 430);
      const ease = 1 - (1 - progress) ** 3;
      camera = constrain({
        x: from.x + (destination.x - from.x) * ease,
        y: from.y + (destination.y - from.y) * ease,
        zoom: from.zoom * (destination.zoom / from.zoom) ** ease,
      });
      draw();
      if (progress < 1) animation = requestAnimationFrame(frame);
    }
    animation = requestAnimationFrame(frame);
  }
  function slide(dx, dy) {
    const [width, height] = dimensions(camera.zoom);
    camera = constrain({ x: camera.x - dx / width, y: camera.y - dy / height, zoom: camera.zoom });
  }
  function zoom(factor, x = view.width / 2, y = view.height / 2) {
    const next = clamp(camera.zoom * factor, 1, MAX_ZOOM);
    const [width, height] = dimensions(camera.zoom);
    const [nextWidth, nextHeight] = dimensions(next);
    const mx = x - view.width / 2;
    const my = y - view.height / 2;
    camera = constrain({ x: camera.x + mx / width - mx / nextWidth, y: camera.y + my / height - my / nextHeight, zoom: next });
  }
  function buttonZoom(factor) {
    cancelAnimationFrame(animation);
    zoom(factor);
    draw();
  }
  function location(event) {
    const box = surface.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  surface.addEventListener('pointerdown', event => {
    if (event.target.closest('button') || event.button !== 0) return;
    cancelAnimationFrame(animation);
    surface.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, location(event));
    surface.classList.add('is-dragging');
  });
  surface.addEventListener('pointermove', event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    const next = location(event);
    if (pointers.size === 2) {
      const other = [...pointers].find(([id]) => id !== event.pointerId)[1];
      const distance = hypot(previous.x - other.x, previous.y - other.y);
      slide((next.x - previous.x) / 2, (next.y - previous.y) / 2);
      if (distance > 2) zoom(hypot(next.x - other.x, next.y - other.y) / distance, (next.x + other.x) / 2, (next.y + other.y) / 2);
    } else {
      slide(next.x - previous.x, next.y - previous.y);
    }
    pointers.set(event.pointerId, next);
    draw();
  });
  surface.addEventListener('lostpointercapture', event => {
    pointers.delete(event.pointerId);
    if (!pointers.size) surface.classList.remove('is-dragging');
  });
  surface.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    cancelAnimationFrame(animation);
    const { x, y } = location(event);
    const delta = event.deltaY * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? view.height : 1);
    zoom(Math.exp(clamp(-delta * .0025, -.65, .65)), x, y);
    draw();
  }, { passive: false });
  surface.addEventListener('keydown', event => {
    if (event.target !== surface) return;
    const directions = { ArrowUp: [0, 65], ArrowDown: [0, -65], ArrowLeft: [65, 0], ArrowRight: [-65, 0] };
    const direction = directions[event.key];
    if (!direction && !['+', '=', '-', 'Home'].includes(event.key)) return;
    event.preventDefault();
    cancelAnimationFrame(animation);
    if (direction) slide(...direction);
    else if (event.key === 'Home') onReset();
    else zoom(event.key === '-' ? .72 : 1.4);
    draw();
  });
  zoomIn.onclick = () => buttonZoom(1.55);
  zoomOut.onclick = () => buttonZoom(1 / 1.55);
  surface.querySelector('[data-fit-world]').onclick = onReset;

  terrain.addEventListener('load', draw);
  terrain.addEventListener('error', () => {
    surface.querySelector('.terrain-status').hidden = false;
    surface.querySelector('.terrain-status').textContent = 'Terrain unavailable. City selection is still available.';
  });
  terrain.src = TERRAIN;
  new ResizeObserver(resize).observe(surface);
  document.fonts.ready.then(resize);
  resize();
  return {
    focus(city) {
      resize();
      const [x, y] = project(city.coordinates);
      const zoom = view.width < 550 ? 6.8 : 5.8;
      transition({ x, y, zoom });
    },
    reset() {
      resize();
      transition({ x: .5, y: .5, zoom: 1 });
    },
  };
}

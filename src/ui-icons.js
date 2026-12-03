import './ui-icons.css';

const paths = {
  waves: 'M3 10v4m4-7v10m5-14v18m5-14v10m4-7v4',
  mic: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm-6-3a6 6 0 0 0 12 0m-6 6v3m-3 0h6',
  muted: 'm3 3 18 18M9 9v3a3 3 0 0 0 3 3M9 6a3 3 0 0 1 6 0v5m-9 1a6 6 0 0 0 10.2 4.3M18 12c0 .6-.1 1.1-.2 1.6M12 18v3m-3 0h6',
  nearby: 'M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m-2-13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-4a4 4 0 0 1 0 8m1 3a4 4 0 0 1 3 4v2',
  friends: 'M10 20H3v-2a4 4 0 0 1 4-4h3m2-7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm1 10 3 3 5-6',
  headphones: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1Zm16 0h-2a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h1a1 1 0 0 0 1-1Z',
  hold: 'M11 12V5a2 2 0 1 1 4 0v7l2-1a3 3 0 0 1 4 3v1a6 6 0 0 1-6 6h-2c-2 0-3-1-4-2l-4-4a2 2 0 0 1 3-3l3 3m-5-9V4m-3 5 2-1',
  toggle: 'M8 6h8a6 6 0 0 1 0 12H8A6 6 0 0 1 8 6Zm10.5 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  volume: 'M3 9v6h4l5 4V5L7 9H3Zm12 0a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12',
  silent: 'M3 9v6h4l5 4V5L7 9H3Zm13 1 5 5m0-5-5 5',
  close: 'm6 6 12 12M18 6 6 18',
  power: 'M12 2v10m5.66-7.66a8 8 0 1 1-11.32 0',
  check: 'm5 12 4 4L19 6',
  add: 'M3 20v-2a4 4 0 0 1 4-4h4m2-7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm5 4v8m-4-4h8',
  flag: 'M5 21V4c5-4 9 4 14 0v10c-5 4-9-4-14 0',
  replay: 'M4 12a8 8 0 1 1 2.34 5.66M4 5v7h7',
  ranks: 'M3 21h18M4 18v-6h4v6m2 0V4h4v14m2 0v-9h4v9',
  back: 'm10 6-6 6 6 6M4 12h16',
  spark: 'M12 2v6m0 8v6M2 12h6m8 0h6M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3',
  block: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM6 6l12 12',
};

export function uiIcon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('class','ui-icon');
  const path = document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',paths[name]);
  svg.append(path);
  return svg;
}

export function iconButton(button, icon, label) {
  if (button.dataset.icon !== icon) {
    button.replaceChildren(uiIcon(icon));
    button.dataset.icon = icon;
  }
  if (button.getAttribute('aria-label') !== label) {
    button.setAttribute('aria-label',label);
    button.title = label;
  }
}

import * as THREE from 'three';
import copperPoster from './assets/street-ads/copper-pot.webp';
import copperFilm from './assets/street-ads/copper-pot.mp4';
import weftPoster from './assets/street-ads/weft-and-palm.webp';
import weftFilm from './assets/street-ads/weft-and-palm.mp4';

import { adBoards } from './ad-board-layout.js';

const media = { copper: { poster: copperPoster, film: copperFilm }, weft: { poster: weftPoster, film: weftFilm } };
const boards = adBoards.map(board => ({ ...board, ...media[board.design] }));

export function buildStreetAdverts(builder) {
  const textureLoader = new THREE.TextureLoader(), posters = new Map();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const steel = new THREE.MeshStandardMaterial({ color: '#253039', roughness: .62, metalness: .44 });

  const screens = boards.map(board => {
    const { x, y, z, width, face } = board;
    const height = width / 2;
    if (!posters.has(board.poster)) posters.set(board.poster, textureLoader.load(board.poster));
    const poster = posters.get(board.poster);
    poster.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshStandardMaterial({ map: poster, emissiveMap: poster, emissive: '#fff2dc', emissiveIntensity: .38, roughness: .63 });
    material.userData.circuitBackdrop = z > 180;
    const rot = face > 0 ? 0 : Math.PI;
    builder.box(x, y, z - face * .08, width + .19, height + .19, .16, steel);
    for (const side of [-1, 1]) {
      builder.box(x + side * width * .31, y - height * .21, z - face * .21, .16, height * .93, .30, steel);
    }
    builder.mesh(new THREE.PlaneGeometry(width, height), material, x, y, z + face * .015, { rotation: [0, rot, 0], shadow: false });
    return { board, material, poster, video: null, texture: null, wanted: false, playable: false };
  });

  function setTexture(screen, texture) {
    screen.material.map = screen.material.emissiveMap = texture;
  }

  function play(screen) {
    if (!screen.video) {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.loop = true;
      video.preload = 'auto';
      video.src = screen.board.film;
      const texture = new THREE.VideoTexture(video);
      texture.colorSpace = THREE.SRGBColorSpace;
      screen.video = video;
      screen.texture = texture;
      video.addEventListener('loadeddata', () => {
        screen.playable = true;
        if (screen.wanted && !video.paused) setTexture(screen, texture);
      });
      video.addEventListener('error', () => setTexture(screen, screen.poster));
    }
    screen.video.play().then(() => {
      if (screen.wanted && screen.playable) setTexture(screen, screen.texture);
      if (!screen.wanted) screen.video.pause();
    }).catch(() => setTexture(screen, screen.poster));
  }

  function stop(screen) {
    screen.wanted = false;
    screen.video?.pause();
    setTexture(screen, screen.poster);
  }

  const stopAll = () => screens.forEach(stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(); });
  reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) stopAll(); });

  return {
    setNight(fade) {
      for (const screen of screens) screen.material.emissiveIntensity = .32 + fade * .41;
    },
    track(x, z) {
      for (const screen of screens) {
        const { board } = screen;
        const near = (x - board.x) ** 2 + (z - board.z) ** 2 < (screen.wanted ? 57 : 51) ** 2;
        const wantsVideo = !board.posterOnly && near && (z - board.z) * board.face > 1 && !document.hidden && !reducedMotion.matches;
        if (wantsVideo && !screen.wanted) {
          screen.wanted = true;
          play(screen);
        } else if (!wantsVideo && screen.wanted) stop(screen);
      }
    },
  };
}

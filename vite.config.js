import { defineConfig } from 'vite';

import { phonePreview } from './tools/phone-preview.js';
import { wooSandbox } from './tools/woo-sandbox.js';

// Rapier's compat build carries its 3 MB WebAssembly as a base64 string inside the JavaScript.
// For builds, swap that string for the real .wasm file (see visit-physics.js), so it downloads as
// binary, compiles while streaming, and leaves the game script about 4 MB lighter.
// (The dev server pre-bundles Rapier untouched and keeps using the inline copy.)
function rapierWasmFile() {
  return {
    name: 'rapier-wasm-file',
    apply: 'build',
    transform(code, id) {
      if (!/rapier3d-compat[\\/]dist[\\/]rapier\.mjs$/.test(id)) return null;
      const out = code.replace(/[A-Za-z_$][\w$]*\.toByteArray\("[A-Za-z0-9+/=]{100000,}"\)\.buffer/, 'globalThis.__RAPIER_WASM__');
      if (out === code) this.error('Rapier changed shape: the inline wasm was not found.');
      return { code: out, map: null };
    },
  };
}

export default defineConfig({
  plugins:[phonePreview(),rapierWasmFile(),wooSandbox()],
  base: './',
  build: { rollupOptions: { input: {
    main: 'index.html', treat: 'treat.html', vendor: 'vendor.html', admin: 'admin.html', homePreview: 'home-preview.html',
    catalogPreview: 'catalog-preview.html', petPreview: 'pet-preview.html',
    'virtual-shopping': 'virtual-shopping/index.html',
    'virtual-mall': 'virtual-mall/index.html',
    'restaurants': 'restaurants/index.html',
    'businesses': 'businesses/index.html',
    'advertise': 'advertise/index.html',
    shops: 'shops/index.html', games: 'games/index.html', oware: 'games/oware/index.html', ludo: 'games/ludo/index.html',
    checkers: 'games/checkers/index.html', chess: 'games/chess/index.html',
    dominoes: 'games/dominoes/index.html', dots: 'games/dots-and-boxes/index.html',
    kite: 'games/kite-and-calabash/index.html', pool: 'games/8-ball-pool/index.html',
    kart: 'games/go-kart-racing/index.html',
    archery: 'games/archery/index.html',
    bowling: 'games/bowling/index.html', arcade: 'games/sunset-arcade/index.html',
    golf: 'games/mini-golf/index.html', pilolo: 'games/pilolo/index.html',
    hideSeek: 'games/hide-and-seek/index.html', maze: 'games/hedge-maze/index.html',
  } } },
  server: {
    host: process.env.HOST || '127.0.0.1',
    port: Number(process.env.PORT) || 5173,
    // The room server for `?online` (server/rooms.mjs). On this Mac it is reached through an SSH
    // tunnel to onerun: ssh -N -L 2567:127.0.0.1:2567 onerun
    proxy: {
      '/rooms': { target: 'ws://127.0.0.1:2567', ws: true },
      // The commerce API (commerce/): `npm run dev` in commerce/, or the onerun tunnel on 8787.
      '/api': { target: 'http://127.0.0.1:8787' },
    },
  },
});

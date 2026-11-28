import { defineConfig } from 'vite';

import { phonePreview } from './tools/phone-preview.js';

export default defineConfig({
  plugins:[phonePreview()],
  base: './',
  server: {
    host: process.env.HOST || '127.0.0.1',
    port: Number(process.env.PORT) || 5173,
  },
});

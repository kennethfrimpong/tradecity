// Makes music loops off the main thread (see src/music.js).
import { renderMusic } from './music.js';

self.onmessage = ({ data: { id, style, variant } }) => {
  const tune = renderMusic(style, variant);
  self.postMessage({ id, ...tune }, [tune.samples.buffer]);
};

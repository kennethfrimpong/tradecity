const images = import.meta.glob('./assets/merchants/*.{webp,png}', {query:'?url', import:'default', eager:true});
const thumbnails = import.meta.glob('./assets/merchant-thumbs/*.webp', {query:'?url', import:'default', eager:true});

export const brandImage = name => images['./assets/merchants/' + name + '.webp'] ?? images['./assets/merchants/' + name + '.png'];
function catalogKey(source) {
  const path = source.split('/wp-content/uploads/')[1];
  return path ? 'nkuto-' + path.replaceAll('/', '-').replace(/\.[^.]+$/, '') : source;
}
export const catalogImage = source => brandImage(catalogKey(source));
export function catalogThumbnail(source) {
  const key = catalogKey(source);
  return thumbnails['./assets/merchant-thumbs/' + key + '.webp'] ?? brandImage(key);
}

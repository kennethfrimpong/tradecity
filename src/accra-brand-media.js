const images = import.meta.glob('./assets/merchants/*.webp', {query:'?url', import:'default', eager:true});

export const brandImage = name => images['./assets/merchants/' + name + '.webp'];
export function catalogImage(source) {
  const path = source.split('/wp-content/uploads/')[1];
  return path ? brandImage('nkuto-' + path.replaceAll('/', '-').replace(/\.[^.]+$/, '')) : brandImage(source);
}

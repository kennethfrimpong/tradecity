export const uploadedThumbnail = photo => photo ? `${photo}?size=480` : null;

const warmed = new Set();
let loading = 0;

export function warmShopImages(sources) {
  if (navigator.connection?.saveData) return;
  for (const src of sources) {
    if (loading >= 4) break;
    if (!src || warmed.has(src)) continue;
    const image = new Image();
    image.fetchPriority = 'low';
    image.onload = () => { loading--; };
    image.onerror = () => { loading--; warmed.delete(src); };
    warmed.add(src);
    loading++;
    image.src = src;
  }
}

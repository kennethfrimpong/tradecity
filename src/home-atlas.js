import { projectWorldPoint } from './world-map.js';
import silhouette from './assets/cities/home/atlas-hud.webp';

const mapLabels = new Set(['tradecity','london','new-york','tokyo','sao-paulo','sydney']);

function markers(cities, selected, {interactive,locator}) {
  return cities.map(city => {
    const [x,y]=projectWorldPoint(city.coordinates);
    const dot=`class="home-atlas-point ${city.id===selected?'is-current':''}${locator&&x>.69?' point-east':''}" style="left:${(x*100).toFixed(2)}%;top:${(y*100).toFixed(2)}%"`;
    if(interactive&&mapLabels.has(city.id)){
      return `<button type="button" ${dot} data-destination="${city.id}" aria-label="${city.label} on the map" aria-pressed="${city.id===selected}"></button>`;
    }
    return `<i ${dot} aria-hidden="true">${locator&&city.id===selected?`<span>${city.label}</span>`:''}</i>`;
  }).join('');
}

export function atlasMap(cities, selected, options={}) {
  return `<span class="home-atlas-map" ${options.interactive?'role="group" aria-label="Map of TradeCity destinations"':'aria-hidden="true"'}><img src="${silhouette}" alt="">${markers(cities,selected,options)}</span>`;
}

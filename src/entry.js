import { findCity,selectedCity } from './cities.js';

const query=new URLSearchParams(location.search);
if(query.has('boutique'))await import('./boutique.js');
else if(query.has('prototypes'))await import('./main.js');
else if(!query.has('atlas')&&(findCity(query.get('city'))||query.has('room')||query.has('order')))await selectedCity.load();
else if(query.has('atlas'))await import('./city-atlas.js');
else await import('./home-prototypes.js');

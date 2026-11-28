import { findCity,selectedCity } from './cities.js';

const query=new URLSearchParams(location.search);
if(query.has('prototypes'))await import('./main.js');
else if(!query.has('atlas')&&(findCity(query.get('city'))||query.has('room')))await selectedCity.load();
else await import('./city-atlas.js');

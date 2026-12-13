import './languages.js';
import { findCity,homeUrl,selectedCity } from './cities.js';

const query=new URLSearchParams(location.search);
if(['1','dice-quarter'].includes(query.get('logo-preview')))await import('./logo-preview.js');
else if(query.get('sound-preview')==='1')await import('./sound-preview.js');
else if(query.has('atlas')){
  history.replaceState(history.state,'',homeUrl());
  await import('./home-prototypes.js');
}
else if(query.has('boutique'))await import('./boutique.js');
else if(query.has('prototypes'))await import('./main.js');
else if(findCity(query.get('city'))||query.has('room')||query.has('order')){
  document.querySelector('.game-discovery')?.setAttribute('hidden','');
  await selectedCity.load();
}
else await import('./home-prototypes.js');

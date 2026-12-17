import './languages.js';
import {mountPreferences} from './privacy-choice.js';
import './privacy-choice.css';
mountPreferences();
import {trackStep} from './visit-path.js';
import { findCity,homeUrl,selectedCity } from './cities.js';

const query=new URLSearchParams(location.search);
if(['1','dice-quarter'].includes(query.get('logo-preview')))await import('./logo-preview.js');
else if(query.get('sound-preview')==='1')await import('./sound-preview.js');
else if(query.has('atlas')){
  history.replaceState(history.state,'',homeUrl());
  await import('./home-prototypes.js');
}
else if(query.has('boutique')||query.has('wardrobe')){
  // Support existing bookmarks and pending payment returns inside the home dialog.
  await import('./home-prototypes.js');
  document.querySelector('.home-profile-actions button')?.click();
}
else if(query.has('prototypes'))await import('./main.js');
else if(findCity(query.get('city'))||query.has('room')||query.has('order')){
  document.querySelector('.game-discovery')?.setAttribute('hidden','');
  await selectedCity.load();
}
else {
  trackStep('home');
  window.addEventListener('tradecity-metrics-on',()=>{if(!document.hidden)trackStep('home');});
  await import('./home-prototypes.js');
  window.addEventListener('pageshow',event=>{if(event.persisted)trackStep('home');});
}

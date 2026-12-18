import {initVenue,receiveVerdict,resetVenue} from './venue-show.js';
import {venueSecurity} from './venue-security.js';
import {displayIndex} from './niche-collections.js';
import {openingSoon} from './accra-brand-catalog.js';
import {advertise,mountCityOffers,offerVehicle,offerPanel} from './match-offers.js';
import {measuredBoards} from './ad-board-layout.js';
import { nkutoPrice } from './merchant-prices.js';
import {trackStep} from './visit-path.js';
import {cityVisit} from './city-visit.js';
import {clientHealth} from './client-health.js';
import {onGuestWin} from './match-presentation.js';
import {showArrival, recentlyChoseGuest} from './identity-entry.js';
import {skinHunter} from './night-cast.js';
import {inHideArena,hunterScale,groundLie,groundSit,isRestPose} from './hide-seek-layout.js';
import {laneCount} from './sports-layout.js';
import {arcadeGames,outdoorGames} from './game-directory.js';
import { createFameWall } from './wall-of-fame-ui.js';
import { iconButton, uiIcon } from './ui-icons.js';
import { inParkCommons } from './park-commons.js';
import { onParkWalk } from './park-link.js';
import { createTableWatchUI } from './table-watch-ui.js';
import { createParkGameAudio } from './park-game-audio.js';
import { createBoardGameWorld } from './board-game-world.js';
import { formatRoomCode } from '../server/room-names.mjs';
import { roomCodeForm, roomCodeLink } from './room-code.js';
import { connectSoundSliders, soundSliders } from './sound-levels.js';
import { readVoicePreferences } from './voice-preferences.js';
import { mountManagedAdBoards } from './managed-ad-boards.js';
import { createEngagement } from './engagement.js';
import { mountGameAds } from './h5-game-ads.js';
import * as THREE from 'three';
import { homeUrl,selectedCity,arrival as spawn } from './cities.js';
import { cityInviteLink,meetingSpots } from './city-hosting.js';
import './game-ui.css';
import './visit.css';
import './district.css';
import { businessAt, currentShop, inCourtyard, insideMall, waakyeDoorway as doorway, waakyeShop } from './district.js';
import { playerArea } from './atlas-catalog.js';
import { eastLocation } from './east-junction-layout.js';
import { createAtlas } from './atlas.js';
import { createMinimap } from './minimap.js';
import { createQuality, qualityModes, raceResolution } from './quality.js';
import { exchange, garden, inExchange, inGarden, inGardenDistrict } from './garden-layout.js';
import { createHideSeekUI } from './hide-seek-ui.js';
import { crouchHeight,crouchPose } from './hide-seek-layout.js';
import { events as parkGameEvents,isParkTableEvent } from './recreation-layout.js';
import { createParkEventUI } from './park-events-ui.js';
import { createTerraceUI } from './terrace-ui.js';
import { createMazeUI } from './park-maze-ui.js';
import { insidePark, parkGamePlace, parkGameTables, parkStepSurface, wallOfFamePlace } from './accra-park-layout.js';
import { accraBrands } from './accra-brand-catalog.js';
import { catalogThumbnail } from './accra-brand-media.js';
import { createGardenWalk } from './garden-walk.js';
import { createShopCounter } from './shop-counter.js';
import { createWooSandbox, wooSandboxEnabled, wooSandboxName } from './woo-sandbox.js';
import { isNkutoShop } from './nkuto-dialogue.js';
import { createMyOrders, SHOPPER_STATUS } from './real-shop.js';
import { progress } from './progress.js';
import { api, h } from './business/kit.js';
import { openFriends } from './friends.js';
import { accountLook, playerAccount, showPlayerAccount } from './player-accounts.js';
import { feature, onFeaturesChanged, watchFeatures } from './platform-features.js';
import { buildVisitWorld, counter } from './visit-world.js';
import { createVisitOrder } from './visit-order.js';
import { createVisitPhysics, fixedStep } from './visit-physics.js';
import { inCourseWing,onLakeside } from './lakeside-golf-rules.js';
import { angleBetween,easePlayerVelocity,settleBlockedVelocity,turnPlayer } from './player-motion.js';
import {createHost} from './wura-host.js';
import {places as supperPlaces,tableEntry} from './wura-tables.js';
import { spreadArrival, shopEntry } from './visit-arrival.js';
import { createEntryEffect, nextEntryEffect } from './entry-effects.js';
import { createAwayRest } from './away-rest.js';
import { mountShopReachSigns } from './shop-reach-signs.js';
import { createVisitSound } from './visit-sound.js';
import { line, talkId } from './voice-lines.js';
import { conversation } from './conversations.js';
import { createMallLift } from './mall-lift.js';
import { musicAround } from './music-places.js';
import { floorNumber, mallLevels, mallName } from './mall-layout.js';
import './theme.css';
import { loadRealStores } from './stores.js';
import { clearPlayerProfile, guestPlayerProfile, savedPlayerProfile, savePlayerProfile, showControllerSetup, showPlayGuide, showWardrobe } from './player-setup.js';
import { createVisitGamepad } from './visit-gamepad.js';
import { createDressedPlayer } from './player-looks.js';
import { shopVoice } from './shop-voice.js';
import { shopAssistant } from './shop-assistant.js';
import { createStreetPhone,vehicleOffer } from './street-phone.js';
import { createStreetBikes,standingTransport } from './street-bikes.js';
import { phoneInHand } from './phone-in-hand.js';
import boutiqueCatalog from '../commerce/src/boutique-catalog.json';
import './night-panels.css';
import { emotePicker, emoteSounds, showEmote, tickEmotes } from './emotes.js';
import { EMOTE_REACH } from '../server/protocol.mjs';
import './recreation-mobile.css';
// Real stores replace demo shops before the street is built; started now so it overlaps loading.
const storesReady = loadRealStores();
let wardrobeReady = api('/boutique').catch(() => null);
let openWardrobe;
const visitParams = new URLSearchParams(location.search);
const restaurantOpen=!openingSoon(waakyeShop.id);
const invitedSeat=restaurantOpen&&spawn.id==='shop-ama'&&/^[0-7]$/.test(visitParams.get('dine'))?Number(visitParams.get('dine')):null;
const entryPreview = visitParams.get('entry-preview') === '1';
const sandboxArrival = wooSandboxEnabled && visitParams.get('woo-sandbox') === '1';
const sharedStreet = !entryPreview && !sandboxArrival && (import.meta.env.VITE_PREVIEW_MULTIPLAYER === '1' || visitParams.has('online') || visitParams.get('enter') === '1');

const initialVoice = sharedStreet && readVoicePreferences().enabled;

// Line icons for the action buttons: on phones they stand in for the keyboard letters.
const ICONS = {
  talk: '<path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M8 10h.01M12 10h.01M16 10h.01"/>',
  deal: '<path d="M3 12l5-5 4 3 4-3 5 5-6 6-3-2-3 2z"/><path d="M12 10l-3 3"/>',
  bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19l8-8"/>',
  lift: '<path d="M8 10l4-4 4 4M8 14l4 4 4-4"/>',
  bowl: '<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4"/>',
};
const icon = name => `<svg class="act-icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
const app = document.querySelector('#app');
document.title = `${selectedCity.district} · ${selectedCity.name}`;
app.innerHTML = `<main class="visit" aria-label="${selectedCity.district} business district">
  <canvas id="visit-canvas" tabindex="-1" aria-label="Walkable business district"></canvas>
  <section class="visit-presence" aria-label="Room inactivity" hidden><span role="status"></span><button type="button"></button></section>
  <div id="say-layer" class="say-layer" aria-hidden="true"></div>
  <section class="visit-loader" role="status" aria-live="polite">
    <div class="loader-board">
      <span class="loader-kicker">${selectedCity.district} · ${selectedCity.name}</span>
      <strong class="loader-place"></strong>
      <div class="loader-bar" aria-hidden="true"><i></i></div>
      <span class="loader-step">Painting the street…</span>
      <span class="loader-voice" data-voice-state="${initialVoice?'starting':'off'}"${sharedStreet?'':' hidden'}>${initialVoice?'Voice on · connecting':'Voice off'}</span>
    </div>
  </section>
  <header class="visit-hud">
    <div class="visit-location">
      <div class="visit-place-line"><span id="visit-area" class="visit-area game-display">Mango Junction</span><time class="visit-clock" aria-label="Local time"></time></div>
      <button type="button" id="visit-room" class="visit-room" aria-haspopup="dialog" aria-controls="room-invite-dialog" hidden>
        <span class="visit-room-name"></span><span class="visit-room-code" hidden><span class="visit-room-code-label">Room</span><strong></strong></span>
      </button>
      <button type="button" class="visit-order-status" hidden aria-haspopup="dialog" aria-controls="my-orders"></button>
      <span class="visit-service-note" role="status" hidden></span>
      <span class="visit-online-count" id="hosted-theme" hidden></span>
      <span id="visit-connection" role="status" aria-live="polite" class="visit-online-count" hidden></span>
      <span id="visit-fps" class="visit-online-count visit-fps" hidden></span>
    </div>
    <button class="park-event-strip" type="button" id="park-event-strip" aria-controls="park-event-dialog" hidden></button>
    <div class="hud-actions">
      <div class="hud-action-row">
      <button type="button" id="handset-quick" class="handset-quick" aria-label="Open phone" title="Phone · P" aria-haspopup="dialog" aria-controls="street-phone" hidden><i class="handset-outline" aria-hidden="true"></i><span class="hud-action-label">Phone</span></button>
      <button type="button" id="nearby-voice" class="visit-sound hud-voice" aria-label="Nearby voice" aria-haspopup="dialog" aria-controls="nearby-voice-dialog" hidden>Voice</button>
      <button type="button" id="emote-button" class="visit-sound hud-direct" aria-label="Emotes" title="Emotes · G" aria-haspopup="menu" disabled><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/></svg><span class="hud-action-label">Emotes</span></button>
      <button type="button" id="atlas-button" class="visit-sound hud-direct" aria-label="Neighborhood map" title="Map · M" aria-haspopup="dialog" aria-controls="district-atlas" disabled><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16"/></svg><span class="hud-action-label">Map</span></button>
      <button type="button" id="visit-exit" class="visit-sound hud-direct" aria-label="Leave street" title="Leave street"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4H5v16h7m-2-8h11m-4-4 4 4-4 4"/></svg><span class="hud-action-label">Leave street</span></button>
      <button type="button" class="visit-sound hud-more" aria-expanded="false" aria-controls="hud-menu" aria-label="Menu"><i aria-hidden="true"></i></button>
      </div>
      <div id="handset-shortcuts" class="handset-shortcuts" role="group" aria-label="Recent and suggested apps" hidden></div>
      <button type="button" id="voice-speaker" class="hud-speaker" aria-haspopup="dialog" aria-controls="nearby-voice-dialog" hidden><i aria-hidden="true"></i><span></span><b hidden></b></button>
      <nav class="hud-menu" id="hud-menu" aria-label="Street menu" hidden>
        <section class="hud-menu-group" aria-label="Explore">
          <h2>Explore</h2>
          <div class="hud-mobile-actions"></div>
          <button type="button" id="walk-camera" class="visit-sound" aria-keyshortcuts="Z">Camera <b></b></button>
          <button class="visit-sound" id="people-button" type="button" disabled>People</button>
          <button type="button" id="room-invite-button" class="visit-sound" hidden>Rooms</button>
          <button type="button" id="friends-button" class="visit-sound" aria-haspopup="dialog" aria-controls="friends-dialog">Friends</button>
          <button type="button" id="assistant-map" class="visit-sound" hidden>Ask assistant for directions</button>
        </section>
        <section class="hud-menu-group" aria-label="Shopping">
          <h2>Shopping</h2>
          ${wooSandboxEnabled ? '<button type="button" id="woo-sandbox-button" class="visit-sound" aria-haspopup="dialog" aria-controls="shop-counter" disabled>' + wooSandboxName + '</button>' : ''}
          <button type="button" id="my-orders-button" class="visit-sound" aria-haspopup="dialog" aria-controls="my-orders" disabled>My orders</button>

        </section>
        <section class="hud-menu-group" aria-label="Player and help">
          <h2>Player &amp; help</h2>
          <button type="button" id="wardrobe-button" class="visit-sound" aria-haspopup="dialog" disabled>Wardrobe</button>
          <button type="button" id="player-profile-button"  class="visit-sound" aria-haspopup="dialog" aria-controls="player-setup" hidden>My player</button>
          <button type="button" id="play-guide-button" class="visit-sound" aria-haspopup="dialog" aria-controls="player-setup" disabled>How to play</button>
          <button type="button" id="controller-button" class="visit-sound" aria-haspopup="dialog" aria-controls="player-setup">Controller</button>
        </section>
        <details class="hud-menu-settings">
          <summary>Settings</summary>
          <div class="hud-menu-group">
            <div class="hud-volume-controls">${soundSliders()}</div>
            <button type="button" id="visit-sound" class="visit-sound" aria-label="Environment sound" aria-pressed="false">Environment <b id="visit-sound-status">Off</b></button>
            <button type="button" id="visit-music" class="visit-sound" aria-label="Music" aria-pressed="true">Music <b>On</b></button>
            <button type="button" id="visit-speech-bubbles" class="visit-sound" aria-label="NPC speech bubbles" aria-pressed="true">NPC speech bubbles <b>On</b></button>
            <button type="button" id="visit-quality" class="visit-sound" aria-label="Graphics quality">Graphics quality <b></b></button>
            <button type="button" id="visit-fps-toggle" class="visit-sound" aria-pressed="false">FPS &amp; ping <b>Off</b></button>
            <a class="visit-sound" href="./credits.txt" target="_blank" rel="noopener">Credits</a>
          </div>
        </details>
      </nav>
    </div>
  </header>
  <button type="button" class="minimap" aria-label="Open neighborhood map" title="Open neighborhood map" hidden><canvas aria-hidden="true"></canvas></button>
  <aside id="nav-guide" hidden><b class="nav-arrow">↑</b><div><strong></strong><small></small></div><button data-cancel aria-label="Cancel route">×</button><button data-follow>Follow route</button></aside>
  <button id="nearby-action" type="button" class="nearby-action" hidden><kbd></kbd><span></span></button>
  <div class="visit-stage-note" aria-live="polite">
    <section id="visit-convo" class="visit-convo" hidden aria-label="Conversation"><header><strong></strong><button type="button" class="convo-close" aria-label="End conversation">×</button></header><div class="convo-copy" aria-live="polite"><div class="convo-product" hidden></div><p></p></div><div class="convo-replies"></div></section>
    <div id="visit-hint" class="visit-hint">Loading the street…</div>
    <div id="visit-speech" class="visit-speech" hidden></div>
    <div class="visit-actions">
      <button type="button" id="visit-chat" class="visit-order" hidden><kbd>T</kbd>${icon('talk')}<span></span></button>
      <button type="button" id="visit-talk" class="visit-order" hidden><kbd>E</kbd>${icon('deal')}<span></span></button>
      <button type="button" id="visit-shop" class="visit-order" hidden><kbd>E</kbd>${icon('bag')}<span>Browse shop</span></button>
      <span id="shop-assistance-indicator" class="shop-assistance-indicator" hidden>Voice assistance available</span>
      <span id="real-shop-indicator" class="merchant-mark" hidden>Real shop</span>
      <button type="button" id="visit-maze" class="visit-order" hidden><kbd>E</kbd>${icon('leaf')}<span>Hedge maze</span></button>
      <span id="chair-notice" class="chair-notice" role="status" hidden></span>
      <button type="button" id="visit-challenge" class="visit-order" hidden></button>
      <button type="button" id="visit-watch-table" class="visit-order" hidden><kbd>E</kbd><span>Watch game</span></button>
      <button type="button" id="visit-terrace" class="visit-order" hidden><kbd>E</kbd><span>Play board game</span></button>
      <button type="button" id="visit-hide-seek" class="visit-order" hidden><kbd>E</kbd><span>City Hunter</span></button>
      <button type="button" id="visit-park-event" class="visit-order" hidden><kbd>E</kbd><span>Play park game</span></button>
      <button type="button" id="visit-pilolo-stick" class="visit-order" hidden><kbd>E</kbd><span>Pick up stick</span></button>
      <button type="button" id="visit-garden" class="visit-order" hidden><kbd>E</kbd>${icon('leaf')}<span>Start garden loop</span></button>
      <button type="button" id="visit-lift" class="visit-order" hidden><kbd>E</kbd>${icon('lift')}<span>Use the lift</span></button>
      <button type="button" id="visit-order" class="visit-order" hidden><kbd>E</kbd>${icon('bowl')}<span>Order at the counter</span></button>
    </div>
  </div>
  <footer id="visit-controls" class="visit-controls" hidden>
    <div id="visit-stick" class="visit-stick" role="group" aria-label="Move joystick">
      <i class="stick-guide" aria-hidden="true"></i><i id="stick-knob" aria-hidden="true"></i>
    </div>
  </footer>
  <div class="visit-move-tools" hidden><button id="visit-sit" type="button" class="visit-sound">Sit</button>
    </div>
  <button type="button" class="voice-talk-hold" id="voice-talk" aria-label="Hold to talk" aria-pressed="false" hidden><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5.5 10.5v1a6.5 6.5 0 0 0 13 0v-1M12 18v3.5m-3 0h6"/></svg></button>
  <dialog id="wall-fame-dialog" class="rec-dialog" data-board-game="fame" aria-labelledby="wall-fame-title"></dialog>
  <dialog id="nearby-voice-dialog" aria-label="Nearby voice"></dialog>
  <dialog id="friends-dialog" class="friends-dialog"></dialog>
  <button type="button" id="shop-voice-prompt" class="voice-service-button voice-service-primary voice-service-hud" aria-haspopup="dialog" hidden></button>
  <dialog id="shop-voice-dialog" class="voice-service-dialog" aria-labelledby="shop-voice-title"></dialog>
  <button type="button" class="maze-strip" id="maze-strip" aria-label="Maze progress" hidden><time></time><span></span></button>
  <div id="seek-blind" class="seek-blind" hidden><div><small>City Hunter</small><strong>Let them scatter</strong><span>Your hunt starts when the timer runs out.</span></div></div>
  <aside id="seek-hud" class="seek-hud" aria-label="City Hunter round" hidden></aside>
  <dialog id="seek-dialog" class="rec-dialog" aria-labelledby="seek-title"></dialog>
  <dialog id="park-event-dialog" class="rec-dialog" aria-labelledby="park-event-title"></dialog>
  <dialog id="table-watch-dialog" class="rec-dialog" aria-labelledby="watch-title"></dialog>
  <dialog id="terrace-dialog" class="rec-dialog" aria-labelledby="terrace-title"></dialog>
  <dialog id="park-maze-dialog" aria-labelledby="maze-title"></dialog>
  <dialog id="street-phone" aria-labelledby="street-phone-title"></dialog>
  <dialog class="district-dialog" id="district-atlas" aria-label="Neighborhood map"></dialog>
  <dialog class="district-dialog player-panel account-panel" id="room-invite-dialog" aria-labelledby="room-invite-title"></dialog>
  <dialog class="district-dialog" id="street-room" aria-label="Shared street"></dialog>
  <dialog class="district-dialog" id="shop-counter" aria-label="Shopping counter"></dialog>
  <dialog class="district-dialog" id="my-orders" aria-label="My orders"></dialog>
  <dialog class="district-dialog" id="player-setup" aria-labelledby="player-setup-title"></dialog>
  <dialog class="district-dialog" id="mall-lift-dialog" aria-label="Mall lift"></dialog>
  <dialog id="visit-ticket" class="visit-ticket" aria-labelledby="ticket-title"></dialog>
</main>`;

// Loading screen progress follows the three.js asset loaders.
const loader=(()=>{
  const root=document.querySelector('.visit-loader');
  const bar=root.querySelector('.loader-bar i'),step=root.querySelector('.loader-step');
  const place=root.querySelector('.loader-place');
  place.textContent=spawn.name;
  let floor=0,finished=false;
  const set=f=>{floor=Math.max(floor,f);bar.style.transform=`scaleX(${floor})`;};
  THREE.DefaultLoadingManager.onProgress=(_,loaded,total)=>{if(!finished)set(.08+.84*loaded/Math.max(total,1));};
  set(.04);
  return {
    step(text,f){step.textContent=text;set(f);},
    destination(text){place.textContent=text;},
    failed(){
      finished=true;
      root.setAttribute('role','alert');
      root.querySelector('.loader-voice').remove();
      root.querySelector('.loader-bar').remove();
      step.textContent='The city couldn’t load. Try reloading or use a browser with WebGL enabled.';
      for(const child of root.parentElement.children)if(child!==root)child.inert=true;
      const retry=document.createElement('button');
      retry.className='loader-retry';retry.textContent='Reload city';
      retry.onclick=()=>location.reload();step.after(retry);
      requestAnimationFrame(()=>retry.focus());
    },
    done(){
      if(!finished&&sharedStreet)cityVisit(()=>{
        const table=terrace.info();
        return [parkEvents.playingActivity(),table.solo||table.online?.phase==='playing'?table.selected:null,
          maze.info().phase==='running'?'maze':null,hideSeek.active()?'hunt':null,
          dining.seated?'dining':null,bikes.active()?'riding':null,friendsDialog.open?'friends':null,
          ...engagement.activities()];
      });
      finished=true;set(1);root.classList.add('is-done');setTimeout(()=>root.remove(),520);},
  };
})();

connectSoundSliders(app);
const launchVoice=document.querySelector('.loader-voice');
const canvas = document.querySelector('#visit-canvas');
const joystick = document.querySelector('#visit-stick');
const knob = document.querySelector('#stick-knob');
const dialog = document.querySelector('#visit-ticket');
const mapDialog = document.querySelector('#district-atlas');
const shopDialog = document.querySelector('#shop-counter');
const ordersDialog = document.querySelector('#my-orders');
const ordersButton = document.querySelector('#my-orders-button');
const setupDialog = document.querySelector('#player-setup');
const guideButton = document.querySelector('#play-guide-button');
const profileButton = document.querySelector('#player-profile-button');
const shopButton = document.querySelector('#visit-shop');
const shopAssistanceIndicator = document.querySelector('#shop-assistance-indicator');
const gardenButton = document.querySelector('#visit-garden');
const seekButton=document.querySelector('#visit-hide-seek');
const seekDialog=document.querySelector('#seek-dialog');
const parkEventButton = document.querySelector('#visit-park-event');
const parkEventDialog = document.querySelector('#park-event-dialog');
const fameDialog=document.querySelector('#wall-fame-dialog');
const piloloStickButton = document.querySelector('#visit-pilolo-stick');
const challengeButton = document.querySelector('#visit-challenge');
const chairNotice = document.querySelector('#chair-notice');
const nearbyAction=document.querySelector('#nearby-action');
const terraceButton = document.querySelector('#visit-terrace');
const terraceDialog = document.querySelector('#terrace-dialog');
const watchButton=document.querySelector('#visit-watch-table');
const watchDialog=document.querySelector('#table-watch-dialog');
const mazeButton = document.querySelector('#visit-maze');
const mazeDialog = document.querySelector('#park-maze-dialog');
const gamePageButton = visitParams.get('play') === '1' ? new Map([
  ['terrace-oware-a', terraceButton], ['terrace-ludo-a', terraceButton], ['terrace-chess-a', terraceButton],
  ['terrace-dame-a', parkEventButton], ['terrace-dominoes-a', parkEventButton],
  ['terrace-dots-a', parkEventButton],
  ['terrace-eight-ball-a', parkEventButton], ['park-mini-golf', parkEventButton], ['park-golf', parkEventButton],
  ...[...arcadeGames,...outdoorGames].map(({arrival})=>[arrival,parkEventButton]),
  ...Array.from({length:laneCount},(_,i)=>['park-bowling-'+(i+1),parkEventButton]),
  ['park-kart',parkEventButton], ['park-bowling',parkEventButton],
  ['park-pilolo', parkEventButton], ['market-hide-seek', seekButton],
  ['hedge-maze', mazeButton],
]).get(spawn.id) : null;
const liftButton = document.querySelector('#visit-lift');
const liftDialog = document.querySelector('#mall-lift-dialog');
const mapButton = document.querySelector('#atlas-button');
const emoteButton = document.querySelector('#emote-button');
const peopleDialog = document.querySelector('#street-room');
const peopleButton = document.querySelector('#people-button');
const roomInviteButton = document.querySelector('#room-invite-button');
const roomButton=document.querySelector('#visit-room');
const roomNameLabel=roomButton.querySelector('.visit-room-name');
const roomCodeBadge=roomButton.querySelector('.visit-room-code');
const roomCodeLabel=roomCodeBadge.querySelector('strong');
const presenceNotice=document.querySelector('.visit-presence');
let localAway=false;
function showPresence(state,who) {
  if(state==='nudge'){
    presenceNotice.hidden=false;
    presenceNotice.querySelector('span').textContent=who+' is nearby and wants to say hi.';
    const action=presenceNotice.querySelector('button');
    action.textContent='Wake up';
    action.onclick=()=>social.markActive();
    presenceNotice.animate([{transform:'translateY(6px)'},{transform:'translateY(0)'}],{duration:320});
    audio.feedback('invite');
    return;
  }
  localAway=state==='away'||state==='warning';
  roomButton.classList.toggle('is-away',localAway);
  presenceNotice.hidden=state!=='warning' && state!=='released';
  const rejoin=state==='released';
  if(presenceNotice.hidden)return;
  presenceNotice.querySelector('span').textContent=rejoin?'Your seat was freed while you were away.':'Still playing? Your seat will be released in one minute.';
  const action=presenceNotice.querySelector('button');
  action.textContent=rejoin?'Rejoin street':'Stay in room';
  action.onclick=rejoin?()=>social.joinPublic():()=>social.markActive();
}
const roomInviteDialog = document.querySelector('#room-invite-dialog');
const voiceDialog = document.querySelector('#nearby-voice-dialog');
const friendsDialog = document.querySelector('#friends-dialog');
const shopVoiceDialog=document.querySelector('#shop-voice-dialog');
const phoneDialog=document.querySelector('#street-phone');
const handsetQuick=document.querySelector('#handset-quick');
const voiceButton = document.querySelector('#nearby-voice');
const voiceTalkButton = document.querySelector('#voice-talk');
const voiceSpeaker = document.querySelector('#voice-speaker');
const sitButton = document.querySelector('#visit-sit');
const moveTools = document.querySelector('.visit-move-tools');
let assistant, gameAds,hostPlans;
let walked=0,sprintTaught=false;
document.addEventListener('close',event=>{
  if(event.target.matches?.('.city-offer')){
    resumeWalk();
  }
},true);
let liftControl, phone;
const openPanel = () => offerPanel() || (hostPlans?.open?hostPlans:null) || [dialog, mapDialog, shopDialog, ordersDialog, setupDialog, peopleDialog, roomInviteDialog, friendsDialog, voiceDialog, shopVoiceDialog, phoneDialog, liftDialog, mazeDialog, terraceDialog, watchDialog, parkEventDialog, seekDialog, fameDialog].find(panel => panel.open);
import {guideOpen} from './controller-guide.js';
const modalOpen = () => Boolean(guideOpen()||openPanel()||gameAds?.transitioning());
peopleButton.onclick = () => {
  if(liftControl?.busy())return;
  atlas.manual();
  resetInputs();
  peopleDialog.showModal();
};
peopleDialog.addEventListener('close', resumeWalk);
roomInviteDialog.addEventListener('close', resumeWalk);
friendsDialog.addEventListener('close', resumeWalk);
document.querySelector('#friends-button').onclick = () => {
  if (friendsDialog.open || (modalOpen() && !boardPanel()) || liftControl?.busy()) return;
  setHudMenu(false);
  atlas?.manual();
  resetInputs();
  openFriends(friendsDialog, { room:() => social.room?.() });
};
phoneDialog.addEventListener('close', resumeWalk);
function showRoomInvite(message) {
  if (!roomInviteDialog.open) {
    if (message?.error) { serviceNote.hidden = false; serviceNote.textContent = message.error; }
    return;
  }
  const close = h('button.player-secondary', { onclick: () => roomInviteDialog.close() }, 'Close');
  const room = social.room?.();
  const header = h('header.player-panel-header', h('h1', { id: 'room-invite-title' }, room?.name || 'Join a room'), close);
  if (room?.city) {
    const link=cityInviteLink(room.city.code,room.city.kind==='custom');
    const input=h('input',{type:'url',readOnly:true,value:link,'aria-label':'Room invite link'});
    const copy=h('button.district-primary',{type:'button',async onclick(){
      try {await navigator.clipboard.writeText(link);copy.textContent='Copied';}
      catch {input.focus();input.select();}
    }},'Copy invite');
    roomInviteDialog.replaceChildren(header,h('label.wardrobe-field','Room invite link',input),
      h('div.player-actions',copy,h('a.player-secondary',{href:new URL('.',location.href).href},'Return to lobby')));
    return;
  }
  const expiry = message?.expires ? new Date(message.expires).toLocaleTimeString('en-GB', { timeZone: selectedCity.timeZone, hour: '2-digit', minute: '2-digit' }) : '';
  const content = h('p', { role: 'status', hidden: !message }, message?.error || (expiry ? `One seat reserved until ${expiry} local time.` : 'Reserving a seat…'));
  const form=roomCodeForm((code, status, submit)=>{
    submit.disabled=true;
    status.textContent='Joining…';
    social.joinRoom(code, error=>{
      if(!error){roomInviteDialog.close();return;}
      audio.feedback('connection-error');
      status.textContent=error;
      submit.disabled=false;
    });
  });
  const publicCode = formatRoomCode(room?.code);
  const shareCurrent = publicCode ? h('div.room-code-card',
    h('div',h('small','Room code'),h('strong', publicCode)),
    h('button.player-secondary', { type:'button', onclick: async event => {
      const button=event.currentTarget;
      try { await navigator.clipboard.writeText(publicCode); button.textContent='Copied'; }
      catch { const selection=getSelection(); selection.selectAllChildren(button.previousElementSibling.lastElementChild); }
    } }, 'Copy code'),
    navigator.share ? h('button.player-secondary',{type:'button',onclick:async()=>{
      try { await navigator.share({title:'Join '+room.name,url:roomCodeLink(location.href,room.code)}); } catch {}
    }},'Share') : null) : null;
  const reserve=room ? h('button.player-secondary',{type:'button',onclick:()=>{
    showRoomInvite({waiting:true}); social.invite();
  }},'Reserve an invite link') : h('button.player-secondary',{type:'button',onclick:()=>{
    roomInviteDialog.close(); social.joinPublic();
  }},'Join the public street');
  roomInviteDialog.replaceChildren(header,...(shareCurrent ? [shareCurrent] : []),form,h('div.player-actions',reserve),content);
  if (!message?.ticket) return;
  const link = new URL(location.href);
  link.searchParams.delete('ohmygamePlaytest');
  const fragment = new URLSearchParams({ roomInvite: message.ticket });
  link.hash = fragment;
  const input = h('input', { type: 'url', 'aria-label': 'Room invite link', readOnly: true, value: link.href });
  const share = navigator.share ? h('button.player-secondary', { onclick: async () => {
    try { await navigator.share({ title: 'Join ' + (message.roomName || room?.name || 'TradeCity'), url: link.href }); } catch {}
  } }, 'Share') : null;
  const copy = h('button.district-primary', { onclick: async () => {
    try { await navigator.clipboard.writeText(link.href); content.textContent = 'Invite link copied.'; }
    catch { input.focus(); input.select(); }
  } }, 'Copy invite');
  roomInviteDialog.append(h('label.wardrobe-field', 'Room invite link', input), h('div.player-actions', share, copy));
}
roomInviteButton.onclick = () => {
  if (modalOpen()) return;
  setHudMenu(false);
  resetInputs();
  roomInviteDialog.showModal();
  showRoomInvite();
};
roomButton.onclick = roomInviteButton.onclick;
voiceDialog.addEventListener('close', resumeWalk);
function openVoicePanel() {
  if (voiceDialog.open || (modalOpen() && !boardPanel()) || liftControl?.busy()) return;
  setHudMenu(false);
  atlas?.manual();
  resetInputs();
  social.pushToTalk?.(false);
  voiceDialog.showModal();
  voiceDialog.querySelector('h2')?.focus({preventScroll:true});
  return true;
}
voiceButton.onclick = openVoicePanel;
voiceSpeaker.onclick = () => {
  if (openVoicePanel() && voiceSpeaker.dataset.player !== 'self') social.focusSpeaker?.(Number(voiceSpeaker.dataset.player));
};
let atlas;
function resumeWalk() { social.pushToTalk?.(false); resetInputs(); if (!modalOpen()) canvas.focus({preventScroll:true}); }
const exitButton = document.querySelector('#visit-exit');
exitButton.onclick = () => {
  const destination = new URL(homeUrl());
  destination.hash = '';
  location.assign(destination);
};
const orderStatus = document.querySelector('.visit-order-status');
const localTime = document.querySelector('.visit-clock');
const serviceNote = document.querySelector('.visit-service-note');
const fpsToggle = document.querySelector('#visit-fps-toggle');
const fpsCounter = document.querySelector('#visit-fps');
const fpsPreference = 'tradecity.show-fps';
let fpsStarted, fpsFrames = 0;
function resetFpsCounter() {
  fpsStarted = undefined;
  fpsFrames = 0;
  fpsCounter.textContent = '— FPS';
}
function setFpsCounter(show) {
  fpsToggle.setAttribute('aria-pressed', String(show));
  fpsToggle.querySelector('b').textContent = show ? 'On' : 'Off';
  fpsCounter.hidden = !show;
  resetFpsCounter();
}
try { setFpsCounter(localStorage.getItem(fpsPreference) === '1'); } catch {}
fpsToggle.onclick = () => {
  const show = fpsCounter.hidden;
  setFpsCounter(show);
  try { localStorage.setItem(fpsPreference, show ? '1' : '0'); } catch {}
};
document.addEventListener('visibilitychange',resetFpsCounter);
function countDrawnFrame(timestamp) {
  if (fpsCounter.hidden) return;
  fpsStarted ??= timestamp;
  const elapsed = timestamp - fpsStarted;
  if (elapsed >= 500) {
    const latency=social.latency?.();
    fpsCounter.textContent=Math.round(fpsFrames*1000/elapsed)+' FPS'+(latency==null?'':' · '+latency+' ms');
    const raceFps=parkEventDialog.querySelector('.race-fps');
    if(raceFps)raceFps.textContent=fpsCounter.textContent;
    fpsStarted = timestamp;
    fpsFrames = 0;
  }
  fpsFrames++;
}
let activeOrder, refreshingOrders = false;
async function updateActiveOrders() {
  if (document.hidden || refreshingOrders) return;
  refreshingOrders = true;
  try {
    const { orders } = await api('/orders/active');
    if(activeOrder?.code&&activeOrder.code===orders[0]?.code&&activeOrder.status!==orders[0].status&&
      ['ready','out_for_delivery'].includes(orders[0].status))audio.feedback('order-ready');
    activeOrder = orders[0];
    orderStatus.hidden = !activeOrder;
    if (activeOrder) orderStatus.textContent = activeOrder.count > 1 ? `${activeOrder.count} active orders` : SHOPPER_STATUS[activeOrder.status];
  } catch {} finally { refreshingOrders = false; }
}
orderStatus.onclick = () => openOrders(activeOrder?.count === 1 ? activeOrder.code : undefined);
ordersDialog.addEventListener('close', updateActiveOrders);
shopDialog.addEventListener('close', updateActiveOrders);
function renderService() {
  const unavailable = ['multiplayer', 'ordering'].find(key => !feature(key).enabled);
  serviceNote.hidden = !unavailable;
  serviceNote.textContent = unavailable ? feature(unavailable).message || (unavailable === 'ordering' ? 'New orders paused' : 'Shared street paused') : '';
}
onFeaturesChanged(renderService);
watchFeatures();
const shopHelp=shopVoice(shopVoiceDialog,document.querySelector('#shop-voice-prompt'),{
  room:()=>social.room?.()?.name,
  checkout:(store,items)=>retail.open({id:store.slot,real:store},{assistedBasket:items}),
  onStatus(store,state) {
    const shop=currentShop(player.x,player.z,player.y);
    if((state==='offered'||state==='active')&&shop?.real===store)assistant?.show(shop).catch(()=>{});
    else if(state!=='offered'&&state!=='active')assistant?.stop();
  },
});
const retail = createShopCounter(shopDialog,resumeWalk,openOrders,shopHelp,cue=>audio.feedback(cue));
const wooCounter = wooSandboxEnabled ? createWooSandbox(shopDialog,cue=>audio.feedback(cue)) : null;
const wooButton = document.querySelector('#woo-sandbox-button');
function openWooSandbox() {
  if (modalOpen() || liftControl?.busy()) return;
  setHudMenu(false);
  atlas.manual();
  resetInputs();
  wooCounter.open();
}
if (wooButton) {
  wooButton.onclick = openWooSandbox;
  shopDialog.addEventListener('close', wooCounter.close);
}
const myOrders = createMyOrders(ordersDialog, resumeWalk);
function openOrders(code, fromPayment = false) {
  if (modalOpen() || liftControl?.busy()) return;
  setHudMenu(false);
  atlas?.manual();
  resetInputs();
  myOrders.open(code, fromPayment);
}
ordersButton.onclick = () => openOrders();
guideButton.onclick = () => {
  if (modalOpen() || liftControl?.busy()) return;
  setHudMenu(false);
  atlas.manual();
  resetInputs();
  showPlayGuide(setupDialog, { online: sharedStreet });
};
setupDialog.addEventListener('close', resumeWalk);
document.querySelector('#controller-button').onclick=()=>{
  if(modalOpen())return;
  setHudMenu(false);resetInputs();showControllerSetup(setupDialog);
};
document.querySelector('#assistant-map').onclick=()=>{
  setHudMenu(false);mapButton.click();
};
// The item last agreed with a Market Lane trader goes straight into that stall's basket.
const engagement = createEngagement();
let dealItem;
function browse(productId,inspect=false) {
  const shop=currentShop(player.x,player.z,player.y), add=dealItem?.shop===shop?.id?dealItem.index:undefined; dealItem=undefined;
  if(shop && !modalOpen()) { resetInputs(); atlas.manual(); if(shop.mall||shop.centre)audio.cue('shop-door'); retail.open(shop,{add,productId,inspect,sample:shop.niche?displayIndex(shop,player.x,player.z):0}); if(shop.real&&!shop.real.woo)shopHelp.visit(shop.real); engagement.openCounter(shop.id); greetShopper(shop); }
}
let flagship;
const openShop=()=>{const bay=flagship?.near();browse(bay?.id,!!bay);};
shopButton.onclick=openShop;
mapButton.title='Map and place search';
mapButton.setAttribute('aria-label','Map and place search');
mapButton.onclick=()=>{if(!liftControl?.busy()){setHudMenu(false);audio.cue('map');atlas?.open(true);}};
liftButton.onclick=()=>{atlas?.manual();liftControl?.open();};
const orderButton = document.querySelector('#visit-order');
const hint = document.querySelector('#visit-hint');
const talkButton = document.querySelector('#visit-talk');
const speech = document.querySelector('#visit-speech');
function talk(name, id, ms=4800) {
  speech.innerHTML='<strong>'+name+'</strong><span>'+line(id)+'</span>';
  speechUntil=performance.now()+ms;
  audio.say(id);
}
let speechUntil = 0;
function vendor(){
  const fruit=world?.fruitPosition();
  if(fruit && Math.hypot(player.x-fruit.x,player.z-fruit.z)<1.45)return {id:'fruit',name:'Akosua · Fruit seller',label:'Greet the fruit seller',line:'akosua-hello'};
  if(Math.hypot(player.x+7.4,player.z-5.43)<1.38)return {id:'momo',name:"Abena · Cash Point",label:'Greet the mobile money agent',line:'abena-hello'};
  if(Math.hypot(player.x-7.75,player.z-6.6)<1.3)return {id:'fanmilk',name:'Yaw · Frozy',label:'Talk to the ice-cream seller',line:'yaw-hello'};
}
function speak() {
  const seller=vendor();
  if(seller){
    world.greetVendor(seller.id,player);
    const reply=progress.greet(seller.id);
    if(seller.id==='fanmilk')audio.cue('frozy-bell');
    talk(seller.name,reply??seller.line);updateHint();return;
  }
}
const locationLabel = document.querySelector('#visit-area');
const onlineLabel = document.querySelector('#visit-connection');
const controls = document.querySelector('#visit-controls');
const soundButton = document.querySelector('#visit-sound');
const hudActions=document.querySelector('.hud-actions'), hudMore=document.querySelector('.hud-more');
const hudMenu=document.querySelector('#hud-menu');
const hudRow=hudActions.querySelector('.hud-action-row');
const mobileActions=hudMenu.querySelector('.hud-mobile-actions');
const compactHud=matchMedia('(max-width: 700px), (pointer: coarse) and (max-height: 500px)');
function layoutHud() {
  hudActions.closest('.visit-hud').toggleAttribute('data-compact',compactHud.matches);
  if (compactHud.matches) mobileActions.append(mapButton,handsetQuick,emoteButton,exitButton);
  else {
    hudRow.prepend(handsetQuick);
    hudMore.before(emoteButton,mapButton,exitButton);
  }
}
layoutHud();
compactHud.addEventListener('change',layoutHud);
function setHudMenu(open) {
  hudMenu.hidden=!open;
  hudActions.classList.toggle('menu-open',open);
  hudMore.setAttribute('aria-expanded',String(open));
  if(open)resetInputs();
}
hudMore.addEventListener('click',()=>setHudMenu(hudMenu.hidden));
emoteButton.addEventListener('click',()=>{if(compactHud.matches)setHudMenu(false);});
hudMenu.addEventListener('click',e=>{if(e.target.closest('#people-button,#atlas-button'))setHudMenu(false);});
addEventListener('pointerdown',e=>{if(!e.target.closest?.('.hud-actions'))setHudMenu(false);},true);
hudActions.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !hudActions.classList.contains('menu-open')) return;
  event.preventDefault();
  event.stopPropagation();
  setHudMenu(false);
  hudMore.focus();
});
const audio = createVisitSound();
// Speech bubbles over people talking nearby (src/chatter.js decides who says what).
const sayLayer = document.querySelector('#say-layer');
const bubbles = [...Array(4)].map(() => { const b = document.createElement('div'); b.className = 'say-bubble'; b.hidden = true; sayLayer.append(b); return b; });
const headPoint = new THREE.Vector3(), speakerPoint = new THREE.Vector3();
const bubbleButton = document.querySelector('#visit-speech-bubbles');
const bubblePreference = 'tradecity.npc-speech-bubbles';
function showSpeechBubbles(on) {
  sayLayer.hidden = !on;
  bubbleButton.setAttribute('aria-pressed', String(on));
  bubbleButton.lastElementChild.textContent = on ? 'On' : 'Off';
}
try { showSpeechBubbles(localStorage.getItem(bubblePreference) !== 'off'); } catch {}
bubbleButton.onclick = () => {
  const on = sayLayer.hidden;
  showSpeechBubbles(on);
  try { localStorage.setItem(bubblePreference, on ? 'on' : 'off'); } catch {}
};
// Who can hear whom: both outdoors, or both inside the same business.
const sameRoom = (x, z, y = player.y) => Math.abs(y - player.y) < 2.5 &&
  (businessAt(x, z)?.id ?? null) === (businessAt(player.x, player.z)?.id ?? null);
// Talking to anyone on Junction Road: walk up, press T (or tap), pick replies with 1–4.
const convoBox = document.querySelector('#visit-convo');
const chatButton = document.querySelector('#visit-chat');
convoBox.querySelector('.convo-close').onclick=()=>endConvo(true);
// "Browse" + "Efe’s cotton prints": one line on a computer; on a phone the name drops to its
// own smaller line so two actions fit side by side.
function actionLabel(button, verb, name) {
  const span = button.lastElementChild;
  if (span.textContent === verb + ' ' + name) return;
  const b = document.createElement('b'), small = document.createElement('small');
  b.textContent = verb; small.textContent = name;
  span.replaceChildren(b, ' ', small);
}
let convo = null, talkTarget = null, convoTimer = 0;
function nearestTalker() {
  let best = null, reach = 3.3;
  for (const t of world?.talkers?.people() ?? []) {
    if(!['clerk','trader','starter','attendant'].includes(t.who))continue;
    const d = Math.hypot(t.p.x - player.x, t.p.z - player.z);
    // Clerks stand behind counters and traders behind their mats, so they're heard from further.
    if (d < (t.who === 'trader' ? 3.3 : t.who === 'clerk' || t.who === 'busker' ? 2.4 : 1.9) && d < reach && sameRoom(t.p.x, t.p.z, t.p.y)) { reach = d; best = t; }
  }
  return best;
}
function startConvo(who = talkTarget) {
  if (!who || convo || modalOpen()) return;
  world.talkers.engage(who.id);
  resetInputs();
  convo = { who };
  if(who.id==='park-golf-starter'){
    const line=world.courseLife.windTip();
    showNode({say:line,replies:[{text:'How should I play Pond Crossing?',next:()=>({say:'Play short of the pond with an iron, or take enough club to carry the far bank. Sand plays best with a wedge.',replies:[],end:true})},{text:'Thanks, Kojo',next:()=>null}]});return;
  }
  showNode(conversation({
    who: who.who, id: who.id, name: who.name, shop: who.shop, at: { x: who.p.x, y: who.p.y, z: who.p.z }, hour: gameHour,
    pick: world.speech.pick, lastBought: progress.lastBought,
    point: (x, z) => world.talkers.point(who.id, x, z),
    route: id => atlas?.routeTo(id),
    browse: productId => { if (currentShop(player.x, player.z, player.y)?.id !== who.shop?.id) return false; endConvo(); browse(productId); return true; },
    // A price agreed at a Market Lane stall: it holds in the stall's basket, with that item added.
    // Fiifi the busker: what he's playing, the next song, and a tip into his guitar case.
    playing: () => world.busker.style(),
    song: () => world.busker.next(),
    tip: amount => { if (!progress.purchase('Fiifi the busker', amount, [{ name: 'Tip', qty: 1 }])) return false; world.busker.tipped(); return true; },
    deal: (index, price) => { retail.deal(who.shop.id, index, price); dealItem = { shop: who.shop.id, index }; },
  }));
}
function conversationProduct(shop, offered) {
  if(!shop||offered===undefined)return null;
  const brand=accraBrands[shop.id];
  const sample=brand?.catalog.find(product=>product.id===offered||product.name===offered);
  const vendor=shop.real?.products.find(product=>product.id===offered||product.name===offered);
  const src=sample?.images?.[0]??sample?.photo;
  if(vendor?.photo)return {name:vendor.name,image:vendor.photo};
  return src?{name:sample.name,image:catalogThumbnail(src)}:null;
}
function showNode(node) {
  clearTimeout(convoTimer);
  if (!node || !convo) return endConvo();
  const { who } = convo;
  convo.node = node;
  const cast = node.cast ?? (who.who === 'busker' ? 'fiifi' : who.who === 'trader' ? (who.shop.id === 'cotton-mat' ? 'traderM' : 'traderF')
    : who.who === 'clerk' ? 'staff' : 'crowd1');
  world.speech.say(who.person, node.say, { voice: who.voice, cast, rate: who.pitch ?? 1 });
  convoBox.querySelector('strong').textContent = who.name;
  convoBox.querySelector('p').textContent = node.say;
  const product=conversationProduct(who.shop,node.product);
  const card=convoBox.querySelector('.convo-product');
  card.replaceChildren(...(product?[h('img',{src:product.image,alt:''}),h('span',product.name)]:[]));
  card.hidden=!product;
  const replies = convoBox.querySelector('.convo-replies');
  replies.replaceChildren(...node.replies.map((reply, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = `<kbd>${i + 1}</kbd><span></span>`;
    button.lastElementChild.textContent = reply.text;
    const option=conversationProduct(who.shop,reply.product);
    if(option)button.prepend(h('img',{src:option.image,alt:''}));
    button.onclick = () => choose(i);
    return button;
  }));
  convoBox.hidden = false;
  if (node.end) convoTimer = setTimeout(endConvo, 2600);
}
function choose(i) {
  const reply = convo?.node.replies[i];
  if (reply) showNode(reply.next());
}
function endConvo(dismissed = false) {
  clearTimeout(convoTimer);
  if (!convo) return;
  world.talkers.release(convo.who.id);
  if(dismissed){world.speech.stop(convo.who.person);audio.interruptSpeech(convo.who.p);}
  convo = null;
  convoBox.hidden = true;
  canvas.focus({ preventScroll: true });
}
chatButton.addEventListener('click', () => startConvo());
const advertiseButton=h('button.street-ad-invite',{type:'button',hidden:true},'Advertise here');
document.body.append(advertiseButton);
let nextBoardCheck=0;
function updateBoardInvite(now){
  if(now<nextBoardCheck)return;
  nextBoardCheck=now+500;
  const board=!modalOpen()&&!seated&&!hideSeek.active()&&!inRoom()&&measuredBoards.find(b=>
    Math.hypot(player.x-b.x,player.z-b.z)<8&&
    ((player.x-b.x)*Math.sin(b.angle??0)+(player.z-b.z)*Math.cos(b.angle??(b.face>0?0:Math.PI)))>0);
  advertiseButton.hidden=!board;
  if(board)advertiseButton.onclick=()=>advertise(board);
}
function updateTalkers() {
  // Walking away ends the conversation.
  if (convo && Math.hypot(convo.who.p.x - player.x, convo.who.p.z - player.z) > 3.4) endConvo();
  talkTarget = convo || modalOpen() || liftControl?.busy() ? null : nearestTalker();
  chatButton.hidden = !talkTarget;
  if (talkTarget) {
    actionLabel(chatButton, 'Talk to', talkTarget.name);
  }
}
function drawBubbles(camera) {
  const lines = world.speech.active().filter(line => {
    if (!line.person.group.visible || line.person === convo?.who.person) return false;
    const p = line.person.group.position;
    line.distance = Math.hypot(p.x - player.x, p.z - player.z);
    return line.distance < 13 && sameRoom(p.x, p.z, p.y);
  }).sort((a, b) => a.distance - b.distance).slice(0, 3);
  const width = canvas.clientWidth, height = canvas.clientHeight, now = world.speech.now();
  bubbles.forEach((bubble, i) => {
    const line = lines[i];
    if (line) {
      line.head.getWorldPosition(headPoint);
      headPoint.y += .36;
      speakerPoint.copy(headPoint).project(camera);
      if (speakerPoint.z < 1 && Math.abs(speakerPoint.x) < 1.1 && Math.abs(speakerPoint.y) < 1.1) {
        if (bubble.dataset.id !== line.id) { bubble.dataset.id = line.id; bubble.textContent = line.text; }
        const x = (speakerPoint.x + 1) / 2 * width, y = (1 - speakerPoint.y) / 2 * height;
        const age = now - line.start, left = line.until - now;
        bubble.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%) scale(${(1 - .12 * Math.min(1, line.distance / 13)).toFixed(3)})`;
        bubble.style.opacity = Math.min(1, age / .15, left / .3).toFixed(2);
        bubble.classList.toggle('far', line.distance > 7);
        bubble.hidden = false;
        return;
      }
    }
    if (!bubble.hidden) { bubble.hidden = true; bubble.dataset.id = ''; }
  });
}
const keys = new Set();
const moveKeys = new Set(['w', 's', 'a', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift']);
const stick = { x: 0, y: 0, id: null, sprint: false };
const player = { x: spawn.x, y: spawn.y ?? 0, z: spawn.z, yaw: spawn.yaw, pitch: spawn.pitch, facing: spawn.yaw, vx: 0, vz: 0 };
let physics,securityCrew;
let capsule, seated, transitionSeat, jumpRequested = false, bikes;
const bikePrompt=document.createElement('span');
let boardWorld, gamesAudio, chairOffers = [], chairSitters = [], localId, pendingPractice, chairTimer, watchTarget, liveTables = [];
const placements=parkGameTables.flatMap(table=>Array.from({length:table.seats},(_,index)=>parkGamePlace(table.tableId,index)));
function showChairNotice(text) {
  chairNotice.textContent=text;
  chairNotice.hidden=false;
  clearTimeout(chairTimer);
  chairTimer=setTimeout(()=>{chairNotice.hidden=true;},3600);
}
function nearbySeat() {
  let nearest, distance = .92;
  for (const seat of world?.seats ?? []) {
    const reach = Math.hypot(player.x - seat.x, player.z - seat.z);
    if (reach < distance && (seat.place==null||!dining.taken(seat.place)) && Math.abs(player.y - seat.y) < .2 && !social.seatTaken?.(seat) && !world.parkSeatTaken(seat)) {
      const placement=placements.find(spot=>Math.hypot(spot.x-seat.x,spot.z-seat.z)<.02);
      if(placement?.index>1)continue;
      nearest=placement??seat;
      distance=reach;
    }
  }
  return nearest;
}
function startSeating(spot, kind) {
  if(!capsule || !spot || liftControl?.busy() || hideSeek.active())return false;
  const current = transitionSeat?.spot ?? seated?.spot;
  if(current && transitionSeat?.phase!=='stand' && Math.hypot(current.x-spot.x,current.z-spot.z)<.02){
    if(seated)seated.kind=kind;
    if(transitionSeat)transitionSeat.kind=kind;
    return true;
  }
  if(seated){
    if(seated.spot.place!=null)dining.leave();
    const exit=seated.exit;
    Object.assign(player,{x:exit[0],y:exit[1],z:exit[2],pose:0});
    capsule.place(...exit);
    seated=null;
  }
  atlas?.cancel();
  resetInputs();
  player.crouched=false;
  groundCrouch(false,true);
  player.vx=player.vz=0;
  jumpRequested=false;
  player.windup=0;
  const from = [player.x,player.z];
  const length=path=>path.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-path[i][0],p[1]-path[i][1]),0);
  const paths=spot.approaches?.map(point=>world.findRoute(from,{point},true)).filter(path=>path.length>1);
  const path=spot.place!=null?dining.route(spot):paths?.sort((a,b)=>length(a)-length(b))[0]?.slice(1)??[];
  transitionSeat={spot,kind,path,elapsed:0,phase:path.length?'walk':'turn',exit:[player.x,player.y,player.z]};
  return true;
}
function toggleSeat() {
  if (!world || modalOpen() || liftControl?.busy() || transitionSeat) return;
  if (bikes?.active()) { bikes.dismount(); return; }
  if (seated) { standUp(); return; }
  if (!player.grounded || Math.hypot(player.vx, player.vz) > .5) return;
  const seat = nearbySeat();
  if (!seat) return;
  if(seat.place!=null)return dining.sitAt(supperPlaces[seat.place]);
  if(seat.tableId && social.chairs?.()){
    social.chairAction({t:'chair-sit',table:seat.tableId,index:seat.index});
  } else startSeating(seat,'casual');
}
function standUp(release=true,reason='') {
  const current = seated ?? transitionSeat;
  if(!current || current.phase==='stand')return;
  if(current.spot.place!=null)dining.leave();
  if(release && current.spot.tableId){
    social.chairAction?.({t:'chair-leave'});
    terrace.leave(reason);
    parkEvents.leaveTable(reason);
    boardWorld?.practice(null,false);
  }
  if(!seated){transitionSeat=null;player.pose=0;return;}
  seated=null;
  transitionSeat={...current,phase:'stand',elapsed:0,origin:[player.x,player.y,player.z]};
  player.pose=0;
}
function tickSeat(dt) {
  const step=transitionSeat;
  const {spot}=step;
  step.elapsed+=dt;
  if(step.phase==='walk'){
    const [tx,tz]=step.path[0];
    const dx=tx-player.x,dz=tz-player.z,remaining=Math.hypot(dx,dz);
    if(remaining<.11){
      step.path.shift();
      if(!step.path.length){
        step.phase='turn';step.elapsed=0;
        step.exit=[player.x,player.y,player.z];
      }
      return 0;
    }
    const heading=Math.atan2(dx,-dz);
    player.facing+=clamp(angleDelta(heading,player.facing),-7*dt,7*dt);
    player.yaw+=angleDelta(heading,player.yaw)*Math.min(1,dt*4);
    const speed=Math.min(2.2,remaining/dt);
    const motion = capsule.move(speed*dx/remaining,speed*dz/remaining);
    const moved = Math.hypot(player.x-motion.x,player.z-motion.z);
    Object.assign(player,{x:motion.x,y:motion.y,z:motion.z});
    // The capsule can catch on a floor seam for a single frame; only a stall that lasts gives up.
    step.stalled=moved<.002?(step.stalled??0)+dt:0;
    if(step.elapsed>6.5 || step.stalled>.25 && step.elapsed>1){
      if(Math.hypot(player.x-spot.x,player.z-spot.z)>.88){
        const reason='The chair is blocked. Try from the other side.';
        standUp(true,reason);
        showChairNotice(reason);
      }else {step.phase='turn';step.elapsed=0;step.exit=[player.x,player.y,player.z];}
    }
    return moved;
  }
  if(step.phase==='turn'){
    player.facing+=clamp(angleDelta(spot.facing,player.facing),-8*dt,8*dt);
    player.yaw+=angleDelta(spot.facing,player.yaw)*Math.min(1,dt*7);
    if(Math.abs(angleDelta(spot.facing,player.facing))<.055){
      player.facing=spot.facing;
      step.phase='sit';step.elapsed=0;step.origin=[player.x,player.y,player.z];
      player.pose=1;
    }
    return 0;
  }
  if(step.phase==='sit')player.yaw+=angleDelta(spot.facing,player.yaw)*Math.min(1,dt*7);
  const standing=step.phase==='stand', t=Math.min(1,step.elapsed/(standing?.45:.49));
  const blend=t*t*(3-2*t);
  const target=standing?step.exit:[spot.x,spot.y,spot.z];
  player.x=lerp(step.origin[0],target[0],blend);
  player.y=lerp(step.origin[1],target[1],blend);
  player.z=lerp(step.origin[2],target[2],blend);
  if(t===1){
    seated=standing?null:{spot,kind:step.kind,exit:step.exit};
    if(standing)capsule.place(...target);
    transitionSeat=null;
  }
  return 0;
}

const boardPanel=()=>watchDialog.open||terraceDialog.open||(parkEventDialog.open&&(isParkTableEvent(parkEventDialog.dataset.boardGame)||['golf','mini-golf'].includes(parkEventDialog.dataset.boardGame)));
const boardControls=()=>{
  const voice=h('button.rec-control.rec-board-voice',{type:'button',onclick:openVoicePanel,'aria-haspopup':'dialog','aria-controls':'nearby-voice-dialog'});
  iconButton(voice,'waves','Nearby voice settings');
  const mic=h('button.rec-control.rec-board-mic',{type:'button',hidden:true,'aria-label':'Talk at the table'},uiIcon('mic'));
  return h('div.rec-voice-tools',voice,mic,
    h('span.rec-watcher-count',{hidden:true}),h('span.rec-table-caption',{role:'status',hidden:true}));
};
function refreshBoardVoice() {
  for(const panel of [terraceDialog,parkEventDialog,watchDialog]){
    if(!panel.open)continue;
    const option=panel.querySelector('.rec-board-voice');
    const mic=panel.querySelector('.rec-board-mic');
    const status=social.voice?.();
    const speakers=status?.talkerNames??[];
    const voiceState=speakers.length?'speaking':status?.listening?'on':'off';
    if(option){
      option.dataset.voiceState=voiceState;
      iconButton(option,'waves',speakers.length?speakers[0]+' speaking · Nearby voice settings':
        'Nearby voice settings · '+(status?.listening?'On':'Off'));
    }
    const count=panel.querySelector('.rec-watcher-count');
    const table=panel===watchDialog?tableWatch.table():seated?.spot.tableId;
    const viewers=liveTables.find(game=>game.table===table)?.viewers??0;
    if(count){
      count.hidden=!viewers;
      const label=viewers+' watching';
      if(count.textContent!==label)count.textContent=label;
    }
    const caption=panel.querySelector('.rec-table-caption');
    const crowdLine=world?.parkAudienceCaption();
    const currentTable=panel===watchDialog?tableWatch.table():panel===parkEventDialog?parkEvents.info().active?.table??seated?.spot.tableId:seated?.spot.tableId;
    const line=(panel===watchDialog?null:boardWorld?.caption(currentTable))??(crowdLine?.table===currentTable?crowdLine:null);
    if(caption){
      const words=line&&!sayLayer.hidden?line.name+' · '+line.line:'';
      if(caption.textContent!==words)caption.textContent=words;
      caption.hidden=!words;
    }
    if(!mic)continue;
    mic.hidden=!status?.mic || !status.listening;
    const prompt=['tap','open'].includes(status?.mode)?(status.unmuted?'Mute mic':'Unmute mic'):'Hold to talk';
    iconButton(mic,['tap','open'].includes(status?.mode)&&!status.unmuted?'muted':'mic',prompt);
    mic.setAttribute('aria-pressed',String(Boolean(status?.unmuted)));
    if(!mic.dataset.ready&&social.bindTalk){
      social.bindTalk(mic);
      mic.dataset.ready='true';
    }
  }
}
function chairMessage(message, me) {
  localId=me;
  if(message.t==='chair-verdict'){receiveVerdict(message,me);return;}
  if(message.t==='chair-escort'){securityCrew?.witness(message);return;}
  if(me===null){securityCrew?.reset();resetVenue();}
  if(message.t==='chair-pieces'){boardWorld?.pieces.receive(message);return;}
  if(me===null)boardWorld?.pieces.reset();
  if(message.t.startsWith('chair-watch-')){tableWatch.receive(message);return;}
  if(message.t==='chair-audio'){gamesAudio?.board(message.table,message.effect,message.reaction,message.delay);return;}
  if(message.t==='chair-note'){
    if(pendingPractice)terrace.receive({t:'table-note',reason:message.reason});
    pendingPractice=null;
    showChairNotice(message.reason);
    const panel=openPanel();
    if(panel?.matches('.rec-dialog')){
      const status=panel.querySelector('.rec-footer [role="status"]');
      if(status)status.textContent=message.reason;
    }
  }else if(message.t==='chair-seated'){
    const {table,index,practice}=message;
    if(practice && pendingPractice?.table!==table){social.chairAction?.({t:'chair-leave'});return;}
    if(!startSeating(parkGamePlace(table,index),practice?'practice':'casual')){
      social.chairAction?.({t:'chair-leave'});
      pendingPractice=null;
      return;
    }
    if(practice){const pending=pendingPractice;pendingPractice=null;pending.start();}
  }else if(message.t==='chair-world'){
    chairOffers=message.challenges.filter(offer=>offer.to===undefined||offer.to===me||offer.by===me);
    chairSitters=message.seats??[];
    liveTables=message.games.filter(game=>game.live);
    if(me===null)tableWatch.disconnect();
    boardWorld?.sync(message.games,chairOffers,me);
    for(const game of message.games){
      const position=game.positions.find(([id])=>id===me);
      // Pool has no chairs: the 8-ball view walks each player to the cue ball instead.
      if(parkGameTables.find(table=>table.tableId===game.table)?.id==='eight-ball')continue;
      if(position && !securityCrew?.active() && seated?.kind!=='practice' && transitionSeat?.kind!=='practice'){
        startSeating(parkGamePlace(game.table,position[1]),game.practice?'practice':'match');
        break;
      }
    }
  }
}
const practice={
  online(table,game,difficulty,minutes,region){
    if(!social.chairs?.())return false;
    pendingPractice={table,start:()=>social.sendActivity?.({t:'table-practice',table,game,difficulty,minutes,region})};
    if(!social.chairAction({t:'chair-practice',table,index:0})){
      pendingPractice=null;return false;
    }
    return true;
  },
  start(table,start){
    if(startSeating(parkGamePlace(table,0),'offline')){
      boardWorld?.practice(table,true);
      start();
    }
  },
  end(){
    pendingPractice=null;
    social.chairAction?.({t:'chair-leave'});
    boardWorld?.practice(null,false);
    standUp(false);
  },
};

function tableCue(table,cue,seat) { boardWorld?.say(table,cue,seat); }
function updateChallenge() {
  const spot=seated?.spot;
  const near=chairOffers.find(offer=>offer.table===spot?.tableId&&offer.by!==localId)??chairOffers.find(offer=>placements.some(p=>p.tableId===offer.table&&Math.hypot(p.x-player.x,p.z-player.z)<2.1));
  const here=near?.table===spot?.tableId?near:null;
  const own=here?.by===localId;
  const enabled=Boolean(social.chairs?.() && seated?.kind==='casual' && spot?.tableId);
  challengeButton.hidden=!enabled&&!near;
  challengeButton.disabled=!enabled;
  const opposite=chairSitters.find(other=>other.table===spot?.tableId&&other.id!==localId);
  const label=enabled?(own?'Cancel challenge':here?'Play '+here.name:opposite?'Challenge '+opposite.name:'Find an opponent'):near?'Sit to play '+near.name:'';
  if(challengeButton.textContent!==label)challengeButton.textContent=label;
  challengeButton.dataset.controller=gamepad.glyph('talk')??'';
  challengeButton.onclick=enabled?()=>social.chairAction({t:own?'chair-cancel':here?'chair-accept':'chair-offer',
    table:spot.tableId,index:spot.index,from:here?.by,to:opposite?.id}):null;
}
function boardAction(){
  if(dining.visible||dining.seated)return null;
  if(fameWall.near()&&!seated)return {
    point:{x:wallOfFamePlace.look[0],z:wallOfFamePlace.look[1]+.31},y:.56,label:'Wall of Fame',
    run:fameWall.open,source:fameDialog,
  };
  if(watchTarget&&!watchButton.hidden)return {
    point:watchTarget,y:1.40,label:'Watch '+watchTarget.name,run:()=>watchButton.click(),source:watchButton,
  };
  if(bikes?.active())return {point:player,y:1.25,label:'Get off',run:()=>bikes.dismount(),source:bikePrompt};
  // Not player.grounded: it flickers for a step on pavement seams. near() checks you're level with the bike.
  const bike=!seated&&!player.crouched&&!hideSeek.active()?bikes?.near():null;
  if(bike){
    const item=vehicleOffer(bike.type);
    return {point:bike,y:1.05,label:bike.item?'Ride '+item.name:'View '+item.name+' · '+item.cost,
      run:()=>{
        if(modalOpen()||transitionSeat)return;
        if(!bike.item){openWardrobe?.(item.id);return;}
        atlas?.manual();bikes.mount(world.player,bike);
      },source:bikePrompt};
  }
  const close=nearbySeat();
  // At a game table, E always opens the game (starting a match walks you to your chair), so it
  // doesn't depend on whether you happened to stop next to a chair. The HUD's Sit still sits.
  const gameTable=close?.tableId && (!terraceButton.hidden || !parkEventButton.hidden);
  if(!seated && close && player.grounded && !gameTable)return {point:close,y:.84,label:'Sit',run:toggleSeat,source:sitButton};
  const seat=seated?.spot;
  if(seat?.tableId && !challengeButton.hidden && !challengeButton.disabled){
    const table=parkGameTables.find(table=>table.tableId===seat.tableId);
    return {point:table,y:1.45,label:challengeButton.textContent,run:()=>challengeButton.click(),source:challengeButton};
  }
  const choice=!terraceButton.hidden?terraceButton:!parkEventButton.hidden?parkEventButton:null;
  if(!choice || choice===parkEventButton && !Object.entries(parkGameEvents).some(([id,event])=>isParkTableEvent(id)&&choice.lastElementChild.textContent.endsWith(event.name)))return null;
  const table=parkGameTables.filter(table=>!seat?.tableId || table.tableId===seat.tableId)
    .sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z))[0];
  if(table)return {point:table,y:1.18,label:choice.lastElementChild.textContent,run:()=>choice.click(),source:choice};
  return null;
}
const actionPoint=new THREE.Vector3(), actionRay=new THREE.Ray(), actionHit=new THREE.Vector3();
let anchoredAction, activeAction;
function positionAction(){
  const action=modalOpen()||transitionSeat||hideSeek.active()||!hudMenu.hidden?null:activeAction;
  let visible=false, screenY=0;
  if(action){
    actionPoint.set(action.point.x,(action.point.y??0)+action.y,action.point.z);
    actionRay.origin.copy(camera.position);
    actionRay.direction.copy(actionPoint).sub(camera.position).normalize();
    const distance=actionPoint.distanceTo(camera.position);
    const blocked=world.walls.some(box=>actionRay.intersectBox(box,actionHit)&&actionHit.distanceTo(camera.position)<distance-.28);
    actionPoint.project(camera);
    visible=!blocked && actionPoint.z<1 && Math.abs(actionPoint.x)<.77 && Math.abs(actionPoint.y)<.84;
    screenY=(1-actionPoint.y)*50;
  }
  if(anchoredAction!== (visible?action.source:null)){
    if(anchoredAction)delete anchoredAction.dataset.anchored;
    anchoredAction=visible?action.source:null;
    if(anchoredAction)anchoredAction.dataset.anchored='true';
  }
  nearbyAction.hidden=!visible;
  if(!visible)return;
  const glyph=gamepad.glyph('confirm') ?? (mobile()?'':'E');
  const key=nearbyAction.firstElementChild, text=nearbyAction.lastElementChild;
  key.hidden=!glyph;
  if(key.textContent!==glyph)key.textContent=glyph;
  if(text.textContent!==action.label)text.textContent=action.label;
  placeAction(action,(actionPoint.x+1)*50,screenY);
  nearbyAction.onclick=action.run;
}
// The prompt never covers the player or the controls. It stays on its object (with a stem down to it)
// when that's clear; otherwise it moves under the player's feet, beside them, or above their head.
const promptAvoid='.visit-hud,.minimap,#visit-stick,#visit-actions,#visit-speech,#visit-hint,#visit-convo,#visit-sit,#visit-challenge';
let promptObstacles=[], obstaclesRead=0, promptSlot=null, promptFor=null;
const figurePoint=new THREE.Vector3(), cameraRight=new THREE.Vector3();
function playerFigure(width,height){
  const y=player.y??0, onBike=bikes?.active();
  cameraRight.setFromMatrixColumn(camera.matrixWorld,0);
  // Feet and head, a shoulder's width either side; on a bike also both wheels on the ground.
  const spots=[[0,0],[0,onBike?1.95:1.85]];
  if(onBike)spots.push([.95,0],[-.95,0]);
  const xs=[],ys=[];
  for(const [along,up] of spots)for(const side of [-.42,.42]){
    figurePoint.set(player.x+cameraRight.x*side+Math.sin(player.facing)*along,y+up,
      player.z+cameraRight.z*side-Math.cos(player.facing)*along).project(camera);
    xs.push((figurePoint.x+1)/2*width);ys.push((1-figurePoint.y)/2*height);
  }
  return {left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)};
}
function placeAction(action,xPercent,yPercent){
  const frame=nearbyAction.offsetParent??document.body, width=frame.clientWidth, height=frame.clientHeight;
  const now=performance.now();
  if(now-obstaclesRead>250){
    obstaclesRead=now;
    promptObstacles=[...document.querySelectorAll(promptAvoid)].map(element=>element.getBoundingClientRect())
      .filter(box=>box.width>0&&box.height>0);
  }
  if(promptFor!==action.label){promptFor=action.label;promptSlot=null;}
  const w=nearbyAction.offsetWidth, h=nearbyAction.offsetHeight, gap=10, edge=6;
  const figure=playerFigure(width,height);
  const box=(x,bottom)=>({x,bottom,left:x-w/2,right:x+w/2,top:bottom-h});
  const meets=(a,b)=>a.left<b.right+edge&&a.right>b.left-edge&&a.top<b.bottom+edge&&a.bottom>b.top-edge;
  const clear=a=>a.left>=edge&&a.right<=width-edge&&a.top>=edge&&a.bottom<=height-edge&&
    !meets(a,figure)&&!promptObstacles.some(b=>meets(a,b));
  const anchorX=xPercent*width/100, anchorY=yPercent*height/100, cap=(mobile()?.66:.71)*height;
  const middle=(figure.left+figure.right)/2, waist=(figure.top+figure.bottom)/2+h/2;
  const toward=anchorX<middle?-1:1;
  const sideways=direction=>box(direction<0?figure.left-gap-w/2:figure.right+gap+w/2,waist);
  const options=[
    action.point===player?null:Object.assign(box(anchorX,Math.min(cap,anchorY)),{slot:'object'}),
    Object.assign(box(middle,figure.bottom+gap+h),{slot:'below'}),
    Object.assign(sideways(toward),{slot:toward<0?'left':'right'}),
    Object.assign(sideways(-toward),{slot:toward<0?'right':'left'}),
    Object.assign(box(middle,figure.top-gap),{slot:'above'}),
  ].filter(Boolean);
  // Keep the last spot while it stays clear, so the prompt doesn't hop about as you move.
  const kept=options.find(option=>option.slot===promptSlot);
  const chosen=(kept&&clear(kept)?kept:options.find(clear))??options.at(-1);
  promptSlot=chosen.slot;
  const onObject=chosen.slot==='object';
  nearbyAction.style.left=chosen.x+'px';
  nearbyAction.style.top=chosen.bottom+'px';
  nearbyAction.style.setProperty('--action-stem',onObject?Math.min(44,Math.max(0,anchorY-cap))+'px':'0px');
  nearbyAction.toggleAttribute('data-free',!onObject);
}
function requestJump() {
  if (!world || modalOpen() || liftControl?.busy() || bikes?.active()) return;
  if (seated) { standUp(); return; }
  atlas.manual();
  jumpRequested = true;
}
sitButton.onclick = toggleSeat;

const gardenWalk=createGardenWalk(gardenButton,player,()=>{
  atlas?.cancel();
  resetInputs();
  canvas.focus({preventScroll:true});
});
const maze=createMazeUI({button:mazeButton,dialog:mazeDialog,strip:document.querySelector('#maze-strip'),player,
  send:message=>social.sendMaze?.(message),room:()=>social.room?.(),
  onOpen:()=>{atlas?.manual();resetInputs();endConvo(true);},onClose:resumeWalk,canOpen:()=>!modalOpen(),resultMusic:audio.resultMusic,cue:audio.feedback});
const openRecreation=()=>{atlas?.manual();resetInputs();endConvo(true);};
const fameWall=createFameWall({dialog:fameDialog,player,send:message=>social.sendActivity?.(message),
  canOpen:()=>!modalOpen(),onOpen:openRecreation,onClose:resumeWalk});
const tableWatch=createTableWatchUI({seedSound:audio.oware,dialog:watchDialog,controls:boardControls,onOpen:openRecreation,onClose:resumeWalk,
  send:message=>social.chairAction?.(message)});
watchButton.onclick=()=>{if(watchTarget&&!modalOpen())tableWatch.open(watchTarget.tableId);};
function watchMatch(dialog,table){
  dialog.close();
  tableWatch.open(table);
}
function localPieces(table,state){boardWorld?.pieces.receive({table,state});}
const terrace=createTerraceUI({localPieces,watchMatch,seedSound:audio.oware,button:terraceButton,dialog:terraceDialog,player,send:message=>social.sendActivity?.(message),
  room:()=>social.room?.(),onOpen:openRecreation,onClose:resumeWalk,controls:boardControls,practice,resultMusic:audio.resultMusic,cue:audio.feedback,stand:()=>standUp(false),say:tableCue,localAudio:(table,game,state)=>{localPieces(table,state);gamesAudio?.local(table,game,state);}});
const parkEvents=createParkEventUI({localPieces,watchMatch,
  button:parkEventButton,dialog:parkEventDialog,strip:document.querySelector('#park-event-strip'),collect:piloloStickButton,
  player,send:message=>social.sendActivity?.(message),room:()=>social.room?.(),onOpen:openRecreation,onClose:resumeWalk,canOpen:()=>!modalOpen(),controls:boardControls,resultMusic:audio.resultMusic,gameCue:audio.gameCue,say:tableCue,
  golfer:()=>world.player,
  golfServices:{remote:id=>social?.sportAvatar?.(id),sportBus:audio.sportBus,canvas,get camera(){return camera;},sound:audio.golf,paused:modalOpen,
    driving:()=>world.courseLife.cartLocation().driving,carts:()=>world.courseLife.cartPositions(),
    setWind:wind=>world.setCourseWind(wind),celebrate:()=>world.courseLife.celebrate()},
  goToGolfBall(x,z,y,yaw){
    const offsets=[[0,0],[.36,0],[-.36,0],[0,.36],[0,-.36],[.66,.45],[-.66,-.45]];
    let spot;
    for(const [dx,dz] of offsets){
      spot=physics.followerSpawn({x:x+dx,y:y+.08,z:z+dz},.25,1.68);
      if(spot)break;
    }
    if(!spot)return false;
    if(world.courseLife.release())player.pose=0;
    atlas?.cancel();resetInputs();standUp(false);
    Object.assign(player,{x:spot.x,y:spot.y+.035,z:spot.z,yaw,facing:yaw,vx:0,vz:0});
    capsule.place(player.x,player.y,player.z);
    canvas.focus({preventScroll:true});return true;
  },localAudio:(table,game,state)=>{localPieces(table,state);gamesAudio?.local(table,game,state);},stand:()=>standUp(false),
  localSeat(table,npc){if(startSeating(parkGamePlace(table,0),'offline'))boardWorld?.practice(table,npc);},
  // Pool is played standing: no chair, the player steps up to the cue ball (see tickPoolStance).
  poolStance(table,npc){boardWorld?.practice(table,npc);},
  poolNpc:(table,spot,step)=>boardWorld?.stance(table,1,spot,step)??0,
  poolSound:(...args)=>audio.pool?.(...args),
  poolRoll:(...args)=>audio.poolRoll?.(...args),
  piloloSound:audio.pilolo,
  cue:audio.feedback,
});
const hideSeek=createHideSeekUI({
  avatar:(id,self)=>id===self?world.player:social?.sportAvatar?.(id),
  button:seekButton,dialog:seekDialog,hud:document.querySelector('#seek-hud'),blind:document.querySelector('#seek-blind'),
  player,send:message=>social.sendActivity?.(message),room:()=>social.room?.(),onOpen:openRecreation,onClose:resumeWalk,canOpen:()=>!modalOpen(),
  noise:event=>audio.huntNoise(event),crouch:toggleCrouch,pose:groundPose,resultMusic:audio.resultMusic,cue:audio.feedback,
  place(x,z,spawn,y=0){
    if(spawn){
      resetInputs();player.manualPose=0;player.crouched=false;player.pose=0;groundCrouch(false,true);
      player.vx=player.vz=0;jumpRequested=false;seated=null;player.windup=0;
      if(hideSeek.hunter()){player.yaw=player.facing=-.16;player.pitch=.21;}
    }
    Object.assign(player,{x,y,z});capsule?.place(x,y,z);
  },
  transition(active){
    if(active){
      atlas?.cancel();resetInputs();setHudMenu(false);social.muteMic?.();
      if(seated)standUp();
      for(let panel=openPanel();panel;panel=openPanel())panel.close();
      audio.interruptSpeech();
    } else {
      player.manualPose=0;groundCrouch(false,true);
      resetInputs();
    }
  },
});
function groundCrouch(next,force=false){
  if(!capsule?.resize(next?crouchHeight:1.68,force))return false;
  player.crouched=next;player.pose=next?crouchPose:0;return true;
}
function groundPose(action){
  if(bikes?.active()||seated||transitionSeat||hideSeek.locked()||hideSeek.hunter()||modalOpen()||!player.grounded||liftControl?.busy())return;
  if(action==='crouch'){toggleCrouch();return;}
  const value=action==='sit'?groundSit:groundLie;
  if(player.crouched&&!groundCrouch(false))return;
  player.manualPose=player.manualPose===value?0:value;
  player.pose=player.manualPose;
}
function toggleCrouch(){
  if(bikes?.active()||seated||transitionSeat||hideSeek.hunter())return;
  if(!hideSeek.locked()&&!modalOpen()&&player.grounded){player.manualPose=0;groundCrouch(!player.crouched);}
}
let world;
let playing = false;
let nightAmount = 0;
let lastLiftPhase = 'idle';
let gameHour = 12;
const listenDirection = new THREE.Vector3();
let drag;
let lastHint = null;

const mobile = () => matchMedia('(pointer: coarse), (max-width: 700px)').matches;
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const counterRange = () => restaurantOpen && Math.abs(player.x - counter.x) < 2.08 && Math.abs(player.z - counter.z) < .91;
const inRoom = () => restaurantOpen && player.z < doorway.z - .09 && player.z > -7.86 && player.x > -5.14 && player.x < 5.61;

function resetInputs() {
  keys.clear();
  player.vx=player.vz=0;
  lastInputAngle = null;
  stick.x = 0;
  stick.y = 0;
  stick.id = null;
  stick.sprint = false;
  joystick.classList.remove('sprinting');
  drag = null;
  knob.style.transform = 'translate(-50%, -50%)';
  canvas.classList.remove('looking');
}

const ticket = createVisitOrder(dialog, () => {
  resetInputs();
  canvas.focus({ preventScroll: true });
}, audio.serve);

// Shop staff say hello as the counter opens; each shop keeps the same person.
function greetShopper(shop){
  if(isNkutoShop(shop))return;
  const staff=[...shop.id].reduce((n,c)=>n+c.charCodeAt(0),0)%2?'shopM':'shopF';
  setTimeout(()=>audio.say(staff+(shop.food?'-food':Math.random()<.5?'-1':'-2')),450);
}
function orderHere() {
  if (!world || !counterRange() || dialog.open) return;
  audio.say('ama-hello');
  world.greetVendor('kitchen', player);
  player.vx = 0;
  player.vz = 0;
  resetInputs();
  retail.open(waakyeShop,{practicePlate:ticket.open});
  if(waakyeShop.real)shopHelp.visit(waakyeShop.real);
  engagement.openCounter(waakyeShop.id);
}

// The shared street (OhMyGame or our own room server); replaced once it loads.
let social={tick(){},info(){return null;}};
const dining=createHost({
  root:document.querySelector('.visit'),online:sharedStreet,player,social:()=>social,
  seat:()=>seated?.spot,stand:()=>standUp(),sit:spot=>!modalOpen()&&!bikes?.active()&&!transitionSeat&&!seated&&startSeating(spot,'dining'),
  notice:showChairNotice,retail,shopDialog,audio,reset:resetInputs,pad:id=>gamepad.glyph(id),
  link(index){
    const room=social.room?.();
    if(!room?.code&&!room?.city)return;
    const url=new URL(room.city?cityInviteLink(room.city.code,room.city.kind==='custom'):roomCodeLink(new URL('.',location.href),room.code));
    url.search=new URLSearchParams({city:'tradecity',arrival:'shop-ama',online:'1',enter:'1',dine:String(index)});
    const roomDesign=visitParams.get('diningRoom');
    if(['palm','ember','gallery','classic'].includes(roomDesign))url.searchParams.set('diningRoom',roomDesign);
    return url.href;
  }
});
if(invitedSeat!=null)dining.invited(invitedSeat);
let emoteControl=null;
let shopForImages=null;
function updateHint() {
  const inside = inRoom();
  const atCounter = counterRange();
  // On a bike, E means getting off: the street's other E prompts step aside until you're on foot.
  const onBike = Boolean(bikes?.active());
  const seat = !seated && !transitionSeat && !onBike && nearbySeat();
  updateChallenge();
  dining.update(restaurantOpen&&!transitionSeat&&!onBike&&!hideSeek.active()&&!atCounter&&!convo&&!player.manualPose&&(!seated||dining.seated));
  sitButton.hidden = dining.visible || (!seated && !(seat && player.grounded));
  const sitLabel = seated ? 'Stand' : seat ? `Sit on ${seat.label}` : 'Sit';
  if (sitButton.textContent !== sitLabel) sitButton.textContent = sitLabel;
  const chatting = performance.now()<speechUntil && !atCounter;
  speech.hidden = !chatting;
  const seller=vendor();
  const talk = !atCounter && !chatting && !onBike && seller;
  talkButton.hidden = !talk;
  if (talk) {
    const label = seller.label;
    if (talkButton.lastElementChild.textContent !== label) talkButton.lastElementChild.textContent = label;
  }
  const shop=currentShop(player.x,player.z,player.y);
  const nearbyStore = shop ?? (atCounter ? waakyeShop : null);
  const business=businessAt(player.x,player.z);
  document.querySelector('#real-shop-indicator').hidden = !nearbyStore?.real || nearbyStore.real.preview;
  shopAssistanceIndicator.hidden=!(shop?.real&&shopHelp.online(shop.real));
  const inArcade=insideMall(player.x,player.z);
  const inLift=liftControl?.busy();
  const nextShop=!onBike&&!inLift ? nearbyStore ?? business ?? (inside ? waakyeShop : null) : null;
  if(nextShop!==shopForImages){
    shopForImages=nextShop;
    if(nextShop)retail.prepare(nextShop);
  }
  const floor=inArcade?mallLevels[floorNumber(player.y)]:null;
  const nearLift=!inLift&&inArcade&&liftControl?.near();
  shopButton.hidden=!shop||inLift||onBike;
  liftButton.hidden=!nearLift||onBike;
  // Verb and shop name are set apart so a phone can put the name on its own smaller line.
  const pick=shop?.flagship&&!shop.real&&flagship?.near();
  // Keep E available when the store toolbar owns the Browse action.
  shopButton.classList.toggle('haven-browse',!!flagship?.inside&&!pick);
  const shopLabel=shop?.niche&&!shop.real?['Inspect',shop.niche.title+' · '+shop.niche.pieces[displayIndex(shop,player.x,player.z)][1]]:pick?['Inspect',pick.title+' · '+(pick.product.unavailable?'Sold out':nkutoPrice(pick.product.price))]:shop?.food?['Order at',shop.name]:['Browse',shop?.name];
  if (shop) actionLabel(shopButton,...shopLabel);
  const time=performance.now();
  const activity=gardenWalk.update(time);
  maze.update(time);
  terrace.update();
  parkEvents.update();
  hideSeek.update();
  watchTarget=!seated&&!transitionSeat&&!onBike&&!hideSeek.active()&&Math.abs(player.y)<.65
    ? parkGameTables.find(table=>Math.hypot(player.x-table.x,player.z-table.z)<2.65&&
      liveTables.some(game=>game.table===table.tableId&&!game.positions.some(([id])=>id===localId)))
    :null;
  watchButton.hidden=!watchTarget;
  if(watchTarget){
    const label='Watch '+watchTarget.name;
    if(watchButton.lastElementChild.textContent!==label)watchButton.lastElementChild.textContent=label;
    for(const boardButton of [terraceButton,parkEventButton])boardButton.hidden=true;
  }
  activeAction=boardAction();
  // Another prompt owns E: sitting, a challenge, or the Wall of Fame once its prompt is on screen.
  const secondary=activeAction?.source===sitButton||activeAction?.source===challengeButton||
    activeAction?.source===fameDialog&&!nearbyAction.hidden;
  for(const boardButton of [terraceButton,parkEventButton])boardButton.firstElementChild.hidden=secondary;
  const next = seated || dining.visible ? '' : inLift ? liftControl.status() : activity ? activity : (inside || business) && !(shop || atCounter || talk || chatting || !document.querySelector('#nav-guide').hidden) ? (business?.food || inside ? 'Walk up to the counter to order' : 'Walk up to the counter') : '';
  if (lastHint !== next) {
    hint.textContent = next;
    hint.hidden = !next;
    lastHint = next;
  }
  orderButton.hidden = !atCounter || onBike;
  const location = inLift?mallName:shop?shop.name:business?business.name:floor?floor.name:inside?waakyeShop.name:
    playerArea(player);
  if (locationLabel.textContent !== location) {
    locationLabel.textContent = location;
    if (playing) progress.place(location);
  }
  const room = social.room?.();
  roomButton.hidden=!room;
  if(room){
    const code=formatRoomCode(room.code);
    if(roomNameLabel.textContent!==room.name)roomNameLabel.textContent=room.name;
    if(roomCodeLabel.textContent!==code)roomCodeLabel.textContent=code;
    roomCodeBadge.hidden=!code;
    const label=code ? `${room.name}, room code ${code}` : room.name;
    const title=`${label}, ${room.players} of ${room.capacity} players. Room options`;
    if(roomButton.title!==title){roomButton.title=title;roomButton.setAttribute('aria-label',title);}
  }
  const online = social.caption?.() || '';
  if (onlineLabel.textContent !== online) {
    onlineLabel.textContent = online;
    onlineLabel.hidden = !online;
  }
  const covered = inArcade || Boolean(business) || inExchange(player.x,player.z);
  audio.setRoom(inside || covered);
  audio.setScene(inside || business?.food ? 'kitchen' : covered ? 'arcade' : onLakeside(player.x,player.z)||insidePark(player.x,player.z)||inGardenDistrict(player.x,player.z)||onParkWalk(player.x,player.z)||inParkCommons(player.x,player.z) ? 'garden'
    : inCourtyard(player.x,player.z)||(player.x>17&&player.z>20&&!eastLocation(player.x,player.z)) ? 'market' : 'street', nightAmount);
}

const walkSpeed = 2.65, sprintSpeed = 5;
const desiredMovement = new THREE.Vector2();
let inputHeading = 0;
let lastInputAngle = null;
let freeLookUntil = 0;
const angleDelta = angleBetween;

// At the pool table the player walks round to the cue ball and bends over the shot.
let poolStanding=false;
function tickPoolStance(dt){
  const spot=parkEvents.poolSpot?.(player.x,player.z);
  if(!spot){
    if(poolStanding){poolStanding=false;player.pose=0;capsule?.place(player.x,player.y,player.z);}
    return null;
  }
  poolStanding=true;
  // Head for the next corner on the way round the table, or straight to the spot.
  const [nx,nz]=spot.next??[spot.x,spot.z];
  const distance=Math.hypot(spot.x-player.x,spot.z-player.z);
  const dx=nx-player.x,dz=nz-player.z,leg=Math.hypot(dx,dz);
  const step=Math.min(leg,1.6*dt);
  if(leg>.002){player.x+=dx/leg*step;player.z+=dz/leg*step;}
  player.y=0;
  const facing=distance>.25?Math.atan2(dx,-dz):spot.facing;
  player.facing+=clamp(angleDelta(facing,player.facing),-6*dt,6*dt);
  player.yaw=player.facing;
  player.pose=spot.aiming&&distance<.08?7:0;  // 7: over the cue (5 and 6 are bikes)
  return step;
}
function move(dt) {
  if(securityCrew?.active()){
    if(transitionSeat)return tickSeat(dt);
    const travel=securityCrew.step(dt);
    if(travel!==null)return travel;
  }
  if(world?.courseLife.rider(player,!modalOpen()&&!bikes?.active()&&!seated&&!transitionSeat&&!hideSeek.active(),(x,y,z)=>{
    atlas?.manual();Object.assign(player,{x,y,z,vx:0,vz:0});capsule.place(x,y,z);
  },dt,{
    throttle:clamp(Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'))-stick.y-gamepad.state.z,-1,1),
    steer:clamp(Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'))+stick.x+gamepad.state.x,-1,1),brake:keys.has(' ')
  }))return 0;
  const stance=parkEvents.golfStance();
  if(stance&&!modalOpen()){
    const weight=1-Math.exp(-dt*14),dx=(stance.x-player.x)*weight,dz=(stance.z-player.z)*weight;
    const nx=player.x+dx,nz=player.z+dz;
    const spot=physics.followerSpawn({x:nx,y:player.y+.08,z:nz},.25,1.68);
    if(spot&&Math.hypot(spot.x-nx,spot.z-nz)<.12){
      Object.assign(player,{x:spot.x,z:spot.z,y:spot.y+.035,vx:0,vz:0});
      capsule.place(player.x,player.y,player.z);
    }
    player.facing+=angleDelta(stance.yaw,player.facing)*weight;
    return Math.hypot(dx,dz);
  }
  if(parkEvents.starting())return 0;
  if(liftControl?.busy())return liftControl.tick(dt);
  const poolStep=tickPoolStance(dt);
  if(poolStep!==null)return poolStep;
  if(transitionSeat)return tickSeat(dt);
  const pad = gamepad.state;
  const vertical = Number(keys.has('w') || keys.has('arrowup')) - Number(keys.has('s') || keys.has('arrowdown')) - stick.y - pad.z;
  const isPaused=modalOpen()||!hudMenu.hidden;
  if(bikes?.active()){
    // Forward pedals or opens the throttle; back brakes, then walks the ride backwards. Left and right steer.
    const held=isPaused||hideSeek.locked();
    const steering=Number(keys.has('d'))-Number(keys.has('a'))+stick.x+pad.x;
    const look=Number(keys.has('arrowright'))-Number(keys.has('arrowleft'))+pad.lookX;
    player.yaw+=look*dt*1.55;
    player.pitch=clamp(player.pitch-pad.lookY*dt*.9,-.22,.78);
    jumpRequested=false;
    return bikes.step(dt,{throttle:held?0:clamp(vertical,-1,1),turn:held?0:clamp(steering,-1,1)});
  }
  if (isPaused||hideSeek.locked()) { player.vx=player.vz=0; return 0; }
  const horizontal = Number(keys.has('d')) - Number(keys.has('a')) + stick.x + pad.x;
  const turn = Number(keys.has('arrowright')) - Number(keys.has('arrowleft')) + pad.lookX;
  player.yaw += turn * dt * 1.55;
  player.pitch = clamp(player.pitch - pad.lookY * dt * .9, -.22, .78);

  const hasInput = Math.hypot(horizontal,vertical) > .08;
  if ((pad.x || pad.z) && hasInput) atlas?.manual();
  if (seated) {
    if (!hasInput && !atlas?.target()) return 0;
    standUp();
    return 0;
  }
  if(player.manualPose){
    if(hasInput||atlas?.target()||jumpRequested||!player.grounded){player.manualPose=0;player.pose=0;}
    else {player.vx=player.vz=0;player.pose=player.manualPose;return 0;}
  }
  if(hideSeek.active())jumpRequested=false;
  if (jumpRequested) {
    if (player.grounded && !player.windup) player.windup = .105;
    jumpRequested = false;
  }
  if (player.windup > 0) {
    player.windup = Math.max(0, player.windup - dt);
    if (!player.windup) capsule.jump();
  }
  const inputAngle = Math.atan2(horizontal, vertical);
  if (!hasInput) lastInputAngle=null;
  // Capture the view on a fresh steering gesture. Camera follow cannot turn a held key into a circle.
  if(hasInput && (lastInputAngle===null || Math.abs(angleDelta(inputAngle,lastInputAngle))>.45 || drag || turn)){
    inputHeading=player.yaw;
    lastInputAngle=inputAngle;
  }
  const sinYaw = Math.sin(inputHeading);
  const cosYaw = Math.cos(inputHeading);
  desiredMovement.set(horizontal * cosYaw + vertical * sinYaw, horizontal * sinYaw - vertical * cosYaw);
  if (desiredMovement.lengthSq() > 1) desiredMovement.normalize();
  if (!hasInput) desiredMovement.set(0,0);
  const target=atlas?.target();
  if(target){
    desiredMovement.set(target[0]-player.x,target[1]-player.z);
    if(desiredMovement.lengthSq()>0.0025){
      desiredMovement.normalize();
      const direction=Math.atan2(desiredMovement.x,-desiredMovement.y);
      const difference=direction-player.yaw;
      player.yaw+=Math.atan2(Math.sin(difference),Math.cos(difference))*(1-Math.exp(-dt*4.5));
    }
  }
  const moving=desiredMovement.lengthSq()>.005;
  const direction = Math.atan2(desiredMovement.x,-desiredMovement.y);
  if(moving) player.facing=turnPlayer(player.facing,direction,dt,true);
  else if(turn&&!drag) player.facing=turnPlayer(player.facing,player.yaw,dt,false);
  if(hasInput && !target && !turn && !drag && performance.now()>freeLookUntil){
    player.yaw+=angleDelta(direction,player.yaw)*(1-Math.exp(-dt*2.7));
  }
  const focus=atlas?.look();
  if(!moving && focus && !drag && !turn && performance.now()>freeLookUntil){
    const toward=Math.atan2(focus[0]-player.x,player.z-focus[1]);
    player.yaw+=angleDelta(toward,player.yaw)*(1-Math.exp(-dt*4));
    player.facing=turnPlayer(player.facing,toward,dt,false);
  }
  const speed = player.crouched?1.48:hideSeek.pace()?hideSeek.pace():keys.has('shift') || stick.sprint || pad.sprint ? sprintSpeed : walkSpeed;
  easePlayerVelocity(player,desiredMovement.x,desiredMovement.y,speed,dt);

  const oldX = player.x;
  const oldZ = player.z;
  // Slide along a playable boundary instead of waiting for a server rewind.
  if(hideSeek.active()&&inHideArena(oldX,oldZ)){
    if(!inHideArena(oldX+player.vx*fixedStep,oldZ))player.vx=0;
    if(!inHideArena(oldX+player.vx*fixedStep,oldZ+player.vz*fixedStep))player.vz=0;
  }
  const motion = capsule.move(player.vx, player.vz);
  player.x = motion.x;
  player.z = motion.z;
  player.y = motion.y;
  if(motion.recovered){resetInputs();player.vx=player.vz=0;atlas?.manual();}
  if (motion.grounded && player.pose === 3) gamepad.bump();
  player.jumpVelocity = motion.verticalSpeed;
  player.grounded = motion.grounded;
  player.pose = player.crouched ? crouchPose : motion.grounded ? 0 : 3;
  const dx=player.x-oldX,dz=player.z-oldZ;
  settleBlockedVelocity(player,dx,dz,dt);
  if(motion.grounded&&!hideSeek.active()&&!seated&&!player.crouched&&!entryPreview){
    if(speed===sprintSpeed)sprintTaught=true;
    walked+=Math.min(.15,Math.hypot(dx,dz));
    if(!sprintTaught&&walked>=14){
      sprintTaught=true;
      showChairNotice(gamepad.glyph('confirm')?'Hold R2 / RT while moving to run':mobile()?
        'Drag past the joystick ring to run':'Hold Shift while moving to run');
    }
  }
  return Math.hypot(dx,dz);
}

const camera = new THREE.PerspectiveCamera(58, 1, .075, 128);
const anchor = new THREE.Vector3();
const focusPoint = new THREE.Vector3();
const camDirection = new THREE.Vector3();
const ray = new THREE.Ray();
const rayHit = new THREE.Vector3();
const speechRay = new THREE.Ray(), speechEnd = new THREE.Vector3(), speechHit = new THREE.Vector3();
function speechBlocked(ear, speaker) {
  speechRay.origin.set(ear.x, ear.y + 1.55, ear.z);
  speechEnd.set(speaker.x, speaker.y + 1.45, speaker.z);
  speechRay.direction.subVectors(speechEnd, speechRay.origin);
  const length = speechRay.direction.length();
  speechRay.direction.normalize();
  return world.walls.some(box => !box.containsPoint(speechRay.origin) && !box.containsPoint(speechEnd) &&
    speechRay.intersectBox(box, speechHit) && speechHit.distanceToSquared(speechRay.origin) < length * length);
}
// Entry into a shop must not change a player's walking perspective.
const walkViews=['Third person','Over shoulder','First person'];
const cameraKey='tradecity.walk-camera';
const viewButton=document.querySelector('#walk-camera');
let walkView=0;
try{walkView=Math.max(0,walkViews.indexOf(localStorage.getItem(cameraKey)));}catch{}
function describeCamera(){
  viewButton.querySelector('b').textContent=walkViews[walkView];
  viewButton.title='Switch walking view (Z)';
}
function changeCamera(){
  walkView=(walkView+1)%walkViews.length;
  try{localStorage.setItem(cameraKey,walkViews[walkView]);}catch{}
  describeCamera();
  setHudMenu(false);
  audio.cue('tick');
  showChairNotice('Camera · '+walkViews[walkView]);
}
describeCamera();
viewButton.addEventListener('click',changeCamera);

let cameraDistance = 3.9;
let walkReach = 4.25;
let walkOffset = .42;
let cameraElevation = 0;
let seatLift = 0;
let cameraLayout;

const worldUp = new THREE.Vector3(0, 1, 0);
const golfExitEye=new THREE.Vector3(),golfExitTurn=new THREE.Quaternion();
let service,loadingService=false;
let golfExitTime=Infinity;
function updateCamera(dt, first = false) {
  // The 3D pool table drives its own over-the-cue, top-down and follow-the-shot views.
  const rig=parkEvents.camera?.(dt)??service?.camera(camera.aspect,dt);
  const onCourse=player.z>=194||onLakeside(player.x,player.z)||inCourseWing(player.x,player.z);
  // Junction Road and the outskirts need enough depth to see the approach
  // disappear in the haze. Keep the shorter clip inside dense interiors.
  const exposure=Math.max(player.x-64,-43-player.x,12-player.z,21-Math.abs(player.z-13));
  // Only shorten the frustum when the entire view faces a solid shop wall.
  // Leave a full city view when looking through the door or out a window.
  const enclosed=!hideSeek.active()&&!seated&&camera.aspect<2.4&&Math.abs(player.pitch)<.85;
  const indoorFar=enclosed&&flagship?.inside&&Math.sin(player.yaw)>.88?23:
    enclosed&&inRoom()&&Math.cos(player.yaw)>.88?17:0;
  const far=rig?.far??(indoorFar||(onCourse?260:52+104*THREE.MathUtils.smoothstep(exposure,0,14)));
  if(camera.far!==far){camera.far=far;camera.updateProjectionMatrix();}
  world?.setGolfView(onCourse,rig?.golf ? rig.position.y : 0);
  if(rig){
    if(cameraLayout!=='activity'){cameraLayout='activity';camera.clearViewOffset();}
    camera.position.copy(rig.position);camera.up.copy(rig.up);camera.lookAt(rig.target);
    if(rig.golf){golfExitEye.copy(camera.position);golfExitTurn.copy(camera.quaternion);golfExitTime=0;}
    if(Math.abs(camera.fov-rig.fov)>.01){camera.fov=rig.fov;camera.updateProjectionMatrix();}
    return;
  }
  if(cameraLayout==='activity'){
    cameraLayout=null;camera.up.copy(worldUp);
    camera.fov=window.innerWidth/window.innerHeight<.85?72:58;camera.updateProjectionMatrix();
  }
  const view=(hideSeek.watching()&&social.huntView?.(hideSeek.seeker()))||player;
  const playingTable=[terraceDialog,parkEventDialog].some(dialog=>dialog.open&&dialog.dataset.tableView==='true');
  const compact=window.matchMedia('(max-width: 720px)').matches;
  const width=window.innerWidth,height=window.innerHeight;
  // Frame both seats instead of looking past the spectator's shoulder.
  // Keep the board in the unobstructed part of the screen beside the dialog.
  const watching=watchDialog.open&&watchDialog.dataset.tableView==='true';
  const activeTable=watching?tableWatch.table():playingTable&&seated?.spot.tableId;
  const watch=activeTable&&parkGameTables.find(table=>table.tableId===activeTable);
  if(watch){
    const portrait=width<=720&&height>width;
    const panel=watching?watchDialog:terraceDialog.open?terraceDialog:parkEventDialog;
    const layout='watch:'+watch.tableId+':'+watching+':'+panel.dataset.boardMode+':'+width+':'+height;
    if(layout!==cameraLayout){
      cameraLayout=layout;
      const activePanel=panel;
      const pane=Math.min(width*.76,activePanel.offsetWidth);
      const inset=Math.min(.40,Math.max(.18,activePanel.offsetHeight/height*.50));
      camera.setViewOffset(width,height,portrait?0:pane/2,portrait?height*inset:0,width,height);
    }
    const wide=watch.seats>2;
    const offset=watch.id==='eight-ball'?3.9:wide?3.05:2.64;
    const distance=portrait?Math.max(offset,(wide?1.92:1.35)*height/width,(wide?1.84:1.4)*height/Math.max(180,height-panel.offsetHeight)):
      Math.max(offset,(wide?2.48:1.92)*height/Math.max(width*.24,width-panel.offsetWidth));

    // Look diagonally across a four-seat table so the nearest player doesn't hide the die.
    camera.position.set(watch.x-distance*(wide?.81:1),wide?3.25:2.2,watch.z+(wide?distance*.57:.42));
    camera.lookAt(watch.x,.99,watch.z);
    return;
  }
  const rangeView=world.courseLife.practiceView();
  if(rangeView){
    if(cameraLayout!=='range'){camera.clearViewOffset();cameraLayout='range';}
    const {ball,follow}=rangeView;
    const portrait=height>width;
    const lerp=THREE.MathUtils.lerp;
    camera.position.set(lerp(-22.62,ball.x+5.3,follow),lerp(1.57,ball.y+3.1,follow),lerp(80.14,ball.z+.42,follow));
    camera.lookAt(lerp(-31,ball.x-1.7,follow),lerp(portrait?-1.24:-.65,ball.y+.2,follow),lerp(80.03,ball.z,follow));
    return;
  }
  const walking=view===player&&!hideSeek.active()&&!bikes?.active()&&!seated&&!transitionSeat&&!playingTable&&!player.manualPose&&!localAway&&!world.courseLife.cartLocation().driving;
  const shoulder=walking&&walkView===1;
  const eyeLevel=walking&&walkView===2;
  if(eyeLevel){
    if(cameraLayout!=='first-person')camera.clearViewOffset();
    cameraLayout='first-person';
    const fov=width/height<.85?78:66;
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    world.player.group.visible=false;
    camera.position.set(view.x,view.y+(view.crouched?1.05:1.55),view.z);
    camera.rotation.set(.045-view.pitch,-view.yaw,0,'YXZ');
    return;
  }
  if(cameraLayout==='first-person'){
    camera.fov=width/height<.85?72:58;camera.updateProjectionMatrix();
  }
  const layout=playingTable?`${width}:${height}:${compact}`:'walk';
  if(layout!==cameraLayout){
    cameraLayout=layout;
    if(playingTable)camera.setViewOffset(width,height,compact?0:Math.min(width-320,Math.min(560,width*.48))*.48,compact?height*.25:0,width,height);
    else camera.clearViewOffset();
  }
  const seatedYaw=view.yaw;
  const sin = Math.sin(seatedYaw);
  const cos = Math.cos(seatedYaw);
  const indoors = inRoom() || insideMall(view.x,view.z) || Boolean(businessAt(view.x,view.z));
  const onBike = view===player && Boolean(bikes?.active());
  const form=hideSeek.hunter(hideSeek.watching()?hideSeek.seeker():undefined);
  const bodyScale=form?hunterScale(form.size,view.x,view.z,!!form.wall):0;
  const hunting=bodyScale===1;
  const desiredDistance = hunting ? (mobile()?9.6:8.2) : form&&!indoors ? (bodyScale>.3?5.5:4.25) : onBike ? 4.9 : seated?.spot.tableId ? 2.2 : seated ? 1.34 : shoulder ? (indoors?1.45:1.88) : indoors ? (mobile() ? 2.6 : 2.82) : (mobile() ? 4.05 : 4.25);

  // Ease framing across thresholds. The wall ray below can still shorten
  // the boom immediately to avoid showing the back of a wall.
  const targetOffset=form?.05:playingTable?.74:shoulder?.53:indoors?.21:.42;
  walkReach=(walking||form)&&!first?THREE.MathUtils.damp(walkReach,desiredDistance,7,dt):desiredDistance;
  walkOffset=(walking||form)&&!first?THREE.MathUtils.damp(walkOffset,targetOffset,9,dt):targetOffset;
  const restDistance=walkReach,side=walkOffset;
  const seatLower = view===player&&player.crouched?.49:player.pose === 2 ? .58 : player.pose === 1 ? .28 : 0;
  cameraElevation = THREE.MathUtils.damp(cameraElevation,view.y - seatLower,10,dt);

  const rise = onBike ? .55 : 0;
  anchor.set(view.x + cos * side, (hunting?3.85:form?1.7:1.47) + rise + cameraElevation, view.z + sin * side);
  focusPoint.set(view.x + sin * 1.77 + cos * side, (hunting?1.68:form?.85:playingTable?1.79:1.51) + cameraElevation, view.z - cos * 1.77 + sin * side);
  const boom = pitch => {
    camDirection.set(-sin * Math.cos(pitch), Math.sin(pitch), cos * Math.cos(pitch));
    ray.set(anchor, camDirection);
    let reach = restDistance;
    for (const box of world.walls) {
      if (!ray.intersectBox(box, rayHit)) continue;
      reach = Math.min(reach, rayHit.distanceTo(anchor) - .16);
    }
    return Math.max(.28, reach);
  };
  // On a bench or chair with its back to a wall or shop window, the wall cuts the boom to a few
  // centimetres and the head fills the screen. Tilt the boom up over the head until it has room,
  // easing there so the view doesn't jump.
  let liftTarget = 0;
  if ((indoors||seated && !seated.spot.tableId) && view === player && boom(view.pitch) < restDistance * .8) {
    let best = -1;
    for (const lift of [.3, .55, .8]) {
      const reach = boom(Math.min(1.25, view.pitch + lift));
      if (reach > best + .05) { best = reach; liftTarget = lift; }
      if (reach >= restDistance * .8) break;
    }
  }
  seatLift = first ? liftTarget : THREE.MathUtils.damp(seatLift, liftTarget, 5, dt);
  const distance = boom(Math.min(1.25, view.pitch + seatLift + (form?.17:0)));
  cameraDistance = first || distance < cameraDistance ? distance : lerp(cameraDistance, distance, 1 - Math.exp(-dt * 9));
  camera.position.copy(anchor).addScaledVector(camDirection, cameraDistance);
  if(walking&&cameraDistance<.72)world.player.group.visible=false;
  camera.lookAt(focusPoint);
  if(golfExitTime<.8){
    golfExitTime+=dt;
    const mix=1-THREE.MathUtils.smoothstep(golfExitTime,0,.8);
    camera.position.lerp(golfExitEye,mix);camera.quaternion.slerp(golfExitTurn,mix);
  }
  parkEvents.frameIntro(camera,focusPoint);
}

function interact(jumpIfIdle = false) {
  if (modalOpen() || transitionSeat || parkEvents.starting()) return;
  if (bikes?.active()) { bikes.dismount(); return; }
  if(hideSeek.active()){hideSeek.tag();return;}
  if(dining.visible){dining.primary();return;}
  const action=boardAction();
  // E follows what the screen shows: an off-screen Wall of Fame must not steal it from a visible game button.
  const shown=!nearbyAction.hidden&&nearbyAction.lastElementChild.textContent===action?.label;
  if(action&&(shown||action.source!==fameDialog)){action.run();return;}
  if(seated&&!terraceButton.hidden)terraceButton.click();
  else if(seated&&!parkEventButton.hidden)parkEventButton.click();
  else if (seated) standUp();
  else if (!liftButton.hidden) liftButton.click();
  else if (!shopButton.hidden) openShop();
  else if (!seekButton.hidden) seekButton.click();
  else if (!piloloStickButton.hidden) piloloStickButton.click();
  else if (!parkEventButton.hidden) parkEventButton.click();
  else if (!mazeButton.hidden) mazeButton.click();
  else if (!terraceButton.hidden) terraceButton.click();
  else if (!gardenButton.hidden) gardenButton.click();
  else if (counterRange()) orderHere();
  else if (!talkButton.hidden) speak();
  else if (nearbySeat()) toggleSeat();
  else if (jumpIfIdle) requestJump();
}
const gamepad = createVisitGamepad({
  takeover: (pad, buttons, previous) => {
    if(!modalOpen()&&hudMenu.hidden&&dining.gamepad(buttons,previous))return true;
    if(flagship?.pad(buttons,previous))return true;
    if(retail.showroom&&openPanel()===shopDialog){retail.showroom.gamepad(pad,buttons,previous);return true;}
    if(!modalOpen()&&hideSeek.active()){
      if(buttons[2]&&!previous[2])hideSeek.ability();
      if(buttons[3]&&!previous[3])hideSeek.climb();
      if(buttons[6]&&!previous[6])hideSeek.resize();
      if(buttons[5]&&!previous[5])hideSeek.rally();
      if(buttons[9]&&!previous[9])hideSeek.options();
    }
    return parkEvents.gamepad?.(pad,buttons,previous);
  },
  disconnect:()=>{parkEvents.clearPad();retail.showroom?.disconnect();},
  panel: () => openPanel() ?? (hudActions.classList.contains('menu-open') ? hudActions.querySelector('.hud-menu') : null),
  camera: changeCamera,
  interact: () => interact(true),
  back: () => { const dialog = openPanel(); if(phoneDialog.open)phone?.back();else if (dialog) dialog.close(); else if(hudActions.classList.contains('menu-open'))setHudMenu(false);else if(hideSeek.active())toggleCrouch();else toggleSeat(); },
  phone: ()=>openPhone(),
  talk: () => { if(hideSeek.active())return;if(!challengeButton.hidden&&!challengeButton.disabled)challengeButton.click();else if (!modalOpen() && !convo&&!hideSeek.active()) startConvo(); },
  map: () => { if(hideSeek.active())return; if (mapDialog.open) mapDialog.close(); else if (!modalOpen()) mapButton.click(); },
  menu: () => { if (!modalOpen()&&!hideSeek.active()) hudMore.click(); },
  voice: active => social.gamepadMic?.(active),
  dining:()=>dining.seated&&!modalOpen(),
  tableVoice:()=>boardPanel()&&!voiceDialog.open,
});
function openPhone(app) {
  if(!phone||liftControl?.busy()||hideSeek.active())return;
  if(phoneDialog.open){phoneDialog.close();return;}
  if(modalOpen())return;
  resetInputs();
  setHudMenu(false);
  phone.open(app);
}
window.addEventListener('keydown', event => {
  if (mapDialog.open && event.key.toLowerCase()==='m' && event.target.tagName!=='INPUT') {mapDialog.close();return;}
  if(event.code==='KeyP'&&!event.repeat&&!event.altKey&&!event.metaKey&&!event.ctrlKey&&
    !event.target.closest?.('input,textarea,select,[contenteditable]')){
    if(phoneDialog.open||!modalOpen()){event.preventDefault();openPhone();}
    return;
  }
  if (!world || modalOpen() || !hudMenu.hidden || liftControl?.busy() || event.altKey || event.metaKey || event.ctrlKey) return;
  const key = event.key.toLowerCase();
  if(hideSeek.active() && (key==='m'||key==='t'||key==='x'||key===' '))return;
  if(hideSeek.active()&&!event.repeat&&(key==='q'||key==='r')){
    event.preventDefault();if(key==='q')hideSeek.climb();else hideSeek.rally();return;
  }
  if(hideSeek.active()&&key==='v'&&!event.repeat){event.preventDefault();hideSeek.resize();return;}
  if(hideSeek.active()&&key==='f'&&!event.repeat){event.preventDefault();hideSeek.ability();return;}
  if(event.code==='KeyZ'&&!event.repeat&&!event.target.closest?.('input,textarea,select,[contenteditable]')){
    event.preventDefault();changeCamera();return;
  }
  if(key==='c'&&!event.repeat&&!event.target.closest?.('input,textarea,select,[contenteditable]')){event.preventDefault();toggleCrouch();return;}
  if(key==='/'&&!event.repeat&&!event.target.closest?.('input,textarea,select,[contenteditable]')){event.preventDefault();audio.cue('map');atlas?.open(true);return;}
  if(key==='m' && !event.repeat){event.preventDefault();if(!mapDialog.open)audio.cue('map');atlas?.open();return;}
  if(event.code==='Space'&&world.courseLife.cartLocation().driving){event.preventDefault();keys.add(' ');return;}
  if (event.code === 'Space' && !event.repeat && !event.target.closest?.('input,button,select,textarea')) { event.preventDefault(); requestJump(); return; }
  if (key === 'x'  && !event.repeat) { toggleSeat(); return; }
  if (emoteControl && !convo && !event.repeat && !hideSeek.active() && !event.target.closest?.('input,textarea,select,[contenteditable]') && emoteControl.key(key)) { event.preventDefault(); return; }
  if (moveKeys.has(key)) {
    atlas?.manual();
    event.preventDefault();
    keys.add(key);
  } else if (convo && /^[1-4]$/.test(key)) {
    choose(+key - 1);
  } else if (key === 'escape' && convo) {
    endConvo(true);
  } else if (key === 't' && !event.repeat && !convo) {
    if(!challengeButton.hidden&&!challengeButton.disabled)challengeButton.click();else startConvo();
  } else if (key === 'e' && !event.repeat) {
    interact();
  }
});
window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', ()=>{resetInputs();gamepad.release();});
document.addEventListener('visibilitychange', () => {
  if (document.hidden){resetInputs();gamepad.release();}
});
orderButton.addEventListener('click', orderHere);
talkButton.addEventListener('click',speak);
function showSound(enabled) {
  soundButton.setAttribute('aria-pressed', String(enabled));
  document.querySelector('#visit-sound-status').textContent = enabled ? 'On' : 'Off';
}
soundButton.addEventListener('click', () => showSound(audio.toggle()));
// Music can go quiet on its own while the street, voices and footsteps keep playing.
const musicButton = document.querySelector('#visit-music');
function showMusic(on) { musicButton.setAttribute('aria-pressed', String(on)); musicButton.lastElementChild.textContent = on ? 'On' : 'Off'; }
showMusic(audio.music);
musicButton.addEventListener('click', () => showMusic(audio.setMusic(!audio.music)));
// Sound starts with the player's first tap or key press (browsers block it before that),
// unless they switched it off last time.
function firstGesture(event) {
  if (event.target.closest?.('#visit-sound')) return;
  removeEventListener('pointerdown', firstGesture, true);
  removeEventListener('keydown', firstGesture, true);
  if (audio.wantsSound() && !audio.enabled) showSound(audio.enable());
}
addEventListener('pointerdown', firstGesture, true);
addEventListener('keydown', firstGesture, true);

canvas.addEventListener('pointerdown', event => {
  if (!world || modalOpen() || liftControl?.busy() || event.button !== 0 || drag) return;
  atlas?.manual();
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, startX:event.clientX, startY:event.clientY, start:performance.now() };
  canvas.focus({ preventScroll: true });
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add('looking');
});
canvas.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  freeLookUntil=performance.now()+950;
  player.yaw += (event.clientX - drag.x) * .0048;
  player.pitch = clamp(player.pitch + (event.clientY - drag.y) * .0052, -.11, 1.03);
  drag.x = event.clientX;
  drag.y = event.clientY;
});
let lastTap;
function stopLook(event) {
  if (drag?.id !== event.pointerId) return;
  if (event.pointerType === 'touch' && event.type === 'pointerup' && performance.now()-drag.start < 240 &&
      Math.hypot(drag.startX-event.clientX,drag.startY-event.clientY)<12) {
    const now=performance.now();
    if(lastTap && now-lastTap.time<330 && Math.hypot(event.clientX-lastTap.x,event.clientY-lastTap.y)<32) {
      requestJump(); lastTap=null;
    } else lastTap={time:now,x:event.clientX,y:event.clientY};
  } else lastTap=null;
  drag = null;
  canvas.classList.remove('looking');
}

function updateStick(event) {
  if (stick.id !== event.pointerId) return;
  const bounds = joystick.getBoundingClientRect();
  const range = bounds.width * .43;
  let x = (event.clientX - bounds.x - bounds.width / 2) / range;
  let y = (event.clientY - bounds.y - bounds.height / 2) / range;
  const length = Math.hypot(x, y);
  // Dragging out past the joystick's rim breaks into a run, like holding Shift.
  stick.sprint = length > 1.08;
  joystick.classList.toggle('sprinting', stick.sprint);
  if (length > 1) {
    x /= length;
    y /= length;
  }
  stick.x = Math.abs(x) < .08 ? 0 : x;
  stick.y = Math.abs(y) < .08 ? 0 : y;
  knob.style.transform = `translate(calc(-50% + ${x * range * .70}px), calc(-50% + ${y * range * .70}px))`;
}
joystick.addEventListener('pointerdown', event => {
  if (!world || modalOpen() || liftControl?.busy() || event.button !== 0 || stick.id !== null) return;
  joystick.setPointerCapture(event.pointerId);
  atlas?.manual();
  stick.id = event.pointerId;
  updateStick(event);
});
joystick.addEventListener('pointermove', updateStick);
function stopStick(event) {
  if (stick.id !== event.pointerId) return;
  stick.id = null;
  stick.x = 0;
  stick.y = 0;
  stick.sprint = false;
  joystick.classList.remove('sprinting');
  knob.style.transform = 'translate(-50%, -50%)';
}

for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(name, stopLook);
  joystick.addEventListener(name, stopStick);
}

async function run(profile, openVoice, health) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // Graphics quality (Auto / High / Battery saver); see quality.js.
  const qualityButton=document.querySelector('#visit-quality');
  const quality=createQuality({phone:mobile,apply:()=>{fit();world?.setQuality(quality.settings);showQuality();}});
  function showQuality(){
    const name=qualityModes.find(([id])=>id===quality.mode)[1];
    qualityButton.querySelector('b').textContent=quality.mode==='auto'&&['balanced','light'].includes(quality.level)?'Auto · '+quality.level:name;
  }
  qualityButton.addEventListener('click',()=>{
    const ids=qualityModes.map(([id])=>id);
    quality.set(ids[(ids.indexOf(quality.mode)+1)%ids.length]);
  });
  showQuality();

  const scene = new THREE.Scene();
  const nearHaven=()=>Math.hypot(player.x-10,player.z-29)<52;
  const directHaven=spawn.id==='shop-skin-gourmet';
  let storeTask,retryStoreAt=0;
  function prepareHaven(){
    // Start the import alongside the city. Direct arrivals share this same
    // promise with nearby pedestrians, even if a slow device misses the deadline.
    return storeTask??=import('./nkuto-flagship.js').then(async({flagshipStore})=>{
      flagship=await flagshipStore(scene,retail,browse,()=>audio.cue('shop-door'),directHaven);
      await flagship.ready;
      if(!directHaven&&!flagship.inside){
        await renderer.compileAsync(flagship.root,camera,scene).catch(()=>{});
      }
    }).catch(error=>{
      storeTask=null;retryStoreAt=performance.now()+15000;
      console.error('Shop fittings unavailable',error);
    });
  }
  let raceView=null;
  function fit() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const budget=quality.mode==='auto'?Math.sqrt(1800000/(width*height)):Infinity;
    const ratio=raceView?Math.min(raceView.ratio(width,height,quality.settings),mobile()&&quality.mode==='auto'?1.06:Infinity):Math.min(budget,quality.settings.ratio);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,ratio));
    renderer.setSize(width, height, false);
    camera.fov = width / height < .85 ? 72 : 58;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(fit).observe(canvas);
  window.addEventListener('resize', fit);
  fit();

  if(directHaven)void prepareHaven();
  await storesReady;
  loader.destination(spawn.name);
  world = await buildVisitWorld(scene, Math.min(renderer.capabilities.getMaxAnisotropy(), 6), audio.feedback);
  mountShopReachSigns(scene);
  assistant=shopAssistant(scene,world,player);
  const boutique = await wardrobeReady??{};
  if (profile?.look || profile?.extras || boutique?.equipped?.outfit) {
    const original = world.player;
    world.player = await createDressedPlayer(scene, profile?.look ?? 0, boutique?.equipped?.outfit,profile?.extras);
    original.dispose();
  }
  world.setQuality(quality.settings);
  // Play the emote right away and relay it to players nearby.
  emoteButton.disabled=false;
  audio.preload(emoteSounds);
  emoteControl=emotePicker({button:emoteButton,look:()=>profile?.look??0,send(id){
    if(hideSeek.active())return;
    if(['crouch','sit','lie'].includes(id))return groundPose(id);
    const sound=showEmote(world.player,id,profile?.look??0);
    if(sound)audio.cue(sound);
    social.emote?.(id);
  }});
  // Fiifi strums in time with what his speaker is playing.
  world.busker.listen(() => audio.beat('busker'));
  if(nearHaven())void prepareHaven();
  loader.step(directHaven?'Stocking the shelves…':'Opening the shops…', .95);
  physics = await createVisitPhysics(world.obstacles,world.slabs,world.slopes,world.terrains);
  if (sharedStreet) {
    physics.step();
    const entry=invitedSeat==null?null:tableEntry(invitedSeat);
    if(entry)Object.assign(player,entry,{facing:entry.yaw});
    else Object.assign(player,spreadArrival(spawn,physics,Math.random,Boolean(gamePageButton)));
  }
  capsule = physics.character(player.x,player.z,player.y+.035);
  const awayRest={
    clearance(group){
      const yaw=group.rotation.y,{x,y,z}=group.position,c=Math.cos(yaw),s=Math.sin(yaw);
      const origin=physics.followerSpawn({x,y,z},.38,.42);
      return Boolean(origin && [-.78,.87].every(offset=>{
        const point=physics.followerSpawn({x:x+offset*s,y:origin.y,z:z+offset*c},.41,.42);
        return point && Math.abs(point.y-origin.y)<.12 && physics.clearFollowerPath(origin,point,.40,.42);
      }));
    },
    sound:position=>audio.sleepAt(position,speechBlocked),
    unrollSound:position=>audio.cueAt('rest-mat-unroll',position.x,position.z,{gain:.42,reach:5}),
  };
  let restingPlayer;
  function parkVehicle({item,x,y,z,facing}){
    const heading=Math.atan2(Math.sin(facing),Math.cos(facing));
    void fetch('/api/boutique/garage/'+item,{method:'PUT',keepalive:true,headers:{'content-type':'application/json'},
      body:JSON.stringify({x,y,z,facing:heading})}).catch(()=>{});
  }
  bikes = createStreetBikes(scene,{player,capsule,physics,onPark:parkVehicle,bump:()=>gamepad.bump(),
    indoors:(x,z,y)=>insideMall(x,z)||Boolean(businessAt(x,z))||Boolean(currentShop(x,z,y))||inExchange(x,z)||
      z<doorway.z-.09&&x>-5.14&&x<5.61});
  async function refreshGarage(){
    const state=await api('/boutique/garage');
    for(const vehicle of state?.vehicles??[]){
      const item=boutiqueCatalog.find(item=>item.id===vehicle.item);
      if(item)bikes.addOwned(item.type,item.id,vehicle);
    }
  }
  void refreshGarage().catch(()=>{});
  addEventListener('pagehide',()=>{const item=bikes.mountedItem();if(item)parkVehicle({...player,item});});
  world.courseLife.setAudio({sfx:audio.golf,cart:audio.golfCart});
  await world.start(physics,player);
  physics.step();
  let party, pavilion, roomTheme, hostedCity;
  let lastMinute=-1,wasHunt=false;
  const clock=()=>new Date().toTimeString().slice(0,5);
  function updateClock(hunting){
    const minute=Math.floor(Date.now()/60000);
    if(minute!==lastMinute||wasHunt!==hunting){
      wasHunt=hunting;
      // ?hour=7.5 pins the in-game clock, handy for checking light at any time of day.
      const pinned=new URLSearchParams(location.search).get('hour');
      const value=pinned!==null&&!isNaN(+pinned)?`${String(Math.floor(+pinned)%24).padStart(2,'0')}:${String(Math.round((+pinned%1)*60)).padStart(2,'0')}`:clock();
      localTime.textContent = value;
      const [hr,min]=value.split(':').map(Number);
      const hour=hunting?20.27:hostedCity ? hostedCity.settings.hour : roomTheme==='palm-after-dark'?19.8:hr+min/60;
      world.setHour(hour);
      gameHour=hour;
      nightAmount=hour>=19.5||hour<5.5?1:hour>=18.5?hour-18.5:hour<6.5?6.5-hour:0;
      lastMinute=minute;
    }
  }
  function refreshParty() {
    if(!party&&!boutique.equipped?.pet&&!boutique.equipped?.escort)return;
    import('./boutique-party.js').then(async ({ createBoutiqueParty })=>{
      party??=createBoutiqueParty(scene,physics,player,world.findRoute);
      await party.set(boutique.equipped);
      document.querySelector('#assistant-map').hidden=boutique.equipped.escort!=='street-assistant';
    }).catch(()=>{});
  }
  refreshParty();
  const hostedLabel=document.querySelector('#hosted-theme');
  async function setRoomTheme(theme) {
    if(theme===roomTheme)return;
    roomTheme=theme;
    lastMinute=-1;
    pavilion?.dispose();pavilion=null;
    const item=boutiqueCatalog.find(item=>item.kind==='room'&&item.id===theme);
    hostedLabel.textContent=item?.name??'';hostedLabel.hidden=!item;
    if(item){
      const {hostedPavilion}=await import('./boutique-models.js');
      if(roomTheme===theme)pavilion=hostedPavilion(scene,theme);
    }
  }
  function setHostedCity(city) {
    const left=Boolean(hostedCity && !city);
    const entered=city?.code!==hostedCity?.code;
    hostedCity=city;
    lastMinute=-1;
    if (left && !roomTheme) {
      hostedLabel.textContent='';
      hostedLabel.hidden=true;
    }
    if (!city || !entered) return;
    hostedLabel.textContent=city.name??(city.kind==='clubhouse'?'Clubhouse':'Private City');
    hostedLabel.hidden=false;
    if(invitedSeat!=null&&tableEntry(invitedSeat))return;
    const spot=selectedCity.arrivals.find(spot=>spot.id===meetingSpots[city.settings.meetingSpot]);
    if (!spot) return;
    const point=spreadArrival(spot,physics);
    Object.assign(player,point,{yaw:spot.yaw,pitch:spot.pitch,facing:spot.yaw,vx:0,vz:0});
    capsule.place(point.x,point.y,point.z);
  }
  // Recorded street talk where there is a take of the line, a murmur where there isn't yet.
  // The bubble stays up as long as the recording runs.
  const heardNearby=new Map();
  world.speech.onSay(line => {
    const p = line.person.group.position;
    if(convo?.who.person!==line.person){
      const at=world.speech.now();
      if(Math.hypot(p.x-player.x,p.y-player.y,p.z-player.z)>16 || at-(heardNearby.get(line.text)??-Infinity)<32)return;
      heardNearby.delete(line.text);heardNearby.set(line.text,at);
      if(heardNearby.size>96)heardNearby.delete(heardNearby.keys().next().value);
    }
    if(line.cast==='nkuto')audio.interruptSpeech(p);
    audio.talk(line.recording??talkId(line.text, line.voice, line.cast), p.x, p.z, line.rate, {
      position:p, blocked:speechBlocked,
      stillSpeaking: () => world.speech.active().includes(line) && world.speech.now() < line.until,
      onPlay(seconds) {
        line.seconds = Math.max(line.seconds, world.speech.now() - line.start + seconds + .5);
        line.until = line.start + line.seconds;
      },
      onMissing: () => { if(sameRoom(p.x, p.z, p.y))audio.murmur(p.x, p.z, line.voice, line.seconds * .85, p, speechBlocked); },
    });
  });
  if(storeTask){
    if(directHaven)loader.step('Preparing Nkuto Haven…',.97);
    let timeout;
    // A single failed or stalled optional poster must not lock the whole city.
    await Promise.race([storeTask,new Promise(resolve=>{timeout=setTimeout(resolve,directHaven?8000:1800);})]);
    clearTimeout(timeout);
    flagship?.update(1/60,player,false);
  }
  updateClock(false);
  world.player.group.position.set(player.x, player.y, player.z);
  world.player.group.rotation.y = -player.facing;
  updateCamera(1 / 60, true);
  world.cameraAt?.(camera.position,world.player.group);
  // Compile every shader and draw one frame behind the loading screen, so the street
  // appears fully lit instead of as a blank wall while the GPU catches up.
  loader.step('Lighting the lamps…', .98);
  world.trackLight(player.x,player.z,player.y);
  await renderer.compileAsync(scene, camera).catch(() => {});
  renderer.render(scene, camera);
  await new Promise(done => { requestAnimationFrame(done); setTimeout(done, 120); });
  liftControl=createMallLift({visual:world.mallLift,player,dialog:liftDialog,resetInputs,onClose:resumeWalk,
    position(x,y,z){player.x=x;player.y=y;player.z=z;capsule.place(x,y,z);}});
  atlas=createAtlas({dialog:mapDialog,player,findRoute:world.findRoute,resetInputs,onClose:resumeWalk,liftControl});
  const raisePhone=phoneInHand(scene);
  const handsetCamera=new THREE.PerspectiveCamera(59,1,.15,camera.far);
  const photoDirection=new THREE.Vector3();
  function streetPhoto(){
    handsetCamera.aspect=camera.aspect;
    handsetCamera.position.set(player.x,player.y+1.61,player.z);
    photoDirection.set(Math.sin(player.yaw),-Math.sin(player.pitch*.45),-Math.cos(player.yaw));
    handsetCamera.lookAt(photoDirection.add(handsetCamera.position));
    handsetCamera.updateProjectionMatrix();
    const shot=document.createElement('canvas');
    shot.width=Math.min(960,canvas.width);
    shot.height=Math.max(1,Math.round(canvas.height*shot.width/canvas.width));
    const avatar=world.player.group;
    const visible=avatar.visible;
    try{
      avatar.visible=false;
      renderer.render(scene,handsetCamera);
      shot.getContext('2d').drawImage(canvas,0,0,shot.width,shot.height);
    }finally{avatar.visible=visible;}
    return shot.toDataURL('image/jpeg',.80);
  }
  mountManagedAdBoards(scene);
  maze.setMarkers(world.setMazeMarks);
  parkEvents.mount(scene,world.findRoute,camera);
  fameWall.mount(world.fameWall);
  boardWorld=createBoardGameWorld(scene,world.speech,player);
  securityCrew=venueSecurity({scene,physics,player,avatar:()=>world.player,capsule,social:()=>social,feedback:audio.feedback,
    blocked:()=>bikes.active()||liftControl.busy()||hideSeek.active()||dining.seated||world.courseLife.cartLocation().driving,
    chair:()=>seated?.spot.tableId?seated:null,
    unseat:()=>{
      resetInputs();atlas?.manual();
      if(seated?.spot.tableId){social.chairAction?.({t:'chair-leave'});seated=null;player.pose=0;}
    }});
  initVenue({feedback:audio.feedback,escort:securityCrew.escort,reactTo:securityCrew.react,appearance:()=>({look:profile?.look,extras:profile?.extras,outfit:boutique?.equipped?.outfit})});
  const humanAudience=(x,z)=>social.info()?.others.filter(o=>{
    if(!o.at||Math.abs(o.at[1])>=1.4)return false;
    const distance=Math.hypot(o.at[0]-x,o.at[2]-z);
    return distance>1.30&&distance<4.8;
  }).length??0;
  gamesAudio=createParkGameAudio(audio,player,
    (x,z)=>parkGameTables.some(t=>t.x===x&&t.z===z&&boardWorld.active(t.tableId))?world.parkAudienceSize():0,
    humanAudience,world.parkReaction);
  setInterval(()=>{
    if(document.hidden||hideSeek.watching())return;
    const surrounding=parkGameTables.filter(layout=>Math.hypot(player.x-layout.x,player.z-layout.z)<18&&Math.abs(player.y)<.65)
      .sort((a,b)=>Math.hypot(player.x-a.x,player.z-a.z)-Math.hypot(player.x-b.x,player.z-b.z));
    world.parkAudience(surrounding.find(layout=>{
      const live=liveTables.find(game=>game.table===layout.tableId);
      return (live||boardWorld.hasPractice(layout.tableId))&&!(live?.nearby??humanAudience(layout.x,layout.z));
    }));
    gamesAudio.tick(boardWorld.active);
    gamesAudio.activities({maze:maze.info(),seek:hideSeek.info()});
  },480);
  window.addEventListener('pagehide',()=>gamesAudio.cancel(),{once:true});
  hideSeek.mount(scene,world,physics);
  const canPauseForOffers=()=>{
      const table=terrace.info();
      const park=parkEvents.info();
      return !modalOpen()&&!bikes.active()&&
        !hideSeek.active()&&maze.info().phase!=='running'&&
        park.active?.phase!=='lobby'&&park.state?.winner!==null&&
        table.online?.phase!=='lobby'&&table.online?.round?.winner!==null&&table.solo?.winner!==null;
    };
  mountCityOffers({
    canOffer:()=>!entryPreview&&!hostedCity&&!roomTheme&&canPauseForOffers(),
    showPlans:async()=>{
      const {showCityHosting}=await import('./city-hosting.js');
      if(!modalOpen()){
        resetInputs();
        const panel=h('dialog.district-dialog');
        document.body.append(panel);
        panel.addEventListener('close',()=>{panel.remove();resumeWalk();},{once:true});
        hostPlans=panel;
        showCityHosting(panel);
      }
    }
  });
  gameAds=mountGameAds({
    eligibleRoom:()=>!entryPreview&&!hostedCity&&!roomTheme,
    mayPause:canPauseForOffers,
    pause(active){
      app.inert=active;
      audio.setAdMuted(active);
      if(active){resetInputs();social.pushToTalk?.(false);}
      else resumeWalk();
    },
    sound:()=>audio.enabled,
  });
  openWardrobe=item=>{
    setHudMenu(false);
    atlas.manual();
    resetInputs();
    showWardrobe(setupDialog,{profile:profile??guestPlayerProfile(),collection:item?{item}:null,
      async openGarage(){
        if(hideSeek.active()||liftControl?.busy())throw new Error('Return to the street to open your garage.');
        const panel=setupDialog.querySelector('.wardrobe-collection');
        await refreshGarage();
        if(!panel?.isConnected||!setupDialog.open)return;
        setupDialog.close();
        requestAnimationFrame(()=>openPhone('rides'));
      },
      onEquip(next,kind){
        Object.assign(boutique,next);
        if(kind==='vehicle')return void refreshGarage().catch(()=>{});
        if(kind!=='outfit')refreshParty();
        else if(social.changeCollection)social.changeCollection(next);
        else replaceLocalPlayer();
      },
      finish(next){
        profile=next;
        if(social.changeProfile)social.changeProfile(next);
        else replaceLocalPlayer();
      }});
  };
  let revision=0;
  async function replaceLocalPlayer(){
    const request=++revision;
    const next=await createDressedPlayer(scene,profile?.look??0,boutique.equipped?.outfit,profile?.extras);
    if(request!==revision)return next.dispose();
    const prev=world.player;
    next.group.position.copy(prev.group.position);
    next.group.quaternion.copy(prev.group.quaternion);
    next.group.visible=prev.group.visible;
    world.player=next;
    prev.dispose();
  }
  const wardrobeButton=document.querySelector('#wardrobe-button');
  wardrobeButton.disabled=false;
  wardrobeButton.onclick=()=>openWardrobe();
  phone=createStreetPhone({dialog:phoneDialog,player,garage:bikes.owned,
    summon:item=>hideSeek.active()||seated||transitionSeat||!player.grounded||player.crouched
      ?'Stand outdoors between games to call a ride.':bikes.summon(item),openVehicles:()=>openWardrobe('street-bicycle'),
    track:spot=>atlas.routeToPoint({id:spot.item,name:vehicleOffer(spot.type).name,point:[spot.x,spot.z],y:spot.y}),
    handsetOptions:{shortcuts:document.querySelector('#handset-shortcuts'),openApp:openPhone,clock:()=>localTime.textContent,currentRoom:()=>social.room?.(),
      joinRoom:(code,done)=>social.joinRoom?social.joinRoom(code,done):done('Join the shared street first.'),
      routeTo:id=>atlas.routeTo(id),openOrder:openOrders,shoot:streetPhoto}});
  if(visitParams.get('garage')==='1')queueMicrotask(()=>openPhone('rides'));
  handsetQuick.hidden=false;
  handsetQuick.onclick=()=>openPhone();
  const minimap=createMinimap({button:document.querySelector('.minimap'),player,atlas,liftControl,walkObjective:gardenWalk.objective});
  // The shared-street client is large and not needed to walk, so it loads after the street is up.
  // The friends preview and `?online` use TradeCity's own room server (server/rooms.mjs).
  if(sharedStreet){
    peopleButton.hidden=true;
    const entryX=player.x,entryZ=player.z;
    function onInitialSeat(slot){
      if(!directHaven||Math.hypot(player.x-entryX,player.z-entryZ)>.12||player.pose)return;
      const point=shopEntry(spawn,slot,physics);
      if(!point)return;
      Object.assign(player,point);
      capsule.place(player.x,player.y,player.z);
      updateCamera(1/60,true);
    }
    import('./online-street.js').then(({setupOnlineStreet})=>{
      social=setupOnlineStreet({scene,world,physics,player,onInitialSeat,tablePose:boardWorld.pieces.pose,watchingTable:()=>watchDialog.open||dining.seated||securityCrew.framing(),profile,onEmote(avatar,id,look){
        const sound=showEmote(avatar,id,look),at=avatar.group.position;
        if(sound)audio.cueAt(sound,at.x,at.z,{reach:EMOTE_REACH});
      },boutique,awayRest,maze,terrace,parkEvents,hideSeek,fameWall,chairMessage,dining,onTheme:setRoomTheme,onCity:setHostedCity,onInvitation(message){
        if(message.ticket)audio.feedback('invite');
        else if(message.error)audio.feedback('connection-error');
        showRoomInvite(message);
      },onRoomReady:()=>audio.feedback('joined'),onPresence:showPresence,onRoomJoin(error){
        if(!error)return;
        audio.feedback('connection-error');
        if(!modalOpen())roomInviteDialog.showModal();
        showRoomInvite({error});
      },voiceControls: {
        dialog: voiceDialog, button: voiceButton, talkButton: voiceTalkButton, speaker: voiceSpeaker,
        onStatus(state) {
          if(launchVoice.dataset.voiceState===state)return;
          launchVoice.dataset.voiceState=state;
          launchVoice.textContent=state==='on'?'Voice on':state==='starting'?'Voice on · connecting':'Voice off';
        },
        canTalk: () => !hideSeek.blocksVoice() && (!modalOpen() || boardPanel() && !voiceDialog.open) && hudMenu.hidden && !document.documentElement.hasAttribute('data-vendor-call') && !liftControl?.busy(),
      }});
      const claimGuest=async()=>{
        const account=await playerAccount().catch(()=>null);
        if(!account?.available&&!account?.profile)return;
        function apply(next){
          profile=next;
          social.changeProfile(next);
          if(next.plate!=='guest'){
            onGuestWin(null);
          }
        }
        if(account.profile?.name){
          setupDialog.close();
          apply(accountLook(account.profile,profile.look));
        }else showArrival(setupDialog,apply,{returning:profile,account});
      };
      if(profile?.plate==='guest'&&canClaimName)onGuestWin(claimGuest);
      profileButton.hidden = false;
      roomInviteButton.hidden = false;
      profileButton.onclick = () => {
        if (modalOpen() || liftControl?.busy()) return;
        setHudMenu(false);
        atlas.manual();
        resetInputs();
        const title = h('h1', { id: 'player-setup-title' }, profile.name);
        setupDialog.className = 'district-dialog player-panel account-panel';
        // A guest has no account to sign out of: for them the same button starts over.
        const leave = h('button.player-secondary', { onclick: signOutOfPreview }, 'Sign out');
        api('/auth/me').then(me => { if (!me?.user?.phone && !me?.user?.email) leave.textContent = 'Start over as someone new'; })
          .catch(() => { leave.textContent = 'Start over as someone new'; });
        setupDialog.replaceChildren(title, h('div.player-actions',
          profile.plate==='guest'&&canClaimName?h('button.district-primary',{onclick:claimGuest},'Claim my username'):null,
          h('button.player-secondary', { onclick: () => openWardrobe() }, 'Wardrobe'),
          h('button.player-secondary',{onclick:()=>showPlayerAccount(setupDialog,{look:profile.look,
            finish(next){profile=next;social.changeProfile(next);setupDialog.close();}})},'Account & nameplate'),
          leave,
          h('button.player-text', { onclick: () => setupDialog.close() }, 'Back to the street')));
        setupDialog.showModal();
      };
      if (openVoice) voiceButton.click();
    });
  }else if(!entryPreview) import('./street-room.js').then(({setupStreetRoom})=>{
    social=setupStreetRoom({scene,world,dialog:peopleDialog,button:peopleButton,player});
    peopleButton.disabled=false;
  });
  mapButton.disabled=false;
  controls.hidden = false;
  moveTools.hidden = false;
  const entry = createEntryEffect({scene,player,sound:audio.entry});
  if (entryPreview) {
    const {mountEntryPreview} = await import('./entry-preview.js');
    mountEntryPreview({ effects:entry, effect:visitParams.get('effect') });
  } else if(!gamePageButton){
    entry.play(nextEntryEffect(),{ delay:420, motion:!matchMedia('(prefers-reduced-motion: reduce)').matches });
  }
  let revealFrames=directHaven?2:0;
  if(!revealFrames)loader.done();
  progress.subscribe(news => { for (const { kind } of news) if (kind === 'paid' || kind === 'cash') audio.cue(kind === 'paid' ? 'pay' : 'cash'); });
  updateActiveOrders();
  setInterval(updateActiveOrders, 15_000);
  window.addEventListener('focus', updateActiveOrders);
  playing = true;
  if (wooButton) wooButton.disabled = false;
  if (sandboxArrival) openWooSandbox();
  ordersButton.disabled = false;
  guideButton.disabled = false;
  lastHint = null; locationLabel.textContent = '';
  updateHint();
  if (gamePageButton && !gamePageButton.hidden && !modalOpen()) gamePageButton.click();

  let previous = 0;
  let accumulated = 0;
  let gaitSpeed = 0;
  document.addEventListener('visibilitychange',()=>{previous=accumulated=0;});
  renderer.setAnimationLoop(timestamp => {
    if(document.hidden||gameAds?.transitioning()){previous=accumulated=0;health.reset();return;}
    // Battery saver draws at most 30 frames a second.
    const ocean=parkEvents.oceanView();
    const racing=!securityCrew.framing()&&(parkEvents.racing()||!!ocean);
    const cap=racing&&quality.mode==='auto'?0:quality.settings.fps;
    if(cap&&previous&&timestamp-previous<1000/cap-3)return;
    const dt = previous ? Math.min(.12, (timestamp - previous) / 1000) : fixedStep;
    previous = timestamp;

    restingPlayer?.restore();
    if(racing!==Boolean(raceView)){
      raceView=racing?raceResolution():null;
      cameraLayout=null;
      resetFpsCounter();
      accumulated=0;
      fit();
    }
    if(!racing)quality.sample(timestamp,dt);
    if(!securityCrew.framing())gamepad.tick();
    if(!flagship&&!storeTask&&performance.now()>retryStoreAt&&nearHaven())void prepareHaven();
    flagship?.update(dt,player,!modalOpen()&&!hideSeek.active()&&!bikes?.active()&&!convo);
    const hunting=hideSeek.active();
    updateClock(hunting);
    // The player is parked in the pits. Race physics and the room keep
    // running, but city AI and pedestrian physics need no catch-up steps.
    if(racing){
      if(quality.mode==='auto'&&raceView.sample(dt))fit();
      parkEvents.tick();
      social.tick(dt,0);
      parkEvents.renderSport(camera,dt);
      if(ocean)renderer.render(ocean,camera);
      else world.renderRace(renderer,camera,parkEvents.raceActors());
      if(!revealFrames)health.frame(timestamp,ocean?'sea':racing?'kart':hunting?'hunt':null);
    countDrawnFrame(timestamp);
      return;
    }
    if(!modalOpen()&&!hunting)atlas.update();
    if(walked>=280&&player.grounded&&Math.hypot(player.vx,player.vz)<.1&&
       !hunting&&!seated&&!transitionSeat&&!convo&&!flagship?.inside&&!liftControl.busy()&&canPauseForOffers()){
      walked=0;
      const owned=bikes.owned().length>0;
      offerVehicle(owned,()=>owned?openPhone('rides'):openWardrobe('street-bicycle'));
    }
    if(hunting)hideSeek.update();
    phone.render(dt,gameHour);
    parkEvents.tick();
    if(!hunting)fameWall.tick(Date.now());
    // During a long frame, cap catch-up work so one stall cannot trigger
    // seven more rounds of city AI and collisions on the next frame.
    accumulated = Math.min(accumulated+dt,3*fixedStep);
    while (accumulated >= fixedStep) {
      const moved = move(fixedStep);
      const speed = moved / fixedStep;
      gaitSpeed = speed;
      world.player.group.position.set(player.x,player.y,player.z);
      world.player.group.rotation.y = -player.facing;
      if(!hunting)party?.tick(fixedStep);
      world.tick(fixedStep,player,[],hunting?[]:party?.leaders());
      assistant.tick(fixedStep);
      physics.step();
      const glance = angleDelta(player.facing,player.yaw) * (1-THREE.MathUtils.smoothstep(speed,.06,.76));
      const onBike=bikes.active();
      if(onBike)bikes.place(world.player);
      const seatedRide=onBike&&!standingTransport(bikes.type());
      const foot=world.player.animate(fixedStep,onBike?0:speed,onBike?0:glance,Number(seatedRide||player.pose===1||player.pose===2||world.courseLife.cartLocation().driving),0,false,onBike&&!seatedRide?0:player.pose,player.jumpVelocity,player.windup);
      if(seated?.spot.tableId)boardWorld.pieces.pose(world.player);
      world.courseLife.pose(world.player);
      parkEvents.golfPose?.();
      if(onBike)bikes.pose();
      if(foot&&player.grounded)audio.step({
        foot,running:speed>3.55,quiet:player.crouched,paws:Boolean(world.player.pet),surface:inParkCommons(player.x,player.z)||onParkWalk(player.x,player.z)?'stone':onLakeside(player.x,player.z)?'grass':insidePark(player.x,player.z)?parkStepSurface(player.x,player.z):undefined,
      });
      raisePhone(fixedStep,world.player,phoneDialog.open);
      accumulated -= fixedStep;
    }
    social.tick(dt,gaitSpeed);
    securityCrew.tick(dt,hunting);
    tickEmotes(dt);
    world.player.group.visible=!watchDialog.open&&!hideSeek.watching()&&(securityCrew.framing()||!parkEvents.hidePlayer?.());
    if(restingPlayer && restingPlayer.avatar!==world.player){restingPlayer.dispose();restingPlayer=null;}
    skinHunter(world.player,hideSeek.hunter(),gaitSpeed);
    if((localAway||player.manualPose) && !restingPlayer)restingPlayer=createAwayRest(world.player,{clearance:awayRest.clearance});
    restingPlayer?.update(dt,localAway||player.manualPose,world.player.group.visible&&player.grounded&&(player.manualPose||player.pose===0&&!hunting)&&gaitSpeed<.2&&!seated&&!transitionSeat&&!liftControl.busy(),player.manualPose);
    world.kitchenSteam(dt,player);
    if(restaurantOpen&&!loadingService&&Math.abs(player.x)<10&&Math.abs(player.z+2)<11){
      loadingService=true;
      import('./wura-service-view.js').then(({tableService})=>{
        service=tableService(scene,audio,id=>social.sportAvatar?.(id),()=>world.player);
      }).catch(err=>console.error('Restaurant service unavailable',err));
    }
    service?.update(dt,player,dining.frame());
    if(securityCrew.framing()){
      if(cameraLayout!=='activity'){camera.clearViewOffset();cameraLayout='activity';}
      if(camera.fov!==61){camera.fov=61;camera.updateProjectionMatrix();}
      securityCrew.camera(camera);
    }else updateCamera(dt);
    world.cameraAt?.(camera.position,world.player?.group);
    if(!modalOpen()){
      updateBoardInvite(timestamp);
      if(!hunting){updateHint();updateTalkers();minimap.update(timestamp);}
    }
    positionAction();
    terrace.tick();
    tableWatch.tick();
    boardWorld.tick(dt);
    refreshBoardVoice();
    world.trackLight(player.x,player.z,player.y);
    engagement.tick(timestamp, player, camera, world.walls, !modalOpen() && hudMenu.hidden);
    // Lift: a chime and the doors whenever the car opens at a floor.
    const liftPhase=liftControl.info().phase;
    if(liftPhase!==lastLiftPhase){if(liftPhase==='open'||liftPhase==='arrive'){audio.cue('lift-ding');audio.cue('lift-doors');}lastLiftPhase=liftPhase;}
    // Traffic, animals and the town around you, heard from where the player stands and facing the camera's way.
    camera.getWorldDirection(listenDirection);
    const streetSound=world.soundState();
    audio.ride(bikes.active()?{type:bikes.type(),speed:bikes.speed()}:null,dt);
    audio.update(dt,{x:player.x,y:player.y,z:player.z,fx:listenDirection.x,fz:listenDirection.z,hour:hunting?20.45:gameHour,lift:liftPhase==='ride'||liftPhase==='call',...streetSound,hunting,huntTension:hideSeek.tension(),
    music:hunting||phone.radioPlaying()?[]:[...musicAround({x:player.x,z:player.z,y:player.y,kitchen:inRoom()},gameHour),...world.music()]});
    if(!sayLayer.hidden)drawBubbles(camera);
    entry.tick(timestamp);
    if(!securityCrew.framing())parkEvents.renderSport(camera,dt);
    if(camera.position.z>237&&camera.position.x<20)world.trackLight(camera.position.x,camera.position.z,camera.position.y);
    if(!hideSeek.renderCapture(renderer,camera.aspect))renderer.render(scene, camera);
    retail.showroom?.render(renderer,dt);
    if(revealFrames>0&&--revealFrames===0)loader.done();
    if(!revealFrames)health.frame(timestamp,ocean?'sea':racing?'kart':hunting?'hunt':null);
    countDrawnFrame(timestamp);
  });

  if (import.meta.env.DEV) globalThis.__TC_DEBUG__ = { renderer, scene, camera, player, audio, physics, world,
    get flagship(){return flagship;},get seat() { return transitionSeat; }, get social() { return social.info(); }, get party() { return party; },
    bikes, keys, move, interact,
    teleport(x, z, y = 0) { player.x = x; player.y = y; player.z = z; capsule.place(x, y, z); },
    // Walks with a held key for `seconds` of game time, independent of the frame rate; returns the path.
    walk(seconds, key = 'w') {
      keys.add(key); const path = [];
      for (let i = 0; i < seconds / fixedStep; i++) {
        move(fixedStep); party?.tick(fixedStep); world.tick(fixedStep, player, [], party?.leaders()); physics.step();
        if (i % 30 === 0) path.push([+player.x.toFixed(2), +player.z.toFixed(2)]);
      }
      keys.delete(key); return path;
    } };
  if (new URLSearchParams(location.search).has('ohmygamePlaytest')) {
    const posePoint = new THREE.Vector3();
    globalThis.__OHMYGAME_PLAYTEST__ = {
      snapshot: () => ({
        position: { x: Number(player.x.toFixed(2)), z: Number(player.z.toFixed(2)) },
        area: currentShop(player.x,player.z,player.y)?.id ?? (insideMall(player.x,player.z)?'mall':inRoom()?'restaurant':inExchange(player.x,player.z)?exchange.id:insidePark(player.x,player.z)?'accra-park':inGarden(player.x,player.z)?garden.id:inGardenDistrict(player.x,player.z)?'garden district':inCourtyard(player.x,player.z)?'palm court':eastLocation(player.x,player.z)?.toLowerCase()??(player.x>17&&player.z>20?'market lane':'street')), navigation:atlas.info(), atCounter: counterRange(),
        mallLevel:insideMall(player.x,player.z)?floorNumber(player.y):null,lift:liftControl.info(),
        shared:social.info(), theme:roomTheme, audio:audio.info(), ambientShoppers:world.ambientCount(), ticket: dialog.open, pedestrians:world.positions(), pedestrianGaits:world.pedestrianGaits(), floorHeight:Number(player.y.toFixed(3)),
        gardenWalk:gardenWalk.info(),maze:maze.info(),terrace:terrace.info(),boardWorld:boardWorld.info(),watch:tableWatch.info(),liveTables,chair:seated?.spot,parkEvents:parkEvents.info(),hideSeek:hideSeek.info(),minimap:minimap.info(), viewYaw:player.yaw, facing:player.facing, streetLife:world.streetState(),
        avatarPose: {
          speed: +gaitSpeed.toFixed(3),
          joints: Object.fromEntries(['Hips','LeftFoot','RightFoot','Head'].map(name => {
            const joint = world.player.body.getObjectByName(name);
            return [name, joint.getWorldPosition(posePoint).toArray().map(v => +v.toFixed(4))];
          })),
          headYaw: +world.player.body.getObjectByName('Head').rotation.y.toFixed(3),
        },
        walkView:walkViews[walkView],camera: Number(cameraDistance.toFixed(2)), pose: player.pose, grounded: player.grounded,
        drawCalls: renderer.info.render.calls,
      }),
    };
  }
}

async function signOutOfPreview() {
  const button = setupDialog.querySelector('button:focus');
  if (button) button.disabled = true;
  try {
    await api('/auth/signout', { method: 'POST' });
    clearPlayerProfile();
    location.reload();
  } catch (error) {
    setupDialog.append(h('p.setup-error', { role: 'alert' }, error.message));
    if (button) button.disabled = false;
  }
}

let canClaimName=false;
async function startVisit() {
  if(sharedStreet)trackStep('entry');
  const enter = (profile, openVoice) => {
    if(sharedStreet){
      trackStep('loading');
      if(profile?.plate!=='guest')wardrobeReady=api('/boutique').catch(()=>null);
    }
    const health=clientHealth(canvas,mobile,()=>insideMall(player.x,player.z)?'mall':'street');
    return run(profile, openVoice, health).catch(error => {
      health.error('load-failed');loader.failed();
      console.error('TradeCity could not open the 3D visit:', error);
      hint.textContent = 'The city couldn’t load. Please reload.';
    });
  };
  const profile = savedPlayerProfile();
  const account = sharedStreet ? await playerAccount().catch(()=>null) : null;
  canClaimName=!!account?.available;
  const openVoice=visitParams.get('voice')==='1';
  if(account?.profile?.name){enter(accountLook(account.profile,profile?.look??0),openVoice);return;}
  if(sharedStreet && (visitParams.get('choose-account')==='1'||!(profile&&recentlyChoseGuest()&&!account?.profile))){
    showArrival(setupDialog,enter,{returning:profile,account,voice:openVoice});
  }else if(visitParams.get('enter')==='1'){
    const guest=profile??guestPlayerProfile();
    savePlayerProfile(guest);
    enter(guest,openVoice);
  }else enter(profile);
}
const orderCode = new URLSearchParams(location.search).get('order');
if (/^TC-[2-9A-HJ-NP-Z]{6}$/.test(orderCode ?? '')) {
  openOrders(orderCode, true);
  ordersDialog.addEventListener('close', startVisit, { once: true });
} else startVisit();

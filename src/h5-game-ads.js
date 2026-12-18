import {optionalMetrics} from './privacy-choice.js';
import { api } from './business/kit.js';

const cooldown = 4 * 60_000;
const storageKey = 'tradecity.last-game-ad';
const resultRounds = new WeakMap();
let preloadForRound;

export function markAdBreak(result, round, game) {
  if (game) resultRounds.set(result, { round, game });
  return result;
}

export function prepareGameAd(round) {
  preloadForRound?.(round);
}

function loadGoogle(publisher, sound) {
  const tag = document.createElement('script');
  tag.async = true;
  tag.crossOrigin = 'anonymous';
  tag.dataset.adClient = publisher;
  tag.dataset.adFrequencyHint = '240s';
  tag.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + publisher;
  return new Promise(resolve => {
    const timeout = setTimeout(() => resolve(false), 8000);
    const ready = ok => { clearTimeout(timeout); resolve(ok); };
    tag.onerror = () => ready(false);
    window.adsbygoogle ??= [];
    window.adBreak ??= config => window.adsbygoogle.push(config);
    window.adConfig ??= window.adBreak;
    window.adConfig({ preloadAdBreaks:'on', sound:sound()?'on':'off', onReady:() => ready(true) });
    document.head.append(tag);
  });
}

function lastShownAt() {
  try { return Number(localStorage.getItem(storageKey)) || 0; }
  catch { return 0; }
}

export function mountGameAds({ eligibleRoom, mayPause, pause, sound }) {
  const seen = new WeakSet(), exited = new WeakSet();
  let rounds = 0, lastShown = lastShownAt(), readyPublisher, requestedPublisher, loading, pending, publisher;
  const coolingDown = () => Date.now() - Math.max(lastShown,lastShownAt()) < cooldown;

  async function checkEligibility(timeout) {
    // No third-party ads before a dedicated advertising consent flow.
    if(!optionalMetrics()||!window.tradecityAdConsent)return null;
    const response = await api('/h5-ads', { signal:AbortSignal.timeout(timeout) }).catch(() => null);
    return /^ca-pub-\d{16}$/.test(response?.publisher ?? '') ? response.publisher : null;
  }

  preloadForRound = round => {
    if (seen.has(round) || !eligibleRoom()) return;
    seen.add(round);
    if (++rounds < 2 || coolingDown() || loading) return;
    loading = checkEligibility(2000).then(async id => {
      publisher = id;
      if (!id || !eligibleRoom() || requestedPublisher) return;
      requestedPublisher = id;
      if (await loadGoogle(id,sound)) readyPublisher = id;
    }).finally(() => { loading = null; });
  };

  document.addEventListener('close', async event => {
    const panel = event.target;
    if (panel.dataset?.escortLanded) return;
    const result = panel.querySelector?.('.match-result');
    const placement = resultRounds.get(result);
    if (!placement || exited.has(placement.round)) return;
    exited.add(placement.round);
    if (rounds < 2 || pending || coolingDown() || !publisher || readyPublisher !== publisher ||
        document.hidden || !eligibleRoom() || !mayPause()) return;

    const request = { paused:true };
    pending = request;
    pause(true);
    let watchdog;
    const unpause = () => {
      if (pending !== request || !request.paused) return;
      request.paused = false;
      pause(false);
    };
    const resume = () => {
      if (pending !== request) return;
      clearTimeout(watchdog);
      unpause();
      pending = null;
    };
    try {
      const current = await checkEligibility(350);
      if (current !== publisher || !eligibleRoom() || document.hidden) { resume(); return; }
      watchdog = setTimeout(unpause, 1800);
      window.adConfig({ sound:sound()?'on':'off' });
      window.adBreak({
        type:'browse',
        name:placement.game.replaceAll('-','_') + '_result_exit',
        beforeAd() {
          if (pending !== request) return;
          clearTimeout(watchdog);
          if (!request.paused) { request.paused = true; pause(true); }
          lastShown = Date.now();
          try { localStorage.setItem(storageKey,String(lastShown)); } catch {}
          watchdog = setTimeout(unpause,120_000);
        },
        afterAd:resume,
        adBreakDone:resume,
      });
    } catch { resume(); }
  }, true);

  return { transitioning:() => Boolean(pending?.paused) };
}

import { onSoundLevels, soundLevels } from './sound-levels.js';
import manifest from './sound-manifest.json';

const files = import.meta.glob('./assets/sound/*.mp3', { query:'?url', import:'default', eager:true });

export function createHomePreviewVoice(onBlocked) {
  const speech = window.speechSynthesis;
  let environment = soundLevels().environment / 100, previewVolume = 0;
  onSoundLevels(levels => { environment = levels.environment / 100; if (audio) audio.volume = previewVolume * environment; });
  let audio, active, firstSpoke, blocked = false, requested = 0;
  const supported = Boolean(speech) || Object.keys(manifest.clips).some(id => id.startsWith('preview-'));

  function stop() {
    requested++;
    audio?.pause();
    if (active) speech?.cancel();
    active = null;
  }
  function fail(error, request) {
    if (request !== requested) return;
    if (error === 'not-allowed' || error === 'NotAllowedError') {
      blocked = true;
      onBlocked();
    }
  }

  return {
    supported,
    get blocked() { return blocked; },
    unlock() {
      if (blocked) {
        stop();
        blocked = false;
        onBlocked();
      }
    },
    speak(cue) {
      if (!supported || blocked || active === cue.id) return;
      stop();
      const request = requested;
      const since = performance.now();
      firstSpoke ??= since;
      previewVolume = Math.min(.86, .47 + (since - firstSpoke) / 7000);
      const file = files['./assets/sound/' + manifest.clips[cue.clip]?.files[0]];
      active = cue.id;
      if (file) {
        audio ??= new Audio();
        audio.src = file;
        audio.volume = previewVolume * environment;
        audio.play().catch(error => fail(error.name, request));
      } else if (speech) {
        const line = new SpeechSynthesisUtterance(cue.text);
        const local = speech.getVoices().filter(voice => voice.localService && voice.lang.toLowerCase() === cue.locale.toLowerCase());
        line.lang = cue.locale;
        line.voice = local[cue.role === 'buyer' || cue.role === 'second' ? 1 : 0] ?? local[0] ?? null;
        line.rate = .96;
        line.volume = previewVolume * environment;
        line.onerror = event => fail(event.error, request);
        speech.speak(line);
      }
    },
    stop,
  };
}

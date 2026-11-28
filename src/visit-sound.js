// Short filtered noise and a room-tone crossfade keep the optional mix quiet.
export function createVisitSound() {
  let context;
  let outdoor;
  let indoor;
  let output;
  let noise;
  let enabled = false;
  let inRoom = false;

  function filter(type, frequency, q = 1) {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    return node;
  }

  function ambient(buffer, frequency, type) {
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = 0;
    source.connect(filter(type, frequency, .3)).connect(gain).connect(output);
    source.start();
    return gain.gain;
  }

  function mix() {
    if (!context) return;
    const now = context.currentTime;
    outdoor.setTargetAtTime(inRoom ? .028 : .10, now, .28);
    indoor.setTargetAtTime(inRoom ? .115 : .005, now, .23);
    output.gain.setTargetAtTime(enabled ? .45 : 0, now, .04);
  }

  function prepare() {
    if (context) return true;
    if (!window.AudioContext) return false;
    context = new window.AudioContext();
    noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const samples = noise.getChannelData(0);
    let filtered = 0;
    for (let i = 0; i < samples.length; i++) {
      filtered = (filtered * .917) + (Math.random() * 2 - 1) * .083;
      samples[i] = filtered;
    }
    output = context.createGain();
    output.gain.value = 0;
    output.connect(context.destination);
    outdoor = ambient(noise, 480, 'lowpass');
    indoor = ambient(noise, 138, 'bandpass');
    return true;
  }

  function toggle() {
    if (!prepare()) return false;
    enabled = !enabled;
    if (enabled) context.resume().catch(() => {});
    mix();
    return enabled;
  }

  function setRoom(value) {
    if (inRoom === value) return;
    inRoom = value;
    mix();
  }

  function step() {
    if (!enabled || context.state !== 'running') return;
    const now = context.currentTime;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = noise;
    const tone = filter('bandpass', inRoom ? 960 : 470, .84);
    source.connect(tone).connect(gain).connect(output);
    gain.gain.setValueAtTime(.001, now);
    gain.gain.exponentialRampToValueAtTime(inRoom ? .32 : .25, now + .014);
    gain.gain.exponentialRampToValueAtTime(.001, now + .13);
    source.start(now, Math.random() * 2, .14);
  }

  function serve() {
    if (!enabled || context.state !== 'running') return;
    const now = context.currentTime;
    for (const frequency of [845,1672]) {
      const ring = context.createOscillator();
      const gain = context.createGain();
      ring.frequency.value = frequency;
      gain.gain.setValueAtTime(.045,now);
      gain.gain.exponentialRampToValueAtTime(.0001,now+.21);
      ring.connect(gain).connect(output);
      ring.start();
      ring.stop(now+.23);
    }
  }

  return { toggle, setRoom, step, serve };
}

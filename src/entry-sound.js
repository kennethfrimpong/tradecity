// Short, quiet cues. Each note is [delay, start Hz, end Hz, length, level, waveform].
const notes = {
  lantern: [[.01,440,440,.33,.07], [.14,659,659,.42,.065], [.29,880,880,.5,.045]],
  ribbon: [[.05,310,620,.36,.055,'triangle'], [.18,465,930,.42,.04,'triangle'], [.34,1245,1245,.27,.025]],
  stamp: [[0,135,53,.18,.13,'triangle'], [.035,294,248,.24,.052]],
  tide: [[0,530,375,.32,.09], [.17,711,492,.37,.062], [.34,925,640,.4,.044]],
  petals: [[.015,659,625,.22,.057,'triangle'], [.16,524,496,.24,.051,'triangle'], [.32,392,370,.28,.046,'triangle']],
  sunburst: [[.01,587,587,.36,.065], [.035,740,740,.4,.053], [.065,880,880,.44,.052], [.11,1175,1175,.37,.027]],
};

export function playEntrySound(context,output,id) {
  const now = context.currentTime;
  for (const [delay,from,to,duration,volume,wave = 'sine'] of notes[id] ?? []) {
    const start = now + delay, end = start + duration;
    const note = context.createOscillator(), envelope = context.createGain();
    note.type = wave;
    note.frequency.setValueAtTime(from,start);
    note.frequency.exponentialRampToValueAtTime(to,end);
    envelope.gain.setValueAtTime(.001,start);
    envelope.gain.exponentialRampToValueAtTime(volume,start + .035);
    envelope.gain.exponentialRampToValueAtTime(.001,end);
    note.connect(envelope).connect(output);
    note.start(start);
    note.stop(end);
    note.onended = () => { note.disconnect(); envelope.disconnect(); };
  }
}

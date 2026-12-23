// audio.js: an original score written on the spot from the city's `music` settings. No samples, no recordings.
const R = s => () => { s = (s * 16807 + 11) % 2147483647; return (s & 0xffffff) / 0x1000000; };
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
// 16 steps. D low hit, T high rim, k soft ghost
const DRUMS = { maqsum: 'D.T...T.D...T.kk', walk: 'D...T...D.k.T...', heart: 'D..D....D..D..k.', taiko: 'D.....D.D...T...', samba: 'D.kTk.T.D.kTk.TT', waltz: 'D...T...T...', none: '' };
/** music: {root: midi note, scale: [semitones], bpm, drum: name or 16-step string, lead: brightness 0..1, decay: seconds, seed} */
export function score(ctx, out, music = {}) {
  const m = { root: 50, scale: [0, 2, 3, 5, 7, 9, 10], bpm: 80, drum: 'walk', lead: .5, decay: 2.2, seed: 5, ...music };
  const step = 60 / m.bpm / 4, pat = DRUMS[m.drum] ?? m.drum, len = pat.length || 16, q = R(m.seed), cache = {};
  const bus = ctx.createGain(); bus.gain.value = 1.25; const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; bus.connect(comp).connect(out);
  const ir = ctx.createBuffer(2, ctx.sampleRate * 2.8, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
  const rev = ctx.createConvolver(); rev.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .32; rev.connect(wet).connect(bus);
  const send = n => { n.connect(bus); n.connect(rev); };
  const deg = d => { const n = m.scale.length, o = Math.floor(d / n); return m.root + o * 12 + m.scale[((d % n) + n) % n]; };
  function pluckBuffer(note) { // Karplus-Strong string
    if (cache[note]) return cache[note]; const sr = ctx.sampleRate, N = Math.round(sr / hz(note)), L = Math.floor(sr * m.decay), b = ctx.createBuffer(1, L, sr), d = b.getChannelData(0), ring = new Float32Array(N); let lp = 0;
    for (let i = 0; i < N; i++) { lp += (.25 + .7 * m.lead) * ((Math.random() * 2 - 1) - lp); ring[i] = lp; }
    const damp = Math.pow(.001, N / sr / m.decay); let p = 0; for (let i = 0; i < L; i++) { const n = (p + 1) % N; d[i] = ring[p]; ring[p] = (ring[p] * (.5 + m.lead * .2) + ring[n] * (.5 - m.lead * .2)) * damp; p = n; if (i > L - 2000) d[i] *= (L - i) / 2000; }
    return cache[note] = b; }
  function pluck(note, t, v = .5, pan = 0) { const s = ctx.createBufferSource(); s.buffer = pluckBuffer(note); const g = ctx.createGain(); g.gain.value = v; const p = ctx.createStereoPanner(); p.pan.value = pan; s.connect(g).connect(p); send(p); s.start(t); }
  function pad(notes, t, dur, v) { notes.forEach((n, i) => { for (const det of [-5, 5]) { const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = det; f.type = 'lowpass'; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(700, t + dur * .5); f.frequency.linearRampToValueAtTime(260, t + dur * 1.2); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * (i ? .6 : 1), t + dur * .35); g.gain.linearRampToValueAtTime(0, t + dur * 1.25); o.connect(f).connect(g); send(g); o.start(t); o.stop(t + dur * 1.3); } }); }
  const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); { const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  function drum(k, t, v) { const g = ctx.createGain(); if (k === 'D') { const o = ctx.createOscillator(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(58, t + .12); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .5); o.connect(g); o.start(t); o.stop(t + .5); } else { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = nb; f.type = 'bandpass'; f.frequency.value = k === 'T' ? 2300 : 1300; f.Q.value = 1.6; g.gain.setValueAtTime(v * (k === 'T' ? .55 : .2), t); g.gain.exponentialRampToValueAtTime(.001, t + .09); s.connect(f).connect(g); s.start(t); s.stop(t + .12); } send(g); }
  const roots = [0, 0, 3, 4, 0, 5, 3, 4]; let phrase = [], pos = 7;
  return {
    barLength: step * len,
    /** Schedule bar n at time t. power 0..1 adds layers. */
    bar(n, t, power) {
      const r = roots[n % roots.length]; if (n % 2 === 0) pad([deg(r) - 12, deg(r + 4) - 12, deg(r + 2)], t, step * len * 2, .035 + .02 * power);
      if (n % 4 === 0) { phrase = []; for (let i = 0; i < len; i++) { if (q() < (i % 4 === 0 ? .75 : i % 2 === 0 ? .4 : .12)) { pos += Math.round((q() - .5) * 4.4); pos = Math.max(3, Math.min(15, pos)); phrase.push([i, i % 8 === 0 ? pos - ((pos - r) % 7) % 3 : pos]); } } }
      if (n > 0) phrase.forEach(([i, d]) => { if (q() < .5 + power * .5) pluck(deg(d), t + i * step + (q() - .5) * .012, .26 + .16 * q(), (q() - .5) * .6); });
      for (let i = 0; i < len; i += 4) if (power > .3) pluck(deg(r) - 12, t + i * step, .2 * power);
      if (power > .16) [...pat].forEach((k, i) => k !== '.' && drum(k, t + i * step, (.2 + .34 * power) * (.85 + .3 * q())));
    },
    chime(t) { [0, 2, 4, 7, 9, 11].forEach((d, i) => pluck(deg(d + 7), t + i * .085, .3, i / 6 - .4)); },
    noise: nb, bus,
  };
}
export function liveAudio(music) {
  let ctx, s, master, wind, n = 0, next = 0, power = .1, muted = false;
  return {
    start() { if (ctx) return; try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } ctx.resume(); master = ctx.createGain(); master.gain.value = muted ? 0 : .9; master.connect(ctx.destination); s = score(ctx, master, music); next = ctx.currentTime + .15;
      const w = ctx.createBufferSource(); w.buffer = s.noise; w.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 480; f.Q.value = .6; wind = ctx.createGain(); wind.gain.value = 0; w.connect(f).connect(wind).connect(master); w.start(); },
    tick(p, speed) { power = p; if (!ctx) return; while (next < ctx.currentTime + .4) { s.bar(n++, Math.max(next, ctx.currentTime), power); next += s.barLength; } wind.gain.setTargetAtTime(.015 + .09 * speed, ctx.currentTime, .5); },
    chime() { ctx && s.chime(ctx.currentTime + .02); },
    mute(v) { muted = v; master?.gain.setTargetAtTime(v ? 0 : .9, ctx.currentTime, .08); },
    pause(v) { ctx && (v ? ctx.suspend() : ctx.resume().then(() => { next = Math.max(next, ctx.currentTime + .05); })); },
  };
}
/** Whole score as an AudioBuffer, for the MP4 export. cues: {chimes:[seconds], power: t=>0..1} */
export async function renderScore(music, seconds, cues) { const c = new OfflineAudioContext(2, Math.ceil(seconds * 44100), 44100), g = c.createGain(); g.gain.setValueAtTime(.9, 0); g.gain.setValueAtTime(.9, seconds - 3); g.gain.linearRampToValueAtTime(0, seconds); g.connect(c.destination); const s = score(c, g, music); for (let n = 0, t = .1; t < seconds; n++, t += s.barLength) s.bar(n, t, cues.power(t)); cues.chimes.forEach(t => s.chime(t)); return c.startRendering(); }

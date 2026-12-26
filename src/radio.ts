/**
 * The boombox. Every station is an original tune, written here as patterns and
 * played live by the browser, so there are no recordings and nothing to license.
 */
interface Station {
  name: string; style: string; bpm: number; swing: number;
  /** One chord per bar, as MIDI notes. */
  chords: number[][];
  /** Sixteen steps per bar: x hits, . rests. */
  kick: string; snare: string; hat: string;
  /** Bass steps, in semitones above the chord's lowest note. */
  bass: (number | null)[];
  /** Eighth notes for each bar of the tune, as MIDI notes; 0 rests. */
  lead: number[][];
  leadWave: OscillatorType; stabs: string; pad: number;
}
const _ = null;
export const STATIONS: Station[] = [
  { name: 'Bubblegum FM', style: 'Pop', bpm: 116, swing: 0.04, chords: [[57, 60, 64], [53, 57, 60], [48, 55, 64], [55, 59, 62]],
    kick: 'x...x...x...x...', snare: '....x.......x..x', hat: '..x...x...x...x.', bass: [0, _, _, 0, _, _, 12, _, 0, _, _, 0, _, 7, 12, _],
    lead: [[76, 0, 76, 79, 0, 76, 74, 72], [72, 0, 72, 74, 76, 0, 69, 0], [67, 72, 0, 76, 0, 74, 72, 0], [74, 0, 71, 0, 74, 76, 79, 0], [81, 0, 79, 76, 0, 76, 79, 0], [77, 0, 76, 72, 0, 69, 72, 0], [76, 76, 0, 79, 0, 76, 74, 72], [74, 0, 79, 0, 83, 0, 0, 0]], leadWave: 'square', stabs: '..x..x....x..x..', pad: 0.5 },
  { name: 'Velour 94', style: 'R&B', bpm: 92, swing: 0.16, chords: [[50, 57, 60, 65], [55, 58, 62, 65], [48, 55, 58, 64], [53, 57, 60, 64]],
    kick: 'x..x..x...x.....', snare: '....x.......x...', hat: 'x.xxx.x.x.xxx.xx', bass: [0, _, _, 0, _, _, 7, _, _, _, 0, _, 10, _, 12, _],
    lead: [[0, 77, 76, 74, 0, 72, 0, 69], [0, 0, 70, 74, 0, 77, 0, 0], [0, 76, 74, 72, 0, 70, 0, 67], [0, 0, 69, 72, 76, 0, 0, 0], [81, 0, 77, 0, 76, 74, 0, 72], [0, 74, 0, 70, 0, 0, 0, 0], [79, 0, 76, 0, 74, 72, 0, 70], [0, 72, 0, 69, 0, 0, 0, 0]], leadWave: 'triangle', stabs: 'x.....x.........', pad: 0.9 },
  { name: 'Two-Step Radio', style: 'Garage', bpm: 131, swing: 0.2, chords: [[52, 59, 62, 67], [57, 60, 64, 67], [50, 57, 60, 66], [55, 59, 62, 66]],
    kick: 'x.........x..x..', snare: '....x.......x...', hat: '..xx..x..xx...x.', bass: [0, _, _, 12, _, _, 0, _, _, 10, _, _, 7, _, _, 12],
    lead: [[0, 0, 79, 0, 78, 0, 74, 0], [0, 76, 0, 0, 72, 0, 0, 0], [0, 0, 78, 0, 76, 0, 74, 0], [0, 71, 0, 74, 0, 0, 0, 0], [83, 0, 0, 79, 0, 78, 0, 74], [0, 0, 76, 0, 79, 0, 0, 0], [81, 0, 0, 78, 0, 76, 0, 74], [0, 74, 71, 0, 67, 0, 0, 0]], leadWave: 'triangle', stabs: '...x..x....x..x.', pad: 0.4 },
  { name: 'Glowstick', style: 'Dance', bpm: 138, swing: 0, chords: [[57, 64, 69, 72], [53, 60, 69, 72], [60, 64, 67, 72], [55, 62, 67, 71]],
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: [_, _, 0, 0, _, _, 0, 0, _, _, 0, 0, _, _, 0, 12],
    lead: [[81, 0, 76, 0, 79, 0, 76, 74], [72, 0, 76, 0, 77, 0, 76, 0], [79, 0, 76, 0, 72, 0, 74, 76], [74, 0, 71, 0, 74, 0, 79, 0], [84, 0, 81, 0, 79, 0, 76, 79], [81, 0, 77, 0, 76, 0, 72, 0], [79, 0, 84, 0, 83, 0, 79, 76], [79, 0, 0, 0, 74, 0, 0, 0]], leadWave: 'sawtooth', stabs: 'x.xx.xx.x.xx.xx.', pad: 0.35 },
];

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise(ctx: BaseAudioContext) {
  let b = noises.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noises.set(ctx, b);
  }
  return b;
}
function tone(ctx: BaseAudioContext, out: AudioNode, type: OscillatorType, f: number, at: number, len: number, vol: number, cutoff = 6000, detune = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createBiquadFilter();
  o.type = type; o.frequency.value = f; o.detune.value = detune; l.frequency.value = cutoff;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.008); g.gain.setValueAtTime(vol, at + len * 0.5); g.gain.exponentialRampToValueAtTime(0.0008, at + len);
  o.connect(l).connect(g).connect(out); o.start(at); o.stop(at + len + 0.02);
}
function hit(ctx: BaseAudioContext, out: AudioNode, at: number, len: number, vol: number, type: BiquadFilterType, f: number) {
  const s = ctx.createBufferSource(), g = ctx.createGain(), l = ctx.createBiquadFilter();
  s.buffer = noise(ctx); l.type = type; l.frequency.value = f;
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0008, at + len);
  s.connect(l).connect(g).connect(out); s.start(at); s.stop(at + len);
}

export const stepLength = (s: Station) => 60 / s.bpm / 4;
/** Schedules one sixteenth note. The tune is eight bars; the lead rests every other time round. */
export function playStep(ctx: BaseAudioContext, out: AudioNode, s: Station, step: number, at0: number) {
  const len = stepLength(s), n = step % 16, bar = Math.floor(step / 16), chord = s.chords[bar % s.chords.length]!;
  const at = at0 + (n % 2 ? len * s.swing * 2 : 0);
  if (s.kick[n] === 'x') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(44, at + 0.11);
    g.gain.setValueAtTime(0.75, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.24);
    o.connect(g).connect(out); o.start(at); o.stop(at + 0.26);
  }
  if (s.snare[n] === 'x') { hit(ctx, out, at, 0.16, n % 4 ? 0.12 : 0.34, 'highpass', 1500); tone(ctx, out, 'triangle', 190, at, 0.09, 0.16); }
  if (s.hat[n] === 'x') hit(ctx, out, at, 0.045, 0.13, 'highpass', 8000);
  const b = s.bass[n];
  if (b !== null && b !== undefined) tone(ctx, out, 'sawtooth', hz(chord[0]! - 12 + b), at, len * 1.7, 0.24, 520);
  if (s.stabs[n] === 'x') for (const c of chord) for (const d of [-7, 7]) tone(ctx, out, 'sawtooth', hz(c + 12), at, len * 1.3, 0.024, 2600, d);
  if (n === 0) for (const c of chord) tone(ctx, out, 'triangle', hz(c), at, len * 15.5, 0.07 * s.pad, 1500);
  const round = Math.floor(bar / 8);
  if (n % 2 === 0 && round % 2 === 0) {
    const note = s.lead[bar % 8]![n / 2]!;
    if (note) { tone(ctx, out, s.leadWave, hz(note), at, len * 2.1, 0.085, 3200, 4); tone(ctx, out, s.leadWave, hz(note), at + len * 3, len * 1.8, 0.022, 2200, -5); }
  }
}

/* ---------- Player ---------- */
export interface RadioState { on: boolean; station: number; volume: number }
const KEY = 'styleswap-radio';
function saved(): RadioState {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { on: false, station: (s.station | 0) % STATIONS.length || 0, volume: typeof s.volume === 'number' ? Math.min(1, Math.max(0, s.volume)) : 0.5 }; }
  catch { return { on: false, station: 0, volume: 0.5 }; }
}
let state = saved();
const listeners = new Set<() => void>();
let ctx: AudioContext | null = null, master: GainNode | null = null, bus: GainNode | null = null, timer = 0, step = 0, next = 0;

function set(s: Partial<RadioState>) { state = { ...state, ...s }; localStorage.setItem(KEY, JSON.stringify(state)); listeners.forEach((l) => l()); }
function hush() {
  clearInterval(timer);
  if (bus && ctx) { const old = bus; old.gain.setTargetAtTime(0, ctx.currentTime, 0.03); setTimeout(() => old.disconnect(), 300); }
  bus = null;
}
function start() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    const squash = ctx.createDynamicsCompressor();
    master.connect(squash).connect(ctx.destination);
  }
  void ctx.resume();
  master!.gain.value = state.volume;
  hush();
  bus = ctx.createGain();
  bus.connect(master!);
  step = 0; next = ctx.currentTime + 0.1;
  // Hidden tabs only get a timer tick a second, so stay well ahead.
  const tick = () => { while (bus && next < ctx!.currentTime + 1.6) { playStep(ctx!, bus, STATIONS[state.station]!, step++, next); next += stepLength(STATIONS[state.station]!); } };
  tick();
  timer = window.setInterval(tick, 200);
}
export const radio = {
  get: () => state,
  subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
  toggle() { if (state.on) { hush(); set({ on: false }); } else { set({ on: true }); start(); } },
  tune(by: number) { set({ station: (state.station + by + STATIONS.length) % STATIONS.length, on: true }); start(); },
  volume(v: number) { set({ volume: v }); if (master && ctx) master.gain.setTargetAtTime(v, ctx.currentTime, 0.02); },
};

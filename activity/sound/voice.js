// What comes out of a horse: snorts through the nose, and the voice, a buzz shaped by a long head.

import { envelope, filter, noise, noiseSource, vary, wobble } from './kit.js';

// Air blown out through the nostrils, fluttering them.
export function snort(out, t, strength = 1, seconds = 0.25) {
  const context = out.context;
  const flutter = new GainNode(context, { gain: 0.6 });
  wobble(context, flutter.gain, t, t + seconds, 32 * vary(0.2), 0.4);
  const source = noiseSource(context);
  source.connect(filter(context, 'bandpass', 650 * vary(0.15), 0.8))
    .connect(filter(context, 'lowpass', 2200))
    .connect(flutter)
    .connect(envelope(context, t, strength, 0.012, seconds))
    .connect(out);
  source.start(t, Math.random());
  source.stop(t + seconds + 0.02);
  return seconds + 0.02;
}

export function sniff(out, t, strength = 1) {
  return snort(out, t, 0.6 * strength, 0.08);
}

// A bump going up the nose: one long hard breath in, its pitch climbing as the nostril narrows.
export function bumpSnort(out, t) {
  noise(out, t, { freq: 900, to: 3200, q: 1.6, peak: 0.9, attack: 0.06, decay: 0.42 });
  snort(out, t, 0.5, 0.4);
  return 0.5;
}

export function gasp(out, t) {
  noise(out, t, { freq: 1500, to: 2600, q: 1.2, peak: 0.7, attack: 0.05, decay: 0.22 });
  voiced(out, t + 0.02, { from: 420, peak: 380, to: 360, seconds: 0.2, loud: 0.25, quiver: 0 });
  return 0.28;
}

// A whinny: up fast, then a long quivering fall.
export function whinny(out, t, seconds = 0.9) {
  const pitch = vary(0.08);
  voiced(out, t, { from: 620 * pitch, peak: 1050 * pitch, to: 420 * pitch, seconds, loud: 1, quiver: 0.07 });
  noise(out, t, { freq: 1800, q: 0.8, peak: 0.12, attack: 0.05, decay: seconds });
  return seconds + 0.05;
}

// A short voiced breath: one "ha" of a laugh, or one "huh" of a nicker.
export function ha(out, t, strength = 1, pitch = 320) {
  voiced(out, t, { from: pitch * 1.1, peak: pitch * 1.15, to: pitch * 0.85, seconds: 0.13, loud: 0.8 * strength, quiver: 0.04 });
  return 0.15;
}

export function nicker(out, t) {
  const pitch = 150 * vary(0.08);
  for (let i = 0; i < 4; i++) ha(out, t + i * 0.08, 0.55 - i * 0.1, pitch);
  return 0.47;
}

// A low, long groan out of a horse that has just watched its hand go over.
export function groan(out, t) {
  voiced(out, t, { from: 170, peak: 180, to: 105, seconds: 0.75, loud: 0.7, quiver: 0.02 });
  return 0.8;
}

// What a pull of Malört gets out of a horse: two dry heaves caught in the throat, then the lips flapping it away.
export function gag(out, t) {
  for (let i = 0; i < 2; i++) {
    voiced(out, t + i * 0.2, { from: 260 * vary(0.06), peak: 300, to: 190, seconds: 0.14, loud: 0.7, quiver: 0, rough: 0.6 });
  }
  noise(out, t, { freq: 700, q: 1.2, peak: 0.3, attack: 0.01, decay: 0.12 });
  voiced(out, t + 0.48, { from: 230, peak: 250, to: 140, seconds: 0.4, loud: 0.45, quiver: 0.05, rough: 0.3 });
  snort(out, t + 0.48, 0.9, 0.4);
  return 0.9;
}

// A huge yawn: a long breath in, then a voiced sigh sliding down.
export function yawn(out, t) {
  noise(out, t, { freq: 1100, to: 1600, q: 0.8, peak: 0.3, attack: 0.25, decay: 0.35 });
  voiced(out, t + 0.45, { from: 260, peak: 300, to: 130, seconds: 0.9, loud: 0.5, quiver: 0.01 });
  return 1.35;
}

// A horse in a rage: a whinny pushed to a scream, with the breath tearing at it.
export function scream(out, t) {
  const pitch = vary(0.06);
  voiced(out, t, { from: 750 * pitch, peak: 1350 * pitch, to: 520 * pitch, seconds: 1, loud: 1.2, quiver: 0.11 });
  noise(out, t, { type: 'highpass', freq: 2000, peak: 0.25, attack: 0.04, decay: 0.9 });
  return 1.05;
}

// A short roar from the chest between blows.
export function bellow(out, t) {
  voiced(out, t, { from: 190 * vary(0.08), peak: 240, to: 140, seconds: 0.35, loud: 1, quiver: 0.03 });
  snort(out, t, 0.5, 0.3);
  return 0.35;
}

export function huff(out, t) {
  return snort(out, t, 1.2, 0.5);
}

// The dealer, frightened: a thin, wavering whimper.
export function whimper(out, t) {
  voiced(out, t, { from: 520 * vary(0.05), peak: 570, to: 380, seconds: 0.5, loud: 0.45, quiver: 0.06 });
  return 0.5;
}

export function yelp(out, t) {
  voiced(out, t, { from: 700 * vary(0.06), peak: 950, to: 620, seconds: 0.14, loud: 0.8, quiver: 0 });
  return 0.14;
}

// The squeal horses make when they fight: high, flat and torn ragged, with the breath ripping through it.
export function squeal(out, t) {
  const pitch = vary(0.06);
  voiced(out, t, { from: 850 * pitch, peak: 1000 * pitch, to: 900 * pitch, seconds: 0.45, loud: 1.2, quiver: 0.03, rough: 0.5 });
  noise(out, t, { freq: 3000, q: 0.7, peak: 0.15, attack: 0.02, decay: 0.42 });
  return 0.47;
}

// Heaving something heavy: three grunts forced through the teeth, each harder, the nose blowing under them.
export function strain(out, t) {
  for (let i = 0; i < 3; i++) {
    const pitch = 150 + 12 * i;
    voiced(out, t + i * 0.16, { from: pitch, peak: pitch * 1.12, to: 130, seconds: 0.2, loud: 0.9 + 0.45 * i, quiver: 0.02, rough: 0.5 });
  }
  snort(out, t, 0.5, 0.5);
  return 0.52;
}

// The grunt behind a blow, harder with the blow.
export function effort(out, t, strength = 0.5) {
  voiced(out, t, { from: 210, peak: 235, to: 160, seconds: 0.16, loud: 1.2 + 1.2 * strength, quiver: 0, rough: 0.45 });
  return snort(out, t, 0.5 * strength, 0.1);
}

// The breath knocked out of a horse taking a blow: a short forced "huh" and the air after it.
export function winded(out, t, strength = 0.5) {
  const seconds = 0.12 + 0.12 * strength;
  voiced(out, t, { from: 380 * vary(0.08), peak: 420, to: 250, seconds, loud: 0.6 + 0.4 * strength, quiver: 0, rough: 0.3 });
  noise(out, t, { freq: 1200, to: 700, q: 0.8, peak: 0.3 + 0.3 * strength, attack: 0.005, decay: seconds + 0.1 });
  return seconds + 0.11;
}

// A whinny that gets no further than its first rise.
export function cutOffWhinny(out, t) {
  const cut = new GainNode(out.context, { gain: 1 });
  cut.gain.setValueAtTime(1, t + 0.26);
  cut.gain.linearRampToValueAtTime(0, t + 0.28);
  cut.connect(out);
  whinny(cut, t);
  return 0.28;
}

// Alarm: a sharp breath in and a loud snort out.
export function startle(out, t) {
  noise(out, t, { freq: 1800 * vary(0.1), q: 1, peak: 0.4, attack: 0.03, decay: 0.05 });
  return 0.08 + snort(out, t + 0.08, 1, 0.16);
}

// A sawtooth voice with a fast quiver, through the two resonances of a horse's head. `rough` tears at it from the
// throat, for voices pushed past what they can hold.
function voiced(out, t, { from, peak, to, seconds, loud, quiver, rough = 0 }) {
  const context = out.context;
  const end = t + seconds;
  const voice = new OscillatorNode(context, { type: 'sawtooth', frequency: from });
  voice.frequency.setValueAtTime(from, t);
  voice.frequency.exponentialRampToValueAtTime(peak, t + seconds * 0.18);
  voice.frequency.exponentialRampToValueAtTime(to, end);
  if (quiver) wobble(context, voice.detune, t, end, 13 * vary(0.1), quiver * 1200);
  const shaped = envelope(context, t, loud, seconds * 0.12, seconds * 0.88);
  for (const [freq, q, level] of [[950, 5, 0.6], [2400, 6, 0.3]]) {
    voice.connect(filter(context, 'bandpass', freq, q)).connect(new GainNode(context, { gain: level })).connect(shaped);
  }
  if (rough) {
    const throat = new GainNode(context, { gain: 1 - rough });
    wobble(context, throat.gain, t, end, 70 * vary(0.15), rough);
    shaped.connect(throat).connect(out);
  } else {
    shaped.connect(out);
  }
  voice.start(t);
  voice.stop(end);
}

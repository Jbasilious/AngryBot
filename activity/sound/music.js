// How a round ended, said by the bar's old upright piano and a double bass. Each gesture is bigger than the one
// before it: push, win, big win, blackjack; loss, big loss, broke.

import { filter, envelope, midiToHz, noise, tone, vary } from './kit.js';

const PARTIALS = [1, 0.45, 0.28, 0.16, 0.09];
const STRING_STIFFNESS = 0.0004;

// An upright a little out of tune: a few stretched partials, a felt hammer, each one dying faster than the last.
function piano(out, t, note, loud = 1, ring = 1.2) {
  const freq = midiToHz(note) * vary(0.003);
  PARTIALS.forEach((level, i) => {
    const n = i + 1;
    tone(out, t, { freq: freq * n * Math.sqrt(1 + STRING_STIFFNESS * n * n), peak: level * loud * 0.3, decay: ring / (1 + 0.6 * i) });
  });
  noise(out, t, { freq: Math.min(freq * 3, 4000), q: 0.8, peak: 0.08 * loud, decay: 0.03 });
  return ring;
}

// A plucked double bass string; `bend` slides the note by that many semitones as it rings.
function bass(out, t, note, loud = 1, ring = 0.7, bend = 0) {
  const context = out.context;
  const freq = midiToHz(note);
  const end = t + ring;
  const string = new OscillatorNode(context, { type: 'sawtooth', frequency: freq });
  string.frequency.setValueAtTime(freq, t);
  string.frequency.exponentialRampToValueAtTime(freq * 2 ** (bend / 12), end);
  const body = filter(context, 'lowpass', freq * 8, 1.5);
  body.frequency.setValueAtTime(freq * 8, t);
  body.frequency.exponentialRampToValueAtTime(freq * 1.5, t + 0.12);
  string.connect(body).connect(envelope(context, t, 0.55 * loud, 0.006, ring)).connect(out);
  string.start(t);
  string.stop(end);
  tone(out, t, { freq, to: freq * 2 ** (bend / 12), peak: 0.4 * loud, decay: ring * 0.8 });
  noise(out, t, { type: 'lowpass', freq: 350, peak: 0.25 * loud, decay: 0.025 });
  return ring;
}

function roll(out, t, notes, gap, loud, ring) {
  notes.forEach((note, i) => piano(out, t + i * gap, note, loud, ring));
  return (notes.length - 1) * gap + ring;
}

export function push(out, t) {
  return roll(out, t, [62, 69], 0.012, 0.7, 0.7);
}

export function win(out, t) {
  piano(out, t, 67, 0.8, 0.5);
  return 0.11 + roll(out, t + 0.11, [64, 72], 0.015, 0.9, 0.85);
}

export function bigWin(out, t) {
  bass(out, t, 36, 0.9, 0.9);
  return roll(out, t, [60, 64, 67, 72, 76], 0.045, 1, 1.1);
}

// The biggest moment: a long run up the keys over a walking bass, landing on a high chord struck twice.
export function blackjack(out, t) {
  bass(out, t, 36, 1, 0.5);
  bass(out, t + 0.28, 43, 1, 0.5);
  roll(out, t, [48, 52, 55, 60, 64, 67, 72, 76, 79], 0.06, 0.9, 0.7);
  bass(out, t + 0.56, 48, 1.1, 1.2);
  roll(out, t + 0.56, [72, 76, 79, 84], 0.02, 1.1, 1.0);
  return 0.8 + roll(out, t + 0.8, [72, 76, 79, 84, 88], 0.025, 1, 1.1);
}

export function loss(out, t) {
  bass(out, t, 45, 0.8, 0.35);
  return 0.16 + bass(out, t + 0.16, 40, 0.9, 0.6);
}

// Kept out of the low end and short, because the tantrum's slams follow straight after and own the bottom.
export function bigLoss(out, t) {
  bass(out, t, 46, 0.9, 0.22);
  bass(out, t + 0.14, 45, 0.9, 0.25);
  return 0.28 + roll(out, t + 0.28, [62, 65, 68], 0.018, 0.9, 0.7);
}

// Everything gone: a dark low chord, and the bass sinking under it.
export function broke(out, t) {
  roll(out, t, [38, 44, 50, 53], 0.02, 1, 1.6);
  return bass(out, t, 38, 1.2, 1.5, -5);
}

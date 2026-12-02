// The neck and its mane, and the head: skull, jowls, chin, forelock, ears and the wet nostrils. The eyes are
// in eyes.js.

import { MathUtils, SphereGeometry } from 'three';
import { coat, ear, face, hairTip, hairy, maned } from './coats.js';
import { loft, pivoted } from './shape.js';
import { NECK, POLL, onHead } from './skeleton.js';

// The head from the poll to the muzzle, each section by its profile: from the `top` of the face to the `bottom`
// of the jaw, measured `out` of the forehead (see onHead). Flat cheeks, a bony nose, a soft flared muzzle.
const HEAD = [
  { along: -0.06, top: 0.035, bottom: -0.085, w: 0.075 },
  { along: 0.03, top: 0.075, bottom: -0.17, w: 0.1, square: 0.3 },                  // poll, back of the jaw
  { along: 0.13, top: 0.072, bottom: -0.225, w: 0.112, square: 0.4, taper: 0.12 }, // eyes, cheeks
  { along: 0.24, top: 0.056, bottom: -0.18, w: 0.094, square: 0.4, taper: 0.28 },
  { along: 0.34, top: 0.044, bottom: -0.108, w: 0.07, square: 0.35, ridge: 0.008 }, // a dished face
  { along: 0.45, top: 0.042, bottom: -0.08, w: 0.062, square: 0.3, ridge: 0.006 },
  { along: 0.55, top: 0.04, bottom: -0.088, w: 0.08, square: 0.25 },               // flared nostrils
  { along: 0.62, top: 0.024, bottom: -0.074, w: 0.074, square: 0.1 },              // upper lip
  { along: 0.67, top: -0.003, bottom: -0.052, w: 0.05 },
];
const MUZZLE_FROM = 6; // the section of HEAD where the muzzle's colour starts
const EYE = { along: 0.15, out: -0.008, across: 0.09 };

// The neck rises from the withers to the poll: deep at the chest, arched along the crest, narrow at the throat.
// Its mane grows out of the crest and falls down the off side.
export function neckGeometry(look) {
  const color = look.coat;
  const neck = loft([
    { at: [0, 1.58, 0.25], w: 0.17, h: 0.2, color },
    { at: [0, 1.76, 0.3], w: 0.19, h: 0.27, color, mane: 0.01 },
    { at: [0, 1.95, 0.38], w: 0.17, h: 0.25, color, ridge: 0.025, mane: 0.028 },
    { at: [0, 2.14, 0.495], w: 0.135, h: 0.2, color, ridge: 0.035, mane: 0.04 },
    { at: [0, 2.33, 0.61], w: 0.106, h: 0.155, color, ridge: 0.022, mane: 0.042, taper: 0.15 },
    { at: [0, 2.49, 0.71], w: 0.09, h: 0.12, color, mane: 0.03 },
  ], { radial: 20, steps: 3, paint: maned(look) });
  return pivoted(NECK, neck);
}

// The skull and jaw, the jowls, the chin and lower lip, and the forelock parted into two locks.
export function headGeometry(look) {
  const sections = [];
  for (let i = 0; i < HEAD.length; i++) {
    const { along, top, bottom, ...shaping } = HEAD[i];
    sections.push({
      ...shaping,
      at: onHead(along, (top + bottom) / 2),
      h: (top - bottom) / 2,
      color: i < MUZZLE_FROM ? look.coat : look.muzzle,
    });
  }
  const skull = loft(sections, { radial: 22, steps: 2, paint: face(look) });
  const chin = loft([
    { at: onHead(0.47, -0.07), w: 0.04, h: 0.03, color: look.muzzle },
    { at: onHead(0.545, -0.088), w: 0.046, h: 0.036, color: look.muzzle }, // chin
    { at: onHead(0.615, -0.075), w: 0.042, h: 0.027, color: look.muzzle }, // lower lip
    { at: onHead(0.65, -0.062), w: 0.028, h: 0.018, color: look.muzzle },
  ], { radial: 10, steps: 2 });
  const parts = [skull, chin];
  for (const side of [1, -1]) parts.push(jowl(look, side));
  parts.push(forelock(look, 0.012, 0.012, 0.19), forelock(look, -0.014, -0.006, 0.16));
  return pivoted(POLL, ...parts);
}

// Where an eye's middle is in the head's own space (its origin the poll), on `side`.
export function eyeAt(side) {
  const [x, y, z] = onHead(EYE.along, EYE.out, EYE.across * side);
  return [x - POLL[0], y - POLL[1], z - POLL[2]];
}

// The big flat round cheek over the back of the jaw.
function jowl(look, side) {
  const color = look.coat;
  return loft([
    { at: onHead(0.04, -0.12, 0.06 * side), w: 0.02, h: 0.04, color },
    { at: onHead(0.12, -0.15, 0.072 * side), w: 0.04, h: 0.075, color },
    { at: onHead(0.22, -0.15, 0.066 * side), w: 0.036, h: 0.065, color },
    { at: onHead(0.3, -0.12, 0.05 * side), w: 0.02, h: 0.03, color, round: 0.5 },
  ], { radial: 14, steps: 3, paint: coat(look) });
}

// One lock of the forelock, falling `length` from under the hat down the forehead and swept `sweep` to one side.
function forelock(look, across, sweep, length) {
  const tip = hairTip(look);
  return loft([
    { at: onHead(-0.04, 0.072, across), w: 0.03, h: 0.02, color: look.mane },
    { at: onHead(0.03, 0.081, across + sweep * 0.4), w: 0.03, h: 0.01, color: look.mane, strands: 0.004 },
    { at: onHead(length - 0.04, 0.076, across + sweep), w: 0.026, h: 0.005, color: tip, strands: 0.003 },
    { at: onHead(length, 0.071, across + sweep * 1.3), w: 0.016, h: 0.003, color: tip, round: 0.4 },
  ], { radial: 8, steps: 2, paint: hairy });
}

// The nostrils, in a glossy material of their own.
export function glossGeometry() {
  const parts = [];
  for (const side of [1, -1]) {
    const nostril = new SphereGeometry(1, 8, 4)
      .scale(0.011, 0.03, 0.014)
      .rotateZ(-0.4 * side)
      .rotateX(MathUtils.degToRad(150))
      .translate(...onHead(0.57, 0.006, 0.058 * side));
    parts.push(nostril.deleteAttribute('uv'));
  }
  return pivoted(POLL, ...parts);
}

// A cupped ear standing on `base`, open to the front, darker inside, its tip turned in.
export function earGeometry(look, base, side) {
  const at = (x, y, z) => [base[0] + x * side, base[1] + y, base[2] + z];
  const color = look.coat;
  const shell = loft([
    { at: at(-0.01, -0.03, -0.01), w: 0.038, h: 0.034, color },
    { at: at(0, 0, 0), w: 0.042, h: 0.034, color, cup: -0.2, level: 1 },
    { at: at(0.014, 0.055, 0.022), w: 0.047, h: 0.036, color, cup: -0.42, level: 2 },
    { at: at(0.03, 0.115, 0.05), w: 0.034, h: 0.027, color, cup: -0.4, level: 3 },
    { at: at(0.034, 0.16, 0.07), w: 0.013, h: 0.012, color, cup: -0.3, level: 4 },
    { at: at(0.03, 0.185, 0.08), w: 0.003, h: 0.003, color, level: 5 },
  ], { radial: 10, steps: 2, paint: ear(look) });
  return pivoted(base, shell);
}

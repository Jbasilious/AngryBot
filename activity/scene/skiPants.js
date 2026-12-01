// Every horse's enormous ski pants: puffed nylon a size far too big, worn over the quarters and down each hind leg
// to bunch round the hoof, with a white stripe down the outside seam. Each part is a loose shell around the leg it
// is hung with, so it moves with that joint.

import { Color } from 'three';
import { smooth } from './sculpt.js';
import { loft } from './shape.js';
import { mirrored } from './skeleton.js';

const STRIPE = '#f4f2ec';
const CREASE = 0.012;

// The seat: a baggy waist over the quarters, up to an elasticated band round the belly.
export function skiSeat(look) {
  const nylon = look.skiPants;
  return loft([
    { at: [0, 0.6, -0.08], w: 0.27, h: 0.24, color: nylon, round: 0.4 },
    { at: [0, 0.76, -0.06], w: 0.4, h: 0.39, color: nylon, square: 0.15, strands: CREASE },
    { at: [0, 0.95, 0.02], w: 0.39, h: 0.45, color: nylon, strands: CREASE },
    { at: [0, 1.08, 0.07], w: 0.355, h: 0.445, color: STRIPE, strands: 0.004 },
    { at: [0, 1.12, 0.08], w: 0.35, h: 0.44, color: STRIPE, round: 0.2 },
  ], { radial: 24, steps: 3, paint: nylonPaint(0) });
}

// A pant leg round the thigh, ballooning out to the side.
export function skiThigh(look, side) {
  const nylon = look.skiPants;
  return loft(mirrored([
    { at: [0.13, 0.91, -0.1], w: 0.22, h: 0.27, color: nylon },
    { at: [0.21, 0.9, 0.06], w: 0.3, h: 0.35, color: nylon, strands: CREASE },
    { at: [0.33, 0.885, 0.3], w: 0.27, h: 0.31, color: nylon, strands: CREASE },
    { at: [0.42, 0.86, 0.5], w: 0.22, h: 0.25, color: nylon, strands: CREASE },
    { at: [0.455, 0.84, 0.62], w: 0.18, h: 0.19, color: nylon, round: 0.6 },
  ], side), { radial: 16, steps: 3, paint: nylonPaint(side) });
}

// From the knee to the hoof: a wide tube that slumps into folds round the ankle and spills over the hoof, which
// only just pokes out underneath.
export function skiShin(look, side) {
  const nylon = look.skiPants;
  return loft(mirrored([
    { at: [0.45, 0.89, 0.585], w: 0.19, h: 0.2, color: nylon, round: 0.5 },
    { at: [0.46, 0.72, 0.53], w: 0.21, h: 0.22, color: nylon, strands: CREASE },
    { at: [0.468, 0.55, 0.51], w: 0.2, h: 0.21, color: nylon, strands: CREASE },
    { at: [0.472, 0.4, 0.52], w: 0.19, h: 0.2, color: nylon, strands: CREASE },
    { at: [0.475, 0.3, 0.55], w: 0.21, h: 0.22, color: nylon, strands: 0.02 },
    { at: [0.477, 0.23, 0.58], w: 0.17, h: 0.18, color: nylon, strands: 0.02 },
    { at: [0.479, 0.17, 0.61], w: 0.2, h: 0.21, color: nylon, strands: 0.02 },
    { at: [0.48, 0.11, 0.65], w: 0.17, h: 0.18, color: nylon, strands: 0.015 },
    { at: [0.48, 0.06, 0.68], w: 0.19, h: 0.19, color: nylon, round: 0.15 },
  ], side), { radial: 16, steps: 3, paint: nylonPaint(side) });
}

// Shiny nylon: the creases catch the light, and a leg (`side` not 0) has a stripe down its outside seam.
function nylonPaint(side) {
  const stripe = new Color(STRIPE);
  return (colour, { normal, strand }) => {
    colour.multiplyScalar(1 + 0.14 * strand);
    if (side) colour.lerp(stripe, smooth((normal.x * side - 0.9) * 25));
  };
}

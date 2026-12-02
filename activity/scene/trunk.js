// The barrel of the body, sat upright on the chair, and the tail hanging down behind it in three pieces.

import { Color } from 'three';
import { hairTip, hairy, shaded } from './coats.js';
import { smooth } from './sculpt.js';
import { loft, pivoted } from './shape.js';
import { HIP } from './skeleton.js';
import { skiSeat } from './skiPants.js';
import { jacket, shirtFront } from './suit.js';

// The tail's hair, piece by piece, as [x, y, z, width, depth]. Each piece starts at the joint it hangs on.
export const TAIL_HAIR = {
  root: [[0, 0.98, -0.31, 0.055, 0.05], [0, 0.9, -0.47, 0.08, 0.065], [0, 0.62, -0.6, 0.1, 0.08]],
  middle: [[0, 0.62, -0.6, 0.1, 0.08], [0, 0.45, -0.635, 0.108, 0.085], [0, 0.3, -0.66, 0.1, 0.08]],
  end: [[0, 0.3, -0.66, 0.1, 0.08], [0, 0.14, -0.7, 0.095, 0.07], [0, 0.04, -0.8, 0.08, 0.04], [0, 0.02, -0.93, 0.03, 0.014]],
};

// The spine is at the back (-Z) and the belly sags forward over the thighs. A jacket squares the chest off.
export function torsoGeometry(look) {
  const tailored = look.suit ? 0.35 : 0;
  const color = look.suit?.jacket ?? look.coat;
  const barrel = loft([
    { at: [0, 0.66, -0.07], w: 0.22, h: 0.2, color },
    { at: [0, 0.78, -0.05], w: 0.33, h: 0.32, color, square: 0.15, ridge: -0.03 },  // the quarters, on the seat
    { at: [0, 1.04, 0.06], w: 0.32, h: 0.4, color, square: 0.1, ridge: -0.02 },     // loins and a full belly
    { at: [0, 1.3, 0.15], w: 0.33, h: 0.41, color },
    { at: [0, 1.53, 0.21], w: 0.31, h: 0.37, color, square: tailored * 0.5, ridge: 0.01, keel: -0.01 }, // ribs
    { at: [0, 1.74, 0.27], w: 0.28, h: 0.33, color, square: tailored, ridge: 0.02, keel: -0.025 },      // chest
    { at: [0, 1.87, 0.28], w: 0.24, h: 0.27, color, square: tailored, ridge: 0.03 },                    // withers
    { at: [0, 1.96, 0.3], w: 0.12, h: 0.15, color },
  ], { radial: 22, steps: 3, paint: look.suit ? jacket(look.suit) : shaded(look) });
  if (look.suit) return pivoted(HIP, barrel, skiSeat(look), ...shirtFront(look.suit));
  return pivoted(HIP, barrel, skiSeat(look));
}

// One piece of the tail, hung on the joint at `pivot`. The hair lightens toward the end.
export function tailGeometry(look, pivot, hair) {
  const root = new Color(look.mane);
  const tip = hairTip(look);
  const sections = [];
  for (const [x, y, z, w, h] of hair) {
    sections.push({ at: [x, y, z], w, h, strands: 0.014, color: root.clone().lerp(tip, smooth(1 - y / 0.3)) });
  }
  return pivoted(pivot, loft(sections, { radial: 10, steps: 2, paint: hairy }));
}

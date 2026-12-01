// Every horse's snowboard boots: a chunky shell round each hind hoof, its toe box sticking out well past the ski
// pants' hem, on a thick treaded sole, with a flash of the pants' colour down the outside. Hung with the shin.

import { Color } from 'three';
import { smooth } from './sculpt.js';
import { loft } from './shape.js';
import { mirrored } from './skeleton.js';

const SOLE = '#d9d3c4';

export function snowboardBoot(look, side) {
  const shell = look.boots;
  const boot = loft(mirrored([
    { at: [0.48, 0.1, 0.56], w: 0.1, h: 0.1, color: shell, square: 0.3, round: 0.4 },
    { at: [0.48, 0.1, 0.68], w: 0.12, h: 0.1, color: shell, square: 0.4 },
    { at: [0.48, 0.08, 0.8], w: 0.12, h: 0.08, color: shell, square: 0.5 },
    { at: [0.48, 0.06, 0.9], w: 0.11, h: 0.06, color: shell, square: 0.5 },
    { at: [0.48, 0.05, 0.97], w: 0.095, h: 0.05, color: shell, square: 0.4, round: 0.7 },
  ], side), { radial: 16, steps: 3, paint: flash(look.skiPants, side) });
  const sole = loft(mirrored([
    { at: [0.48, 0.014, 0.545], w: 0.11, h: 0.016, color: SOLE, square: 0.6, round: 0.3 },
    { at: [0.48, 0.014, 0.7], w: 0.13, h: 0.016, color: SOLE, square: 0.7, strands: 0.003 },
    { at: [0.48, 0.014, 0.88], w: 0.125, h: 0.016, color: SOLE, square: 0.7, strands: 0.003 },
    { at: [0.48, 0.016, 0.985], w: 0.1, h: 0.018, color: SOLE, square: 0.5, round: 0.6 },
  ], side), { radial: 16, steps: 3 });
  return [boot, sole];
}

// A stripe of `accent` sweeping down the outside of the boot toward the toe.
function flash(accent, side) {
  const stripe = new Color(accent);
  return (colour, { normal, along }) => {
    const outside = smooth((normal.x * side - 0.6) * 12);
    const band = smooth((0.35 - Math.abs(along - 2.2)) * 20);
    colour.lerp(stripe, outside * band);
  };
}

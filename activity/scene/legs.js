// The legs, each piece hung on the joint above it, drawn on the horse's left and mirrored to `side`.
// A leg's sections carry a `level` for its painter: 0 above the knee or hock, 1 at it, 2 the cannon, 3 the
// fetlock, 4 the pastern and 5 the hoof (see leg() in coats.js).

import { WHITE, coat, leg } from './coats.js';
import { loft, pivoted } from './shape.js';
import { ELBOW, FETLOCK, KNEE, SHOULDER, STIFLE, THIGH, between, mirrored, onSide } from './skeleton.js';
import { skiShin, skiThigh } from './skiPants.js';
import { snowboardBoot } from './snowboardBoots.js';
import { sleeve, trousers } from './suit.js';

const LEFT_FORE = 0;
const RIGHT_FORE = 1;
const LEFT_HIND = 2;
const RIGHT_HIND = 3;

// Seated, the thigh lies forward along the chair and out to the side: big round quarters ending in the stifle.
export function thighGeometry(look, side) {
  const color = look.suit?.jacket ?? look.coat;
  const thigh = loft(mirrored([
    { at: [0.12, 0.91, -0.12], w: 0.15, h: 0.2, color },
    { at: [0.19, 0.9, 0.05], w: 0.2, h: 0.25, color },
    { at: [0.31, 0.885, 0.3], w: 0.17, h: 0.215, color },
    { at: [0.41, 0.86, 0.5], w: 0.125, h: 0.15, color },
    { at: [0.45, 0.84, 0.6], w: 0.1, h: 0.11, color },
  ], side), { radial: 14, steps: 2, paint: look.suit ? null : coat(look) });
  return pivoted(onSide(THIGH, side), thigh, skiThigh(look, side));
}

// From the stifle to the floor: the gaskin, the point of the hock behind, the cannon, fetlock, pastern and hoof,
// with a tuft of feather behind the fetlock.
export function shinGeometry(look, side) {
  const color = look.suit?.jacket ?? look.coat;
  const sock = look.socks[side > 0 ? LEFT_HIND : RIGHT_HIND];
  const shin = loft(mirrored([
    { at: [0.45, 0.87, 0.585], w: 0.105, h: 0.11, color, level: 0 },
    { at: [0.46, 0.72, 0.53], w: 0.1, h: 0.115, color, keel: 0.03, level: 0 },             // gaskin
    { at: [0.468, 0.57, 0.5], w: 0.07, h: 0.08, color, keel: 0.025, level: 0.5 },
    { at: [0.472, 0.46, 0.5], w: 0.058, h: 0.064, color, keel: 0.05, square: 0.3, level: 1 }, // hock
    { at: [0.475, 0.37, 0.525], w: 0.042, h: 0.05, color, keel: 0.012, level: 1.6 },
    { at: [0.477, 0.27, 0.56], w: 0.036, h: 0.047, color, keel: 0.01, level: 2 },          // cannon
    { at: [0.479, 0.19, 0.59], w: 0.039, h: 0.047, color, level: 2.6 },
    { at: [0.48, 0.145, 0.615], w: 0.05, h: 0.055, color, keel: 0.012, level: 3 },         // fetlock
    { at: [0.48, 0.108, 0.66], w: 0.041, h: 0.042, color, level: 4 },                      // pastern
    { at: [0.48, 0.08, 0.7], w: 0.05, h: 0.05, color, lean: -0.012, level: 4.9 },          // coronet
    { at: [0.48, 0.04, 0.73], w: 0.06, h: 0.06, color, lean: 0.018, level: 5.2 },
    { at: [0.48, 0.0, 0.76], w: 0.066, h: 0.066, color, lean: 0.042, level: 5.5, round: 0.1 },
  ], side), { radial: 10, steps: 2, paint: look.suit ? trousers(look, sock) : leg(look, sock) });
  const feather = loft(mirrored([
    { at: [0.48, 0.15, 0.575], w: 0.022, h: 0.018, color: look.mane },
    { at: [0.48, 0.105, 0.565], w: 0.018, h: 0.012, color: look.mane, strands: 0.004 },
    { at: [0.48, 0.075, 0.575], w: 0.004, h: 0.004, color: look.mane },
  ], side), { radial: 6, steps: 2, paint: sock ? whiteHair : null });
  return pivoted(onSide(STIFLE, side), shin, feather, skiShin(look, side), ...snowboardBoot(look, side));
}

// The shoulder blade sloping up the side of the chest, the point of the shoulder, the upper arm narrowing to the
// elbow. A jacket sleeve is a little fuller.
export function upperArmGeometry(look, side) {
  const fullness = look.suit ? 1.12 : 1;
  const color = look.suit?.jacket ?? look.coat;
  const along = (t) => between(SHOULDER, ELBOW, t);
  const arm = loft(mirrored([
    { at: along(-0.62), w: 0.05 * fullness, h: 0.07 * fullness, color },
    { at: along(-0.25), w: 0.085 * fullness, h: 0.11 * fullness, color },
    { at: SHOULDER, w: 0.108 * fullness, h: 0.125 * fullness, color },
    { at: along(0.45), w: 0.095 * fullness, h: 0.11 * fullness, color, keel: 0.018 }, // the triceps behind
    { at: along(0.85), w: 0.08 * fullness, h: 0.086 * fullness, color, keel: 0.01 },
    { at: along(1.1), w: 0.066 * fullness, h: 0.07 * fullness, color, round: 0.6 },   // tucked into the forearm
  ], side), { radial: 16, steps: 2, paint: look.suit ? null : coat(look) });
  return pivoted(onSide(SHOULDER, side), arm);
}

// The forearm, muscled at the top with the point of the elbow behind, tapering into the knee.
export function forearmGeometry(look, side) {
  if (look.suit) return sleeve(look.suit, side);
  const sock = look.socks[side > 0 ? LEFT_FORE : RIGHT_FORE];
  const color = look.coat;
  const along = (t) => between(ELBOW, KNEE, t);
  const forearm = loft(mirrored([
    { at: along(-0.16), w: 0.07, h: 0.078, color, keel: 0.04, level: 0 },  // point of the elbow
    { at: along(0.06), w: 0.088, h: 0.09, color, keel: 0.02, level: 0 },    // the muscle of the forearm
    { at: along(0.3), w: 0.074, h: 0.07, color, level: 0 },
    { at: along(0.55), w: 0.05, h: 0.046, color, square: 0.2, level: 0.45 }, // down to tendon and bone
    { at: along(0.9), w: 0.041, h: 0.04, color, square: 0.3, level: 0.95 },
    { at: along(1), w: 0.048, h: 0.045, color, square: 0.4, level: 1 },
  ], side), { radial: 16, steps: 2, paint: leg(look, sock) });
  return pivoted(onSide(ELBOW, side), forearm);
}

// Lying on the felt like a hand: the flat knee, the cannon, the fetlock, the pastern and the hoof, its toe up.
export function foreFootGeometry(look, side) {
  const sock = look.socks[side > 0 ? LEFT_FORE : RIGHT_FORE];
  const color = look.coat;
  const foot = loft(mirrored([
    { at: [0.212, 1.235, 1.085], w: 0.048, h: 0.044, color, level: 1 },
    { at: [0.21, 1.217, 1.14], w: 0.054, h: 0.05, color, square: 0.5, level: 1.1 },  // knee
    { at: [0.208, 1.205, 1.19], w: 0.045, h: 0.044, color, square: 0.4, level: 1.4 },
    { at: [0.205, 1.19, 1.29], w: 0.036, h: 0.045, color, keel: 0.008, level: 2 },  // cannon
    { at: [0.202, 1.175, 1.37], w: 0.04, h: 0.046, color, level: 2.6 },
    { at: FETLOCK, w: 0.05, h: 0.054, color, keel: 0.012, level: 3 },               // fetlock
    { at: [0.2, 1.156, 1.465], w: 0.042, h: 0.042, color, level: 4 },               // pastern
    { at: [0.2, 1.15, 1.5], w: 0.05, h: 0.048, color, lean: -0.012, level: 4.9 },   // coronet
    { at: [0.2, 1.143, 1.55], w: 0.06, h: 0.055, color, lean: 0.005, level: 5.2 },
    { at: [0.2, 1.135, 1.6], w: 0.066, h: 0.06, color, lean: 0.02, level: 5.5, round: 0.15 },
  ], side), { radial: 10, steps: 2, paint: leg(look, sock) });
  return pivoted(onSide(KNEE, side), foot);
}

// The feather on a white leg is white too.
function whiteHair(colour) {
  colour.set(WHITE);
}

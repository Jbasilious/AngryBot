// The dealer's dinner suit: the jacket and trousers painted over the body, and the shirt front, tie and sleeves
// built on top of it.

import { Color } from 'three';
import { leg } from './coats.js';
import { loft, pivoted } from './shape.js';
import { ELBOW, KNEE, between, mirrored, onSide } from './skeleton.js';

const BUTTON = '#0a0a0c';

// The jacket, open over a shirt front with satin lapels.
export function jacket({ lapel, shirt }) {
  const front = new Color(shirt);
  const satin = new Color(lapel);
  return (colour, { point, normal }) => {
    if (normal.z < 0.15 || point.y < 1.37) return;
    const opening = (point.y - 1.37) * 0.42;
    if (Math.abs(point.x) < opening) colour.copy(front);
    else if (Math.abs(point.x) < opening + 0.05 && point.y > 1.42) colour.copy(satin);
  };
}

// The trousers come down to just above the fetlock.
export function trousers(look, sock) {
  const legs = leg(look, sock);
  const cloth = new Color(look.suit.jacket);
  return (colour, vertex) => {
    if (vertex.level < 2.5) colour.copy(cloth);
    else legs(colour, vertex);
  };
}

// A jacket sleeve from the elbow to a shirt cuff, in place of the forearm.
export function sleeve({ jacket: cloth, shirt }, side) {
  const along = (t) => between(ELBOW, KNEE, t);
  const arm = loft(mirrored([
    { at: along(-0.12), w: 0.085, h: 0.09, color: cloth },
    { at: along(0.1), w: 0.09, h: 0.095, color: cloth },
    { at: along(0.5), w: 0.08, h: 0.08, color: cloth },
    { at: along(0.86), w: 0.07, h: 0.068, color: cloth, round: 0.3 },
  ], side), { radial: 14, steps: 3 });
  const cuff = loft(mirrored([
    { at: along(0.8), w: 0.058, h: 0.056, color: shirt },
    { at: along(0.96), w: 0.055, h: 0.053, color: shirt, round: 0.3 },
  ], side), { radial: 14, steps: 1 });
  return pivoted(onSide(ELBOW, side), arm, cuff);
}

// The collar, tie, lapels, pocket square and buttons, over the jacket's painted shirt front.
export function shirtFront({ shirt, tie, lapel }) {
  const collar = loft([
    { at: [0, 1.88, 0.35], w: 0.17, h: 0.26, color: shirt },
    { at: [0, 1.95, 0.39], w: 0.178, h: 0.268, color: shirt },
    { at: [0, 1.99, 0.415], w: 0.172, h: 0.26, color: shirt },
  ], { radial: 16, steps: 2 });
  const knot = loft([
    { at: [0, 1.815, 0.632], w: 0.026, h: 0.016, color: tie },
    { at: [0, 1.79, 0.64], w: 0.022, h: 0.018, color: tie },
    { at: [0, 1.77, 0.638], w: 0.016, h: 0.012, color: tie },
  ], { radial: 8, steps: 2 });
  const blade = loft([
    { at: [0, 1.775, 0.636], w: 0.018, h: 0.006, color: tie },
    { at: [0, 1.66, 0.633], w: 0.034, h: 0.007, color: tie },
    { at: [0, 1.52, 0.62], w: 0.045, h: 0.007, color: tie },
    { at: [0, 1.45, 0.607], w: 0.03, h: 0.006, color: tie, round: 0.2 },
  ], { radial: 6, steps: 2 });
  const pocketSquare = loft([
    { at: [0.19, 1.6, 0.55], w: 0.03, h: 0.012, color: shirt },
    { at: [0.19, 1.635, 0.552], w: 0.024, h: 0.01, color: shirt, strands: 0.004 },
    { at: [0.19, 1.655, 0.548], w: 0.006, h: 0.004, color: shirt },
  ], { radial: 8, steps: 2 });
  return [
    collar, collarPoint(shirt, 1), collarPoint(shirt, -1), knot, blade, lapelOn(lapel, 1), lapelOn(lapel, -1),
    pocketSquare, button(1.36, 0.582), button(1.22, 0.565),
  ];
}

function collarPoint(shirt, side) {
  return loft(mirrored([
    { at: [0.015, 1.81, 0.625], w: 0.024, h: 0.006, color: shirt },
    { at: [0.05, 1.76, 0.632], w: 0.014, h: 0.005, color: shirt },
    { at: [0.07, 1.735, 0.628], w: 0.002, h: 0.003, color: shirt },
  ], side), { radial: 6, steps: 2 });
}

function lapelOn(lapel, side) {
  return loft(mirrored([
    { at: [0.085, 1.86, 0.585], w: 0.022, h: 0.008, color: lapel },
    { at: [0.1, 1.7, 0.612], w: 0.045, h: 0.009, color: lapel },
    { at: [0.075, 1.56, 0.615], w: 0.05, h: 0.009, color: lapel },
    { at: [0.02, 1.4, 0.592], w: 0.02, h: 0.007, color: lapel },
  ], side), { radial: 6, steps: 2 });
}

function button(y, z) {
  return loft([
    { at: [0, y, z], w: 0.012, h: 0.012, color: BUTTON },
    { at: [0, y, z + 0.008], w: 0.012, h: 0.012, color: BUTTON },
  ], { radial: 6, steps: 1 });
}

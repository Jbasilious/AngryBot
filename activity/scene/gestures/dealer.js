// Gestures of the dealer at work: dealing, turning its card, raking in, and keeping itself busy in between.

import { arm, arms, bendOver } from './body.js';
import { keys, startle, swell, taps } from './curves.js';
import { TANTRUM_SLAMS } from './results.js';

// The moments in `cower` when the dealer flinches: the slams of the tantrum, counted from the first.
const FLINCHES = TANTRUM_SLAMS.map((slam) => slam - TANTRUM_SLAMS[0]);
const HOOVES_OVER_HEAD = [-0.22, 1.24, 1.66, 0.64, 0.11];

const AT_THE_SHOE = [0, 0, 0.3, 0.4, -0.12];
const ON_THE_HOLE_CARD = [-0.24, 0.21, -0.21, 0, 0.11];
const ON_THE_DECK = [-0.43, 0.11, 0.13, -0.21, 0.9];
const RAKE_OUT = [-0.03, 0.03, 0.26, 0.41, 0.16];
const RAKE_IN = [-0.58, 0.31, -0.18, 0, 1.05];
const HOOF_AT_TIE = [0.05, 1.16, 0.58, -0.37, 1.64];
const HOOVES_AT_LAPELS = [-0.11, 1.43, 0.57, -0.38, 1.8];
const WRIST_UP = [0.16, 1.46, 0.86, -0.57, 0.69];

export const DEALING = {
  // A card from the shoe, flicked where it is looking.
  deal(rig, k) {
    const toShoe = keys(k, [0, 0], [0.25, 1], [0.65, 0]);
    const flick = keys(k, [0.25, 0], [0.65, 1], [1, 0]);
    arm(rig, 0, AT_THE_SHOE, toShoe);
    arm(rig, 0, [0.43, -0.22, 0, 0.8 * rig.turn, -0.3], flick);
  },

  // Turning the hole card.
  flip(rig, k) {
    arm(rig, 1, ON_THE_HOLE_CARD, swell(k));
    arm(rig, 1, [0, 0, 0, 0, 0.9], keys(k, [0.3, 0], [0.55, 1], [0.85, 0]));
    rig.neck.rotation.x += 0.1 * swell(k);
  },

  // Raking in the losing bets.
  sweep(rig, k) {
    const out = keys(k, [0, 0], [0.3, 1], [0.7, 0]);
    const rake = keys(k, [0.3, 0], [0.7, 1], [1, 0]);
    bendOver(rig, 0.12 * swell(k));
    arms(rig, RAKE_OUT, out);
    arms(rig, RAKE_IN, rake);
    rig.neck.rotation.x += 0.1 * swell(k);
  },

  // Showing empty hooves.
  clear(rig, k) {
    const brush = keys(k, [0, 0], [0.3, 1], [0.45, 0]);
    const show = keys(k, [0.3, 0], [0.55, 1], [0.75, 1], [1, 0]);
    arms(rig, [0.3, 0.3, 0.3, -0.15, 0.4], brush);
    arms(rig, [0.4, 0, -0.35, 0.3, -0.3], show);
  },

  // Between rounds, or while a player takes its time: straightens the tie, tugs the lapels.
  adjustTie(rig, k) {
    const knot = keys(k, [0, 0], [0.2, 1], [0.5, 1], [0.62, 0]);
    const lapels = keys(k, [0.5, 0], [0.62, 1], [0.8, 1], [0.95, 0]);
    arm(rig, 1, HOOF_AT_TIE, knot);
    arm(rig, 1, [0, 0, 0, 0.15 * Math.sin(k * Math.PI * 16)], knot);
    rig.neck.rotation.x -= 0.25 * knot;
    arms(rig, HOOVES_AT_LAPELS, lapels);
    rig.body.position.y += 0.03 * lapels;
    rig.neck.rotation.y += 0.15 * swell((k - 0.6) / 0.4);
  },

  // Between rounds: squares up the deck.
  shuffle(rig, k) {
    const together = keys(k, [0, 0], [0.2, 1], [0.85, 1], [1, 0]);
    arms(rig, ON_THE_DECK, together);
    arms(rig, [0.1, 0.15, 0, 0, 0.2], taps(k, 0.2, 0.35, 0.5, 0.65));
    rig.neck.rotation.x += 0.15 * together;
    rig.body.rotation.y += 0.1 * keys(k, [0.65, 0], [0.8, 1], [0.95, 0]);
  },

  // A player throwing a tantrum: the dealer flinches, ducks behind its forelegs with its hooves over its head,
  // trembling, flinches again at every slam, peeks out once it goes quiet, and straightens up. It starts at the
  // first slam, so it flinches at the moments of the slams counted from there.
  cower(rig, k) {
    const hide = keys(k, [0, 0], [0.06, 1], [0.7, 1], [0.78, 0.6], [0.86, 0.6], [1, 0]);
    const peek = keys(k, [0.7, 0], [0.76, 1], [0.84, 1], [0.9, 0]);
    const flinch = FLINCHES.reduce((sum, at) => sum + startle(k - at), 0);
    const tremble = Math.sin(k * 140) * hide * (1 - peek);
    rig.body.rotation.x += 0.1 * hide - 0.2 * flinch + 0.02 * tremble;
    rig.body.rotation.z += 0.03 * tremble;
    rig.body.position.y -= 0.04 * (hide + flinch);
    rig.neck.rotation.x += 0.9 * hide + 0.2 * flinch - 0.6 * peek;
    rig.neck.rotation.y += 0.4 * rig.turn * peek;
    rig.head.rotation.x -= 0.4 * hide;
    arms(rig, HOOVES_OVER_HEAD, hide);
    arms(rig, [0.1 * flinch, 0, 0.04 * tremble, -0.2 * peek], hide);
    for (const ear of rig.ears) ear.rotation.x -= 0.8 * hide;
  },

  // Nothing to do: the dealer has places to be.
  checkWatch(rig, k) {
    const up = keys(k, [0, 0], [0.2, 1], [0.7, 1], [0.85, 0]);
    arm(rig, 0, WRIST_UP, up);
    rig.neck.rotation.x += 0.25 * up - 0.15 * keys(k, [0.7, 0], [0.8, 1], [1, 0]);
    rig.neck.rotation.y += 0.3 * up;
  },
};

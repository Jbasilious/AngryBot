// Gestures a player makes to play its hand: the moves the dealer reads as hit, stand, double, split and bet.

import { arm, arms, bendOver } from './body.js';
import { keys, plateau, swell, taps } from './curves.js';

export const PLAYING = {
  // Hit: two knocks on the felt.
  tap(rig, k) {
    const up = taps(k, 0, 0.35, 0.75);
    bendOver(rig, 0.06 * plateau(k));
    arm(rig, 0, [0.15, 0.35, 0, 0, 0.5], up);
    rig.neck.rotation.x += 0.1 * (1 - up) * plateau(k);
  },

  // Stand: a flat pass of the hoof.
  wave(rig, k) {
    const pass = keys(k, [0, 0], [0.3, -0.5], [0.65, 0.5], [1, 0]);
    arm(rig, 0, [0.3, 0.1, 0, pass], plateau(k));
    rig.head.rotation.y -= 0.2 * Math.sin(k * Math.PI * 4) * plateau(k);
  },

  // Double: shoves the bet forward.
  push(rig, k) {
    const shove = keys(k, [0, 0], [0.45, 1], [0.7, 1], [1, 0]);
    bendOver(rig, 0.16 * shove);
    arms(rig, [0.3, -0.3, 0.1, -0.1, -0.2], shove);
    rig.neck.rotation.x += 0.15 * shove - 0.12 * swell((k - 0.45) / 0.3);
  },

  // Split: parts the pair.
  spread(rig, k) {
    const together = keys(k, [0, 0], [0.3, 1], [0.45, 1], [0.75, 0]);
    const apart = keys(k, [0.3, 0], [0.75, 1], [0.9, 1], [1, 0]);
    arms(rig, [0.1, 0, 0.35, -0.3], together);
    arms(rig, [0.1, 0, -0.2, 0.55], apart);
    rig.neck.rotation.x += 0.12 * plateau(k);
  },

  // A bet goes down: a push with the nose.
  nudge(rig, k) {
    const down = keys(k, [0, 0], [0.3, 1], [0.75, 1], [1, 0]);
    bendOver(rig, 0.35 * down);
    rig.neck.rotation.x += (0.4 - 0.08 * taps(k, 0.3, 0.45, 0.6)) * down;
    rig.head.rotation.x -= 0.45 * down;
  },

  // Ready to be dealt in.
  knock(rig, k) {
    arm(rig, 1, [0.25, 0.4, 0, 0, 0.6], taps(k, 0, 0.5));
    rig.neck.rotation.x += 0.08 * swell(k);
  },
};

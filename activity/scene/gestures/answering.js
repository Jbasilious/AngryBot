// Gestures a horse makes at the others round the table: cheering them, mocking them, greeting them.

import { HOOF_AT_BRIM, arm, arms, carry } from './body.js';
import { keys, taps } from './curves.js';

const CLAP = [0.15, 0.16, 0.53, -0.29, 1.61];
const CLAP_APART = [0.1, -0.08, 0.2, 0.19, 1.8];
const HOOVES_AT_MOUTH = [0.01, 0.95, 0.18, -0.18, 1.07];

export const ANSWERING = {
  // Someone else won big.
  applaud(rig, k) {
    const up = keys(k, [0, 0], [0.15, 1], [0.85, 1], [1, 0]);
    const apart = 0.85 * taps(k, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8);
    arms(rig, CLAP, up * (1 - apart));
    arms(rig, CLAP_APART, up * apart);
    rig.body.position.y += 0.015 * apart;
    rig.neck.rotation.x += 0.1 * (1 - apart) * up;
    rig.head.rotation.z += 0.08 * Math.sin(k * Math.PI * 3) * up;
  },

  // Slow and sarcastic, for a horse that has just made a scene.
  slowClap(rig, k) {
    const up = keys(k, [0, 0], [0.15, 1], [0.9, 1], [1, 0]);
    const apart = taps(k, 0.25, 0.45, 0.65, 0.85);
    arms(rig, CLAP, up * (1 - apart));
    arms(rig, CLAP_APART, up * apart);
    rig.body.rotation.x -= 0.08 * up;
    rig.head.rotation.z += 0.18 * up;
    rig.neck.rotation.x -= 0.08 * up;
  },

  // At someone else's misfortune: points at them with the hoof on the side it is looking, and slaps the table.
  laugh(rig, k) {
    const up = keys(k, [0, 0], [0.12, 1], [0.85, 1], [1, 0]);
    const pointer = rig.turn >= 0 ? 0 : 1;
    const aim = 0.1 + 1.1 * Math.abs(rig.turn);
    const shake = Math.sin(k * Math.PI * 22) * up;
    arm(rig, pointer, [0.9, -0.4, 0, aim, -0.3], up);
    arm(rig, 1 - pointer, [0.3, 0.6, 0, 0, 0.6], taps(k, 0.35, 0.5, 0.65));
    rig.neck.rotation.x -= 0.4 * up;
    rig.head.rotation.x -= (0.2 + 0.08 * shake) * up;
    rig.body.rotation.x -= 0.1 * up + 0.04 * shake;
    rig.body.position.y += 0.015 * Math.abs(shake);
  },

  // Someone just keeled over: hooves to its mouth, trembling.
  gasp(rig, k) {
    const recoil = keys(k, [0, 0], [0.1, 1], [0.75, 1], [1, 0]);
    const hooves = keys(k, [0.04, 0], [0.2, 1], [0.72, 1], [0.95, 0]);
    rig.body.rotation.x -= 0.15 * recoil;
    rig.neck.rotation.x -= 0.15 * recoil;
    arms(rig, HOOVES_AT_MOUTH, hooves);
    arms(rig, [0, 0, 0, 0, 0.03 * Math.sin(k * 90)], hooves);
  },

  // A greeting: off with the hat, a bow, and back on.
  hatTip(rig, k) {
    const reach = keys(k, [0, 0], [0.22, 1], [0.85, 1], [1, 0]);
    const lift = keys(k, [0.22, 0], [0.42, 1], [0.62, 1], [0.82, 0]);
    arm(rig, 1, HOOF_AT_BRIM, reach);
    arm(rig, 1, [0.35, -0.2, -0.3, 0.2], lift);
    rig.neck.rotation.x += 0.2 * keys(k, [0.4, 0], [0.5, 1], [0.6, 0]);
    carry(rig.hat, rig.knees[1], lift);
    rig.hat.rotation.x += 0.5 * lift;
  },

  // Hello, or goodbye.
  greet(rig, k) {
    const up = keys(k, [0, 0], [0.18, 1], [0.8, 1], [1, 0]);
    arm(rig, 1, [1.8, 0.7, -0.7 + 0.45 * Math.sin((k - 0.18) * Math.PI * 7), 0.2], up);
    rig.head.rotation.z -= 0.15 * up;
  },
};

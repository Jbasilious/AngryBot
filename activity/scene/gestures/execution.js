// A horse killing the dealer, with a revolver, a katana, a banana, a meteor, a microphone, a skier, a vat of wax or a phone call; the
// dealer dying of it; and the next dealer dropping in. The killer stands; the dealer sits, and so does whoever takes the call.

import { CANDLE, GESTURE_SECONDS } from '../../tuning.js';
import { ARMS_FLOPPED, arm, arms, bendOver, crouch } from './body.js';
import { keys, smooth, startle, swell, taps } from './curves.js';
import { faceDown, limp } from './moods.js';

// The moments in `gunDown` when the revolver comes out from behind its back, when it is cocked, when it goes off, and
// from when to when the smoke is blown off its muzzle, and when it is put away.
export const GUN = { out: 0.15, cocked: 0.56, fired: 0.66, blown: [0.83, 0.9], away: 0.97 };

// The moments in `iai` when the horse goes past the dealer, and has gone; from when to when the blade slides back into
// its scabbard; and when its guard clicks home.
export const IAI = { from: 0.2, to: 0.235, sheathing: [0.66, 0.84], click: 0.84 };

// The moments in `pitch` when the banana catches fire, and when it leaves the hoof.
export const PITCH = { lit: 0.08, thrown: 0.62 };

// The moments in `summon` when the hoof is up, calling; when it starts to come down, and the meteor with it; and when it
// points at the dealer.
export const SUMMON = { calling: 0.16, falling: 0.66, pointing: 0.73 };

// The moments in `introduce` when the microphone starts up out of the floor, when it has the dealer by the chin, when it is
// cocked, and when it goes off.
export const MIC = { rising: 0.14, chin: 0.52, cocked: 0.64, fired: 0.78 };

// From when to when in `whistle` the horse whistles, and when it points at the dealer.
export const WHISTLE = { blown: [0.2, 0.46], pointing: 0.66 };

// The moment in `stamp` when the hoof comes down on the floor; and those in `lightUp` when the match is struck, when the candle
// catches, when it has been set down on the table, and when the horse lets go of it.
export const STAMP = 0.46;
export const WICK = { struck: 0.12, lit: 0.34, down: 0.68, let: 0.72 };

// The moments in `phoneCall` when the phone comes out from behind its back; from when to when a number is dialled; when it rings
// in Tel Aviv, is answered, and the order is given; when the satellite is seen, and fires; when the dealer is picked out, and
// struck; and when the phone is shut.
export const CALL = {
  out: 0.05, dialled: [0.13, 0.19], rings: 0.22, answered: 0.3, ordered: 0.42, orbit: 0.47, fired: 0.63, painted: 0.67, struck: 0.75, shut: 0.93,
};

// The moment in `dropIn` when the new dealer hits the chair.
export const LANDED = 0.4;

const BEHIND_BACK = [-0.28, -0.6, 0.12, -0.01, -0.43];
const BESIDE_HEAD = [-0.38, 2.18, -0.39, 0.66, 1.29];
const AIMING = [0.98, 0.29, 0, -0.14, 0];
const AT_LIPS = [0.36, 0.55, 0.45, -0.26, 1.8];
const IN_MOUTH = [0.36, 1.51, 0.52, -0.21, 1.84];
const ON_HIP = [-0.99, 0.12, 0.55, -0.39, 1.65];

const ON_HILT = [0.54, -0.6, -0.61, 0.04, -0.59];
const DRAWN = [-0.03, -0.06, -0.46, -0.11, 1.11];
const ON_SCABBARD = [-0.57, -0.47, 0.28, 0.06, 1.65];
const SLASHED = [0.44, -0.21, 1.13, -0.01, -0.01];
// How the blade turns in the hoof in the DRAWN pose to line up with the scabbard, as it is worn (see weapons.js).
const LINED_UP = [-0.406, 2.874, 0.563];

const AT_CHEST = [-0.05, 0.33, 0.02, -0.21, 1.8];
const COCKED_BACK = [1.99, 1.74, -0.4, 0.58, 0.86];
const RELEASE = [0.3, 1.58, -0.02, 0.16, 0.53];
const FOLLOWED_THROUGH = [0.05, 0.24, -0.46, 0, 0];
const REACHING_OUT = [0.21, 1.22, -0.12, 0.13, 0.05];

const SKYWARD = [2.35, -0.55, -0.1, 0, -0.2];
const HOOVES_OUT = [0.8, 0.9, -0.5, 0.2];
const SHIELDING = [1.75, 0.75, 0.35, -0.2, 0.3];

const PRESENTING = [1.15, 0.1, -0.75, 0.5, 0.4];
const OVER_EAR = [0.5, 1.95, 0.45, 0.2, 0.9];
const SURRENDERING = [1.2, 1.1, -0.35, 0.25, 0.4];

const STRAIGHT_UP = [2.5, -0.5, -0.05, 0, -0.2];
const SHOWING = [-0.54, 1.52, 0.73, -0.54, 0.93];
const STRIKING = [-0.44, 1.63, 1.1, -0.11, 1.8];
const STRUCK = [-0.44, 1.64, 0.44, 0.46, 1.15];
const AT_WICK = [-0.07, 1.55, 1.78, -0.59, 1.06];
const SETTING_DOWN = [0.06, 1.52, 0.04, -0.19, -0.26];

const RECEIVER_UP = [0.38, 0.15, 1.6, 1.21, 0.85];
const POISED = [0.3, 0.15, 0, 0, 0.25];
const HOOF_RAISED = [1.55, 0.5, 0.1, 0, 0.3];

const THROWN_WIDE = [1.2, 0.5, -0.8, 0.3];
const GROPING = [1.35, 0.9, 0.3, 0.1, 0.6];
const FLUNG_UP = [1.9, -0.1, -0.7];
const STILL_UP = [1.75, 0.3, -0.5];

export const EXECUTING = {
  // Takes its time: a revolver from behind its back, up beside its head, slowly down until it points at the dealer,
  // cocked, and fired; then the smoke blown off it, and away.
  gunDown(rig, k) {
    const reach = keys(k, [0.04, 0], [0.13, 1], [GUN.out, 1], [0.22, 0]);
    const up = keys(k, [GUN.out, 0], [0.24, 1], [0.35, 1], [0.48, 0]);
    const aim = keys(k, [0.35, 0], [0.48, 1], [0.74, 1], [0.82, 0]);
    const kick = k < GUN.fired ? 0 : Math.exp(-(k - GUN.fired) * 26) * smooth((k - GUN.fired) / 0.008);
    const lips = keys(k, [0.75, 0], [GUN.blown[0], 1], [0.91, 1], [GUN.away, 0]);
    const away = keys(k, [0.91, 0], [GUN.away, 1], [0.98, 1], [1, 0]);
    const blow = keys(k, [GUN.blown[0], 0], [0.86, 1], [0.88, 1], [GUN.blown[1], 0]);
    const squint = keys(k, [0.4, 0], [0.5, 1], [0.7, 1], [0.76, 0]);

    arm(rig, 1, BEHIND_BACK, reach + away);
    arm(rig, 1, BESIDE_HEAD, up);
    arm(rig, 1, AIMING, aim);
    arm(rig, 1, AT_LIPS, lips);
    arm(rig, 1, [0.5, 0.35, 0, 0, 0.5], kick);
    arm(rig, 0, ON_HIP, keys(k, [0.06, 0], [0.16, 1], [0.94, 1], [1, 0]));
    rig.body.rotation.y -= 0.22 * reach - 0.12 * aim + 0.22 * away;
    rig.body.rotation.x -= 0.06 * up + 0.14 * kick;
    rig.neck.rotation.x += 0.22 * aim + 0.12 * reach - 0.15 * kick - 0.12 * blow;
    rig.neck.rotation.z -= 0.16 * up;
    rig.head.rotation.x += 0.08 * aim - 0.1 * lips;
    rig.head.rotation.z += 0.08 * up;
    rig.squint = 0.45 * squint + 0.35 * blow;
    for (const ear of rig.ears) ear.rotation.x -= 0.7 * Math.min(1, reach + up + aim);
    rig.hat.rotation.x -= 0.12 * kick;
  },

  // On its way to the dealer, head down, a hoof on the scabbard at its hip and the other on the hilt.
  stalk(rig, k) {
    const ready = keys(k, [0, 0], [0.08, 1], [1, 1]);
    arm(rig, 0, ON_SCABBARD, ready);
    arm(rig, 1, ON_HILT, ready);
    rig.body.rotation.x += 0.12 * ready;
    rig.neck.rotation.x += 0.22 * ready;
    rig.head.rotation.x -= 0.15 * ready;
    rig.squint = 0.4 * ready;
    for (const ear of rig.ears) ear.rotation.x -= 0.9 * ready;
  },

  // Down into a crouch, hoof on the hilt; past the dealer, faster than anyone can see; still, with the blade out; and
  // then, in no hurry, back into the scabbard.
  iai(rig, k) {
    const coiled = keys(k, [0, 0], [0.1, 1], [IAI.from, 1], [IAI.to, 0]);
    const passed = keys(k, [IAI.from, 0], [IAI.to, 1], [0.42, 1], [0.52, 0]);
    const flick = keys(k, [0.42, 0], [0.47, 1], [0.49, 1], [0.58, 0]);
    const to = keys(k, [0.5, 0], [0.62, 1], [IAI.sheathing[0], 1], [IAI.sheathing[1], 0]);
    const home = keys(k, [IAI.sheathing[0], 0], [IAI.sheathing[1], 1], [0.92, 1], [1, 0]);
    const low = keys(k, [0, 0.2], [0.1, 1], [0.42, 1], [0.6, 0.35], [0.9, 0.25], [1, 0]);

    crouch(rig, 0.75 * low, 0.3 * low);
    rig.body.rotation.y += 0.3 * coiled - 0.35 * passed;
    arm(rig, 0, ON_SCABBARD, keys(k, [0, 0.6], [0.06, 1], [0.94, 1], [1, 0]));
    arm(rig, 1, ON_HILT, Math.max(coiled, home));
    arm(rig, 1, SLASHED, passed);
    arm(rig, 1, [0.1, 0, 0.5, 0.3, 0.2], flick);
    arm(rig, 1, DRAWN, to);
    const turned = keys(k, [0.5, 0], [0.63, 1]);
    rig.held.rotation.set(...LINED_UP.map((turn) => turn * turned));
    rig.neck.rotation.x -= 0.1 * coiled + 0.05 * passed - 0.35 * Math.max(to, home);
    rig.neck.rotation.y += 0.3 * coiled + 0.2 * Math.max(to, home);
    rig.squint = Math.max(0.35 * coiled, keys(k, [IAI.to, 0], [0.32, 1], [0.8, 1], [IAI.click, 0.5], [1, 0]));
    for (const ear of rig.ears) ear.rotation.x -= 0.8 * low;
  },

  // Winds up for the throw of its life: the banana held at its chest while it stares the dealer down, a knee up high,
  // and everything it has behind it.
  pitch(rig, k) {
    const stare = keys(k, [0, 0], [0.08, 1], [0.32, 1], [0.46, 0]);
    const knee = keys(k, [0.3, 0], [0.44, 1], [0.52, 1], [0.6, 0]);
    const cocked = keys(k, [0.34, 0], [0.5, 1], [0.565, 1], [PITCH.thrown, 0]);
    const release = keys(k, [0.565, 0], [PITCH.thrown, 1], [0.66, 0]);
    const through = keys(k, [PITCH.thrown, 0], [0.67, 1], [0.84, 1], [1, 0]);
    const stride = keys(k, [0.54, 0], [0.6, 1], [0.84, 1], [1, 0]);
    const tremble = Math.sin(k * 260) * keys(k, [PITCH.lit, 0], [0.3, 1], [0.34, 1], [0.4, 0]);

    arms(rig, AT_CHEST, stare);
    arms(rig, [0.02 * tremble, 0, 0, 0, 0.04 * tremble]);
    arm(rig, 1, COCKED_BACK, cocked);
    arm(rig, 1, RELEASE, release);
    arm(rig, 1, FOLLOWED_THROUGH, through);
    arm(rig, 0, REACHING_OUT, Math.max(0, cocked - 0.2 * through));
    arm(rig, 0, [-0.5, 0.6, 0.1], through);

    crouch(rig, 0.45 * stride, 0.5 * through);
    rig.body.rotation.y -= 0.75 * cocked - 0.55 * through - 0.2 * release;
    rig.body.rotation.x -= 0.3 * cocked - 0.1 * stare;
    rig.body.rotation.z -= 0.06 * cocked;
    rig.neck.rotation.y += 0.6 * cocked - 0.35 * through;
    rig.neck.rotation.x += 0.25 * stare + 0.1 * cocked - 0.25 * through;
    rig.hips[0].rotation.x -= 1.5 * knee - 0.3 * cocked * (1 - knee);
    rig.shins[0].rotation.x += 1.5 * knee;
    rig.hips[1].rotation.x += 0.3 * cocked + 0.3 * through;
    rig.hips[1].rotation.x += 0.5 * taps(k, PITCH.thrown, 0.82);
    rig.shins[1].rotation.x += 0.9 * taps(k, PITCH.thrown, 0.82);
    rig.squint = 0.4 * stare;
    for (const ear of rig.ears) ear.rotation.x -= 0.8 * Math.max(stare, cocked);
    rig.tail[0].rotation.x -= 0.7 * Math.max(knee, through);
  },

  // Calls something down out of the sky: a hoof raised to it, shaking with the effort, and brought down to point at the
  // dealer.
  summon(rig, k) {
    const call = keys(k, [0.03, 0], [SUMMON.calling, 1], [SUMMON.falling, 1], [SUMMON.pointing, 0]);
    const point = keys(k, [SUMMON.falling, 0], [SUMMON.pointing, 1], [0.9, 1], [1, 0]);
    const effort = Math.sin(k * 300) * keys(k, [0.2, 0], [0.6, 1], [SUMMON.falling, 1], [SUMMON.pointing, 0]);
    arm(rig, 1, SKYWARD, call);
    arm(rig, 1, [0.05, 0, 0.05], effort);
    arm(rig, 1, AIMING, point);
    arm(rig, 0, ON_HIP, keys(k, [0.06, 0], [0.16, 1], [0.92, 1], [1, 0]));
    crouch(rig, 0.3 * point, 0.12 * point);
    rig.body.rotation.x -= 0.14 * call;
    rig.body.rotation.y += 0.15 * call - 0.2 * point;
    rig.neck.rotation.x -= 0.4 * call - 0.2 * point;
    rig.head.rotation.x -= 0.35 * call;
    rig.head.rotation.z += 0.02 * effort;
    rig.squint = 0.35 * Math.max(call, point);
    for (const ear of rig.ears) ear.rotation.x -= 0.8 * Math.max(call, point);
    rig.tail[0].rotation.x -= 0.5 * call;
  },

  // A phone from behind its back, a number dialled with the other hoof, and the phone held to its ear until somebody has seen to
  // the dealer, at which it points for them; then a word of thanks, and the phone goes back where it came from.
  phoneCall(rig, k) {
    const [from, to] = CALL.dialled;
    const reach = keys(k, [0.01, 0], [0.04, 1], [CALL.out, 1], [0.1, 0]);
    const read = keys(k, [CALL.out, 0], [0.1, 1], [to, 1], [CALL.rings, 0]);
    const atEar = keys(k, [to, 0], [CALL.rings, 1], [CALL.shut - 0.04, 1], [CALL.shut, 0]);
    const away = keys(k, [CALL.shut - 0.03, 0], [0.97, 1], [0.98, 1], [1, 0]);
    const tap = taps(k, from, from + (to - from) / 3, from + (2 * (to - from)) / 3, to);
    const point = keys(k, [CALL.painted - 0.03, 0], [CALL.painted, 1], [CALL.struck + 0.07, 1], [CALL.struck + 0.13, 0]);
    const waiting = keys(k, [to, 0], [CALL.rings + 0.03, 1], [0.94, 1], [1, 0]) * (1 - point);
    const blast = startle((k - CALL.struck) / 4);
    const thanks = swell((k - CALL.struck - 0.1) / 0.07);

    arm(rig, 1, BEHIND_BACK, reach + away);
    arm(rig, 1, AT_CHEST, read);
    arm(rig, 1, OVER_EAR, atEar);
    arm(rig, 0, AT_CHEST, read);
    arm(rig, 0, [0.14, 0.1, 0, 0.12], tap * read);
    arm(rig, 0, ON_HIP, waiting);
    arm(rig, 0, AIMING, point);
    rig.body.rotation.y -= 0.22 * reach + 0.22 * away - 0.14 * point;
    rig.body.rotation.x -= 0.1 * blast;
    rig.neck.rotation.x += 0.26 * read + 0.14 * thanks;
    rig.head.rotation.x += 0.3 * read + 0.16 * thanks - 0.12 * blast;
    rig.head.rotation.z -= 0.14 * atEar;
    rig.squint = Math.max(0.3 * read, 0.5 * point);
    for (const ear of rig.ears) ear.rotation.x -= 0.6 * Math.max(read, point);
    rig.tail[0].rotation.x -= 0.4 * point;
  },

  // Big Yahu, at his desk: the receiver to his ear, a hoof over the button, one nod, and the hoof brought down. It begins as his
  // phone starts to ring, so that he has picked up by the time anybody sees him.
  giveOrder(rig, k) {
    const at = (moment) => ((moment - CALL.rings) * GESTURE_SECONDS.phoneCall) / GESTURE_SECONDS.giveOrder;
    const slam = at(CALL.ordered);
    const answered = keys(k, [0, 0], [at(CALL.answered) - 0.08, 1]);
    const nod = swell((k - slam + 0.34) / 0.14);
    const poised = keys(k, [0, 0], [at(CALL.answered) - 0.08, 1], [slam - 0.2, 1], [slam - 0.14, 0]);
    const raised = keys(k, [slam - 0.2, 0], [slam - 0.07, 1], [slam, 0]);
    const jolt = startle((k - slam) / 2);
    arm(rig, 1, RECEIVER_UP, answered);
    arm(rig, 0, POISED, poised);
    arm(rig, 0, HOOF_RAISED, raised);
    rig.body.rotation.x += 0.1 * jolt - 0.08 * raised;
    rig.neck.rotation.x += 0.2 * nod + 0.12 * jolt;
    rig.head.rotation.x += 0.22 * nod + 0.1 * jolt;
    rig.head.rotation.z -= 0.12 * answered;
    rig.squint = 0.45 * answered;
    rig.hat.rotation.x -= 0.1 * jolt;
    for (const ear of rig.ears) ear.rotation.x -= 0.4 * answered + 0.4 * raised;
  },

  // Looks up, sees what is coming, and puts its forelegs over its head, for all the good that will do.
  doomed(rig, k) {
    const up = keys(k, [0, 0], [0.2, 1]);
    const shield = keys(k, [0.5, 0], [0.64, 1]);
    const shaking = Math.sin(k * 130) * up;
    arms(rig, HOOVES_OUT, up * (1 - shield));
    arms(rig, SHIELDING, shield);
    arms(rig, [0.03, 0, 0.04], shaking);
    rig.neck.rotation.x -= 0.5 * up - 0.15 * shield;
    rig.head.rotation.x -= 0.75 * up - 0.25 * shield;
    rig.head.rotation.z += 0.04 * shaking;
    rig.body.rotation.x -= 0.12 * up;
    for (const ear of rig.ears) ear.rotation.x -= 0.7 * up;
  },

  // Gives the dealer the stage, with a bow and a sweep of the foreleg; and then puts its hooves over its ears.
  introduce(rig, k) {
    const bow = keys(k, [0.02, 0], [0.12, 1], [0.22, 0.2], [0.4, 0]);
    const present = keys(k, [0.02, 0], [0.14, 1], [0.48, 1], [0.6, 0]);
    const cover = keys(k, [0.62, 0], [0.72, 1], [0.92, 1], [1, 0]);
    arm(rig, 1, PRESENTING, present);
    arm(rig, 0, ON_HIP, present);
    arms(rig, OVER_EAR, cover);
    crouch(rig, 0.35 * cover, 0.24 * bow + 0.16 * cover);
    rig.body.rotation.y -= 0.25 * present - 0.3 * cover;
    rig.neck.rotation.x += 0.2 * bow + 0.2 * cover;
    rig.neck.rotation.y += 0.3 * present + 0.4 * cover;
    rig.head.rotation.z += 0.15 * present;
    rig.squint = cover;
    for (const ear of rig.ears) ear.rotation.x -= 0.9 * cover;
    rig.tail[0].rotation.x -= 0.4 * present;
  },

  // Whistles for something, with a hoof in its mouth, and points it at the dealer.
  whistle(rig, k) {
    const [from, to] = WHISTLE.blown;
    const lips = keys(k, [0.03, 0], [from - 0.04, 1], [to + 0.02, 1], [WHISTLE.pointing, 0]);
    const blow = keys(k, [from - 0.02, 0], [from + 0.02, 1], [to - 0.04, 1], [to, 0]);
    const point = keys(k, [to + 0.02, 0], [WHISTLE.pointing, 1], [0.92, 1], [1, 0]);
    arm(rig, 1, IN_MOUTH, lips);
    arm(rig, 1, AIMING, point);
    arm(rig, 0, ON_HIP, keys(k, [0.06, 0], [0.16, 1], [0.92, 1], [1, 0]));
    rig.body.rotation.x -= 0.1 * blow;
    rig.body.rotation.y -= 0.12 * point;
    rig.neck.rotation.x -= 0.12 * blow - 0.15 * point;
    rig.head.rotation.x += 0.1 * lips - 0.14 * blow;
    rig.squint = 0.7 * blow + 0.35 * point;
    for (const ear of rig.ears) ear.rotation.x -= 0.7 * Math.max(blow, point);
  },

  // Stamps on the floor, like somebody who has had a trapdoor put in it.
  stamp(rig, k) {
    const up = keys(k, [0.06, 0], [0.32, 1], [0.37, 1], [STAMP, 0]);
    const jolt = k < STAMP ? 0 : startle((k - STAMP) / 2.4);
    arms(rig, ON_HIP, keys(k, [0, 0], [0.16, 1], [0.9, 1], [1, 0]));
    crouch(rig, 0.22 * jolt, 0.08 * up + 0.1 * jolt);
    rig.hips[1].rotation.x -= 0.95 * up;
    rig.shins[1].rotation.x += 1.15 * up;
    rig.body.rotation.z += 0.09 * up;
    rig.neck.rotation.x += 0.22 * keys(k, [0, 0], [0.2, 1], [1, 1]);
    rig.squint = 0.45 * keys(k, [0.1, 0], [0.3, 1], [1, 1]);
    for (const ear of rig.ears) ear.rotation.x -= 0.8 * keys(k, [0, 0], [0.15, 1], [1, 1]);
  },

  // Nothing under it any more. It looks down, and up at whoever is watching, and only then goes.
  dropped(rig, k) {
    const goes = CANDLE.hangs / GESTURE_SECONDS.dropped;
    const at = (seconds) => seconds / GESTURE_SECONDS.dropped;
    const down = keys(k, [at(0.08), 0], [at(0.2), 1], [at(0.34), 1], [at(0.44), 0]);
    const up = keys(k, [at(0.34), 0], [at(0.44), 1], [goes, 1], [goes + 0.06, 0]);
    const falling = keys(k, [goes - 0.02, 0], [goes + 0.05, 1]);
    const flail = Math.sin(k * 42);
    arms(rig, [0.5, 0.5, -0.75, 0.35, 0.2], keys(k, [0, 0], [at(0.1), 1], [goes, 1], [goes + 0.05, 0]));
    arms(rig, [2.35 + 0.15 * flail, 0.1, -0.45], falling);
    rig.neck.rotation.x += 0.4 * down - 0.1 * up - 0.35 * falling;
    rig.head.rotation.x += 0.45 * down + 0.1 * up;
    rig.neck.rotation.y += 0.5 * up;
    rig.head.rotation.y += 0.45 * up;
    for (const i of [0, 1]) {
      const run = Math.sin(k * 60 + (i ? Math.PI : 0));
      rig.hips[i].rotation.x -= 0.22 * run * keys(k, [0, 0.4], [goes, 1]) + 0.3 * falling;
      rig.shins[i].rotation.x += 0.35 * run;
    }
    rig.hat.position.y += 0.1 * up + 0.4 * falling;
    for (const ear of rig.ears) ear.rotation.x += 0.7 * falling - 0.4 * up;
  },

  // Up to its chest in something very hot, with less and less to thrash about with. The last of it to go under is one hoof,
  // which has a point to make.
  melt(rig, k) {
    const thrash = keys(k, [0, 1], [0.42, 1], [0.66, 0]);
    const over = keys(k, [0.46, 0], [0.7, 1]);
    const point = keys(k, [0.5, 0], [0.66, 1]);
    const out = keys(k, [0.64, 0], [0.74, 1]);
    const beat = k * 52;
    for (const i of [0, 1]) {
      const swing = Math.sin(beat + (i ? 2.4 : 0));
      arm(rig, i, [1.5 + 0.75 * swing, 0.35 - 0.3 * swing, -0.35 + 0.2 * Math.cos(beat * 0.7), 0.2], thrash);
    }
    arm(rig, 0, [0.5, 0.2, -0.7, 0.3], over);
    arm(rig, 1, STRAIGHT_UP, point);
    rig.finger.visible = out > 0;
    rig.finger.scale.set(1.4, 1.4, 1.4 * Math.max(0.01, out));
    rig.neck.rotation.x -= (0.35 + 0.12 * Math.sin(beat * 0.9)) * thrash + 0.2 * over;
    rig.head.rotation.x -= 0.5 * thrash + 0.35 * over;
    rig.head.rotation.z += 0.35 * Math.sin(beat * 0.6) * thrash;
    rig.neck.rotation.z += 0.16 * Math.sin(beat * 0.45) * thrash;
    rig.body.rotation.y += 0.22 * Math.sin(beat * 0.4) * thrash;
    rig.body.rotation.z += 0.1 * Math.sin(beat * 0.5) * thrash;
    for (const ear of rig.ears) ear.rotation.x += 0.4 * Math.sin(beat) * thrash - 0.8 * over;
  },

  // A match off its own chin, held to what it has in the other hoof; and then that set down on the table, with some care.
  lightUp(rig, k) {
    const { struck, lit, down, let: free } = WICK;
    const show = keys(k, [0, 1], [0.44, 1], [0.58, 0]);
    const chin = keys(k, [0, 0.8], [struck - 0.04, 1], [struck + 0.04, 0]);
    const up = keys(k, [struck - 0.04, 0], [struck + 0.04, 1], [struck + 0.09, 1], [lit - 0.04, 0]);
    const touch = keys(k, [struck + 0.09, 0], [lit - 0.04, 1], [lit + 0.04, 1], [lit + 0.12, 0]);
    const shake = Math.sin(k * 130) * keys(k, [lit + 0.05, 0], [lit + 0.09, 1], [lit + 0.18, 0]);
    const reach = keys(k, [0.46, 0], [down - 0.03, 1], [free, 1], [0.86, 0]);
    const proud = keys(k, [0.84, 0], [0.92, 1], [0.96, 1], [1, 0]);
    arm(rig, 1, SHOWING, show);
    arm(rig, 1, SETTING_DOWN, reach);
    arm(rig, 0, STRIKING, chin);
    arm(rig, 0, STRUCK, up);
    arm(rig, 0, AT_WICK, touch);
    arm(rig, 0, [0, 0, -0.2, 0, 0.5 * shake], 1);
    arms(rig, ON_HIP, proud);
    crouch(rig, 0.16 * reach, 0.6 * reach);
    rig.neck.rotation.x += 0.28 * touch + 0.16 * reach;
    rig.neck.rotation.y -= 0.1 * touch + 0.14 * reach;
    rig.head.rotation.x += 0.12 * touch + 0.2 * reach;
    rig.head.rotation.z += 0.1 * touch;
    rig.squint = 0.3 * touch + 0.4 * reach;
    for (const ear of rig.ears) ear.rotation.x += 0.5 * Math.max(touch, reach);
  },

  // Watches a microphone come up between its legs, and nothing else, until it has it by the chin and lifts its head for it.
  // Begins as the microphone does.
  micCheck(rig, k) {
    const at = (moment) => ((moment - MIC.rising) * GESTURE_SECONDS.introduce) / GESTURE_SECONDS.micCheck;
    const chin = at(MIC.chin);
    const down = keys(k, [0.04, 0], [0.16, 1], [chin - 0.12, 0.8], [chin, 0]);
    const lifted = keys(k, [chin - 0.08, 0], [chin + 0.03, 1]);
    const turned = rig.turn * keys(k, [0.02, 0], [0.14, 1]);
    const shaking = Math.sin(k * 150) * keys(k, [0.1, 0.3], [chin, 0.5], [at(MIC.cocked), 1]);
    arms(rig, SURRENDERING, keys(k, [0.04, 0], [0.2, 1]));
    arms(rig, [0.03 * shaking, 0, 0.04 * shaking]);
    rig.neck.rotation.y -= 0.45 * turned;
    rig.head.rotation.y -= 0.55 * turned;
    rig.neck.rotation.x += 0.12 * down - 0.2 * lifted;
    rig.head.rotation.x += 0.4 * down - 0.42 * lifted;
    rig.head.rotation.z += 0.025 * shaking;
    rig.body.rotation.x -= 0.1 * lifted;
    for (const ear of rig.ears) ear.rotation.x -= 0.5 + 0.4 * lifted;
  },

  // Shot between the eyes: the head snaps back, and it rocks, and comes down face first on the felt, as the `faceDown`
  // mood holds it.
  shotDead(rig, k) {
    const snap = keys(k, [0, 0], [0.035, 1], [0.1, 0.8], [0.34, 0.9], [0.52, 0]);
    const fall = k < 0.34 ? 0 : k < 0.56 ? ((k - 0.34) / 0.22) ** 2 : 1 - 0.1 * taps(k, 0.56, 0.68) - 0.03 * taps(k, 0.68, 0.76);
    const sway = Math.sin(k * 26) * keys(k, [0.04, 0], [0.1, 1], [0.34, 0.3], [0.4, 0]);
    rig.body.rotation.x -= 0.42 * snap;
    rig.body.rotation.z += 0.07 * sway;
    rig.neck.rotation.x -= 0.75 * snap;
    rig.head.rotation.x -= 0.55 * snap;
    rig.head.rotation.z += 0.2 * sway;
    arms(rig, THROWN_WIDE, snap);
    for (const i of [0, 1]) rig.hips[i].rotation.x -= 0.35 * snap;
    faceDown(rig, rig.time, fall);
  },

  // Its head gone: the hooves go up to feel for it, pat about where it was, find nothing, and drop, as the `limp` mood
  // holds it.
  beheaded(rig, k) {
    const jolt = startle(k);
    const grope = keys(k, [0.1, 0], [0.26, 1], [0.6, 1], [0.7, 0]);
    const pat = taps(k, 0.28, 0.36, 0.44, 0.52, 0.6);
    const gone = keys(k, [0.6, 0], [0.78, 1]);
    arms(rig, GROPING, grope);
    arm(rig, 0, [0.12 * pat, 0.1 * pat, -0.35 * pat], grope);
    arm(rig, 1, [0.12 * (1 - pat), 0.1 * (1 - pat), -0.35 * (1 - pat)], grope);
    rig.body.rotation.x -= 0.08 * jolt;
    rig.body.rotation.z += 0.06 * Math.sin(k * 40) * grope;
    rig.hips[0].rotation.x -= 0.15 * Math.max(0, Math.sin(k * 60)) * grope;
    limp(rig, rig.time, gone);
  },

  // A banana through the chest: its forelegs fly up, it turns its head to look down at the hole with one eye, looks up
  // again, and gives out.
  holed(rig, k) {
    const jolt = keys(k, [0, 0], [0.03, 1], [0.12, 0.15], [0.18, 0]);
    const flung = keys(k, [0, 0], [0.04, 1], [0.32, 0.9], [0.42, 0]);
    const look = keys(k, [0.32, 0], [0.42, 1], [0.58, 1], [0.66, 0]);
    const up = keys(k, [0.6, 0], [0.66, 1], [0.74, 1], [0.8, 0]);
    const gone = keys(k, [0.74, 0], [0.9, 1]);
    rig.body.rotation.x -= 0.3 * jolt;
    for (const i of [0, 1]) rig.hips[i].rotation.x -= 0.5 * jolt;
    arms(rig, FLUNG_UP, flung);
    arms(rig, STILL_UP, Math.max(look, up));
    rig.neck.rotation.x -= 0.4 * flung - 0.5 * look;
    rig.head.rotation.x -= 0.45 * flung - 0.35 * look;
    rig.neck.rotation.y += 0.75 * look;
    rig.head.rotation.z += 0.3 * up;
    for (const ear of rig.ears) ear.rotation.x += 0.5 * look;
    limp(rig, rig.time, gone);
  },

  // Down through the ceiling, hooves in the air, and into the chair, which knocks the wind out of it.
  dropIn(rig, k) {
    const falling = keys(k, [0, 1], [LANDED - 0.02, 1], [LANDED + 0.06, 0]);
    const squash = k < LANDED ? 0 : startle((k - LANDED) / 3);
    const wobble = Math.sin((k - LANDED) * 34) * keys(k, [LANDED, 0], [LANDED + 0.08, 1], [1, 0]);
    const flail = Math.sin(k * 46);
    arms(rig, [2.2 + 0.2 * flail, 0.3, -0.5], falling);
    rig.neck.rotation.x -= 0.25 * falling - 0.5 * squash;
    for (const i of [0, 1]) {
      rig.hips[i].rotation.x -= (0.25 + 0.2 * flail * (i ? -1 : 1)) * falling + 0.35 * squash;
      rig.shins[i].rotation.x += 0.3 * flail * (i ? -1 : 1) * falling;
    }
    rig.body.position.y -= 0.13 * squash;
    bendOver(rig, 0.2 * squash);
    arms(rig, ARMS_FLOPPED, 0.6 * squash);
    rig.body.rotation.z += 0.07 * wobble;
    rig.head.rotation.z -= 0.2 * wobble;
    rig.hat.position.y += 0.5 * falling + 0.12 * taps(k, LANDED + 0.06, LANDED + 0.2);
    for (const ear of rig.ears) ear.rotation.x += 0.7 * falling;
  },
};

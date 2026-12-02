// The moves every gesture and mood is built from: a foreleg raised like an arm, a lean over the table, the hat
// taken into a hoof.
//
// They all add to the rig's joints: body, neck, head, hat, ears[], tail[], and per side shoulders[], elbows[],
// knees[] (the forelegs, used as arms), hips[] and shins[]. Index 0 is the horse's left, 1 its right.
// `rig.turn` is how far the horse has its head turned to look at something, to its left if positive, and
// `rig.time` its clock in seconds, for anything that keeps time with a mood's held pose.

import { Vector3 } from 'three';

// Arm poses more than one gesture or mood uses, as [lift, fold, lean, sweep, wrist] for the left arm; see `arm`.
export const HOOF_UNDER_CHIN = [0.28, 0.44, 0.54, -0.39, 1.65];
export const HOOF_AT_BRIM = [0.38, 0.15, 1.75, 1.21, 0.85];
export const ARMS_FLOPPED = [0.22, 0, -0.4, 0.5];

// 1 for the horse's left, -1 for its right.
export function side(i) {
  return i ? -1 : 1;
}

// Moves foreleg `i` like an arm, by `amount` of `pose`: [lift, fold, lean, sweep, wrist]. `lift` swings it up
// from the shoulder, `fold` bends the elbow up, `lean` tips it in toward the head (out, if negative), `sweep`
// swings it out to the side (in, if negative) and `wrist` curls the hoof up. The right arm mirrors the left.
export function arm(rig, i, [lift, fold, lean, sweep = 0, wrist = 0], amount = 1) {
  rig.shoulders[i].rotation.x -= lift * amount;
  rig.shoulders[i].rotation.y += side(i) * sweep * amount;
  rig.shoulders[i].rotation.z += side(i) * lean * amount;
  rig.elbows[i].rotation.x -= fold * amount;
  rig.knees[i].rotation.x -= wrist * amount;
}

export function arms(rig, pose, amount = 1) {
  arm(rig, 0, pose, amount);
  arm(rig, 1, pose, amount);
}

// Leans the body forward from the hips by `lean`, keeping the hooves on the felt.
export function bendOver(rig, lean) {
  rig.body.rotation.x += lean;
  arms(rig, [1.25 * lean, lean, 0, 0, -lean]);
}

// Bends a standing horse's knees by `bend` and leans it forward from the hips by `lean`, keeping its hind feet
// where they are.
export function crouch(rig, bend, lean = 0) {
  rig.body.position.y -= 0.11 * bend + 0.13 * bend * bend;
  rig.body.rotation.x += lean;
  for (const i of [0, 1]) {
    rig.hips[i].rotation.x -= 0.63 * bend + lean;
    rig.shins[i].rotation.x += bend;
  }
}

// Takes the hat off the head and into hoof `knee`'s grip, by `amount`.
const grip = new Vector3();
export function carry(hat, knee, amount) {
  if (amount <= 0) return;
  knee.updateWorldMatrix(true, false);
  knee.localToWorld(grip.set(0, 0.02, 0.4));
  hat.parent.updateWorldMatrix(true, false);
  hat.parent.worldToLocal(grip);
  hat.position.lerp(grip, amount);
}

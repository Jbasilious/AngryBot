// The horse gone limp: a handful of weights held together by its bones and thrown down the hill. A bone is a length
// that is put right again many times a step, so a hoof that catches in the snow drags the rest of the horse round it.
// Where each weight stands is in the space of skeleton.js; everything that happens is in the world's.

import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { COURSE, halfWidth, kickerHeight, onKicker, surface, surfaceNormal } from './course.js';
import { ARM, CREST, LEG, POLL } from './rider/skeleton.js';
import { GRAVITY, RAGDOLL } from './tuning.js';

const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);
const FRONT = new Vector3(0, 0, 1);
const SUBSTEPS = 4;
const PASSES = 4;
const SIDES = ['left', 'right'];
const BOARD_HALF = 1.01;
const STANCE = 0.36;

const both = (name, [x, y, z], ...rest) => [[`left${name}`, [x, y, z], ...rest], [`right${name}`, [-x, y, z], ...rest]];

// Each weight: where it is on a standing horse, how far the horse reaches round it, how heavy it is, how it grips the
// snow, and what a vet would call it.
const WEIGHTS = [
  ...both('Hip', LEG.hip, 0.25, 3.2, 0.3, 'Rump'),
  ['waist', [0, 1.78, 0.05], 0.37, 3, 0.3, 'Ribs'],
  ...both('Shoulder', ARM.shoulder, 0.23, 2.6, 0.3, 'Shoulder'),
  ['crest', CREST, 0.18, 1, 0.4, 'Neck'],
  ['poll', POLL, 0.15, 1, 0.5, 'Skull'],
  ['crown', [0, POLL[1] + 0.14, POLL[2] - 0.03], 0.075, 0.8, 0.5, 'Skull'],
  ['muzzle', [0, POLL[1] - 0.04, POLL[2] + 0.55], 0.09, 0.7, 0.7, 'Face'],
  ...both('Knee', LEG.knee, 0.14, 1.5, 0.4, 'Knee'),
  ...both('Hock', LEG.hock, 0.11, 1, 0.4, 'Hock'),
  ...both('Ankle', LEG.ankle, 0.12, 1.1, 0.6, 'Hock'),
  ...both('Elbow', ARM.elbow, 0.11, 0.8, 0.4, 'Elbow'),
  ...both('Wrist', ARM.wrist, 0.072, 0.7, 0.6, 'Knee'),
  ...both('Hoof', [ARM.wrist[0], ARM.wrist[1] - ARM.hoof + 0.07, ARM.wrist[2]], 0.075, 0.6, 0.7, 'Hoof'),
  ['nose', [BOARD_HALF, 0.09, 0], 0.03, 0.5, 0.12, 'Board'],
  ['tail', [-BOARD_HALF, 0.09, 0], 0.03, 0.5, 0.12, 'Board'],
  ['toeEdge', [0, 0, 0.19], 0.02, 0.5, 0.12, 'Board'],
  ['heelEdge', [0, 0, -0.19], 0.02, 0.5, 0.12, 'Board'],
];
const BOARD = ['nose', 'tail', 'toeEdge', 'heelEdge'];

// What never bends, what only bends at its ends, and what gives.
const SOLID = [['leftHip', 'rightHip', 'waist'], ['leftShoulder', 'rightShoulder', 'waist'], ['poll', 'crown', 'muzzle'], BOARD];
const LIMBS = SIDES.flatMap((side) => [['Hip', 'Knee'], ['Knee', 'Hock'], ['Hock', 'Ankle'], ['Shoulder', 'Elbow'], ['Elbow', 'Wrist'], ['Wrist', 'Hoof']].map(([a, b]) => [side + a, side + b]));
const NECK = [['crest', 'poll'], ['crest', 'leftShoulder', 0.25], ['crest', 'rightShoulder', 0.25]];
// The least and most some weights may be apart, as parts of how far apart they stand.
const LIMITS = [
  ['leftHip', 'leftShoulder', 0.72, 1.06], ['rightHip', 'rightShoulder', 0.72, 1.06],
  ['leftHip', 'rightShoulder', 0.78, 1.06], ['rightHip', 'leftShoulder', 0.78, 1.06],
  ['crest', 'waist', 0.9, 1.06], ['poll', 'waist', 0.86, 1.04], ['muzzle', 'crest', 0.7, 1.25], ['muzzle', 'waist', 0.68, 1.3],
  ...SIDES.flatMap((side) => [
    [`${side}Hip`, `${side}Ankle`, 0.42, 1], [`${side}Hip`, `${side}Hock`, 0.4, 1], [`${side}Knee`, `${side}Ankle`, 0.4, 1], [`${side}Shoulder`, `${side}Wrist`, 0.35, 1], [`${side}Elbow`, `${side}Hoof`, 0.35, 1], [`${side}Knee`, 'waist', 0.5, 1.05],
  ]),
];

const pairs = (names) => names.flatMap((a, i) => names.slice(i + 1).map((b) => [a, b]));
const BONES = [...SOLID.flatMap(pairs), ...LIMBS, ...NECK];
const JOINED = new Set([...BONES, ...LIMITS].flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`]));

// The rotation to a space in which `left` is +X and `up` is as near as can be to +Y. It leaves `left` one long.
const matrix = new Matrix4();
const ahead = new Vector3();
const square = new Vector3();
function frameOf(left, up, out) {
  left.normalize();
  ahead.crossVectors(left, up).normalize();
  return out.setFromRotationMatrix(matrix.makeBasis(left, square.crossVectors(ahead, left), ahead));
}

// `say(name, detail)` hears hit, loose and buck. `clutter` is what there is to run into.
export function createRagdoll(say, clutter) {
  const weights = WEIGHTS.map(([name, at, radius, mass, grip, part]) => ({
    name, radius, mass, grip, part, light: 1 / mass, stands: new Vector3(...at), at: new Vector3(...at), was: new Vector3(), moving: new Vector3(), sore: 0,
  }));
  const body = Object.fromEntries(weights.map((weight) => [weight.name, weight]));
  const horse = weights.filter(({ name }) => !BOARD.includes(name));
  const heavy = horse.reduce((sum, { mass }) => sum + mass, 0);

  const rod = ([a, b, stiff = 1]) => ({ a: body[a], b: body[b], stiff, length: body[a].stands.distanceTo(body[b].stands) });
  const bones = BONES.map(rod);
  const limits = LIMITS.map(([a, b, least, most]) => {
    const { length } = rod([a, b]);
    return { a: body[a], b: body[b], least: least * length, most: most * length };
  });
  for (const [a, b] of pairs(horse.map(({ name }) => name))) {
    if (!JOINED.has(`${a} ${b}`)) limits.push({ a: body[a], b: body[b], least: 0.85 * (body[a].radius + body[b].radius), most: Infinity });
  }
  // Ridden, the board is under the feet, not where they hang when the horse stands at ease.
  const straps = SIDES.map((side, i) => ({
    on: true,
    ankle: body[`${side}Ankle`],
    rods: BOARD.map((end) => ({ a: body[`${side}Ankle`], b: body[end], stiff: 1, length: new Vector3(i ? -STANCE : STANCE, LEG.ankle[1], 0).distanceTo(body[end].stands) })),
  }));

  const doll = {
    body, start, step, buck,
    centre: new Vector3(),
    velocity: new Vector3(),
    normal: new Vector3(0, 1, 0),
    speed: 0,
    height: 0,               // of its middle over the snow
    flying: 0,               // seconds since it last touched anything
    still: 0,                // and since it last moved
    bucks: 0,                // kicks it has left in it
    strapped: { left: true, right: true },
    // How far each stiff part has turned from how it stands.
    hips: new Quaternion(), chest: new Quaternion(), head: new Quaternion(), board: new Quaternion(),
  };

  const gap = new Vector3();
  const arm = new Vector3();
  const push = new Vector3();
  const normal = new Vector3();
  const middle = new Vector3();
  const along = new Vector3();
  const bow = new Vector3();
  const swing = new Quaternion();
  let time = 0;
  let skips = 0;           // when it may next skip, and how hard a knock the next one comes of
  let knock = 0;

  // `joint(weight, out)` says where each weight is to begin with, and `turning` how fast the whole is going round.
  function start(joint, velocity, turning) {
    time = skips = knock = 0;
    Object.assign(doll, { flying: 0, still: 0, bucks: RAGDOLL.bucks });
    Object.assign(doll.strapped, { left: true, right: true });
    for (const strap of straps) strap.on = true;
    let sunk = 0;
    for (const weight of weights) {
      joint(weight, weight.at);
      weight.moving.copy(velocity);
      weight.sore = 0;
      sunk = Math.max(sunk, surface(weight.at.x, weight.at.z) + weight.radius - weight.at.y);
    }
    measure();
    for (const { at, moving } of weights) {
      moving.add(gap.crossVectors(turning, arm.subVectors(at, doll.centre)));
      at.y += sunk;
    }
    measure();
  }

  function measure() {
    doll.centre.set(0, 0, 0);
    doll.velocity.set(0, 0, 0);
    for (const { at, moving, mass } of horse) {
      doll.centre.addScaledVector(at, mass / heavy);
      doll.velocity.addScaledVector(moving, mass / heavy);
    }
    doll.speed = doll.velocity.length();
    doll.height = doll.centre.y - surface(doll.centre.x, doll.centre.z);
    surfaceNormal(doll.centre.x, doll.centre.z, doll.normal);

    trunk('Hip', 1, doll.hips);
    trunk('Shoulder', -1, doll.chest);
    gap.subVectors(body.crown.at, body.poll.at);
    frameOf(along.crossVectors(gap, arm.subVectors(body.muzzle.at, body.poll.at)), gap, doll.head).multiply(HEAD_AT_EASE);
    gap.subVectors(body.nose.at, body.tail.at);
    frameOf(gap, along.crossVectors(arm.subVectors(body.toeEdge.at, body.heelEdge.at), gap), doll.board);
  }

  // Turned as its left, its right and the waist say; the waist is `above` the hips and below the shoulders.
  function trunk(joint, above, out) {
    const left = body[`left${joint}`].at;
    const right = body[`right${joint}`].at;
    arm.addVectors(left, right).multiplyScalar(-0.5).add(body.waist.at).multiplyScalar(above);
    frameOf(gap.subVectors(left, right), arm, out);
  }

  // ---------------------------------------------------------------- holding together

  function bring(a, b, wrong, distance, stiff) {
    gap.multiplyScalar((stiff * wrong) / (distance * (a.light + b.light)));
    a.at.addScaledVector(gap, a.light);
    b.at.addScaledVector(gap, -b.light);
  }

  function hold({ a, b, length, stiff }) {
    const distance = gap.subVectors(b.at, a.at).length() || 1e-6;
    bring(a, b, distance - length, distance, stiff);
  }

  function limit({ a, b, least, most }) {
    const squared = gap.subVectors(b.at, a.at).lengthSq();
    if (squared >= least * least && squared <= most * most) return;
    const distance = Math.sqrt(squared) || 1e-6;
    bring(a, b, distance - (distance < least ? least : most), distance, 0.6);
  }

  // A stifle only bends forward (`way` is 1), a hock and an elbow only back.
  function hinge(top, joint, end, parent, way) {
    along.subVectors(end.at, top.at).normalize();
    gap.copy(along).applyQuaternion(swing.copy(parent).invert());
    if (gap.y > 0.8) return; // straight up, there is no telling which way is forward
    bow.copy(FRONT).applyQuaternion(swing.setFromUnitVectors(DOWN, gap)).applyQuaternion(parent).multiplyScalar(way);
    const bent = middle.subVectors(joint.at, top.at).dot(bow);
    if (bent >= 0) return;
    const straighten = bent / (joint.light + 0.25 * (top.light + end.light));
    joint.at.addScaledVector(bow, -straighten * joint.light);
    top.at.addScaledVector(bow, 0.5 * straighten * top.light);
    end.at.addScaledVector(bow, 0.5 * straighten * end.light);
  }

  function strapIn({ on, ankle, rods }) {
    if (!on) return;
    rods.forEach(hold);
    bow.copy(UP).applyQuaternion(doll.board);
    const over = middle.subVectors(ankle.at, body.toeEdge.at).dot(bow) - 0.1;
    if (over >= 0) return;
    const push = over / (ankle.light + body.nose.light / BOARD.length);
    ankle.at.addScaledVector(bow, -push * ankle.light);
    for (const end of BOARD) body[end].at.addScaledVector(bow, (push * body[end].light) / BOARD.length);
  }

  // ---------------------------------------------------------------- hitting things

  function feel(weight, speed) {
    doll.flying = 0;
    if (speed < RAGDOLL.hurts || time < weight.sore) return;
    weight.sore = time + RAGDOLL.sore;
    if (weight.part !== 'Board') say('hit', { part: weight.part, speed, at: weight.at });
    if (speed > RAGDOLL.strapsHold && time > 0.1) cutLoose();
  }

  // One foot at a time. The board takes off on its own once neither holds it.
  function cutLoose() {
    const i = straps.findIndex(({ on }) => on);
    if (i < 0) return;
    straps[i].on = doll.strapped[SIDES[i]] = false;
    const free = i === straps.length - 1;
    if (free) {
      const lift = RAGDOLL.boardFlies * (0.8 + 0.5 * Math.random());
      for (const end of BOARD) body[end].moving.addScaledVector(doll.normal, lift * (0.7 + 0.6 * Math.random()));
    }
    say('loose', { free });
  }

  // Takes the speed into a surface out of a weight, gives some back, and drags it along the surface.
  function meet(weight, facing, grip) {
    const { moving } = weight;
    const into = -moving.dot(facing);
    if (into <= 0) return;
    const given = into * (into > 2 ? 1 + RAGDOLL.bounce : 1);
    moving.addScaledVector(facing, given);
    push.copy(moving).addScaledVector(facing, into - given);
    const sliding = push.length();
    if (sliding > 0) moving.addScaledVector(push, -Math.min(1, (grip * given) / sliding));
    feel(weight, into);
  }

  // Moves a weight without that counting as speed.
  function shift({ at, was }, facing, by) {
    at.addScaledVector(facing, by);
    was.addScaledVector(facing, by);
  }

  function meetSnow(weight) {
    const { at, radius } = weight;
    const under = surface(at.x, at.z) + radius - at.y;
    if (under <= 0) return;
    if (at.z < COURSE.lip && under > 2) { // the front of the kicker, met from below
      shift(weight, FRONT, COURSE.lip + radius - at.z);
      meet(weight, FRONT, 0.2);
      return;
    }
    surfaceNormal(at.x, at.z, normal);
    shift(weight, normal, under * normal.y);
    const into = -weight.moving.dot(normal);
    meet(weight, normal, weight.grip * (at.z > COURSE.landingEnds ? RAGDOLL.flatGrip : 1));
    if (into < 3 || doll.speed < RAGDOLL.skipsAbove || time < skips) return;
    if (!knock) skips = time + RAGDOLL.skipsAfter;
    knock = Math.max(knock, into);
  }

  // The whole horse comes up off the snow again, like a stone off a lake, and goes round some other way.
  function skip() {
    const lift = Math.min(RAGDOLL.skipsMost, knock * RAGDOLL.skips + doll.speed * RAGDOLL.skipsOn) * (0.6 + 0.6 * Math.random());
    skips = time + RAGDOLL.skipsEvery;
    knock = 0;
    middle.crossVectors(UP, doll.velocity).normalize().multiplyScalar(RAGDOLL.skipTurns * (0.4 + 0.8 * Math.random()));
    middle.addScaledVector(doll.normal, RAGDOLL.skipTurns * (Math.random() - 0.5)).addScaledVector(FRONT, RAGDOLL.skipTurns * (Math.random() - 0.5));
    toss(lift + Math.max(0, -doll.velocity.dot(doll.normal)), doll.normal, middle);
  }

  function toss(lift, way, turning) {
    for (const { at, moving } of horse) {
      moving.addScaledVector(way, lift).add(gap.crossVectors(turning, arm.subVectors(at, doll.centre)));
    }
  }

  function meetFences(weight) {
    const { at, radius, moving } = weight;
    const beside = at.z > COURSE.lip ? halfWidth(at.z) + 1.6 : at.z > 190 ? COURSE.kickerHalfWidth : halfWidth(at.z) + 1;
    const past = Math.abs(at.x) + radius - beside;
    if (past > 0) {
      normal.set(-Math.sign(at.x), 0, 0);
      shift(weight, normal, past);
      meet(weight, normal, 0.2);
    }
    const through = at.z + radius - COURSE.fence;
    if (through > 0) {
      const { z } = moving;
      normal.set(0, 0, -1);
      shift(weight, normal, through);
      meet(weight, normal, 0.1);
      if (z > 3) moving.y += z * RAGDOLL.fenceKicks;
    }
  }

  function meetClutter(weight) {
    const { speed } = clutter.knock(weight, weight.mass * RAGDOLL.heft, shift);
    if (speed > 0) feel(weight, speed * 0.7);
  }

  // ---------------------------------------------------------------- what wits it has left

  // Pulls a weight toward a place in a part's own space, and that part the other way.
  function reach(weight, from, turned, x, y, z, strength, dt) {
    gap.set(x, y, z).applyQuaternion(turned).add(from.at).sub(weight.at).multiplyScalar(strength);
    gap.add(push.subVectors(from.moving, weight.moving).multiplyScalar(0.12 * Math.sqrt(strength))).clampLength(0, 260).multiplyScalar(dt);
    weight.moving.add(gap);
    from.moving.addScaledVector(gap, -weight.mass * from.light);
  }

  // Off the ground it gallops on nothing.
  function panic(dt) {
    const strength = RAGDOLL.panic * Math.min(1, (doll.flying - 0.2) * 3);
    if (strength <= 0) return;
    const loose = !doll.strapped.left && !doll.strapped.right;
    SIDES.forEach((side, i) => {
      const out = i ? -1 : 1;
      const paddle = time * 12 + i * 2.4;
      const stride = time * 15 + i * Math.PI;
      reach(body[`${side}Wrist`], body[`${side}Shoulder`], doll.chest, out * (0.28 + 0.26 * Math.sin(paddle * 0.7)), 0.2 + 0.55 * Math.sin(paddle), 0.26 + 0.47 * Math.cos(paddle), strength, dt);
      if (!loose) return;
      reach(body[`${side}Knee`], body[`${side}Hip`], doll.hips, out * 0.05, -0.25 + 0.12 * Math.cos(stride), 0.12 + 0.32 * Math.sin(stride), strength, dt);
      reach(body[`${side}Ankle`], body[`${side}Hip`], doll.hips, out * 0.05, -0.85 + 0.25 * Math.cos(stride + 1), -0.12 + 0.6 * Math.sin(stride - 0.5), strength, dt);
    });
  }

  // The stick shoves the whole horse across the hill, and on or back. Left alone, its luck is bad: it drifts toward the
  // next thing to hit, and comes down on it.
  function shove(stick, dt) {
    if (doll.flying < 0.1 && doll.speed < 3) return;
    const strength = (doll.flying > 0.1 ? RAGDOLL.shoveFlying : RAGDOLL.shoveSliding) * dt;
    push.set(-stick.x * strength, 0, stick.y * strength * 0.7);
    const prey = clutter.next(doll.centre);
    if (prey && !stick.x) push.x = MathUtils.clamp(prey.aside * 1.2 - doll.velocity.x, -1, 1) * RAGDOLL.luck * dt;
    if (prey && doll.flying > 0.1) {
      const seconds = prey.on / Math.max(8, doll.velocity.z);
      const over = doll.height + (doll.velocity.dot(doll.normal) - 0.5 * GRAVITY * seconds) * seconds;
      if (over > 1.5) push.y = -RAGDOLL.luck * dt;
    }
    for (const { moving } of horse) moving.add(push);
  }

  // A kick at the snow, or at nothing, that throws it up and on again.
  function buck() {
    if (!doll.bucks) return;
    doll.bucks--;
    doll.still = 0;
    along.set(doll.velocity.x, 0, doll.velocity.z);
    if (along.length() < 2) along.copy(FRONT);
    along.normalize();
    middle.crossVectors(UP, along).multiplyScalar(RAGDOLL.buckTurns * (Math.random() < 0.5 ? -1 : 1));
    const falling = Math.max(0, -doll.velocity.dot(doll.normal));
    for (const { moving } of horse) moving.addScaledVector(along, RAGDOLL.buckOn);
    toss(RAGDOLL.buckLift + falling, UP, middle);
    say('buck', { left: doll.bucks });
  }

  // The kicker tows a horse up it on its back as it does one on its board.
  function tow(dt) {
    if (doll.height > 2 || !onKicker(doll.centre.x, doll.centre.z)) return;
    const climb = Math.max(0, kickerHeight(COURSE.lip) - doll.centre.y);
    const short = Math.sqrt(RAGDOLL.slowestLip ** 2 + 2 * GRAVITY * climb) - doll.speed;
    if (short <= 0) return;
    along.copy(FRONT).projectOnPlane(doll.normal).normalize();
    for (const { moving } of horse) moving.addScaledVector(along, short * Math.min(1, 9 * dt));
  }

  // ---------------------------------------------------------------- every step

  function step(stick, dt) {
    time += dt;
    doll.flying += dt;
    shove(stick, dt);
    tow(dt);
    panic(dt);
    if (knock && time > skips) skip();
    clutter.near(doll.centre);
    for (let i = 0; i < SUBSTEPS; i++) substep(dt / SUBSTEPS);
    measure();
    const fidgeting = horse.some(({ moving }) => moving.lengthSq() > 4);
    doll.still = doll.speed < 0.7 && !fidgeting && doll.flying < 0.2 ? doll.still + dt : 0;
  }

  function substep(dt) {
    const slowed = 1 - RAGDOLL.drag * doll.speed * dt;
    for (const { at, was, moving } of weights) {
      moving.multiplyScalar(slowed).y -= GRAVITY * dt;
      was.copy(at);
      at.addScaledVector(moving, dt);
    }
    for (let i = 0; i < PASSES; i++) {
      bones.forEach(hold);
      straps.forEach(strapIn);
      limits.forEach(limit);
    }
    for (const side of SIDES) {
      hinge(body[`${side}Hip`], body[`${side}Knee`], body[`${side}Hock`], doll.hips, 1);
      hinge(body[`${side}Knee`], body[`${side}Hock`], body[`${side}Ankle`], doll.hips, -1);
      hinge(body[`${side}Shoulder`], body[`${side}Elbow`], body[`${side}Wrist`], doll.chest, -1);
    }
    const kept = Math.exp(-RAGDOLL.stiff * dt);
    for (const weight of weights) {
      const { at, was, moving, part } = weight;
      moving.subVectors(at, was).divideScalar(dt);
      // Limbs lose their own thrashing, never the fall of the whole horse.
      if (part !== 'Board') moving.sub(doll.velocity).multiplyScalar(kept).clampLength(0, RAGDOLL.whips).add(doll.velocity);
      meetFences(weight);
      meetSnow(weight);
      meetClutter(weight);
    }
  }

  return doll;
}

// Turns the head as its three weights lie into the head as it stands.
const HEAD_AT_EASE = new Quaternion();
{
  const at = (name) => new Vector3(...WEIGHTS.find(([weight]) => weight === name)[1]);
  const up = at('crown').sub(at('poll'));
  frameOf(new Vector3().crossVectors(up, at('muzzle').sub(at('poll'))), up, HEAD_AT_EASE).invert();
}

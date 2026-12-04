// The horse on its board, as it is seen: built from its look, and posed every frame from what ride.js says it is doing.
// The boots are fixed to the board, the hips move over it, and the legs and arms are solved between them, so a knee
// takes up every bump and a hoof that grabs the board really has hold of it. Once it has gone limp it is hung on the
// weights of ragdoll.js instead.

import { Group, MathUtils, Matrix4, Mesh, Quaternion, Skeleton, SkinnedMesh, Vector3 } from 'three';
import { keys } from '../../scene/gestures/curves.js';
import { AIR, GRAVITY } from '../tuning.js';
import { ANKLE, STANCE, createBoard, gripAt } from './board.js';
import { forelegsGeometry, trunkGeometry } from './body.js';
import { pantsGeometry } from './clothes.js';
import { createEyes } from './eyes.js';
import { bootGeometry, frameGeometry, helmetGeometry, lensGeometry, paintStrap, strapGeometry } from './gear.js';
import { featherGeometry, headHairGeometry, maneGeometry, tailGeometry } from './hair.js';
import { EAR, JAW, earGeometry, jawGeometry, skullGeometry, tongueGeometry } from './head.js';
import { createLoose } from './loose.js';
import { createHairMaterial, createMaterials } from './materials.js';
import { GRABS, POSES, blank, mix, packed, unpacked } from './poses.js';
import { ARM, CHEST, CREST, HEAD_SIZE, LEG, NECK, PELVIS, POLL, SPINE, TAIL, TAIL_SEGMENT, TAIL_SEGMENTS, createSkeleton } from './skeleton.js';
import { createStash } from './stash.js';

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const BOARD_LIFT = 0.018;
const FACE_DROP = 0.5;       // a horse looks out over a nose held this far down
const NECK_REACH = 1.75;     // and turns its head this far from its chest
const HANGS = 0.5;           // a head let go of hangs this far over from the chest
const POSE_ROWS = Object.fromEntries(Object.entries(POSES).map(([name, pose]) => [name, packed(pose)]));
const GRAB_ROWS = Object.fromEntries(Object.entries(GRABS).map(([name, { pose }]) => [name, packed({ ...POSES.air, ...pose })]));

const gap = (from, to) => new Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
const TO_SPINE = gap(PELVIS, SPINE);
const TO_CHEST = gap(SPINE, CHEST);
const TO_NECK = gap(CHEST, NECK);
const TO_CREST = gap(NECK, CREST);
const TO_HEAD = gap(CREST, POLL);
const TO_TAIL = gap(PELVIS, TAIL);
const TO_HIP = gap(PELVIS, LEG.hip);
const TO_SHOULDER = gap(CHEST, ARM.shoulder);
const SIDES = [['left', 1], ['right', -1]];
const DOWN = new Vector3(0, -1, 0);
// The pole its hooves twist about, from the hips: which way it points, and what is square to that on top of it. The
// forelegs stick out of it `raised` from level and `turn` either way of that.
const POLE = new Vector3(0, Math.sin(0.5), Math.cos(0.5));
const POLE_UP = new Vector3(0, Math.cos(0.5), -Math.sin(0.5));
const TWIST = { from: new Vector3(0, -0.02, 0.5), stack: 0.175, thick: 0.026, raised: 0.3, turn: 0.6 };
const UP_NECK = TO_CREST.clone().normalize();
const UP_CREST = TO_HEAD.clone().normalize();
// An arm is turned from where it would be held out to the side, as from straight down it could not be raised overhead.
const OUTWARD = 1.1;
const HELD_OUT = { left: new Quaternion().setFromAxisAngle(Z, OUTWARD), right: new Quaternion().setFromAxisAngle(Z, -OUTWARD) };
// The bones whose own places are those of a ragdoll's weights.
const JOINTS = Object.fromEntries([
  ['crest', 'crest'], ['poll', 'head'],
  ...SIDES.flatMap(([name]) => [['Hip', 'Thigh'], ['Knee', 'Shin'], ['Hock', 'Cannon'], ['Ankle', 'Foot'], ['Shoulder', 'Arm'], ['Elbow', 'Forearm'], ['Wrist', 'Hoof']]
    .map(([weight, bone]) => [name + weight, name + bone])),
]);

// `scene` lights it, and is where the parts it loses end up.
export function createRider(look, scene) {
  const root = new Group();       // the board's own space: its nose at +Z
  const body = new Group();       // the horse's: the nose at +X, its toes toward +Z
  root.add(body);
  const materials = createMaterials(look, scene.environment);
  const hair = createHairMaterial(scene.environment);
  const forelock = createHairMaterial(scene.environment);
  materials.strap.map = paintStrap(look);
  const { bones, skeleton } = createSkeleton(body);

  const skinned = (geometry, material) => {
    const mesh = new SkinnedMesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    body.add(mesh);
    mesh.bind(skeleton);
    return mesh;
  };
  const hang = (parent, geometry, material, at = [0, 0, 0]) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...at);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  skinned(trunkGeometry(look), materials.fur);
  skinned(forelegsGeometry(look), materials.fur);
  skinned(pantsGeometry(look), materials.nylon);
  for (const geometry of [maneGeometry(look), tailGeometry(look), featherGeometry(look)]) skinned(geometry, hair.material);
  const face = new Group();
  face.scale.setScalar(HEAD_SIZE);
  bones.head.add(face);
  hang(face, headHairGeometry(look), forelock.material);
  const eyes = createEyes(face, look, { fur: materials.fur, strands: forelock.material, sky: scene.environment });
  const helmet = hang(face, helmetGeometry(look), materials.gloss);
  const goggles = hang(face, frameGeometry(look), materials.rubber);
  hang(goggles, lensGeometry(look), materials.lens);
  hang(goggles, strapGeometry(), materials.strap);
  const jaw = hang(face, jawGeometry(look), materials.fur, JAW);
  const skull = new SkinnedMesh(skullGeometry(look), materials.fur);
  skull.frustumCulled = false;
  skull.castShadow = skull.receiveShadow = true;
  face.add(skull);
  skull.bind(new Skeleton([face, jaw], [new Matrix4(), new Matrix4().makeTranslation(-JAW[0], -JAW[1], -JAW[2])]), new Matrix4());
  const tongue = hang(jaw, tongueGeometry(), materials.gloss, [0, 0.022, 0.2]);
  const ears = SIDES.map(([, side]) => hang(face, earGeometry(look, side), materials.fur, [EAR[0] * side, EAR[1], EAR[2]]));
  for (const [name] of SIDES) hang(bones[`${name}Foot`], bootGeometry(look), materials.gloss);
  const board = createBoard(look, materials);
  body.add(board);
  const loose = createLoose(scene);
  const stash = createStash({ body, bones, loose, scene });

  // ---------------------------------------------------------------- what it is trying to look like

  const now = POSE_ROWS.wait.slice();
  const wanted = blank();
  const pose = structuredClone(POSES.wait);
  let way = 1;        // 1 nose first, -1 tail first, and between the two while it switches
  let grabbing = 0;
  let grab = GRABS.Indy;
  let lean = 0;
  let sideslip = 0;
  let give = 0;       // how far the knees have been pushed down by the snow, and how fast
  let giving = 0;
  let stoked = false;
  let folded = 0;     // how far it is folded right now, what with nodding off and catching itself
  let mellow = 0;
  let wearing = [goggles, helmet]; // in the order they come off
  const dangling = { left: { bent: 0.6, bending: 0 }, right: { bent: 0.6, bending: 0 } };

  function choose(ride) {
    const { air } = ride;
    wanted.set(POSE_ROWS.ride);
    if (ride.mode === 'gate') {
      wanted.set(POSE_ROWS.wait);
    } else if (ride.mode === 'snow') {
      mix(wanted, POSE_ROWS.tuck, ride.tuck);
      mix(wanted, POSE_ROWS.brake, ride.braking);
      mix(wanted, POSE_ROWS.load, MathUtils.smootherstep(ride.load, 0, 0.8));
      mix(wanted, POSE_ROWS.stomp, ride.impact / 22);
      if (stoked) mix(wanted, POSE_ROWS.stoked, 1 - ride.impact / 10);
    } else {
      wanted.set(POSE_ROWS.air);
      mix(wanted, POSE_ROWS.spin, Math.abs(air.rate.spin) / AIR.spin);
      mix(wanted, POSE_ROWS.roll, Math.abs(air.rate.roll) / AIR.roll);
      mix(wanted, POSE_ROWS.flip, Math.abs(air.rate.flip) / AIR.flip);
      if (air.time < 0.35) mix(wanted, POSE_ROWS.brace, 1 - air.time / 0.35);
      if (!air.grab) mix(wanted, POSE_ROWS.brace, 1.2 - air.landsIn * 1.6);
    }
    if (air?.grab && ride.mode === 'air') {
      grab = GRABS[air.grab.name];
      wanted.set(GRAB_ROWS[air.grab.name]);
    }
    const slack = air?.grab && ride.mode === 'air' ? 0.35 : 0.92;
    mix(wanted, POSE_ROWS.mellow, mellow * slack);
    mix(wanted, POSE_ROWS.folded, folded * slack);
    mix(wanted, POSE_ROWS.twist, stash.twist * slack);
  }

  // It sinks lower and lower, and comes up with a jerk just before it would go over.
  function nodding(time) {
    return keys((time * 0.19) % 1, [0, 0.2], [0.75, 0], [0.93, 0], [1, 0.2]);
  }

  function carry(ride, habits, time) {
    stash.update(habits, ride.velocity);
    folded = habits.fold * (1 - 0.7 * stash.steady) * (1 - nodding(time));
    mellow = habits.mellow;
  }

  // ---------------------------------------------------------------- the solving

  const hips = new Vector3();
  const spineAt = new Vector3();
  const chestAt = new Vector3();
  const spot = new Vector3();
  const start = new Vector3();
  const end = new Vector3();
  const middle = new Vector3();
  const along = new Vector3();
  const pole = new Vector3();
  const bent = new Vector3();
  const axisX = new Vector3();
  const axisY = new Vector3();
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const hipsTurn = new Quaternion();
  const spineTurn = new Quaternion();
  const chestTurn = new Quaternion();
  const gazeTurn = new Quaternion();
  const headTurn = new Quaternion();
  const tweak = new Quaternion();
  const untweak = new Quaternion();
  const toBody = new Quaternion();
  const grip = new Vector3();

  const about = (axis, angle) => turn.setFromAxisAngle(axis, angle);

  // Points a bone modelled hanging down along `direction`, its front toward `front`.
  function point(bone, at, direction, front) {
    axisY.copy(direction).negate().normalize();
    axisX.crossVectors(axisY, front).normalize();
    matrix.makeBasis(axisX, axisY, bent.crossVectors(axisX, axisY));
    bone.position.copy(at);
    bone.quaternion.setFromRotationMatrix(matrix);
  }

  // Bends the two bones from `start` to `end` toward `pole`, and leaves where they meet in `middle`.
  function bend(upper, lower, upperLength, lowerLength, front) {
    along.subVectors(end, start);
    const reach = MathUtils.clamp(along.length(), Math.abs(upperLength - lowerLength) + 0.02, upperLength + lowerLength - 0.003);
    along.normalize();
    pole.addScaledVector(along, -pole.dot(along)).normalize();
    const cos = (upperLength ** 2 + reach ** 2 - lowerLength ** 2) / (2 * upperLength * reach);
    const sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    middle.copy(start).addScaledVector(along, upperLength * cos).addScaledVector(pole, upperLength * sin);
    spot.copy(start).addScaledVector(along, reach);
    axisFront.copy(pole).multiplyScalar(front);
    point(upper, start, limb.subVectors(middle, start), axisFront);
    point(lower, middle, limb.subVectors(spot, middle), axisFront);
    end.copy(spot);
  }
  const axisFront = new Vector3();
  const limb = new Vector3();

  function solveTrunk() {
    const [roll, yaw, pitch] = pose.tweak;
    tweak.setFromAxisAngle(X, roll).multiply(about(Y, yaw * way)).multiply(about(Z, pitch * way));
    untweak.copy(tweak).invert();

    hips.set(pose.hip[0] * way, pose.hip[1] + give, pose.hip[2]).applyQuaternion(untweak);
    hipsTurn.copy(untweak).multiply(about(Y, pose.turn * way)).multiply(about(X, pose.bend));
    const half = () => spineTurn.multiply(about(Y, pose.twist * 0.5 * way)).multiply(about(X, pose.curl * 0.5)).multiply(about(Z, -pose.lean * 0.5 * way));
    spineTurn.copy(hipsTurn);
    half();
    set(bones.pelvis, hips, hipsTurn);
    spineAt.copy(TO_SPINE).applyQuaternion(hipsTurn).add(hips);
    set(bones.spine, spineAt, spineTurn);
    chestAt.copy(TO_CHEST).applyQuaternion(spineTurn).add(spineAt);
    half();
    chestTurn.copy(spineTurn);
    set(bones.chest, chestAt, chestTurn);
  }

  function set(bone, at, turned) {
    bone.position.copy(at);
    bone.quaternion.copy(turned);
  }

  // The head finds what the horse is looking at, and the neck curves to follow.
  function solveHead(gaze, time, dt) {
    start.copy(Y).applyQuaternion(chestTurn).lerp(Y, 0.4);
    axisX.crossVectors(start, gaze).normalize();
    axisY.crossVectors(gaze, axisX);
    gazeTurn.setFromRotationMatrix(matrix.makeBasis(axisX, axisY, gaze)).multiply(about(X, FACE_DROP));
    const off = chestTurn.angleTo(gazeTurn);
    if (off > NECK_REACH) gazeTurn.copy(turn.copy(chestTurn).slerp(gazeTurn, NECK_REACH / off));
    const loll = mellow * Math.sin(time * 0.8);
    gazeTurn.slerp(hung.copy(chestTurn).multiply(about(X, HANGS)), Math.max(folded, 0.55 * mellow * (1 - stash.steady)));
    gazeTurn.multiply(about(Z, 0.3 * loll)).multiply(about(X, stash.nod + 0.12 * mellow * Math.cos(time * 0.8)));
    headTurn.slerp(gazeTurn, 1 - Math.exp(-9 * dt));

    spot.copy(TO_NECK).applyQuaternion(chestTurn).add(chestAt);
    bones.neck.position.copy(spot);
    bones.neck.quaternion.copy(chestTurn).slerp(headTurn, 0.34);
    spot.add(end.copy(TO_CREST).applyQuaternion(bones.neck.quaternion));
    bones.crest.position.copy(spot);
    bones.crest.quaternion.copy(chestTurn).slerp(headTurn, 0.68);
    spot.add(end.copy(TO_HEAD).applyQuaternion(bones.crest.quaternion));
    set(bones.head, spot, headTurn);
    bones.head.quaternion.multiply(about(Z, 0.35 * stash.shudder * Math.sin(time * 38)));
  }
  const hung = new Quaternion();

  function solveLegs() {
    for (const [name, side] of SIDES) {
      const { x, turn: toes } = STANCE[name];
      start.set(TO_HIP.x * side, TO_HIP.y, TO_HIP.z).applyQuaternion(hipsTurn).add(hips);
      end.set(x, ANKLE, 0);
      pole.set(Math.sin(toes) + side * 0.22, 0.35, 1);
      // A horse's stifle and hock are tied together, and bend as one: its thigh and its cannon stay in line.
      bend(bones[`${name}Thigh`], bones[`${name}Shin`], LEG.thigh + LEG.cannon, LEG.shin, 1);
      const thigh = bones[`${name}Thigh`].quaternion;
      const shin = bones[`${name}Shin`];
      shin.position.copy(start).add(limb.set(0, -LEG.thigh, 0).applyQuaternion(thigh));
      set(bones[`${name}Cannon`], spot.set(0, -LEG.shin, 0).applyQuaternion(shin.quaternion).add(shin.position), thigh);
      bones[`${name}Foot`].position.set(x, ANKLE, 0);
      bones[`${name}Foot`].quaternion.setFromAxisAngle(Y, toes);
    }
  }

  // Each hoof goes where the pose holds it, or to the edge of the board if it is the one grabbing.
  function solveArms(dt) {
    const leftLeads = (way + 1) / 2;
    for (const [name, side] of SIDES) {
      const leads = side > 0 ? leftLeads : 1 - leftLeads;
      const { front, back } = pose;
      start.set(TO_SHOULDER.x * side, TO_SHOULDER.y, TO_SHOULDER.z).applyQuaternion(chestTurn).add(chestAt);
      end.set(
        side * MathUtils.lerp(-back[0], front[0], leads),
        MathUtils.lerp(back[1], front[1], leads),
        MathUtils.lerp(back[2], front[2], leads),
      ).applyQuaternion(untweak).add(chestAt);
      const holds = grabbing * ((grab.hoof === 'front') === leads > 0.5 ? 1 : 0);
      if (holds > 0) {
        gripAt(grab.at[0] * way, grab.at[1], grip);
        end.lerp(foldTo(grip, side), MathUtils.smootherstep(holds, 0, 1));
      }
      const twists = stash.twist * (1 - holds);
      const works = twists || (name === 'right' ? stash.reach : 0);
      if (twists > 0) end.lerp(twistAt(grip, side), works);
      else if (works > 0) end.lerp(foldTo(stash.grip(grip), side), works);
      pole.set(side * 0.42, -0.62, -0.6).applyQuaternion(chestTurn);
      bend(bones[`${name}Arm`], bones[`${name}Forearm`], ARM.upper, ARM.fore, -1);
      bones[`${name}Hoof`].position.copy(end);
      shrug(name, side, chestTurn);
      dangleHoof(name, holds, dt);
      const sure = Math.max(works, holds);
      if (sure > 0) {
        const hoof = bones[`${name}Hoof`];
        halfway.copy(hoof.quaternion);
        point(hoof, end, limb.subVectors(grip, end), axisFront.copy(Z).applyQuaternion(bones[`${name}Forearm`].quaternion));
        hoof.quaternion.slerp(halfway, 1 - sure);
      }
    }
  }

  // Both hooves on a pole that is not there, sticking up and out from between its legs: one right above the other, and
  // turning round it together. `to` is where this one has hold of it, and the knee of its foreleg goes where it returns.
  function twistAt(to, side) {
    const angle = TWIST.raised + side * TWIST.turn * stash.turned;
    along.copy(POLE_UP).multiplyScalar(Math.sin(angle)).setX(side * Math.cos(angle)).applyQuaternion(hipsTurn);
    to.copy(TWIST.from).addScaledVector(POLE, TWIST.stack * (side > 0 ? 1 : 0)).applyQuaternion(hipsTurn).add(hips).addScaledVector(along, TWIST.thick);
    return middle.copy(to).addScaledVector(along, ARM.hoof);
  }

  // Where the knee of a foreleg has to be held for the hoof to come back to `to`.
  function foldTo(to, side) {
    along.subVectors(to, start);
    const far = along.length();
    const reach = MathUtils.clamp(far * 0.65, 0.5, ARM.upper + ARM.fore - 0.01);
    along.normalize();
    pole.set(side * 0.7, -0.45, 0.35).applyQuaternion(chestTurn);
    pole.addScaledVector(along, -pole.dot(along)).normalize();
    const cos = MathUtils.clamp((reach ** 2 + far ** 2 - ARM.hoof ** 2) / (2 * reach * far), -1, 1);
    return middle.copy(start).addScaledVector(along, reach * cos).addScaledVector(pole, reach * Math.sqrt(1 - cos * cos));
  }

  // The shoulder goes some of the way with the arm, so that the skin over it folds rather than tears.
  function shrug(name, side, chest) {
    const arm = bones[`${name}Arm`];
    const shoulder = bones[`${name}Shoulder`];
    shoulder.position.copy(arm.position);
    turn.copy(chest).invert().multiply(arm.quaternion).multiply(halfway.copy(HELD_OUT[name]).invert());
    halfway.identity().slerp(turn, 0.3);
    shoulder.quaternion.copy(chest).multiply(halfway).multiply(about(Z, OUTWARD * 0.5 * side));
  }
  const halfway = new Quaternion();

  // Below the knee a foreleg hangs, and swings, as it does on a horse that rears. Its knee only bends one way.
  function dangleHoof(name, holds, dt) {
    const { quaternion } = bones[`${name}Forearm`];
    const swung = dangling[name];
    flow.copy(wind).multiplyScalar(0.02).add(gravity).applyQuaternion(turn.copy(quaternion).invert());
    const pulled = Math.min(1, Math.hypot(flow.y, flow.z)); // weakly, if its knee is turned so that it would bend sideways
    const hangs = MathUtils.lerp(0.35, MathUtils.clamp(Math.atan2(-flow.z, -flow.y), 0.12, 1.9), pulled) * (1 - holds);
    swung.bending += ((hangs - swung.bent) * 120 - swung.bending * 9) * dt;
    swung.bent = MathUtils.clamp(swung.bent + swung.bending * dt, -0.1, 2.2);
    bones[`${name}Hoof`].quaternion.copy(quaternion).multiply(about(X, swung.bent));
  }

  // ---------------------------------------------------------------- what the wind does with it

  const tail = Array.from({ length: TAIL_SEGMENTS }, () => new Vector3(0, -1, 0));
  const wind = new Vector3();
  const flow = new Vector3();

  function solveTail(time, dt) {
    const strength = Math.min(1, wind.length() / 22);
    spot.copy(TO_TAIL).applyQuaternion(hipsTurn).add(hips);
    axisFront.copy(Z).applyQuaternion(hipsTurn);
    tail.forEach((direction, i) => {
      const loose = i / (TAIL_SEGMENTS - 1);
      flow.copy(wind).normalize().multiplyScalar(strength * (0.5 + loose)).addScaledVector(gravity, 0.7 - 0.45 * strength)
        .addScaledVector(axisFront, -0.75 * (1 - loose));
      flow.x += 0.3 * strength * Math.sin(time * 13 - i * 1.3) + 0.06 * Math.sin(time * 2.1 - i * 0.8);
      flow.y += 0.22 * strength * Math.sin(time * 17 - i * 1.6 + 1);
      direction.lerp(flow.normalize(), 1 - Math.exp(-(15 - 8 * loose) * dt)).normalize();
      point(bones[`tail${i}`], spot, direction, axisFront);
      spot.addScaledVector(direction, TAIL_SEGMENT);
    });
  }
  const gravity = new Vector3();

  function flutter(time) {
    const strength = Math.min(1, wind.length() / 40);
    hair.time.value = forelock.time.value = time;
    hair.wind.copy(wind).normalize().multiplyScalar(0.3 * strength).addScaledVector(gravity, 0.05);
    forelock.wind.copy(hair.wind).applyQuaternion(turn.copy(bones.head.quaternion).invert());
    jaw.rotation.x = 0.5 * pose.jaw + 0.05 * strength * pose.jaw * Math.sin(time * 31);
    tongue.visible = pose.jaw > 0.25;
    tongue.rotation.set(0.15 + 0.2 * Math.sin(time * 19) * strength, (0.35 + 0.25 * Math.sin(time * 23)) * pose.jaw, 0.3 * Math.sin(time * 15) * strength);
    tongue.scale.setScalar(0.6 + 0.5 * pose.jaw);
    const droop = Math.max(0.9 * mellow, folded);
    ears.forEach((ear, i) => {
      const side = i ? -1 : 1;
      ear.rotation.set(-0.25 - 0.75 * strength + 0.16 * strength * Math.sin(time * 27 + i * 2), 0.25 * side, -(0.2 + 0.2 * strength + 1.15 * droop) * side + 0.05 * Math.sin(time * 1.7 + i * 3));
    });
  }

  function stare(time, dt, scared, dazed) {
    const high = Math.max(mellow, folded);
    eyes.update(time, dt, { scared: scared * (1 - high), dazed: Math.max(dazed, 0.5 * high), droop: Math.max(0.55 * mellow, 0.85 * folded) });
  }

  // ---------------------------------------------------------------- every frame

  const gaze = new Vector3();
  const facing = new Quaternion().setFromAxisAngle(Y, -Math.PI / 2);

  function place(ride, dt) {
    const carving = ride.mode === 'snow' || ride.mode === 'gate';
    const banked = Math.atan2(ride.turning * ride.speed, GRAVITY) * 0.95;
    lean = MathUtils.damp(lean, carving ? MathUtils.clamp(banked, -0.95, 0.95) * (1 - ride.braking) : 0, 10, dt);
    sideslip = MathUtils.damp(sideslip, carving ? ride.braking * (ride.backwards ? -1 : 1) : 0, 9, dt);

    root.position.copy(ride.position);
    root.quaternion.copy(ride.turned);
    // Braking throws the board across the hill, heel edge down; a turn tips horse and board over onto one edge.
    root.quaternion.multiply(about(Y, sideslip * 1.3)).multiply(about(Z, lean - Math.abs(sideslip) * 0.34));
    const edge = 0.14 * Math.abs(Math.sin(lean)) + 0.13 * Math.abs(sideslip) * 0.33;
    root.position.addScaledVector(spot.copy(Y).applyQuaternion(root.quaternion), BOARD_LIFT + edge);
    body.quaternion.copy(facing).multiply(tweak);
    root.updateMatrixWorld(true);
    toBody.copy(root.quaternion).multiply(body.quaternion).invert();
  }

  function lookAhead(ride) {
    const { air } = ride;
    if (ride.mode === 'air' && air.big) gaze.copy(air.landsAt).sub(root.position);
    else if (ride.speed > 2) gaze.copy(ride.velocity);
    else gaze.set(0, -0.35, 1);
    gaze.normalize().applyQuaternion(toBody).normalize();
  }

  // ---------------------------------------------------------------- gone limp

  // Where one of the ragdoll's weights is as the horse lets go. The bones are as they were last drawn, so the horse is
  // first put where it has got to since.
  function joint({ position, turned }, { name, stands }, out) {
    root.position.copy(position);
    root.quaternion.copy(turned);
    root.updateMatrixWorld(true);
    if (JOINTS[name]) return bones[JOINTS[name]].getWorldPosition(out);
    if (name === 'waist') return bones.spine.localToWorld(out.copy(stands).sub(spot.set(...SPINE)));
    if (name === 'crown' || name === 'muzzle') return bones.head.localToWorld(out.copy(stands).sub(spot.set(...POLL)));
    if (name.endsWith('Hoof')) return bones[name].localToWorld(out.set(0, stands.y - ARM.wrist[1], 0));
    return body.localToWorld(out.copy(stands));
  }

  // A bone turned with its `parent`, then from the way it points at rest to the way from its weight to the next.
  function dangle(bone, at, to, parent, rest = DOWN, first = null) {
    limb.subVectors(to, at).normalize().applyQuaternion(turn.copy(parent).invert());
    along.copy(rest);
    if (first) along.applyQuaternion(first);
    bone.position.copy(at).sub(root.position);
    bone.quaternion.copy(parent).multiply(turn.setFromUnitVectors(along, limb));
    if (first) bone.quaternion.multiply(first);
  }

  // The bone of a stiff part that `point` on it hangs from, in the model as it stands.
  function fix(bone, stands, point, turned) {
    set(bone, spot.set(...stands).sub(point.stands).applyQuaternion(turned).add(point.at).sub(root.position), turned);
  }

  function flop({ doll, mode, velocity }, time, dt) {
    const { body: at, hips: pelvis, chest, head } = doll;
    root.position.copy(doll.centre);
    root.quaternion.identity();
    body.quaternion.identity();
    wind.copy(velocity).negate();
    gravity.copy(DOWN);

    middleOf(at.leftHip, at.rightHip);
    fix(bones.pelvis, PELVIS, between, pelvis);
    fix(bones.spine, SPINE, at.waist, spineTurn.copy(pelvis).slerp(chest, 0.5));
    middleOf(at.leftShoulder, at.rightShoulder);
    fix(bones.chest, CHEST, between, chest);
    fix(bones.neck, NECK, between, chest);
    dangle(bones.neck, start.addVectors(bones.neck.position, root.position), at.crest.at, chest, UP_NECK);
    dangle(bones.crest, at.crest.at, at.poll.at, bones.neck.quaternion, UP_CREST);
    set(bones.head, spot.subVectors(at.poll.at, root.position), head);
    for (const [name, side] of SIDES) {
      const part = (which) => at[name + which].at;
      dangle(bones[`${name}Thigh`], part('Hip'), part('Knee'), pelvis);
      dangle(bones[`${name}Shin`], part('Knee'), part('Hock'), bones[`${name}Thigh`].quaternion);
      dangle(bones[`${name}Cannon`], part('Hock'), part('Ankle'), bones[`${name}Shin`].quaternion);
      dangle(bones[`${name}Arm`], part('Shoulder'), part('Elbow'), chest, DOWN, HELD_OUT[name]);
      shrug(name, side, chest);
      dangle(bones[`${name}Forearm`], part('Elbow'), part('Wrist'), bones[`${name}Arm`].quaternion);
      dangle(bones[`${name}Hoof`], part('Wrist'), part('Hoof'), bones[`${name}Forearm`].quaternion);
      const foot = bones[`${name}Foot`];
      set(foot, spot.subVectors(part('Ankle'), root.position), bones[`${name}Cannon`].quaternion);
      if (doll.strapped[name]) foot.quaternion.copy(doll.board).multiply(about(Y, STANCE[name].turn));
    }
    board.position.addVectors(at.toeEdge.at, at.heelEdge.at).multiplyScalar(0.5).sub(root.position);
    board.quaternion.copy(doll.board);

    hips.copy(bones.pelvis.position);
    hipsTurn.copy(pelvis);
    solveTail(time, dt);
    pose.jaw = MathUtils.damp(pose.jaw, mode === 'rest' ? 0.55 : doll.flying > 0.15 ? 1 : 0.6, 10, dt);
    flutter(time);
    stare(time, dt, mode === 'rest' ? 0 : 1, mode === 'rest' ? 1 : 0);
    stash.draw(velocity, time, dt);
  }
  const between = { at: new Vector3(), stands: new Vector3() };
  function middleOf(left, right) {
    between.at.lerpVectors(left.at, right.at, 0.5);
    between.stands.lerpVectors(left.stands, right.stands, 0.5);
  }

  function update(ride, habits, time, dt) {
    loose.update(dt);
    carry(ride, habits, time);
    if (ride.mode === 'tumble' || ride.mode === 'rest') return flop(ride, time, dt);
    way = MathUtils.damp(way, ride.backwards ? -1 : 1, 9, dt);
    choose(ride);
    const quick = (ride.mode === 'air' ? 11 : 9) * (1 - 0.5 * mellow);
    for (let i = 0; i < now.length; i++) now[i] = MathUtils.damp(now[i], wanted[i], quick, dt);
    unpacked(now, pose);
    pose.jaw = Math.min(1, pose.jaw + stash.jaw);
    pose.twist += 0.16 * stash.shudder * Math.sin(time * 33);
    pose.lean += 0.09 * mellow * Math.sin(time * 0.7);
    grabbing = MathUtils.clamp(grabbing + (ride.mode === 'air' && ride.air.grab ? dt : -dt) / 0.16, 0, 1);

    // The legs are springs: the snow chatters through them, and a landing drives them down.
    const chatter = ride.mode === 'snow' ? Math.min(1, ride.speed / 45) * (Math.sin(time * 47) + Math.sin(time * 71 + 1)) * 0.9 : 0;
    giving += (-give * 190 - giving * 17 + chatter) * dt;
    give = MathUtils.clamp(give + giving * dt, -0.22, 0.08);

    place(ride, dt);
    wind.copy(ride.velocity).negate().applyQuaternion(toBody);
    gravity.set(0, -1, 0).applyQuaternion(toBody);
    lookAhead(ride);
    solveTrunk();
    solveHead(gaze, time, dt);
    solveLegs();
    solveArms(dt);
    stash.draw(ride.velocity, time, dt);
    solveTail(time, dt);
    flutter(time);
    stare(time, dt, ride.mode === 'air' && ride.air.big ? 0.7 : MathUtils.smoothstep(ride.speed, 25, 50) * 0.35, 0);
  }

  return {
    root, update, joint,
    // Knocks off the next thing it is wearing. True if there was one.
    lose(velocity) {
      const part = wearing.shift();
      if (part) loose.lose(part, velocity);
      return Boolean(part);
    },
    // A shove down through the legs, in metres a second.
    jolt(speed) {
      giving -= speed;
    },
    // Whether it throws its hooves up for the ride out.
    celebrate(on) {
      stoked = on;
    },
    settle() {
      now.set(POSE_ROWS.wait);
      stoked = false;
      way = 1;
      lean = sideslip = grabbing = give = giving = 0;
      board.position.set(0, 0, 0);
      board.quaternion.identity();
      loose.restore();
      stash.settle();
      wearing = [goggles, helmet];
    },
    dispose() {
      loose.restore();
      stash.dispose();
      root.traverse((part) => {
        part.geometry?.dispose();
        part.material?.map?.dispose();
        part.material?.dispose();
      });
      skeleton.dispose();
      skull.skeleton.dispose();
    },
  };
}

// The horse as a body in motion: carving down the run-in, popping off the snow, turning about any axis in the air,
// and landing or not. It knows nothing of how any of that looks. Drive it with `step(input, dt)`, never by more than
// STEP at once; `input` is { x, y, roll, button }: the stick (right and up are 1), the side roll, and the one button, which loads a
// pop on the snow and grabs the board in the air.
//
// A board's own space has its nose at +Z, its top at +Y, and the rider facing -X, left foot forward.

import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { COURSE, GATES, GATE_HALF_WIDTH, ease, halfWidth, onKicker, surface, surfaceNormal } from './course.js';
import { createRagdoll } from './ragdoll.js';
import { grabFor } from './tricks.js';
import { AIR, FASTEST_AWAY, GRAB, GRAVITY, LANDINGS, POP, RAGDOLL, RIDE, STEEPEST_LANDING } from './tuning.js';

const UP = new Vector3(0, 1, 0);
const NOSE = new Vector3(0, 0, 1);
const PREDICT_STEP = 0.06;

const ahead = new Vector3();
const across = new Vector3();
const up = new Vector3();
const nose = new Vector3();
const spot = new Vector3();
const spotNormal = new Vector3();
const spotVelocity = new Vector3();
const turn = new Quaternion();
const target = new Quaternion();

// How far off the middle of the course a board may get: the run-in narrows on to the kicker.
function room(z) {
  if (z > COURSE.lip) return halfWidth(z) + 2;
  return MathUtils.lerp(halfWidth(z) - 1, COURSE.kickerHalfWidth - 1.2, ease((z - 140) / (COURSE.transition - 145)));
}

// `say(name, detail)` hears what happens: gate, takeoff, grab, release, land, limp, rest, and what ragdoll.js says.
// `clutter` is what there is to run into, and `joint(weight, out)` where each weight of the ragdoll is as it lets go.
export function createRide(say, clutter, joint) {
  const doll = createRagdoll(say, clutter);
  const ride = {
    doll,
    mode: 'gate',             // gate, snow, air, tumble or rest
    position: new Vector3(),  // of the middle of the board, or of the horse once it has come off
    body: new Vector3(),      // of the middle of the horse
    velocity: new Vector3(),
    turned: new Quaternion(), // the board's own space to the world
    normal: new Vector3(0, 1, 0),
    heading: 0,               // off the fall line, right is positive
    turning: 0,
    speed: 0,
    slip: 0,                  // sideways, metres a second, right is positive
    load: 0,
    tuck: 0,
    braking: 0,
    backwards: false,         // riding tail first
    gatesHit: 0,
    boost: 0,
    air: null,                // what is going on in the jump now being made, or the last one made
    impact: 0,
  };
  let nextGate = 0;
  let held = false;  // the button, last step
  let fresh = true;  // whether it has been let go of since landing, so that holding on to a grab loads no pop
  const carried = { x: 0, y: 0 }; // a stick still held from steering over the lip turns nothing until it moves

  function reset() {
    ride.mode = 'gate';
    ride.position.set(0, surface(0, -6), -6);
    ride.velocity.set(0, 0, 0);
    ride.turned.identity();
    sitOn();
    surfaceNormal(0, -6, ride.normal);
    Object.assign(ride, { heading: 0, turning: 0, speed: 0, slip: 0, load: 0, tuck: 0, braking: 0, backwards: false, gatesHit: 0, boost: 0, air: null, impact: 0 });
    nextGate = 0;
    held = false;
    fresh = true;
  }

  function dropIn() {
    ride.mode = 'snow';
    ride.velocity.set(0, 0, RIDE.pushOff);
    fresh = false;
  }

  function sitOn() {
    ride.body.copy(UP).applyQuaternion(ride.turned).multiplyScalar(AIR.bodyCentre).add(ride.position);
  }

  // ---------------------------------------------------------------- on the snow

  function faceAlong() {
    ahead.set(-Math.sin(ride.heading), 0, Math.cos(ride.heading)).projectOnPlane(ride.normal).normalize();
    across.crossVectors(ahead, ride.normal); // to the rider's right
  }

  function steer(input, dt) {
    const winding = ride.load > 0 && onKicker(ride.position.x, ride.position.z);
    const quick = MathUtils.lerp(RIDE.turnSlow, RIDE.turnFast, Math.min(1, ride.speed / RIDE.turnFastAt));
    const wanted = input.x * quick * (winding ? 0.25 : 1);
    ride.turning = MathUtils.damp(ride.turning, wanted, RIDE.turnEase, dt);
    ride.heading += ride.turning * dt;
    if (input.x === 0 || winding) ride.heading = MathUtils.damp(ride.heading, 0, RIDE.recentre * (winding ? 3 : 1), dt);
    // The banks turn a horse back in, the harder the nearer it is to them.
    const outward = -Math.sign(ride.position.x) * ride.heading > 0;
    const edge = MathUtils.clamp(1 - (room(ride.position.z) - 2 - Math.abs(ride.position.x)) / 9, 0, 1);
    if (edge > 0 && outward) ride.heading = MathUtils.damp(ride.heading, 0, 7 * edge, dt);
    ride.heading = MathUtils.clamp(ride.heading, -RIDE.mostHeading, RIDE.mostHeading);
  }

  function slide(input, dt) {
    const finishing = ride.position.z > COURSE.finish;
    ride.tuck = MathUtils.damp(ride.tuck, Math.max(0, input.y) * (finishing ? 0 : 1), 5, dt);
    // Down is the wind-up for a backflip on the kicker, not the brake.
    const kicker = onKicker(ride.position.x, ride.position.z);
    ride.braking = MathUtils.damp(ride.braking, finishing ? 1 : kicker ? 0 : Math.max(0, -input.y), 6, dt);

    let forward = ride.velocity.dot(ahead);
    let sideways = ride.velocity.dot(across);
    const pull = -GRAVITY * ahead.y;
    const weight = GRAVITY * ride.normal.y;
    const drag = MathUtils.lerp(RIDE.dragUpright, RIDE.dragTucked, Math.max(ride.tuck, ride.load * 0.8));
    forward += (pull - RIDE.friction * weight - drag * forward * forward) * dt;
    sideways += -GRAVITY * across.y * dt;

    const caught = sideways * (1 - Math.exp(-RIDE.grip * dt));
    sideways -= caught;
    forward += Math.abs(caught) * RIDE.gripKept * Math.min(1, Math.abs(sideways) / Math.max(1, forward));

    if (finishing) forward = Math.max(0, forward - RIDE.finishBrake * dt);
    else if (forward > RIDE.brakeFloor) forward -= RIDE.brake * ride.braking * dt;
    if (kicker) {
      const climb = Math.max(0, surface(0, COURSE.lip) - ride.position.y);
      const needed = Math.sqrt(RIDE.slowestLip ** 2 + 2 * GRAVITY * climb);
      if (forward < needed) forward = MathUtils.damp(forward, needed, 2.5, dt);
    }
    if (ride.boost > 0) {
      forward += (RIDE.gateBoost / RIDE.gateBoostSeconds) * dt;
      ride.boost = Math.max(0, ride.boost - dt);
    }
    ride.slip = sideways;
    ride.velocity.copy(ahead).multiplyScalar(forward).addScaledVector(across, sideways);
  }

  function passGates(before) {
    const gate = GATES[nextGate];
    if (!gate || ride.position.z < gate.z) return;
    nextGate++;
    const k = (gate.z - before.z) / (ride.position.z - before.z);
    const x = MathUtils.lerp(before.x, ride.position.x, k);
    const through = Math.abs(x - gate.x) < GATE_HALF_WIDTH;
    if (through) {
      ride.gatesHit++;
      ride.boost = RIDE.gateBoostSeconds;
    }
    say('gate', { through, hit: ride.gatesHit, index: nextGate - 1 });
  }

  // The board lies flat on the snow, pointing where it is heading.
  function layOnSnow(dt) {
    const tail = ride.backwards ? -1 : 1;
    target.setFromRotationMatrix(facing(nose.copy(ahead).multiplyScalar(tail), ride.normal));
    ride.turned.slerp(target, 1 - Math.exp(-18 * dt));
  }

  const before = new Vector3();
  function onSnow(input, dt) {
    before.copy(ride.position);
    steer(input, dt);
    faceAlong();
    slide(input, dt);
    const speed = ride.velocity.length();
    const wasOnKicker = onKicker(before.x, before.z);

    ride.position.addScaledVector(ride.velocity, dt);
    const edge = room(ride.position.z);
    ride.position.x = MathUtils.clamp(ride.position.x, -edge, edge);
    passGates(before);

    if (wasOnKicker && ride.position.z > COURSE.lip) {
      const loaded = ride.load;
      return leaveSnow(input, loaded, loaded > 0.05 ? POP.heldPast : 0.45, true);
    }
    ride.position.y = surface(ride.position.x, ride.position.z);
    surfaceNormal(ride.position.x, ride.position.z, ride.normal);
    // Bending round a transition turns the velocity with the snow rather than losing the part that points into it.
    ride.velocity.projectOnPlane(ride.normal).setLength(speed);
    ride.speed = speed;
    faceAlong();
    layOnSnow(dt);
    sitOn();
    ride.impact = MathUtils.damp(ride.impact, 0, 3, dt);
    if (stopped()) return;

    fresh ||= !input.button;
    if (input.button && fresh) ride.load = Math.min(1, ride.load + dt / POP.loadSeconds);
    else if (held && ride.load > 0) leaveSnow(input, ride.load, snap(), false);
    else ride.load = 0;
  }

  // Goes through whatever is in the way, or comes off on it, which is the end of the ride.
  const bumper = { at: new Vector3(), radius: 0.5, moving: ride.velocity };
  function stopped() {
    clutter.near(ride.position);
    for (const height of [0.5, 1.4]) {
      bumper.at.copy(ride.position).addScaledVector(ride.normal, height);
      const { speed, solid } = clutter.knock(bumper, RIDE.mass);
      if (solid && speed > RAGDOLL.knockedOff) {
        goLimp();
        return true;
      }
    }
    ride.velocity.projectOnPlane(ride.normal);
    return false;
  }

  // How well timed a pop is, by how close to the lip it comes. Anywhere but the kicker it is just an ollie.
  function snap() {
    if (!onKicker(ride.position.x, ride.position.z)) return 0.6;
    const toLip = COURSE.lip - ride.position.z;
    return MathUtils.clamp(1 - (toLip - POP.sweetSpot) / (POP.early - POP.sweetSpot), 0.3, 1);
  }

  // ---------------------------------------------------------------- in the air

  function leaveSnow(input, load, quality, offLip) {
    const big = onKicker(before.x, before.z);
    ride.velocity.addScaledVector(ride.normal, load > 0 ? (POP.least + (POP.most - POP.least) * load) * quality : 0);
    const power = 1 + POP.spinPower * load * quality;
    ride.mode = 'air';
    ride.load = 0;
    ride.air = {
      big,
      pop: load > 0 ? quality : 0,
      held: offLip && load > 0.05,
      speed: ride.velocity.length(),
      switch: ride.backwards,
      power,
      from: ride.position.clone(),
      along: new Vector3(ride.velocity.x, 0, ride.velocity.z).normalize(),
      time: 0,
      height: 0,
      highest: 0,
      distance: 0,
      // Turned so far, and how fast: flip is forward, spin and roll are to the right.
      flip: 0, spin: 0, roll: 0,
      rate: { flip: input.y * AIR.flip * 0.6 * load, spin: input.x * AIR.spin * 0.7 * load, roll: input.roll * AIR.roll * 0.6 * load },
      grab: null,
      grabs: [],
      landsIn: Infinity,
      landsAt: new Vector3(),
      ifNow: null,          // the kind of landing it would be, the way the board lies now
      landing: null,
    };
    up.copy(UP).applyQuaternion(ride.turned);
    centre.copy(ride.position).addScaledVector(up, AIR.bodyCentre);
    ride.slip = 0;
    carried.x = load > 0 ? 0 : Math.sign(input.x);
    carried.y = load > 0 ? 0 : Math.sign(input.y);
    say('takeoff', ride.air);
  }

  function afresh(input) {
    const flown = { ...input };
    for (const axis of ['x', 'y']) {
      if (Math.sign(input[axis]) !== carried[axis]) carried[axis] = 0;
      if (carried[axis]) flown[axis] = 0;
    }
    return flown;
  }

  const centre = new Vector3(); // what the horse turns about, while it is off the snow
  const lateral = new Vector3();

  function rotate(input, dt) {
    const { air } = ride;
    const quick = air.power * (air.grab ? AIR.grabTuck : 1);
    const asked = { flip: input.y * AIR.flip * quick, spin: input.x * AIR.spin * quick, roll: input.roll * AIR.roll * quick };
    for (const axis of ['flip', 'spin', 'roll']) {
      const speedingUp = asked[axis] !== 0;
      air.rate[axis] = MathUtils.damp(air.rate[axis], asked[axis], speedingUp ? AIR.wind : AIR.open, dt);
      air[axis] += air.rate[axis] * dt;
    }
    // Flips and rolls go over about the line of flight, which the horse spins about its own length within: turned
    // together they make every cork there is.
    lateral.crossVectors(UP, air.along);
    ride.turned.premultiply(turn.setFromAxisAngle(lateral, air.rate.flip * dt));
    ride.turned.premultiply(turn.setFromAxisAngle(air.along, air.rate.roll * dt));
    ride.turned.multiply(turn.setFromAxisAngle(UP, -air.rate.spin * dt));
    ride.turned.normalize();
  }

  function idle(input) {
    return input.x === 0 && input.y === 0 && input.roll === 0;
  }

  // Left alone, a horse brings its legs back under it, and turns the board to meet the snow as it comes up.
  function rightItself(dt) {
    const { air } = ride;
    up.copy(UP).applyQuaternion(ride.turned);
    const spotting = MathUtils.clamp(1 - air.landsIn / AIR.spotSeconds, 0, 1);
    if (spotting > 0) {
      const tilt = up.angleTo(spotNormal);
      if (tilt > AIR.spotWithin) return;
      nose.copy(NOSE).applyQuaternion(ride.turned);
      spot.copy(spotVelocity).projectOnPlane(spotNormal).normalize();
      if (nose.dot(spot) < 0) spot.negate();
      target.setFromRotationMatrix(facing(spot, spotNormal));
      ride.turned.slerp(target, 1 - Math.exp(-AIR.spotPull * (0.25 + spotting) * dt));
    } else if (up.y > Math.cos(AIR.uprightWithin)) {
      turn.setFromUnitVectors(up, UP);
      target.copy(ride.turned).premultiply(turn);
      ride.turned.slerp(target, 1 - Math.exp(-AIR.upright * dt));
    }
  }

  // Flies the jump on to the snow, to know where and when it comes down.
  function predict() {
    const { air } = ride;
    spot.copy(centre);
    spotVelocity.copy(ride.velocity);
    let seconds = 0;
    while (seconds < 14) {
      seconds += PREDICT_STEP;
      spotVelocity.y -= GRAVITY * PREDICT_STEP;
      spot.addScaledVector(spotVelocity, PREDICT_STEP);
      const over = spot.y - AIR.bodyCentre - surface(spot.x, spot.z);
      if (over > 0) continue;
      const closing = Math.max(1, -(spotVelocity.y - slopeSpeed(spot, spotVelocity)));
      const back = Math.min(PREDICT_STEP, -over / closing);
      spot.addScaledVector(spotVelocity, -back);
      seconds -= back;
      break;
    }
    air.landsIn = seconds;
    air.landsAt.set(spot.x, surface(spot.x, spot.z), spot.z);
    surfaceNormal(spot.x, spot.z, spotNormal);
    up.copy(UP).applyQuaternion(ride.turned);
    air.ifNow = landingFor(up.angleTo(spotNormal), twistFrom(spotVelocity, spotNormal))?.name ?? null;
  }

  function landingFor(tilt, twist) {
    return LANDINGS.find((kind) => tilt <= kind.tilt && twist <= kind.twist);
  }

  // How far the board is turned off the way it is going, whichever end leads.
  function twistFrom(velocity, normal) {
    nose.copy(NOSE).applyQuaternion(ride.turned).projectOnPlane(normal).normalize();
    ahead.copy(velocity).projectOnPlane(normal).normalize();
    return Math.acos(Math.min(1, Math.abs(nose.dot(ahead))));
  }

  // How fast the snow below drops away from something moving over it at `velocity`.
  function slopeSpeed({ x, z }, velocity) {
    surfaceNormal(x, z, spotNormal);
    return -(spotNormal.x * velocity.x + spotNormal.z * velocity.z) / spotNormal.y;
  }

  function reachForBoard(input) {
    const { air } = ride;
    if (input.button && !air.grab && air.time > GRAB.soonest) {
      air.grab = { name: grabFor(input.x, input.y), seconds: 0 };
      say('grab', air.grab);
    } else if (!input.button && air.grab) {
      letGo();
    }
  }

  function letGo() {
    const { air } = ride;
    if (air.grab.seconds >= GRAB.counts) air.grabs.push(air.grab);
    say('release', air.grab);
    air.grab = null;
  }

  function inAir(given, dt) {
    const input = afresh(given);
    const { air } = ride;
    air.time += dt;
    reachForBoard(input);
    if (air.grab) air.grab.seconds += dt;

    ride.velocity.y -= GRAVITY * dt;
    const astray = Math.abs(centre.x) - AIR.driftFrom;
    if (astray > 0) ride.velocity.x -= Math.sign(centre.x) * Math.min(astray, 12) * AIR.drift * dt;
    centre.addScaledVector(ride.velocity, dt);
    ride.speed = ride.velocity.length();

    if (air.landsIn === Infinity || Math.floor(air.time * 30) !== Math.floor((air.time - dt) * 30)) predict();
    else air.landsIn -= dt;
    rotate(input, dt);
    if (idle(input)) rightItself(dt);

    up.copy(UP).applyQuaternion(ride.turned);
    ride.position.copy(centre).addScaledVector(up, -AIR.bodyCentre);
    ride.body.copy(centre);
    const below = surface(centre.x, centre.z);
    air.height = centre.y - AIR.bodyCentre - below;
    air.highest = Math.max(air.highest, air.height);
    if (centre.z > COURSE.lip) air.big = true;
    if (air.height <= 0) touchDown();
  }

  function touchDown() {
    const { air } = ride;
    const late = air.grab ? GRAB.lateTilt : 0;
    if (air.grab) letGo();
    surfaceNormal(centre.x, centre.z, ride.normal);
    air.distance = Math.hypot(centre.x - air.from.x, centre.z - air.from.z);

    const twist = twistFrom(ride.velocity, ride.normal);
    spot.copy(ride.velocity).projectOnPlane(ride.normal);
    const along = spot.length();
    spot.normalize();
    const facingDown = nose.dot(spot);
    const tilt = up.angleTo(ride.normal) + late;
    const into = -ride.velocity.dot(ride.normal);
    const steep = Math.atan2(into, along) > STEEPEST_LANDING;
    const landing = steep ? null : landingFor(tilt, twist);
    air.landing = { name: landing?.name ?? 'bailed', tilt, twist, into, short: steep };
    ride.impact = into;

    if (!landing) return goLimp();
    ride.mode = 'snow';
    ride.position.set(centre.x, surface(centre.x, centre.z), centre.z);
    ride.backwards = facingDown < 0;
    ride.heading = MathUtils.clamp(Math.atan2(-spot.x, spot.z), -RIDE.mostHeading, RIDE.mostHeading);
    ride.turning = 0;
    ride.speed = Math.min(along * landing.keeps, FASTEST_AWAY);
    ride.velocity.copy(spot).multiplyScalar(ride.speed);
    fresh = false;
    ride.load = 0;
    say('land', air);
  }

  // ---------------------------------------------------------------- coming off worst

  const whirl = new Vector3();
  let limpFor = 0;

  // Lets go of everything: the board, the plan, its legs. From here on it is ragdoll.js that moves it.
  function goLimp() {
    if (ride.mode === 'air') {
      const { rate, along } = ride.air;
      whirl.crossVectors(UP, along).multiplyScalar(rate.flip).addScaledVector(along, rate.roll)
        .addScaledVector(up.copy(UP).applyQuaternion(ride.turned), -rate.spin);
      if (ride.air.grab) letGo();
    } else {
      whirl.crossVectors(UP, ride.velocity).normalize().multiplyScalar(RAGDOLL.trips);
    }
    ride.mode = 'tumble';
    ride.load = 0;
    limpFor = 0;
    doll.start(joint ?? standing, ride.velocity, whirl);
    say('limp', ride.air);
  }

  // Where a weight is if nobody is there to pose the horse: stood up straight on its board.
  function standing({ stands }, out) {
    out.set(-stands.z, stands.y, stands.x).applyQuaternion(ride.turned).add(ride.position);
  }

  function tumbling(input, dt) {
    limpFor += dt;
    doll.step(input, dt);
    ride.position.copy(doll.centre);
    ride.body.copy(doll.centre);
    ride.velocity.copy(doll.velocity);
    ride.normal.copy(doll.normal);
    ride.speed = doll.speed;
    if (ride.mode === 'tumble' && (doll.still > RAGDOLL.restsAfter || limpFor > RAGDOLL.longest)) {
      ride.mode = 'rest';
      say('rest');
    }
  }

  function step(input, dt) {
    if (ride.mode === 'snow') onSnow(input, dt);
    else if (ride.mode === 'air') inAir(input, dt);
    else if (ride.mode === 'tumble' || ride.mode === 'rest') tumbling(input, dt);
    held = input.button;
  }

  reset();
  return Object.assign(ride, { reset, dropIn, step, goLimp });
}

// The rotation that points a board's nose along `forward` with its top along `normal`.
const basisX = new Vector3();
const basisZ = new Vector3();
const matrix = new Matrix4();
function facing(forward, normal) {
  basisX.crossVectors(normal, forward).normalize();
  basisZ.crossVectors(basisX, normal);
  return matrix.makeBasis(basisX, normal, basisZ);
}

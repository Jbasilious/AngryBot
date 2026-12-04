// Call Tel Aviv: a horse rings Big Yahu, who has a satellite see to the dealer from orbit. It is filmed there and back: the call,
// the office it is taken in, the satellite, and then the bar, where one beam leaves a red cloud and a hat.

import { Group, MathUtils, Vector3 } from 'three';
import { EXECUTION, GESTURE_SECONDS, TEL_AVIV } from '../tuning.js';
import { flinch } from './brawl.js';
import { cue } from './cues.js';
import { CALL } from './gestures.js';
import { createPrimeMinisterHorse } from './horse.js';
import { DEALER, ROOM, TRAPDOOR } from './layout.js';
import { ALARM_LIGHT, BEAM_LIGHT, createBeam, createFlare, createOffice, createOrbit, createPhone, createReceiver } from './orbit.js';
import { ease, tween, wait } from './tween.js';

const UP = new Vector3(0, 1, 0);
const SOUTH = new Vector3(0, 0, 1);
// Where the office and the satellite are: nowhere near the bar, or each other, and no further across than the camera sees.
const OFFICE = new Vector3(0, 60, 0);
const ORBIT = new Vector3(0, 140, 0);
const OFFICE_LIT = 1.5; // how bright the picture is there, and in orbit
const ORBIT_LIT = 1.6;
const STRUCK = DEALER.chair.clone().add(new Vector3(0, 1.5, 0.35)); // the middle of what the beam comes down on
const FOREHEAD = new Vector3(0, -0.04, 0.15); // in a horse's head's own space
const RECEIVER_TURN = 1.2; // in his hoof, to lie along his head
const AIMED = [0.36, 0, 0]; // how the satellite is turned to have the bar under its gun
const ADRIFT = [-0.5, 1.1, 0.35];
const between = MathUtils.randFloat;

// `room` is what an execution has to work with: see createExecution. Returns { kill, props, update }, `props` being what the GPU
// has to be ready for that is not in the room yet.
export function createTelAviv(scene, room) {
  const { stage, trapdoor, dealerSeat, seats, mess, gore, rubble, smoke, mist, lens, scorch, jump, shock, soak, speedUp, through, turnToward, frighten, dieOf, discard } = room;
  const phone = createPhone();
  const office = createOffice();
  const orbit = createOrbit();
  const yahu = createPrimeMinisterHorse();
  const beam = createBeam();
  const dot = createFlare();
  const flare = createFlare();
  let onTheLine = false;

  yahu.rig.held.add(createReceiver());
  yahu.rig.held.children[0].rotation.x = RECEIVER_TURN;
  office.add(yahu.root);
  office.position.copy(OFFICE);
  orbit.position.copy(ORBIT);
  office.visible = orbit.visible = false;
  scene.add(office, orbit);

  async function kill(horse, { ahead, side }, done) {
    const until = through('phoneCall');
    const onPhone = (x, y, z) => () => phone.localToWorld(new Vector3(x, y, z));
    const face = (forward) => ({ eye: ahead(forward, -0.4, 2.7), at: ahead(0.45, 0, 2.85), fov: 38 });
    horse.rig.held.add(phone);
    phone.visible = false;
    horse.act('phoneCall');
    turnToward(horse, DEALER.chair);

    await until(CALL.out);
    phone.visible = true;
    cue('phoneOut');
    await until(CALL.dialled[0] - 0.03);
    stage.film({ eye: onPhone(0.1, 0.62, -0.12), at: onPhone(0, 0, 0.08), fov: 34 }, { eye: onPhone(0.06, 0.44, -0.08), at: onPhone(0, 0, 0.08), fov: 34 }, 1);
    await until(CALL.dialled[0]);
    cue('phoneDial', ((CALL.dialled[1] - CALL.dialled[0]) / 3) * GESTURE_SECONDS.phoneCall);
    await until(CALL.rings);
    stage.film(face(1.9), face(1.6), 1);
    cue('phoneRing');
    onTheLine = true;
    yahu.act('giveOrder');

    await until(CALL.answered);
    takeCall(side);
    await until(CALL.ordered);
    giveOrder();
    await until(CALL.orbit);
    onTheLine = false;
    office.visible = false;
    office.userData.press(0);
    stage.glare(0);
    takeAim(side, (CALL.fired - CALL.orbit) * GESTURE_SECONDS.phoneCall);
    await until(CALL.fired);
    fire();

    await until(CALL.painted);
    orbit.visible = false;
    orbit.userData.fire(false);
    stage.brightness = EXECUTION.dim;
    const victim = pickOut(side);
    await until(CALL.struck);
    const hat = vaporise(victim, side);
    wait(TEL_AVIV.aftermath).then(() => done({ remains: [hat] })).then(() => discard(victim.root));

    await until(CALL.struck + (TEL_AVIV.beam + 0.15) / GESTURE_SECONDS.phoneCall);
    stage.film(face(1.5), face(1.3), 1);
    await until(CALL.shut);
    cue('phoneShut');
    await until(0.97);
    phone.removeFromParent();
    await until(1);
  }

  // The office, where he has already picked up.
  function takeCall(side) {
    const from = (x, y, z) => OFFICE.clone().add(new Vector3(-side * x, y, z));
    cue('phoneAnswered');
    office.visible = true;
    stage.brightness = OFFICE_LIT;
    stage.film(
      { eye: from(1.5, 2.15, 5.2), at: from(0, 1.85, 0.6), fov: 40 },
      { eye: from(0.9, 1.95, 4.3), at: from(0, 1.75, 0.7), fov: 36 },
      (CALL.orbit - CALL.answered) * GESTURE_SECONDS.phoneCall,
    );
  }

  // His hoof comes down on the button, and the office goes red.
  function giveOrder() {
    cue('orderGiven');
    stage.punch(0.3);
    tween({ seconds: 0.08, update: office.userData.press });
    tween({ seconds: (CALL.orbit - CALL.ordered) * GESTURE_SECONDS.phoneCall, easing: ease.linear, update: (k) => {
      stage.glare(0.5 + 0.5 * Math.abs(Math.cos(k * Math.PI * 3)), ALARM_LIGHT);
    } });
  }

  // The satellite comes round to have the bar under its gun, which lights up over `seconds`.
  function takeAim(side, seconds) {
    const { craft, charge } = orbit.userData;
    const from = (x, y, z) => ORBIT.clone().add(new Vector3(side * x, y, z));
    orbit.visible = true;
    charge(0);
    stage.brightness = ORBIT_LIT;
    cue('satelliteCharge', seconds);
    stage.film(
      { eye: from(3.6, 1.9, 4.8), at: from(0, -0.3, 0), fov: 44 },
      { eye: from(2.5, 1.2, 4.1), at: from(0, -0.6, 0), fov: 44 },
      (CALL.painted - CALL.orbit) * GESTURE_SECONDS.phoneCall,
    );
    tween({ seconds: 0.55 * seconds, easing: ease.inOut, update: (k) => {
      craft.rotation.set(...ADRIFT.map((turn, axis) => MathUtils.lerp(side * turn, AIMED[axis], k)));
    } });
    tween({ seconds: 0.5 * seconds, delay: 0.5 * seconds, easing: ease.linear, update: charge });
  }

  function fire() {
    const { charge, fire: beamOn } = orbit.userData;
    cue('laserFire');
    stage.punch(0.35);
    tween({ seconds: (CALL.painted - CALL.fired) * GESTURE_SECONDS.phoneCall, easing: ease.linear, update: (k) => {
      beamOn(k < 1);
      charge(1.6);
      stage.brightness = MathUtils.lerp(3, ORBIT_LIT, Math.min(1, k * 4));
    } });
  }

  // Back in the bar: a dot of light on the dealer's forehead, and the trapdoor over it beginning to rattle. Returns the dealer.
  function pickOut(side) {
    const victim = frighten();
    const forehead = () => victim.rig.head.localToWorld(FOREHEAD.clone());
    const seconds = (CALL.struck - CALL.painted) * GESTURE_SECONDS.phoneCall;
    const well = new Vector3(TRAPDOOR.x, ROOM.wallHeight - TRAPDOOR.drop - 0.05, TRAPDOOR.z);
    victim.act('doomed');
    flinch(seats, 'gasp', 0.7);
    stage.film(
      { eye: new Vector3(-side * 1, 2.8, 0.5), at: new Vector3(0, 2.3, -0.95), fov: 38 },
      { eye: new Vector3(-side * 0.8, 2.75, 0.3), at: new Vector3(0, 2.35, -0.95), fov: 38 },
      seconds,
    );
    scene.add(dot);
    trapdoor.creak();
    let shaken = 0;
    tween({ seconds, easing: ease.linear, update: (k) => {
      dot.position.copy(forehead());
      dot.scale.setScalar((0.1 + 0.12 * k) * between(0.8, 1.2));
      if (k * seconds < shaken) return;
      shaken = k * seconds + 0.13;
      stage.punch(0.07 * k);
      smoke.puff(well, new Vector3(0, -1.2 * k, 0), 0.16, 0.4 * k, 1.4);
    } }).then(() => dot.removeFromParent());
    return victim;
  }

  // The beam lands, through the trapdoor, which it leaves hanging open until it has gone. All that is left of the dealer is in
  // the air, and its hat, which is returned, on its way back down.
  function vaporise(victim, side) {
    const at = STRUCK;
    cue('laserStrike', TEL_AVIV.beam);
    stage.pace = 0.14;
    speedUp(0.12);
    stage.punch(TEL_AVIV.shake);
    stage.film(
      { eye: new Vector3(-side * 0.9, 1.5, 1.15), at: new Vector3(0, 2.3, -1.3), fov: 62 },
      { eye: new Vector3(-side * 1.15, 1.45, 1.6), at: new Vector3(0, 2.15, -1.3), fov: 62 },
      TEL_AVIV.beam + 0.3,
    );
    tween({ seconds: 0.5, update: (k) => { stage.brightness = MathUtils.lerp(3.2, EXECUTION.dim, k); } });
    trapdoor.open().then(trapdoor.close);
    shine(at);

    dieOf(victim, 0);
    const hat = victim.rig.hat.children[0];
    scene.attach(hat);
    mess.toss(hat, 'banana', new Vector3(side * 1.1, 4.4, 1.3), new Vector3(5, 9, 3));
    victim.root.visible = false;
    burst(at);

    shock(at);
    jump(1.7);
    soak(victim);
    flinch(seats, 'recoil');
    wait(0.08).then(lens.userData.splash);
    wait(EXECUTION.bodyStays).then(scorch.userData.burn(at.x, at.z));
    tween({ seconds: 1.1, easing: ease.linear, update: (k) => {
      dealerSeat.rotation.x = -0.26 * Math.abs(Math.sin(k * Math.PI * 3)) * (1 - k) ** 1.5;
    } });
    return hat;
  }

  // The beam itself, from the trapdoor to the floor, for as long as it stays on; what it boils off goes up it.
  function shine(at) {
    const well = new Vector3(TRAPDOOR.x, ROOM.wallHeight - TRAPDOOR.drop, TRAPDOOR.z);
    const floor = at.clone().setY(0.05);
    beam.position.copy(floor);
    flare.position.copy(at);
    scene.add(beam, flare);
    rubble.burst('plank', well, UP, { count: 26, speed: -5, spread: 1.1, across: 0.7 });
    tween({ seconds: TEL_AVIV.beam, easing: ease.linear, update: (k) => {
      const wide = TEL_AVIV.radius * Math.min(1, k * 14, (1 - k) * 7);
      beam.scale.set(wide, ROOM.wallHeight, wide);
      beam.userData.flicker();
      flare.scale.setScalar(6 * wide * between(0.85, 1.15));
      stage.glare(1.3 * Math.min(1, (1 - k) * 4), BEAM_LIGHT);
      for (let n = 0; n < 2; n++) mist.puff(floor, new Vector3(between(-0.4, 0.4), between(2, 7), between(-0.4, 0.4)), 0.22, 0.5, 1.6);
      rubble.burst('ember', floor, UP, { count: 3, speed: 6, spread: 0.7, across: TEL_AVIV.radius });
      smoke.puff(floor, new Vector3(between(-1, 1), 0.6, between(-1, 1)), 0.2, 0.3, 2);
    } }).then(() => {
      beam.removeFromParent();
      flare.removeFromParent();
      stage.glare(0);
      for (let n = 0; n < 40; n++) smoke.puff(floor, new Vector3(between(-0.5, 0.5), between(0.3, 2.2), between(-0.5, 0.5)), 0.2, 0.45, 2.6);
    });
  }

  // A horse, all at once, as a cloud: most of it hangs where it sat, and the rest is on its way to the walls.
  function burst(at) {
    const outward = new Vector3(0, 0.5, 0.4);
    for (let n = 0; n < TEL_AVIV.cloud; n++) {
      const slow = n % 3 > 0;
      const way = new Vector3().randomDirection().setY(Math.random()).multiplyScalar(slow ? between(0.3, 2.2) : between(2, 7.5));
      mist.puff(at, way, slow ? 0.34 : 0.2, 0.6, slow ? between(2.6, 4.2) : 1.9);
    }
    gore.spray(at, outward, { count: 0.55 * TEL_AVIV.drops, speed: 9, spread: 1.7, size: 0.014, marks: 0.25 });
    gore.spray(at, UP, { count: 0.3 * TEL_AVIV.drops, speed: 10, spread: 0.9, size: 0.024, marks: 0.6 });
    gore.spray(at, outward, { count: 0.15 * TEL_AVIV.drops, speed: 7, spread: 1.5, size: 0.046, marks: 1 });
    rubble.burst('meat', at, outward, { count: 110, speed: 8, spread: 1.5, across: 0.35 });
    rubble.burst('bone', at, outward, { count: 70, speed: 8, spread: 1.5, across: 0.35 });
    rubble.burst('ember', at, UP, { count: 150, speed: 9, spread: 1.6, across: 0.35 });
    for (let n = 0; n < 6; n++) {
      gore.stain(new Vector3(between(-1.9, 1.9), between(1.2, 3.3), ROOM.north + 0.02), SOUTH, between(0.4, 1.1), 0.4);
    }
    gore.flood(at.x, at.z);
  }

  return {
    kill,
    props: new Group().add(phone, beam, dot, flare),
    update(dt, time) {
      if (onTheLine) yahu.update(time, dt);
    },
  };
}

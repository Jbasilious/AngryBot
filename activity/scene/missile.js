// Jerry: called in by a whistle, down the mountain, in through the window at a speed nobody has ever skied at, and into the
// dealer, which is the end of both of them. It is filmed in one go, the camera coming round him on the way down and then
// following him in.

import { Box3, MathUtils, Quaternion, Vector3 } from 'three';
import { EXECUTION, MISSILE } from '../tuning.js';
import { flinch } from './brawl.js';
import { cue } from './cues.js';
import { carve, dismember, tornFrom } from './dismember.js';
import { WHISTLE } from './gestures.js';
import { ROOM } from './layout.js';
import { smooth } from './sculpt.js';
import { createSkier } from './skier.js';
import { createSlope, heightAt, pitchAt } from './slope.js';
import { createSmoke } from './smoke.js';
import { ease, tween, wait } from './tween.js';

const UP = new Vector3(0, 1, 0);
const ACROSS = new Vector3(1, 0, 0);
const NORTH = new Vector3(0, 0, -1);
const SOUTH = new Vector3(0, 0, 1);
const COMES_IN = -0.05; // how far along the window, clear of the coats beside it
const NOSE = 1.03; // how far ahead of his middle his skis get
const MEETS = new Vector3(0, MISSILE.height, 0.42); // where his middle is when his face is in the dealer's
const VICTIM = new Vector3(0, 2.15, -0.75);
const STICKS = { x: 0.95, y: 2.3, deep: 0.4 }; // where one of his skis goes into the wall behind it, and how far
const RIDE = (ROOM.south + MISSILE.from - MEETS.z) / MISSILE.speed; // seconds, all the way down
const between = MathUtils.randFloat;

// `room` is what an execution has to work with: see createExecution. Returns { kill, props, update }, `props` being what the GPU
// has to be ready for that is not in the room yet.
export function createMissile(scene, room) {
  const { stage, dealer, seats, mess, pane, gore, rubble, smoke, mist, lens, jump, shock, soak, through, turnToward, frighten, dieOf, discard } = room;
  const powder = createSmoke(scene, '#dfe8f4');
  const slope = createSlope();
  let smashes = 0;
  scene.add(slope.group);

  async function kill(horse, { side }, done) {
    const until = through('whistle');
    const skier = createSkier();
    horse.act('whistle');
    turnToward(horse, MEETS);
    await until(WHISTLE.blown[0]);
    cue('whistle');
    await until(WHISTLE.pointing + 0.06);

    const carved = carve(dealer.condemn().rig.torso); // on the cut, where nobody can see it take its time
    const victim = await comeDown(skier, side);
    const { landed, remains } = collide(skier, victim, carved, side);
    flinch(seats, 'recoil');
    await landed;
    cue('headDown', 1);
    await wait(MISSILE.aftermath);
    done({ remains }).then(() => discard(victim.root));
  }

  // Where his middle is `seconds` after he is first seen, and how far up the mountain from the window that is.
  function whereabouts(seconds, at) {
    const z = Math.max(MEETS.z, ROOM.south + MISSILE.from - MISSILE.speed * seconds);
    const away = z - ROOM.south;
    const carving = smooth((away - 14) / 30);
    const x = away > 0 ? COMES_IN : MathUtils.lerp(MEETS.x, COMES_IN, (z - MEETS.z) / (ROOM.south - MEETS.z));
    at.set(x + 0.8 * carving * Math.sin(away * 0.085), heightAt(away), z);
    return away;
  }

  // All the way from the top to the dealer, whom it returns. The camera is asked for at the start of a frame and he moves later
  // in it, so he is put where he was when it was asked for, or he would judder in the picture.
  async function comeDown(skier, side) {
    const { root, mullet } = skier;
    const at = new Vector3();
    const eye = new Vector3();
    const target = new Vector3();
    let now = 0;
    let after = 0;
    let victim = null;

    // From in front of him, round his side, to behind him; and once he has stopped, it has to as well.
    const follow = () => {
      const away = whereabouts(now, at);
      const round = smooth((now - MISSILE.admired) / (0.8 * RIDE - MISSILE.admired));
      const angle = MathUtils.lerp(0.3, Math.PI - 0.1, round);
      const far = MathUtils.lerp(1.8, 2.7, round);
      const z = at.z - far * Math.cos(angle);
      const high = MathUtils.lerp(0.55, 0.75, round) * MathUtils.lerp(0.5, 1, smooth(away / 18));
      eye.set(at.x + side * far * Math.sin(angle), heightAt(z - ROOM.south) + high, z);
      target.set(0, MathUtils.lerp(0.44, 0.1, round), -0.85).applyAxisAngle(ACROSS, -pitchAt(away)).add(at);
      target.lerp(VICTIM, smooth((24 - away) / 24));
      if (!after) return;
      const stopped = 1 - Math.exp(-after / 0.05);
      const closer = smooth((after - 0.3) / 1.5);
      eye.lerp(new Vector3(side * MathUtils.lerp(0.55, 0.3, closer), MathUtils.lerp(2.35, 1.8, closer), MathUtils.lerp(1.75, 1.6, closer)), stopped);
      target.lerp(new Vector3(-side * 0.2, 1.4, -0.3), closer);
    };
    const shot = (fov) => ({ eye: filmedFrom, at: filmedAt, fov });
    const filmedFrom = () => {
      follow();
      slope.skyAt(eye);
      return eye;
    };
    const filmedAt = () => target;

    const put = () => {
      const away = whereabouts(now, at);
      const onSnow = smooth((away - 8) / 6);
      root.position.copy(at);
      root.rotation.set(pitchAt(away), Math.PI - 0.07 * onSnow * Math.cos(away * 0.085), onSnow * (0.16 * Math.cos(away * 0.085) + 0.02 * Math.sin(now * 37)), 'YXZ');
      root.position.y += 0.025 * onSnow * Math.sin(now * 29);
      mullet.rotation.set(0.2 * Math.sin(now * 31), 0.15 * Math.sin(now * 23), 0);
      stage.brightness = MathUtils.lerp(EXECUTION.dim, MISSILE.moonlit, smooth(away / 14));
      if (away > 0 && Math.random() < 0.8) trail(at, away);
      if (!victim && away < 45) victim = frighten();
      if (away < NOSE && !smashed) {
        smashed = true;
        smash();
      }
      if (away < -3) slope.group.visible = false;
    };
    let smashed = false;

    scene.add(root);
    slope.group.visible = true;
    slope.mend();
    root.scale.setScalar(MISSILE.size);
    put();
    cue('jerryComing', RIDE);
    stage.film(shot(40), shot(64), RIDE);
    await tween({ seconds: RIDE, easing: ease.linear, update: (k) => {
      put();
      now = k * RIDE;
    } });
    put();
    slope.group.visible = false;
    tween({ seconds: 4, easing: ease.linear, update: (k) => { after = 4 * k; } });
    return victim;
  }

  function smash() {
    cue('windowSmash');
    pane.smash();
    slope.smash();
    stage.punch(MISSILE.smash);
    const hole = pane.middle.clone().setX(COMES_IN);
    rubble.burst('glass', hole, NORTH, { count: 250, speed: 17, spread: 0.55, across: 0.65 });
    rubble.burst('plank', hole, NORTH, { count: 16, speed: 12, spread: 0.6, across: 0.6, hot: 0 });
    rubble.burst('snow', hole, NORTH, { count: 200, speed: 22, spread: 0.6, across: 0.7 });
    for (let n = 0; n < 50; n++) {
      powder.puff(hole, new Vector3().randomDirection().multiplyScalar(2.5).addScaledVector(NORTH, between(1, 14)), 0.14, 0.35, 1.4);
    }
    letWeatherIn(hole);
  }

  // Until somebody has seen to the window.
  function letWeatherIn(hole) {
    const smashed = ++smashes;
    let since = 0;
    tween({ seconds: MISSILE.draught, easing: ease.linear, update: (k) => {
      if (k * MISSILE.draught < since || smashed !== smashes) return;
      since = k * MISSILE.draught + 0.1;
      rubble.burst('snow', hole, NORTH, { count: 4, speed: 3.5, spread: 0.6, across: 0.6 });
      powder.puff(hole, new Vector3(between(-0.5, 0.5), -0.5, -2), 0.2, 0.12, 2.5);
    } }).then(() => {
      if (smashed !== smashes) return;
      pane.mend();
      for (let n = 0; n < 40; n++) powder.puff(hole, new Vector3().randomDirection(), 0.25, 0.5, 1.6);
    });
  }

  // Thrown up by his skis.
  function trail(at, away) {
    const tails = at.clone().add(new Vector3(0, -0.6 + 0.35 * Math.sin(pitchAt(away)), 1.3));
    powder.puff(tails, new Vector3(between(-2.5, 2.5), between(0.6, 1.8), -0.3 * MISSILE.speed), 0.1, 0.3, 0.7);
  }

  // Returns what is left of both of them: `landed` resolves once his head has come down on the table, and `remains` is all of it.
  function collide(skier, victim, carved, side) {
    cue('jerryHit');
    stage.punch(MISSILE.shake);
    dieOf(victim, 0);
    const at = new Vector3(0, 2.15, -0.65);
    const parts = (name) => skier.parts.filter((part) => part.name === name);
    const { hat, head, pieces } = dismember(scene, victim.rig, carved);
    victim.root.visible = false;

    const [leg, otherLeg] = parts('shin').map((shin, n) => tornFrom(scene, [shin, parts('ski')[n]]));
    const face = tornFrom(scene, parts('head'), true);
    const [trunk, ...limbs] = ['trunk', 'arm', 'thigh', 'pole'].flatMap((name) => parts(name).map((part) => tornFrom(scene, [part])));
    skier.root.removeFromParent();

    for (const piece of [head, ...pieces]) throwOut(piece, at, 5.5, new Vector3(0, between(0.5, 4), between(-5, 1.5)));
    for (const limb of limbs) throwOut(limb, at, 4.5, new Vector3(0, between(0.5, 4), between(-9, 0)));
    mess.toss(otherLeg, 'limb', new Vector3(side * 4.5, 3.5, -4.5), new Vector3(3, 9, 2));
    mess.toss(trunk, 'limb', new Vector3(-side * 2.6, 4.2, -5), new Vector3(6, 4, 5));
    mess.toss(hat, 'banana', new Vector3(side * 0.6, 5, 0.4), new Vector3(4, 9, 2));
    stick(leg, side);
    gush(at);
    shock(at);
    jump(1.6);
    soak(victim);

    face.rotation.set(0, side * 0.35, 0);
    const landed = mess.toss(face, 'jerry', new Vector3(-side * 0.25, 3, 0.9), new Vector3(-7, 0, 0));
    return { landed, remains: [face, head, ...pieces, trunk, ...limbs, leg, otherLeg, hat] };
  }

  function throwOut(piece, from, speed, push) {
    const away = piece.position.clone().sub(from).normalize().multiplyScalar(speed * between(0.6, 1.2));
    mess.toss(piece, 'limb', away.add(push), new Vector3().randomDirection().multiplyScalar(between(4, 13)));
  }

  // On into the wall, boot and all, where it stays.
  function stick(leg, side) {
    const from = leg.position.clone();
    const tip = from.z - new Box3().setFromObject(leg).min.z;
    const to = new Vector3(side * STICKS.x, STICKS.y, ROOM.north + tip - STICKS.deep);
    const level = leg.quaternion.clone();
    const tilt = new Quaternion();
    tween({ seconds: from.distanceTo(to) / MISSILE.speed, easing: ease.linear, update: (k) => leg.position.lerpVectors(from, to, k) }).then(() => {
      cue('skiInWall');
      const hole = to.clone().setZ(ROOM.north + 0.02);
      gore.stain(hole, SOUTH, 0.4, 0.1);
      for (let n = 0; n < 25; n++) smoke.puff(hole, new Vector3().randomDirection().setZ(1).multiplyScalar(1.4), 0.12, 0.6, 2);
      tween({ seconds: 1.8, easing: ease.linear, update: (k) => {
        const bent = 0.16 * Math.sin(k * 95) * (1 - k) ** 2;
        leg.quaternion.copy(level).premultiply(tilt.setFromAxisAngle(ACROSS, bent));
        leg.position.y = to.y - (tip - STICKS.deep) * Math.sin(bent);
      } });
    });
  }

  function gush(at) {
    const onward = new Vector3(0, 0.25, -0.75);
    gore.spray(at, onward, { count: 0.6 * MISSILE.drops, speed: 10, spread: 1.5, size: 0.016, marks: 0.3 });
    gore.spray(at, UP, { count: 0.25 * MISSILE.drops, speed: 8, spread: 1.2, size: 0.026, marks: 0.6 });
    gore.spray(at, onward, { count: 0.15 * MISSILE.drops, speed: 9, spread: 1.3, size: 0.05, marks: 1 });
    for (let n = 0; n < 170; n++) mist.puff(at, new Vector3().randomDirection().addScaledVector(NORTH, 0.4).multiplyScalar(between(0.5, 8)), 0.2, 0.55, 1.9);
    rubble.burst('meat', at, onward, { count: 170, speed: 10, spread: 1.4, across: 0.4 });
    rubble.burst('bone', at, onward, { count: 70, speed: 9, spread: 1.4, across: 0.4 });
    for (let n = 0; n < 6; n++) {
      gore.stain(new Vector3(between(-1.9, 1.9), between(1.5, 3.3), ROOM.north + 0.02), SOUTH, between(0.4, 1.1), 0.4);
    }
    gore.flood(0, -1.2);
    wait(0.08).then(lens.userData.splash);
  }

  return { kill, props: createSkier().root, update: powder.update };
}

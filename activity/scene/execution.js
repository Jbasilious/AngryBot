// A player has lost too often in a row, and has their horse kill the dealer: with a revolver, a katana or a banana, by calling
// a meteor down on it, by handing it a microphone that is not one, by whistling for a skier, by having it made into a candle, or
// by ringing Tel Aviv. The room is filmed while it does, except for the meteor, which everyone watches from where they are. Then
// the trapdoor over the dealer's chair drops open, and the next dealer lands in it.

import { CatmullRomCurve3, CubicInterpolant, Group, MathUtils, Vector3, ZeroSlopeEnding } from 'three';
import { EXECUTION, GESTURE_SECONDS, METEOR, MICROPHONE } from '../tuning.js';
import { bearing, flinch, travel, turn } from './brawl.js';
import { createCandle } from './candle.js';
import { cue } from './cues.js';
import { GUN, IAI, LANDED, MIC, PITCH, SUMMON } from './gestures.js';
import { createGore } from './gore.js';
import { createDealerHorse } from './horse.js';
import { DEALER, REACH, ROOM, TABLE, seatAngle, seatPoint } from './layout.js';
import { createLens } from './lens.js';
import { overTable } from './mess.js';
import { createFireball, createGlow, createMeteor, createScorch } from './meteor.js';
import { createMissile } from './missile.js';
import { createRubble } from './rubble.js';
import { CHAIR_DEPTH, WALKWAY } from './seat.js';
import { createSmoke } from './smoke.js';
import { createTelAviv } from './telAviv.js';
import { ease, tween, wait } from './tween.js';
import {
  HOME, WORN, createBullet, createKatana, createKillerBanana, createMicrophone, createMuzzleFlash, createRevolver, createScabbard, createShockRing,
  createSlashLight, createStageHole,
} from './weapons.js';
import { behead, burstHead, holed, shot, woundSamples } from './wounds.js';

export const WAYS = ['gun', 'katana', 'banana', 'meteor', 'microphone', 'jerry', 'candle', 'telAviv'];

const UP = new Vector3(0, 1, 0);
const EYES = new Vector3(0, -0.14, 0.12); // in a horse's head's own space
const CHEST = new Vector3(0, 1.58, 0.5); // in a seated horse's
const STRAIGHTENED = new Vector3(0.4, 0.5, 1); // how a banana's way through the dealer is bent to come out of its back
const DEALER_HEAD = new Vector3(0, 2.3, -0.85);
const METEOR_HITS = new Vector3(0, 1.25, 0.15); // from the middle of the dealer's chair
const ARC_STEP = 0.35; // radians between points on the way round the table
const DRAWN_BY = 0.45; // metres of blade showing when it starts back into the scabbard

// `trapdoor` and `pane`, the window that breaks, are the room's, `dealerSeat` the dealer in its chair, and `dealer` who sits there: `condemn()` hands over
// the horse, which nothing else in the room moves from then on, and `succeed(horse)` puts the next one in its place.
// `jump(strength)` makes everything on the table hop.
export function createExecution(scene, { stage, trapdoor, pane, cutRug, dealerSeat, dealer, seats, mess, jump }) {
  const gore = createGore(scene);
  const smoke = createSmoke(scene);
  const mist = createSmoke(scene, '#8a1116');
  const bodies = new Set(); // dead dealers, out of the chair
  const gun = createRevolver();
  const flash = createMuzzleFlash();
  const bullet = createBullet();
  const katana = createKatana();
  const scabbard = createScabbard();
  const slash = createSlashLight();
  const banana = createKillerBanana();
  const rings = [0, 1, 2].map(createShockRing);
  const meteor = createMeteor();
  const glow = createGlow();
  const fireball = createFireball();
  const rubble = createRubble();
  const scorch = createScorch();
  const blast = new Group(); // what the meteor's shock spreads in
  const microphone = createMicrophone(MICROPHONE.muzzle);
  const blaster = createMuzzleFlash();
  const stageHole = createStageHole();
  const lens = createLens();
  const missile = createMissile(scene, {
    stage, dealer, seats, mess, pane, gore, rubble, smoke, mist, lens, jump, shock, soak, turnToward, through, frighten, dieOf, discard,
  });
  const candle = createCandle(scene, { stage, dealerSeat, seats, cutRug, smoke, jump, through, turnToward, frighten, dieOf, discard, sweep });
  const telAviv = createTelAviv(scene, {
    stage, trapdoor, dealerSeat, seats, mess, gore, rubble, smoke, mist, lens, scorch, jump, shock, soak, speedUp, through, turnToward, frighten, dieOf, discard,
  });
  let soakings = 0;
  let dealers = 1;
  let over = Promise.resolve();
  let underWay = false;

  gun.add(flash);
  flash.position.copy(gun.userData.muzzle);
  microphone.userData.gun.add(blaster);
  blaster.position.copy(microphone.userData.muzzle);
  blaster.scale.setScalar(2);
  scabbard.position.set(...WORN.at);
  scabbard.rotation.set(...WORN.turn);
  stage.warmUp(new Group().add(gun, bullet, katana, scabbard, slash, banana, ...rings, meteor, glow, fireball, ...rubble.meshes, scorch, microphone, stageHole, lens, missile.props, candle.props, telAviv.props, woundSamples()));
  scene.add(...rubble.meshes, scorch, lens);

  // `seat`'s horse kills the dealer, one of the WAYS.
  function start(seat, way) {
    underWay = true;
    over = new Promise((settled) => {
      const scenery = { seat, side: Math.sign(seatAngle(seat)), ...lineOfFire(seat) };
      const next = createDealerHorse(dealers++);
      const recover = (error) => {
        console.error(error);
        stage.pace = stage.brightness = 1;
        stage.firelight = 0;
        stage.endFilm(0);
        dealerSeat.position.y = 0;
        dealerSeat.visible = true;
        const left = dealer.condemn();
        if (left !== next) left.root.removeFromParent();
        seatDealer(next);
        settled();
      };
      const done = (killed) => dropIn(next, scenery, killed).then(settled, recover);
      const kill = (horse) => KILLS[way](horse, scenery, done).catch(recover);
      dim(1, EXECUTION.dim);
      if (way !== 'meteor' && way !== 'microphone') stage.film(...(way === 'banana' ? windUp(scenery) : opening(scenery)));
      if (way === 'katana') seats[seat].attack(kill);
      else seats[seat].standUp(kill);
    });
    over.then(() => { underWay = false; });
  }

  // ---------------------------------------------------------------- the gun

  async function gunDown(horse, scenery, done) {
    const { ahead, side } = scenery;
    const muzzle = () => gun.localToWorld(gun.userData.muzzle.clone());
    const until = through('gunDown');
    horse.rig.held.add(gun);
    gun.visible = false;
    gun.userData.hammer.rotation.x = gun.userData.drum.rotation.z = 0;
    horse.act('gunDown');
    turnToward(horse, DEALER_HEAD);

    await until(GUN.out);
    gun.visible = true;
    cue('gunOut');
    flinch(seats, 'gasp', 0.7);
    const victim = frighten();
    await until(0.35);
    stage.film(
      { eye: new Vector3(-side * 0.4, 1.85, 0.6), at: new Vector3(0, 2.2, -0.9), fov: 34 },
      { eye: new Vector3(-side * 0.25, 1.95, 0.25), at: new Vector3(0, 2.28, -0.9), fov: 34 },
      1,
    );
    await until(0.46);
    const upBarrel = (far) => () => muzzle().addScaledVector(scenery.toward, far).addScaledVector(scenery.across, -0.05).addScaledVector(UP, -0.06);
    const pastMuzzle = () => muzzle().lerp(eyesOf(horse), 0.4);
    stage.film({ eye: upBarrel(0.55), at: pastMuzzle, fov: 48 }, { eye: upBarrel(0.22), at: pastMuzzle, fov: 56 }, 0.6);
    await until(0.54);
    const onGun = (x, y, z) => () => gun.localToWorld(new Vector3(x, y, z));
    stage.film({ eye: onGun(-0.46, 0.26, -0.4), at: onGun(0, 0.12, -0.05), fov: 34 }, { eye: onGun(-0.36, 0.24, -0.36), at: onGun(0, 0.12, -0.04), fov: 34 }, 0.7);
    await until(GUN.cocked);
    cue('gunCock');
    cock(gun);
    await until(0.625);
    stage.film({ eye: ahead(-1, 0.82, 2.8), at: DEALER_HEAD, fov: 38 }, { eye: ahead(-0.85, 0.78, 2.77), at: DEALER_HEAD, fov: 36 }, 0.4);
    await until(GUN.fired - 0.01);
    const from = muzzle(); // before the recoil throws it up
    await until(GUN.fired);

    const entry = eyesOf(victim).add(new Vector3(0, 0.05, 0));
    cue('gunshot');
    stage.punch(0.5);
    blaze(flash);
    gunSmoke(muzzle, scenery.toward);
    gun.userData.hammer.rotation.x = 0;
    await wait(0.02);
    flinch(seats, 'recoil');
    await flyAt(bullet, from, entry, EXECUTION.bulletSpeed, scenery.across);
    dieOf(victim, 0.2);
    const way = entry.clone().sub(from).normalize();
    const wound = shot(victim.rig, from, way);
    cue('bulletHit');
    stage.punch(0.35);
    gore.spray(entry, way, { count: 130, speed: 7, spread: 0.75 });
    gore.spray(entry, way.clone().negate(), { count: 24, speed: 2.4, spread: 0.9 });
    victim.setMood('faceDown');
    victim.act('shotDead');
    stage.film(
      { eye: new Vector3(-side * 1.2, 2.2, 0.35), at: new Vector3(0, 2.2, -1.1), fov: 52 },
      { eye: new Vector3(-side * 1.05, 1.95, 0.5), at: new Vector3(0, 1.75, -0.95), fov: 52 },
      1.2,
    );
    speedUp(0.12);
    wait(0.56 * GESTURE_SECONDS.shotDead).then(() => {
      cue('headDown', 1);
      jump(0.5);
      stage.punch(0.16);
      const under = wound(new Vector3()).setY(TABLE.height);
      gore.stain(under, UP, 0.34, 3);
      gore.spray(under.clone().setY(TABLE.height + 0.05), UP, { count: 20, speed: 1.6, spread: 1.4 });
    });

    await until(GUN.blown[0] - 0.01);
    stage.film({ eye: ahead(1.75, -0.4, 2.7), at: ahead(0.45, 0, 2.85), fov: 38 }, { eye: ahead(1.5, -0.34, 2.7), at: ahead(0.45, 0, 2.85), fov: 38 }, 1);
    await until(GUN.blown[0] + 0.025);
    cue('blowSmoke');
    blowOff(muzzle, scenery.toward);
    await until(0.92);
    done({ victim });
    await until(GUN.away);
    gun.removeFromParent();
    await until(1);
  }

  function cock({ userData: { hammer, drum } }) {
    tween({ seconds: 0.16, update: (k) => {
      hammer.rotation.x = -0.75 * k;
      drum.rotation.z = (Math.PI / 3) * k;
    } });
  }

  // A flash at a muzzle, and the whole room lit by it for an instant.
  function blaze(fire, size = 1) {
    fire.visible = true;
    fire.rotation.z = Math.random() * 3;
    tween({ seconds: 0.07, easing: ease.linear, update: (k) => {
      fire.scale.setScalar(size * (0.6 + 0.8 * k));
      fire.visible = k < 1;
      stage.brightness = MathUtils.lerp(2.6, EXECUTION.dim, k);
    } });
  }

  function gunSmoke(muzzle, toward) {
    for (let n = 0; n < 26; n++) smoke.puff(muzzle(), toward.clone().multiplyScalar(0.4 + 3 * Math.random()), 0.07, 0.7, 2.6);
    tween({ seconds: 1.2, easing: ease.linear, update: () => gun.visible && smoke.puff(muzzle(), new Vector3(0, 0.25, 0), 0.025, 0.5, 1.6) });
  }

  function blowOff(muzzle, toward) {
    const breath = toward.clone().multiplyScalar(1.3).setY(0.2);
    tween({ seconds: 0.35, easing: ease.linear, update: () => smoke.puff(muzzle(), breath, 0.04, 0.8, 2.2) });
  }

  // ---------------------------------------------------------------- the katana

  async function cutDown(horse, { seat, side }, done) {
    const { root, rig } = horse;
    rig.body.add(scabbard);
    intoScabbard(0);
    cue('katanaGrip');
    horse.act('stalk');
    flinch(seats, 'gasp', 0.5);
    const beside = () => root.getWorldPosition(new Vector3()).setY(2.35);
    stage.film({ eye: new Vector3(side * 0.15, 1.95, 0.35), at: beside, fov: 40 }, { eye: new Vector3(-side * 0.2, 2, 0.1), at: beside, fov: 34 }, 2.2);
    horse.walk(true);
    await follow(horse, wayToFlank(seat, side));
    horse.walk(false);
    await turn(horse, (-side * Math.PI) / 2);

    const until = through('iai');
    const victim = frighten();
    horse.act('iai');
    stage.film(
      { eye: new Vector3(side * 0.1, 1.6, EXECUTION.behind + 0.35), at: new Vector3(side * 2.4, 2.35, EXECUTION.behind), fov: 56 },
      { eye: new Vector3(side * 0.35, 1.5, EXECUTION.behind + 0.3), at: new Vector3(side * 2.4, 2.35, EXECUTION.behind), fov: 56 },
      0.7,
    );
    await until(0.12);
    stage.film(
      { eye: new Vector3(0, 1.95, 1.3), at: new Vector3(0, 2.05, -1.9), fov: 58 },
      { eye: new Vector3(0, 1.95, 1.15), at: new Vector3(0, 2.05, -1.9), fov: 58 },
      1,
    );
    await until(IAI.from);
    rig.held.add(katana);
    katana.position.set(0, 0, 0);
    cue('slash');
    dash(root, side);
    await until(IAI.to);
    blade(side);
    await until(0.31);
    stage.film(
      { eye: new Vector3(-side * 5.4, 1.5, EXECUTION.behind + 1), at: new Vector3(-side * 2, 2.15, EXECUTION.behind + 0.15), fov: 54 },
      { eye: new Vector3(-side * 5.1, 1.5, EXECUTION.behind + 0.95), at: new Vector3(-side * 2, 2.15, EXECUTION.behind + 0.15), fov: 54 },
      1,
    );

    await until(0.46);
    const onHip = (x, y, z) => () => root.localToWorld(new Vector3(x, y, z));
    stage.film({ eye: onHip(1.3, 1.75, 1.15), at: onHip(0.3, 1.6, 0.6), fov: 40 }, { eye: onHip(1.1, 1.6, 0.85), at: onHip(0.42, 1.5, 0.5), fov: 32 }, 1.7);
    await until(IAI.sheathing[0]);
    cue('sheathe');
    tween({
      seconds: (IAI.sheathing[1] - IAI.sheathing[0]) * GESTURE_SECONDS.iai,
      easing: (k) => ease.inOut(Math.min(1, k * 1.02)),
      update: (k) => intoScabbard(DRAWN_BY * (1 - k)),
    });
    await until(IAI.click);
    cue('sheatheClick');
    const { head, gone } = loseHead(victim, side);
    gone.then(() => wait(1.5)).then(() => done({ victim, remains: [head] }));
    await until(1);
    horse.walk(true);
    const back = new Vector3(side * EXECUTION.flankX, 0, EXECUTION.behind);
    await turn(horse, bearing(root.position, back));
    await travel(horse, back, EXECUTION.stalkSpeed, bearing(root.position, back));
    horse.walk(false);
    scabbard.removeFromParent();
  }

  // The katana in the scabbard, `out` metres short of home.
  function intoScabbard(out) {
    scabbard.add(katana);
    katana.position.set(0, 0, HOME - out);
    katana.rotation.set(0, 0, 0);
  }

  // Past the dealer behind its chair, too fast to follow.
  function dash(root, side) {
    tween({
      seconds: (IAI.to - IAI.from) * GESTURE_SECONDS.iai,
      easing: ease.inOut,
      update: (k) => { root.position.x = MathUtils.lerp(side, -side, k) * EXECUTION.flankX; },
    });
  }

  // The light the blade leaves across the dealer's neck, and the dark after it.
  function blade(side) {
    slash.position.set(0, 2.18, -1.1);
    slash.rotation.z = side * 0.5;
    slash.visible = true;
    scene.add(slash);
    tween({ seconds: 0.22, easing: ease.linear, update: (k) => {
      slash.scale.set(2 + 5 * Math.min(1, k * 6), 2.4 * (1 - k), 1);
      slash.material.opacity = 1 - k;
      stage.brightness = k < 0.25 ? 2.4 : MathUtils.lerp(0.2, EXECUTION.dim, k);
    } }).then(() => slash.removeFromParent());
  }

  // Nothing, for a moment; then the head slides off along the cut and falls on the table. `gone` resolves once it has
  // left the neck.
  function loseHead(victim, side) {
    victim.die(0);
    const { head, slide, normal, stump } = behead(scene, victim.rig, -side);
    stage.film(
      { eye: new Vector3(side * 0.3, 2, 0.75), at: new Vector3(0, 2.25, -1), fov: 40 },
      { eye: new Vector3(side * 0.35, 1.8, 1.05), at: new Vector3(0, 1.95, -0.9), fov: 46 },
      1.6,
    );
    const from = head.position.clone();
    gore.spray(stump(new Vector3()), normal, { count: 16, speed: 1.5, spread: 0.6 });
    const gone = tween({
      seconds: 0.62,
      easing: (k) => k ** 2.4,
      update: (k) => {
        head.position.copy(from).addScaledVector(slide, 0.36 * k);
        head.rotation.z = side * 0.5 * k;
      },
    }).then(() => {
      cue('spurt');
      flinch(seats, 'recoil', 0.8);
      victim.setMood('limp');
      victim.act('beheaded');
      fountain(stump, normal);
      const landed = mess.toss(head, 'head', new Vector3(-side * 0.8, 1.2, 2.2), new Vector3(3, 1, side * 4));
      landed.then(() => gore.stain(head.position.clone().setY(restingOn(head.position)), UP, 0.2, 2));
    });
    return { head, gone };
  }

  function fountain(stump, normal) {
    const at = new Vector3();
    const up = new Vector3().addVectors(normal, UP).normalize();
    tween({ seconds: 2.4, easing: ease.linear, update: (k) => {
      const beat = (1 - k) * (0.45 + 0.55 * Math.abs(Math.sin(k * 15)));
      gore.spray(stump(at), up, { count: 7 * beat, speed: 1 + 4.6 * beat, spread: 0.22 });
    } });
  }

  // ---------------------------------------------------------------- the banana

  async function hurlBanana(horse, scenery, done) {
    const { ahead, side, across, toward } = scenery;
    const until = through('pitch');
    const { peel, heat } = banana.userData;
    horse.rig.held.add(banana);
    banana.position.set(0, 0.02, 0.1);
    banana.rotation.set(0, 0, 0);
    peel.rotation.set(0, Math.PI / 2, 0);
    heat(0);
    horse.act('pitch');
    turnToward(horse, DEALER_HEAD);

    await until(PITCH.lit);
    cue('bananaCharge');
    tween({ seconds: 1.4, easing: ease.linear, update: heat });
    await until(0.13);
    flinch(seats, 'gasp', 0.6);
    const victim = frighten();
    await until(0.31);
    stage.film(
      { eye: new Vector3(-side * 0.4, 1.85, 0.6), at: new Vector3(0, 2.1, -0.9), fov: 34 },
      { eye: new Vector3(-side * 0.25, 1.9, 0.3), at: new Vector3(0, 2.2, -0.9), fov: 34 },
      0.6,
    );
    await until(0.41);
    stage.film({ eye: ahead(2.5, -0.25, 2.05), at: ahead(0, 0.1, 2.35), fov: 50 }, { eye: ahead(2, -0.2, 2), at: ahead(0, 0.1, 2.4), fov: 50 }, 0.8);
    await until(PITCH.thrown);

    const from = banana.getWorldPosition(new Vector3());
    const chest = victim.root.localToWorld(CHEST.clone());
    const way = chest.clone().sub(from).normalize().multiply(STRAIGHTENED).normalize();
    cue('sonicBoom');
    stage.punch(0.4);
    heat(1, true);
    tween({ seconds: 0.1, easing: ease.linear, update: (k) => { peel.rotation.x = k * 20; } });
    shockRings(from, chest);
    flinch(seats, 'recoil');
    await flyAt(banana, from, chest, EXECUTION.bananaSpeed, across);
    dieOf(victim, 0);
    const hole = holed(victim.rig, chest, way, EXECUTION.holeRadius);
    cue('pierce');
    stage.punch(0.45);
    gore.spray(hole.exit(new Vector3()), way, { count: 170, speed: 8, spread: 0.6, size: 0.02 });
    gore.spray(hole.entry(new Vector3()), way.clone().negate(), { count: 24, speed: 2, spread: 1 });
    victim.setMood('limp');
    victim.act('holed');
    intoWall(chest, way);
    const behind = (far) => chest.clone().addScaledVector(way, far).addScaledVector(across, side * 0.45).setY(1.75);
    stage.film({ eye: behind(1.7), at: chest, fov: 52 }, { eye: behind(1.9), at: chest, fov: 52 }, 0.5);
    speedUp(0.1);
    await wait(0.42);
    const onAxis = (far) => () => {
      const entry = hole.entry(new Vector3());
      return entry.addScaledVector(hole.exit(new Vector3()).sub(entry).normalize(), -far);
    };
    const aboveHole = () => onAxis(0)().addScaledVector(UP, 0.16);
    stage.film({ eye: onAxis(1.5), at: aboveHole, fov: 44 }, { eye: onAxis(1.1), at: aboveHole, fov: 46 }, 1.7);
    drip(hole);
    wait(0.8 * GESTURE_SECONDS.holed - 0.42).then(() => done({ victim, remains: [banana] }));
    await until(1);
  }

  // Out of the dealer's back and into the north wall, where it stays.
  function intoWall(chest, way) {
    const end = chest.clone().addScaledVector(way, (ROOM.north + 0.05 - chest.z) / way.z);
    end.y = Math.max(end.y, 0.7);
    tween({
      seconds: chest.distanceTo(end) / EXECUTION.bananaSpeed,
      easing: ease.linear,
      update: (k) => banana.position.lerpVectors(chest, end, k),
    }).then(() => {
      banana.userData.heat(0.35);
      cue('bananaInWall');
      stage.punch(0.3);
      gore.stain(end.clone().setZ(ROOM.north + 0.02), new Vector3(0, 0, 1), 0.3, 0.1);
      for (let n = 0; n < 30; n++) smoke.puff(end, new Vector3().randomDirection().setZ(1).multiplyScalar(1.4), 0.12, 0.6, 2);
      tween({ seconds: 2.5, easing: ease.linear, update: (k) => banana.userData.heat(0.35 * (1 - k)) });
    });
  }

  function shockRings(from, to) {
    rings.forEach((ring, n) => {
      ring.position.lerpVectors(from, to, 0.08 + 0.24 * n);
      scene.add(ring);
      ring.lookAt(to);
      tween({ seconds: 0.05, delay: 0.02 * n, easing: ease.linear, update: ring.userData.spread }).then(() => ring.removeFromParent());
    });
  }

  function drip(hole) {
    const edge = () => hole.entry(new Vector3()).addScaledVector(UP, -EXECUTION.holeRadius);
    tween({ seconds: 2, easing: ease.linear, update: (k) => gore.spray(edge(), UP, { count: 1 - k, speed: 0.4, spread: 1.5 }) });
  }

  // ---------------------------------------------------------------- the meteor

  async function callDown(horse, { side }, done) {
    const until = through('summon');
    const at = DEALER.chair.clone().add(METEOR_HITS);
    const entry = new Vector3(-side * METEOR.through[0], ROOM.wallHeight, METEOR.through[1]);
    const way = at.clone().sub(entry).normalize();
    horse.act('summon');
    turnToward(horse, DEALER_HEAD);

    await until(SUMMON.calling);
    cue('meteorCall');
    gather(horse);
    tremble(entry, (SUMMON.falling - SUMMON.calling) * GESTURE_SECONDS.summon);
    await until(0.32);
    flinch(seats, 'gasp', 0.7);
    const victim = frighten();
    await until(0.38);
    victim.act('doomed');
    await until(SUMMON.falling);

    meteor.position.copy(entry).addScaledVector(way, -METEOR.from * entry.distanceTo(at));
    meteor.lookAt(at);
    scene.add(meteor);
    await fall(entry);
    breakThrough(entry, way);
    await fall(at);
    meteor.removeFromParent();
    const hat = obliterate(victim, at, way);
    wait(METEOR.aftermath).then(() => done({ remains: [hat], filmed: false })).then(() => discard(victim.root));
    await until(1);
  }

  // Fire in the raised hoof, until it comes down.
  function gather({ rig }) {
    rig.held.add(glow);
    glow.position.set(0, 0.1, 0.1);
    tween({
      seconds: (SUMMON.pointing - SUMMON.calling) * GESTURE_SECONDS.summon,
      easing: ease.linear,
      update: (k) => {
        glow.scale.setScalar((0.25 + 1.1 * k) * MathUtils.randFloat(0.85, 1.15));
        rubble.burst('ember', glow.getWorldPosition(new Vector3()), UP, { count: 0.4 + k, speed: 0.8, spread: 1.2 });
      },
    }).then(() => glow.removeFromParent());
  }

  // The room shaking harder and harder as it lights up, and dust coming down where the ceiling is about to go.
  function tremble(entry, seconds) {
    const under = entry.clone().setY(ROOM.wallHeight - 0.1);
    let shaken = 0;
    tween({ seconds, easing: ease.linear, update: (k) => {
      stage.firelight = 0.7 * k * k;
      if (k * seconds < shaken) return;
      shaken = k * seconds + 0.13;
      stage.punch(METEOR.rumble * k);
      jump(0.25 * k);
      smoke.puff(under, new Vector3(0, -1.2 * k, 0), 0.18, 0.5 * k, 1.6);
      rubble.burst('plank', under, UP, { count: 2 * k, speed: -0.5, spread: 1, across: 0.6 });
    } });
  }

  function fall(to) {
    const from = meteor.position.clone();
    const way = to.clone().sub(from).normalize();
    return tween({
      seconds: from.distanceTo(to) / METEOR.speed,
      easing: ease.linear,
      update: (k) => {
        meteor.position.lerpVectors(from, to, k);
        meteor.userData.burn();
        smoke.puff(meteor.position, way, 0.3, 0.6, 1.8);
        rubble.burst('ember', meteor.position, way, { count: 5, speed: 7, spread: 0.8, across: 0.5 });
      },
    });
  }

  // Through the boards, which go with it, and from there on so slowly that the dealer has time to regret everything.
  function breakThrough(entry, way) {
    const under = entry.clone().setY(ROOM.wallHeight - 0.15);
    cue('meteorCeiling');
    stage.pace = METEOR.slowed;
    stage.punch(0.45);
    stage.firelight = 1;
    rubble.burst('plank', under, way, { count: 60, speed: 9, spread: 1.1, across: METEOR.breaks });
    rubble.burst('ember', under, way, { count: 60, speed: 9, spread: 1.2, across: METEOR.breaks });
    for (let n = 0; n < 30; n++) smoke.puff(under, new Vector3().randomDirection().setY(-0.4).multiplyScalar(2.4), 0.25, 0.5, 1.8);
    flinch(seats, 'recoil', 0.6);
  }

  // All that is left of the dealer is its hat, which is returned, on its way back down.
  function obliterate(victim, at, way) {
    cue('meteorHit');
    stage.pace = 0.14;
    speedUp(0.1);
    stage.punch(METEOR.shake);
    tween({ seconds: 0.6, update: (k) => { stage.brightness = MathUtils.lerp(3, EXECUTION.dim, k); } });
    tween({ seconds: 2.6, update: (k) => { stage.firelight = 1.6 * (1 - k); } });

    const hat = victim.rig.hat.children[0];
    scene.attach(hat);
    mess.toss(hat, 'banana', new Vector3(-way.x * 1.6, 4.6, -1.1), new Vector3(5, 9, 3));
    victim.root.visible = false;

    const outward = new Vector3(way.x * 0.3, 0.75, 0.2);
    scene.add(fireball);
    fireball.userData.burst(at).then(() => fireball.removeFromParent());
    rubble.burst('rock', at, outward, { count: 105, speed: 8, spread: 1.5, across: 0.4 });
    rubble.burst('plank', at, outward, { count: 14, speed: 6, spread: 1.4, across: 0.4 });
    rubble.burst('ember', at, outward, { count: 170, speed: 10, spread: 1.6, across: 0.4 });
    gore.spray(at, outward, { count: 300, speed: 8, spread: 1.6, size: 0.026 });
    gore.stain(at.clone().setY(0), UP, 1.1, 0.4);
    wait(EXECUTION.bodyStays).then(scorch.userData.burn(at.x, at.z));
    wait(0.3).then(() => {
      for (let n = 0; n < 60; n++) smoke.puff(at, new Vector3().randomDirection().setY(0.5).multiplyScalar(MathUtils.randFloat(1, 4)), 0.32, 0.55, 2.2);
    });
    shock(at);
    jump(1.8);
    flinch(seats, 'recoil');
    tween({ seconds: 1.1, easing: ease.linear, update: (k) => {
      dealerSeat.rotation.x = -0.32 * Math.abs(Math.sin(k * Math.PI * 3)) * (1 - k) ** 1.5;
    } });
    return hat;
  }

  // The blast going out across the room, flat, from where it hit.
  function shock(at) {
    blast.position.set(at.x, TABLE.height + 0.25, at.z);
    blast.rotation.x = -Math.PI / 2;
    blast.scale.setScalar(8);
    blast.add(...rings);
    scene.add(blast);
    rings.forEach((ring, n) => {
      ring.position.set(0, 0, 0);
      ring.rotation.set(0, 0, 0);
      tween({ seconds: 0.5, delay: 0.07 * n, update: ring.userData.spread }).then(() => ring.removeFromParent());
    });
  }

  // ---------------------------------------------------------------- the microphone

  async function handMicrophone(horse, { side }, done) {
    const until = through('introduce');
    const { hammers, gun: shotgun, muzzle } = microphone.userData;
    const shotAt = MIC.fired * GESTURE_SECONDS.introduce;
    const { eye, at, fov } = lookUp(side);
    horse.act('introduce');
    turnToward(horse, DEALER_HEAD);
    sweep([
      [0, new Vector3(side * 0.3, 2.5, 0.05), new Vector3(0, 0.75, -0.95)],
      [0.8, new Vector3(side * 0.35, 2.3, 0.1), new Vector3(0, 1.3, -0.9)],
      [1.35, new Vector3(side * 0.65, 2.05, 0.1), new Vector3(0, 2.2, -0.9)],
      [shotAt, new Vector3(side * 0.75, 2, 0.1), new Vector3(0, 2.42, -0.9)],
      [shotAt + 0.5, new Vector3(side * 0.65, 1.95, 0.75), new Vector3(0, 2.45, -0.95)],
      [shotAt + 1.1, new Vector3(side * 0.6, 1.85, 0.9), new Vector3(0, 2.5, -1)],
      [shotAt + MICROPHONE.aftermath, eye, at],
    ], 50, fov, 1);

    await until(MIC.rising - 0.02);
    for (const hammer of hammers) hammer.rotation.x = 0;
    stageHole.position.set(0, 0.011, MICROPHONE.at);
    microphone.position.set(0, -MICROPHONE.muzzle - 0.1, MICROPHONE.at);
    scene.add(stageHole, microphone);
    cue('micRise');
    raise(0, 1, (MIC.chin - MIC.rising) * GESTURE_SECONDS.introduce, ease.inOut);
    await until(MIC.rising);
    const victim = frighten();
    victim.act('micCheck');
    await until(MIC.chin);
    cue('micBump');
    stage.punch(0.08);
    flinch(seats, 'gasp', 0.8);
    await until(MIC.cocked);
    cue('gunCock');
    tween({ seconds: 0.16, update: (k) => { for (const hammer of hammers) hammer.rotation.x = -0.8 * k; } });
    await until(MIC.fired);

    for (const hammer of hammers) hammer.rotation.x = 0;
    const remains = blowAway(victim, side, shotgun.localToWorld(muzzle.clone()));
    await wait(0.25);
    flinch(seats, 'recoil');
    await wait(MICROPHONE.aftermath - 0.95);
    cue('micSink');
    raise(1, 0, 0.7, (k) => k * k).then(() => {
      microphone.removeFromParent();
      stageHole.removeFromParent();
    });
    await wait(0.7);
    done({ victim, remains });
  }

  // One move of the camera through `shots`, each [seconds in, eye, at], without a cut in it: out of the player's own view over
  // `into` seconds, and from one `fov` to the other over all of it.
  function sweep(shots, fromFov, toFov, into) {
    const path = new CubicInterpolant(shots.map(([seconds]) => seconds), shots.flatMap(([, eye, at]) => [...eye, ...at]), 6);
    path.settings = { endingStart: ZeroSlopeEnding, endingEnd: ZeroSlopeEnding };
    const [seconds] = shots.at(-1);
    const [eye, at] = [new Vector3(), new Vector3()];
    const follow = (k) => {
      const reached = path.evaluate(k * seconds);
      eye.fromArray(reached);
      at.fromArray(reached, 3);
    };
    follow(0);
    stage.film({ eye, at, fov: fromFov }, { eye, at, fov: toFov }, seconds, into);
    tween({ seconds, easing: ease.linear, update: follow });
  }

  // The microphone, from `from` to `to` of the way up out of its hole.
  function raise(from, to, seconds, easing) {
    return tween({ seconds, easing, update: (k) => {
      const up = MathUtils.lerp(from, to, k);
      microphone.position.y = -(MICROPHONE.muzzle + 0.1) * (1 - up);
      stageHole.scale.setScalar(Math.min(1, up * 12) || 0.001);
    } });
  }

  // Both barrels. Returns what is left of its head, all over the room.
  function blowAway(victim, side, from) {
    cue('shotgunBlast');
    stage.punch(MICROPHONE.shake);
    blaze(blaster, 2);
    for (let n = 0; n < 12; n++) smoke.puff(from, new Vector3().randomDirection().setY(1.4).multiplyScalar(MathUtils.randFloat(0.4, 2.5)), 0.12, 0.5, 2.4);
    dieOf(victim, 0);
    const { pieces, eyes, hat, middle, spout } = burstHead(scene, victim.rig);
    victim.setMood('limp');
    victim.act('beheaded');

    for (const piece of pieces) {
      const away = piece.position.clone().sub(middle).normalize().multiplyScalar(MathUtils.randFloat(3.5, 6.5));
      mess.toss(piece, 'chunk', away.add(new Vector3(0, MathUtils.randFloat(1.5, 3.5), 1.2)), new Vector3().randomDirection().multiplyScalar(MathUtils.randFloat(5, 14)));
    }
    eyes.forEach((eye, n) => mess.toss(eye, 'eye', new Vector3((n ? -1 : 1) * 0.9, 3 + n, 2.6 + 0.8 * n), new Vector3(9, 3, 5)));
    mess.toss(hat, 'banana', new Vector3(side * 0.6, 5, -0.9), new Vector3(4, 9, 2));

    const everywhere = new Vector3(0, 0.55, 0.35);
    gore.spray(middle, everywhere, { count: 0.7 * MICROPHONE.drops, speed: 8, spread: 1.6, size: 0.013, marks: 0.2 });
    gore.spray(middle, UP, { count: 0.2 * MICROPHONE.drops, speed: 10, spread: 0.5, size: 0.022, marks: 0.6 });
    gore.spray(middle, everywhere, { count: 0.1 * MICROPHONE.drops, speed: 7, spread: 1.5, size: 0.045, marks: 1 });
    for (let n = 0; n < 130; n++) mist.puff(middle, new Vector3().randomDirection().setY(Math.random()).multiplyScalar(MathUtils.randFloat(0.5, 6)), 0.13, 0.5, 1.8);
    rubble.burst('meat', middle, everywhere, { count: 165, speed: 7, spread: 1.4, across: 0.15 });
    rubble.burst('bone', middle, everywhere, { count: 65, speed: 7, spread: 1.4, across: 0.15 });
    for (let n = 0; n < 3; n++) gore.stain(new Vector3(1.4 * (n - 1), 2.5 + 0.5 * Math.random(), ROOM.north + 0.02), new Vector3(0, 0, 1), 0.6 + 0.4 * Math.random(), 0.5);
    wait(0.08).then(lens.userData.splash);
    wait(0.1).then(() => {
      cue('geyser');
      soak(victim);
      geyser(spout);
      gore.flood(0, -1.1);
    });
    return [...pieces, ...eyes, hat];
  }

  // What is left of the neck, going off like a burst main until there is nothing left to come out of it.
  function geyser(spout) {
    const { seconds, drops, speed } = MICROPHONE.geyser;
    const at = new Vector3();
    const way = new Vector3();
    let before = 0;
    tween({ seconds, easing: ease.linear, update: (k) => {
      const beat = (1 - k) ** 0.6 * (0.65 + 0.35 * Math.abs(Math.sin(k * 24)));
      spout(at, way);
      way.lerp(UP, 0.5);
      const count = drops * seconds * (k - before) * beat;
      gore.spray(at, way, { count: 0.85 * count, speed: speed * beat, spread: 0.34, size: 0.019, marks: 0.1 });
      gore.spray(at, way, { count: 0.15 * count, speed: speed * beat, spread: 0.3, size: 0.042, marks: 0.35 });
      way.multiplyScalar(speed * beat);
      for (let n = 0; n < 3; n++) mist.puff(at, way, 0.14, 0.45 * beat, 1.4);
      before = k;
    } });
  }

  // Everyone who is there for it is covered in it, and takes a while to dry off.
  function soak(victim) {
    const soaking = ++soakings;
    const horses = [victim, ...seats.map(({ horse }) => horse).filter(Boolean)];
    tween({ seconds: MICROPHONE.drenched, easing: ease.linear, update: (k) => {
      if (soaking !== soakings) return;
      for (const horse of horses) horse.drench(0.74 * Math.min(1, k * 20) * (1 - MathUtils.smoothstep(k, 0.45, 1)));
    } });
  }

  // ---------------------------------------------------------------- what they have in common

  // The dealer sees what is coming, and nothing else will have it do anything from now on.
  function frighten() {
    const victim = dealer.condemn();
    victim.setMood('terrified');
    victim.act('wince');
    cue('dealerPanic');
    return victim;
  }

  function dieOf(victim, lids) {
    victim.watch(null);
    victim.die(lids);
  }

  // `missile` flies from `from` to `to`, filmed close behind as the room all but stops.
  async function flyAt(missile, from, to, speed, across) {
    const way = to.clone().sub(from).normalize();
    scene.add(missile);
    missile.position.copy(from);
    missile.lookAt(to);
    missile.visible = true;
    const beside = (back, out, up) => () => missile.position.clone().addScaledVector(way, -back).addScaledVector(across, out).addScaledVector(UP, up);
    const before = () => missile.position.clone().addScaledVector(way, 0.5);
    const seconds = from.distanceTo(to) / speed;
    stage.film({ eye: beside(0.35, 0.55, 0.12), at: before, fov: 50 }, { eye: beside(0.75, 0.3, 0.16), at: before, fov: 44 }, seconds);
    stage.pace = EXECUTION.slowest;
    await tween({ seconds, easing: ease.linear, update: (k) => missile.position.lerpVectors(from, to, k) });
    if (missile === bullet) missile.removeFromParent();
  }

  // From next to nothing back to life as it happens, over `seconds` of the room's own time.
  function speedUp(seconds) {
    tween({ seconds, easing: ease.linear, update: (k) => { stage.pace = MathUtils.lerp(0.14, 1, k); } });
  }

  function dim(from, to) {
    return tween({ seconds: EXECUTION.dimming, update: (k) => { stage.brightness = MathUtils.lerp(from, to, k); } });
  }

  // ---------------------------------------------------------------- the next dealer

  // The trapdoor drops open and `next` lands in the chair, knocking the last dealer out of it, if there is any of it left to
  // be knocked out; `remains` is whatever else goes when the body does. Resolves once the table can play on.
  async function dropIn(next, { side }, { victim = null, remains = [], filmed = true }) {
    const { root } = next;
    const atTrapdoor = lookUp(side);
    const atChair = { eye: new Vector3(side * 0.5, 1.6, 1.05), at: new Vector3(-side * 0.3, 1.75, -1.5), fov: 56 };
    if (filmed) stage.film(atTrapdoor);
    cue('trapdoorCreak');
    await trapdoor.creak();
    cue('trapdoorOpen');
    trapdoor.open();
    dim(EXECUTION.dim, 1);
    stage.punch(0.12);
    await wait(0.3);

    const falling = LANDED * GESTURE_SECONDS.dropIn;
    root.position.set(0, EXECUTION.dropHeight, CHAIR_DEPTH);
    dealerSeat.add(root);
    bodies.add(next);
    next.act('dropIn');
    cue('fallIn');
    if (filmed) stage.film(atTrapdoor, atChair, falling);
    await tween({ seconds: falling, easing: (k) => k * k, update: (k) => { root.position.y = EXECUTION.dropHeight * (1 - k); } });
    bodies.delete(next);
    seatDealer(next);
    cue('landIn');
    stage.punch(EXECUTION.landingShake);
    jump(1);
    flinch(seats, 'recoil', 0.5);
    for (let n = 0; n < 40; n++) smoke.puff(DEALER.chair, new Vector3().randomDirection().setY(0.15).multiplyScalar(2.2), 0.2, 0.4, 2);
    if (victim) knockOut(victim, -side);
    wait(EXECUTION.bodyStays).then(() => clearAway(victim, remains));

    await wait((1 - LANDED) * GESTURE_SECONDS.dropIn);
    const inTheWay = remains.filter(({ position }) => position.y > TABLE.height - 0.02 && overTable(position));
    if (inTheWay.length) sweepOff(inTheWay, next, -side);
    else dealer.act('adjustTie');
    await wait(0.35);
    trapdoor.close().then(() => cue('trapdoorShut'));
    if (!filmed) return;
    stage.endFilm(EXECUTION.glideHome);
    await wait(EXECUTION.glideHome * 0.7);
  }

  function seatDealer(next) {
    next.root.position.set(0, 0, CHAIR_DEPTH);
    dealerSeat.add(next.root);
    dealer.succeed(next);
  }

  // Out of the chair on `side` and head over heels onto the floor.
  function knockOut(victim, side) {
    const { root } = victim;
    bodies.add(victim);
    scene.attach(root);
    const from = root.position.clone();
    const to = new Vector3(side * EXECUTION.bodyX, 0.42, EXECUTION.bodyZ);
    root.rotation.order = 'YXZ';
    victim.setMood('outCold');
    tween({ seconds: EXECUTION.knockedOut, easing: ease.linear, update: (k) => {
      root.position.lerpVectors(from, to, k);
      root.position.y += 2.6 * k * (1 - k);
      root.rotation.set((-Math.PI / 2) * ease.inOut(k), side * 0.9 * k, side * Math.PI * 2 * k);
    } }).then(() => {
      root.rotation.z = 0;
      cue('thud');
      stage.punch(0.14);
      gore.stain(root.position.clone().setY(0), UP, 0.55, 5);
    });
  }

  // The new dealer clears its table: what is left of the last one goes off the side of it.
  async function sweepOff(remains, next, side) {
    next.act('sweep');
    await wait(0.25 * GESTURE_SECONDS.sweep);
    cue('headDown', 0.4);
    for (const thing of remains) {
      mess.toss(thing, 'head', new Vector3(side * 4.4, 2, -0.6), new Vector3(0, 2, -side * 9)).then(() => {
        gore.stain(thing.position.clone().setY(restingOn(thing.position)), UP, 0.16, 2);
      });
    }
  }

  function clearAway(victim, remains) {
    for (const thing of [victim?.root, ...remains]) {
      if (!thing?.parent) continue;
      const at = thing.getWorldPosition(new Vector3());
      const size = thing === victim?.root ? 0.5 : 0.2;
      for (let n = 0; n < (remains.length > 5 ? 15 : 50); n++) smoke.puff(at, new Vector3().randomDirection().multiplyScalar(size * 2), size * 0.8, 0.8, 1.8);
      discard(thing);
    }
    cue('poof');
    bodies.delete(victim);
  }

  function discard(thing) {
    thing.removeFromParent();
    thing.traverse(({ geometry }) => geometry?.dispose());
  }

  const KILLS = { gun: gunDown, katana: cutDown, banana: hurlBanana, meteor: callDown, microphone: handMicrophone, jerry: missile.kill, candle: candle.kill, telAviv: telAviv.kill };

  return {
    start,
    // Resolves once the next dealer is in its chair after the latest execution.
    get over() {
      return over;
    },
    get underWay() {
      return underWay;
    },
    // What it has left on the table, to be sent flying with everything else on it: see looseThings in game.js.
    get loose() {
      return candle.loose;
    },
    update(time, dt, tableStands) {
      for (const horse of bodies) horse.update(time, dt);
      gore.update(dt, tableStands);
      smoke.update(dt, time);
      mist.update(dt, time);
      missile.update(dt, time);
      candle.update(dt, time);
      telAviv.update(dt, time);
      rubble.update(dt);
    },
  };
}

// The line from where `seat`'s horse stands up to the dealer: `toward` along it, `across` to the horse's right, and
// `ahead(forward, right, y)`, a point measured from the horse's own feet.
function lineOfFire(seat) {
  const stands = seatPoint(seat, REACH.chair, 0);
  const toward = DEALER_HEAD.clone().sub(stands).setY(0).normalize();
  const across = new Vector3(-toward.z, 0, toward.x);
  const ahead = (forward, right, y) => stands.clone().addScaledVector(toward, forward).addScaledVector(across, right).setY(y);
  return { toward, across, ahead };
}

// The first shot, looking up at the horse from the table as it gets up.
function opening({ ahead }) {
  return [{ eye: ahead(1.6, 0.2, 1.5), at: ahead(0.1, 0, 2.45), fov: 64 }, { eye: ahead(1.35, 0.15, 1.6), at: ahead(0.25, 0.02, 2.7), fov: 52 }, 2.4];
}

// The same for a pitcher: what the dealer sees of it.
function windUp({ ahead }) {
  return [{ eye: ahead(2.6, 0, 2.3), at: ahead(0.2, 0, 2.3), fov: 56 }, { eye: ahead(2, 0, 2.35), at: ahead(0.2, 0, 2.3), fov: 58 }, 2];
}

// Looking up at the trapdoor, where the next dealer comes from.
function lookUp(side) {
  return { eye: new Vector3(side * 0.8, 1.5, 0), at: new Vector3(side * 0.35, 3.1, -1.35), fov: 64 };
}

// Waits for one moment after another of a gesture that begins now, each from 0 to 1 through it.
function through(gesture) {
  let passed = 0;
  return (moment) => {
    const left = (moment - passed) * GESTURE_SECONDS[gesture];
    passed = moment;
    return wait(left);
  };
}

function eyesOf(horse) {
  return horse.rig.head.localToWorld(EYES.clone());
}

// Turns a horse standing at its seat, which faces the middle of the table, to face `point` instead.
function turnToward(horse, point) {
  const local = horse.root.parent.worldToLocal(point.clone()).sub(horse.root.position);
  return turn(horse, Math.atan2(local.x, local.z));
}

// From a seat out past its own chair, round the outside of the table, and to the spot beside the dealer that a horse
// going behind it on `side` sets off from.
function wayToFlank(seat, side) {
  const start = seatPoint(seat, REACH.chair + 1.31, 0, side * 0.78);
  const from = bearing(new Vector3(), start);
  const to = side * 1.9;
  const steps = Math.max(1, Math.round(Math.abs(to - from) / ARC_STEP));
  const around = Array.from({ length: steps }, (_, i) => {
    const angle = MathUtils.lerp(from, to, (i + 1) / steps);
    return new Vector3(Math.sin(angle) * WALKWAY, 0, Math.cos(angle) * WALKWAY);
  });
  return new CatmullRomCurve3([
    seatPoint(seat, REACH.chair, 0), seatPoint(seat, REACH.chair + 0.11, 0, side * 0.68), start, ...around,
    new Vector3(side * EXECUTION.flankX, 0, EXECUTION.behind),
  ]);
}

function follow(horse, path) {
  return tween({
    seconds: path.getLength() / EXECUTION.stalkSpeed,
    easing: ease.linear,
    update: (k) => {
      path.getPointAt(k, horse.root.position);
      const heading = path.getTangentAt(k);
      horse.root.rotation.y = Math.atan2(heading.x, heading.z);
    },
  });
}

// What something lying still at `at` is lying on.
function restingOn({ y }) {
  return y > TABLE.height ? TABLE.height : 0;
}

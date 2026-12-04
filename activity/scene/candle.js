// The dealer, made into a candle: down through the floor into a vat, melted, boiled down, and poured into a jar with its name on it.
// The camera goes down after it and stays until there is nothing left to pour. Then whoever had it done lights it, and sets it
// on the table.

import { Color, IcosahedronGeometry, MathUtils, Mesh, Vector3 } from 'three';
import { CANDLE, EXECUTION, GESTURE_SECONDS } from '../tuning.js';
import { flinch } from './brawl.js';
import { STAND, VAT, createCellar, drawFirst } from './cellar.js';
import { cue } from './cues.js';
import { STAMP, WICK } from './gestures.js';
import { keys } from './gestures/curves.js';
import { createHide, melting } from './hide.js';
import { DEALER, HATCH, SEATS, TABLE, seatPoint } from './layout.js';
import { JAR, createJar, createMatch } from './jar.js';
import { GRAVITY } from './mess.js';
import { painted } from './sculpt.js';
import { createSmoke } from './smoke.js';
import { ease, tween, wait } from './tween.js';

const TALLOW = new Color('#f0dfb6');
const CHEST = 1.35; // how much of a seated horse is in the vat when it stands in it up to there
const FALLS = Math.sqrt((2 * (CHEST - VAT.full)) / GRAVITY);
const IN_LEFT_HOOF = new Vector3(-0.01, -0.09, 0.46);
const SPOT = { reach: 0.95, inward: 0.25 }; // where on the table, from a seat: clear of the bets, the cards and everybody's hooves
const between = MathUtils.randFloat;

// `room` is what an execution has to work with: see createExecution. Returns { kill, props, loose, update }, `props` being what the
// GPU has to be ready for that is not in the room yet, and `loose` the candle, if it is on the table to be knocked off it.
export function createCandle(scene, room) {
  const { stage, dealerSeat, seats, cutRug, smoke, jump, through, turnToward, frighten, dieOf, discard, sweep } = room;
  const cellar = createCellar(cutRug);
  const { vat, hatch, drops } = cellar;
  const { brew, stream } = vat;
  const steam = createSmoke(scene, '#d3c6b2');
  const jar = createJar();
  const match = createMatch();
  const inVat = new Vector3(HATCH.x, VAT.full, HATCH.z);
  const melted = { value: 0 };
  const surface = { value: 0 };
  const bubbling = inVat.clone();
  let made = 0;
  let onTable = false;
  let steaming = 0;

  jar.visible = false;
  scene.add(cellar.group, jar);

  async function kill(horse, scenery, done) {
    const until = through('stamp');
    horse.act('stamp');
    turnToward(horse, DEALER.chair);
    await until(STAMP);
    made++;
    onTable = false;
    cue('stamp');
    stage.punch(0.2);
    jump(0.4);
    await wait(0.12);

    const victim = frighten();
    film();
    await drop(victim);
    const hat = splash(victim);
    await melt(victim, hat);
    await reduce(hat);
    await pour();
    putBack();
    await light(horse, scenery);
    done({}).then(() => {
      discard(hat);
      discard(victim.root);
    });
    await wait((0.88 - WICK.let) * GESTURE_SECONDS.lightUp);
  }

  // ---------------------------------------------------------------- under the floor

  // All of it in one go: round to the trapdoor, down through it after the dealer, round the vat, and up to the jar.
  function film() {
    const sunk = CANDLE.hangs + FALLS;
    const gone = sunk + CANDLE.melts;
    const poured = gone + CANDLE.reduces + CANDLE.tips;
    const at = (x, y, z) => new Vector3(HATCH.x + x, y, HATCH.z + z);
    const onStand = (up) => STAND.clone().setY(STAND.y + up);
    sweep([
      [0, at(2.8, 2.1, 0.85), at(0, 1.35, 0.1)],
      [CANDLE.hangs, at(2.5, 2.2, 0.85), at(0, 1.35, 0.1)],
      [CANDLE.hangs + 0.6, at(0.6, 2.2, 0.8), at(0, -1.3, 0)],
      [sunk, at(0.25, 0.5, 0.66), at(0, VAT.full, -0.05)],
      [sunk + 0.5, at(0.3, -1.3, 0.95), at(0, VAT.full + 0.4, 0)],
      [sunk + 1.1, at(0.75, -2.05, 2.1), at(0, VAT.full + 0.75, 0)],
      [gone - 0.2, at(1, -2.2, 1.75), at(0, VAT.full + 0.2, 0)],
      [gone + 0.7 * CANDLE.reduces, at(1.15, -1.75, 1.3), at(0.1, VAT.reduced + 0.5, 0)],
      [poured - 0.1, at(2.9, -3, 3.5), at(0.5, -3.15, 0)],
      [poured + 0.7 * CANDLE.pours, at(2.2, -3.95, 1), onStand(0.28)],
      [poured + CANDLE.pours + 0.35, at(2, -4.2, 0.62), onStand(0.15)],
    ], 52, 40, 0);
  }

  async function drop(victim) {
    cue('hatchOpen');
    cellar.group.visible = true;
    steaming = 0.25;
    boil(VAT.full, 0);
    brew.colour.copy(TALLOW).lerp(new Color(victim.rig.coat), 0.3);
    stream.material.color.copy(brew.colour);
    jar.userData.wax.copy(brew.colour);
    vat.tip(0);
    jar.userData.fill(0);
    jar.userData.light(0);
    jar.position.copy(STAND);
    jar.rotation.set(0, 0.75, 0);
    jar.visible = true;

    drawFirst(victim.root);
    dealerSeat.renderOrder = victim.root.renderOrder;
    scene.attach(victim.root);
    hatch.open();
    victim.act('dropped');
    flinch(seats, 'gasp', 0.8);
    tween({ seconds: CANDLE.hangs, update: (k) => { stage.firelight = 0.35 * k; } });
    await wait(CANDLE.hangs);
    cue('fallDown', FALLS);
    await tween({ seconds: FALLS, easing: ease.linear, update: (k) => {
      const y = -0.5 * GRAVITY * (k * FALLS) ** 2;
      victim.root.position.y = dealerSeat.position.y = y;
      stage.brightness = MathUtils.lerp(EXECUTION.dim, 1, k);
      stage.firelight = MathUtils.lerp(0.35, 0.6, k);
    } });
  }

  // Returns its hat, which is better at this than the dealer is.
  function splash(victim) {
    const { rig, root } = victim;
    cue('splash');
    stage.punch(0.45);
    drops.mesh.material.color.set('#c0702c');
    drops.splash(inVat, 110, 5.2);
    for (let n = 0; n < 40; n++) steam.puff(inVat, new Vector3(between(-1, 1), between(1, 3.5), between(-1, 1)), 0.3, 0.35, 1.3);
    tween({ seconds: 0.4, easing: ease.linear, update: (k) => { dealerSeat.position.y = VAT.full - CHEST - 0.9 * k; } });

    const { hide } = rig;
    surface.value = VAT.full - 0.03;
    melted.value = 0;
    const soft = melting(hide, melted, surface, brew.colour);
    root.traverse((part) => { if (part.material === hide) part.material = soft; });
    for (const under of [...rig.hips, rig.tail[0]]) under.visible = false;
    const [hat] = rig.hat.children;
    cellar.inside.attach(hat);
    return hat;
  }

  function boil(level, wax) {
    brew.level = bubbling.y = level;
    brew.wax(wax);
  }

  async function melt(victim, hat) {
    const { root } = victim;
    const home = hat.position.clone();
    const lies = new Vector3(inVat.x - 0.62, VAT.full + 0.03, inVat.z + 0.5);
    const turned = hat.rotation.clone();
    let spat = 0;
    victim.act('melt');
    cue('melting', CANDLE.melts);
    steaming = 1;
    await tween({ seconds: CANDLE.melts, easing: ease.linear, update: (k) => {
      const t = k * CANDLE.melts;
      root.position.y = VAT.full - keys(t, [0, CHEST], [0.16, 2], [0.5, CHEST - 0.08], [1.1, CHEST + 0.2], [1.75, 2.72], [1.95, 2.8], [CANDLE.melts, 3.5]);
      melted.value = keys(t, [0.2, 0], [1.5, 0.8], [2, 1]);
      boil(VAT.full, keys(t, [0.3, 0], [CANDLE.melts, 0.45]));
      const floating = keys(t, [0, 0], [0.45, 1]);
      hat.position.lerpVectors(home, lies, floating);
      hat.position.y += 0.9 * Math.sin(floating * Math.PI) + 0.018 * Math.sin(t * 7) * floating;
      hat.rotation.set(turned.x * (1 - floating) + 0.12 * Math.sin(t * 5), turned.y + 1.1 * t, turned.z * (1 - floating) + 0.1 * Math.cos(t * 4));
      if (t < spat || t > 1.7) return;
      spat = t + 0.13;
      drops.splash(inVat, 7, 2.6, 0.45);
    } });
    root.visible = dealerSeat.visible = false;
    dieOf(victim, 1);
  }

  // Boiled down to what will go in a jar, and the hat with it.
  async function reduce(hat) {
    const { x, y, z } = hat.position;
    cue('reducing', CANDLE.reduces);
    steaming = 2.6;
    await tween({ seconds: CANDLE.reduces, easing: ease.inOut, update: (k) => {
      boil(MathUtils.lerp(VAT.full, VAT.reduced, k), MathUtils.lerp(0.45, 1, k));
      hat.position.set(MathUtils.lerp(x, inVat.x - 0.35, k), MathUtils.lerp(y, VAT.reduced, k) - 0.42 * MathUtils.smoothstep(k, 0.3, 0.95), z);
      hat.rotation.z = 0.8 * k;
    } });
    hat.visible = false;
    steaming = 0.5;
  }

  async function pour() {
    const spout = new Vector3();
    const full = jar.position.y + JAR.wax;
    cue('vatTips');
    await tween({ seconds: CANDLE.tips, easing: ease.inOut, update: (k) => vat.tip(1.12 * k) });
    cue('pouring', CANDLE.pours);
    stream.visible = true;
    const runs = CANDLE.pours + 0.2;
    await tween({ seconds: runs, easing: ease.linear, update: (k) => {
      const t = k * runs;
      vat.tip(MathUtils.lerp(1.12, 1.4, k));
      vat.spoutAt(spout);
      const poured = MathUtils.clamp((t - 0.36) / (CANDLE.pours - 0.3), 0, 1);
      const bottom = Math.max(spout.y - 0.5 * GRAVITY * t * t, MathUtils.lerp(jar.position.y + 0.02, full, poured));
      const top = spout.y - 0.5 * GRAVITY * Math.max(0, t - CANDLE.pours + 0.26) ** 2;
      const wide = between(0.9, 1.1);
      jar.userData.fill(poured);
      stream.position.copy(spout).setY(top);
      stream.scale.set(wide, Math.max(0.001, top - bottom), wide);
      stream.visible = top > bottom;
    } });
    stream.visible = false;
    await wait(0.15);
  }

  // The chair comes back up the way it went, and the floor closes under it.
  function putBack() {
    stage.firelight = 0;
    stage.brightness = EXECUTION.dim;
    dealerSeat.visible = true;
    tween({ seconds: 0.5, update: (k) => { dealerSeat.position.y = -2.4 * (1 - k); } }).then(() => {
      hatch.close().then(() => {
        cue('hatchShut');
        cellar.group.visible = false;
        dealerSeat.renderOrder = 0;
        steaming = 0;
      });
    });
  }

  // ---------------------------------------------------------------- and back over it

  async function light(horse, { seat }) {
    const { rig } = horse;
    const spot = seatPoint(seat, SPOT.reach, TABLE.height, seat < SEATS / 2 ? SPOT.inward : -SPOT.inward);
    const until = through('lightUp');
    const inHoof = new Vector3();
    const label = new Vector3();
    const stands = horse.root.getWorldPosition(new Vector3());
    const facing = spot.clone().sub(stands).setY(0).normalize();
    const set = { amount: 0 };
    const hold = () => {
      if (set.amount === 1) return;
      rig.held.getWorldPosition(inHoof).addScaledVector(facing, 0.6 * JAR.radius);
      inHoof.y -= 0.45 * JAR.height;
      jar.position.lerpVectors(inHoof, spot, set.amount);
      jar.position.y = Math.max(jar.position.y, spot.y);
      jar.lookAt(label.copy(facing).multiplyScalar(1 - set.amount).addScaledVector(spot, -set.amount).setY(0).add(jar.position));
    };
    rig.knees[0].add(match);
    match.position.copy(IN_LEFT_HOOF);
    match.rotation.set(Math.PI / 2, 0, 0);
    match.userData.burn(0);
    horse.act('lightUp');
    turnToward(horse, spot);
    tween({ seconds: WICK.down * GESTURE_SECONDS.lightUp, easing: ease.linear, update: hold });

    const seconds = WICK.let * GESTURE_SECONDS.lightUp;
    const before = (forward, left, y) => new Vector3(stands.x + forward * facing.x + left * facing.z, y, stands.z + forward * facing.z - left * facing.x);
    const overTable = (k, y) => new Vector3(k * spot.x, y, k * spot.z);
    sweep([
      [0, before(2.55, 0.2, 2.15), before(0.95, 0.03, 2.22)],
      [WICK.lit * GESTURE_SECONDS.lightUp, before(2.15, 0.05, 2.14), before(1, -0.03, 2.12)],
      [WICK.down * GESTURE_SECONDS.lightUp, overTable(0.2, 1.5), overTable(1, 1.35)],
      [seconds + 0.2, overTable(0.28, 1.46), overTable(1, 1.34)],
    ], 46, 40, 0);

    await until(WICK.struck);
    cue('matchStrike');
    tween({ seconds: 0.3, easing: ease.linear, update: (k) => match.userData.burn(k < 0.3 ? 6 * k : MathUtils.lerp(1.8, 1, (k - 0.3) / 0.7)) });
    await until(WICK.lit);
    cue('candleLit');
    tween({ seconds: 0.35, update: jar.userData.light });
    await until(WICK.lit + 0.13);
    match.userData.burn(0);
    const tip = () => match.localToWorld(new Vector3(0, 0.25, 0));
    tween({ seconds: 0.5, easing: ease.linear, update: () => smoke.puff(tip(), new Vector3(0, 0.2, 0), 0.02, 0.5, 1.2) }).then(() => match.removeFromParent());
    await until(WICK.down - 0.08);
    tween({ seconds: 0.08 * GESTURE_SECONDS.lightUp, easing: ease.gentle, update: (k) => { set.amount = k; } });
    await until(WICK.down);
    jar.position.copy(spot);
    cue('jarDown');
    onTable = true;
    burnDown(made);
    await until(WICK.let + 0.12);
  }

  function burnDown(candle) {
    wait(CANDLE.burns).then(() => onTable && candle === made && snuff(candle, 2));
  }

  function snuff(candle, seconds) {
    const wick = () => jar.localToWorld(new Vector3(0, JAR.wick, 0));
    onTable = false;
    jar.userData.light(0);
    return tween({ seconds, easing: ease.linear, update: () => candle === made && smoke.puff(wick(), new Vector3(0, 0.22, 0), 0.02, 0.35, 1.6) }).then(() => {
      if (candle !== made) return;
      for (let n = 0; n < 25; n++) smoke.puff(jar.position, new Vector3().randomDirection().multiplyScalar(0.4), 0.16, 0.8, 1.8);
      jar.visible = false;
      cue('poof');
    });
  }

  const bubble = new Vector3();
  let owed = 0;

  return {
    kill,
    props: new Mesh(painted(new IcosahedronGeometry(0.01), '#fff'), melting(createHide(), melted, surface, TALLOW)),
    get loose() {
      if (!onTable) return [];
      const candle = made;
      return [{ object: jar, kind: 'pint', thrown: () => snuff(candle, 4) }];
    },
    update(dt, time) {
      cellar.update(time, dt);
      jar.userData.flicker(time);
      steam.update(dt, time);
      if (!steaming) return;
      owed += dt * 60 * steaming;
      for (; owed >= 1; owed--) {
        bubble.set(between(-0.8, 0.8), 0, between(-0.8, 0.8)).add(bubbling);
        steam.puff(bubble, new Vector3(0, between(0.4, 1.3), 0), 0.2, 0.16, 1.7);
      }
    },
  };
}

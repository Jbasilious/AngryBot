// Horse Games: big air. One horse, one hill, as many goes as you like. This file puts the hill, the horse, the crowd, the
// sound and the graphics together and says what happens when: title, gate, run, and the next run once the player asks for it.

import { change, settings } from '../settings.js';
import { createBill } from './bill.js';
import { createCamera } from './camera.js';
import { createClutter } from './clutter.js';
import { advice } from './coach.js';
import { COURSE, onKicker } from './course.js';
import { joinDiscord } from './discord.js';
import { HABITS, createHabits } from './habits.js';
import { controls, createHud, dollars, points } from './hud.js';
import { createInput } from './input.js';
import { keep, record } from './record.js';
import { createRide } from './ride.js';
import { LOOKS } from './rider/looks.js';
import { createRider } from './rider/rider.js';
import { drawClutter } from './scene/clutter.js';
import { createEffects } from './scene/effects.js';
import { createSnow } from './scene/snow.js';
import { createStage } from './scene/stage.js';
import { createTrees } from './scene/trees.js';
import { createVenue } from './scene/venue.js';
import { createSound } from './sound.js';
import { count, nameTrick, scoreTrick } from './tricks.js';
import { STEP } from './tuning.js';

const BAILS = ['Straight to glue', 'Call the vet', 'Full scorpion', 'Faceplant', 'Unstable', 'Hold your horses', 'Neigh'];
const LINGERS = 2.5;         // seconds of riding away from a landing before it says how to go again
const POP_PACE = 0.45;       // how fast time goes by for a moment after a perfect pop,
const HIT_PACE = 0.22;       // and after a really hard knock
const HARD = 19;             // a knock this fast is worth slowing down for
const STRIKE = 6;            // this many jerries over in one go

const stage = createStage(document.querySelector('canvas'));
stage.scene.add(...createSnow(stage.quality), ...[createTrees(stage.quality)].flat());
const venue = createVenue(stage);
const clutter = createClutter(hear);
const drawn = drawClutter(clutter);
stage.scene.add(...drawn.meshes);
const effects = createEffects(stage);
const view = createCamera(stage);
const sound = createSound();
const bill = createBill();
const ride = createRide(hear, clutter, (weight, out) => rider.joint(ride, weight, out));
const hud = createHud(press);
const habits = createHabits((name) => sound.play(name));
const stick = createInput({ ...controls, press, onTouch });
const hands = { x: 0, y: 0, roll: 0, button: false };

let rider = null;
let touch = matchMedia('(pointer: coarse)').matches;
let time = 0;
let cut = true;            // the camera jumps to where it should be rather than moving there
let slow = { left: 0, pace: 1 };
let sharp = 0;             // until when no other knock slows time down,
let puffed = 0;            // or throws up snow
let excitement = 0.2;
let turns = 0;             // whole flips and half spins so far, to call them out
let landed = false;
let away = 0;              // how long the horse has been riding away from its landing

// ------------------------------------------------------------------ what happens when

function onTouch(now) {
  sound.unlock();
  if (touch === now) return;
  touch = now;
  hud.touching(touch);
}

function saddle(index) {
  const look = LOOKS[(index + LOOKS.length) % LOOKS.length];
  if (rider) {
    stage.scene.remove(rider.root);
    rider.dispose();
  }
  habits.clear();
  rider = createRider(look, stage.scene);
  stage.scene.add(rider.root);
  keep({ look: LOOKS.indexOf(look) });
  hud.look(look);
}

function toGate() {
  ride.reset();
  habits.drop();
  rider.settle();
  clutter.reset();
  venue.reset();
  effects.clear();
  bill.clear();
  hud.hush();
  hud.records(record);
  landed = false;
  away = turns = slow.left = 0;
  cut = true;
  hud.phase = 'gate';
  sound.scene('run');
}

function toTitle() {
  toGate();
  habits.clear();
  hud.phase = 'title';
  sound.scene('title');
}

function dropIn() {
  ride.dropIn();
  hud.phase = 'run';
  sound.play('dropIn');
}

function again() {
  toGate();
  dropIn();
}

function press(name) {
  const { phase } = hud;
  if (name === 'mute') {
    change('muted', !settings.muted);
    hud.mute();
    sound.hearMute();
  } else if (name === 'leave') {
    if (phase !== 'title') toTitle();
  } else if (HABITS.includes(name)) {
    if (ride.mode !== 'tumble' && ride.mode !== 'rest') habits.take(name);
  } else if (phase === 'title') {
    if (name === 'left' || name === 'right') saddle(record.look + (name === 'left' ? -1 : 1));
    else if (name !== 'go' && name !== 'again') return;
    else toGate();
    sound.play('press');
  } else if (phase === 'gate') {
    if (name === 'go' || name === 'again') dropIn();
  } else if (name === 'again') {
    again();
  } else if (name === 'limp' && (ride.mode === 'snow' || ride.mode === 'air')) {
    ride.goLimp();
  } else if (name === 'go' && ride.mode === 'tumble') {
    ride.doll.buck();
  }
}

// ------------------------------------------------------------------ what the ride says

const HEARD = {
  gate(detail) {
    sound.play('gate', detail);
    venue.gate(detail.index, detail.through);
    if (detail.through) hud.call(detail.hit === 4 ? 'Full speed' : 'Boost', { brief: true });
  },
  takeoff(air) {
    sound.play('pop', air.pop);
    effects.burst(ride.position, ride.velocity, ride.normal, air.big ? 14 : 5);
    if (!air.big || landed) return;
    venue.launch(air.pop);
    sound.scene('air');
    view.shake(0.35);
    if (air.pop > 0.95) {
      hud.call('Perfect pop', { brief: true, kind: 'stomped' });
      slow = { left: 0.5, pace: POP_PACE };
    } else if (air.held) {
      hud.call('Late pop', { brief: true });
    }
  },
  grab: () => sound.play('grab'),
  release: () => sound.play('release'),
  land,
  limp,
  hit,
  loose({ free }) {
    sound.play('snap');
    if (free) hud.call('There goes the board', { brief: true });
  },
  buck() {
    sound.play('buck');
    effects.burst(ride.position, ride.velocity, ride.normal, 12);
    view.shake(0.4);
  },
  knock({ kind, speed }) {
    if (speed > 3) sound.play('knock', { kind, speed });
  },
  smash({ name }) {
    if (ride.mode === 'rest') return; // the bill is in
    bill.smash(name);
    excitement = Math.min(1, excitement + 0.12);
    if (name === 'jerry' && bill.downed.jerry === STRIKE) {
      hud.call('Strike', { brief: true, kind: 'stomped' });
      sound.play('cheer', 0.8);
      venue.cheer(0.7);
    } else if (name === 'toilet' && bill.downed.toilet === 1) {
      hud.call('Occupied', { brief: true });
    }
  },
  rest,
};

function hear(name, detail) {
  HEARD[name](detail);
}

function land(air) {
  const { name: kind, into } = air.landing;
  effects.burst(ride.position, ride.velocity, ride.normal, air.big ? into : 4);
  rider.jolt(into * 0.14);
  sound.play('land', kind);
  if (!air.big || landed) return;
  landed = true;
  const score = scoreTrick(air);
  const best = score > record.best;
  const thrill = Math.min(1, score / 22000);
  keep({ runs: record.runs + 1, ...(best && { best: score, bestTrick: nameTrick(air) }) });
  view.shake(kind === 'stomped' ? 0.75 : 0.95);
  hud.call({ stomped: 'Stomped', clean: 'Clean', sketchy: 'Sketchy' }[kind], { kind, under: best ? `${points(score)}, your best` : points(score) });
  sound.play('cheer', 0.3 + 0.7 * thrill);
  venue.cheer(0.3 + 0.7 * thrill);
  excitement = 0.6 + 0.4 * thrill;
  rider.celebrate(kind !== 'sketchy');
  if (best && score > 8000) {
    celebrate();
    sound.play('whinny');
  }
  venue.show({ title: nameTrick(air), big: points(score), small: LOOKS[record.look].name });
}

function limp(air) {
  habits.drop();
  excitement = 0.8;
  rider.celebrate(false);
  if (!landed) keep({ runs: record.runs + 1 });
  if (!air?.landing || landed) {
    sound.play('squeal');
    return;
  }
  sound.play('bail');
  sound.play('ohh');
  view.shake(1);
  hud.call(BAILS[Math.floor(Math.random() * BAILS.length)], { kind: 'bailed' });
  venue.show({ title: nameTrick(air), big: 'Ouch', small: LOOKS[record.look].name });
}

function hit({ part, speed, at }) {
  bill.hit(part, speed);
  sound.play('thump', speed);
  if (time > puffed) effects.burst(at, ride.velocity, ride.normal, Math.min(speed * 0.7, 14));
  puffed = time + 0.12;
  view.shake(Math.min(0.9, speed / 26));
  excitement = Math.min(1, excitement + speed / 200);
  if (speed < 11) return;
  sound.play('crunch', speed);
  if ((part === 'Skull' || part === 'Face') && rider.lose(ride.velocity)) sound.play('snap');
  if (speed < HARD || time < sharp) return;
  sharp = time + 2.2;
  slow = { left: 0.55, pace: HIT_PACE };
  sound.play('ohh');
}

function rest() {
  const worst = bill.total > record.worst;
  if (worst) keep({ worst: bill.total });
  hud.call(dollars(bill.total), { kind: 'bailed', under: worst ? 'Your biggest vet bill yet' : 'Vet bill', stays: true });
  venue.show({ title: 'Vet bill', big: dollars(bill.total), small: LOOKS[record.look].name });
  const thrill = Math.min(1, bill.total / 60000);
  sound.play('cheer', 0.3 + 0.7 * thrill);
  venue.cheer(0.3 + 0.7 * thrill);
  if (!worst || bill.total < 20000) return;
  celebrate();
}

function celebrate() {
  venue.fireworks();
  sound.play('firework');
  sound.play('record');
}

// ------------------------------------------------------------------ every frame

// The trick as it stands, and whether the horse could put it down the way it is turned now.
function trickNow() {
  const { mode, air } = ride;
  if (mode !== 'air' || !air.big || landed || air.time < 0.25) return {};
  const grabs = air.grab ? [...air.grabs, air.grab] : air.grabs;
  const name = nameTrick({ ...air, grabs });
  return { name: name === 'Straight Air' ? '' : name, sure: { stomped: 'good', clean: 'fine' }[air.ifNow] ?? '' };
}

function countTurns() {
  if (ride.mode !== 'air' || !ride.air.big || landed) return;
  const { flips, rolls, spun } = count(ride.air);
  const now = flips + rolls + spun / 180;
  if (now > turns) sound.play('rotation', now);
  turns = now;
  excitement = Math.min(1, Math.max(excitement, 0.55 + now * 0.035));
}

function move(dt) {
  // Once the jump is landed there is only steering left to do, and things to steer into.
  Object.assign(hands, stick, landed && ride.mode === 'snow' && { y: 0, button: false });
  const steps = Math.ceil(dt / STEP);
  for (let i = 0; i < steps; i++) {
    ride.step(hands, dt / steps);
    clutter.step(dt / steps);
  }
}

function run(dt) {
  countTurns();
  away = landed && ride.mode === 'snow' ? away + dt : 0;
  const over = ride.mode === 'rest' || away > LINGERS;
  const { z, x } = ride.position;
  if (ride.mode === 'snow' && !landed) excitement = 0.2 + 0.35 * (z / COURSE.lip) ** 2 + (onKicker(x, z) ? 0.15 * ride.load : 0);
  else excitement = Math.max(0.35, excitement - 0.04 * dt);
  hud.ride(ride, { ...trickNow(), bill, over, advice: advice(ride, stick, { touch, runs: record.runs, landed, over }) });
}

function frame(dt) {
  time += dt;
  slow.left = Math.max(0, slow.left - dt);
  const pace = dt * (1 - (1 - slow.pace) * Math.min(1, slow.left * 4));

  if (hud.phase === 'run') {
    move(pace);
    run(dt);
  } else if (hud.phase === 'gate') {
    hud.ride(ride, { bill, advice: advice(ride, stick, { touch, runs: record.runs }) });
  }
  if (hud.phase === 'title') view.pose(ride.position, time, dt);
  else view.follow(ride, pace, cut);
  cut = false;

  habits.update(pace);
  hud.habits(habits);
  rider.update(ride, habits, time, pace);
  drawn.update();
  effects.update(ride, pace);
  venue.excite(excitement);
  venue.update(time, dt, ride.body);
  stage.lightAround(ride.body);
  sound.update({
    mode: ride.mode, speed: ride.speed, slip: ride.slip, braking: ride.braking, tuck: ride.tuck, load: ride.load,
    height: ride.mode === 'tumble' ? ride.doll.height : ride.air?.height ?? 0, landsIn: ride.mode === 'air' ? ride.air.landsIn : 99, crowd: excitement,
  }, dt);
  stage.render(dt);
}

// ------------------------------------------------------------------ off it goes

hud.touching(touch);
hud.mute();
saddle(record.look);
toTitle();
let last = performance.now();
stage.renderer.setAnimationLoop((now) => {
  frame(Math.min(0.1, Math.max(0.001, (now - last) / 1000)));
  last = now;
});
joinDiscord().catch((problem) => console.warn('Discord did not answer', problem));

if (import.meta.env.DEV) Object.assign(window, { horseGames: { frame, ride, habits, stick, stage, hud, bill, clutter, record, press } });
// Vite reloads the page whenever a source file is saved. It waits for this first, so that no run is lost to it.
if (import.meta.hot) import.meta.hot.on('vite:beforeFullReload', async () => {
  while (hud.phase !== 'title') await new Promise((done) => setTimeout(done, 500));
});

// The parts of Horse Games that run without a screen: riding, crashing, what gets knocked over, and what it costs.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { createBill } from './bill.js';
import { createClutter } from './clutter.js';
import { COURSE, surface } from './course.js';
import { createHabits } from './habits.js';
import { createRide } from './ride.js';
import { nameTrick, scoreTrick } from './tricks.js';
import { DOSES, STEP } from './tuning.js';

const HANDS_OFF = { x: 0, y: 0, roll: 0, button: false };
const FASTEST = 75;

function game() {
  const heard = [];
  const say = (name, detail) => heard.push([name, detail]);
  const clutter = createClutter(say);
  const ride = createRide(say, clutter);
  ride.dropIn();
  const times = (name) => heard.filter(([it]) => it === name).length;
  // Rides until `done`. On the way down it tucks and pops; from the lip on, `stick` says what is held.
  const until = (done, stick = HANDS_OFF, every = () => {}) => {
    for (let time = 0; time < 90 && !done(); time += STEP) {
      const uphill = ride.mode === 'snow' && ride.position.z < COURSE.lip;
      const toLip = COURSE.lip - ride.position.z;
      ride.step(uphill ? { ...HANDS_OFF, y: 1, button: toLip < 60 && toLip > 6 } : { ...HANDS_OFF, ...stick }, STEP);
      clutter.step(STEP);
      every();
    }
    assert.ok(done(), `still in ${ride.mode} at ${ride.position.z.toFixed(0)} m`);
  };
  return { ride, clutter, heard, times, until };
}

test('a jump with nothing held lands', () => {
  const { ride, times, until } = game();
  until(() => times('land') > 0);
  assert.equal(times('limp'), 0);
  assert.equal(ride.mode, 'snow');
  assert.ok(ride.position.z > COURSE.lip + 100);
});

test('a flip held into the ground ends in a crash that stays in one piece and stops', () => {
  const { ride, times, until } = game();
  const { body } = ride.doll;
  const bones = [['leftHip', 'leftKnee'], ['rightKnee', 'rightHock'], ['leftHock', 'leftAnkle'], ['leftShoulder', 'leftElbow'], ['rightElbow', 'rightWrist'], ['poll', 'muzzle']]
    .map(([a, b]) => ({ a: body[a], b: body[b], length: body[a].stands.distanceTo(body[b].stands) }));
  let steps = 0;
  let squashed = 0;
  until(() => ride.mode === 'rest', { y: -1 }, () => {
    if (ride.mode !== 'tumble') return;
    assert.ok(ride.doll.speed < FASTEST, `going ${ride.doll.speed.toFixed(0)} m/s`);
    const stretches = bones.map(({ a, b, length }) => a.at.distanceTo(b.at) / length);
    assert.ok(Math.max(...stretches) < 1.2, `a bone is ${Math.max(...stretches).toFixed(2)} times its length`);
    steps++;
    if (Math.min(...stretches) < 0.85) squashed++;
  });
  assert.ok(squashed < steps * 0.01, `squashed for ${squashed} of ${steps} steps`);
  assert.equal(times('land'), 0);
  assert.equal(times('limp'), 1);
  assert.equal(times('rest'), 1);
  assert.ok(times('hit') > 3);
});

test('going limp on the run-in still goes over the gap', () => {
  const { ride, until } = game();
  until(() => ride.position.z > 150);
  ride.goLimp();
  let highest = 0;
  until(() => ride.mode === 'rest', HANDS_OFF, () => { highest = Math.max(highest, ride.doll.height); });
  assert.ok(highest > 20);
  assert.ok(ride.doll.centre.z > COURSE.lip + 130);
});

test('a buck throws it up again until there are none left', () => {
  const { ride, times, until } = game();
  until(() => ride.position.z > 150);
  ride.goLimp();
  const { doll } = ride;
  const bucks = doll.bucks;
  doll.buck();
  ride.step(HANDS_OFF, STEP);
  const upward = doll.velocity.dot(doll.normal);
  assert.ok(upward > 5, `${upward.toFixed(1)} m/s off the snow`);
  for (let i = 0; i < bucks; i++) doll.buck();
  assert.equal(times('buck'), bucks);
  assert.equal(doll.bucks, 0);
});

test('a pile goes over once, and stands again after a reset', () => {
  const smashed = [];
  const clutter = createClutter((name, detail) => name === 'smash' && smashed.push(detail));
  const bottle = clutter.things.find(({ kind }) => kind === 'malort');
  const horse = { at: bottle.home.clone().add(new Vector3(0, 0, -0.8)), radius: 0.5, moving: new Vector3(0, 0, 30) };
  clutter.near(horse.at);
  const { speed, solid } = clutter.knock(horse, 260);
  assert.ok(speed > 25 && solid);
  for (let time = 0; time < 4; time += STEP) clutter.step(STEP);
  assert.ok(bottle.at.distanceTo(bottle.home) > 1);
  assert.ok(smashed.includes(bottle.pile));
  assert.equal(new Set(smashed).size, smashed.length);

  clutter.reset();
  assert.ok(clutter.things.every(({ at, home, awake, pile }) => at.equals(home) && !awake && !pile.down));
});

test('a jerry is knocked out of its skis, and everything comes to rest on the snow', () => {
  const clutter = createClutter(() => {});
  const jerry = clutter.things.find(({ kind }) => kind === 'jerry');
  const gear = clutter.things.filter((thing) => thing.pile === jerry.pile && thing !== jerry);
  assert.deepEqual(gear.map(({ kind }) => kind), ['ski', 'pole', 'ski', 'pole']);
  const horse = { at: jerry.home.clone().add(new Vector3(0, 0, -1)), radius: 0.5, moving: new Vector3(0, 0, 30) };
  clutter.near(horse.at);
  const { speed, solid } = clutter.knock(horse, 260);
  assert.ok(speed > 20 && !solid);
  for (let time = 0; time < 40 && clutter.things.some(({ awake }) => awake); time += STEP) clutter.step(STEP);
  for (const { kind, at, awake, pile } of clutter.things.filter((thing) => thing.pile.down)) {
    assert.ok(!awake, `a ${kind} of pile ${pile.number} is still moving`);
    assert.ok(Math.abs(at.y - surface(at.x, at.z)) < 1.8, `a ${kind} is ${(at.y - surface(at.x, at.z)).toFixed(1)} m off the snow`);
  }
  for (const thing of gear) assert.ok(thing.at.distanceTo(jerry.at) > 2);
});

test('the bill adds up and can be cleared', () => {
  const bill = createBill();
  bill.hit('Skull', 20);
  const skull = bill.total;
  bill.hit('Skull', 30);
  assert.ok(bill.last.cost > skull);
  bill.smash('toilet');
  bill.smash('toilet');
  assert.equal(bill.downed.toilet, 2);
  assert.equal(bill.last.name, 'Portaloo');
  assert.ok(bill.total > skull + bill.last.cost * 2);
  bill.clear();
  assert.deepEqual([bill.total, bill.last, bill.downed], [0, null, {}]);
});

test('tricks are named and scored by what was done', () => {
  const turn = Math.PI * 2;
  const air = (done) => ({ flip: 0, spin: 0, roll: 0, grabs: [], highest: 30, distance: 180, pop: 0.5, landing: { name: 'clean' }, ...done });
  assert.equal(nameTrick(air()), 'Straight Air');
  assert.equal(nameTrick(air({ flip: -2 * turn })), 'Double Backflip');
  assert.equal(nameTrick(air({ flip: -2 * turn, spin: 2.5 * turn, grabs: [{ name: 'Method', seconds: 1 }] })), 'Backside Double Cork 900 Method');
  assert.equal(nameTrick(air({ roll: turn })), 'Barrel Roll');
  assert.ok(scoreTrick(air({ flip: 3 * turn })) > scoreTrick(air({ flip: 2 * turn })));
  assert.ok(scoreTrick(air({ flip: turn, landing: { name: 'sketchy' } })) < scoreTrick(air({ flip: turn, landing: { name: 'stomped' } })));
});

test('habits are seen to one at a time, take hold, and wear off', () => {
  const begun = [];
  const habits = createHabits((name) => begun.push(name));
  const pass = (seconds) => { for (let time = 0; time < seconds; time += 1 / 60) habits.update(1 / 60); };
  for (const name of ['inject', 'smoke', 'smoke', 'twist', 'malort']) habits.take(name);
  pass(1);
  assert.deepEqual(begun, ['inject']);
  assert.deepEqual([habits.doing, habits.fold], ['inject', 0]);
  pass(Object.values(DOSES).reduce((sum, { seconds }) => sum + seconds, 0));
  assert.deepEqual(begun, ['inject', 'smoke', 'twist', 'malort']);
  assert.equal(habits.doing, null);
  assert.ok(habits.fold > 0.95 && habits.mellow > 0.5 && habits.mellow < 0.7);

  habits.drop();
  assert.ok(habits.fold > 0.95 && !Object.values(habits.kept).some(Boolean));
  pass(90);
  assert.ok(habits.fold < 0.01 && habits.mellow < 0.01);

  habits.take('inject');
  pass(4);
  habits.clear();
  pass(1);
  assert.equal(habits.fold, 0);
});

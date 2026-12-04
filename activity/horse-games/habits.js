// What the horse is on, and what its hooves are busy with. None of it helps. How it looks is up to rider/stash.js and
// rider/rider.js. `begin(name)` hears each thing as the horse gets round to it.

import { MathUtils } from 'three';
import { DOSES } from './tuning.js';

export const HABITS = Object.keys(DOSES);

export function createHabits(begin) {
  const waiting = [];
  const taken = { fold: { much: 0, left: 0 }, mellow: { much: 0, left: 0 } };
  const habits = {
    doing: null,                             // which of them it is at,
    far: 0,                                  // and how far through that it is, 0 to 1
    kept: { inject: 0, smoke: 0, malort: 0 }, // for how many more seconds the last one stays stuck in it
    fold: 0,                                 // how far the fent has folded it, 0 to 1
    mellow: 0,                               // how droopy the joints have made it, 0 to 1
    busy: (name) => habits.doing === name || waiting.includes(name),
    take, drop, clear, update,
  };

  // It only has two hooves: one thing at a time, in the order they were asked for.
  function take(name) {
    if (!habits.busy(name)) waiting.push(name);
  }

  // Lets go of everything in its hooves, its mouth and its neck, but stays as high as it was.
  function drop() {
    waiting.length = 0;
    habits.doing = null;
    for (const name in habits.kept) habits.kept[name] = 0;
  }

  function clear() {
    drop();
    for (const effect of Object.values(taken)) effect.much = 0;
    habits.fold = habits.mellow = 0;
  }

  function goIn({ does, adds, lasts, stays }) {
    habits.kept[habits.doing] = stays;
    if (!does) return;
    taken[does].much = Math.min(1, taken[does].much + adds);
    taken[does].left = lasts;
  }

  function update(dt) {
    for (const name in habits.kept) habits.kept[name] = Math.max(0, habits.kept[name] - dt);
    if (!habits.doing && waiting.length) {
      habits.doing = waiting.shift();
      habits.far = 0;
      begin(habits.doing);
    }
    if (habits.doing) {
      const dose = DOSES[habits.doing];
      const before = habits.far;
      habits.far = Math.min(1, before + dt / dose.seconds);
      if (before < dose.goesIn && habits.far >= dose.goesIn) goIn(dose);
      if (habits.far === 1) habits.doing = null;
    }
    for (const { does, takesHold, wearsOff } of Object.values(DOSES)) {
      if (!does) continue;
      const effect = taken[does];
      effect.left -= dt;
      if (effect.left < 0) effect.much = Math.max(0, effect.much - dt / wearsOff);
      habits[does] = MathUtils.damp(habits[does], effect.much, takesHold, dt);
    }
  }

  return habits;
}

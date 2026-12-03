// What to tell a rider who does not know the controls yet, at the moment it is worth knowing.

import { COURSE, onKicker } from './course.js';
import { POP } from './tuning.js';

const KEYS = { steer: 'ARROWS', tuck: 'UP', pop: 'SPACE', turn: 'an ARROW', grab: 'SPACE', roll: 'Q or E', limp: 'X' };
const THUMBS = { steer: 'Left thumb', tuck: 'the stick up', pop: 'POP', turn: 'the stick', grab: 'GRAB', roll: 'ROLL', limp: 'BAIL' };
const LESSONS = 4;

// `runs` is how many the rider has ever had: the first few get the whole lesson, after that only the timing.
export function advice(ride, stick, { touch, runs, landed = false, over = false }) {
  const say = touch ? THUMBS : KEYS;
  const { mode, position: { x, z }, air, doll } = ride;
  const learning = runs < LESSONS;
  if (mode === 'gate') return touch ? '' : 'SPACE to drop in';
  if (over) return touch ? '' : 'ENTER to go again';
  if (mode === 'tumble') {
    if (!doll.bucks || (!learning && doll.bucks < 3)) return '';
    return touch ? 'BUCK to bounce again' : 'SPACE to bounce again, ARROWS to aim';
  }
  if (landed) return '';
  if (mode === 'snow' && z < COURSE.lip && onKicker(x, z)) {
    if (ride.load > 0 && COURSE.lip - z < POP.sweetSpot + 6) return 'Let go!';
    if (ride.load > 0) return learning ? `Keep holding, and aim a trick with ${say.turn}` : '';
    return `Hold ${say.pop}`;
  }
  if (!learning) return '';
  if (mode === 'snow') {
    if (z > COURSE.lip) return '';
    return z < 130 ? `${say.steer} to steer: the gates make you faster` : `Hold ${say.tuck} to tuck`;
  }
  if (mode !== 'air' || !air.big) return '';
  if (air.landsIn < 1.5) return stick.x || stick.y || stick.roll || stick.button ? 'Let go to land it' : '';
  const turned = Math.abs(air.flip) + Math.abs(air.spin) + Math.abs(air.roll);
  if (turned < 2) return `Hold ${say.turn} to flip or spin`;
  if (!air.grab && !air.grabs.length) return `Hold ${say.grab} to grab the board`;
  if (runs === 1 && air.landsIn > 3) return `${say.limp} to let go of everything`;
  if (runs > 1 && !air.roll && air.landsIn > 3) return `Hold ${say.roll} to go over sideways`;
  return '';
}

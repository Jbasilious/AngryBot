// Everything a horse can do with its body, by name: its gestures, its moods, and what it fidgets with.
//
// A gesture is a one-off: a function that adds to the rig's joints as `k` runs from 0 to 1 (how long it takes is
// in tuning.js). The gestures live in gestures/ by when they happen, the moods in gestures/moods.js.

import { ANSWERING } from './gestures/answering.js';
import { BRAWLING } from './gestures/brawl.js';
import { DEALING } from './gestures/dealer.js';
import { EMOTING } from './gestures/emotes.js';
import { FIDGETING } from './gestures/fidgets.js';
import { MOODS } from './gestures/moods.js';
import { PLAYING } from './gestures/playing.js';
import { RESULTS } from './gestures/results.js';
import { SMOKING } from './gestures/smoking.js';

export { MOODS };
export { TANTRUM_SLAMS } from './gestures/results.js';
export { BANANA_RELEASE } from './gestures/emotes.js';
export { FLIP_HEAVE, FLIP_LIFT, FLIP_STANCE, PUMMEL_BLOWS, PUMMEL_STANCE } from './gestures/brawl.js';

export const GESTURES = { ...PLAYING, ...RESULTS, ...ANSWERING, ...DEALING, ...FIDGETING, ...BRAWLING, ...SMOKING, ...EMOTING };

// Gestures that end in exactly the pose a mood holds, so that a horse in that mood takes it up without easing in.
export const ENDS_HELD = { tantrum: MOODS.angry.hold, beaten: MOODS.outCold.hold };

// What a seated horse with nothing to do picks from: players, and the dealer.
export const FIDGETS = [
  'drum', 'scratch', 'stretch', 'peekLeft', 'peekRight', 'sniff', 'checkCards',
  'yawn', 'crackNeck', 'hatShake', 'swatFly', 'countBananas', 'nodOff', 'smoke',
];
export const DEALER_FIDGETS = ['adjustTie', 'shuffle', 'checkWatch', 'drum', 'crackNeck', 'swatFly', 'yawn', 'smoke'];

// Gestures small enough to play over a mood's held pose; the rest ease the held pose away while they play.
export const SMALL_GESTURES = new Set([
  'tap', 'wave', 'push', 'spread', 'nudge', 'knock', 'twitch', 'deal', 'flip', 'sweep', 'clear', 'drum', 'wince',
]);

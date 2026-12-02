// The room when nothing is happening: a busier bar muffled behind the wall. A handful of nodes that run forever;
// the odd event is a timer, never a frame.

import { filter, noise, noiseSource, tone, wobble } from './kit.js';

const FOREVER = 1e9;

export function startRoom(out) {
  murmur(out);
  every(14, 40, () => beyondTheWall(out, out.context.currentTime));
}

function every(soonest, latest, happen) {
  setTimeout(() => {
    happen();
    every(soonest, latest, happen);
  }, (soonest + Math.random() * (latest - soonest)) * 1000);
}

function murmur(out) {
  const context = out.context;
  const crowd = new GainNode(context, { gain: 2.2 });
  wobble(context, crowd.gain, context.currentTime, FOREVER, 0.07, 1.1);
  const source = noiseSource(context);
  source.connect(filter(context, 'bandpass', 300, 0.9)).connect(filter(context, 'lowpass', 420)).connect(crowd).connect(out);
  source.start();
}

// Through the wall: a burst of laughter, or a door, or a glass set down hard.
function beyondTheWall(out, t) {
  const muffled = filter(out.context, 'lowpass', 380);
  muffled.connect(out);
  const happening = Math.floor(Math.random() * 3);
  if (happening === 0) {
    for (let i = 0; i < 5; i++) noise(muffled, t + i * 0.16, { freq: 320, q: 2, peak: 0.6, attack: 0.03, decay: 0.12 });
  } else if (happening === 1) {
    tone(muffled, t, { freq: 70, to: 45, peak: 1.4, decay: 0.3 });
  } else {
    tone(muffled, t, { freq: 140, to: 100, peak: 0.8, decay: 0.12 });
  }
  setTimeout(() => muffled.disconnect(), 2000);
}

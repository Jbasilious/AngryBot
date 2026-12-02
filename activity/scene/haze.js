// The fog that hangs in the room once its horses have smoked too many joints in a row, and slowly clears.

import { FogExp2, MathUtils } from 'three';
import { HAZE } from '../tuning.js';

export function createHaze(scene) {
  // There from the start at no density, because fog appearing later would rebuild every shader in the room at once.
  const fog = new FogExp2(HAZE.colour, 0);
  scene.fog = fog;
  let level = 0;

  return {
    // `fogging` is how hard smoke is being blown into the room right now, by everyone together.
    update(dt, fogging) {
      level = MathUtils.clamp(level + dt * (fogging * HAZE.fill - 1 / HAZE.clears), 0, 1);
      fog.density = HAZE.thickest * Math.sqrt(level);
    },
  };
}

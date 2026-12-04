// The light on the table: the lamp hanging over it, the one light in the room that casts shadows, and a
// soft fill for the light bounced round the room. The lamps, signs and machines round the walls bring
// their own (room.js).

import { Color, HemisphereLight, SpotLight } from 'three';
import { TABLE } from './layout.js';

const FIRE = new Color('#ff5a14');

// Returns `firelight(k, colour)`, which has something burning light the room as well, from 0 to 1: a fire, unless it is told
// what colour.
export function addLights(scene) {
  // Thrown from well above the lamp's shade, so the table is evenly lit edge to edge.
  const lamp = new SpotLight('#ffdcb2', 230, 0, 0.62, 0.85);
  lamp.position.set(0, 7.2, 0.45);
  lamp.target.position.set(0, TABLE.height, 0.3);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.camera.near = 3;
  lamp.shadow.camera.far = 9;
  lamp.shadow.bias = -0.0003;
  lamp.shadow.normalBias = 0.025;

  const bounce = new HemisphereLight('#d6b89c', '#8c5f3e', 1.5);
  scene.add(lamp, lamp.target, bounce);

  const still = { color: bounce.color.clone(), intensity: bounce.intensity };
  return (k, colour = FIRE) => {
    bounce.color.copy(still.color).lerp(colour, Math.min(1, k));
    bounce.intensity = still.intensity * (1 + 3 * k);
  };
}

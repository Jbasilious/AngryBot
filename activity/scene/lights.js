// The light on the table: the lamp hanging over it, the one light in the room that casts shadows, and a
// soft fill for the light bounced round the room. The lamps, signs and machines round the walls bring
// their own (room.js).

import { HemisphereLight, SpotLight } from 'three';
import { TABLE } from './layout.js';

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
}

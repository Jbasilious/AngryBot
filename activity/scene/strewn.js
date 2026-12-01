// Bananas thrown at the dealer, lying wherever they came to rest around the room. Once still they are drawn
// together as one instanced mesh, so a room littered with them costs no more than a single banana. Past the most
// it holds, the oldest one goes to make room.

import { InstancedMesh, Object3D } from 'three';
import { BANANAS, createBanana } from './bananas.js';
import { overTable } from './mess.js';

const MOST = 400;
const THROWN = BANANAS.at(-1).value;

export function createStrewn(scene) {
  const model = createBanana(THROWN);
  const mesh = new InstancedMesh(model.geometry, model.material, MOST);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.count = 0;
  mesh.frustumCulled = false; // its bounds would have to grow with every banana; they cover the room anyway
  scene.add(mesh);
  const lying = []; // the matrix of each banana lying still, by instance
  let oldest = 0;
  const placed = new Object3D();

  function show() {
    mesh.count = lying.length;
    lying.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.instanceMatrix.needsUpdate = true;
  }

  return {
    // A loose banana, thrown at the dealer: a mesh in the scene, to be thrown with `mess.toss`.
    banana() {
      const banana = createBanana(THROWN);
      scene.add(banana);
      return banana;
    },
    // A banana that has come to rest joins the rest lying still, and its own mesh goes.
    lay(banana) {
      banana.updateMatrix();
      const matrix = banana.matrix.clone();
      scene.remove(banana);
      if (lying.length < MOST) lying.push(matrix);
      else lying[oldest++ % MOST] = matrix;
      show();
    },
    // The bananas lying on the table, taken out from among the rest as loose meshes, for when the table goes over.
    pickUpFromTable(table) {
      const loose = [];
      for (let i = lying.length - 1; i >= 0; i--) {
        placed.position.setFromMatrixPosition(lying[i]);
        if (placed.position.y < 0.3 || !overTable(placed.position, table)) continue;
        const banana = createBanana(THROWN);
        lying[i].decompose(banana.position, banana.quaternion, banana.scale);
        scene.add(banana);
        loose.push(banana);
        lying.splice(i, 1);
      }
      oldest = 0;
      if (loose.length) show();
      return loose;
    },
  };
}

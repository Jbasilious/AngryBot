// Bananas thrown at the dealer, lying wherever they came to rest around the room until someone picks them up. Once
// still they are drawn together as one instanced mesh, so a room littered with them costs no more than a single
// banana. Past the most it holds, the oldest one goes to make room.

import { InstancedMesh, Vector3 } from 'three';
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
  const lying = []; // { id, matrix } of each banana lying still, by instance
  const loose = new Map(); // id → the mesh of each banana taken out from among them but not thrown yet
  const unclaimed = new Set(); // the ids of all of those and of any in the air
  let oldest = 0;
  const at = new Vector3();

  function show() {
    mesh.count = lying.length;
    lying.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
    mesh.instanceMatrix.needsUpdate = true;
  }

  function createLoose(id) {
    const banana = createBanana(THROWN);
    banana.userData.id = id;
    scene.add(banana);
    return banana;
  }

  // Takes the nth banana out from among those lying still, as a mesh of its own.
  function lift(n) {
    const [{ id, matrix }] = lying.splice(n, 1);
    const banana = createLoose(id);
    matrix.decompose(banana.position, banana.quaternion, banana.scale);
    oldest = 0;
    return banana;
  }

  // A banana that has come to rest joins the rest lying still, and its own mesh goes. One that was picked up while
  // it was still in the air here just goes.
  function lay(banana) {
    const { id } = banana.userData;
    scene.remove(banana);
    if (!unclaimed.has(id)) return;
    banana.updateMatrix();
    const still = { id, matrix: banana.matrix.clone() };
    if (lying.length < MOST) {
      lying.push(still);
    } else {
      const n = oldest++ % MOST;
      unclaimed.delete(lying[n].id);
      lying[n] = still;
    }
    show();
  }

  return {
    // A loose banana, thrown at the dealer: a mesh in the scene, to be thrown with `mess.toss`. `id` is what the
    // server calls it.
    banana(id) {
      unclaimed.add(id);
      return createLoose(id);
    },
    // Sees a thrown banana to where it comes to rest, once `landed` resolves.
    fly(banana, landed) {
      loose.delete(banana.userData.id);
      return landed.then(() => lay(banana));
    },
    // The bananas lying on the table, as loose meshes, for when the table is hit or goes over. They stay loose until
    // they are thrown.
    pickUpFromTable(table) {
      const before = lying.length;
      for (let n = lying.length - 1; n >= 0; n--) {
        at.setFromMatrixPosition(lying[n].matrix);
        if (at.y < 0.3 || !overTable(at, table)) continue;
        const banana = lift(n);
        loose.set(banana.userData.id, banana);
      }
      if (lying.length < before) show();
      return [...loose.values()];
    },
    // Calls `visit(id, at)` with where each banana that can be picked up is.
    eachLying(visit) {
      for (const { id, matrix } of lying) visit(id, at.setFromMatrixPosition(matrix));
      for (const [id, banana] of loose) visit(id, banana.position);
    },
    // Someone picked banana `id` up: a mesh in the scene where it lay, for the caller to remove, or null if it does not
    // lie anywhere here.
    take(id) {
      if (!unclaimed.delete(id)) return null;
      const banana = loose.get(id);
      if (banana) {
        loose.delete(id);
        return banana;
      }
      const n = lying.findIndex((still) => still.id === id);
      if (n < 0) return null;
      const lifted = lift(n);
      show();
      return lifted;
    },
  };
}

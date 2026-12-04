// The blimp: a long airship with HORSE GAMES down both sides, circling slowly over the stadium.

import { CanvasTexture, Mesh, MeshLambertMaterial, SRGBColorSpace, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COURSE, ground } from '../../course.js';
import { createBuilder } from './builder.js';
import { INK, chevrons, fitText, whenFontReady } from './paint.js';

const LENGTH = 38;
const GIRTH = 11;
const CENTRE_Z = COURSE.finish - 60;
const AROUND = { x: 190, z: 120 };
const ALTITUDE = 150;

export function createBlimp(quality) {
  const size = quality === 'high' ? 1024 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const paint = () => paintSkin(ctx, size);
  paint();
  whenFontReady(() => {
    paint();
    texture.needsUpdate = true;
  });

  const body = new SphereGeometry(1, 28, 16).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).scale(GIRTH, GIRTH, LENGTH);
  const fins = createBuilder();
  fins.box([0, 0, -LENGTH * 0.82], [0.8, GIRTH * 1.9, 11], INK.navy);
  fins.box([0, 0, -LENGTH * 0.82], [GIRTH * 1.9, 0.8, 11], INK.navy);
  fins.box([0, -GIRTH - 1.2, 3], [3.4, 3, 14], INK.navy);
  const fin = fins.geometry();
  fin.deleteAttribute('color');
  const mesh = new Mesh(mergeGeometries([body, fin]), new MeshLambertMaterial({ map: texture }));
  mesh.frustumCulled = false;
  const floor = ground(0, CENTRE_Z);

  return {
    mesh,
    update(time) {
      const angle = time * 0.045;
      mesh.position.set(Math.cos(angle) * AROUND.x, floor + ALTITUDE + Math.sin(time * 0.2) * 3, CENTRE_Z + Math.sin(angle) * AROUND.z);
      mesh.rotation.y = Math.atan2(-Math.sin(angle) * AROUND.x, Math.cos(angle) * AROUND.z);
    },
  };
}

// The skin is wrapped round the hull: across the canvas goes round it, down the canvas goes from nose to tail.
function paintSkin(ctx, size) {
  ctx.fillStyle = INK.navy;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#e9ecf7';
  ctx.fillRect(0, size * 0.18, size, size * 0.64);
  for (const [side, turn] of [[0.25, 1], [0.75, -1]]) {
    ctx.save();
    ctx.translate(size * side, size / 2);
    ctx.rotate((Math.PI / 2) * turn);
    ctx.fillStyle = INK.magenta;
    ctx.fillRect(-size * 0.42, -size * 0.14, size * 0.84, size * 0.28);
    chevrons(ctx, -size * 0.42, -size * 0.17, size * 0.84, size * 0.035, size * 0.06, INK.cyan);
    chevrons(ctx, -size * 0.42, size * 0.135, size * 0.84, size * 0.035, size * 0.06, INK.cyan);
    fitText(ctx, 'HORSE GAMES', 0, 0, size * 0.78, size * 0.22);
    ctx.restore();
  }
  ctx.fillStyle = INK.navy;
  ctx.fillRect(0, size - 12, 12, 12);
}

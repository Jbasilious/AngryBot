// The north-west corner: a lone bar stool with a revolver left on its seat, and beside it, leaning on the
// west wall, a framed school photo of a child with a red marker X through it.

import { CylinderGeometry, MeshStandardMaterial, PlaneGeometry, TorusGeometry, Vector3 } from 'three';
import { box, cylinder, floorShadow, placement, placer, rod, tint, wallPlacement } from './kit.js';
import { ROOM } from './layout.js';

const STOOL = { x: ROOM.west + 0.5, z: ROOM.north + 0.55, turn: 0.5 };
const SEAT_TOP = 0.78;
const PHOTO = { along: -3.45, width: 0.34, height: 0.44, border: 0.035, lean: 0.2 };

export function addCorner(kit) {
  const stool = placer(kit, placement(STOOL.x, 0, STOOL.z, STOOL.turn));
  addStool(kit, stool);
  addRevolver(kit, stool.child(0.01, SEAT_TOP, 0.02, 0.7));
  addPhoto(kit);
}

function addStool(kit, stool) {
  const { iron, painted, shadow } = kit.materials;
  stool.put(painted, tint(new CylinderGeometry(0.19, 0.18, 0.07, 24).translate(0, 0.745, 0), 0x2e1c14));
  stool.put(painted, tint(new TorusGeometry(0.185, 0.012, 6, 24).rotateX(Math.PI / 2).translate(0, 0.78, 0), 0x1f120c));
  stool.put(iron, cylinder(0.16, 0.03, 0, 0.695, 0, 20));
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + (i * Math.PI) / 2;
    const foot = new Vector3(Math.cos(angle) * 0.2, 0, Math.sin(angle) * 0.2);
    const top = new Vector3(Math.cos(angle) * 0.12, 0.69, Math.sin(angle) * 0.12);
    stool.put(iron, rod(foot, top, 0.013));
  }
  stool.put(iron, new TorusGeometry(0.168, 0.009, 6, 24).rotateX(Math.PI / 2).translate(0, 0.25, 0));
  stool.put(shadow, floorShadow(0.6, 0.6, 0, 0));
}

// Lying on its side: the barrel points along +x, the grip angles back toward -z.
function addRevolver(kit, gun) {
  const { iron, steel, painted } = kit.materials;
  const along = (length, radius, x, y, z) => new CylinderGeometry(radius, radius, length, 14).rotateZ(Math.PI / 2).translate(x, y, z);
  gun.put(steel, along(0.15, 0.009, 0.1, 0.012, 0.004));
  gun.put(steel, box(0.15, 0.008, 0.008, 0.1, 0.012, 0.016));
  gun.put(steel, box(0.006, 0.006, 0.008, 0.172, 0.012, 0.024));
  gun.put(iron, along(0.042, 0.021, 0.008, 0.021, 0));
  gun.put(steel, box(0.075, 0.022, 0.05, -0.012, 0.012, 0.002));
  gun.put(steel, box(0.018, 0.014, 0.016, -0.05, 0.012, 0.024).rotateY(0.3));
  gun.put(painted, tint(box(0.034, 0.024, 0.085, 0, 0, -0.04).rotateY(-0.45).translate(-0.06, 0.012, -0.012), 0x5a3420));
  gun.put(iron, new TorusGeometry(0.014, 0.003, 6, 16).rotateX(Math.PI / 2).translate(-0.014, 0.004, -0.032));
}

// Leaning back on the west wall on its bottom edge, the picture facing into the room.
function addPhoto(kit) {
  const { painted, shadow } = kit.materials;
  const { width, height, border, lean } = PHOTO;
  const frame = placer(kit, wallPlacement('west', PHOTO.along));
  const leanBack = (geometry) => geometry.translate(0, height / 2, 0).rotateX(-lean).translate(0, 0, Math.sin(lean) * height + 0.02);
  const wood = 0x3b2618;
  for (const [w, h, x, y] of [
    [width, border, 0, (height - border) / 2],
    [width, border, 0, -(height - border) / 2],
    [border, height, (width - border) / 2, 0],
    [border, height, -(width - border) / 2, 0],
  ]) frame.put(painted, tint(leanBack(box(w, h, 0.022, x, y, 0)), wood));
  frame.put(painted, tint(leanBack(box(width, height, 0.006, 0, 0, -0.008)), 0x1a120c));
  const picture = new MeshStandardMaterial({ map: kit.texture(256, 320, paintPhoto), roughness: 0.35 });
  frame.put(picture, leanBack(new PlaneGeometry(width - border * 2, height - border * 2).translate(0, 0, 0.004)));
  frame.put(shadow, floorShadow(0.5, 0.3, 0, 0.12));
}

// A school portrait: mottled blue backdrop, a grinning kid in a striped shirt, then a red marker X over it all.
function paintPhoto(ctx) {
  const { width, height } = ctx.canvas;
  const backdrop = ctx.createRadialGradient(width / 2, height * 0.4, 20, width / 2, height * 0.45, width);
  backdrop.addColorStop(0, '#8fb1cf');
  backdrop.addColorStop(1, '#2f4f73');
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, width, height);

  const cx = width / 2;
  ctx.fillStyle = '#c23a2e';
  ctx.beginPath();
  ctx.ellipse(cx, height + 10, 105, 120, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#efe6cf';
  for (let y = height - 100; y < height; y += 26) ctx.fillRect(cx - 105, y, 210, 9);
  ctx.fillStyle = '#e8b48e';
  ctx.fillRect(cx - 18, height * 0.55, 36, 40);
  ctx.beginPath();
  ctx.ellipse(cx, height * 0.42, 62, 72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b3d1e';
  ctx.beginPath();
  ctx.ellipse(cx, height * 0.3, 66, 38, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(cx - 66, height * 0.3 - 2, 132, 14);
  ctx.fillStyle = '#2a1a12';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * 23, height * 0.42, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#7a2a22';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, height * 0.47, 26, 0.2, Math.PI - 0.2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(200, 18, 18, 0.92)';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  for (const [x0, y0, x1, y1] of [[20, 24, width - 18, height - 30], [width - 24, 20, 22, height - 22]]) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2 + 10, (y0 + y1) / 2 - 8, x1, y1);
    ctx.stroke();
  }
}

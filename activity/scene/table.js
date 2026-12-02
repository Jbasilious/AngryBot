// The blackjack table: worn felt, a padded leather rail around the players, and the dealer's kit.

import {
  BoxGeometry, CanvasTexture, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshPhysicalMaterial,
  MeshStandardMaterial, Shape, ShapeGeometry, SRGBColorSpace, TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BANANAS, createBanana } from './bananas.js';
import { CARD, DEALER, REACH, SEATS, TABLE, seatAngle } from './layout.js';

const R = TABLE.radius;
const D = TABLE.dealerDepth;
const FELT_PIXELS_PER_METRE = 640;
const APRON = 0.164;

export const RAIL_TOP = TABLE.height + 0.064;
export const UNDERSIDE = TABLE.height - APRON;

// `userData.loose` holds the parts that come away when the table goes over: the shoe, the discard rack, the
// bank and the bananas racked in it.
export function createTable(renderer) {
  const group = new Group();
  const house = bank();
  const kit = [shoe(), discardRack(), house];
  group.add(felt(renderer), rail(), body(), ...kit);
  group.userData.loose = [...kit, ...house.children.filter((part) => part.userData.value)];
  return group;
}

// The table seen from above: x to the right, the dealer's edge at the top.
function outline() {
  const corner = 0.18;
  const shape = new Shape();
  shape.moveTo(R, 0);
  shape.lineTo(R, D - corner);
  shape.quadraticCurveTo(R, D, R - corner, D);
  shape.lineTo(-R + corner, D);
  shape.quadraticCurveTo(-R, D, -R, D - corner);
  shape.lineTo(-R, 0);
  shape.absarc(0, 0, R, Math.PI, Math.PI * 2, false);
  return shape;
}

function felt(renderer) {
  const geometry = new ShapeGeometry(outline(), 48);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + R) / (2 * R), (uv.getY(i) + R) / (R + D));
  geometry.rotateX(-Math.PI / 2);

  const map = new CanvasTexture(paintFelt());
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const mesh = new Mesh(geometry, new MeshPhysicalMaterial({ map, roughness: 0.95, sheen: 0.3, sheenRoughness: 0.6, sheenColor: '#5c9479' }));
  mesh.position.y = TABLE.height;
  mesh.receiveShadow = true;
  return mesh;
}

// The felt's print and its history, painted as a map: one canvas pixel is a fixed patch of table.
function paintFelt() {
  const scale = FELT_PIXELS_PER_METRE;
  const canvas = document.createElement('canvas');
  canvas.width = 2 * R * scale;
  canvas.height = (R + D) * scale;
  const ctx = canvas.getContext('2d');
  ctx.translate(R * scale, D * scale);
  ctx.scale(scale, scale);

  ctx.fillStyle = '#17392c';
  ctx.fillRect(-R, -D, 2 * R, R + D);
  fibres(ctx);

  ctx.strokeStyle = 'rgba(214, 198, 130, 0.5)';
  ctx.lineWidth = 0.012;
  for (let seat = 0; seat < SEATS; seat++) {
    const angle = seatAngle(seat);
    ctx.beginPath();
    ctx.arc(Math.sin(angle) * REACH.bet, Math.cos(angle) * REACH.bet, 0.17, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 0.42, 0.12, Math.PI - 0.12);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.strokeRect(DEALER.cards.x + side * 0.15 - CARD.width / 2, DEALER.cards.z - CARD.height / 2, CARD.width, CARD.height);
  }

  wear(ctx);
  return canvas;
}

function fibres(ctx) {
  for (let i = 0; i < 26000; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255, 255, 255, 0.035)' : 'rgba(0, 0, 0, 0.06)';
    ctx.fillRect(-R + Math.random() * 2 * R, -D + Math.random() * (R + D), 0.004, 0.012);
  }
}

function wear(ctx) {
  // Pale patches where years of hooves have rubbed the nap away.
  for (let seat = 0; seat < SEATS; seat++) {
    const angle = seatAngle(seat);
    blot(ctx, Math.sin(angle) * 1.28, Math.cos(angle) * 1.28, 0.3, 'rgba(160, 190, 150, 0.1)');
  }
  blot(ctx, -0.5, 0.45, 0.34, 'rgba(8, 16, 10, 0.3)');
  blot(ctx, 0.75, 0.2, 0.2, 'rgba(8, 16, 10, 0.24)');

  ctx.strokeStyle = 'rgba(8, 18, 12, 0.4)';
  ctx.lineWidth = 0.014;
  for (const [x, z] of [[-0.95, 0.55], [-0.88, 0.63], [0.3, 1.05]]) {
    ctx.beginPath();
    ctx.arc(x, z, 0.085, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const [x, z] of [[0.42, 0.5], [-0.2, 0.92], [1.05, 0.38]]) {
    blot(ctx, x, z, 0.03, 'rgba(60, 45, 20, 0.7)');
    blot(ctx, x, z, 0.012, 'rgba(5, 4, 3, 0.95)');
  }

  // A tear, patched with two strips of duct tape.
  ctx.save();
  ctx.translate(0.78, 0.78);
  for (const turn of [0.5, -0.45]) {
    ctx.rotate(turn);
    ctx.fillStyle = '#7b7e77';
    ctx.fillRect(-0.16, -0.035, 0.32, 0.07);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(-0.16, -0.035, 0.32, 0.012);
  }
  ctx.restore();
}

function blot(ctx, x, z, radius, color) {
  const fade = ctx.createRadialGradient(x, z, 0, x, z, radius);
  fade.addColorStop(0, color);
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(x - radius, z - radius, radius * 2, radius * 2);
}

function rail() {
  const pad = new Mesh(
    new TorusGeometry(R - TABLE.rail / 2, TABLE.rail / 2, 12, 96, Math.PI).rotateX(Math.PI / 2),
    new MeshStandardMaterial({ color: '#2b1512', roughness: 0.42 }),
  );
  pad.scale.y = 0.55;
  pad.position.y = TABLE.height + 0.02;
  pad.castShadow = pad.receiveShadow = true;
  return pad;
}

function body() {
  const apron = new ExtrudeGeometry(outline(), { depth: 0.16, bevelEnabled: false, curveSegments: 48 }).rotateX(-Math.PI / 2);
  apron.translate(0, UNDERSIDE, 0);
  const leg = (x) => new CylinderGeometry(0.11, 0.16, TABLE.height - 0.16, 16).toNonIndexed().translate(x, (TABLE.height - 0.16) / 2, 0.45);
  const mesh = new Mesh(
    mergeGeometries([apron, leg(-0.85), leg(0.85)]),
    new MeshStandardMaterial({ color: '#2e1c11', roughness: 0.6 }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function shoe() {
  const group = new Group();
  const black = new MeshStandardMaterial({ color: '#0d0d0e', roughness: 0.18 });
  const box = new Mesh(new BoxGeometry(CARD.width + 0.07, 0.2, 0.52), black);
  box.position.y = 0.1;
  const mouth = new Mesh(new BoxGeometry(CARD.width, 0.012, 0.1), new MeshStandardMaterial({ color: '#efe9dc', roughness: 0.6 }));
  mouth.position.set(0, 0.03, 0.29);
  mouth.rotation.x = 0.35;
  group.add(box, mouth);
  group.position.copy(DEALER.shoe);
  group.rotation.y = -0.7;
  group.traverse((part) => { part.castShadow = part.receiveShadow = true; });
  return group;
}

function discardRack() {
  const group = new Group();
  const tray = new Mesh(new BoxGeometry(CARD.width + 0.06, 0.03, CARD.height + 0.06), new MeshStandardMaterial({ color: '#5a1016', roughness: 0.25 }));
  tray.position.y = 0.015;
  const stack = new Mesh(new BoxGeometry(CARD.width, 0.07, CARD.height), new MeshStandardMaterial({ color: '#e7e1d3', roughness: 0.7 }));
  stack.position.y = 0.065;
  group.add(tray, stack);
  group.position.copy(DEALER.discard);
  group.rotation.y = 0.5;
  group.traverse((part) => { part.castShadow = part.receiveShadow = true; });
  return group;
}

// The house's bananas, racked by value in a wooden tray.
function bank() {
  const group = new Group();
  const tray = new Mesh(new BoxGeometry(1.25, 0.03, 0.3), new MeshStandardMaterial({ color: '#23150d', roughness: 0.5 }));
  tray.position.y = 0.015;
  tray.receiveShadow = true;
  group.add(tray);
  BANANAS.forEach(({ value }, column) => {
    for (let row = 0; row < 3; row++) {
      const banana = createBanana(value);
      banana.position.set((column - 2) * 0.24 + (row - 1) * 0.055, 0.03 + row * 0.012, (row - 1) * 0.05);
      banana.rotation.y = 0.25;
      group.add(banana);
    }
  });
  group.position.copy(DEALER.bank);
  return group;
}

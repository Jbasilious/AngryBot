// The chips are bananas, drawn like the bot's banana art: a plain banana is 1, a rare one glows cyan (5), an epic
// one sits in a sparkling purple aura (25), a unique one burns in golden fire (100), and the legendary 500 is solid
// gold set with jewels.

import {
  AdditiveBlending, CanvasTexture, Color, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, SRGBColorSpace,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loft } from './shape.js';

const STEM = '#6f6a2c';
const TIP = '#3b2a16';

// Largest first, so a bet is counted out in as few bananas as possible. An aura is a glow on the felt round the
// banana: `core` is the colour nearest the peel when it differs, `spread` how far it reaches (metres), `sparkles` how many glints are scattered in it, `flames` how
// many tongues of fire lick out of it, and `pulse` how much it breathes.
export const BANANAS = [
  { value: 500, peel: '#e0ad2a', shade: '#8a5a12', metal: true, aura: { colour: '#ffe7a0', spread: 0.04, sparkles: 16, flames: 0, pulse: 0.2 } },
  { value: 100, peel: '#f0b01c', shade: '#c4620e', aura: { colour: '#ffa51c', core: '#fff3a8', spread: 0.075, sparkles: 0, flames: 30, pulse: 0.35 } },
  { value: 25, peel: '#ecc22e', shade: '#b48a1a', aura: { colour: '#a64bff', spread: 0.065, sparkles: 14, flames: 0, pulse: 0.25 } },
  { value: 5, peel: '#f2cc3a', shade: '#b8901c', aura: { colour: '#4fe3ff', spread: 0.035, sparkles: 0, flames: 0, pulse: 0.15 } },
  { value: 1, peel: '#e2bb2c', shade: '#a98a1e' },
];

const MOST_IN_A_PILE = 8;
const GEMS = ['#3a5cff', '#e0245e', '#2fd07a', '#9b3dff', '#ffffff'];

// The peel's centre line, tip to tip, before it is laid on its side: where it runs (y, z) and its radius there.
const SPINE = [
  { z: -0.165, y: 0.045, r: 0.008, color: TIP },
  { z: -0.135, y: 0.03, r: 0.012, color: STEM },
  { z: -0.1, y: 0.012, r: 0.03 },
  { z: -0.05, y: 0.002, r: 0.036 },
  { z: -0.01, y: 0, r: 0.037 },
  { z: 0.035, y: 0.001, r: 0.036 },
  { z: 0.075, y: 0.008, r: 0.032 },
  { z: 0.115, y: 0.022, r: 0.024 },
  { z: 0.145, y: 0.04, r: 0.008, color: TIP },
];
const PEEL = SPINE.filter((point) => !point.color);
const LYING_HEIGHT = 0.037;

// The glow lies flat just over the felt in a box round the banana, painted at this many pixels a metre.
const AURA = { width: 0.32, length: 0.52, centre: -0.02, lift: 0.002, pixels: 512 };

const skin = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42 });
const gold = new MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.28 });
const gemstone = new MeshStandardMaterial({ vertexColors: true, metalness: 0.2, roughness: 0.08, emissive: '#ffffff', emissiveIntensity: 0.1 });
const auraShape = new PlaneGeometry(AURA.width, AURA.length).rotateX(-Math.PI / 2).translate(AURA.centre, AURA.lift, 0);

const kinds = new Map(BANANAS.map((kind) => [kind.value, {
  peel: peelGeometry(kind),
  gems: kind.metal ? gemGeometry() : null,
  aura: kind.aura ? auraMaterial(kind.aura) : null,
}]));

// Lies on its side with its back on y = 0 and its middle on the origin. The outside of its curve is shaded darker,
// like the streak along a real peel.
function peelGeometry({ peel, shade }) {
  const streak = new Color(shade);
  const sections = SPINE.map(({ z, y, r, color }) => ({ at: [0, y, z], w: r, h: r, color: color ?? peel, square: color ? 0 : 0.25 }));
  return loft(sections, {
    radial: 8,
    steps: 3,
    paint: (colour, { sin }) => (sin < -0.6 ? colour.lerp(streak, 0.55) : colour),
  }).rotateZ(Math.PI / 2).translate(0, LYING_HEIGHT, 0);
}

// Little faceted stones set along the top and both flanks of the gold banana.
function gemGeometry() {
  const stones = [];
  PEEL.forEach(({ z, y, r }, n) => {
    const spots = [[-y, LYING_HEIGHT + r * 0.92], [-y + r * 0.82, LYING_HEIGHT + r * 0.45], [-y - r * 0.82, LYING_HEIGHT + r * 0.45]];
    spots.forEach(([x, height], side) => {
      const stone = new IcosahedronGeometry(side ? 0.0065 : 0.0085, 0).toNonIndexed().translate(x, height, z + (side - 1) * 0.008);
      const colour = new Color(GEMS[(n + side * 2) % GEMS.length]);
      const colours = new Float32Array(stone.getAttribute('position').count * 3);
      for (let i = 0; i < colours.length; i += 3) colour.toArray(colours, i);
      stone.setAttribute('color', stone.getAttribute('position').clone().copyArray(colours));
      stones.push(stone);
    });
  });
  return mergeGeometries(stones);
}

// The glow painted from above: the banana's outline blurred out into a halo, with glints or flames as its tier has.
// It breathes slowly, each tier at its own rate.
function auraMaterial(aura) {
  const material = new MeshBasicMaterial({
    map: auraTexture(aura),
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  material.userData.pulse = aura.pulse;
  return material;
}

function auraTexture({ colour, core, spread, sparkles, flames }) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(AURA.width * AURA.pixels);
  canvas.height = Math.round(AURA.length * AURA.pixels);
  const ctx = canvas.getContext('2d');
  const px = (metres) => metres * AURA.pixels;
  const toCanvas = (x, z) => [px(x - AURA.centre + AURA.width / 2), px(z + AURA.length / 2)];
  const spine = SPINE.map(({ y, z, r }) => ({ at: toCanvas(-y, z), r: px(r) }));
  const random = seeded(colour);

  // Everything is drawn off the canvas and only its shadow falls on it, so the glow has no hard edge anywhere.
  ctx.translate(-canvas.width * 4, 0);
  ctx.shadowOffsetX = canvas.width * 4;
  ctx.shadowColor = colour;
  ctx.strokeStyle = ctx.fillStyle = colour;
  ctx.lineCap = ctx.lineJoin = 'round';

  if (flames) {
    ctx.shadowBlur = px(spread) * 0.25;
    for (let i = 0; i < flames * 2; i++) {
      const { at: [x, y], r } = spine[2 + Math.floor(random() * (spine.length - 4))];
      const angle = random() * Math.PI * 2;
      const reach = r * 0.6 + px(spread) * (0.6 + random() * 0.8);
      ctx.lineWidth = r * (0.5 + random() * 0.6);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(angle + 0.6) * reach * 0.6, y + Math.sin(angle + 0.6) * reach * 0.6, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
      ctx.stroke();
    }
  }

  const thickest = Math.max(...spine.map(({ r }) => r)) * 2;
  for (const [blur, width, tint] of [[px(spread), 1.1, colour], [px(spread), 1.1, colour], [px(spread) * 0.35, 0.9, core ?? colour]]) {
    ctx.shadowColor = tint;
    ctx.shadowBlur = blur;
    ctx.beginPath();
    spine.forEach(({ at: [x, y] }, n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineWidth = thickest * width;
    ctx.stroke();
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.shadowOffsetX = 0;
  ctx.shadowColor = colour;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < sparkles; i++) {
    const { at: [x, y], r } = spine[1 + Math.floor(random() * (spine.length - 2))];
    const angle = random() * Math.PI * 2;
    const out = r * 0.6 + px(spread) * (0.2 + random() * 0.9);
    star(ctx, x + Math.cos(angle) * out, y + Math.sin(angle) * out, 2 + random() * 4);
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

// A four-pointed glint.
function star(ctx, x, y, size) {
  ctx.shadowBlur = size * 1.5;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const reach = i % 2 ? size * 0.22 : size;
    const angle = (i / 8) * Math.PI * 2;
    ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  }
  ctx.fill();
}

// The same glints and flames every time a tier is painted.
function seeded(text) {
  let state = [...text].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7) >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

export function createBanana(value) {
  const kind = BANANAS.find((k) => k.value === value);
  const { peel, gems, aura } = kinds.get(value);
  const banana = new Mesh(peel, kind.metal ? gold : skin);
  banana.castShadow = banana.receiveShadow = true;
  banana.userData.value = value;
  if (gems) banana.add(new Mesh(gems, gemstone));
  if (aura) {
    const glow = new Mesh(auraShape, aura);
    glow.renderOrder = 1;
    glow.onBeforeRender = () => {
      aura.opacity = 1 + aura.userData.pulse * (Math.sin(performance.now() / 1000 * (2 + aura.userData.pulse * 4)) - 1);
    };
    banana.add(glow);
  }
  return banana;
}

// The banana values that make up `amount`, largest first. A huge bet shows only its biggest bananas.
export function countOut(amount) {
  const values = [];
  let rest = amount;
  for (const { value } of BANANAS) {
    while (rest >= value && values.length < MOST_IN_A_PILE) {
      values.push(value);
      rest -= value;
    }
  }
  return values;
}

// Where the nth banana of a pile rests, relative to the pile's centre: a loose heap, two layers deep.
export function pileSlot(n) {
  const layer = n < 5 ? 0 : 1;
  const inLayer = layer ? n - 5 : n;
  const spread = layer ? 0.05 : 0.085;
  const angle = inLayer * 2.4 + layer;
  return {
    x: Math.cos(angle) * spread * (inLayer ? 1 : 0),
    y: layer * 0.07,
    z: Math.sin(angle) * spread * (inLayer ? 1 : 0),
    turn: angle * 1.7,
  };
}

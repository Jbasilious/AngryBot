// The neon banana over the posters: glass tube on standoffs, a glow painted on the wall behind it, and a
// light that stutters now and then like a cheap transformer.

import {
  AdditiveBlending, CatmullRomCurve3, MathUtils, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry,
  PointLight, TubeGeometry, Vector3,
} from 'three';
import { rod } from './kit.js';
import { ROOM } from './layout.js';

const COLOUR = 0xffbd38;
const HEIGHT = 2.45;  // the banana's centre on the north wall
const STANDOFF = 0.07; // how far the tube stands off the wall
const GLOW = 2.6;     // the tube's emissive intensity when lit
const LIGHT = 1.6;    // the point light's intensity when lit
const GLOW_SIZE = { width: 1.6, height: 0.8 };
const FLICKER_BEAT = 2.7; // seconds between chances of a stutter

// The tube, in metres around the banana's centre: the outline, the ridge along its middle, and the stalk.
const OUTLINE = [
  [-0.55, 0.16], [-0.47, 0.02], [-0.32, -0.1], [-0.12, -0.16], [0.1, -0.16], [0.3, -0.1], [0.45, 0.01], [0.53, 0.15],
  [0.49, 0.16], [0.38, 0.06], [0.2, -0.02], [0, -0.05], [-0.2, -0.03], [-0.38, 0.05], [-0.5, 0.15],
];
const RIDGE = [[-0.42, 0.06], [-0.22, -0.07], [0.04, -0.1], [0.28, -0.05], [0.44, 0.07]];
const STALK = [[0.51, 0.155], [0.555, 0.22], [0.6, 0.255]];
const STANDOFFS = [[-0.47, 0.02], [0.45, 0.01], [-0.12, -0.16], [0.2, -0.02]];
const CURVES = [
  curve(OUTLINE, true),
  curve(RIDGE, false),
  curve(STALK, false),
];

// Returns the sign's update(seconds), which makes it flicker.
export function addNeonSign(roomKit, group) {
  const kit = roomKit.on('north');
  const tube = new MeshStandardMaterial({ color: 0x302810, emissive: COLOUR, emissiveIntensity: GLOW, roughness: 0.35 });
  const glow = new MeshBasicMaterial({
    map: kit.texture(512, 256, paintGlow),
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const onWall = (geometry, offset) => geometry.translate(0, HEIGHT, ROOM.north + offset);

  for (const line of CURVES) {
    const segments = line.closed ? 160 : 40;
    kit.add(tube, onWall(new TubeGeometry(line, segments, 0.011, 8, line.closed), STANDOFF));
  }
  for (const [x, y] of STANDOFFS) {
    kit.add(kit.materials.iron, onWall(rod(new Vector3(x, y, 0), new Vector3(x, y, STANDOFF), 0.005, 6), 0));
  }
  kit.add(glow, onWall(new PlaneGeometry(GLOW_SIZE.width, GLOW_SIZE.height), 0.004));

  const light = new PointLight(COLOUR, LIGHT, 5, 2);
  light.position.set(0, HEIGHT - 0.05, ROOM.north + 0.35);
  group.add(light);

  return (seconds) => {
    const level = brightness(seconds);
    tube.emissiveIntensity = GLOW * level;
    glow.opacity = level;
    light.intensity = LIGHT * level;
  };
}

function curve(points, closed) {
  return new CatmullRomCurve3(points.map(([x, y]) => new Vector3(x, y, 0)), closed, 'centripetal');
}

// Full brightness, except that on an unlucky beat it sputters down to about half for half a second.
function brightness(seconds) {
  const beat = Math.floor(seconds / FLICKER_BEAT);
  const unlucky = MathUtils.euclideanModulo(Math.sin(beat * 12.9898) * 43758.5453, 1) > 0.72;
  const sputtering = seconds % FLICKER_BEAT < 0.5 && Math.sin(seconds * 71) > -0.2;
  return unlucky && sputtering ? 0.55 : 1;
}

// The halo the tube throws on the wall: the banana's lines, blurred wide and then tighter.
function paintGlow(ctx) {
  const { width, height } = ctx.canvas;
  const scale = width / GLOW_SIZE.width;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, -scale);
  ctx.strokeStyle = 'rgb(255,168,40)';
  ctx.shadowColor = 'rgb(255,150,30)';
  ctx.lineJoin = 'round';
  for (const [blur, lineWidth, alpha] of [[48, 0.06, 0.45], [18, 0.03, 0.7]]) {
    ctx.shadowBlur = blur;
    ctx.lineWidth = lineWidth;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (const line of CURVES) {
      line.getPoints(80).forEach(({ x, y }, i) => {
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
    }
    ctx.stroke();
  }
}

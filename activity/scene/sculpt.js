// Small tools shared by everything modelled in code: easing, a repeatable hash, and painting, bending and
// turning geometry.

import { Color, Float32BufferAttribute, LatheGeometry, MathUtils, Vector2, Vector3 } from 'three';

// 0 below 0, 1 above 1, and an S-curve between.
export function smooth(x) {
  const t = MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

// A number between 0 and 1 that looks random but is always the same for the same x, y and z.
export function hash(x, y, z) {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
}

// Gives a geometry vertex colours: all one `color`, or point by point when `color` is a function (colour, point).
export function painted(geometry, color) {
  geometry.deleteAttribute('uv');
  const position = geometry.attributes.position;
  const colours = [];
  const colour = new Color();
  const point = new Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    if (typeof color === 'function') color(colour, point);
    else colour.set(color);
    colours.push(colour.r, colour.g, colour.b);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  return geometry;
}

// Moves every point of a geometry with `move(point)`.
export function bent(geometry, move) {
  const position = geometry.attributes.position;
  const point = new Vector3();
  for (let i = 0; i < position.count; i++) {
    move(point.fromBufferAttribute(position, i));
    position.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Turned like a pot, then painted: `profile` is [radius, height] pairs from the bottom up.
export function turned(profile, color, segments) {
  const points = [];
  for (const [radius, height] of profile) points.push(new Vector2(radius, height));
  return painted(new LatheGeometry(points, segments), color);
}

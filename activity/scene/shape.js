// The lofter: every organic shape in the room (horses, bananas, horns, hat badges) is a smooth skin stretched
// over a few cross sections along a curved path.
//
// A section is { at: [x, y, z], w, h, color }: an ellipse `w` across and `h` deep, centred on `at`, painted
// `color`. Its width lies along X wherever it can, so the path may not run along X. Any section may also be
// shaped by these, each easing into the next section's (0 where a section leaves it out):
//   square   flattens the sides toward a box: 0 is an ellipse, 1 nearly square
//   taper    narrows the underside (widens it if negative)
//   ridge    raises a crest this many metres along the top
//   keel     raises a crest this many metres along the underside
//   cup      hollows the top (the underside if negative): 0.5 flattens it
//   lean     tips the rim along the path, its top this many metres forward
//   strands  ripples the rim into locks of hair this deep
//   mane     grows hair this thick over the top and down the -X side, to a ragged edge
//   level    changes nothing: a number the painter can read there, such as how far down a leg it is
// and the first and last sections:
//   round    how far that end bulges out: 1 (the default) is half the section's width, 0 is flat

import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, MathUtils, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash, smooth } from './sculpt.js';

const ACROSS = new Vector3(1, 0, 0);
const SHAPING = ['square', 'taper', 'ridge', 'keel', 'cup', 'lean', 'strands', 'mane', 'level'];

// `radial` points round each rim and `steps` rims from one section to the next. Both ends are closed.
// `paint(colour, vertex)` may then change any vertex's colour, knowing about the vertex its `point` and `normal`,
// `along` (how many sections from the first), `level`, `sin` (1 on top of the rim, -1 underneath), `hair` (how far
// under the mane, 0 to 1) and `strand` (1 on a lock of hair, -1 between two).
export function loft(sections, { radial, steps, paint = null }) {
  const path = new CatmullRomCurve3(sections.map((s) => new Vector3(...s.at)));
  const size = new CatmullRomCurve3(sections.map((s) => new Vector3(s.w, s.h, 0)));
  const tint = new CatmullRomCurve3(sections.map((s) => new Vector3().setFromColor(new Color(s.color))));
  const last = sections.length - 1;
  const rows = last * steps + 1;
  const positions = [];
  const colours = [];
  const vertices = [];
  const side = new Vector3();
  const up = new Vector3();
  const point = new Vector3();

  function add(at, colour, shape, sin, hair, strand) {
    positions.push(at.x, at.y, at.z);
    colours.push(colour.x, colour.y, colour.z);
    vertices.push({ along: shape.along, level: shape.level, sin, hair, strand });
  }

  for (let row = 0; row < rows; row++) {
    const u = row / (rows - 1);
    const shape = shapingAt(sections, u * last);
    const centre = path.getPoint(u);
    const tangent = path.getTangent(u);
    const { x: w, y: h } = size.getPoint(u);
    const colour = tint.getPoint(u);
    side.copy(ACROSS).addScaledVector(tangent, -tangent.x).normalize();
    up.crossVectors(tangent, side);
    for (let i = 0; i < radial; i++) {
      const angle = (i / radial) * Math.PI * 2;
      const hair = shape.mane > 0 ? maneCover(angle, row) : 0;
      const strand = i % 2 ? 1 : -1;
      const [across, lift, along] = rim(angle, strand, hair, shape, Math.max(w, 0.001), Math.max(h, 0.001));
      point.copy(centre).addScaledVector(side, across).addScaledVector(up, lift).addScaledVector(tangent, along);
      add(point, colour, shape, Math.sin(angle), hair, strand);
    }
  }

  // Each end is closed by one point out beyond it.
  const ends = [[sections[0], 0, -1], [sections[last], 1, 1]];
  for (const [end, u, outward] of ends) {
    const bulge = 0.5 * (end.round ?? 1) * Math.min(end.w, end.h);
    const tip = path.getPoint(u).addScaledVector(path.getTangent(u), outward * bulge);
    add(tip, tint.getPoint(u), shapingAt(sections, u * last), 0, 0, 0);
  }
  const startCap = rows * radial;
  const endCap = startCap + 1;

  const index = [];
  for (let i = 0; i < radial; i++) {
    const next = (i + 1) % radial;
    index.push(startCap, next, i);
    index.push(endCap, (rows - 1) * radial + i, (rows - 1) * radial + next);
    for (let row = 0; row < rows - 1; row++) {
      const a = row * radial + i;
      const b = row * radial + next;
      index.push(a, b, a + radial, b, b + radial, a + radial);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  if (paint) paintVertices(geometry, colours, vertices, paint);
  for (let i = 0; i < colours.length; i++) colours[i] = MathUtils.clamp(colours[i], 0, 1);
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  return geometry;
}

// Several lofts as one geometry, moved so that `pivot` is its origin: the joint it will turn about.
export function pivoted(pivot, ...parts) {
  const geometry = mergeGeometries(parts);
  geometry.translate(-pivot[0], -pivot[1], -pivot[2]);
  return geometry;
}

// The shaping `along` sections from the first, eased between the two sections either side.
function shapingAt(sections, along) {
  const i = Math.min(Math.floor(along), sections.length - 2);
  const t = along - i;
  const shape = { along };
  for (const key of SHAPING) shape[key] = MathUtils.lerp(sections[i][key] ?? 0, sections[i + 1][key] ?? 0, t);
  return shape;
}

// Where the point `angle` round a rim `w` by `h` goes, shaped by `shape`: [across, up, along the path] in metres.
function rim(angle, strand, hair, shape, w, h) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const power = 1 / (1 + 2 * shape.square);
  const x = Math.sign(cos) * Math.abs(cos) ** power * (1 + shape.taper * sin);
  let y = Math.sign(sin) * Math.abs(sin) ** power;
  if (sin * shape.cup > 0) y *= 1 - 2 * Math.abs(shape.cup);
  const out = strand * shape.strands + hair * shape.mane * (1 + 0.35 * strand);
  const ridge = shape.ridge * Math.max(0, sin) ** 6;
  const keel = shape.keel * Math.max(0, -sin) ** 6;
  return [x * w + cos * out, y * h + sin * out + ridge - keel, shape.lean * sin];
}

// How thickly the mane covers the point `angle` round a rim: over the crest and down the -X side, to a ragged edge.
function maneCover(angle, row) {
  const degrees = MathUtils.radToDeg(angle);
  const edge = 192 + 26 * hash(row, 1, 2);
  return smooth((degrees - 62) / 22) * smooth((edge - degrees) / 10);
}

function paintVertices(geometry, colours, vertices, paint) {
  const positions = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  const colour = new Color();
  const vertex = { point: new Vector3(), normal: new Vector3() };
  for (let i = 0; i < positions.count; i++) {
    Object.assign(vertex, vertices[i]);
    vertex.point.fromBufferAttribute(positions, i);
    vertex.normal.fromBufferAttribute(normals, i);
    colour.fromArray(colours, i * 3);
    paint(colour, vertex);
    colour.toArray(colours, i * 3);
  }
}

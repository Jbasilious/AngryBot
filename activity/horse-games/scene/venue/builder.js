// Static geometry built a box at a time: scaffold poles, fence rails, seats, signs. Everything a builder is given
// ends up in one geometry, so a whole venue's worth of boxes costs a single draw call.

import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';

const colours = new Map();

function linear(color) {
  if (!colours.has(color)) {
    const { r, g, b } = new Color(color);
    colours.set(color, [r, g, b]);
  }
  return colours.get(color);
}

const FROM = new Vector3();
const ALONG = new Vector3();
const ACROSS = new Vector3();
const MIDDLE = new Vector3();
const CENTRE = new Vector3();

export function createBuilder() {
  const positions = [];
  const normals = [];
  const tints = [];
  const uvs = [];
  const index = [];

  // One flat face from 3 or 4 points, wound counter-clockwise seen from the front. `rect` is the stretch of the atlas
  // a quad shows, as [u0, v0, u1, v1].
  function face(points, color, rect = null, gain = 1) {
    FROM.set(...points[0]);
    ALONG.set(...points[1]).sub(FROM);
    ACROSS.set(...points[points.length - 1]).sub(FROM);
    const normal = ALONG.cross(ACROSS).normalize();
    const [r, g, b] = linear(color);
    const first = positions.length / 3;
    points.forEach(([x, y, z], i) => {
      positions.push(x, y, z);
      normals.push(normal.x, normal.y, normal.z);
      tints.push(r * gain, g * gain, b * gain);
      const corner = [[0, 0], [1, 0], [1, 1], [0, 1]][i];
      uvs.push(rect ? rect[0] + (rect[2] - rect[0]) * corner[0] : 0.01, rect ? rect[1] + (rect[3] - rect[1]) * corner[1] : 0.01);
    });
    index.push(first, first + 1, first + 2);
    if (points.length === 4) index.push(first, first + 2, first + 3);
  }

  // The six faces of a solid with ring a (points 0 to 3) at one end and ring b (4 to 7) at the other.
  function solid(p, color, gain = 1) {
    MIDDLE.set(0, 0, 0);
    for (const point of p) MIDDLE.add(ACROSS.set(...point));
    MIDDLE.multiplyScalar(1 / 8);
    for (const ids of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) {
      const points = ids.map((i) => p[i]);
      CENTRE.set(0, 0, 0);
      for (const point of points) CENTRE.add(ACROSS.set(...point));
      CENTRE.multiplyScalar(0.25).sub(MIDDLE);
      FROM.set(...points[0]);
      ALONG.set(...points[1]).sub(FROM);
      ACROSS.set(...points[3]).sub(FROM);
      face(ALONG.cross(ACROSS).dot(CENTRE) < 0 ? points.reverse() : points, color, null, gain);
    }
  }

  // A box `size` across, centred on `at`, turned `yaw` about the vertical.
  function box(at, size, color, yaw = 0, gain = 1) {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const corner = (sx, sy, sz) => {
      const x = (sx * size[0]) / 2;
      const z = (sz * size[2]) / 2;
      return [at[0] + x * cos + z * sin, at[1] + (sy * size[1]) / 2, at[2] - x * sin + z * cos];
    };
    const ring = (sy) => [corner(-1, sy, -1), corner(1, sy, -1), corner(1, sy, 1), corner(-1, sy, 1)];
    solid([...ring(-1), ...ring(1)], color, gain);
  }

  // A square-sectioned bar from `from` to `to`, `a` thick at the start and `b` at the end.
  function beam(from, to, a, color, b = a, gain = 1) {
    const way = new Vector3(...to).sub(new Vector3(...from)).normalize();
    const reference = Math.abs(way.y) > 0.95 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
    const side = new Vector3().crossVectors(way, reference).normalize();
    const up = new Vector3().crossVectors(side, way);
    const ring = (at, size) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, u]) => [
      at[0] + ((side.x * s + up.x * u) * size) / 2,
      at[1] + ((side.y * s + up.y * u) * size) / 2,
      at[2] + ((side.z * s + up.z * u) * size) / 2,
    ]);
    solid([...ring(from, a), ...ring(to, b)], color, gain);
  }

  // A flat panel centred on `at`, `width` along the unit vector `right` and `height` along `up`; it faces the way
  // right × up points.
  function panel(at, right, up, width, height, color, rect = null, gain = 1) {
    const corner = (s, u) => [
      at[0] + (right[0] * s * width + up[0] * u * height) / 2,
      at[1] + (right[1] * s * width + up[1] * u * height) / 2,
      at[2] + (right[2] * s * width + up[2] * u * height) / 2,
    ];
    face([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], color, rect, gain);
  }

  // A panel between four given corners (bottom left, bottom right, top right, top left as the viewer sees it).
  function quad(corners, color, rect = null, gain = 1) {
    face(corners, color, rect, gain);
  }

  // A flat triangle seen from both sides.
  function pennant(a, b, c, color, gain = 1) {
    face([a, b, c], color, null, gain);
    face([a, c, b], color, null, gain);
  }

  function geometry() {
    const result = new BufferGeometry();
    result.setAttribute('position', new Float32BufferAttribute(positions, 3));
    result.setAttribute('normal', new Float32BufferAttribute(normals, 3));
    result.setAttribute('color', new Float32BufferAttribute(tints, 3));
    result.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    result.setIndex(index);
    return result;
  }

  return { box, beam, panel, quad, pennant, geometry };
}

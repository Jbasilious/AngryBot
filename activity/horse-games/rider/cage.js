// A smooth skin over a cage: for what is shaped by its bones rather than round, such as a face. It is the same on both
// sides. Each row runs down the +X side of it, from the middle of the top to the middle of the bottom, as [x, y], at its
// `z` from the back of the cage to the front; and the skin is drawn together to a point at either end.

import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';

function spline(a, b, c, d, t) {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
}

// `across` points from each point of a row to the next and `along` rows from each row to the next. `paint(colour, vertex)`
// may change the colour of any vertex, knowing its `point` and its `normal`.
export function cage({ rows, from, to }, color, { across, along, paint }) {
  const loops = [
    rows[0].at.map(() => from),
    ...rows.map(({ z, at }) => at.map(([x, y]) => [x, y, z])),
    rows[0].at.map(() => to),
  ].map((half) => [...half, ...half.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])]);
  const round = loops[0].length;
  const last = loops.length - 1;
  const control = (row, i, axis) => loops[Math.min(last, Math.max(0, row))][(i + round) % round][axis];
  const radial = round * across;
  const positions = [];
  const index = [];
  for (let step = 0; step <= last * along; step++) {
    const row = Math.min(last - 1, Math.floor(step / along));
    const v = step / along - row;
    for (let j = 0; j < radial; j++) {
      const i = Math.floor(j / across);
      const u = (j % across) / across;
      for (let axis = 0; axis < 3; axis++) {
        const down = (n) => spline(control(row - 1, n, axis), control(row, n, axis), control(row + 1, n, axis), control(row + 2, n, axis), v);
        positions.push(spline(down(i - 1), down(i), down(i + 1), down(i + 2), u));
      }
      if (step === 0) continue;
      const a = (step - 1) * radial + j;
      const b = (step - 1) * radial + ((j + 1) % radial);
      index.push(a, a + radial, b, b, a + radial, b + radial);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const { position, normal } = geometry.attributes;
  const colours = [];
  const colour = new Color();
  const vertex = { point: new Vector3(), normal: new Vector3() };
  for (let i = 0; i < position.count; i++) {
    vertex.point.fromBufferAttribute(position, i);
    vertex.normal.fromBufferAttribute(normal, i);
    paint(colour.set(color), vertex);
    colours.push(colour.r, colour.g, colour.b);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  return geometry;
}

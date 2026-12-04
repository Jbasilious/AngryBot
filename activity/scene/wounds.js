// What a weapon does to a horse's body: a neck cut clean through, a hole you can see the wall through, a bullet's way in,
// and a head in pieces. All of it is worked out on the body as it is posed at that moment.

import {
  BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Line3, Mesh, MeshStandardMaterial, Plane,
  Raycaster, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createEyeball } from './eyes.js';
import { createHide, pierced } from './hide.js';
import { bent, hash, painted } from './sculpt.js';

export const flesh = new MeshStandardMaterial({ vertexColors: true, roughness: 0.28, side: DoubleSide });

// The neck is cut here, in the neck joint's own space, across the way it runs there, tipped over to one side.
const CUT_AT = new Vector3(0, 0.31, 0.16);
const UP_THE_NECK = new Vector3(0, 0.86, 0.51);
const TIPPED = 0.62;
// What shows in a cut through the neck, from its middle to its edge: bone, then flesh, then skin.
const CUT_NECK = [[0, '#f0e6cc'], [0.26, '#e6d8b8'], [0.3, '#5c0a0d'], [0.7, '#a3181c'], [0.94, '#7c1014'], [1, '#d9a9a0']];
// And down the inside of a hole, from where it goes in to where it comes out.
const HOLE_LINING = [[0, '#d9a9a0'], [0.05, '#8c1216'], [0.4, '#5a0a0d'], [0.6, '#5a0a0d'], [0.95, '#8c1216'], [1, '#d9a9a0']];
const AROUND_HOLE = 28;
// And through the edge of a piece of head, from the skin in: the bone is under it, and then what was inside.
const BROKEN = [[0, '#d9a9a0'], [0.08, '#8c1216'], [0.3, '#8c1216'], [0.36, '#efe6cf'], [0.6, '#e0d2b0'], [0.66, '#5c0a0d'], [1, '#7c1014']];
const TORN = [[0, '#7c1014'], [0.6, '#a3181c'], [1, '#d9a9a0']];
const RAW = new Color('#7c1014');
const PIECES = 13;
const THICK = 0.42; // how much of the way in to the middle of the head a piece goes
// The middle of the head from one end to the other, in its own space.
const CORE = [new Vector3(0, -0.08, -0.03), new Vector3(0, -0.5, 0.27)];

const FRONT = new Vector3(0, 0, 1);
const pit = new MeshStandardMaterial({ color: '#1a0304', roughness: 0.4 });
const raycaster = new Raycaster();
const shade = new Color();

// Some of everything a wound is made of, for the GPU to get ready before the first one.
export function woundSamples() {
  const speck = rings([[[new Vector3(), UP_THE_NECK], [new Vector3(), FRONT]]], CUT_NECK);
  return new Group().add(createEyeball(pit), ...[flesh, pit, pierced(createHide(), new Vector3(), FRONT, 0)].map((material) => new Mesh(speck, material)));
}

// Cuts `rig`'s head off, the cut sloping down to `side` (1 the horse's left, -1 its right). Returns the head as an
// object in `scene`, its origin in the middle of it, which way it slides off and which way the cut faces, the same cut
// torn instead of clean, and where the blood comes from: { head, slide, normal, torn(), stump(point) }.
export function behead(scene, rig, side) {
  const { neck, head } = rig;
  const whole = neck.children[0];
  const normal = UP_THE_NECK.clone().setX(side * TIPPED).normalize();
  const { above, below, ends, torn } = sliced(whole.geometry, new Plane().setFromNormalAndCoplanarPoint(normal, CUT_AT));
  whole.geometry.dispose();
  whole.geometry = below;
  const upper = new Mesh(above, whole.material);
  upper.castShadow = upper.receiveShadow = true;
  const stump = new Mesh(ends(normal), flesh);
  const under = new Mesh(ends(normal.clone().negate()), flesh);
  neck.add(upper, stump, under);
  neck.updateWorldMatrix(true, true);

  const severed = new Group();
  head.localToWorld(severed.position.set(0, -0.24, 0.12));
  scene.add(severed);
  severed.updateMatrixWorld();
  for (const part of [upper, under, head]) severed.attach(part);
  rig.head = new Group(); // a gesture that turns the head now turns nothing

  const world = normal.clone().transformDirection(neck.matrixWorld);
  const slide = new Vector3(0, -1, 0).addScaledVector(world, world.y).normalize();
  return { head: severed, slide, normal: world, torn: () => torn(normal), stump: (point) => neck.localToWorld(point.copy(CUT_AT)) };
}

// Blows `rig`'s head to pieces, and leaves the neck torn. Returns the pieces, the eyes and the hat as objects in `scene`,
// each with its origin in its middle, where they all flew apart from, and the neck: { pieces, eyes, hat, middle,
// spout(at, way) }, the last setting where the blood comes out of it and which way, as it moves.
export function burstHead(scene, rig) {
  const { hide, neck, head, ears, eyes: { lids, material } } = rig;
  const { head: whole, stump, torn } = behead(scene, rig, 0);
  neck.add(new Mesh(torn(), flesh), spine());
  whole.updateMatrixWorld(true);
  const inWhole = (point, from) => whole.worldToLocal(from.localToWorld(point));
  const core = new Line3(...CORE.map((end) => inWhole(end.clone(), head)));
  const skin = [...whole.children, ...head.children].filter((part) => part.material === hide);
  const pieces = shattered(skin.flatMap((mesh) => trianglesOf(mesh, inWhole)), core).map(({ middle, outside, inside }) => {
    const piece = new Group();
    piece.add(new Mesh(outside, hide), new Mesh(inside, flesh));
    for (const part of piece.children) part.castShadow = part.receiveShadow = true;
    piece.position.copy(middle).add(whole.position);
    scene.add(piece);
    piece.updateMatrixWorld();
    return piece;
  });
  const at = new Vector3();
  for (const ear of ears) {
    ear.getWorldPosition(at);
    pieces.reduce((nearest, piece) => (piece.position.distanceTo(at) < nearest.position.distanceTo(at) ? piece : nearest)).attach(ear);
  }
  const eyes = lids.map(({ parent }) => {
    const eye = createEyeball(material);
    parent.matrixWorld.decompose(eye.position, eye.quaternion, eye.scale);
    scene.add(eye);
    return eye;
  });
  const [hat] = rig.hat.children;
  scene.attach(hat);
  whole.removeFromParent();
  whole.traverse(({ geometry }) => geometry?.dispose());
  const base = new Vector3();
  return {
    pieces,
    eyes,
    hat,
    middle: whole.position,
    spout(from, way) {
      stump(from);
      neck.localToWorld(way.copy(CUT_AT).add(UP_THE_NECK)).sub(stump(base)).normalize();
    },
  };
}

// A broken end of backbone, standing up out of the neck.
function spine() {
  const bone = bent(new CylinderGeometry(0.026, 0.034, 0.12, 10, 5), (p) => {
    p.multiplyScalar(1 + 0.25 * Math.sin(p.y * 90));
    if (p.y > 0.05) p.y += 0.05 * hash(p.x, 1, p.z);
  });
  const mesh = new Mesh(painted(bone, (colour, p) => colour.set(p.y > 0.04 ? '#b8474a' : '#e6d8b8')), flesh);
  mesh.position.copy(CUT_AT).addScaledVector(UP_THE_NECK, 0.04);
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), UP_THE_NECK.clone().normalize());
  return mesh;
}

// A mesh's triangles, each three corners { at, normal, colour }, put through `place(point, mesh)`.
function trianglesOf(mesh, place) {
  const { position, normal, color } = mesh.geometry.attributes;
  const { index } = mesh.geometry;
  const corners = Array.from({ length: position.count }, (_, i) => ({
    at: place(new Vector3().fromBufferAttribute(position, i), mesh),
    normal: new Vector3().fromBufferAttribute(normal, i).transformDirection(mesh.matrixWorld),
    colour: [color.getX(i), color.getY(i), color.getZ(i)],
  }));
  return Array.from({ length: (index ?? position).count / 3 }, (_, t) => [0, 1, 2].map((n) => corners[index ? index.getX(3 * t + n) : 3 * t + n]));
}

// Breaks a shell of triangles into PIECES, each as thick as goes THICK of the way in to `core`.
function shattered(triangles, core) {
  const centres = triangles.map(([a, b, c]) => a.at.clone().add(b.at).add(c.at).divideScalar(3));
  const seeds = [centres[Math.floor(Math.random() * centres.length)]];
  const nearest = centres.map((centre) => centre.distanceTo(seeds[0]));
  while (seeds.length < PIECES) {
    const seed = centres[nearest.indexOf(Math.max(...nearest))];
    seeds.push(seed);
    centres.forEach((centre, n) => { nearest[n] = Math.min(nearest[n], centre.distanceTo(seed)); });
  }
  const broken = seeds.map(() => []);
  centres.forEach((centre, n) => {
    const far = seeds.map((seed, s) => centre.distanceTo(seed) * (1 + 0.3 * hash(Math.round(centre.x * 30), Math.round(centre.y * 30), s)));
    broken[far.indexOf(Math.min(...far))].push(triangles[n]);
  });
  return broken.filter((part) => part.length).map((part) => pieceOf(part, core));
}

function pieceOf(triangles, core) {
  const corners = triangles.flat();
  const middle = new Vector3();
  for (const { at } of corners) middle.addScaledVector(at, 1 / corners.length);
  const outside = new BufferGeometry();
  outside.setAttribute('position', new Float32BufferAttribute(corners.flatMap(({ at }) => at.clone().sub(middle).toArray()), 3));
  outside.setAttribute('normal', new Float32BufferAttribute(corners.flatMap(({ normal }) => normal.toArray()), 3));
  outside.setAttribute('color', new Float32BufferAttribute(corners.flatMap(({ colour }) => colour), 3));

  const within = new Vector3();
  const through = ({ at }) => {
    core.closestPointToPoint(at, true, within);
    return [at.clone().sub(middle), at.clone().lerp(within, THICK).sub(middle)];
  };
  const edges = new Map();
  const key = ({ at }) => at.toArray().map((v) => Math.round(v * 5000)).join();
  for (const triangle of triangles) {
    triangle.forEach((corner, n) => {
      const next = triangle[(n + 1) % 3];
      const name = [key(corner), key(next)].sort().join(' ');
      edges.set(name, edges.has(name) ? null : [corner, next]);
    });
  }
  const walls = rings([...edges.values()].filter(Boolean).map((edge) => edge.map(through)), BROKEN);
  const lining = fleshOf(
    triangles.flatMap(([a, b, c]) => [a, c, b].flatMap((corner) => through(corner)[1].toArray())),
    corners.flatMap(({ at }) => shade.copy(RAW).multiplyScalar(0.6 + 0.9 * hash(at.x, at.y, at.z)).toArray()),
  );
  return { middle, outside, inside: mergeGeometries([walls, lining]) };
}

// Cuts a closed shape in two with `plane`. `ends(normal)` is the cut surface, facing `normal`, and `torn(normal)` the skin left
// in strips round it.
export function sliced(geometry, plane) {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  const names = Object.keys(source.attributes);
  const halves = [1, -1].map(() => Object.fromEntries(names.map((name) => [name, []])));
  const rim = [];
  const at = new Vector3();
  const vertexAt = (i) => {
    const vertex = { far: plane.distanceToPoint(at.fromBufferAttribute(source.attributes.position, i)) };
    for (const name of names) vertex[name] = [source.attributes[name].getX(i), source.attributes[name].getY(i), source.attributes[name].getZ(i)];
    return vertex;
  };
  const between = (a, b) => {
    const t = a.far / (a.far - b.far);
    const vertex = { far: 0 };
    for (const name of names) vertex[name] = a[name].map((v, n) => v + (b[name][n] - v) * t);
    return vertex;
  };

  for (let i = 0; i < source.attributes.position.count; i += 3) {
    const corners = [vertexAt(i), vertexAt(i + 1), vertexAt(i + 2)];
    halves.forEach((half, h) => {
      const sign = h ? -1 : 1;
      const kept = [];
      corners.forEach((corner, n) => {
        const next = corners[(n + 1) % 3];
        if (corner.far * sign >= 0) kept.push(corner);
        if (corner.far * next.far < 0) kept.push(between(corner, next));
      });
      for (let n = 1; n + 1 < kept.length; n++) {
        for (const corner of [kept[0], kept[n], kept[n + 1]]) for (const name of names) half[name].push(...corner[name]);
      }
      const cut = kept.filter((corner) => corner.far === 0);
      if (!h && cut.length === 2) rim.push(cut.map(({ position }) => new Vector3(...position)));
    });
  }

  const [above, below] = halves.map((half) => {
    const part = new BufferGeometry();
    for (const name of names) part.setAttribute(name, new Float32BufferAttribute(half[name], 3));
    return part;
  });
  return { above, below, ends: (normal) => cutEnd(rim, normal), torn: (normal) => tatters(rim, normal) };
}

// Strips of skin standing up round `rim`, torn off at all lengths.
function tatters(rim, normal) {
  const middle = new Vector3();
  for (const [a] of rim) middle.addScaledVector(a, 1 / rim.length);
  const strip = (from) => {
    const length = hash(...from.toArray().map((v) => Math.round(v * 400))) ** 2;
    return [from, from.clone().addScaledVector(normal, 0.01 + 0.09 * length).add(from.clone().sub(middle).multiplyScalar(0.35 * length))];
  };
  return rings(rim.map((edge) => edge.map(strip)), TORN);
}

// The cut surface inside `rim`, which is a loose set of edges in no order.
function cutEnd(rim, normal) {
  const middle = new Vector3();
  for (const [a] of rim) middle.addScaledVector(a, 1 / rim.length);
  const faces = (a, b) => a.clone().sub(middle).cross(b.clone().sub(middle)).dot(normal) > 0;
  const edges = rim.map(([a, b]) => (faces(a, b) ? [a, b] : [b, a]));
  return rings(edges.map(([a, b]) => [[middle, a], [middle, b]]), CUT_NECK);
}

// Strips of flesh, each between two lines, its colours changing at each [how far along the lines, colour] of `bands`.
function rings(strips, bands) {
  const position = [];
  const colour = [];
  const corner = new Vector3();
  const changes = bands.map(([along, paint]) => ({ along, paint: new Color(paint) }));
  const put = ([from, to], { along, paint }) => {
    corner.lerpVectors(from, to, along);
    position.push(corner.x, corner.y, corner.z);
    colour.push(paint.r, paint.g, paint.b);
  };
  for (const [a, b] of strips) {
    for (let n = 1; n < changes.length; n++) {
      const [near, far] = [changes[n - 1], changes[n]];
      put(a, near); put(a, far); put(b, far);
      put(a, near); put(b, far); put(b, near);
    }
  }
  return fleshOf(position, colour);
}

function fleshOf(position, colour) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Puts a hole `radius` wide right through `rig`'s torso along `direction` in the room, through `point`, lined with what
// was inside. Returns where it goes in and comes out, as points that move with the body: { entry(point), exit(point) }.
export function holed(rig, point, direction, radius) {
  const { hide, torso: mesh } = rig;
  const pierce = (part) => {
    part.updateWorldMatrix(true, false);
    const axis = direction.clone().transformDirection(part.matrixWorld.clone().invert());
    const centre = part.worldToLocal(point.clone());
    part.material = pierced(hide, centre, axis, radius * 0.985);
    return { axis, centre };
  };
  pierce(rig.neck.children.find((part) => part.material === hide)); // its root is inside the chest
  const { axis, centre } = pierce(mesh);
  const across = new Vector3(0, 1, 0).cross(axis).normalize();
  const up = new Vector3().crossVectors(axis, across);
  const rim = [];
  const start = new Vector3();
  const aim = new Vector3();
  const surface = (offset, sign) => {
    mesh.localToWorld(start.copy(offset).addScaledVector(axis, -2 * sign));
    raycaster.set(start, aim.copy(direction).multiplyScalar(sign));
    const [hit] = raycaster.intersectObject(mesh, false);
    return hit && mesh.worldToLocal(hit.point.clone());
  };
  for (let n = 0; n < AROUND_HOLE; n++) {
    const angle = (n / AROUND_HOLE) * Math.PI * 2;
    const offset = centre.clone().addScaledVector(across, Math.cos(angle) * radius).addScaledVector(up, Math.sin(angle) * radius);
    rim.push([surface(offset, 1) ?? offset, surface(offset, -1) ?? offset]);
  }
  mesh.add(new Mesh(rings(rim.map((line, n) => [line, rim[(n + 1) % rim.length]]), HOLE_LINING), flesh));

  const middleOf = (end) => rim.reduce((sum, ends) => sum.addScaledVector(ends[end], 1 / rim.length), new Vector3());
  const [entry, exit] = [middleOf(0), middleOf(1)];
  return { entry: (at) => mesh.localToWorld(at.copy(entry)), exit: (at) => mesh.localToWorld(at.copy(exit)) };
}

// A bullet's way into `rig`'s head, flying from `from` along `direction`: a hole where it meets the skull. Returns where that
// is, as a point that moves with the head.
export function shot({ head, hide }, from, direction) {
  const skull = head.children.find((part) => part.material === hide);
  head.updateWorldMatrix(true, true);
  raycaster.set(from, direction);
  const [hit] = raycaster.intersectObject(skull, false);
  const mark = new Mesh(new CircleGeometry(0.024, 14), pit);
  if (hit) {
    mark.position.copy(head.worldToLocal(hit.point.clone())).addScaledVector(hit.normal, 0.003);
    mark.quaternion.setFromUnitVectors(FRONT, hit.normal);
    head.add(mark);
  }
  return (point) => head.localToWorld(point.copy(mark.position));
}

// The deck: one rounded card mesh shared by every card, and its printed faces, each painted the first
// time it is dealt and then shared by every card that shows it.

import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';
import { paintBack } from './cardBack.js';
import { paintFace } from './cardFaces.js';
import { createCanvas } from './cardPrint.js';
import { CARD } from './layout.js';
import { seededRandom } from './random.js';

const CORNER_RADIUS = 0.05; // of the card's width
const CORNER_SEGMENTS = 6;
const EDGE_COLOUR = 0xebe6db;
const LINEN = { size: 128, repeat: [4, 5.6], seed: 7 };

export function createDeck(renderer) {
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const geometry = createCardGeometry();
  const linen = createLinenTexture();
  const edgeMaterial = new MeshStandardMaterial({ color: EDGE_COLOUR, roughness: 0.8, metalness: 0 });
  const backMaterial = printedMaterial(paintBack());
  const faceMaterials = new Map();

  function printedMaterial(canvas) {
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = anisotropy;
    return new MeshStandardMaterial({
      map,
      roughnessMap: linen,
      bumpMap: linen,
      bumpScale: 0.15,
      roughness: 1,
      metalness: 0,
    });
  }

  function faceMaterial({ rank, suit }) {
    const key = rank + suit;
    if (!faceMaterials.has(key)) faceMaterials.set(key, printedMaterial(paintFace(rank, suit)));
    return faceMaterials.get(key);
  }

  // A card whose face is not known yet shows its back on both sides until it is revealed.
  function card(face) {
    const front = face ? faceMaterial(face) : backMaterial;
    const mesh = new Mesh(geometry, [front, backMaterial, edgeMaterial]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function reveal(card, face) {
    card.material[0] = faceMaterial(face);
  }

  function dispose() {
    geometry.dispose();
    linen.dispose();
    edgeMaterial.dispose();
    for (const material of [backMaterial, ...faceMaterials.values()]) {
      material.map.dispose();
      material.dispose();
    }
    faceMaterials.clear();
  }

  return { card, reveal, dispose };
}

// Material groups: 0 the face (+Y), 1 the back (-Y), 2 the edge.
// Outline points are in (x, up), where up is toward the top of the face, i.e. world -Z.
function createCardGeometry() {
  const { width, height, thickness } = CARD;
  const outline = roundedRectOutline(width, height, width * CORNER_RADIUS);
  const top = thickness / 2;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const geometry = new BufferGeometry();

  function addVertex(x, y, up, normal, u, v) {
    positions.push(x, y, -up);
    normals.push(...normal);
    uvs.push(u, v);
    return positions.length / 3 - 1;
  }

  // A flat fan of triangles over the outline, wound to face away from the card.
  function addCap(y, normal, mirrorU, group) {
    const start = indices.length;
    const centre = addVertex(0, y, 0, normal, 0.5, 0.5);
    const ring = [];
    for (const { x, up } of outline) {
      const u = 0.5 + (mirrorU ? -x : x) / width;
      ring.push(addVertex(x, y, up, normal, u, 0.5 + up / height));
    }
    for (let i = 0; i < ring.length; i++) {
      const next = ring[(i + 1) % ring.length];
      if (y > 0) indices.push(centre, ring[i], next);
      else indices.push(centre, next, ring[i]);
    }
    geometry.addGroup(start, indices.length - start, group);
  }

  function addEdge() {
    const start = indices.length;
    const pairs = [];
    for (const { x, up, nx, nup } of outline) {
      const normal = [nx, 0, -nup];
      pairs.push([addVertex(x, top, up, normal, 0, 0), addVertex(x, -top, up, normal, 0, 1)]);
    }
    for (let i = 0; i < pairs.length; i++) {
      const [upper, lower] = pairs[i];
      const [nextUpper, nextLower] = pairs[(i + 1) % pairs.length];
      indices.push(upper, lower, nextLower, upper, nextLower, nextUpper);
    }
    geometry.addGroup(start, indices.length - start, 2);
  }

  addCap(top, [0, 1, 0], false, 0);
  // The back is seen from below, so its print is mirrored to read the right way round when the card is turned over.
  addCap(-top, [0, -1, 0], true, 1);
  addEdge();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  return geometry;
}

// Points around a rounded rectangle, counter-clockwise from the right-hand end of the top-right corner,
// each with its outward normal (nx, nup).
function roundedRectOutline(width, height, radius) {
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  const points = [];
  for (let corner = 0; corner < corners.length; corner++) {
    const [sx, sy] = corners[corner];
    for (let step = 0; step <= CORNER_SEGMENTS; step++) {
      const angle = (corner + step / CORNER_SEGMENTS) * Math.PI / 2;
      const nx = Math.cos(angle);
      const nup = Math.sin(angle);
      points.push({
        x: sx * (width / 2 - radius) + radius * nx,
        up: sy * (height / 2 - radius) + radius * nup,
        nx,
        nup,
      });
    }
  }
  return points;
}

// A faint basket weave with grain, for the paper's roughness and bump.
function createLinenTexture() {
  const { size, repeat, seed } = LINEN;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  const random = seededRandom(seed);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const weave = (x % 4 < 2) !== (y % 4 < 2) ? 7 : -7;
      const value = 158 + weave + (random() - 0.5) * 26;
      image.data.set([value, value, value, 255], (y * size + x) * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(...repeat);
  return texture;
}

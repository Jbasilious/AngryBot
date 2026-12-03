// The speed gates: inflatable arches of glowing stripes with a board of chevrons on top, lit cyan until the rider
// goes through (a white flash) or misses (a dim red).

import { Color, DoubleSide, Mesh, MeshBasicMaterial } from 'three';
import { GATES, GATE_HALF_WIDTH, ground } from '../../course.js';
import { createBuilder } from './builder.js';

const IDLE = new Color('#14d8ff');
const FLASH = new Color('#ffffff');
const MISSED = new Color('#ff2a1a');
const POST_WIDTH = 1.5;
const TOP = 6.6;

export function createGates() {
  const geometry = gateGeometry();
  const gates = GATES.map(({ x, z }) => {
    const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, ground(x, z), z);
    return { mesh, material, flash: 0, missed: false, halo: [x, ground(x, z) + 4.4, z - 1], colour: new Color(), gain: 0, dirty: true };
  });

  function tint(gate) {
    if (gate.missed) gate.colour.copy(MISSED);
    else gate.colour.copy(IDLE).lerp(FLASH, gate.flash);
    gate.gain = gate.missed ? 0.4 : 1.3 + gate.flash * 3;
    gate.material.color.copy(gate.colour).multiplyScalar(gate.gain);
    gate.dirty = true;
  }
  gates.forEach(tint);

  return {
    meshes: gates.map((gate) => gate.mesh),
    halos: gates.map((gate) => ({ at: gate.halo, size: 26, color: gate.colour.toArray() })),
    pass(index, through) {
      const gate = gates[index];
      if (!gate) return;
      gate.missed = !through;
      gate.flash = through ? 1 : 0;
      tint(gate);
    },
    reset() {
      for (const gate of gates) {
        gate.missed = false;
        gate.flash = 0;
        tint(gate);
      }
    },
    // Decays the flashes; reports each gate's glow to `paint(index, r, g, b)` while it changes.
    update(dt, paint) {
      gates.forEach((gate, i) => {
        if (gate.flash > 0) {
          gate.flash = Math.max(0, gate.flash - dt * 1.2);
          tint(gate);
        }
        if (!gate.dirty) return;
        gate.dirty = false;
        const glow = gate.missed ? 0.14 : 0.45;
        paint(i, gate.colour.r * glow, gate.colour.g * glow, gate.colour.b * glow);
      });
    },
  };
}

function gateGeometry() {
  const builder = createBuilder();
  const reach = GATE_HALF_WIDTH + POST_WIDTH / 2;
  for (const side of [-1, 1]) {
    for (let y = 0; y < TOP; y += 0.8) {
      builder.box([side * reach, y + 0.4, 0], [POST_WIDTH, 0.76, POST_WIDTH], '#ffffff', 0, (y / 0.8) % 2 ? 0.55 : 1);
    }
    builder.box([side * (reach + 0.15), 0.15, 0], [POST_WIDTH + 0.5, 0.3, POST_WIDTH + 0.5], '#ffffff', 0, 0.35);
  }
  for (let x = -reach; x < reach - 0.1; x += 0.8) {
    builder.box([x + 0.4, TOP + 0.6, 0], [0.76, POST_WIDTH, POST_WIDTH], '#ffffff', 0, Math.round((x + reach) / 0.8) % 2 ? 0.55 : 1);
  }
  const width = 2 * reach + POST_WIDTH;
  const back = 0.9;
  builder.panel([0, TOP + 2.35, -back], [-1, 0, 0], [0, 1, 0], width, 2.4, '#ffffff', null, 1);
  const size = 1.7;
  const thick = 0.6;
  const [top, bottom, z] = [TOP + 3.3, TOP + 1.4, -back - 0.04];
  for (let u = -width / 2 + 0.6; u < width / 2 - size; u += size + 0.35) {
    const at = u + size / 2;
    for (const arm of [-1, 1]) {
      const farOut = at + (arm * size) / 2;
      const inner = farOut - arm * thick;
      builder.quad([[-(at - thick / 2), bottom, z], [-(at + thick / 2), bottom, z], [-(arm < 0 ? inner : farOut), top, z], [-(arm < 0 ? farOut : inner), top, z]], '#ffffff', null, 0.2);
    }
  }
  return builder.geometry();
}

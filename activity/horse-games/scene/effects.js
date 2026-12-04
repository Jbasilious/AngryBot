// What flies about and what is left behind: snow thrown up by the board, flakes streaking past the camera, the line the
// board cuts, and the ring on the landing that says where the horse is coming down and whether it would stay up.

import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CircleGeometry, Color, DoubleSide, DynamicDrawUsage, Group, LineSegments, Mesh,
  MeshBasicMaterial, NormalBlending, Points, RingGeometry, ShaderMaterial, Vector3,
} from 'three';
import { surface, surfaceNormal } from '../course.js';

const OUT = new Vector3(0, 0, 1);
const LANDING_COLOURS = { stomped: '#35f2a0', clean: '#b8f23c', sketchy: '#ffb02e', bad: '#ff3b4e' };

export function createEffects(stage) {
  const spray = createSpray(stage);
  const flakes = createFlakes(stage);
  const line = createLine(stage);
  const ring = createRing(stage);
  return {
    burst: spray.burst,
    clear: line.clear,
    update(ride, dt) {
      spray.follow(ride, dt);
      line.follow(ride);
      ring.update(ride, dt);
      spray.update(dt);
      flakes.update(dt);
    },
  };
}

function attribute(geometry, name, count, size) {
  const made = new BufferAttribute(new Float32Array(count * size), size).setUsage(DynamicDrawUsage);
  geometry.setAttribute(name, made);
  return made;
}

// ------------------------------------------------------------------ snow thrown up

function createSpray({ scene, renderer, camera, quality }) {
  const count = quality === 'high' ? 1100 : 480;
  const geometry = new BufferGeometry();
  const position = attribute(geometry, 'position', count, 3);
  const look = attribute(geometry, 'look', count, 2); // size in metres, and how much of it is left
  const velocity = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const life = new Float32Array(count);
  const age = new Float32Array(count).fill(1);
  const material = new ShaderMaterial({
    uniforms: { scale: { value: 1 } },
    vertexShader: `
      attribute vec2 look;
      uniform float scale;
      varying float left;
      void main() {
        vec4 at = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * at;
        gl_PointSize = min(look.x * scale / max(0.4, -at.z), 180.0);
        left = look.y * smoothstep(0.4, 2.2, -at.z);
      }`,
    fragmentShader: `
      varying float left;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float soft = 1.0 - dot(p, p);
        if (soft <= 0.0 || left <= 0.0) discard;
        gl_FragColor = vec4(mix(vec3(0.62, 0.68, 0.92), vec3(1.0, 0.96, 0.93), 0.5 - 0.5 * p.y), soft * left * 0.6);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: NormalBlending,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  const push = new Vector3();
  const across = new Vector3();
  const from = new Vector3();
  let next = 0;
  let owed = 0;

  function throwOne(at, way, spread, grain, seconds) {
    const i = next;
    next = (next + 1) % count;
    for (let axis = 0; axis < 3; axis++) {
      position.array[i * 3 + axis] = at.getComponent(axis) + (Math.random() - 0.5) * 0.35;
      velocity[i * 3 + axis] = way.getComponent(axis) + (Math.random() - 0.5) * spread;
    }
    size[i] = grain * (0.6 + 0.8 * Math.random());
    life[i] = seconds * (0.6 + 0.7 * Math.random());
    age[i] = 0;
  }

  return {
    // A cloud all round `at`, of something hitting the snow at `strength` metres a second.
    burst(at, way, normal, strength) {
      const many = Math.min(count * 0.5, 30 + strength * 11);
      for (let i = 0; i < many; i++) {
        const angle = Math.random() * Math.PI * 2;
        push.set(Math.cos(angle), 0, Math.sin(angle)).projectOnPlane(normal).normalize().multiplyScalar((0.1 + 0.28 * Math.random()) * strength);
        push.addScaledVector(normal, (0.05 + 0.3 * Math.random() ** 2) * strength).addScaledVector(way, 0.35 + 0.3 * Math.random());
        throwOne(at, push, 1.5, 0.3 + 0.015 * strength, 1);
      }
    },
    // Off the edge of a board that is turning, sliding or stopping, and a little from behind any board.
    follow(ride, dt) {
      if (ride.mode !== 'snow' && !(ride.mode === 'tumble' && ride.doll.flying < 0.1)) return;
      const { speed, normal, velocity: going } = ride;
      const edge = ride.mode === 'tumble' ? speed * 0.25 : Math.abs(ride.slip) * 1.6 + Math.abs(ride.turning) * speed * 0.55 + ride.braking * speed * 0.8;
      owed += Math.min(420, speed * 1.1 + edge * 26) * dt;
      across.crossVectors(going, normal).normalize();
      const way = ride.braking > 0.3 || ride.mode === 'tumble' ? 0 : -Math.sign(ride.turning || ride.slip || 0);
      for (; owed > 1; owed--) {
        from.copy(ride.position).addScaledVector(going, -0.012 * Math.random()).addScaledVector(across, way * 0.12);
        push.copy(going).multiplyScalar(0.3 + 0.3 * Math.random());
        push.addScaledVector(across, way * edge * (0.2 + 0.4 * Math.random())).addScaledVector(normal, 0.6 + edge * 0.28 * Math.random());
        throwOne(from, push, 0.8 + edge * 0.18, 0.2 + Math.min(0.5, edge * 0.028), 0.75);
      }
    },
    update(dt) {
      for (let i = 0; i < count; i++) {
        if (age[i] >= 1) continue;
        age[i] += dt / life[i];
        const drag = Math.exp(-1.9 * dt);
        velocity[i * 3] *= drag;
        velocity[i * 3 + 1] = (velocity[i * 3 + 1] - 7 * dt) * drag;
        velocity[i * 3 + 2] *= drag;
        for (let axis = 0; axis < 3; axis++) position.array[i * 3 + axis] += velocity[i * 3 + axis] * dt;
        look.array[i * 2] = size[i] * (1 + 2.4 * age[i]);
        look.array[i * 2 + 1] = Math.max(0, 1 - age[i]) ** 1.3;
      }
      position.needsUpdate = look.needsUpdate = true;
      material.uniforms.scale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    },
  };
}

// ------------------------------------------------------------------ flakes, streaked by how fast the camera flies

const BOX = new Vector3(46, 26, 46);

function createFlakes({ scene, camera, quality }) {
  const count = quality === 'high' ? 420 : 200;
  const seeds = new Float32Array(count * 6);
  const ends = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    for (let axis = 0; axis < 3; axis++) seeds[i * 6 + axis] = seeds[i * 6 + 3 + axis] = Math.random();
    ends[i * 2 + 1] = 1;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(seeds, 3));
  geometry.setAttribute('end', new BufferAttribute(ends, 1));
  const uniforms = { eye: { value: new Vector3() }, drift: { value: new Vector3() }, streak: { value: new Vector3() }, box: { value: BOX } };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute float end;
      uniform vec3 eye, drift, streak, box;
      varying float shown;
      void main() {
        vec3 near = (fract(position + (drift - eye) / box) - 0.5) * box;
        shown = smoothstep(0.5, 0.32, max(abs(near.x) / box.x, max(abs(near.y) / box.y, abs(near.z) / box.z))) * smoothstep(1.0, 4.0, length(near));
        shown *= mix(1.0, 0.1, end);
        gl_Position = projectionMatrix * viewMatrix * vec4(eye + near + streak * end, 1.0);
      }`,
    fragmentShader: `
      varying float shown;
      void main() {
        gl_FragColor = vec4(1.0, 0.98, 0.96, shown * 0.55);
      }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
  const lines = new LineSegments(geometry, material);
  lines.frustumCulled = false;
  scene.add(lines);
  const last = new Vector3();
  const moved = new Vector3();

  return {
    update(dt) {
      if (!dt) return;
      moved.subVectors(camera.position, last).divideScalar(dt);
      last.copy(camera.position);
      if (moved.length() > 130) moved.set(0, 0, 0); // a cut, not a flight
      uniforms.eye.value.copy(camera.position);
      uniforms.drift.value.x += 1.1 * dt;
      uniforms.drift.value.y -= 1.6 * dt;
      moved.multiplyScalar(0.028).y += 0.03;
      uniforms.streak.value.lerp(moved, 0.3);
    },
  };
}

// ------------------------------------------------------------------ the line cut in the snow

function createLine({ scene }) {
  const count = 900;
  const geometry = new BufferGeometry();
  const position = attribute(geometry, 'position', count * 2, 3);
  const index = [];
  for (let i = 0; i < count - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  const material = new MeshBasicMaterial({
    color: '#6f7fc0', transparent: true, opacity: 0.42, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const last = new Vector3();
  const across = new Vector3();
  const normal = new Vector3();
  let used = 0;
  let cutting = false;

  function mark(x, z, half) {
    const y = surface(x, z);
    for (const way of [-1, 1]) {
      position.setXYZ(used * 2 + (way + 1) / 2, x + across.x * half * way, y + 0.03 + across.y * half * way, z + across.z * half * way);
    }
    used++;
  }

  return {
    clear() {
      used = 0;
      cutting = false;
      geometry.setDrawRange(0, 0);
    },
    follow(ride) {
      const on = ride.mode === 'snow' && ride.speed > 0.5;
      if (!on || used >= count - 2) {
        cutting = false;
        return;
      }
      const { x, z } = ride.position;
      if (cutting && Math.hypot(x - last.x, z - last.z) < 0.9) return;
      surfaceNormal(x, z, normal);
      across.crossVectors(ride.velocity, normal).normalize();
      if (!cutting) mark(x, z, 0); // a strip of no width joins it to the last one
      mark(x, z, 0.1 + 0.55 * ride.braking);
      last.copy(ride.position);
      cutting = true;
      position.needsUpdate = true;
      geometry.setDrawRange(0, (used - 1) * 6);
    },
  };
}

// ------------------------------------------------------------------ where it is coming down

function createRing({ scene }) {
  const group = new Group();
  const material = new MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: true, side: DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 });
  const fill = material.clone();
  const rim = new Mesh(new RingGeometry(0.86, 1, 64), material);
  const middle = new Mesh(new CircleGeometry(0.86, 48), fill);
  group.add(rim, middle);
  group.visible = false;
  scene.add(group);
  const normal = new Vector3();
  const wanted = new Color();
  let shown = 0;

  return {
    update(ride, dt) {
      const falling = ride.mode === 'air' && ride.air.big && ride.air.time > 0.5 && ride.air.landsIn < 60;
      shown = falling ? Math.min(1, shown + dt * 2) : 0;
      group.visible = shown > 0;
      if (!falling) return;
      const { landsAt, landsIn, ifNow } = ride.air;
      surfaceNormal(landsAt.x, landsAt.z, normal);
      group.position.copy(landsAt).addScaledVector(normal, 0.12);
      group.quaternion.setFromUnitVectors(OUT, normal);
      rim.scale.setScalar(2.4 + landsIn * 3);
      middle.scale.copy(rim.scale);
      wanted.set(LANDING_COLOURS[ifNow ?? 'bad']);
      material.color.lerp(wanted, 1 - Math.exp(-14 * dt));
      fill.color.copy(material.color);
      material.opacity = 0.95 * shown;
      fill.opacity = 0.2 * shown;
    },
  };
}

// A late winter afternoon: deep blue overhead, gold toward the sun, rose opposite it, and thin high cloud.

import { BackSide, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry } from 'three';

const vertexShader = `
  varying vec3 vWay;
  void main() {
    vWay = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position.z = gl_Position.w * 0.99999;
  }`;

const fragmentShader = `
  uniform vec3 sun;
  varying vec3 vWay;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float cloud(vec2 p) {
    float sum = 0.0;
    float size = 0.5;
    for (int i = 0; i < 5; i++) {
      sum += size * noise(p);
      p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1;
      size *= 0.5;
    }
    return sum;
  }

  void main() {
    vec3 way = normalize(vWay);
    float up = max(way.y, 0.0);
    float toSun = dot(way, sun);
    float facing = 0.5 + 0.5 * dot(normalize(way.xz + 1e-4), normalize(sun.xz));

    vec3 zenith = vec3(0.045, 0.13, 0.36);
    vec3 middle = mix(vec3(0.22, 0.29, 0.56), vec3(0.42, 0.45, 0.62), facing);
    vec3 horizon = mix(vec3(0.50, 0.38, 0.56), vec3(0.95, 0.50, 0.26), facing * facing);
    vec3 colour = mix(horizon, middle, smoothstep(0.0, 0.2, up));
    colour = mix(colour, zenith, smoothstep(0.1, 0.65, up));

    vec2 at = way.xz / (up + 0.16);
    float wisps = smoothstep(0.50, 0.86, cloud(at * vec2(1.1, 2.6) + 4.0)) * smoothstep(0.03, 0.22, up);
    vec3 lit = mix(vec3(0.85, 0.62, 0.72), vec3(1.5, 1.02, 0.66), facing);
    colour = mix(colour, lit, wisps * 0.62);

    colour += vec3(1.3, 0.72, 0.32) * pow(max(toSun, 0.0), 9.0) * 0.42;
    colour += vec3(1.6, 1.1, 0.7) * pow(max(toSun, 0.0), 240.0) * 1.2;
    colour += vec3(14.0, 11.0, 8.0) * smoothstep(0.99935, 0.9997, toSun);
    colour = mix(colour, vec3(0.50, 0.47, 0.62), smoothstep(0.0, -0.12, way.y));

    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createSky(sun) {
  const material = new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { sun: { value: sun } }, side: BackSide, depthWrite: false });
  const dome = new Mesh(new SphereGeometry(5000, 48, 32), material);
  dome.frustumCulled = false;
  dome.renderOrder = -1;

  return {
    dome,
    // The sky as goggles, helmets and steel reflect it.
    reflections(renderer) {
      const pmrem = new PMREMGenerator(renderer);
      const alone = new Scene();
      alone.add(new Mesh(new SphereGeometry(50, 48, 32), material));
      const { texture } = pmrem.fromScene(alone, 0, 0.1, 100);
      pmrem.dispose();
      return texture;
    },
  };
}

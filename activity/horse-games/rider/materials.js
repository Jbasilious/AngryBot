// What the horse and its kit are made of. Colours are painted into the vertices; hair, dapples and crinkles are worked out in
// the shader from where a point was on the standing horse, so they stay put as it moves.

import { Color, DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, Vector3 } from 'three';
import { createHide } from '../../scene/hide.js';

const NOISE = `
  float grainHash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float grain(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(grainHash(i), grainHash(i + vec3(1, 0, 0)), f.x), mix(grainHash(i + vec3(0, 1, 0)), grainHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(grainHash(i + vec3(0, 0, 1)), grainHash(i + vec3(1, 0, 1)), f.x), mix(grainHash(i + vec3(0, 1, 1)), grainHash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }`;

const BUMPED = `
  vec3 bumped(vec3 at, vec3 n, float height, float facing) {
    vec3 sx = dFdx(at);
    vec3 sy = dFdy(at);
    vec3 r1 = cross(sy, n);
    vec3 r2 = cross(n, sx);
    float det = dot(sx, r1) * facing;
    return normalize(abs(det) * n - sign(det) * (dFdx(height) * r1 + dFdy(height) * r2));
  }`;

// `height` is GLSL giving how far the surface stands out, in metres, at `p`; `shade` how light it is there.
function textured(material, height, shade) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAt;${NOISE}${BUMPED}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 p = vAt;\nfloat relief = ${height};\ndiffuseColor.rgb *= ${shade};`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumped(-vViewPosition, normal, relief, faceDirection);');
  };
  material.customProgramCacheKey = () => height + shade;
  return material;
}

// How much of the second colour of a coat there is at `p`.
const PATTERNS = {
  none: 'return 0.0;',
  patches: `
    vec3 q = p + 0.05 * vec3(grain(p * 9.0), grain(p * 9.0 + 7.0), grain(p * 9.0 + 13.0));
    return smoothstep(0.5, 0.525, 0.8 * grain(q * vec3(4.6, 3.4, 4.6) + 2.5) + 0.2 * grain(q * 21.0));`,
  dapples: `
    vec3 q = p * 17.0 + 0.5 * vec3(grain(p * 30.0), grain(p * 30.0 + 5.0), grain(p * 30.0 + 11.0));
    vec3 cell = floor(q);
    float nearest = 9.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 beside = cell + vec3(x, y, z);
      vec3 spot = beside + 0.2 + 0.6 * vec3(grainHash(beside), grainHash(beside + 31.0), grainHash(beside + 57.0));
      nearest = min(nearest, distance(q, spot));
    }
    return smoothstep(0.72, 0.3, nearest) * (0.45 + 0.5 * grain(p * 5.0));`,
};

// Blackjack's own hide, with the coat's dapples or patches in it.
function createFur(look, sky) {
  const kind = look.dapples ? 'dapples' : look.patches ? 'patches' : 'none';
  const hide = createHide();
  const fur = hide.clone();
  fur.roughness = 0.52;
  fur.specularIntensity = 0.6;
  fur.envMap = sky;
  fur.onBeforeCompile = (shader) => {
    hide.onBeforeCompile(shader);
    shader.uniforms.second = { value: new Color(look.dapples ?? look.patches) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float pattern;\nvarying float vPattern;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPattern = pattern;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 second;\nvarying float vPattern;${NOISE}\nfloat patternAt(vec3 p) {${PATTERNS[kind]}}`)
      .replace('float hairLevel = hairHeight();', `
        float lie = grain(vHairAt * vec3(55.0, 13.0, 55.0) + 3.0 * grain(vHairAt * 8.0)); // the way the coat lies, in streaks
        diffuseColor.rgb *= (0.8 + 0.34 * grain(vHairAt * vec3(9.0, 5.0, 9.0))) * (0.88 + 0.24 * lie);
        if (vPattern > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, second, vPattern * patternAt(vHairAt));
        float hairLevel = hairHeight();`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * (0.8 + 0.45 * lie);')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.sheenColor *= smoothstep(0.004, 0.03, dot(diffuseColor.rgb, vec3(0.333))); // nothing down a nostril shines`);
  };
  fur.customProgramCacheKey = () => `fur with ${kind}`;
  return fur;
}

// `sky` is what lights them besides the sun, and more of it than falls on the hill: they have the snow all round them.
export function createMaterials(look, sky) {
  return {
    fur: createFur(look, sky),
    nylon: textured(
      new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.46, clearcoat: 0.2, clearcoatRoughness: 0.4, envMap: sky, envMapIntensity: 0.9 }),
      '(0.016 * abs(grain(p * vec3(13.0, 8.0, 13.0) + 2.0 * grain(p * 9.0)) - 0.5) + 0.006 * abs(grain(p * vec3(34.0, 22.0, 34.0)) - 0.5))',
      '(0.82 + 0.5 * abs(grain(p * vec3(13.0, 8.0, 13.0) + 2.0 * grain(p * 9.0)) - 0.5))',
    ),
    strap: new MeshStandardMaterial({ roughness: 0.8, envMap: sky }), // the goggles' strap, its map set by whoever makes it
    rubber: new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, envMap: sky }),
    gloss: new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.15, envMap: sky }),
    lens: new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.07, metalness: 0.9, clearcoat: 1, clearcoatRoughness: 0.04, envMap: sky, envMapIntensity: 1.3 }),
    steel: new MeshStandardMaterial({ color: '#a7abb0', metalness: 1, roughness: 0.3, envMap: sky }),
  };
}

// Ribbons of hair, frayed into strands and streaming in the wind. A vertex's `strand` is how far across all the ribbons it
// is, how far along its own, and how much the wind takes it. `wind` is in the space the hair was modelled in, and is how
// far the tip of a lock is blown.
export function createHairMaterial(sky) {
  const wind = { value: new Vector3() };
  const time = { value: 0 };
  const material = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.46, side: DoubleSide, sheen: 0.2, sheenRoughness: 0.4, sheenColor: '#b8a890', envMap: sky, envMapIntensity: 0.8 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { wind, time });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 strand;\nvarying vec3 vStrand;\nuniform vec3 wind;\nuniform float time;')
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
        {
          vStrand = strand;
          float strength = length(wind);
          vec3 ripple = vec3(sin(time * 17.0 + position.y * 21.0 + strand.x), sin(time * 23.0 + position.y * 17.0 + strand.x * 1.7), cos(time * 19.0 + position.y * 26.0));
          transformed += strand.z * strand.z * (wind + ripple * strength * 0.16);
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStrand;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float hairsAcross = vStrand.x * 11.0;
        vec2 hairs = fract(sin(floor(hairsAcross) * vec2(12.9898, 78.233)) * 43758.5453);
        hairs = mix(hairs, vec2(0.75, 0.5), smoothstep(0.5, 1.5, fwidth(hairsAcross))); // one lock once they are too fine to see
        if (vStrand.y > 0.45 + 0.65 * hairs.x || (hairs.y < 0.2 && vStrand.y > 0.12)) discard;
        diffuseColor.rgb *= 0.66 + 0.68 * hairs.y;`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(vNormal);'); // lit alike from both sides
  };
  material.customProgramCacheKey = () => 'streaming hair';
  return { material, wind: wind.value, time };
}

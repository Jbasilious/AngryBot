// How the crowd moves, in shader code shared by the spectators, their signs and their flags: they sway when idle,
// hop faster and raise their arms as the excitement rises, and all jump when the crowd cheers.

import { Vector3 } from 'three';

export function crowdUniforms() {
  return { uTime: { value: 0 }, uExcite: { value: 0.15 }, uCheer: { value: 0 }, uRider: { value: new Vector3() }, uHeight: { value: 1080 } };
}

// `look` is (phase, hat, prop, vigor) of one spectator and `home` where they stand. The answer is how far to move
// the whole body (x, y, z) and how far to raise the arms, 0 to 1 (w).
export const MOTION = /* glsl */`
  uniform float uTime;
  uniform float uExcite;
  uniform float uCheer;
  uniform vec3 uRider;

  float crowdRate(float e) { return mix(2.4, 4.6, e); }

  float crowdEnergy(vec4 look, vec3 home) {
    float near = 1.0 - smoothstep(40.0, 260.0, distance(home.xz, uRider.xz));
    return clamp(uExcite * look.w * (0.7 + 0.6 * near), 0.0, 1.0);
  }

  vec4 crowdMove(vec4 look, vec3 home) {
    float turn = look.x * 6.2831;
    float e = crowdEnergy(look, home);
    float hop = pow(abs(sin(uTime * crowdRate(e) + turn)), 1.3) * (0.015 + 0.2 * e * e);
    float jump = abs(sin(uTime * 6.0 + turn * 0.25)) * 0.55 * uCheer;
    float sway = sin(uTime * 0.9 + turn * 3.0) * (0.02 + 0.05 * e);
    float lift = clamp(e * 1.8 - 0.7 + uCheer * 1.6, 0.0, 1.0);
    return vec4(sway, hop + jump, sway * 0.5, lift);
  }`;

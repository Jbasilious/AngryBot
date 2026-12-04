// Soft glows around the lights: one pooled set of additive sprites sized in metres, whose colours can be changed.

import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial } from 'three';

export function createHalos(list, uniforms) {
  const positions = new Float32BufferAttribute(list.flatMap((halo) => halo.at), 3);
  const colours = new Float32BufferAttribute(list.flatMap((halo) => halo.color), 3);
  const sizes = new Float32BufferAttribute(list.map((halo) => halo.size), 1);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('colour', colours);
  geometry.setAttribute('size', sizes);
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec3 colour;
      attribute float size;
      uniform float uHeight;
      varying vec3 vColour;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = min(size * projectionMatrix[1][1] * uHeight * 0.5 / -view.z, 220.0);
        vColour = colour;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vColour;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float glow = pow(max(1.0 - d, 0.0), 2.4);
        gl_FragColor = vec4(vColour * glow, glow);
      }`,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return {
    points,
    paint(index, r, g, b) {
      colours.setXYZ(index, r, g, b);
      colours.needsUpdate = true;
    },
  };
}

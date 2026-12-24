// The felt's nap as real fibres: each one a short strand rooted in the ball, leaning with the
// tufts around it and curling as it goes, coloured by what is printed under its root (so the CG
// sits on the fibres) and darker at the root, where its neighbours shade it. Lit as hair is:
// light wraps round the strand, and a thin highlight runs along it (Kajiya-Kay).
import * as THREE from 'three';
import { strands } from './strands.js';

// the strands as a mesh; g: strands already worked out (ballwork.js)
export function buildFibres(o, R, g0 = strands(o, R, THREE.Vector3)) {
  const g = new THREE.BufferGeometry();
  for (const k in g0) g.setAttribute(k, new THREE.BufferAttribute(g0[k], k === 'h' ? 1 : 3));
  return g;
}

export function fibreMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(1, 1, 1) }, amb: { value: new THREE.Color(0.3, 0.32, 0.36) }, shine: { value: 0.25 }, soilCol: { value: new THREE.Color(1, 1, 1) }, soil: { value: 0 }, cover: { value: 1 } }, alphaToCoverage: true, // v2: a fibre thinner than a pixel fills only its share of it (cover), so from further off the nap is a soft edge, not specks
    vertexShader: `
      attribute vec3 color; attribute vec3 nrm; attribute vec3 tng; attribute float h;
      varying vec3 vC; varying vec3 vN; varying vec3 vT; varying vec3 vW; varying float vH;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * nrm); vT = normalize(mat3(modelMatrix) * tng); vC = color; vH = h;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 amb; uniform float shine; uniform vec3 soilCol; uniform float soil; uniform float cover;
      varying vec3 vC; varying vec3 vN; varying vec3 vT; varying vec3 vW; varying float vH;
      void main() {
        vec3 V = normalize(cameraPosition - vW), Hh = normalize(sunDir + V);
        float lit = smoothstep(-0.25, 0.35, dot(vN, sunDir));          // the ball's own shadow side
        float wrap = clamp(dot(vT, sunDir) * 0.0 + 0.55 + 0.45 * sqrt(max(0.0, 1.0 - pow(dot(vT, sunDir), 2.0))), 0.0, 1.0);
        float th = dot(vT, Hh), spec = pow(sqrt(max(0.0, 1.0 - th * th)), 80.0) * lit;
        float far = smoothstep(0.5, 2.0, length(cameraPosition - vW));  // past a metre or two a strand is under a pixel: show the felt's even tone, not specks
        float ao = mix(mix(0.72, 1.0, vH), 0.95, far);                   // a little shaded at the root by its neighbours
        vec3 c = mix(vC, soilCol, soil * 0.6 * smoothstep(0.02, 0.2, max(vC.r, vC.g))) * mix(1.0, 0.98, far) /* dust shows on the felt, hardly on the ink */ * ao * (amb + sunCol * wrap * lit * 0.318) + sunCol * spec * shine * 0.06 * vH * (1.0 - far);
        gl_FragColor = vec4(c, cover);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

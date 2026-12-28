// Ночное небо: градиент и звёзды на бесконечности. Рисуются первыми, глубину не трогают.
import * as THREE from 'three';
import { random } from '../../street.js';

export function nightSky(horizon, zenith) {
  const far = 'gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position.z = gl_Position.w * 0.99999;';
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { a: { value: horizon }, b: { value: zenith } },
    vertexShader: `varying vec3 v; void main() { v = position; ${far} }`,
    fragmentShader: `uniform vec3 a, b; varying vec3 v; void main() { float h = max(0.0, normalize(v).y); gl_FragColor = vec4(mix(a, b, 1.0 - exp(-h * 4.5)), 1.0); }`,
  }));
  const rnd = random(2024), N = 1500, p = [], k = [];
  for (let i = 0; i < N; i++) {
    const y = 0.03 + 0.97 * rnd(), a = rnd() * Math.PI * 2, r = Math.sqrt(1 - y * y);
    p.push(Math.sin(a) * r * 10, y * 10, Math.cos(a) * r * 10); k.push(rnd() ** 7, rnd());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('kind', new THREE.Float32BufferAttribute(k, 2));
  const view = { value: 1000 };
  const stars = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, uniforms: { view },
    vertexShader: `attribute vec2 kind; uniform float view; varying vec3 c;
      void main() { ${far} float s = view / 1000.0 * (1.5 + 2.6 * kind.x), k = max(1.0, 1.6 / s); gl_PointSize = s * k;
        c = mix(vec3(0.6, 0.75, 1.0), vec3(1.0, 0.86, 0.66), step(0.75, kind.y)) * (0.14 + 0.9 * kind.x) / (k * k) * smoothstep(0.2, 2.5, position.y); }`,
    fragmentShader: `varying vec3 c; void main() { float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(c * smoothstep(0.5, 0.15, r), 1.0); }`,
  }));
  dome.renderOrder = -20; stars.renderOrder = -19;
  dome.name = 'sky'; stars.name = 'stars';
  dome.frustumCulled = stars.frustumCulled = false;
  return { dome, stars, view };
}

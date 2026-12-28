// Падающий снег: точки в коробке, которая едет вместе с камерой, а снежинки
// остаются на месте в мире. Всё движение считает видеокарта.
import * as THREE from 'three';
import { random } from '../../street.js';

const BOX = [44, 18, 60], COUNT = 7000;

export function snowfall(world) {
  const rnd = random(99), p = new Float32Array(COUNT * 3), k = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) { p[i * 3] = rnd(); p[i * 3 + 1] = rnd(); p[i * 3 + 2] = rnd(); k[i] = rnd(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('kind', new THREE.BufferAttribute(k, 1));
  const box = new THREE.Vector3(...BOX);
  const u = {
    box: { value: box }, shift: { value: new THREE.Vector3() }, eye: { value: new THREE.Vector3() },
    time: { value: 0 }, scale: { value: 500 }, color: { value: new THREE.Color(0xffffff) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `
      uniform vec3 box, shift, eye; uniform float time, scale; attribute float kind; varying float a;
      void main() {
        // shift - положение в долях коробки: снежинка неподвижна относительно улицы
        vec3 q = position - shift;
        q.x += sin(time * (0.5 + kind) + kind * 40.0) * 0.012;
        q.z += cos(time * (0.4 + kind) + kind * 70.0) * 0.008;
        q = (fract(q) - vec3(0.5, 0.5, 0.92)) * box;
        vec4 v = viewMatrix * vec4(eye + q, 1.0);
        float d = -v.z;
        gl_Position = projectionMatrix * v;
        gl_PointSize = clamp(scale * (0.018 + 0.022 * kind) / max(d, 0.1), 1.0, scale * 0.012);
        a = smoothstep(0.8, 2.5, d) * (1.0 - smoothstep(25.0, 54.0, d)) * 0.9;
      }`,
    fragmentShader: `
      uniform vec3 color; varying float a;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(color, a * smoothstep(0.5, 0.25, r));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(g, mat);
  points.name = 'snowfall';
  points.frustumCulled = false;
  points.renderOrder = 10;
  world.scene.add(points);
  world.resizers.push((w, h, ratio) => { u.scale.value = (h * ratio) / (2 * Math.tan((world.camera.fov * Math.PI) / 360)); });
  const frac = (x) => x - Math.floor(x);
  world.updaters.push((sim) => {
    const c = world.camera.position;
    u.eye.value.copy(c);
    u.time.value = sim.time % 1000;
    // Полный путь считаем в double и отдаём только дробную часть. Падение 1,3 м/с
    u.shift.value.set(frac(c.x / BOX[0] + (sim.time * 0.5) / BOX[0]), frac((c.y + sim.time * 1.3) / BOX[1]), frac((c.z - sim.origin) / BOX[2]));
  });
  return points;
}

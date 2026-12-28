// Кадр в HalfFloat, мягкий широкий bloom по цепочке уменьшенных копий и вывод на экран.
import * as THREE from 'three';
import { LITE } from '../../lite.js';

const LEVELS = 7;
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const DOWN = /* glsl */ `
varying vec2 vUv; uniform sampler2D map; uniform vec2 texel; uniform bool first;
vec3 t(float x, float y) {
  vec4 q = texture(map, vUv + vec2(x, y) * texel);
  if (!first) return q.rgb;
  vec3 c = min(q.rgb * q.a, vec3(24.0));   // в альфе запас яркости огней
  // В сияние идёт то, что ярче порога, с плавным переходом. Цвет сгущается: середина
  // огня (255, 225, 170) даёт ореол (255, 170, 70), красное остаётся красным, белое белым
  float m = max(c.r, max(c.g, c.b)), k = max(0.0, m - 0.55); k = k * k / (k + 0.6);
  return pow(c / max(m, 1e-4), vec3(3.1)) * k;
}
void main() {
  vec3 c = t(0., 0.) * 0.125 + (t(-2., 2.) + t(2., 2.) + t(-2., -2.) + t(2., -2.)) * 0.03125
    + (t(0., 2.) + t(-2., 0.) + t(2., 0.) + t(0., -2.)) * 0.0625 + (t(-1., 1.) + t(1., 1.) + t(-1., -1.) + t(1., -1.)) * 0.125;
  gl_FragColor = vec4(c, 1.0);
}`;
const UP = /* glsl */ `
varying vec2 vUv; uniform sampler2D map, own; uniform vec2 texel; uniform float weight, ownWeight;
vec3 t(float x, float y) { return texture(map, vUv + vec2(x, y) * texel).rgb; }
void main() {
  vec3 c = t(0., 0.) * 4.0 + (t(-1., 0.) + t(1., 0.) + t(0., 1.) + t(0., -1.)) * 2.0 + t(-1., 1.) + t(1., 1.) + t(-1., -1.) + t(1., -1.);
  gl_FragColor = vec4(c / 16.0 * weight + texture(own, vUv).rgb * ownWeight, 1.0);
}`;
const OUT = /* glsl */ `
varying vec2 vUv; uniform sampler2D map, bloom; uniform float strength;
void main() {
  vec3 c = texture(map, vUv).rgb + texture(bloom, vUv).rgb * strength;
  // Сжимаем самый яркий канал, остальные в той же пропорции: огонь не выгорает в белое
  float m = max(c.r, max(c.g, c.b)), k = m < 0.6 ? m : 0.6 + 0.4 * (1.0 - exp(-(m - 0.6) / 0.4));
  c *= k / max(m, 1e-5);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
  // Лёгкий шум прячет ступеньки тёмного неба
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`;

export class Bloom {
  constructor() {
    const rt = (samples = 0, depthBuffer = false) => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples, depthBuffer });
    this.frame = rt(LITE ? 0 : 4, true);
    this.down = Array.from({ length: LEVELS }, () => rt());
    this.up = Array.from({ length: LEVELS - 1 }, () => rt());
    const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
    });
    this.mats = {
      down: mat(DOWN, { map: null, texel: new THREE.Vector2(), first: false }),
      up: mat(UP, { map: null, own: null, texel: new THREE.Vector2(), weight: 1, ownWeight: 1 }),
      out: mat(OUT, { map: null, bloom: null, strength: 0.3 }),
    };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mats.down);
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene().add(this.quad);
    this.camera = new THREE.Camera();
  }

  resize(w, h) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
    this.frame.setSize(w, h);
    this.down.forEach((t, i) => {
      const a = Math.max(2, w >> (i + 1)), b = Math.max(2, h >> (i + 1));
      t.setSize(a, b); this.up[i]?.setSize(a, b);
    });
  }

  pass(renderer, name, target, values) {
    const m = (this.quad.material = this.mats[name]);
    for (const [k, v] of Object.entries(values)) m.uniforms[k].value = v;
    if (values.map && m.uniforms.texel) m.uniforms.texel.value.set(1 / values.map.image.width, 1 / values.map.image.height);
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.camera);
  }

  // Готовый кадр уже лежит в this.frame
  finish(renderer) {
    const { down, up } = this;
    down.forEach((t, i) => this.pass(renderer, 'down', t, { map: (i ? down[i - 1] : this.frame).texture, first: i === 0 }));
    for (let i = LEVELS - 2; i >= 0; i--) {
      this.pass(renderer, 'up', up[i], { map: (i === LEVELS - 2 ? down[i + 1] : up[i + 1]).texture, own: down[i].texture, weight: 0.84, ownWeight: 0.34 });
    }
    this.pass(renderer, 'out', null, { map: this.frame.texture, bloom: up[0].texture });
  }
}

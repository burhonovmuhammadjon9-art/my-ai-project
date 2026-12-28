// Все текстуры рисует видеокарта при загрузке: по одному кадру 1024x1024 на слой.
// Два массива слоёв: color (rgb - цвет-множитель, a - шероховатость)
// и normal (rgb - нормаль, a - затенение впадин). Мипы и анизотропия 16 у обоих.
import * as THREE from 'three';
import { LITE } from '../../lite.js';

export const SIZE = LITE ? 512 : 1024;
export const LAYER = { plaster: 0, brick: 1, stone: 2, snow: 3, asphalt: 4, lime: 5, wood: 6, slate: 7, metal: 8, plain: 9, masks: 10 };
export const COUNT = 11;
// Сколько метров покрывает один повтор слоя
export const TILE = [4, 2, 2.4, 3, 3, 2, 1, 2, 1, 1, 1];

const fragment = /* glsl */ `
precision highp float; precision highp int;
uniform int layer, part; uniform float tile;
varying vec2 vUv;

float hash(vec2 p) { uvec2 q = uvec2(ivec2(p) + 32768) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n >> 8) / 16777216.0; }
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 917.0)); }
// Шум, который повторяется через per клеток: текстура без шва
float noise(vec2 p, vec2 per) {
  vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 a = mod(i, per), b = mod(i + 1.0, per);
  return mix(mix(hash(a), hash(vec2(b.x, a.y)), f.x), mix(hash(vec2(a.x, b.y)), hash(b), f.x), f.y);
}
float fbm(vec2 uv, vec2 per, int oct) {
  float s = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < oct; i++) { s += a * noise(uv * per + float(i) * 19.0, per); n += a; per *= 2.0; a *= 0.5; }
  return s / n;
}
float fbm(vec2 uv, float per, int oct) { return fbm(uv, vec2(per), oct); }
// Ячейки: x - до ближайшего зерна, y - до границы, z - номер зерна
vec3 cells(vec2 uv, vec2 per) {
  vec2 p = uv * per, i = floor(p), f = p - i; float d1 = 9.0, d2 = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), c = mod(i + g, per), r = g + hash2(c) - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = hash(c + 51.0); } else if (d < d2) d2 = d;
  }
  return vec3(sqrt(d1), sqrt(d2) - sqrt(d1), id);
}
// Трещины: границы крупных ячеек, искажённые шумом и местами стёртые
float cracks(vec2 uv, float per, float width, float keep) {
  vec2 w = vec2(fbm(uv, 9.0, 4), fbm(uv + 0.37, 9.0, 4)) - 0.5;
  float e = cells(uv + w * 0.16, vec2(per)).y;
  return (1.0 - smoothstep(0.0, width, e)) * smoothstep(keep, keep + 0.12, fbm(uv + 0.71, 3.0, 3));
}
float box(vec2 f, vec2 half_, float r) { vec2 q = abs(f) - half_ + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }

// c - цвет-множитель, r - шероховатость; возвращает высоту в метрах
float surf(vec2 uv, out vec3 c, out float r) {
  float h = 0.0; c = vec3(1.0); r = 0.8;
  if (layer == 0) {                       // потемневшая штукатурка с трещинами
    float big = fbm(uv, 3.0, 5), mid = fbm(uv + 0.3, 13.0, 4), grain = noise(uv * 420.0, vec2(420.0));
    float k = cracks(uv, 5.0, 0.022, 0.5), fall = smoothstep(0.66, 0.69, fbm(uv + 0.55, 6.0, 5));
    c = vec3(0.78 + 0.42 * big) * (0.9 + 0.2 * mid) * (0.95 + 0.1 * grain);
    c = mix(c, vec3(0.62, 0.56, 0.52) * (0.8 + 0.4 * mid), fall * 0.8);
    c *= mix(vec3(1.0), vec3(0.35, 0.32, 0.3), k);
    h = 0.006 * mid + 0.0012 * grain - 0.006 * k - 0.007 * fall; r = 0.82 + 0.14 * mid;
  } else if (layer == 1) {                // кирпич 25 x 7,7 см
    vec2 n = vec2(8.0, 26.0), p = uv * n; float row = floor(p.y); p.x += 0.5 * mod(row, 2.0);
    vec2 id = vec2(mod(floor(p.x), n.x), mod(row, n.y)), f = (fract(p) - 0.5) * vec2(0.25, 0.0769);
    vec2 wob = (vec2(noise(uv * 90.0, vec2(90.0)), noise(uv * 90.0 + 33.0, vec2(90.0))) - 0.5) * 0.006;
    float d = box(f + wob, vec2(0.119, 0.0325), 0.006), inb = 1.0 - smoothstep(-0.0015, 0.0025, d);
    float a = hash(id), b = hash(id + 77.0), grain = fbm(uv, 120.0, 3), pit = smoothstep(0.7, 0.8, noise(uv * 150.0, vec2(150.0)));
    vec3 brick = vec3(0.72 + 0.6 * a) * mix(vec3(1.06, 0.98, 0.9), vec3(0.92, 0.95, 1.1), b) * (0.8 + 0.4 * grain);
    brick *= b > 0.9 ? 0.5 : 1.0;
    c = mix(vec3(0.95, 1.35, 1.45) * (0.75 + 0.45 * grain), brick, inb);
    h = inb * (0.009 + 0.003 * (a - 0.5) - 0.002 * pit) + 0.002 * grain; r = mix(0.95, 0.78 + 0.15 * grain, inb);
  } else if (layer == 2) {                // крупный камень 120 x 60 см
    vec2 n = vec2(2.0, 4.0), p = uv * n; float row = floor(p.y); p.x += 0.5 * mod(row, 2.0);
    vec2 id = vec2(mod(floor(p.x), n.x), row), f = (fract(p) - 0.5) * vec2(1.2, 0.6);
    float d = box(f, vec2(0.585, 0.285), 0.02), face = 1.0 - smoothstep(-0.035, 0.0, d);
    float big = fbm(uv + id * 0.13, 7.0, 5), fine = fbm(uv, 90.0, 4), k = cracks(uv, 4.0, 0.012, 0.6);
    c = vec3(0.82 + 0.3 * hash(id)) * (0.7 + 0.5 * big) * (0.85 + 0.3 * fine) * mix(0.5, 1.0, smoothstep(0.004, -0.02, d)) * (1.0 - 0.5 * k);
    h = 0.035 * face + 0.022 * big * face + 0.004 * fine - 0.005 * k; r = 0.85 + 0.1 * fine;
  } else if (layer == 3) {                // рыхлый снег
    float a = fbm(uv, 5.0, 5), b = fbm(uv + 0.4, 34.0, 4), g = noise(uv * 340.0, vec2(340.0)), lump = 1.0 - cells(uv + a * 0.03, vec2(26.0)).x;
    h = 0.05 * a + 0.014 * b + 0.007 * lump + 0.0022 * g;
    c = mix(vec3(0.86, 0.91, 0.99), vec3(1.04, 1.03, 1.01), smoothstep(0.3, 0.7, 0.5 * a + 0.5 * b)) * (0.96 + 0.07 * g); r = 0.72 + 0.25 * b;
  } else if (layer == 4) {                // зернистый асфальт с трещинами
    vec3 v = cells(uv, vec2(170.0)), w = cells(uv + 0.5, vec2(83.0)); float a = fbm(uv, 6.0, 5), k = cracks(uv, 3.0, 0.011, 0.5), k2 = cracks(uv + 0.3, 7.0, 0.02, 0.63);
    k = max(k, k2);
    float stone = smoothstep(0.62, 0.3, v.x), chip = smoothstep(0.45, 0.25, w.x) * step(0.72, w.z);
    c = vec3(0.7 + 0.5 * a) * (0.72 + 0.62 * v.z * stone + 0.55 * chip) * (1.0 - 0.8 * k);
    h = 0.0035 * stone * (0.5 + v.z) + 0.002 * chip + 0.004 * a - 0.009 * k; r = 0.86 + 0.1 * a - 0.12 * chip;
  } else if (layer == 5) {                // тёсаный известняк: наличники, карнизы
    float a = fbm(uv, 5.0, 5), g = fbm(uv, 110.0, 3), s = fbm(uv, vec2(28.0, 3.0), 4), pit = smoothstep(0.72, 0.8, noise(uv * 120.0, vec2(120.0)));
    c = vec3(0.78 + 0.34 * a) * (0.86 + 0.24 * s) * (0.92 + 0.14 * g) * (1.0 - 0.3 * pit); h = 0.004 * a + 0.0018 * g - 0.003 * pit; r = 0.78 + 0.15 * g;
  } else if (layer == 6) {                // дерево, волокна вдоль u
    float warp = fbm(uv, vec2(3.0, 7.0), 4), y = uv.y * 11.0 + warp * 3.0, ring = fract(y); ring = smoothstep(0.0, 0.75, ring) * (1.0 - smoothstep(0.85, 1.0, ring));
    float fib = fbm(uv, vec2(7.0, 210.0), 3), pore = smoothstep(0.7, 0.85, noise(uv * vec2(22.0, 330.0), vec2(22.0, 330.0)));
    c = mix(vec3(1.2, 1.12, 1.0), vec3(0.62, 0.5, 0.42), ring * 0.75) * (0.75 + 0.5 * fib) * (1.0 - 0.45 * pore); h = 0.0012 * fib - 0.001 * ring - 0.0012 * pore; r = 0.62 + 0.25 * fib;
  } else if (layer == 7) {                // чешуя сланца
    vec2 n = vec2(8.0, 10.0), p = uv * n; float row = floor(p.y); p.x += 0.5 * mod(row, 2.0); vec2 f = fract(p), id = vec2(mod(floor(p.x), n.x), row);
    float gap = smoothstep(0.0, 0.05, min(f.x, 1.0 - f.x)) * smoothstep(0.0, 0.08, f.y), g = fbm(uv, 60.0, 4);
    c = vec3(0.7 + 0.6 * hash(id)) * (0.75 + 0.45 * g) * mix(0.35, 1.0, gap); h = 0.014 * (1.0 - f.y) * gap + 0.003 * g; r = 0.6 + 0.3 * g;
  } else if (layer == 8) {                // кованый металл под краской
    float a = fbm(uv, 12.0, 4), b = 1.0 - cells(uv, vec2(30.0)).x; c = vec3(0.8 + 0.4 * a); h = 0.0018 * b + 0.001 * a; r = 0.75 + 0.4 * a;
  } else {                                // гладкое: краска, керамика, стекло
    float a = fbm(uv, 6.0, 5); c = vec3(0.93 + 0.14 * a); h = 0.0002 * a; r = 0.9 + 0.2 * a;
  }
  return h;
}

void main() {
  vec2 uv = vUv; vec3 c; float r;
  if (layer == 10) {                      // маски: крупные пятна, средние, мелкие, потёки
    gl_FragColor = part == 0 ? vec4(fbm(uv, 4.0, 6), fbm(uv + 0.2, 11.0, 5), fbm(uv + 0.6, 37.0, 4), fbm(uv, vec2(40.0, 3.0), 4)) : vec4(0.5, 0.5, 1.0, 1.0);
    return;
  }
  float h = surf(uv, c, r);
  if (part == 0) { gl_FragColor = vec4(sqrt(clamp(c * 0.5, 0.0, 1.0)), clamp(r, 0.0, 1.0)); return; }
  vec3 c2; float r2, e = 1.0 / ${SIZE}.0;
  float hx = surf(uv + vec2(e, 0.0), c2, r2), hy = surf(uv + vec2(0.0, e), c2, r2);
  vec3 n = normalize(vec3(h - hx, h - hy, e * tile));
  float far = 0.25 * (surf(uv + vec2(6.0 * e, 0.0), c2, r2) + surf(uv - vec2(6.0 * e, 0.0), c2, r2) + surf(uv + vec2(0.0, 6.0 * e), c2, r2) + surf(uv - vec2(0.0, 6.0 * e), c2, r2));
  gl_FragColor = vec4(n * 0.5 + 0.5, clamp(1.0 - max(0.0, far - h) * 90.0, 0.35, 1.0));
}`;

const cache = new WeakMap();
const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const make = () => {
    const rt = new THREE.WebGLArrayRenderTarget(SIZE, SIZE, COUNT, {
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: LITE ? 4 : 16, depthBuffer: false,
    });
    rt.texture.mipmapsAutoUpdate = false;
    return rt;
};

// То же для слабой видеокарты, без долгих пауз: на каждый слой свой короткий шейдер,
// он компилируется в фоне, а слой рисуется плитками. После этого textures() вернёт готовое
export async function prepareTextures(renderer) {
  if (cache.has(renderer)) return;
  const out = [make(), make()], quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), scene = new THREE.Scene().add(quad), camera = new THREE.Camera();
  const T = 4, size = SIZE / T, within = (rt, i, f) => {
    const before = renderer.getRenderTarget(), tone = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setRenderTarget(rt, i);
    const r = f();
    renderer.setRenderTarget(before);
    renderer.toneMapping = tone;
    return r;
  };
  quad.frustumCulled = false;
  for (const [part, rt] of out.entries()) {
    rt.scissorTest = true;
    for (let i = 0; i < COUNT; i++) {
      quad.material = new THREE.ShaderMaterial({
        uniforms: { tile: { value: TILE[i] } }, depthTest: false, depthWrite: false, vertexShader,
        fragmentShader: fragment.replace('uniform int layer, part;', `const int layer = ${i}, part = ${part};`),
      });
      await within(rt, i, () => renderer.compileAsync(scene, camera));
      for (let k = 0; k < T * T; k++) {
        rt.scissor.set((k % T) * size, Math.floor(k / T) * size, size, size);
        rt.texture.mipmapsAutoUpdate = i === COUNT - 1 && k === T * T - 1;
        within(rt, i, () => { renderer.render(scene, camera); renderer.getContext().finish(); });
        if (k % 4 === 3) await new Promise((r) => setTimeout(r));
      }
      quad.material.dispose();
    }
    rt.scissorTest = false;
    rt.texture.mipmapsAutoUpdate = false;
  }
  cache.set(renderer, { color: out[0].texture, normal: out[1].texture });
}

export function textures(renderer) {
  if (cache.has(renderer)) return cache.get(renderer);
  const material = new THREE.ShaderMaterial({
    uniforms: { layer: { value: 0 }, part: { value: 0 }, tile: { value: 1 } }, depthTest: false, depthWrite: false,
    vertexShader, fragmentShader: fragment,
  });
  const scene = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)), camera = new THREE.Camera();
  const before = renderer.getRenderTarget(), out = [make(), make()], tone = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  out.forEach((rt, part) => {
    for (let i = 0; i < COUNT; i++) {
      material.uniforms.layer.value = i; material.uniforms.part.value = part; material.uniforms.tile.value = TILE[i];
      rt.texture.mipmapsAutoUpdate = i === COUNT - 1;   // мипы сразу для всех слоёв, один раз
      renderer.setRenderTarget(rt, i);
      renderer.render(scene, camera);
    }
  });
  renderer.setRenderTarget(before);
  renderer.toneMapping = tone;
  material.dispose();
  const t = { color: out[0].texture, normal: out[1].texture };
  cache.set(renderer, t);
  return t;
}

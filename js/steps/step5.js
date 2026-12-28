// Шаг 5. Объёмный свет: морозная дымка светится у огней. Отдельный проход по экрану
// в половину размера: для каждого пикселя луч взгляда пересекается с конусами света,
// обрезается глубиной сцены, а свечение вдоль отрезка считается интегралом.
// Шума и случайных выборок нет, поэтому мерцать нечему.
import * as THREE from 'three';
import { LAMP_STEP, forward, heading, place } from '../street.js';

const MAX = 32, HEADS = 4, LAMPS_AHEAD = 9, FAR = 215;
const LAMP = { y: 4.59, tan: 0.414, from: 0.29, d: 5.52, power: 0.62 };
const HEAD = { tan: 0.16, from: 0.55, length: 26, power: 0.95 };
const GOLD = new THREE.Color(1, 0.6, 0.25), WHITE = new THREE.Color(1, 0.9, 0.72);

export default function step5(world) {
  const beams = new Beams(world);
  world.beams = beams;
  const out = world.bloom.mats.out;
  out.uniforms.air = { value: beams.target.texture };
  out.uniforms.depth = beams.uniforms.depth;
  out.uniforms.lens = beams.uniforms.lens;
  // Дымка только прибавляется к кадру: витрины и окна темнее стать не могут.
  // Увеличиваем её с оглядкой на глубину, чтобы свет не заползал на столбы и машины
  out.fragmentShader = out.fragmentShader.replace('void main() {', () => `
uniform sampler2D air, depth; uniform vec4 lens;
vec3 haze() {
  vec2 size = vec2(textureSize(air, 0)), p = vUv * size - 0.5, i = floor(p), f = p - i;
  float z = lens.z * lens.w / (lens.w - texture(depth, vUv).r * (lens.w - lens.z)), n = 0.0; vec3 s = vec3(0.0);
  for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
    vec4 a = texelFetch(air, clamp(ivec2(i) + ivec2(x, y), ivec2(0), ivec2(size) - 1), 0);
    float w = (x == 0 ? 1.0 - f.x : f.x) * (y == 0 ? 1.0 - f.y : f.y) + 0.001;
    w /= 0.01 + abs(a.a - z) / min(a.a, z);
    s += a.rgb * w; n += w;
  }
  return s / n;
}
void main() {`).replace('* strength;', '* strength + haze();');
  out.needsUpdate = true;

  world.beforeBloom.push((renderer) => beams.render(renderer));
  world.resizers.push((w, h, ratio) => beams.resize(w * ratio, h * ratio));
  world.updaters.push((sim) => beams.update(sim));

  for (const m of world.nightMats) headlit(m, beams.heads);
  sparkle(world.snow.material, beams.heads);
}

class Beams {
  constructor(world) {
    this.world = world;
    this.target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const frame = world.bloom.frame;
    frame.depthTexture = new THREE.DepthTexture(2, 2, THREE.UnsignedIntType);
    const vecs = () => ({ value: Array.from({ length: MAX }, () => new THREE.Vector4()) });
    this.uniforms = {
      depth: { value: frame.depthTexture }, lens: { value: new THREE.Vector4() }, up: { value: new THREE.Vector3() },
      apex: vecs(), axis: vecs(), tone: vecs(), count: { value: 0 },
    };
    // Фары для поверхностей и снежинок: d, s, направление, сила
    this.heads = { heads: { value: Array.from({ length: HEADS }, () => new THREE.Vector4()) } };
    this.cones = [];
    this.own = 0.8;       // сила лучей самого пикапа
    this.scene = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.uniforms, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: AIR,
    })));
    this.scene.children[0].frustumCulled = false;
    this.camera = new THREE.Camera();
  }

  resize(w, h) { this.target.setSize(Math.max(2, Math.round(w / 2)), Math.max(2, Math.round(h / 2))); }

  add(position, axis, spec, color, power) {
    if (this.cones.length < MAX && power > 0) this.cones.push({ position, axis, spec, color, power });
  }

  update(sim) {
    const { world, heads } = this, base = Math.floor(sim.s / 1200) * 1200, down = new THREE.Vector3(0, -1, 0);
    this.cones.length = 0;
    const fade = (d) => 1 - THREE.MathUtils.smoothstep(d, FAR * 0.72, FAR);
    const k0 = Math.floor((sim.s - 9) / LAMP_STEP);
    for (let k = k0; k <= k0 + LAMPS_AHEAD; k++) for (const side of [-1, 1]) {
      this.add(place(new THREE.Vector3(), k * LAMP_STEP, side * LAMP.d, LAMP.y, sim.origin), down, { ...LAMP, length: LAMP.y }, GOLD, LAMP.power * fade(k * LAMP_STEP - sim.s));
    }
    // Пикап, затем встречные, ближние первыми
    const cars = [], group = world.truck.group;
    group.updateMatrix();
    cars.push([group.matrix.clone(), [0.7, 0.86, -2.28], 1]);
    const near = [];
    for (const o of world.scene.children) if (/^oncoming.rLights$/.test(o.name)) for (let i = 0; i < o.count; i++) {
      const m = new THREE.Matrix4(); o.getMatrixAt(i, m);
      near.push([m, [0.6, 0.72, o.name[8] === '1' ? -2.1 : -2.05], fade(world.camera.position.z - m.elements[14])]);
    }
    near.sort((a, b) => b[0].elements[14] - a[0].elements[14]);
    cars.push(...near.slice(0, HEADS - 1));
    const live = world.env.live ? 1 : 0;   // в карту окружения фары не снимаем
    heads.heads.value.forEach((h, i) => {
      if (!cars[i]) { h.set(0, 0, 1, 0); return; }
      const [m, [x, y, z], power] = cars[i], axis = new THREE.Vector3(0, -0.045, -1).normalize().transformDirection(m);
      for (const k of [-1, 1]) this.add(new THREE.Vector3(k * x, y, z + HEAD.from).applyMatrix4(m), axis, HEAD, WHITE, HEAD.power * power * (i ? 1 : this.own));
      const p = new THREE.Vector3(0, y, z).applyMatrix4(m), s = i ? this.sAt(p, sim) : sim.s - z;
      h.set(i ? -2.6 : sim.d, s - base, i ? -1 : 1, power * live);
    });
  }

  // s встречной машины: она держится на d = -2,6
  sAt(p, sim) {
    let s = sim.s + (sim.origin - p.z) - forward(sim.s);
    for (let i = 0; i < 6; i++) s += sim.origin - p.z - 2.6 * Math.sin(heading(s)) - forward(s);
    return s;
  }

  render(renderer) {
    const { uniforms: u, cones, world } = this, cam = world.camera, v = new THREE.Vector3(), inv = cam.matrixWorldInverse;
    u.lens.value.set(1 / cam.projectionMatrix.elements[0], 1 / cam.projectionMatrix.elements[5], cam.near, cam.far);
    u.up.value.set(0, 1, 0).transformDirection(inv);
    u.count.value = cones.length;
    cones.forEach(({ position, axis, spec, color, power }, i) => {
      v.copy(position).applyMatrix4(inv); u.apex.value[i].set(v.x, v.y, v.z, spec.tan);
      v.copy(axis).transformDirection(inv); u.axis.value[i].set(v.x, v.y, v.z, spec.length);
      u.tone.value[i].set(color.r * power, color.g * power, color.b * power, spec.from);
    });
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.camera);
  }
}

const AIR = /* glsl */ `
varying vec2 vUv; uniform sampler2D depth; uniform vec4 lens; uniform vec3 up;
uniform vec4 apex[${MAX}], axis[${MAX}], tone[${MAX}]; uniform int count;

// Отрезок луча внутри конуса: apex - вершина, u - ось, расстояние вдоль оси от h0 до h1
bool cone(vec3 d, vec3 o, vec3 u, float tn, float h0, float h1, float far, out float t0, out float t1) {
  float c2 = 1.0 / (1.0 + tn * tn), du = dot(d, u), ou = dot(o, u);
  float a = du * du - c2, b = du * ou - c2 * dot(d, o), c = ou * ou - c2 * dot(o, o), q = b * b - a * c;
  if (q <= 0.0) return false;
  if (abs(a) < 1e-5) a = a < 0.0 ? -1e-5 : 1e-5;
  // Корни без вычитания близких чисел: иначе у луча вдоль края конуса бывают выбросы
  q = -(b + (b < 0.0 ? -sqrt(q) : sqrt(q))); if (q == 0.0) return false;
  float r0 = q / a, r1 = c / q; if (r0 > r1) { float s = r0; r0 = r1; r1 = s; }
  t0 = 0.0; t1 = far;
  if (a < 0.0) { t0 = max(t0, r0); t1 = min(t1, r1); } else if (du > 0.0) t0 = max(t0, r1); else t1 = min(t1, r0);
  if (abs(du) < 1e-5) du = 1e-5;
  float a0 = (h0 - ou) / du, a1 = (h1 - ou) / du;
  t0 = max(t0, min(a0, a1)); t1 = min(t1, max(a0, a1));
  return t1 > t0;
}
// Ореол вокруг лампы: точный интеграл от 1 / (r^2 + a^2)^2 вдоль луча
float halo(vec3 d, vec3 c, float a, float far) {
  float b = dot(c, d), H2 = dot(c, c) - b * b + a * a, H = sqrt(H2), x = far - b, y = -b;
  return (x / (x * x + H2) - y / (y * y + H2)) / (2.0 * H2) + (atan(x / H) - atan(y / H)) / (2.0 * H2 * H);
}
void main() {
  // Глубину берём точно из текселя, без смешивания переднего с задним
  ivec2 full = textureSize(depth, 0);
  float z = lens.z * lens.w / (lens.w - texelFetch(depth, min(ivec2(vUv * vec2(full)), full - 1), 0).r * (lens.w - lens.z));
  vec3 v = vec3((vUv * 2.0 - 1.0) * lens.xy, -1.0), d = normalize(v), sum = vec3(0.0);
  float far = z * length(v);
  const float X[3] = float[3](0.2386192, 0.6612094, 0.9324695), W[3] = float[3](0.4679139, 0.3607616, 0.1713245);
  for (int i = 0; i < count; i++) {
    vec3 A = apex[i].xyz, u = axis[i].xyz; float tn = apex[i].w, L = axis[i].w, h0 = tone[i].w, t0, t1; bool lamp = L < 6.0;
    vec3 src = A + u * h0;
    float g = halo(d, src, lamp ? 0.34 : 0.2, far) * (lamp ? 0.05 : 0.008);
    if (cone(d, -A, u, tn, h0, L, far, t0, t1)) {
      float m = 0.5 * (t0 + t1), r = 0.5 * (t1 - t0), s = 0.0;
      for (int k = 0; k < 6; k++) {      // квадратура Гаусса, 6 точек: функция гладкая, ступенек нет
        float t = m + (k < 3 ? -X[k] : X[k - 3]) * r, h = dot(d * t - A, u), e = 1.0 - h / L;
        vec3 q = d * t - A - u * h; float rho = min(1.0, dot(q, q) / (h * h * tn * tn));
        float f = lamp ? 1.0 / (0.7 + 0.2 * h * h) + 0.06 : 0.8 * e * e / (1.0 + 0.035 * h * h);
        s += W[k < 3 ? k : k - 3] * f * (1.0 - 0.45 * rho);
      }
      g += s * r * (lamp ? 0.72 : 0.95);
    }
    sum += tone[i].rgb * g;
  }
  // Вдали улица тонет в золотом сиянии; вблизи и высоко в небе воздух чистый
  float D = min(far, 430.0), k = max(0.0, D - 45.0) / 210.0, y = max(0.0, dot(d, up) * D * 0.6);
  sum += vec3(1.0, 0.56, 0.2) * 0.36 * (1.0 - exp(-k * k)) * exp(-y / 13.0);
  gl_FragColor = vec4(sum, z);
}`;

// Свет фар в координатах улицы: p = (d, y, s)
const HEADLIGHT = /* glsl */ `
uniform vec4 heads[${HEADS}];
float headAt(int i, vec3 p, out vec3 l) {
  vec4 h = heads[i]; l = vec3(h.x - p.x, 0.8 - p.y, h.y - p.z);
  float a = -l.z * h.z; if (h.w <= 0.0 || a < 0.2 || a > 45.0) { l = vec3(0.0, 1.0, 0.0); return 0.0; }
  vec2 q = vec2(max(0.0, abs(l.x) - 0.6), l.y) / (0.25 + 0.2 * a); float e = 1.0 - a / 45.0;
  l = normalize(l);
  return h.w * exp(-dot(q, q) * 1.8) * smoothstep(0.2, 2.5, a) * e * e / (1.0 + 0.012 * a * a);
}`;

function headlit(material, uniforms) {
  const base = material.onBeforeCompile, key = material.customProgramCacheKey.bind(material)();
  material.customProgramCacheKey = () => key + ':heads';
  material.onBeforeCompile = (sh, renderer) => {
    base.call(material, sh, renderer);
    Object.assign(sh.uniforms, uniforms);
    sh.fragmentShader = sh.fragmentShader.replace('vec3 streetToView(', () => `${HEADLIGHT}\nvec3 streetToView(`)
      // Круг света под фонарём с ясным краем: здесь конус упирается в землю
      .replace('vec3 c = lampAt(i, p, l);', () => `vec3 c = lampAt(i, p, l);
    { float h = max(0.3, ${LAMP.y} - p.y), rho = length(l.xz) * (4.45 - p.y) / max(l.y, 0.05) / (h * ${LAMP.tan}); c *= 0.85 + 1.0 * (1.0 - smoothstep(0.82, 1.08, rho)); }`)
      .replace('reflectedLight.directDiffuse += e *', () => `for (int i = 0; i < ${HEADS}; i++) { float c = headAt(i, p, l); if (c > 0.002) e += vec3(1.0, 0.88, 0.68) * 1.9 * c * (saturate(dot(geometryNormal, streetToView(l))) + 0.12); }
  reflectedLight.directDiffuse += e *`);
  };
  material.needsUpdate = true;
}

// Снежинки: в темноте почти не видны, в конусе фонаря и в луче фар вспыхивают
function sparkle(m, uniforms) {
  Object.assign(m.uniforms, uniforms);
  m.vertexShader = m.vertexShader.replace('void main() {', () => `${HEADLIGHT}\nvoid main() {`)
    .replace(/for \(int i = 0; i < 6; i\+\+\) lit \+=[\s\S]*?(?=vec4 v = viewMatrix)/, () => `
        for (int i = 0; i < 6; i++) {
          vec3 c = lampAt(i, sp, l); float h = ${LAMP.y} - sp.y;
          vec2 r = l.xz * (4.45 - sp.y) / max(l.y, 0.05);
          lit += (c.r > 0.0 && h > ${LAMP.from} ? vec3(1.0, 0.74, 0.4) * 2.4 * (1.0 - smoothstep(0.8, 1.05, length(r) / (h * ${LAMP.tan}))) : vec3(0.0)) + c * 0.025;
        }
        for (int i = 0; i < ${HEADS}; i++) lit += vec3(1.0, 0.93, 0.8) * 2.2 * headAt(i, sp, l);
        lit += SHOP_COLOR * 0.05 * (length(shopsAt(sp, 1.0)) + length(shopsAt(sp, -1.0)));
        `);
  m.fragmentShader = m.fragmentShader.replace('color * 0.55 + min(lit, vec3(1.2))', 'color * 0.16 + min(lit, vec3(2.4))');
  // Свет складывается: на фоне витрин снежинка не темнеет. Альфу кадра не трогаем
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneFactor;
  m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
  m.needsUpdate = true;
}

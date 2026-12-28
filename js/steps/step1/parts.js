// Детали города. Каждая функция возвращает геометрию одной детали,
// на улице стоят её копии. Фасадные детали: x вдоль стены, y вверх, z от стены к дороге.
import * as THREE from 'three';
import { HOUSE_D, LAMP_HEIGHT, random } from '../../street.js';
import { V, Shape, Stack, surface, patch, lathe, tube, ball, roundBox as smoothBox, star, bough, boughSnow, fir } from '../../shapes.js';

const SNOW = 0xf1f5fa, TRIM = 0xe9e2d3, IRON = 0x23282d, TAU = Math.PI * 2;
const roundBox = (...a) => smoothBox(...a, 3);
const white = 0xffffff;   // цвет придёт от копии

// Снежный валик единичной ширины вдоль x, с волнистым передним краем
function snowRoll(depth, thick, seed, n = 26) {
  const r = random(seed), a = Array.from({ length: n + 1 }, r);
  return surface((u, v) => {
    const k = a[Math.round(u * n)], lip = depth * (0.86 + 0.2 * k), h = thick * (0.7 + 0.5 * k);
    const [z, y] = [[0, h], [lip * 0.7, h], [lip * 0.95, h * 0.72], [lip, h * 0.3], [lip * 0.95, -thick * 0.18 * k]][Math.round(v * 4)];
    return V(0.5 - u, y, z);
  }, n, 4);
}

export const wallBox = () => new Shape().box(-0.5, 0.5, 0, 1, -12, 0, white).build();

export const ROOF_H = 5.6, RIDGE = 5.8, EAVE = 0.35;
export const roofZ = (y) => EAVE - (y / ROOF_H) * (RIDGE + EAVE);
export function roof() {
  const s = new Shape(), a = 0.5;
  const p = (x, y, z) => V(x, y, z);
  s.quad(p(-a, 0, EAVE), p(a, 0, EAVE), p(a, ROOF_H, -RIDGE), p(-a, ROOF_H, -RIDGE), white);
  s.quad(p(a, 0, -12), p(-a, 0, -12), p(-a, ROOF_H, -RIDGE), p(a, ROOF_H, -RIDGE), white);
  return s.build();
}
export function gable() {
  const s = new Shape();
  for (const x of [0.5, -0.5]) {
    const q = [V(x, 0, EAVE), V(x, 0, -12), V(x, ROOF_H, -RIDGE), V(x, ROOF_H, -RIDGE)];
    if (x < 0) [q[0], q[1]] = [q[1], q[0]];
    s.quad(...q, white);
  }
  return s.build();
}
function sideStrip(x) {
  return surface((u, v) => { const y = 0.8 + u * (ROOF_H - 0.8); return V(x, y - 0.12 + v * 0.36, roofZ(y) - 0.02 + v * 0.18); }, 1, 1, { flip: x < 0 });
}
export function roofSnow(simple) {
  const r = random(7), n = simple ? 12 : 44, edge = Array.from({ length: n + 1 }, (_, i) => 0.55 + 0.35 * r() + 0.2 * Math.sin(i * 0.9));
  const lenY = (y) => V(0, y, roofZ(y)), nor = V(0, RIDGE + EAVE, ROOF_H).normalize();
  return new Shape().add(surface((u, v) => {
    const i = Math.round(u * n), y0 = edge[i], y = y0 + (ROOF_H - y0) * [0, 0.02, 0.3, 0.65, 1][Math.round(v * 4)];
    return lenY(y).addScaledVector(nor, v === 0 ? 0 : 0.2).add(V(u - 0.5, 0, 0));
  }, n, 4), SNOW)
    // Толщина снега на торцах
    .add(sideStrip(0.5), SNOW).add(sideStrip(-0.5), SNOW)
    .add(surface((u, v) => V(u - 0.5, ROOF_H + 0.2 - v * ROOF_H, -RIDGE - 0.1 - v * 6), 1, 1), SNOW).build();
}

export function chimney() {
  const s = new Shape();
  s.box(-0.45, 0.45, 0, 2, -0.35, 0.35, 0x9a5f4c).box(-0.52, 0.52, 2, 2.14, -0.42, 0.42, 0x80503f);
  for (const x of [-0.24, 0.24]) s.add(lathe([[0.11, 0], [0.09, 0.4], [0.12, 0.42], [0.12, 0.47], [0.001, 0.47]], 10).translate(x, 2.14, 0), 0xb9734f);
  s.add(roundBox(-0.53, 0.53, 2.12, 2.3, -0.43, 0.43, 0.08), SNOW);
  return s.build();
}

// Мансардное окно: стенки красятся в цвет дома
export function dormerWall() {
  const s = new Shape();
  s.box(-0.62, 0.62, 0, 1.6, -2.4, 0, white);
  s.quad(V(-0.62, 1.6, 0), V(0.62, 1.6, 0), V(0, 2.15, 0), V(0, 2.15, 0), white);
  return s.build();
}
export function dormerFar() {
  const s = new Shape();
  s.slab(-0.5, 0.5, 0.1, 1.55, 0, 0.06, TRIM).add(new THREE.PlaneGeometry(0.76, 1.23).translate(0, 0.815, 0.07), 0x53687a);
  for (const k of [-1, 1]) s.box(-0.53, 0.52, -0.04, 0.17, -2.6, 0.2, SNOW, { matrix: new THREE.Matrix4().makeRotationZ(-k * 0.725).setPosition(k * 0.36, 1.9, 0) });
  return s.build();
}
export function dormerTrim() {
  const s = new Shape();
  s.slab(-0.5, -0.38, 0.2, 1.55, 0, 0.06, TRIM).slab(0.38, 0.5, 0.2, 1.55, 0, 0.06, TRIM).slab(-0.5, 0.5, 1.43, 1.55, 0, 0.07, TRIM);
  s.slab(-0.6, 0.6, 0.1, 0.2, 0, 0.14, TRIM).slab(-0.03, 0.03, 0.2, 1.43, 0.01, 0.04, TRIM).slab(-0.38, 0.38, 0.95, 1.0, 0.01, 0.04, TRIM);
  s.add(new THREE.PlaneGeometry(0.76, 1.23).translate(0, 0.815, 0.008), 0x53687a);
  s.add(roundBox(-0.56, 0.56, 0.19, 0.27, 0.0, 0.14, 0.035), SNOW);
  // Двускатная крышка, на ней снег
  for (const k of [-1, 1]) {
    const m = new THREE.Matrix4().makeRotationZ(-k * 0.725).setPosition(k * 0.36, 1.9, 0);
    s.add(roundBox(-0.52, 0.52, -0.04, 0.03, -2.6, 0.18, 0.02), 0x59616b, m);
    s.add(roundBox(-0.53, 0.51, 0.03, 0.17, -2.6, 0.2, 0.06), SNOW, m);
  }
  return s.build();
}

// Карниз: профиль, вытянутый вдоль x
export function cornice(k = 1, snowDepth = 0.42) {
  const prof = [[0, -0.5], [0.08, -0.5], [0.1, -0.4], [0.16, -0.36], [0.18, -0.24], [0.3, -0.16], [0.38, -0.12], [0.38, 0], [0, 0]];
  const s = new Shape();
  for (let i = 0; i < prof.length - 1; i++) {
    const [z1, y1] = prof[i], [z2, y2] = prof[i + 1];
    s.quad(V(-0.5, y1 * k, z1 * k), V(0.5, y1 * k, z1 * k), V(0.5, y2 * k, z2 * k), V(-0.5, y2 * k, z2 * k), TRIM);
  }
  return s.add(snowRoll(snowDepth * k, 0.17 * k, 5), SNOW).build();
}

// Окно: наличник, рама, подоконник, снег. Стекло отдельно, чтобы потом зажечь
export const WIN = { w: 0.5, h: 1.6 };
export const windowGlass = () => new THREE.PlaneGeometry(1, 1.6).translate(0, 0.8, 0.012);
export function windowTrim(kind) {
  const s = new Shape(), { w, h } = WIN;
  s.slab(-w - 0.15, -w, -0.02, h + 0.02, 0, 0.09, TRIM).slab(w, w + 0.15, -0.02, h + 0.02, 0, 0.09, TRIM);
  s.slab(-w - 0.15, w + 0.15, h, h + 0.17, 0, 0.1, TRIM);
  s.slab(-w - 0.22, w + 0.22, -0.15, 0, 0, 0.24, TRIM);
  const F = 0xf6f3ea;
  s.slab(-w, -w + 0.06, 0, h, 0.012, 0.05, F).slab(w - 0.06, w, 0, h, 0.012, 0.05, F);
  s.slab(-0.035, 0.035, 0, h, 0.012, 0.05, F).slab(-w, w, h * 0.66, h * 0.66 + 0.06, 0.012, 0.05, F);
  s.add(snowRoll(0.25, 0.13, 11, 8).scale(1.42, 1, 1), SNOW);
  if (kind) {
    // Треугольный сандрик
    const y = h + 0.17, a = w + 0.24;
    s.slab(-a, a, y, y + 0.08, 0, 0.2, TRIM);
    s.quad(V(-a, y + 0.08, 0.14), V(a, y + 0.08, 0.14), V(0, y + 0.42, 0.14), V(0, y + 0.42, 0.14), TRIM);
    s.quad(V(a, y + 0.08, 0.2), V(a, y + 0.08, 0), V(0, y + 0.46, 0), V(0, y + 0.46, 0.2), SNOW);
    s.quad(V(-a, y + 0.08, 0), V(-a, y + 0.08, 0.2), V(0, y + 0.46, 0.2), V(0, y + 0.46, 0), SNOW);
  } else {
    s.slab(-w - 0.22, w + 0.22, h + 0.17, h + 0.26, 0, 0.2, TRIM);
    s.add(snowRoll(0.2, 0.08, 12, 6).scale(1.42, 1, 1).translate(0, h + 0.26, 0), SNOW);
  }
  return s.build();
}
export function windowTrimFar() {
  const s = new Shape(), { w, h } = WIN;
  for (const [a, b] of [[-w - 0.15, -w], [w, w + 0.15], [-0.035, 0.035]]) s.quad(V(a, 0, 0.05), V(b, 0, 0.05), V(b, h, 0.05), V(a, h, 0.05), TRIM);
  s.slab(-w - 0.2, w + 0.2, h, h + 0.24, 0, 0.1, TRIM).slab(-w - 0.22, w + 0.22, -0.12, 0.1, 0, 0.22, SNOW);
  return s.build();
}

export const pipe = () => new Shape().add(new THREE.CylinderGeometry(0.06, 0.06, 1, 8, 1, true).translate(0, 0.5, 0.1), 0x6d7378).build();
export const pole = () => new Shape().add(lathe([[0.16, 0], [0.16, 0.5], [0.1, 0.6], [0.07, 8.6], [0.11, 8.65], [0.001, 8.8]], 12), IRON).build();

// ---------- Магазины. Ширина модуля BAY, при расстановке чуть тянется по x ----------
export const BAY = 6, SHOP_H = 3.9;
export const SHOPS = [
  { name: 'ПЕКАРНЯ', sign: '#5b2f1c', front: 0x6b3f28, awning: 0xc9742e },
  { name: 'КНИГИ', sign: '#17365a', front: 0x27466b, awning: 0x2f5d94 },
  { name: 'КОФЕ', sign: '#3a231a', front: 0x4a3226, awning: 0x7a4a33 },
  { name: 'ИГРУШКИ', sign: '#8a1c2b', front: 0x9c2f3a, awning: 0xc7323c },
  { name: 'ЧАЙ', sign: '#1f4a35', front: 0x2f5c45, awning: 0x2f7d55 },
  { name: 'ЦВЕТЫ', sign: '#5a2a55', front: 0x6d4470, awning: 0xc25b8c },
];
const PANES = [[-2.7, -0.85], [0.85, 2.7]];

export function shopFront() {
  const s = new Shape(), d = 0.42;
  s.slab(-3, 3, 0, 0.55, 0, d, white).slab(-3, 3, 2.75, 3.4, 0, d, white);
  for (const x of [-2.85, -0.75, 0.75, 2.85]) s.slab(x - 0.12, x + 0.12, 0.55, 2.75, 0, d + 0.05, white);
  for (const [a, b] of PANES) {
    s.slab(a + 0.15, b - 0.15, 0.14, 0.42, d, d + 0.03, 0xd8d8d8);
    s.slab((a + b) / 2 - 0.03, (a + b) / 2 + 0.03, 0.55, 2.75, d - 0.06, d, white);
    s.slab(a, b, 2.25, 2.31, d - 0.06, d, white);
  }
  // Дверь в нише
  s.slab(-0.63, -0.5, 0.05, 2.6, 0, 0.16, white).slab(0.5, 0.63, 0.05, 2.6, 0, 0.16, white).slab(-0.63, 0.63, 2.35, 2.75, 0, 0.16, white);
  s.slab(-0.5, 0.5, 0.05, 0.85, 0, 0.12, 0xdddddd);
  return s.build();
}
export function shopInside() {
  const s = new Shape();
  for (const [a, b] of PANES) {
    s.quad(V(a, 0.55, 0.015), V(b, 0.55, 0.015), V(b, 2.75, 0.015), V(a, 2.75, 0.015), 0xc9b48c);
    for (const y of [1.2, 1.8]) s.slab(a, b, y - 0.04, y, 0.015, 0.2, 0x8d6a45);
  }
  s.quad(V(-0.5, 0.85, 0.05), V(0.5, 0.85, 0.05), V(0.5, 2.35, 0.05), V(-0.5, 2.35, 0.05), 0x9fa79a);
  s.add(ball(0.4, 1.12, 0.16, 0.035, 0.035, 0.035, 8, 6), 0xd9b45a);
  s.slab(-0.85, 0.85, 0, 0.1, 0, 0.75, 0xaeb4ba);
  s.add(roundBox(-3, -0.85, 0.52, 0.62, 0.36, 0.52, 0.04), SNOW).add(roundBox(0.85, 3, 0.52, 0.62, 0.36, 0.52, 0.04), SNOW);
  return s.build();
}

// Товар на трёх уровнях витрины
export function goods(kind) {
  const s = new Shape(), r = random(50 + kind), pick = (a) => a[Math.floor(r() * a.length)];
  for (const [a, b] of PANES) for (const y of [0.56, 1.2, 1.8]) {
    const step = [0.3, 0.09, 0.24, 0.3, 0.22, 0.27][kind];
    for (let x = a + 0.18; x < b - 0.12; x += step) {
      const z = 0.12, k = 0.85 + r() * 0.3;
      if (kind === 0) s.add(ball(x, y + 0.07 * k, z, 0.13 * k, 0.075 * k, 0.08, 8, 6), pick([0xc98a45, 0xb87333, 0xdba85f]));
      if (kind === 1) s.box(x, x + 0.07, y, y + 0.3 * k, 0.03, 0.2, pick([0xb23a3a, 0x2f5d94, 0x3e7a55, 0xd6a23c, 0x6d4470, 0xe7dcc4]));
      if (kind === 2) s.add(lathe([[0.001, 0], [0.05, 0], [0.08, 0.14], [0.001, 0.14]], 8).translate(x, y, z), pick([0xf4efe4, 0xc7323c, 0xf4efe4, 0x4a3226]));
      if (kind === 3) (r() < 0.5 ? s.box(x - 0.09, x + 0.09, y, y + 0.18, 0.03, 0.2, pick([0xd8372f, 0x2f7fc4, 0xf0bd35, 0x43a35c]))
        : s.add(ball(x, y + 0.11, z, 0.11, 0.11, 0.09, 8, 6), pick([0xd8372f, 0x2f7fc4, 0xf0bd35, 0x43a35c])));
      if (kind === 4) s.add(lathe([[0.001, 0], [0.075, 0], [0.075, 0.2], [0.05, 0.22], [0.05, 0.26], [0.001, 0.26]], 8).translate(x, y, z), pick([0x2f7d55, 0xc9a13b, 0x8a1c2b, 0x1f4a35]));
      if (kind === 5) {
        s.add(lathe([[0.001, 0], [0.05, 0], [0.075, 0.13], [0.001, 0.13]], 7).translate(x, y, z), 0xb9734f);
        for (let i = 0; i < 3; i++) s.add(ball(x + (i - 1) * 0.07, y + 0.22 + 0.09 * r(), z + 0.02, 0.05, 0.05, 0.05, 6, 5), pick([0xe85a8c, 0xf2c14e, 0xf4f0f6, 0xd23c3c, 0xa36bd0]));
      }
    }
  }
  return s.build();
}

// Маркиза. part 0 - цветные полосы, 1 - белые полосы, кронштейны и снег
export function awning(part) {
  const s = new Shape(), N = 14, W = 5.5, top = [2.98, 0.42], low = [2.5, 1.45], hex = part ? 0xf4f0e6 : white;
  for (let i = 0; i < N; i++) {
    if (i % 2 !== part) continue;
    const a = -W / 2 + (W * i) / N, b = a + W / N, m = (a + b) / 2;
    const [T1, T2, L1, L2] = [V(a, top[0], top[1]), V(b, top[0], top[1]), V(a, low[0], low[1]), V(b, low[0], low[1])];
    s.quad(L1, L2, T2, T1, hex).quad(T1, T2, L2, L1, hex);
    // Фестон
    const h = (x, y) => V(x, low[0] - y, low[1]);
    for (const [p, q, y1, y2] of [[a, a + (m - a) / 2, 0.14, 0.22], [a + (m - a) / 2, b - (b - m) / 2, 0.22, 0.22], [b - (b - m) / 2, b, 0.22, 0.14]]) {
      s.quad(h(p, y1), h(q, y2), h(q, 0), h(p, 0), hex).quad(h(p, 0), h(q, 0), h(q, y2), h(p, y1), hex);
    }
  }
  if (part) {
    for (const k of [-1, 1]) s.quad(V(k * W / 2, low[0], low[1]), V(k * W / 2, low[0], top[1]), V(k * W / 2, top[0], top[1]), V(k * W / 2, top[0], top[1]), hex)
      .quad(V(k * W / 2, low[0], top[1]), V(k * W / 2, low[0], low[1]), V(k * W / 2, top[0], top[1]), V(k * W / 2, top[0], top[1]), hex);
    const r = random(31), n = 30, e = Array.from({ length: n + 1 }, r);
    s.add(surface((u, v) => {
      const k = e[Math.round(u * n)], t = (0.5 + 0.28 * k) * v, th = v === 1 ? 0 : 0.09 + 0.05 * k;
      return V(W * (0.5 - u) * 0.99, top[0] + (low[0] - top[0]) * t + th, top[1] + (low[1] - top[1]) * t);
    }, n, 5), SNOW);
  }
  return s.build();
}

// Вывески: большая на фасаде и малая поперёк тротуара, лицом к машинам
export function signMaterial() {
  const c = document.createElement('canvas'), H = 128;
  c.width = 512; c.height = H * SHOPS.length;
  const x = c.getContext('2d');
  SHOPS.forEach(({ name, sign }, i) => {
    x.fillStyle = sign; x.fillRect(0, i * H, 512, H);
    x.strokeStyle = '#e8c878'; x.lineWidth = 5; x.strokeRect(10, i * H + 10, 492, H - 20);
    x.fillStyle = '#fbeecb'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold 84px Georgia, "Times New Roman", serif';
    x.fillText(name, 256, i * H + H / 2 + 5, 450);
  });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return new THREE.MeshLambertMaterial({ map });
}
export function sign(i) {
  const pos = [], uv = [], nor = [], idx = [];
  const plane = (w, h, m) => {
    const g = new THREE.PlaneGeometry(w, h).applyMatrix4(m), o = pos.length / 3;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (let k = 0; k < 4; k++) uv.push(g.attributes.uv.getX(k), 1 - (i + 1 - g.attributes.uv.getY(k)) / SHOPS.length);
    idx.push(...[...g.index.array].map((q) => q + o));
  };
  const M = (x, y, z, ry) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  plane(2.7, 0.6, M(0, 3.45, 0.5, 0));
  plane(1.5, 0.44, M(2.955, 3.42, 1.32, -Math.PI / 2));
  plane(1.5, 0.44, M(3.005, 3.42, 1.32, Math.PI / 2));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
export function signIron() {
  const s = new Shape();
  s.slab(-1.38, 1.38, 3.12, 3.78, 0, 0.49, IRON).add(roundBox(-1.4, 1.4, 3.77, 3.88, 0.1, 0.52, 0.045), SNOW);
  s.add(roundBox(2.96, 3.0, 3.18, 3.66, 0.55, 2.09, 0.015), IRON);
  s.add(tube([V(2.98, 3.78, 0), V(2.98, 3.78, 1.2), V(2.98, 3.78, 2.05)], 0.022, { rad: 6, seg: 4 }), IRON);
  s.add(tube([V(2.98, 4.12, 0), V(2.98, 4.05, 0.4), V(2.98, 3.86, 0.75), V(2.98, 3.8, 1.2)], 0.015, { rad: 5, seg: 10 }), IRON);
  s.add(roundBox(2.95, 3.01, 3.79, 3.86, 0.55, 2.07, 0.025), SNOW);
  return s.build();
}

// ---------- Фонарь ----------
export function lamp() {
  const s = new Shape(), H = LAMP_HEIGHT;
  s.add(lathe([[0.2, 0], [0.2, 0.12], [0.15, 0.18], [0.13, 0.5], [0.16, 0.56], [0.1, 0.66], [0.075, 0.9], [0.06, 1.1], [0.055, 2.6], [0.085, 2.65], [0.085, 2.72], [0.05, 2.78], [0.045, 4.2], [0.08, 4.26], [0.04, 4.36], [0.03, 4.45]], 14), IRON);
  // Изогнутая ручка и завиток под ней
  s.add(tube([V(0, 4.4, 0), V(0, 4.85, 0.03), V(0, H - 0.12, 0.22), V(0, H - 0.028, 0.55), V(0, H - 0.12, 0.88), V(0, 5.0, 0.98)], 0.026, { seg: 26, rad: 7 }), IRON);
  s.add(tube(Array.from({ length: 22 }, (_, i) => {
    const t = i / 21, a = Math.PI + t * TAU * 1.5, r = 0.2 * (1 - 0.8 * t);
    return V(0, 4.76 + Math.sin(a) * r, 0.25 + Math.cos(a) * r);
  }), 0.014, { seg: 40, rad: 5 }), IRON);
  s.add(tube([V(0, 4.45, 0.02), V(0, 4.6, 0.3), V(0, 4.95, 0.5), V(0, H - 0.04, 0.6)], 0.013, { seg: 12, rad: 5 }), IRON);
  // Колпак и рёбра плафона
  const at = (g) => g.translate(0, 0, 0.98);
  s.add(at(lathe([[0.2, 4.72], [0.21, 4.75], [0.12, 4.88], [0.05, 4.94], [0.03, 5.02], [0.001, 5.03]], 6)), IRON);
  s.add(at(lathe([[0.001, 4.23], [0.05, 4.26], [0.1, 4.32], [0.1, 4.35]], 6)), IRON);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, d = [Math.sin(a), Math.cos(a)];
    s.add(tube([V(d[0] * 0.105, 4.33, 0.98 + d[1] * 0.105), V(d[0] * 0.15, 4.53, 0.98 + d[1] * 0.15), V(d[0] * 0.19, 4.73, 0.98 + d[1] * 0.19)], 0.01, { seg: 2, rad: 4, caps: false }), IRON);
  }
  s.add(at(lathe([[0.215, 4.755], [0.2, 4.82], [0.13, 4.93], [0.05, 4.985], [0.001, 4.99]], 12)), SNOW);
  s.add(roundBox(-0.045, 0.045, H - 0.045, H, 0.3, 0.72, 0.022), SNOW);
  s.add(ball(0, 0.05, 0, 0.42, 0.16, 0.42, 12, 6), SNOW);
  return s.build();
}
export const lampGlass = () => new Shape().add(lathe([[0.095, 4.34], [0.18, 4.73]], 6).translate(0, 0, 0.98), 0xf3e6c0).build();
export function lampFar() {
  return new Shape().add(new THREE.CylinderGeometry(0.05, 0.12, 4.9, 5, 1, true).translate(0, 2.45, 0), IRON)
    .box(-0.03, 0.03, 5.2, 5.26, 0, 0.98, IRON).add(new THREE.ConeGeometry(0.22, 0.3, 6).translate(0, 4.87, 0.98), SNOW).build();
}

// ---------- Гирлянда через улицу ----------
export const GARLAND = { y: 8.5, sag: 2, bulbs: 45 };
export const garlandY = (u) => GARLAND.y - GARLAND.sag * (1 - (2 * u - 1) ** 2);   // u от 0 до 1 поперёк улицы
export const cable = () => new Shape().add(tube(Array.from({ length: 13 }, (_, i) => V((i / 12 - 0.5) * 2 * HOUSE_D, garlandY(i / 12), 0)), 0.016, { seg: 36, rad: 4, caps: false }), IRON).build();
export const bulb = (n) => new Shape().add(new THREE.IcosahedronGeometry(1, n).scale(0.075, 0.095, 0.075).translate(0, -0.09, 0), white).build();
export function bigStar() {
  const s = new Shape();
  s.add(star(0.85, 0.36, 0.2), 0xffd046);
  s.add(tube([V(0, 0.8, 0), V(0, 0.95, 0), V(0, 1.1, 0)], 0.015, { rad: 4, seg: 2 }), IRON);
  return s.build();
}

// ---------- Ёлки и сугробы ----------
export function miniTree(boughs) {
  const n = new Shape(), s = new Shape(), rnd = random(12), leaf = bough(7), snow = boughSnow();
  n.add(new THREE.ConeGeometry(0.34, 1.35, 9).translate(0, 1.15, 0), 0x173a26);
  s.add(lathe([[0.001, 0], [0.2, 0], [0.27, 0.36], [0.24, 0.38], [0.001, 0.36]], 10), 0x8c4a33).add(ball(0, 0.36, 0, 0.24, 0.05, 0.24, 8, 5), SNOW);
  s.add(star(0.12, 0.05, 0.03).translate(0, 2.0, 0), 0xffd046);
  fir({ height: 1.55, radius: 0.56, count: boughs, y0: 0.45, tiers: 5 }, rnd, (m, f, tip, i) => {
    n.add(leaf, null, m);
    if (i % 3 === 0) s.add(snow, SNOW, m);
    else if (i % 3 === 1) s.add(new THREE.IcosahedronGeometry(0.035, 0).translate(tip.x, tip.y - 0.03, tip.z), [0xd8372f, 0xf0bd35, 0x4f9fe0][i % 9 % 3 === 1 ? 0 : i % 2 ? 1 : 2]);
  });
  return [n.build(), s.build()];
}
export function miniTreeFar() {
  const n = new Shape(), s = new Shape();
  for (const [y, r, h] of [[0.45, 0.56, 0.8], [0.9, 0.42, 0.65], [1.35, 0.27, 0.6]]) n.add(new THREE.ConeGeometry(r, h, 7).translate(0, y + h / 2, 0), 0x2b5b3c);
  s.add(new THREE.ConeGeometry(0.2, 0.4, 7).translate(0, 1.78, 0), SNOW).add(new THREE.CylinderGeometry(0.26, 0.2, 0.4, 7).translate(0, 0.2, 0), 0x8c4a33);
  return [n.build(), s.build()];
}

export function drift(seed) {
  const r = random(seed), a = Array.from({ length: 17 }, () => 0.7 + 0.45 * r());
  return new Shape().add(surface((u, v) => {
    const k = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.45 * a[Math.round(u * 16)], t = v * Math.PI;
    return V((0.5 - u) * 1.0, Math.sin(t) ** 0.8 * 0.5 * k, Math.cos(t) * 0.5 * (0.7 + 0.3 * k));
  }, 16, 8, { flip: true }), SNOW).build();
}

// ---------- Машины: гладкие кузова того же времени ----------
const CARS = [
  { // седан
    len: 2.15, axle: 1.32,
    body: [[0.28, 0.7, -1.95, 1.95, 4], [0.45, 0.8, -2.1, 2.1, 4], [0.7, 0.83, -2.12, 2.14, 3.4], [0.88, 0.76, -2.0, 2.05, 3], [0.98, 0.56, -1.75, 1.8, 2.8], [1.02, 0.004, -0.6, 0.6, 2]],
    cabin: [[0.8, 0.72, -0.8, 1.4, 3.4], [1.0, 0.7, -0.72, 1.3, 3.4], [1.22, 0.64, -0.5, 1.1, 3.2], [1.4, 0.52, -0.25, 0.85, 3], [1.48, 0.32, 0.0, 0.6, 2.6], [1.5, 0.004, 0.25, 0.32, 2]],
    glass: { y1: 1.05, y2: 1.32, z1: -0.42, z2: 0.98, x: 0.46 }, snow: 1.36,
  },
  { // фургончик
    len: 2.2, axle: 1.35,
    body: [[0.28, 0.72, -1.95, 2.05, 4], [0.45, 0.82, -2.1, 2.18, 4.4], [0.7, 0.84, -2.12, 2.2, 4], [0.86, 0.78, -2.02, 2.18, 3.4], [0.96, 0.6, -1.8, 2.1, 3], [1.0, 0.004, -0.6, 0.6, 2]],
    cabin: [[0.7, 0.8, -0.9, 2.18, 5], [1.0, 0.8, -0.85, 2.18, 5], [1.35, 0.78, -0.6, 2.14, 4.6], [1.62, 0.7, -0.4, 2.05, 4], [1.74, 0.5, -0.15, 1.8, 3.2], [1.78, 0.004, 0.6, 0.8, 2]],
    glass: { y1: 1.1, y2: 1.5, z1: -0.5, z2: 0.35, x: 0.5 }, snow: 1.6,
  },
];
// Снег кузова за линией z прячется внутрь кабины
function tuck(g, z) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (z > 0 ? p.getZ(i) > -0.75 && p.getZ(i) < z : p.getZ(i) > z) p.setY(i, Math.min(p.getY(i), 0.8));
  g.computeVertexNormals();
  return g;
}
export function car(type, simple) {
  const k = simple ? 0.5 : 1, seg = (n) => Math.round(n * k);
  const q = CARS[type], body = new Stack(q.body), cabin = new Stack(q.cabin);
  const paint = new Shape(), rest = new Shape(), snow = new Shape(), C = 0xc9ced3;
  paint.add(body.build(seg(36), seg(14)), white).add(cabin.build(seg(36), seg(14)), white);
  const g = q.glass, G = 0x3d4e5c, o = { off: 0.02, rings: simple ? 1 : 3, seg: seg(28) };
  rest.add(patch((x, y) => cabin.back(x, y), -g.x, g.x, g.y1, g.y2, o), G).add(patch((x, y) => cabin.front(x, y), -g.x, g.x, g.y1, g.y2, o), G);
  for (const side of [-1, 1]) {
    const at = (z, y) => cabin.side(z, y, side), m = (g.z1 + g.z2) / 2;
    if (type) rest.add(patch(at, g.z1, g.z2, g.y1, g.y2, o), G);
    else rest.add(patch(at, g.z1, m - 0.03, g.y1, g.y2, o), G).add(patch(at, m + 0.03, g.z2, g.y1, g.y2, o), G);
    for (const z of [-q.axle, q.axle]) {
      // Крылья-капли, их длинный хвост тянется назад
      const f = new THREE.SphereGeometry(1, seg(16), seg(10), 0, TAU, 0, Math.PI * 0.56), p = f.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setZ(i, p.getZ(i) * 1.35);
      f.computeVertexNormals();
      paint.add(f.scale(0.24, 0.44, 0.5).translate(side * 0.68, 0.36, z), white);
      const w = lathe([[0.18, -0.08], [0.3, -0.09], [0.33, -0.05], [0.33, 0.05], [0.3, 0.09], [0.18, 0.08]], seg(18)).rotateZ(-side * Math.PI / 2).translate(side * 0.79, 0.33, z);
      rest.add(w, 0x26292d).add(lathe([[0.2, 0.082], [0.12, 0.1], [0.05, 0.12], [0.001, 0.122]], seg(14)).rotateZ(-side * Math.PI / 2).translate(side * 0.79, 0.33, z), C);
    }
    rest.add(ball(side * 0.6, 0.72, -q.len + 0.17, 0.11, 0.11, 0.09, seg(12), seg(8)), 0xfff4d6).add(ball(side * 0.6, 0.68, q.len - 0.17, 0.06, 0.08, 0.06, seg(10), 5), 0xb3221f);
  }
  for (const z of [-q.len, q.len]) rest.add(tube([V(-0.78, 0.42, z * 0.94), V(-0.5, 0.42, z * 1.01), V(0, 0.42, z * 1.02), V(0.5, 0.42, z * 1.01), V(0.78, 0.42, z * 0.94)], 0.05, { seg: 14, rad: 6 }), C);
  rest.add(roundBox(-0.55, 0.55, 0.2, 0.5, -q.len + 0.25, q.len - 0.25, 0.05), 0x1c1f22);
  snow.add(cabin.snow(q.snow, 0.13, seg(30), 5), SNOW).add(tuck(body.snow(0.92, 0.07, seg(36), 4), type ? -0.7 : 1.15), SNOW);
  return [paint.build(), rest.build(), snow.build()];
}


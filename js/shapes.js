// Гладкие формы: поверхности с плавными нормалями, тела вращения, трубки, ветки.
import * as THREE from 'three';
import { Builder } from './build.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

// Поверхность f(u, v) -> точка, u и v от 0 до 1. Наружу смотрит (d/du x d/dv)
export function surface(f, nu, nv, { wrap = false, flip = false } = {}) {
  const pos = [], idx = [], cols = wrap ? nu : nu + 1;
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i < cols; i++) { const p = f(i / nu, j / nv); pos.push(p.x, p.y, p.z); }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const i2 = (i + 1) % cols, a = j * cols + i, b = j * cols + i2, c = b + cols, d = a + cols;
      if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Вывернуть грани и нормали
export function flipped(g) {
  const ix = g.index.array, n = g.attributes.normal;
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
  for (let i = 0; i < n.array.length; i++) n.array[i] *= -1;
  return g;
}

// Если тело вывернуто наизнанку, исправить (по знаку объёма)
export function outward(g) {
  g.computeBoundingBox();
  const c = g.boundingBox.getCenter(V()), p = g.attributes.position, ix = g.index.array;
  const [a, b, d] = [V(), V(), V()];
  let vol = 0;
  for (let i = 0; i < ix.length; i += 3) {
    a.fromBufferAttribute(p, ix[i]).sub(c); b.fromBufferAttribute(p, ix[i + 1]).sub(c); d.fromBufferAttribute(p, ix[i + 2]).sub(c);
    vol += a.dot(b.cross(d));
  }
  return vol < 0 ? flipped(g) : g;
}

export function mirrorX(g) {
  const p = g.attributes.position, n = g.attributes.normal, ix = g.index.array;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); }
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
  return g;
}

// Тело вращения вокруг y. profile: [[радиус, высота], ...]
export const lathe = (profile, seg = 24) =>
  outward(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg));

export function tube(points, r, { seg = 24, rad = 8, closed = false, caps = !closed } = {}) {
  const curve = new THREE.CatmullRomCurve3(points, closed);
  const g = new THREE.TubeGeometry(curve, seg, r, rad, closed);
  if (!caps) return g;
  // Полусферические концы: последние кольца стягиваются в точку
  const p = g.attributes.position, first = points[0], last = points[points.length - 1];
  const s = new Shape().add(g, 0);
  for (const e of [first, last]) s.add(new THREE.SphereGeometry(r, rad, 6).translate(e.x, e.y, e.z), 0);
  return s.build(false);
}

export const ball = (x, y, z, rx, ry = rx, rz = rx, w = 14, h = 10) =>
  new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz).translate(x, y, z);

// Коробка со скруглёнными рёбрами
export function roundBox(x1, x2, y1, y2, z1, z2, r, seg = 5) {   // seg: 5 - гладко, 3 - просто фаска
  const g = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg);
  const H = [(x2 - x1) / 2, (y2 - y1) / 2, (z2 - z1) / 2], C = [(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2];
  r = Math.min(r, ...H);
  const p = g.attributes.position, n = g.attributes.normal, d = V();
  for (let i = 0; i < p.count; i++) {
    const inner = [];
    for (let k = 0; k < 3; k++) {
      const t = Math.round((p.getComponent(i, k) + 0.5) * seg);
      const q = (seg === 5 ? [-H[k], -H[k] + r * 0.42, -H[k] + r, H[k] - r, H[k] - r * 0.42, H[k]] : [-H[k], -H[k] + r, H[k] - r, H[k]])[t];
      inner[k] = Math.max(-H[k] + r, Math.min(H[k] - r, q));
      d.setComponent(k, q - inner[k]);
    }
    d.normalize();
    p.setXYZ(i, C[0] + inner[0] + d.x * r, C[1] + inner[1] + d.y * r, C[2] + inner[2] + d.z * r);
    n.setXYZ(i, d.x, d.y, d.z);
  }
  return g;
}

const catmull = (a, b, c, d, t) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export function spline(keys, t) {
  const n = keys.length - 1, f = Math.max(0, Math.min(1, t)) * n, i = Math.min(n - 1, Math.floor(f));
  return catmull(keys[Math.max(0, i - 1)], keys[i], keys[i + 1], keys[Math.min(n, i + 2)], f - i);
}

// Кузовное тело: стопка скруглённых горизонтальных колец.
// Ключ: [y, полуширина, перёд z, зад z, степень скругления (2 - эллипс, 5 - почти прямоугольник)].
// u идёт по длине кольца: 0 - середина зада, 0.25 - правый бок, ±0.5 - середина переда.
export class Stack {
  constructor(keys, shear = () => 0) {
    this.cols = [0, 1, 2, 3, 4].map((k) => keys.map((q) => q[k]));
    this.shear = shear;
    this.cache = new Map();
  }
  ring(v) {
    const id = Math.round(v * 1e5);
    let r = this.cache.get(id);
    if (r) return r;
    const [y, w, f, b, n] = this.cols.map((c) => spline(c, v));
    const Q = 40, x = [], z = [], len = [0], mid = (f + b) / 2, half = Math.max(0.001, (b - f) / 2), hw = Math.max(0.001, w);
    for (let i = 0; i <= Q * 2; i++) {
      const q = (i % Q) / Q, a = (Math.floor(i / Q) + q * q * (3 - 2 * q)) * (Math.PI / 2);
      x.push(hw * Math.abs(Math.sin(a)) ** (2 / n));
      z.push(mid + half * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** (2 / n));
      if (i) len.push(len[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]));
    }
    x[0] = x[Q * 2] = 0;
    this.cache.set(id, (r = { y, x, z, len, Q }));
    return r;
  }
  point(u, v) {
    const r = this.ring(Math.max(0, Math.min(1, v)));
    u = u - Math.round(u);
    const L = Math.abs(u) * 2 * r.len[r.Q * 2];
    let lo = 0, hi = r.Q * 2;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.len[m] <= L) lo = m; else hi = m; }
    const t = (L - r.len[lo]) / (r.len[hi] - r.len[lo] || 1);
    const z = r.z[lo] + (r.z[hi] - r.z[lo]) * t, x = r.x[lo] + (r.x[hi] - r.x[lo]) * t;
    return V(u < 0 ? -x : x, r.y + this.shear(z), z);
  }
  normal(u, v) {
    const e = 0.004, v1 = Math.max(0, v - e), v2 = Math.min(1, v + e);
    const du = this.point(u + e, v).sub(this.point(u - e, v)), dv = this.point(u, v2).sub(this.point(u, v1));
    return du.cross(dv).normalize();
  }
  vAt(y) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (spline(this.cols[0], m) < y) lo = m; else hi = m; }
    return lo;
  }
  // Точка поверхности с нормалью: по высоте и z (бок side) или по высоте и x (зад или перёд)
  sample(u, v) { return { p: this.point(u, v), n: this.normal(u, v) }; }
  uFind(v, arr, value, from, to) {
    const r = this.ring(v), a = r[arr], up = a[to] > a[from];
    for (let i = from; i !== to; i += Math.sign(to - from)) {
      const j = i + Math.sign(to - from);
      if (up ? a[j] >= value : a[j] <= value) {
        const t = (value - a[i]) / (a[j] - a[i] || 1);
        return (r.len[i] + (r.len[j] - r.len[i]) * t) / (2 * r.len[r.Q * 2]);
      }
    }
    return r.len[to] / (2 * r.len[r.Q * 2]);
  }
  side(z, y, side) { const v = this.vAt(y); return this.sample(side * this.uFind(v, 'z', z, 0, 80), v); }
  back(x, y) { const v = this.vAt(y); return this.sample(Math.sign(x) * this.uFind(v, 'x', Math.abs(x), 0, 40), v); }
  front(x, y) { const v = this.vAt(y); return this.sample((x < 0 ? -1 : 1) * this.uFind(v, 'x', Math.abs(x), 80, 40), v); }
  build(nu, nv) { return surface((u, v) => this.point(u, v), nu, nv, { wrap: true }); }
  // Шапка снега поверх верхней части, с неровным краем
  snow(y0, thick, nu, nv, wave = 0.03) {
    return surface((u, k) => {
      const v0 = this.vAt(y0 + wave * (Math.sin(u * TAU * 3 + 1) + 0.6 * Math.sin(u * TAU * 7)));
      const { p, n } = this.sample(u, v0 + (1 - v0) * k * k);
      return p.addScaledVector(n, thick * Math.sqrt(Math.min(1, k * 3)) - 0.01 * (k === 0)).add(V(0, thick * 0.5 * k, 0));
    }, nu, nv, { wrap: true });
  }
}

// Накладка со скруглёнными углами по поверхности at(a, b) -> { p, n }: стёкла, рамки
export function patch(at, a1, a2, b1, b2, { off = 0.008, round = 5, rings = 6, seg = 56 } = {}) {
  const pos = [], nor = [], idx = [], ca = (a1 + a2) / 2, cb = (b1 + b2) / 2;
  const put = (a, b) => { const { p, n } = at(a, b); p.addScaledVector(n, off); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); };
  put(ca, cb);
  for (let k = 1; k <= rings; k++) for (let i = 0; i < seg; i++) {
    const t = (i / seg) * TAU, c = Math.cos(t), s = Math.sin(t), e = 2 / round;
    put(ca + ((a2 - a1) / 2) * (k / rings) * Math.sign(c) * Math.abs(c) ** e, cb + ((b2 - b1) / 2) * (k / rings) * Math.sign(s) * Math.abs(s) ** e);
  }
  const at2 = (k, i) => 1 + (k - 1) * seg + (i % seg);
  for (let i = 0; i < seg; i++) {
    idx.push(0, at2(1, i), at2(1, i + 1));
    for (let k = 1; k < rings; k++) idx.push(at2(k, i), at2(k + 1, i), at2(k + 1, i + 1), at2(k, i), at2(k + 1, i + 1), at2(k, i + 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  // Сверить обход граней с нормалями поверхности
  const P = (i) => V().fromArray(pos, i * 3), m = P(idx[1]).sub(P(0)).cross(P(idx[2]).sub(P(0)));
  if (m.dot(V().fromArray(nor, 0)) < 0) for (let i = 0; i < idx.length; i += 3) g.index.array.set([idx[i + 1], idx[i]], i);
  return g;
}

// Объёмная звезда, лицом в z
export function star(R, r = R * 0.45, depth = R * 0.25, points = 5) {
  const b = new Builder(), at = (i) => {
    const a = Math.PI / 2 + (i * Math.PI) / points, q = i % 2 ? r : R;
    return V(Math.cos(a) * q, Math.sin(a) * q, 0);
  };
  const g = [], tri = (p, q, s) => { const n = q.clone().sub(p).cross(s.clone().sub(p)).normalize(); for (const k of [p, q, s]) g.push([k, n]); };
  for (let i = 0; i < points * 2; i++) { tri(V(0, 0, depth), at(i), at(i + 1)); tri(V(0, 0, -depth), at(i + 1), at(i)); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(g.flatMap(([p]) => p.toArray()), 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(g.flatMap(([, n]) => n.toArray()), 3));
  return out;
}

// Набор деталей одного материала. add(геометрия, цвет или null = свои цвета, матрица)
export class Shape extends Builder {
  add(geo, hex, matrix) {
    const own = hex === null ? geo.attributes.color : null;
    const start = this.pos.length;
    if (matrix) geo = geo.clone();
    this.geometry(geo, matrix, hex ?? 0xffffff);
    if (own) {
      const c = geo.index ? geo.toNonIndexed().attributes.color : own;
      for (let i = 0; i < c.array.length; i++) this.col[start + i] = c.array[i];
    }
    return this;
  }
  // Плитка без задней стенки: для всего, что прижато к фасаду
  slab(x1, x2, y1, y2, z1, z2, hex) {
    const p = V;
    this.quad(p(x1, y1, z2), p(x2, y1, z2), p(x2, y2, z2), p(x1, y2, z2), hex);
    this.quad(p(x1, y2, z2), p(x2, y2, z2), p(x2, y2, z1), p(x1, y2, z1), hex);
    this.quad(p(x1, y1, z1), p(x2, y1, z1), p(x2, y1, z2), p(x1, y1, z2), hex);
    this.quad(p(x2, y1, z2), p(x2, y1, z1), p(x2, y2, z1), p(x2, y2, z2), hex);
    this.quad(p(x1, y1, z1), p(x1, y1, z2), p(x1, y2, z2), p(x1, y2, z1), hex);
    return this;
  }
  // Готовая геометрия; одинаковые вершины склеены
  build(withColor = true) {
    const map = new Map(), pos = [], nor = [], col = [], idx = [];
    const n = this.pos.length / 3, r = (x) => Math.round(x * 2e4);
    for (let i = 0; i < n; i++) {
      const k = i * 3, key = `${r(this.pos[k])},${r(this.pos[k + 1])},${r(this.pos[k + 2])},${Math.round(this.nor[k] * 99)},${Math.round(this.nor[k + 1] * 99)},${Math.round(this.nor[k + 2] * 99)},${this.col[k]},${this.col[k + 1]},${this.col[k + 2]}`;
      let j = map.get(key);
      if (j === undefined) {
        map.set(key, (j = pos.length / 3));
        for (let q = 0; q < 3; q++) { pos.push(this.pos[k + q]); nor.push(this.nor[k + q]); col.push(this.col[k + q]); }
      }
      idx.push(j);
    }
    const out = [];
    for (let i = 0; i < idx.length; i += 3) if (idx[i] !== idx[i + 1] && idx[i + 1] !== idx[i + 2] && idx[i] !== idx[i + 2]) out.push(idx[i], idx[i + 1], idx[i + 2]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    if (withColor) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(out);
    return g;
  }
}

// Еловая лапа длиной 1 вдоль +z: ось и пучки хвои по бокам и сверху
export function bough(n = 13) {
  const pos = [], nor = [], col = [], c = new THREE.Color();
  const tri = (a, b, d, normal, t) => {
    [a, b, d].forEach((p, i) => {
      pos.push(p.x, p.y, p.z); nor.push(normal.x, normal.y, normal.z);
      const k = Math.min(1, t * 0.75 + (i === 2 ? 0.3 : 0));
      c.setRGB(0.018 + 0.045 * k, 0.07 + 0.125 * k, 0.04 + 0.04 * k); col.push(c.r, c.g, c.b);
    });
  };
  const spine = (t) => V(0, 0.1 * t - 0.2 * t * t, t);
  for (let i = 0; i < n; i++) {
    const t = 0.12 + 0.86 * (i / (n - 1)), p = spine(t), L = 0.36 * (1 - 0.62 * t);
    for (const [dx, dy] of [[-0.85, -0.05], [0.85, -0.05], [i % 2 ? 0.35 : -0.35, 0.55]]) {
      const tip = p.clone().add(V(dx * L, dy * L, L * 0.75));
      tri(p.clone().add(V(0, 0, -0.045)), p.clone().add(V(0, 0, 0.05)), tip, V(dx * 0.5, 0.8, 0.45).normalize(), t);
    }
  }
  tri(spine(0.9).add(V(-0.04, 0, 0)), spine(0.9).add(V(0.04, 0, 0)), V(0, -0.1, 1.14), V(0, 0.7, 0.7), 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

// Полоска снега, лежащая на лапе
export function boughSnow() {
  return surface((u, v) => {
    const t = 0.3 + 0.65 * v, w = 0.14 * Math.sin(Math.PI * (0.12 + 0.86 * v)) * (1 + 0.3 * Math.sin(v * 9)), a = (u - 0.5) * 2;
    return V(a * w, 0.1 * t - 0.2 * t * t + 0.02 + 0.055 * (1 - a * a), t);
  }, 4, 6, { flip: true });
}

// Расставить лапы ёлки: cb(матрица, доля высоты, кончик лапы, номер)
export function fir({ height, radius, count, maxLen = 99, y0 = 0, tiers = 7 }, rnd, cb) {
  const e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion();
  for (let i = 0; i < count; i++) {
    const f = 1 - Math.sqrt(1 - (i + 0.5) / count), tier = (f * tiers) % 1;
    const r = radius * (1 - f) ** 0.92 * (1.05 - 0.28 * tier) * (0.88 + rnd() * 0.2) + radius * 0.07;
    const len = Math.min(r, maxLen), pitch = -0.32 + 0.95 * f + (rnd() - 0.5) * 0.35, az = i * 2.39996 + rnd() * 0.6;
    q.setFromEuler(e.set(-pitch, az, (rnd() - 0.5) * 0.5));
    const y = y0 + f * height * 0.95 + 0.02, out = r - len;
    const p = V(Math.sin(az) * out, y, Math.cos(az) * out), wide = Math.max(len * 0.95, Math.min(maxLen, radius) * 0.32);
    const m = new THREE.Matrix4().compose(p, q, V(wide, wide, len));
    cb(m, f, V(0, 0, len).applyQuaternion(q).add(p), i);
  }
}

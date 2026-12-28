// Главный герой: грузовик сороковых. Длина 4,9 (z от -2,45 до 2,45, нос в -z), ширина 2.
// Детали разложены по материалам в parts, чтобы следующие шаги могли менять их по отдельности.
import * as THREE from 'three';
import { random } from '../../street.js';
import { V, Shape, Stack, surface, patch, lathe, tube, ball, roundBox, mirrorX, outward, star, bough, boughSnow, fir } from '../../shapes.js';

const RED = 0xc8151b, DEEP = 0x9c0f15, CHROME = 0xd9dee3, DARK = 0x1c1f22, RUBBER = 0x24262a;
const WOOD = [0xa87646, 0x9a683a, 0xb5824f, 0x8f6036];
export const BULBS = [0xff4a3d, 0xffc93c, 0x4fc3ff, 0x5fe07a, 0xff8ad0];
const AXLE_F = -1.5, AXLE_R = 1.4, WHEEL_Y = 0.38, TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

const cab = new Stack([
  [0.46, 0.72, -0.8, 0.36, 5], [0.62, 0.765, -0.83, 0.385, 5], [0.98, 0.79, -0.84, 0.395, 5], [1.2, 0.785, -0.81, 0.39, 4.6],
  [1.44, 0.735, -0.68, 0.365, 4.2], [1.62, 0.665, -0.56, 0.32, 3.8], [1.75, 0.575, -0.45, 0.25, 3.4],
  [1.835, 0.44, -0.33, 0.14, 3], [1.872, 0.24, -0.2, 0.01, 2.5], [1.88, 0.004, -0.1, -0.09, 2],
]);
const hood = new Stack([
  [0.5, 0.36, -2.12, 0.1, 2.5], [0.62, 0.46, -2.22, 0.1, 2.5], [0.82, 0.52, -2.26, 0.1, 2.6], [1.0, 0.525, -2.25, 0.1, 2.6],
  [1.12, 0.48, -2.19, 0.1, 2.6], [1.19, 0.38, -2.06, 0.1, 2.6], [1.225, 0.23, -1.86, 0.1, 2.5], [1.235, 0.004, -1.5, 0.1, 2],
], (z) => 0.06 * (z + 0.8));

// Крыло-капля вокруг колеса. th - угол: 0 назад, 90 вверх, 180 вперёд
function fender(s, { axle, xin, xout, from, to, radius, opening }) {
  const N = 2.5, W = xout - xin, rad = Math.PI / 180;
  const angle = (u) => lerp(to, from, u) * rad;
  const width = (u) => W * (0.86 + 0.14 * Math.sin(Math.PI * u) ** 0.7);
  const at = (u, b) => {
    const a = angle(u), R = spline1(radius, u), beta = b * (Math.PI / 2);
    const x = xin + width(u) * Math.sin(beta) ** (2 / N), r = opening + (R - opening) * Math.cos(beta) ** (2 / N);
    return V(x, WHEEL_Y + r * Math.sin(a), axle + r * Math.cos(a));
  };
  const shell = outwardFrom(surface(at, 56, 20), V((xin + xout) / 2, WHEEL_Y, axle));
  const inner = (u, k) => { const a = angle(u); return V(xin + width(u) * k, WHEEL_Y + opening * Math.sin(a), axle + opening * Math.cos(a)); };
  const liner = outwardFrom(surface(inner, 40, 1), V((xin + xout) / 2, WHEEL_Y, axle), true);
  // Торцы: закрыть щель между скорлупой и подкрылком
  const caps = [0, 1].map((u) => {
    const g = surface((t, k) => at(u, t).lerp(inner(u, Math.sin((t * Math.PI) / 2) ** (2 / N)), k), 16, 1);
    const n = V(0, 0, 0).fromBufferAttribute(g.attributes.normal, 8), a = angle(u);
    const want = V(0, Math.cos(a), -Math.sin(a)).multiplyScalar(u ? 1 : -1);
    if (n.dot(want) < 0) flip(g);
    return g;
  });
  const lip = tube(Array.from({ length: 15 }, (_, i) => inner(i / 14, 1)), 0.014, { seg: 40, rad: 6 });
  for (const m of [false, true]) {
    const f = (g) => (m ? mirrorX(g.clone()) : g);
    s.paint.add(f(shell), RED).add(f(lip), RED);
    s.dark.add(f(liner), DARK);
    for (const c of caps) s.paint.add(f(c), DEEP);
  }
}
const spline1 = (keys, t) => {
  const n = keys.length - 1, f = t * n, i = Math.min(n - 1, Math.floor(f)), q = f - i;
  return lerp(keys[i], keys[i + 1], q * q * (3 - 2 * q));
};
// Кольцо или диск, лицом вдоль +y
function face(profile, seg) {
  const g = lathe(profile, seg), n = g.attributes.normal;
  let sum = 0;
  for (let i = 0; i < n.count; i++) sum += n.getY(i);
  return sum < 0 ? flip(g) : g;
}
const flip = (g) => {
  const ix = g.index.array, n = g.attributes.normal.array;
  for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  for (let i = 0; i < n.length; i++) n[i] *= -1;
  return g;
};
function outwardFrom(g, c, inside = false) {
  const p = g.attributes.position, n = g.attributes.normal;
  let sum = 0;
  for (let i = 0; i < p.count; i++) sum += V().fromBufferAttribute(p, i).sub(c).dot(V().fromBufferAttribute(n, i));
  return sum < 0 !== inside ? flip(g) : g;
}

// Панель с выштамповкой: плоскость a-b, высота рельефа h(a, b), смотрит вдоль normal
function pressed(a1, a2, b1, b2, nu, nv, place) {
  return surface((u, v) => place(lerp(a1, a2, u), lerp(b1, b2, v)), nu, nv);
}
const bead = (d, w, h) => h * Math.exp(-((d / w) ** 2));
function rectDist(a, b, ha, hb, r) {
  const x = Math.abs(a) - ha + r, y = Math.abs(b) - hb + r;
  return Math.hypot(Math.max(x, 0), Math.max(y, 0)) + Math.min(Math.max(x, y), 0) - r;
}

function buildCab(s) {
  s.paint.add(cab.build(112, 60), RED);
  // Стекло в хромовой рамке, стекло чуть выше рамки
  const pane = (at, a1, a2, b1, b2, round = 5) => {
    const g = 0.022, dir = Math.sign(a2 - a1);
    s.dark.add(patch(at, a1 - g * 1.7 * dir, a2 + g * 1.7 * dir, b1 - g * 1.7, b2 + g * 1.7, { off: 0.007, round }), DARK);
    s.chrome.add(patch(at, a1 - g * dir, a2 + g * dir, b1 - g, b2 + g, { off: 0.011, round }), CHROME);
    s.glass.add(patch(at, a1, a2, b1, b2, { off: 0.015, round }), 0x51697a);
  };
  pane((x, y) => cab.back(x, y), -0.5, 0.5, 1.29, 1.6, 4);
  pane((x, y) => cab.front(x, y), -0.55, -0.025, 1.27, 1.57, 4.5);
  pane((x, y) => cab.front(x, y), 0.025, 0.55, 1.27, 1.57, 4.5);
  for (const side of [-1, 1]) {
    const at = (z, y) => cab.side(z, y, side);
    pane(at, -0.43, 0.14, 1.27, 1.57, 4.5);
    // Щель двери, молдинг, ручка
    const line = (keys, r, hex, box, off = 0.001) => {
      // Частые точки, чтобы линия не срезала закругления кузова
      const pts = keys.flatMap((p, i) => (i ? [1, 2, 3, 4, 5, 6].map((k) => [0, 1].map((c) => lerp(keys[i - 1][c], p[c], k / 6))) : [p]));
      box.add(tube(pts.map(([z, y]) => { const { p, n } = at(z, y); return p.addScaledVector(n, off); }), r, { seg: pts.length * 2, rad: 5 }), hex);
    };
    line([[-0.62, 0.52], [-0.63, 0.8], [-0.63, 1.1], [-0.57, 1.3], [-0.5, 1.45], [-0.42, 1.6]], 0.006, DARK, s.dark);
    line([[0.24, 0.52], [0.25, 0.8], [0.25, 1.1], [0.24, 1.3], [0.22, 1.45], [0.18, 1.6]], 0.006, DARK, s.dark);
    line([[-0.76, 1.19], [-0.5, 1.19], [-0.2, 1.19], [0.1, 1.19], [0.33, 1.19]], 0.011, CHROME, s.chrome);
    line([[0.02, 1.08], [0.08, 1.08], [0.17, 1.08]], 0.014, CHROME, s.chrome, 0.022);
    // Зеркало на ножке
    const root = at(-0.56, 1.2).p, head = V(side * 0.93, 1.34, -0.62);
    s.chrome.add(tube([root, V(side * 0.88, 1.24, -0.62), V(side * 0.92, 1.33, -0.63)], 0.009, { rad: 6 }), CHROME);
    s.chrome.add(lathe([[0.001, -0.035], [0.035, -0.028], [0.06, -0.01], [0.066, 0.006], [0.06, 0.012], [0.001, 0.012]], 24)
      .rotateX(Math.PI / 2).translate(head.x, head.y, head.z), CHROME);
    s.glass.add(new THREE.CircleGeometry(0.055, 24).translate(head.x, head.y, head.z + 0.0135), 0x9fb2c0);
  }
}

function buildNose(s) {
  s.paint.add(hood.build(96, 44), RED);
  // Решётка: тёмная ниша и хромовые прутья по изгибу носа
  s.dark.add(patch((x, y) => hood.front(x, y), -0.3, 0.3, 0.58, 1.0, { off: 0.006, round: 3.5 }), DARK);
  for (let i = 0; i < 8; i++) {
    const y = 0.62 + i * 0.05, w = 0.285 * (1 - ((i - 3.5) / 5.6) ** 4);
    s.chrome.add(tube(Array.from({ length: 13 }, (_, k) => {
      const { p, n } = hood.front(lerp(-w, w, k / 12) || 1e-4, y); return p.addScaledVector(n, 0.014);
    }), 0.011, { seg: 36, rad: 7 }), CHROME);
  }
  const ridge = [0.61, 0.7, 0.85, 1.0, 1.07].map((y) => { const { p, n } = hood.front(1e-4, y); return p.addScaledVector(n, 0.02); });
  s.chrome.add(tube(ridge, 0.016, { rad: 8 }), CHROME);
  // Гладкая хромовая стрелка по капоту
  const top = (z) => { let y = 1.3; for (let v = 0.5; v <= 1; v += 0.002) { const r = hood.ring(v); if (r.z[80] <= z) y = r.y + hood.shear(z); } return y; };
  s.chrome.add(tube([-2.02, -1.8, -1.5, -1.2, -0.92].map((z) => V(0, top(z) + 0.006, z)), 0.013, { rad: 8 }), CHROME);
  // Щели жабр на боках капота
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    s.chrome.add(tube([-1.45, -1.25, -1.0].map((z) => { const { p, n } = hood.side(z, 1.04 + i * 0.035, side); return p.addScaledVector(n, 0.004); }), 0.007, { rad: 6 }), CHROME);
  }
  s.dark.add(roundBox(-0.62, 0.62, 0.36, 0.6, -2.02, -0.7, 0.06), DARK);
  // Круглые фары-пули на крыльях
  for (const side of [-1, 1]) {
    const at = (g) => g.rotateX(-Math.PI / 2).translate(side * 0.7, 0.93, -1.98);
    s.paint.add(at(lathe([[0.001, -0.36], [0.04, -0.33], [0.085, -0.22], [0.115, -0.08], [0.122, 0.0], [0.001, 0.0]], 32)), RED);
    s.chrome.add(at(lathe([[0.118, -0.02], [0.134, -0.012], [0.138, 0.008], [0.128, 0.026], [0.112, 0.03], [0.108, 0.01]], 32)), CHROME);
    s.lamp.add(at(lathe([[0.112, 0.012], [0.1, 0.034], [0.07, 0.05], [0.035, 0.058], [0.001, 0.06]], 32)), 0xfff4d6);
  }
}

// Изогнутый бампер: полоса со скруглённым сечением, концы загибаются к колёсам
function bumper(s, sign) {
  const path = (t) => V(t * 0.97, 0.45, sign * (2.39 - 0.2 * Math.abs(t) ** 3));
  const g = surface((u, v) => {
    const t = 1 - 2 * v, k = Math.max(0, 1 - Math.abs(t) ** 14) ** 0.5, a = u * TAU, e = 2 / 3;
    const c = Math.cos(a), q = Math.sin(a), slope = -0.6 * t * Math.abs(t) / 0.97;
    const n = V(-slope, 0, 1).normalize(), h = 0.032 * Math.sign(c) * Math.abs(c) ** e * k;
    const p = path(t); p.x += n.x * h * sign * sign; p.z += sign * n.z * h; p.y += 0.078 * Math.sign(q) * Math.abs(q) ** e * k;
    return p;
  }, 28, 60, { wrap: true });
  s.chrome.add(outward(g), CHROME);
  for (const x of [-0.4, 0.4]) {
    // Клыки
    s.chrome.add(lathe([[0.001, -0.15], [0.03, -0.142], [0.046, -0.1], [0.05, 0], [0.046, 0.08], [0.032, 0.13], [0.014, 0.153], [0.001, 0.157]], 20)
      .scale(1, 1, 0.75).translate(x, 0.47, sign * 2.412), CHROME);
    s.dark.add(roundBox(x - 0.04, x + 0.04, 0.4, 0.5, Math.min(sign * 2.0, sign * 2.38), Math.max(sign * 2.0, sign * 2.38), 0.01), DARK);
  }
}

function buildBed(s, rnd) {
  const y1 = 0.6, y2 = 1.1, z1 = 0.43, z2 = 2.2;
  s.wood.add(roundBox(-0.6, 0.6, 0.6, 0.68, z1, 2.18, 0.01), WOOD[3]);
  s.snow.add(surface((u, v) => V(lerp(0.59, -0.59, u), 0.7 + 0.018 * Math.sin(u * 9 + v * 5) + 0.02 * Math.sin(v * 13), lerp(z1 + 0.02, 2.18, v)), 14, 18), 0xeef3f8);
  s.dark.add(roundBox(-0.56, 0.56, 0.36, 0.6, 0.3, 2.14, 0.03), DARK);
  for (const side of [-1, 1]) {
    const panel = pressed(z1, z2, y1, y2, 100, 40, (z, y) => {
      const d = rectDist(z - (z1 + z2) / 2, y - (y1 + y2) / 2, 0.8, 0.17, 0.06);
      return V(0.638 + bead(d, 0.018, 0.013), y, z);
    });
    const g = outwardFrom(panel, V(0, 0.85, 1.3));
    s.paint.add(side < 0 ? mirrorX(g) : g, RED);
    const [a, b] = side < 0 ? [-0.637, -0.6] : [0.6, 0.637];
    s.paint.add(roundBox(a, b, y1, y2, z1, z2, 0.008), RED);
    s.paint.add(tube([V(side * 0.622, y2, z1), V(side * 0.622, y2, 1.3), V(side * 0.622, y2, z2 + 0.01)], 0.03, { rad: 12 }), RED);
    s.paint.add(roundBox(side * 0.63 - 0.035, side * 0.63 + 0.035, 0.56, 1.125, 2.15, 2.225, 0.02), RED);
    // Цепочка заднего борта
    s.chrome.add(tube([V(side * 0.655, 1.06, 2.2), V(side * 0.635, 1.0, 2.25), V(side * 0.585, 1.02, 2.262)], 0.008, { rad: 6 }), CHROME);
  }
  s.paint.add(roundBox(-0.62, 0.62, y1, y2, z1, z1 + 0.035, 0.01), RED);
  s.paint.add(tube([V(-0.62, y2, z1 + 0.017), V(0, y2, z1 + 0.017), V(0.62, y2, z1 + 0.017)], 0.03, { rad: 12 }), RED);
  // Задний борт с выштампованной рамкой
  s.paint.add(roundBox(-0.592, 0.592, y1 + 0.01, y2, 2.185, 2.225, 0.008), RED);
  s.paint.add(pressed(-0.592, 0.592, y1 + 0.01, y2, 130, 56, (x, y) => {
    const d = rectDist(x, y - 0.85, 0.5, 0.185, 0.07);
    return V(x, y, 2.227 + bead(d, 0.017, 0.016) - 0.006 * (d < 0 ? Math.min(1, -d / 0.03) : 0));
  }), RED);
  s.paint.add(tube([V(-0.59, y2, 2.21), V(0, y2, 2.21), V(0.59, y2, 2.21)], 0.032, { rad: 12 }), RED);
  s.paint.add(roundBox(-0.62, 0.62, 0.5, 0.6, 2.1, 2.23, 0.03), DEEP);

  // Решётка из досок над бортами
  const plank = (x1, x2, y, h, za, zb, i) => s.wood.add(roundBox(x1, x2, y, y + h, za, zb, 0.008), WOOD[i % 4]);
  for (const side of [-1, 1]) {
    for (const z of [0.52, 1.05, 1.58, 2.12]) {
      const x = side * 0.612;
      s.wood.add(roundBox(x - 0.02, x + 0.02, 0.95, 1.46, z - 0.032, z + 0.032, 0.006), WOOD[3]);
      for (const y of [1.2, 1.36]) s.chrome.add(ball(side * 0.664, y + 0.05, z, 0.01, 0.01, 0.01, 8, 6), 0x8d949b);
    }
    const x = side * 0.647, k = side > 0 ? 0 : 2;
    plank(x - 0.015, x + 0.015, 1.15 + rnd() * 0.01, 0.105, 0.45, 2.18, k);
    plank(x - 0.015, x + 0.015, 1.31 + rnd() * 0.01, 0.105, 0.45, 2.185, k + 1);
    s.snow.add(roundBox(x - 0.02, x + 0.02, 1.415, 1.436, 0.47, 2.16, 0.01), 0xf4f8fc);
  }
}

function buildRear(s, rnd) {
  // Круглые фонари в хромовых стаканах на задних крыльях
  for (const side of [-1, 1]) {
    const at = (g) => g.rotateX(Math.PI / 2).translate(side * 0.83, 0.79, 1.99);
    s.chrome.add(at(lathe([[0.001, -0.24], [0.045, -0.22], [0.072, -0.14], [0.088, -0.03], [0.098, 0.028], [0.096, 0.04], [0.086, 0.042], [0.08, 0.02], [0.08, 0.005], [0.001, 0.005]], 32)), CHROME);
    s.lamp.add(at(lathe([[0.081, 0.012], [0.074, 0.036], [0.054, 0.054], [0.028, 0.064], [0.001, 0.067]], 32)), 0xf0221c);
  }
  // Глухая стенка под бортом и вставка между кабиной и кузовом: чтобы не было просветов
  s.dark.add(roundBox(-0.7, 0.7, 0.3, 0.62, 1.8, 1.94, 0.02), DARK);
  s.dark.add(roundBox(-0.6, 0.6, 0.45, 1.06, 0.3, 0.44, 0.01), DARK);
  // Выхлопная труба с тёмным нутром
  s.chrome.add(lathe([[0.034, -0.45], [0.034, 0.02], [0.038, 0.03], [0.036, 0.036], [0.029, 0.034], [0.028, -0.05], [0.001, -0.05]], 20)
    .rotateX(Math.PI / 2).translate(-0.6, 0.285, 2.37), 0xaeb5bb);
  s.dark.add(new THREE.CircleGeometry(0.0285, 20).translate(-0.6, 0.285, 2.325), 0x0b0c0d);
  s.dark.add(tube([V(-0.6, 0.285, 2.0), V(-0.5, 0.33, 1.7), V(-0.35, 0.36, 1.2)], 0.03, { rad: 10 }), DARK);
  // Номер
  s.chrome.add(roundBox(-0.255, 0.255, 0.38, 0.525, 2.405, 2.432, 0.012), CHROME);

  // Венок: еловые веточки по кругу, ягоды, бант
  const twig = bough(8), c = V(0, 0.85, 2.262), R = 0.165;
  for (let i = 0; i < 150; i++) {
    const a = (i / 150) * TAU, ring = i % 3, r = R + (ring - 1) * 0.03 + (rnd() - 0.5) * 0.02;
    const p = V(Math.cos(a) * r, Math.sin(a) * r, 0.005 + 0.03 * (ring === 1) + rnd() * 0.012).add(c);
    const dir = V(-Math.sin(a), Math.cos(a), 0).addScaledVector(V(Math.cos(a), Math.sin(a), 0), (ring - 1) * 0.65 + (rnd() - 0.5) * 0.5).add(V(0, 0, 0.16)).normalize();
    const x = V().crossVectors(V(0, 0, 1), dir).normalize(), y = V().crossVectors(dir, x);
    s.needles.add(twig, null, new THREE.Matrix4().makeBasis(x, y, dir).scale(V(0.1, 0.1, 0.095)).setPosition(p));
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.2;
    s.cloth.add(ball(c.x + Math.cos(a) * (R + 0.02 * Math.sin(i * 5)), c.y + Math.sin(a) * (R + 0.02 * Math.sin(i * 5)), c.z + 0.055, 0.0125, 0.0125, 0.0125, 8, 6), i % 3 ? 0xe02a2a : 0xf2c14e);
  }
  const bow = V(0, c.y + R - 0.005, c.z + 0.075), RIB = 0xe9e2d0;
  for (const side of [-1, 1]) {
    s.cloth.add(surface((u, v) => {
      const a = u * Math.PI, w = 0.018 + 0.03 * Math.sin(a);
      return V(side * 0.125 * Math.sin(a), 0.012 * Math.sin(a) + (v - 0.5) * 2 * w, 0.028 * Math.sin(2 * a)).add(bow);
    }, 24, 3), RIB);
    s.cloth.add(surface((u, v) => {
      const k = v, w = 0.02 + 0.014 * k, notch = 0.022 * (1 - Math.abs(u - 0.5) * 2) * k;
      return V(side * (0.015 + 0.075 * k) + (u - 0.5) * 2 * w, -0.02 - 0.17 * k + notch, 0.012 * Math.sin(k * 6)).add(bow);
    }, 4, 10), RIB);
  }
  s.cloth.add(roundBox(-0.022, 0.022, -0.024, 0.026, -0.018, 0.04, 0.016).translate(bow.x, bow.y, bow.z), 0xd8cfb8);
}

function buildTree(s, body, mats, rnd) {
  const y0 = 0.93, height = 1.92, radius = 0.55, base = V(0, 0, 1.42);
  s.wood.add(lathe([[0.001, 0.68], [0.17, 0.68], [0.19, 0.86], [0.16, 0.87], [0.001, 0.87]], 20).translate(0, 0, base.z), 0x6f4a2c);
  s.wood.add(lathe([[0.05, 0.8], [0.045, 1.2], [0.001, 2.7]], 10).translate(0, 0, base.z), 0x5a3c26);
  s.needles.add(new THREE.ConeGeometry(radius * 0.62, height * 0.86, 14).translate(0, y0 + height * 0.45, base.z), 0x12301f);

  const boughs = [], snow = [], tips = [];
  fir({ height, radius, count: 640, y0, tiers: 8 }, rnd, (m, f, tip, i) => {
    m.premultiply(T(base.x, 0, base.z));
    boughs.push(m);
    if (i % 5 === 0) snow.push(m);
    tips.push([f, tip.add(base)]);
  });
  const inst = (geo, mat, list, tint, name) => {
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, tint(i)); });
    mesh.name = name; mesh.frustumCulled = false;
    body.add(mesh);
    return mesh;
  };
  const col = new THREE.Color();
  const parts = {
    boughs: inst(bough(12), mats.needles, boughs, () => col.setScalar(0.8 + rnd() * 0.5), 'treeBoughs'),
    treeSnow: inst(new Shape().add(boughSnow(), 0xf2f7fc).build(), mats.solid, snow, () => col.setScalar(1), 'treeSnow'),
  };
  // Гирлянда: спираль по кончикам веток
  const lights = [], wire = [], N = 84;
  for (let i = 0; i < N; i++) {
    const f = 0.03 + 0.88 * (i / (N - 1)), a = (1 - (1 - i / N) ** 1.5) * TAU * 6.5, r = radius * (1 - f) ** 0.92 * 0.97 + 0.045;
    const p = V(Math.sin(a) * r, y0 + f * height * 0.95 - 0.05 * (1 - f), Math.cos(a) * r).add(base);
    wire.push(p); lights.push(T(p.x, p.y, p.z));
  }
  s.dark.add(tube(wire, 0.004, { seg: 400, rad: 4, caps: false }), 0x1d3326);
  parts.treeBulbs = inst(new Shape().add(ball(0, 0, 0, 0.02, 0.024, 0.02, 8, 6), 0xffffff).build(), mats.solid, lights, (i) => col.set(BULBS[i % 5]), 'treeBulbs');
  s.star.add(star(0.15, 0.066, 0.045).translate(0, y0 + height - 0.02, base.z), 0xffcf3a);
  return parts;
}

function buildWheel(mats) {
  const s = { rubber: new Shape(), paint: new Shape(), chrome: new Shape() };
  s.rubber.add(lathe([[0.2, -0.085], [0.27, -0.104], [0.325, -0.1], [0.362, -0.082], [0.38, -0.05], [0.383, 0], [0.38, 0.05], [0.362, 0.082], [0.325, 0.1], [0.27, 0.104], [0.2, 0.085]], 48), RUBBER);
  for (const k of [1, -1]) {
    const f = (g) => (k < 0 ? g.rotateX(Math.PI) : g);
    s.rubber.add(f(face([[0.222, 0.092], [0.232, 0.103], [0.268, 0.1085], [0.3, 0.1065], [0.308, 0.1]], 48)), 0xf3f1ea);
    s.paint.add(f(face([[0.223, 0.094], [0.21, 0.094], [0.195, 0.07], [0.15, 0.062], [0.1, 0.07], [0.001, 0.07]], 40)), RED);
    s.chrome.add(f(face([[0.226, 0.09], [0.224, 0.1], [0.214, 0.099], [0.21, 0.09]], 40)), CHROME);
    s.chrome.add(f(face([[0.112, 0.066], [0.108, 0.085], [0.085, 0.108], [0.045, 0.122], [0.001, 0.126]], 32)), CHROME);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    for (const k of [1, -1]) s.rubber.add(ball(Math.cos(a) * 0.152, k * 0.062, Math.sin(a) * 0.152, 0.018, 0.006, 0.018, 10, 6), 0x3a0b0d);
  }
  const g = new THREE.Group();
  for (const [k, sh] of Object.entries(s)) {
    const m = new THREE.Mesh(sh.build().rotateZ(-Math.PI / 2), mats[k] ?? mats.solid);
    m.name = k;
    g.add(m);
  }
  return g;
}

function plateMesh() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 140;
  const x = c.getContext('2d');
  x.fillStyle = '#f4f1e6'; x.fillRect(0, 0, 512, 140);
  x.strokeStyle = '#1d2a44'; x.lineWidth = 6; x.beginPath(); x.roundRect(9, 9, 494, 122, 16); x.stroke();
  x.fillStyle = '#1d2a44'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'bold 100px "Arial Narrow", Arial, sans-serif';
  x.fillText('ЁЛКА 27', 256, 76, 440);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.131), new THREE.MeshLambertMaterial({ map }));
  m.position.set(0, 0.4525, 2.4335);
  m.name = 'plate';
  return m;
}

export function buildTruck({ needles }) {
  const rnd = random(4027), solid = () => new THREE.MeshLambertMaterial({ vertexColors: true });
  const mats = { paint: solid(), chrome: solid(), glass: solid(), dark: solid(), wood: solid(), lamp: solid(), snow: solid(), star: solid(), cloth: solid(), solid: solid(), needles };
  mats.cloth.side = THREE.DoubleSide;
  const s = {};
  for (const k of ['paint', 'chrome', 'glass', 'dark', 'wood', 'lamp', 'snow', 'star', 'cloth', 'needles']) s[k] = new Shape();
  const group = new THREE.Group(), body = new THREE.Group();
  group.name = 'truck'; group.add(body);

  buildCab(s);
  buildNose(s);
  fender(s, { axle: AXLE_F, xin: 0.4, xout: 1.0, from: 180, to: 2, opening: 0.435, radius: [0.8, 0.76, 0.68, 0.62, 0.6, 0.61, 0.64, 0.65, 0.58] });
  fender(s, { axle: AXLE_R, xin: 0.63, xout: 1.0, from: 182, to: -4, opening: 0.435, radius: [0.5, 0.62, 0.67, 0.65, 0.62, 0.6, 0.585, 0.56, 0.5] });
  for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [-0.95, -0.6] : [0.6, 0.95];
    s.dark.add(roundBox(a, b, 0.35, 0.4, -0.78, 0.93, 0.02), 0x2b2e32);
    s.chrome.add(tube([V(side * 0.952, 0.378, -0.7), V(side * 0.952, 0.378, 0.1), V(side * 0.952, 0.378, 0.86)], 0.013, { rad: 8 }), CHROME);
  }
  s.dark.add(roundBox(-0.62, 0.62, 0.34, 0.55, -0.85, 0.5, 0.03), DARK);
  buildBed(s, rnd);
  bumper(s, 1);
  bumper(s, -1);
  buildRear(s, rnd);
  const parts = buildTree(s, body, mats, rnd);

  for (const [k, sh] of Object.entries(s)) {
    const m = new THREE.Mesh(sh.build(), mats[k]);
    m.name = k;
    body.add(m);
    parts[k] = m;
  }
  body.add((parts.plate = plateMesh()));

  const wheels = [], frontWheels = [], proto = buildWheel(mats);
  for (const z of [AXLE_F, AXLE_R]) for (const side of [-1, 1]) {
    const pivot = new THREE.Group(), spin = proto.clone();
    pivot.position.set(side * 0.835, WHEEL_Y, z);
    pivot.add(spin); group.add(pivot); wheels.push(spin);
    if (z < 0) frontWheels.push(pivot);
  }
  return { group, body, wheels, frontWheels, parts, mats };
}

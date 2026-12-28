// Расстановка: какие копии каких деталей стоят на куске улицы.
import { LITE } from '../../lite.js';
import * as THREE from 'three';
import { HOUSE_D, PARKED_D, ROAD_HALF, heading, random } from '../../street.js';
import { V, Shape, bough, boughSnow, fir, star, lathe } from '../../shapes.js';
import * as P from './parts.js';
import { BULBS } from './truck.js';

const FLOOR = 3.1, KERB = 0.15;
const WALLS = [0xd8b273, 0xc98f7a, 0xa9b89a, 0xe3d3ae, 0x9fb1bf, 0xc77f5c, 0xd9c0b4, 0xb7a6bd, 0xcfa65f, 0x93a89f].map((c) => new THREE.Color(c));
const ROOFS = [0x7a4a3c, 0x4f5760, 0x6a5048, 0x5a5f58].map((c) => new THREE.Color(c));
const CARS = [0x35608f, 0x2f6a58, 0xd8cfb8, 0x55606b, 0x86404a, 0xc9a24a, 0x7b9db0].map((c) => new THREE.Color(c));
const LIGHTS = BULBS.map((c) => new THREE.Color(c));
const SHOP = P.SHOPS.map((s) => ({ front: new THREE.Color(s.front), awning: new THREE.Color(s.awning) }));

// Площадь: улица здесь (s = 100) сильнее всего выгнута вправо, и ёлка на внешней
// стороне оказывается прямо по курсу задолго до поворота
const SQUARE = { period: 400, s: 116, before: 38, after: 21, tree: HOUSE_D + 5.6, back: HOUSE_D + 27 };
const squareAt = (s) => Math.round((s - SQUARE.s) / SQUARE.period) * SQUARE.period + SQUARE.s;
export const nearSquare = (s, margin) => Math.abs(s - squareAt(s)) < margin;
const inSquare = (s) => { const d = s - squareAt(s); return d > -SQUARE.before && d < SQUARE.after; };

const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = V(0, 1, 0);
const local = (base, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) =>
  new THREE.Matrix4().multiplyMatrices(base, tmp.compose(V(x, y, z), q.setFromAxisAngle(UP, ry), V(sx, sy, sz)));
// База фасада: x вправо, если смотреть с дороги, z от стены к дороге
function facade(A, B) {
  const x = V().subVectors(B, A).setY(0).normalize(), z = V().crossVectors(x, UP);
  return new THREE.Matrix4().makeBasis(x, UP, z).setPosition(V().addVectors(A, B).multiplyScalar(0.5));
}

export function addKinds(crowd, flat, needles, signMat) {
  const add = (name, geo, opt, mat = flat) => crowd.add(name, geo, mat, opt);
  add('wall', P.wallBox());
  add('roof', P.roof());
  add('gable', P.gable());
  add('roofSnow', P.roofSnow(false), { far: P.roofSnow(true) });
  add('chimney', P.chimney());
  add('dormerWall', P.dormerWall());
  add('dormerTrim', P.dormerTrim(), { far: P.dormerFar(), farFrom: 60 });
  add('cornice', P.cornice());
  add('belt', P.cornice(0.6, 0.4));
  add('winGlass', new Shape().add(P.windowGlass(), 0xffffff).build());
  add('winA', P.windowTrim(0), { far: P.windowTrimFar(), farFrom: 90 });
  add('winB', P.windowTrim(1), { far: P.windowTrimFar(), farFrom: 90 });
  add('pipe', P.pipe(), { far: null });
  add('pole', P.pole());
  add('shopFront', P.shopFront());
  add('shopInside', P.shopInside());
  add('awningColor', P.awning(0));
  add('awningWhite', P.awning(1));
  add('signIron', P.signIron(), { far: null, farFrom: 150 });
  P.SHOPS.forEach((_, i) => { add(`sign${i}`, P.sign(i), {}, signMat); add(`goods${i}`, P.goods(i), { far: null, farFrom: 90 }); });
  add('lamp', P.lamp(), { far: P.lampFar() });
  add('lampGlass', P.lampGlass());
  add('cable', P.cable(), { far: null, farFrom: 260 });
  add('bulb', P.bulb(1), { far: P.bulb(0), farFrom: 60 });
  add('bigStar', P.bigStar());
  const [n, s] = P.miniTree(90), [nf, sf] = P.miniTreeFar();
  add('miniNeedles', n, { far: nf, farFrom: 60 }, needles);
  add('miniRest', s, { far: sf, farFrom: 60 });
  for (let i = 0; i < 3; i++) add(`drift${i}`, P.drift(60 + i));
  for (let t = 0; t < 2; t++) {
    const simple = P.car(t, true);
    P.car(t).forEach((g, i) => add(`car${t}${'prs'[i]}`, g, { far: simple[i], farFrom: 90 }));
  }
  // Большая ёлка
  add('bough', bough(12), LITE ? { far: bough(4) } : {}, needles);
  add('boughSnow', new Shape().add(boughSnow(), 0xf1f5fa).build());
  add('treeCore', new Shape().add(new THREE.ConeGeometry(1, 1, 18).translate(0, 0.5, 0), 0x12301f).build());
  add('bauble', new Shape().add(new THREE.IcosahedronGeometry(1, 1), 0xffffff).build());
  add('treeStar', new Shape().add(star(1.1, 0.48, 0.3), 0xffd046).build());
  add('treeBase', new Shape().add(lathe([[3.2, 0], [3.1, 0.35], [2.6, 0.5], [0.4, 0.55], [0.35, 2.4], [0.001, 2.4]], 28), 0xeef3f8).build());
}

function house(put, rnd, base, w, floors, color, shopFrom, shops = true) {
  const top = P.SHOP_H + (floors - 1) * FLOOR;
  put('wall', local(base, 0, 0, 0, w, top, 1), color);
  put('roof', local(base, 0, top, 0, w, 1, 1), ROOFS[Math.floor(rnd() * ROOFS.length)]);
  put('gable', local(base, 0, top, 0, w, 1, 1), color);
  put('roofSnow', local(base, 0, top, 0, w, 1, 1));
  put('cornice', local(base, 0, top, 0, w, 1, 1));
  put('belt', local(base, 0, P.SHOP_H + 0.12, 0, w, 1, 1));
  put('pipe', local(base, -w / 2 + 0.02, 0, 0, 1, top, 1));
  const cols = Math.max(2, Math.floor(w / 2.25)), win = rnd() < 0.5 ? 'winA' : 'winB', step = w / cols;
  for (let f = 1; f < floors; f++) for (let c = 0; c < cols; c++) {
    const m = local(base, (c + 0.5 - cols / 2) * step, P.SHOP_H + (f - 1) * FLOOR + 0.85, 0);
    put(win, m);
    const k = 0.85 + rnd() * 0.35;
    put('winGlass', m, new THREE.Color(0x4e6374).multiplyScalar(k));
  }
  const dn = Math.max(1, Math.round(w / 4.6)), dy = 1.0;
  for (let i = 0; i < dn; i++) {
    const m = local(base, ((i + 0.5) / dn - 0.5) * w, top + dy, P.roofZ(dy) + 0.05);
    put('dormerWall', m, color); put('dormerTrim', m);
  }
  put('chimney', local(base, -w / 2 + 1.1 + rnd(), top + 4.7, -P.RIDGE + 0.6));
  if (w > 9) put('chimney', local(base, w / 2 - 1.2 - rnd() * 2, top + 4.3, -P.RIDGE + 1, 1, 1.15, 1));

  const bays = Math.max(1, Math.round(w / P.BAY)), bw = w / bays, k = bw / P.BAY;
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5 - bays / 2) * bw, id = (shopFrom + i) % 6, m = local(base, x, 0, 0, k, 1, 1), um = local(base, x, 0, 0);
    put('shopFront', m, SHOP[id].front); put('shopInside', m); put(`goods${id}`, m);
    put('awningColor', m, SHOP[id].awning); put('awningWhite', m);
    // Поперечная вывеска не должна вылезать за край своего модуля
    const s = Math.min(1, bw / 6.05), sm = s < 1 ? local(base, x, 3.45 * (1 - s), 0, s, s, 1) : um;
    put(`sign${id}`, sm); put('signIron', sm);
    if (!shops) continue;
    for (const [tx, p] of [[-1.05 * k, 0.75], [1.05 * k, 0.75]]) if (rnd() < p) {
      const t = local(base, x + tx, KERB, 1.15, 0.85 + rnd() * 0.25, 0.8 + rnd() * 0.3, 0.85 + rnd() * 0.25, rnd() * 6);
      put('miniNeedles', t); put('miniRest', t);
    }
  }
  return bays;
}

function sideWindows(put, rnd, base, floors) {
  for (let f = 0; f < floors; f++) for (let c = 0; c < 4; c++) {
    const m = local(base, (c - 1.5) * 2.6, P.SHOP_H + (f - 1) * FLOOR + 0.85, 0);
    put('winA', m); put('winGlass', m, new THREE.Color(0x4e6374).multiplyScalar(0.85 + rnd() * 0.35));
  }
}

export function fillChunk(plan, put) {
  const rnd = random(plan.index * 7 + 1000), b = new Shape(plan.origin);
  let shop = Math.floor(rnd() * 6);
  const kept = [];
  for (const h of plan.houses) {
    if (h.side > 0 && inSquare((h.s1 + h.s2) / 2)) continue;
    kept.push(h);
    const a = b.point(h.s1, h.side * HOUSE_D, 0), c = b.point(h.s2, h.side * HOUSE_D, 0);
    const [A, B] = h.side > 0 ? [c, a] : [a, c];
    let color = Math.floor(rnd() * WALLS.length);
    if (kept.length > 1 && kept[kept.length - 2].color === color) color = (color + 3) % WALLS.length;
    h.color = color;
    const base = facade(A, B), w = A.distanceTo(B) + 0.02;
    shop += house(put, rnd, base, w, h.floors, WALLS[color], shop);
    // Торцы, выходящие на площадь, тоже с окнами
    for (const end of [-1, 1]) if (h.side > 0 && nearSquare(end < 0 ? h.s1 : h.s2, 70)) sideWindows(put, rnd, local(base, -end * w / 2, 0, -6, 1, 1, 1, -end * Math.PI / 2), h.floors);
  }

  for (const { side, s } of plan.lamps) {
    const m = b.frame(s, side * (ROAD_HALF + 0.5), heading(s) + (side > 0 ? Math.PI / 2 : -Math.PI / 2), KERB - 0.15);
    put('lamp', m); put('lampGlass', m);
  }

  // Гирлянды посередине между фонарями; звезда на каждой второй
  for (let i = 0; i < 2; i++) {
    const s = plan.s0 + 12 + i * 24, m = b.frame(s, 0, heading(s)), W = HOUSE_D * 2;
    put('cable', m);
    for (let k = 0; k < P.GARLAND.bulbs; k++) {
      const u = (k + 0.5) / P.GARLAND.bulbs;
      put('bulb', local(m, (u - 0.5) * W, P.garlandY(u), 0), LIGHTS[k % 5]);
    }
    if (i === 1) put('bigStar', local(m, 0, P.garlandY(0.5) - 1.1, 0));
    // Где дома нет, гирлянда держится за столб
    for (const side of [-1, 1]) if (!kept.some((h) => h.side === side && h.s1 <= s && s <= h.s2)) put('pole', local(m, side * HOUSE_D, 0, 0));
  }

  for (const side of [-1, 1]) for (let s = plan.s0; s < plan.s1; s += 2.6 + rnd() * 1.4) {
    if (rnd() < 0.12) continue;
    const m = b.frame(s, side * (ROAD_HALF + 0.25 + rnd() * 0.2), heading(s) + Math.PI / 2 + (rnd() - 0.5) * 0.12, -0.02);
    put(`drift${Math.floor(rnd() * 3)}`, local(m, 0, 0, 0, 3.6 + rnd() * 2.2, 0.7 + rnd() * 0.55, 0.75 + rnd() * 0.4));
  }

  for (const c of plan.cars) {
    const t = rnd() < 0.7 ? 0 : 1, m = b.frame(c.s, c.side * PARKED_D, heading(c.s) + (c.side < 0 ? Math.PI : 0) + (rnd() - 0.5) * 0.03);
    put(`car${t}p`, m, CARS[Math.floor(rnd() * CARS.length)]); put(`car${t}r`, m); put(`car${t}s`, m);
  }

  const S = squareAt((plan.s0 + plan.s1) / 2);
  if (S >= plan.s0 && S < plan.s1) square(put, random(S), b, S);
}

function square(put, rnd, b, S) {
  // Дома в глубине площади
  const m = facade(b.point(S + 1, SQUARE.back, 0), b.point(S - 1, SQUARE.back, 0));
  let x = -50, shop = 0, last = -1;
  while (x < 50) {
    const w = 11 + rnd() * 5;
    let c = Math.floor(rnd() * WALLS.length);
    if (c === last) c = (c + 1) % WALLS.length;
    last = c;
    shop += house(put, rnd, local(m, x + w / 2, 0, 0), w + 0.02, 5 + Math.floor(rnd() * 3), WALLS[c], shop, false);
    x += w;
  }
  // Огромная ёлка
  const t = b.frame(S, SQUARE.tree, heading(S)), H = 14.5, R = 4.7, y0 = 1.7;
  put('treeBase', local(t, 0, KERB, 0));
  put('treeCore', local(t, 0, y0, 0, R * 0.72, H * 0.9, R * 0.72));
  const at = (m2) => new THREE.Matrix4().multiplyMatrices(t, m2), tint = new THREE.Color();
  fir({ height: H, radius: R, count: 2600, maxLen: 1.7, y0, tiers: 11 }, rnd, (m2, f, tip, i) => {
    const w = at(m2);
    put('bough', w, tint.setScalar(0.8 + rnd() * 0.5));
    if (i % 4 === 0) put('boughSnow', w);
    if (i % 11 === 5) { const r = 0.13 + rnd() * 0.09; put('bauble', local(t, tip.x, tip.y - 0.12, tip.z, r, r, r), LIGHTS[Math.floor(rnd() * 3) % 2 ? 1 : 0]); }
  });
  for (let i = 0; i < 520; i++) {
    const f = 0.02 + 0.93 * (i / 520), a = (1 - (1 - i / 520) ** 1.6) * Math.PI * 2 * 9, r = R * (1 - f) ** 0.92 * 1.02 + 0.25;
    put('bulb', local(t, Math.sin(a) * r, y0 + f * H * 0.95, Math.cos(a) * r, 1.15, 1.15, 1.15), LIGHTS[i % 5]);
  }
  put('treeStar', local(t, 0, y0 + H + 0.5, 0, 1, 1, 1, -0.2));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, m2 = local(t, Math.sin(a) * 6.3, KERB, Math.cos(a) * 6.3, 1.1, 1.1, 1.1);
    put('miniNeedles', m2); put('miniRest', m2);
  }
}

// Редкие встречные. Место зависит только от времени, поэтому одинаково во всех версиях
export function oncoming(world, crowd, flat) {
  const GAP = 190, SPEED = 45 / 3.6, MAX = 5, meshes = [];
  for (let t = 0; t < 2; t++) for (const part of 'pr') {
    const m = new THREE.InstancedMesh(crowd.kinds.get(`car${t}${part}`).near.geometry, flat, MAX);
    m.setColorAt(0, new THREE.Color(1, 1, 1));
    m.frustumCulled = false; m.name = `oncoming${t}${part}`;
    world.scene.add(m); meshes.push([t, part, m]);
  }
  const b = new Shape(), white = new THREE.Color(1, 1, 1);
  world.updaters.push((sim) => {
    b.origin = sim.origin;
    const shift = SPEED * sim.time, n = [0, 0];
    for (let k = Math.ceil((sim.s - 40 + shift) / GAP - 0.35); k <= (sim.s + 430 + shift) / GAP; k++) {
      const r = random(k + 5000), s = k * GAP + (r() - 0.5) * 120 - shift, t = r() < 0.7 ? 0 : 1, color = CARS[Math.floor(r() * CARS.length)];
      if (s < sim.s - 30 || n[t] >= MAX) continue;
      const m = b.frame(s, -2.6, heading(s) + Math.PI);
      for (const [type, part, mesh] of meshes) if (type === t) { mesh.setMatrixAt(n[t], m); mesh.setColorAt(n[t], part === 'p' ? color : white); }
      n[t]++;
    }
    for (const [t, , mesh] of meshes) { mesh.count = n[t]; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; }
  });
}


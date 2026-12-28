// Шаг 2. Настоящие материалы вместо плоских цветов. Геометрия остаётся из шага 1,
// меняется вещество; добавлены каменные простенки между магазинами.
import * as THREE from 'three';
import { Shape } from '../shapes.js';
import { random } from '../street.js';
import { LAYER as L, textures } from './step2/textures.js';
import { makeMaterial, tag, tagEdges } from './step2/surface.js';
import { StreetEnvironment } from './step2/environment.js';

const BRICKS = [0x9c4a36, 0x8a4030, 0xa85e42, 0x7d463a].map((c) => new THREE.Color(c));
export const SHOP_WIDTH = 0.87;   // магазины чуть уже, между ними каменные простенки

export default function step2(world) {
  const { crowd, scene, truck } = world, tex = textures(world.renderer), env = new StreetEnvironment(world.renderer);
  world.env = env;
  const base = { textures: tex, env };
  const uber = makeMaterial({ ...base, envMapIntensity: 0.9 });
  const road = makeMaterial({ ...base, vertexColors: false, envMapIntensity: 0.8, defines: { SURF_ROAD: '' } });
  Object.assign(world.mats, { uber, road });

  // ---- Город: каждой детали записать вещество ----
  const paint = [L.plain, 0.2, 0, 0], KINDS = {
    wall: [L.plaster, 1, 0, 1], gable: [L.plaster, 1, 0, 0], dormerWall: [L.plaster, 1, 0, 0], roof: [L.slate, 1, 0, 0],
    shopFront: [L.wood, 0.7, 0, 0], car0p: paint, car1p: paint, bulb: [L.plain, 0.28, 0, 0], bauble: [L.plain, 0.22, 0, 0], winGlass: [L.plain, 0.1, 0, 0],
  };
  const soft = [L.plain, 0.8, 0, 0], old = world.mats.flat, needles = needleMaterial(world.mats.needles);
  for (const g of ['wall', 'gable', 'dormerWall']) {
    crowd.add(g + 'Brick', crowd.kinds.get(g).near.geometry.clone(), old);
    KINDS[g + 'Brick'] = [L.brick, 1, 0, g === 'wall' ? 1 : 0];
  }
  crowd.add('piers', piers(), old);
  KINDS.piers = [L.stone, 1, 0, 0];
  const narrow = /^(shop|goods|awning|sign)/;
  for (const [name, k] of crowd.kinds) {
    for (const part of [k.near, k.far]) {
      if (!part) continue;
      if (narrow.test(name)) part.geometry.scale(SHOP_WIDTH, 1, 1);
      if (part.material === old) { tag(part.geometry, KINDS[name] ?? soft); part.material = uber; }
      else if (part.material === world.mats.needles) part.material = needles;
      else if (part.material === world.mats.sign) part.material = world.mats.sign2 ??= new THREE.MeshStandardMaterial({ map: part.material.map, roughness: 0.55, metalness: 0 });
    }
  }
  scene.traverse((o) => { if (o.name.startsWith('oncoming')) o.material = uber; });

  // Дом целиком либо кирпичный, либо оштукатуренный
  const fill = crowd.fill;
  crowd.fill = (plan, put) => {
    const rnd = random(plan.index * 13 + 5);
    let brick = null;
    fill(plan, (name, m, color) => {
      if (name === 'wall') brick = rnd() < 0.45 ? BRICKS[Math.floor(rnd() * BRICKS.length)] : null;
      if (brick && (name === 'wall' || name === 'gable' || name === 'dormerWall')) return put(name + 'Brick', m, brick);
      put(name, m, color);
      if (name === 'shopFront') put('piers', m);
    });
  };

  world.setLayer('road', (plan) => buildRoad(plan, road));
  world.layers.delete('marks');            // разметку рисует материал дороги
  const walk = world.layers.get('sidewalks');
  world.setLayer('sidewalks', (plan) => { const m = walk(plan); tag(m.geometry, soft); m.material = uber; return m; });

  // Рельеф виден, когда у света есть направление: часть неба отдаём мягкому боковому
  world.lights.sky.intensity = 2.0;
  world.lights.soft.intensity = 1.35;
  world.lights.soft.position.set(-4, 5, 3);

  dressTruck(truck, base, needles);
  world.updaters.push((sim) => env.update(sim));
  world.ready.push(() => env.capture(world));
}

function piers() {
  const s = new Shape(), e = SHOP_WIDTH * 3 + 0.02;
  const stone = 0x8f8b84;
  for (const k of [-1, 1]) {
    const [a, b] = k < 0 ? [-3, -e] : [e, 3];
    s.slab(a, b, 0, 3.72, 0, 0.3, stone);
    s.slab(k < 0 ? a : a - 0.05, k < 0 ? b + 0.05 : b, 0, 0.6, 0, 0.38, stone);
    s.slab(k < 0 ? a : a - 0.06, k < 0 ? b + 0.06 : b, 3.4, 3.62, 0, 0.38, stone);
  }
  return s.build();
}

function needleMaterial(from) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95, metalness: 0, color: 0xc4ccc4 });
  m.onBeforeCompile = from.onBeforeCompile;   // нормали наружу кроны, как в шаге 1
  m.customProgramCacheKey = () => 'needles2';
  return m;
}

// Полотно с координатами улицы. У бордюра каша лежит валиком
function buildRoad({ s0, s1, origin }, material) {
  const b = new Shape(origin), D = [-6, -5.4, -4.7, -4.1, -2, 0, 2, 4.1, 4.7, 5.4, 6], Y = [0.075, 0.055, 0.03, 0, 0, 0, 0, 0, 0.03, 0.055, 0.075];
  const pos = [], nor = [], street = [], idx = [], n = D.length, off = ((s0 % 240) + 240) % 240, step = 2;
  for (let s = s0; s <= s1; s += step) for (let i = 0; i < n; i++) {
    const p = b.point(s, D[i], Y[i]);
    pos.push(p.x, p.y, p.z); nor.push(0, 1, 0); street.push(D[i], off + s - s0);
  }
  for (let j = 0; j < (s1 - s0) / step; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, c = a + n;
    idx.push(a, a + 1, c + 1, a, c + 1, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('street', new THREE.Float32BufferAttribute(street, 2));
  g.setIndex(idx);
  return new THREE.Mesh(g, material);
}

function dressTruck(truck, base, needles) {
  const flow = { ENV_FLOW: '' }, { env } = base;
  const make = (o) => { const m = makeMaterial({ ...base, ...o, defines: { ...flow, ...o.defines } }); env.flowing.push(m); return m; };
  const enamel = (salt) => make({
    physical: true, clearcoat: 1, clearcoatRoughness: 0.035, metalness: 0, envMapIntensity: 1.0, specularIntensity: 0.3,
    defines: { SURF_PAINT: '' }, uniforms: { saltAll: { value: salt } },
  });
  const any = make({ envMapIntensity: 1.2 }), glossy = make({ physical: true, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 });
  const cloth = make({ side: THREE.DoubleSide, envMapIntensity: 0.4 });
  const SPEC = {   // имя детали -> [материал, вещество]
    paint: [enamel(0), [L.plain, 1, 0, 0]],
    chrome: [make({ envMapIntensity: 1.55, defines: { SURF_CHROME: '' } }), [L.plain, 1, 1, 0]],
    glass: [glossy, [L.plain, 0.1, 0, 0]], lamp: [glossy, [L.plain, 0.2, 0, 0]],
    dark: [any, [L.plain, 0.85, 0, 0]], rubber: [any, [L.plain, 0.88, 0, 0]],
    wood: [make({ defines: { SURF_WOOD: '' }, envMapIntensity: 0.7 }), [L.wood, 1, 0, 0]],
    snow: [any, [L.snow, 1, 0, 0]], treeSnow: [any, [L.snow, 1, 0, 0]], star: [any, [L.plain, 0.28, 1, 0]],
    treeBulbs: [glossy, [L.plain, 0.2, 0, 0]], cloth: [cloth, [L.plain, 0.95, 0, 0]],
  };
  const rim = enamel(0.25);
  truck.group.traverse((o) => {
    if (!o.isMesh) return;
    if (o.name === 'needles' || o.name === 'treeBoughs') { o.material = needles; return; }
    if (o.name === 'plate') { o.material = new THREE.MeshStandardMaterial({ map: o.material.map, roughness: 0.45, metalness: 0 }); return; }
    const [material, spec] = SPEC[o.name], g = o.geometry, onWheel = truck.wheels.includes(o.parent);
    o.material = onWheel && o.name === 'paint' ? rim : material;
    if (g.attributes.surf) return;
    // Своё вещество у каждой вершины: берём одно на деталь, цвет здесь ничего не решает
    const a = new Float32Array(g.attributes.position.count * 4);
    for (let i = 0; i < a.length; i += 4) {
      a.set(spec, i);
      const p = g.attributes.position, k = i / 4;
      if (o.name === 'wood' && Math.abs(p.getX(k)) < 0.6325 && Math.abs(p.getX(k)) > 0.58 && p.getY(k) > 0.94) a[i + 3] = -1;
    }
    g.setAttribute('surf', new THREE.BufferAttribute(a, 4));
    if (o.name === 'paint') tagEdges(g);
  });
}

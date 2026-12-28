// Шаг 4. Ночь: горит всё, что должно гореть, и освещает улицу. Кадр считается в HalfFloat,
// поверх него bloom. Порядок яркости: огни > витрины > вывески и окна > снег под фонарём > стены.
import * as THREE from 'three';
import { random } from '../street.js';
import { Shape, V } from '../shapes.js';
import { tag } from './step2/surface.js';
import { follow, night, uniforms, STREET_LIGHT, TO_STREET } from './step4/light.js';
import { GOLD, MINT, RED, TAIL, WHITE, glowMaterial, takeLights } from './step4/glow.js';
import { nightSky } from './step4/sky.js';
import { Bloom } from './step4/bloom.js';
import { SHOP_WIDTH } from './step2.js';

const HORIZON = new THREE.Color(0x141d38), ZENITH = new THREE.Color(0x080e24);
const ONE = new THREE.Color(1, 1, 1);

export default function step4(world) {
  const { scene, crowd, truck } = world, u = uniforms();

  // ---- Небо и остаток общего света ----
  scene.background = HORIZON;
  scene.fog = new THREE.FogExp2(HORIZON, 0.0036);
  world.lights.sky.color.set(0x5f82d8); world.lights.sky.groundColor.set(0x1c2540); world.lights.sky.intensity = 0.05;
  world.lights.soft.color.set(0x86a4f0); world.lights.soft.intensity = 0.06;
  const sky = nightSky(HORIZON, ZENITH);
  scene.add(sky.dome, sky.stars);

  const glow = glowMaterial(scene.fog);
  world.glow = glow;

  // ---- Мелкие огни уличных деталей ----
  const lights = (name, map, { as = name + 'Light' } = {}) => {
    const k = crowd.kinds.get(name), [rest, own] = takeLights(k.near.geometry, new Map(map)), far = k.far && takeLights(k.far.geometry, new Map(map))[1];
    if (!rest) { k.near.geometry = own; k.near.material = glow; if (k.far) { k.far.geometry = far; k.far.material = glow; } return; }
    k.near.geometry = rest;
    crowd.add(as, own, glow);
  };
  lights('bulb', [[0xffffff, [ONE, 6]]]);
  lights('bauble', [[0xffffff, [ONE, 2.2]]]);
  lights('lampGlass', [[0xf3e6c0, [GOLD, 9]]]);
  lights('bigStar', [[0xffd046, [GOLD, 3.2]]]);
  lights('treeStar', [[0xffd046, [GOLD, 4]]]);
  lights('miniRest', [[0xffd046, [GOLD, 4]], [0xd8372f, [GOLD, 3]], [0xf0bd35, [GOLD, 3]], [0x4f9fe0, [RED, 2.5]]]);
  const EXTRA = { bigStar: 'bigStarLight', miniRest: 'miniRestLight' };

  // Встречные едут с фарами, стоящие у тротуара машины погашены
  for (const o of scene.children.filter((c) => c.name.startsWith('oncoming') && c.name.endsWith('r'))) {
    const [rest, own] = takeLights(o.geometry, new Map([[0xfff4d6, [WHITE, 20]], [0xb3221f, [TAIL, 5]]]));
    const l = new THREE.InstancedMesh(own, glow, 1);
    o.geometry = rest;
    l.instanceMatrix = o.instanceMatrix; l.frustumCulled = false; l.name = o.name + 'Lights';
    scene.add(l);
    world.updaters.push(() => { l.count = o.count; });
  }

  // ---- Витрины, окна, маркизы: вещество светится само (номера разбирает light.js) ----
  const shine = (name, map) => {
    const k = crowd.kinds.get(name), c = new THREE.Color();
    for (const part of [k.near, k.far]) {
      if (!part) continue;
      const g = (part.geometry = part.geometry.clone()), col = g.attributes.color, s = (g.attributes.surf = g.attributes.surf.clone());
      for (let i = 0; i < col.count; i++) {
        const v = map[c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).getHex()] ?? map.all;
        if (v) { s.setW(i, v[0]); s.setZ(i, v[1] ?? 0); }
      }
    }
  };
  crowd.kinds.get('shopInside').near.geometry = showcase();
  for (let i = 0; i < 6; i++) for (const p of [crowd.kinds.get(`goods${i}`).near]) p.geometry = p.geometry.clone().scale(1, 1, 0.55).translate(0, 0, 0.27);
  shine('shopInside', { 0xc9b48c: [4], 0x9fa79a: [4], 0x8d6a45: [5] });
  for (let i = 0; i < 6; i++) shine(`goods${i}`, { all: [5] });
  for (const n of ['awningColor', 'awningWhite']) shine(n, { 0xffffff: [6], 0xf4f0e6: [6] });
  shine('winGlass', { all: [3] });
  shine('dormerTrim', { 0x53687a: [3, 1] });

  // ---- Цвета огоньков: гирлянды золотые, на ёлках среди золота красные и мятные ----
  const fill = crowd.fill, mixed = (r) => (r < 0.66 ? GOLD : r < 0.84 ? RED : MINT);
  crowd.fill = (plan, put) => {
    const rnd = random(plan.index * 31 + 9);
    let tree = false, skip = false;
    fill(plan, (name, m, color) => {
      if (name === 'treeBase') tree = true;
      // Ёлочек у стен меньше: за ними должна быть видна полоса витрин
      if (name === 'miniNeedles') skip = !tree && rnd() < 0.6;
      if (skip && name.startsWith('mini')) return;
      if (name === 'bulb') color = tree ? mixed(rnd()) : GOLD;
      if (name === 'bauble') color = mixed(rnd());
      put(name, m, color);
      if (EXTRA[name]) put(EXTRA[name], m);
    });
  };

  // ---- Пикап ----
  const swap = (o, map) => {
    const [rest, own] = takeLights(o.geometry, new Map(map));
    if (!own) return;
    if (!rest) { o.geometry = own; o.material = glow; return; }
    o.geometry = rest;
    const m = new THREE.Mesh(own, glow);
    m.name = 'lights'; o.parent.add(m);
  };
  const body = [];
  truck.group.traverse((o) => { if (o.isMesh) body.push(o); });
  for (const o of body) {
    if (o.name === 'star') swap(o, [[0xffcf3a, [GOLD, 4.5]]]);
    if (o.name === 'lamp') swap(o, [[0xfff4d6, [WHITE, 7]], [0xf0221c, [TAIL, 18]]]);
    if (o.name === 'cloth') swap(o, [[0xf2c14e, [GOLD, 6]], [0xe02a2a, [RED, 4]]]);
    if (o.name === 'treeBulbs') {
      swap(o, [[0xffffff, [ONE, 7]]]);
      const rnd = random(77);
      for (let i = 0; i < o.count; i++) o.setColorAt(i, mixed(rnd()));
      o.instanceColor.needsUpdate = true;
    }
  }

  // ---- Свет фонарей и витрин во всех материалах ----
  const mats = new Map(), needles = crowd.kinds.get('bough').near.material;
  for (const k of crowd.kinds.values()) for (const p of [k.near, k.far]) if (p) mats.set(p.material, {});
  truck.group.traverse((o) => { if (o.isMesh) mats.set(o.material, {}); });
  mats.set(world.mats.uber, { surf: true });
  mats.set(world.mats.road, { matte: true });
  mats.set(needles, { own: 0.8 });
  mats.delete(glow);
  const sign = world.mats.sign2;
  sign.emissiveMap = sign.map; sign.emissive.setRGB(0.8, 0.6, 0.36);
  for (const [m, o] of mats) night(m, u, o);
  world.nightMats = [...mats.keys()];
  world.beforeBloom = [];      // (renderer) => {}: проходы следующих шагов по готовому кадру
  nightSnow(world.snow.material, u);

  world.updaters.push((sim) => follow(u, sim));

  // ---- Кадр: отражение, сцена в HalfFloat, сияние ----
  const bloom = (world.bloom = new Bloom()), view = (h) => { glow.uniforms.view.value = sky.view.value = h; };
  world.look.toneMapping = THREE.NoToneMapping;
  world.resizers.push((w, h, ratio) => bloom.resize(w * ratio, h * ratio));
  view(256);   // для съёмки карты окружения
  world.draw = (renderer) => {
    view(world.mirror.target.height);
    world.mirror.render(renderer);
    view(bloom.frame.height);
    glow.uniforms.cap.value = 1.5;
    renderer.setRenderTarget(bloom.frame);
    renderer.render(scene, world.camera);
    glow.uniforms.cap.value = 1000;
    for (const f of world.beforeBloom) f(renderer);
    bloom.finish(renderer);
  };
}

// Витрина - световой короб почти во всю глубину рамы. Светятся задняя стенка и откосы,
// поэтому и вдоль тротуара, под острым углом, видна сплошная полоса света
function showcase() {
  const s = new Shape(), WALL = 0xc9b48c, SHELF = 0x8d6a45, SNOW = 0xf1f5fa, z = 0.25, f = 0.425;
  const box = (a, b, y1, y2, back) => {
    s.quad(V(a, y1, back), V(b, y1, back), V(b, y2, back), V(a, y2, back), WALL);
    s.quad(V(a, y1, f), V(a, y1, back), V(a, y2, back), V(a, y2, f), WALL).quad(V(b, y1, back), V(b, y1, f), V(b, y2, f), V(b, y2, back), WALL);
    s.quad(V(a, y2, back), V(b, y2, back), V(b, y2, f), V(a, y2, f), WALL);
  };
  for (const [a, b] of [[-2.725, -0.875], [0.875, 2.725]]) {
    box(a, b, 0.555, 2.745, z);
    for (const y of [1.2, 1.8]) s.slab(a, b, y - 0.035, y, z, 0.36, SHELF);
    s.slab(a - 0.1, b + 0.1, 0.52, 0.6, 0.4, 0.5, SNOW);
  }
  box(-0.5, 0.5, 0.85, 2.35, 0.13);
  box(-0.628, 0.628, 0.06, 2.745, 0.02);
  s.slab(-0.85, 0.85, 0, 0.1, 0, 0.75, 0xaeb4ba);
  return tag(s.build().scale(SHOP_WIDTH, 1, 1), [9, 0.8, 0, 0]);
}

// Снежинки ночью тёмно-синие, а возле фонарей и витрин вспыхивают золотом
function nightSnow(m, u) {
  Object.assign(m.uniforms, u);
  m.uniforms.color.value.set(0x5a6c98);
  m.vertexShader = m.vertexShader.replace('void main() {', () => `${TO_STREET}${STREET_LIGHT} varying vec3 lit;\nvoid main() {`)
    .replace('vec4 v = viewMatrix', () => `float h; vec3 sp = toStreet(eye + q, h), l; lit = vec3(0.0);
        for (int i = 0; i < 6; i++) lit += lampAt(i, sp, l);
        lit = lit * 0.22 + SHOP_COLOR * 0.12 * (length(shopsAt(sp, 1.0)) + length(shopsAt(sp, -1.0)));
        vec4 v = viewMatrix`);
  m.fragmentShader = m.fragmentShader.replace('varying float a;', 'varying float a; varying vec3 lit;').replace('vec4(color,', 'vec4(color * 0.55 + min(lit, vec3(1.2)),');
  m.needsUpdate = true;
}

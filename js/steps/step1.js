// Шаг 1. Старый город из тысяч копий (InstancedMesh) и подробный пикап.
// Цвета плоские, свет ровный серый, вдали дымка.
import * as THREE from 'three';
import { Shape } from '../shapes.js';
import { Crowd } from '../instances.js';
import { ROAD_HALF, HOUSE_D } from '../street.js';
import { signMaterial } from './step1/parts.js';
import { addKinds, fillChunk, nearSquare, oncoming } from './step1/town.js';
import { buildTruck } from './step1/truck.js';
import { snowfall } from './step1/snowfall.js';

const HAZE = 0xa9b3bf;

export default function step1(world) {
  const { scene } = world;
  for (const o of scene.children.filter((c) => c.isLight)) scene.remove(o);
  scene.remove(world.truck.group);
  for (const name of ['houses', 'lamps', 'cars']) world.layers.delete(name);

  scene.background = new THREE.Color(HAZE);
  scene.fog = new THREE.FogExp2(HAZE, 0.0042);
  world.lights = { sky: new THREE.HemisphereLight(0xdfe7f2, 0x7d838c, 2.35), soft: new THREE.DirectionalLight(0xe6ecf5, 0.75) };
  world.lights.soft.position.set(-2, 5, 4);
  scene.add(world.lights.sky, world.lights.soft);

  const flat = new THREE.MeshLambertMaterial({ vertexColors: true });
  // Хвоя: видна с двух сторон, а нормаль всегда смотрит наружу кроны, иначе ёлка рябит
  const needles = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  needles.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;');
  };
  world.mats = { flat, needles, sign: signMaterial() };

  world.setLayer('road', (plan) => buildRoad(plan).mesh(flat));
  world.setLayer('sidewalks', (plan) => buildSidewalks(plan).mesh(flat));

  const crowd = (world.crowd = new Crowd(scene, fillChunk));
  addKinds(crowd, flat, needles, world.mats.sign);
  world.updaters.push((sim) => crowd.update(sim));
  oncoming(world, crowd, flat);
  world.leftLimit = 0.35;   // слева теперь едут встречные

  world.truck = buildTruck({ needles });
  scene.add(world.truck.group);
  world.snow = snowfall(world);
}

// Асфальт в колеях, снежная каша между ними и у бордюра; края неровные
function buildRoad({ s0, s1, origin }) {
  const b = new Shape(origin), EDGE = 0xdde4eb, SLUSH = 0x8b939c, ROAD = 0x646b74;
  const bands = [[-ROAD_HALF, EDGE], [-4.0, SLUSH], [-3.5, ROAD], [-2.8, SLUSH], [-2.2, ROAD], [2.0, SLUSH], [2.6, ROAD], [3.5, SLUSH], [4.0, EDGE], [ROAD_HALF, 0]];
  const edge = (i, s) => {
    const d = bands[i][0];
    if (i === 0 || i === bands.length - 1) return d;
    return d + (Math.sin(s * 0.9 + i * 5) + Math.sin(s * 2.1 + i * 11) * 0.6 + Math.sin(s * 0.31 + i * 3)) * (i === 1 || i === 8 ? 0.1 : 0.045);
  };
  for (let s = s0; s < s1; s += 0.75) for (let i = 0; i < bands.length - 1; i++) {
    const t = s + 0.75;
    b.quad(b.point(s, edge(i, s), 0), b.point(s, edge(i + 1, s), 0), b.point(t, edge(i + 1, t), 0), b.point(t, edge(i, t), 0), bands[i][1]);
  }
  return b;
}

function buildSidewalks({ s0, s1, origin }) {
  const b = new Shape(origin), SNOW = 0xe6ecf2, KERB = 0x9aa1a8;
  const right = nearSquare((s0 + s1) / 2, 90) ? 70 : HOUSE_D;   // площадь уходит вглубь
  for (let s = s0; s < s1; s += 4) for (const [near, far] of [[ROAD_HALF, right], [-ROAD_HALF, -HOUSE_D]]) {
    const k = near + Math.sign(near) * 0.2;
    b.streetBox(s, s + 4, Math.min(near, k), Math.max(near, k), 0, 0.15, KERB);
    b.streetBox(s, s + 4, Math.min(k, far), Math.max(k, far), 0, 0.15, SNOW);
  }
  return b;
}

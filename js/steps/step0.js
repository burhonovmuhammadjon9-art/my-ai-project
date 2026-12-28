// Шаг 0. Честно простая версия: коробки, конусы, плоские цвета.
import * as THREE from 'three';
import { Builder } from '../build.js';
import { ROAD_HALF, HOUSE_D, LAMP_HEIGHT, heading } from '../street.js';

const FLOOR = 3, GROUND = 0.6, KERB = 0.15, HOUSE_DEPTH = 12;

export default function step0(world) {
  const { scene } = world;
  scene.background = new THREE.Color(0x8fc7ef);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc3ccd6, 2.35));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(-3, 6, 4);
  scene.add(sun);

  const flat = new THREE.MeshLambertMaterial({ vertexColors: true });
  // Разметка лежит на асфальте: сдвиг глубины, чтобы вдали не мерцала
  const paint = new THREE.MeshLambertMaterial({
    vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });

  world.setLayer('road', (plan) => buildRoad(plan).mesh(flat));
  world.setLayer('marks', (plan) => buildMarks(plan).mesh(paint));
  world.setLayer('sidewalks', (plan) => buildSidewalks(plan).mesh(flat));
  world.setLayer('houses', (plan) => buildHouses(plan).mesh(flat));
  world.setLayer('lamps', (plan) => buildLamps(plan).mesh(flat));
  world.setLayer('cars', (plan) => buildCars(plan).mesh(flat));

  world.truck = buildTruck(flat);
  scene.add(world.truck.group);
}

function buildRoad({ s0, s1, origin }) {
  return new Builder(origin).strip(s0, s1, -ROAD_HALF, ROAD_HALF, 0, 0x7d838a);
}

function buildMarks({ s0, s1, origin }) {
  const b = new Builder(origin);
  for (let s = s0; s < s1; s += 8) b.strip(s, s + 3, -0.09, 0.09, 0.01, 0xffffff, 1.5);
  return b;
}

function buildSidewalks({ s0, s1, origin }) {
  const b = new Builder(origin);
  for (let s = s0; s < s1; s += 4) {
    b.streetBox(s, s + 4, ROAD_HALF, HOUSE_D, 0, KERB, 0xffffff);
    b.streetBox(s, s + 4, -HOUSE_D, -ROAD_HALF, 0, KERB, 0xffffff);
  }
  return b;
}

function buildHouses({ houses, origin }) {
  const b = new Builder(origin);
  for (const { side, s1, s2, floors, color } of houses) {
    const near = side * HOUSE_D, far = side * (HOUSE_D + HOUSE_DEPTH);
    b.streetBox(s1, s2, Math.min(near, far), Math.max(near, far), 0, GROUND + floors * FLOOR + 0.6, color);

    // Прямоугольники на фасаде: u - доля ширины дома
    const lift = side * (HOUSE_D - 0.03);
    const A = b.point(s1, lift, 0), B = b.point(s2, lift, 0);
    const at = (u, y) => A.clone().lerp(B, u).setY(y);
    const panel = (u1, u2, y1, y2, hex) => {
      if (side > 0) [u1, u2] = [u2, u1];
      b.quad(at(u1, y1), at(u2, y1), at(u2, y2), at(u1, y2), hex);
    };
    const width = s2 - s1, cols = Math.floor(width / 2.7), door = Math.floor(cols / 2);
    for (let c = 0; c < cols; c++) {
      const u = (c + 0.5) / cols, w = 0.62 / width;
      for (let f = 0; f < floors; f++) {
        const y = GROUND + f * FLOOR;
        if (f === 0 && c === door) panel(u - w, u + w, KERB, 2.6, 0x5a4136);
        else panel(u - w, u + w, y + 0.8, y + 2.4, 0x4a6076);
      }
    }
  }
  return b;
}

function buildLamps({ lamps, origin }) {
  const b = new Builder(origin), pole = 0x3b4650;
  for (const { side, s } of lamps) {
    const matrix = b.frame(s, side * (ROAD_HALF + 0.5), heading(s));
    const o = { matrix };
    b.box(-0.14, 0.14, 0, 0.7, -0.14, 0.14, pole, o);
    b.box(-0.06, 0.06, 0.7, LAMP_HEIGHT - 0.1, -0.06, 0.06, pole, o);
    // Кронштейн и плафон смотрят на дорогу
    const [a, c] = side > 0 ? [-1.3, 0.06] : [-0.06, 1.3];
    b.box(a, c, LAMP_HEIGHT - 0.1, LAMP_HEIGHT, -0.05, 0.05, pole, o);
    const x = -side * 1.05;
    b.box(x - 0.3, x + 0.3, LAMP_HEIGHT - 0.28, LAMP_HEIGHT - 0.1, -0.15, 0.15, 0xfff0b8, o);
  }
  return b;
}

function buildCars({ cars, origin }) {
  const b = new Builder(origin);
  for (const { side, s, d, color } of cars) {
    // Слева машины стоят носом навстречу
    const o = { matrix: b.frame(s, d, heading(s) + (side < 0 ? Math.PI : 0)) };
    b.box(-0.87, 0.87, 0.3, 0.85, -2.1, 2.1, color, o);
    b.box(-0.8, 0.8, 0.85, 1.4, -0.85, 1.5, 0x44566a, { ...o, top: { x: 0.14, front: 0.45, back: 0.3 } });
    b.box(-0.68, 0.68, 1.4, 1.46, -0.42, 1.22, color, o);
    for (const x of [-0.6, 0.6]) {
      b.box(x - 0.16, x + 0.16, 0.6, 0.75, 2.1, 2.12, 0xb3261e, o);
      b.box(x - 0.16, x + 0.16, 0.6, 0.75, -2.12, -2.1, 0xfff6d8, o);
    }
    for (const z of [-1.3, 1.3]) {
      b.cylinderX(-0.875, -0.65, 0.31, z, 0.31, 0x24282c, { ...o, sides: 12 });
      b.cylinderX(0.65, 0.875, 0.31, z, 0.31, 0x24282c, { ...o, sides: 12 });
    }
  }
  return b;
}

// Пикап: 4,9 м в длину (z от -2,45 до 2,45, нос в -z), 2 м в ширину (по крыльям)
function buildTruck(material) {
  const RED = 0xd3221c, DARK = 0x24282c, CHROME = 0xe3e7ea, GLASS = 0x9fc4d8, WOOD = 0x9a6b42, CREAM = 0xfff3cf;
  const group = new THREE.Group(), body = new THREE.Group(), wheels = [], frontWheels = [];
  group.name = 'truck';
  const b = new Builder();

  b.box(-0.7, 0.7, 0.36, 0.6, -2.25, 2.3, DARK);                       // рама
  // Кузов: пол, борта, задний борт с рамкой
  b.box(-0.73, 0.73, 0.61, 0.7, 0.46, 2.29, WOOD);
  b.box(-0.8, -0.72, 0.6, 1.16, 0.42, 2.34, RED);
  b.box(0.72, 0.8, 0.6, 1.16, 0.42, 2.34, RED);
  b.box(-0.72, 0.72, 0.6, 1.16, 0.42, 0.48, RED);
  b.box(-0.72, 0.72, 0.58, 1.16, 2.27, 2.34, RED);
  b.box(-0.58, 0.58, 0.7, 1.04, 2.34, 2.36, 0xb31812);
  b.box(-0.84, 0.84, 1.16, 1.21, 0.42, 0.5, RED);
  b.box(-0.84, -0.7, 1.16, 1.21, 0.42, 2.36, RED);
  b.box(0.7, 0.84, 1.16, 1.21, 0.42, 2.36, RED);
  // Кабина
  b.box(-0.84, 0.84, 0.5, 1.2, -1.0, 0.38, RED);
  b.box(-0.8, 0.8, 1.2, 1.68, -0.92, 0.36, RED, { top: { x: 0.1, front: 0.24, back: 0.08 } });
  b.box(-0.72, 0.72, 1.68, 1.78, -0.7, 0.3, RED, { top: { x: 0.1, front: 0.12, back: 0.1 } });
  // Стёкла чуть выступают из стенок кабины и повторяют их наклон
  b.box(-0.56, 0.56, 1.27, 1.6, 0.3, 0.375, GLASS, { top: { x: 0.05, front: -0.055, back: 0.055 } });
  b.box(-0.68, 0.68, 1.26, 1.62, -0.92, -0.6, GLASS, { top: { x: 0.08, front: 0.18, back: 0 } });
  b.box(-0.81, 0.81, 1.27, 1.61, -0.62, 0.2, GLASS, { top: { x: 0.075, front: 0.12, back: 0.03 } });
  // Капот, решётка, фары
  b.box(-0.6, 0.6, 0.55, 1.18, -2.28, -1.0, RED, { top: { x: 0.1, front: 0.12, back: 0 } });
  b.box(-0.46, 0.46, 0.6, 1.0, -2.33, -2.2, CHROME);
  for (const x of [-0.76, 0.76]) b.box(x - 0.13, x + 0.13, 0.76, 1.0, -2.3, -2.1, CREAM);
  // Крылья: полукруглые, по ним и считается ширина 2 м
  for (const side of [-1, 1]) {
    const [x1, x2] = side < 0 ? [-1, -0.58] : [0.58, 1];
    b.box(x1, x2, 0.5, 0.74, -2.2, -1.9, RED);
    for (const z of [-1.5, 1.4]) {
      b.cylinderX(x1, x2, 0.5, z, 0.54, RED, { start: 0, sweep: Math.PI, sides: 14 });
    }
    const [r1, r2] = side < 0 ? [-0.98, -0.8] : [0.8, 0.98];
    b.box(r1, r2, 0.4, 0.5, -1.0, 0.9, DARK);                          // подножка
    b.box(side * 0.9 - 0.09, side * 0.9 + 0.09, 1.24, 1.42, -0.72, -0.68, CHROME);  // зеркало
    b.box(side * 0.86 - 0.08, side * 0.86 + 0.08, 0.72, 0.92, 2.1, 2.38, 0xff4b2e); // задний фонарь
  }
  // Бамперы: по ним длина 4,9 м
  b.box(-0.95, 0.95, 0.38, 0.54, -2.45, -2.33, CHROME);
  b.box(-0.95, 0.95, 0.38, 0.54, 2.33, 2.45, CHROME);
  b.box(-0.2, 0.2, 0.56, 0.68, 2.36, 2.39, 0xf5f5ee);                  // номер, пустой

  // Ёлка: стоит в кузове, верхушка на 3 м при кабине 1,78
  b.box(-0.22, 0.22, 0.7, 0.86, 1.18, 1.62, WOOD);
  b.box(-0.06, 0.06, 0.86, 1.2, 1.34, 1.46, 0x6b4a2f);
  b.cone(0, 1.05, 1.4, 0.64, 0.95, 0x1f6b3a);
  b.cone(0, 1.55, 1.4, 0.5, 0.8, 0x26794a);
  b.cone(0, 2.05, 1.4, 0.35, 0.72, 0x2f8a55);
  b.cone(0, 2.68, 1.4, 0.09, 0.3, 0xffd23f, 5);

  body.add(b.mesh(material));
  group.add(body);

  for (const z of [-1.5, 1.4]) {
    for (const side of [-1, 1]) {
      const w = new Builder();
      w.cylinderX(-0.12, 0.12, 0, 0, 0.38, DARK, { sides: 16 });
      w.cylinderX(-0.13, 0.13, 0, 0, 0.2, CHROME, { sides: 6 });
      const spin = w.mesh(material), pivot = new THREE.Group();
      pivot.position.set(side * 0.84, 0.38, z);
      pivot.add(spin);
      group.add(pivot);
      wheels.push(spin);
      if (z < 0) frontWheels.push(pivot);
    }
  }
  return { group, body, wheels, frontWheels };
}

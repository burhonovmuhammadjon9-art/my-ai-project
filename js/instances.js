// Толпа копий: на каждый вид детали один InstancedMesh на всю улицу.
// Кусок улицы заполняется один раз (список матриц), при въезде в следующий кусок
// списки видимых кусков склеиваются в общий буфер, ближние первыми.
import * as THREE from 'three';
import { CHUNK, chunkRange, forward, planChunk } from './street.js';
import { LITE } from './lite.js';

const WHITE = new THREE.Color(1, 1, 1);

export class Crowd {
  constructor(scene, fill) {
    this.scene = scene;
    this.fill = fill;          // (план куска, put) => {}
    this.kinds = new Map();
    this.chunks = new Map();
    this.key = '';
    this.range = null;         // своя функция видимых кусков вместо обычной
  }

  // far - упрощённая геометрия для кусков дальше farFrom метров; far: null - вдали не рисовать
  add(name, geometry, material, { far, farFrom = 130 } = {}) {
    if (LITE) {   // слабой видеокарте упрощённые детали ближе, а мелочь вдали не нужна
      if (far === undefined && /^(goods|signIron|pipe|chimney|boughSnow|miniRestLight)/.test(name)) { far = null; farFrom = 100; }
      farFrom = Math.min(farFrom, far ? 38 : 145);
    }
    const make = (g) => ({ geometry: g, material, mesh: null, capacity: 0 });
    this.kinds.set(name, { near: make(geometry), far: far ? make(far) : far, farFrom });
  }

  // Меш вида, чтобы следующие шаги могли поменять материал
  material(name, material) {
    const k = this.kinds.get(name);
    for (const part of [k.near, k.far]) if (part) { part.material = material; if (part.mesh) part.mesh.material = material; }
  }

  update(sim) {
    const [first, last] = (this.range ?? chunkRange)(sim.s), cut = LITE && !this.range;
    const key = `${first}:${last}:${sim.origin}:${cut ? Math.floor(sim.s / 8) : ''}`;
    if (key === this.key) return;
    this.key = key;
    for (const i of this.chunks.keys()) if (i < first || i > last) this.chunks.delete(i);
    for (let i = first; i <= last; i++) {
      if (this.chunks.has(i)) continue;
      const lists = new Map(), plan = planChunk(i);
      this.fill(plan, (name, matrix, color = WHITE) => {
        let l = lists.get(name);
        if (!l) lists.set(name, (l = { m: [], c: [] }));
        for (let k = 0; k < 16; k++) l.m.push(matrix.elements[k]);
        l.c.push(color.r, color.g, color.b);
      });
      for (const l of lists.values()) { l.m = new Float32Array(l.m); l.c = new Float32Array(l.c); }
      this.chunks.set(i, { origin: plan.origin, lists });
    }
    const here = Math.floor(sim.s / CHUNK);
    if (cut) return this.packByDistance(sim, first, last);
    for (const [name, kind] of this.kinds) {
      const near = [], far = [];
      for (let i = first; i <= last; i++) {
        const c = this.chunks.get(i), l = c.lists.get(name);
        if (!l) continue;
        const isFar = kind.far !== undefined && (i - here) * CHUNK > kind.farFrom;
        (isFar ? far : near).push([l, -(c.origin - sim.origin)]);
      }
      this.pack(name, kind.near, near);
      if (kind.far) this.pack(name + ':far', kind.far, far);
    }
  }

  // Облегчённый режим: каждая деталь по своему расстоянию. То, что позади камеры, не рисуем,
  // подробная форма только рядом. Пересчёт раз в 8 метров
  packByDistance(sim, first, last) {
    const eye = -(forward(sim.s - 9) - sim.origin), out = [[], []];
    for (const [name, kind] of this.kinds) {
      out[0].length = out[1].length = 0;
      for (let i = first; i <= last; i++) {
        const c = this.chunks.get(i), l = c.lists.get(name), dz = -(c.origin - sim.origin);
        if (!l) continue;
        for (let k = 0; k < l.c.length / 3; k++) {
          const ahead = eye - (l.m[k * 16 + 14] + dz);
          if (ahead < -14) continue;
          out[kind.far !== undefined && ahead > kind.farFrom ? 1 : 0].push(l, k, dz);
        }
      }
      this.pick(name, kind.near, out[0]);
      if (kind.far) this.pick(name + ':far', kind.far, out[1]);
    }
  }

  pick(name, part, list) {
    const mesh = this.room(name, part, list.length / 3);
    if (!mesh) return;
    const m = mesh.instanceMatrix.array, c = mesh.instanceColor.array;
    let n = 0;
    for (let i = 0; i < list.length; i += 3, n++) {
      const l = list[i], k = list[i + 1];
      for (let j = 0; j < 16; j++) m[n * 16 + j] = l.m[k * 16 + j];
      m[n * 16 + 14] += list[i + 2];
      for (let j = 0; j < 3; j++) c[n * 3 + j] = l.c[k * 3 + j];
    }
    this.show(mesh, n);
  }

  show(mesh, n) {
    mesh.count = n;
    mesh.visible = n > 0;
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  }

  // Меш, в который поместится total копий
  room(name, part, total) {
    if (total > part.capacity) {
      if (part.mesh) { this.scene.remove(part.mesh); part.mesh.dispose(); }
      part.capacity = Math.ceil(total * 1.3) + 4;
      const mesh = (part.mesh = new THREE.InstancedMesh(part.geometry, part.material, part.capacity));
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(part.capacity * 3), 3);
      mesh.name = name;
      mesh.frustumCulled = false;
      // Ближнее раньше дальнего: дорогие пиксели не закрашиваются дважды
      if (LITE) mesh.renderOrder = /:far$/.test(name) ? 1 : /^(wall|gable|roof|win|belt|cornice)/.test(name) ? 0 : -1;
      this.scene.add(mesh);
    }
    return part.mesh;
  }

  pack(name, part, lists) {
    const mesh = this.room(name, part, lists.reduce((n, [l]) => n + l.c.length / 3, 0));
    if (!mesh) return;
    let n = 0;
    const m = mesh.instanceMatrix.array, c = mesh.instanceColor.array;
    for (const [l, dz] of lists) {
      m.set(l.m, n * 16);
      c.set(l.c, n * 3);
      for (let k = 0; k < l.m.length; k += 16) m[n * 16 + k + 14] += dz;
      n += l.c.length / 3;
    }
    this.show(mesh, n);
  }
}

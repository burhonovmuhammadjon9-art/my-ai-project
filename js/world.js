// Одна версия игры: своя сцена, свои материалы, свой свет.
// Версия N - это шаги 0..N, применённые по очереди к пустому миру.
// Поэтому новый шаг физически не может испортить предыдущие версии.
import * as THREE from 'three';
import { chunkRange, heading, place, planChunk } from './street.js';
import { CAMERA, TRUCK_LENGTH } from './sim.js';
import { STEPS } from './steps/index.js';
import { Gauge } from './gauge.js';
import { LITE, thinWorld } from './lite.js';

const target = new THREE.Vector3();

export class World {
  // later: материалы сначала скомпилировать в фоне, а finish() вызвать потом
  constructor(step, renderer, later = false) {
    this.step = step;
    this.renderer = renderer;    // нужен шагам, которые рисуют текстуры при загрузке
    this.ready = [];             // () => {}: выполнить, когда применены все шаги
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.3, 800);
    this.layers = new Map();     // имя -> (план куска) => Object3D
    this.chunks = new Map();
    this.updaters = [];          // (sim, dt, world) => {}: анимация, добавленная шагами
    this.leftLimit = 3;          // насколько далеко влево от осевой пускать пикап
    this.truck = null;           // { group, body, wheels, frontWheels }
    // Как показать кадр. Шаг может заменить, например, на цепочку эффектов
    this.draw = (renderer) => renderer.render(this.scene, this.camera);
    // Настройки общего renderer, нужные этой версии
    this.look = { toneMapping: THREE.NoToneMapping, toneMappingExposure: 1, shadows: false };
    this.resizers = [];          // (ширина, высота, pixelRatio) => {}
    for (let i = 0; i <= step; i++) STEPS[i](this);
    if (LITE) thinWorld(this);
    if (!later) this.finish();
  }

  finish() {
    for (const f of this.ready) f();
    this.gauge = new Gauge(this, this.step);
  }

  // Слой улицы: то, что строится для каждого куска. То же имя - замена слоя
  setLayer(name, build) { this.layers.set(name, build); }

  resize(w, h, ratio) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    for (const f of this.resizers) f(w, h, ratio);
    this.gauge?.resize(w, h, ratio);
  }

  update(sim, dt) {
    this.updateChunks(sim);

    const { group, body, wheels, frontWheels } = this.truck;
    const h = heading(sim.s);
    place(group.position, sim.s, sim.d, 0, sim.origin);
    group.rotation.y = -h - sim.yaw;
    body.rotation.x = Math.max(-0.03, Math.min(0.03, sim.accel * 0.004));
    body.rotation.z = Math.max(-0.03, Math.min(0.03, sim.yaw * 0.15));
    for (const w of wheels) w.rotation.x = -sim.wheel % (Math.PI * 2);
    for (const w of frontWheels) w.rotation.y = -sim.yaw * 1.5;

    const back = sim.s - TRUCK_LENGTH / 2 - CAMERA.back;
    place(this.camera.position, back, sim.camD, CAMERA.height, sim.origin);
    this.camera.lookAt(place(target, sim.s + 6, sim.camD, 1.45, sim.origin));

    for (const f of this.updaters) f(sim, dt, this);
    this.gauge?.update(sim);     // при съёмке окружения прибора ещё нет
  }

  updateChunks(sim) {
    const [first, last] = chunkRange(sim.s);
    for (const [i, c] of this.chunks) {
      if (i >= first && i <= last) continue;
      this.scene.remove(c.group);
      c.group.traverse((o) => o.geometry?.dispose());
      this.chunks.delete(i);
    }
    for (let i = first; i <= last; i++) {
      let c = this.chunks.get(i);
      if (!c) {
        const plan = planChunk(i), group = new THREE.Group();
        for (const [name, build] of this.layers) {
          const o = build(plan);
          o.name = name;
          if (LITE) o.renderOrder = 2;   // дорогу последней: закрытое машинами не считаем
          group.add(o);
        }
        this.chunks.set(i, (c = { plan, group }));
        this.scene.add(group);
      }
      c.group.position.z = -(c.plan.origin - sim.origin);
    }
  }

  render(renderer) {
    renderer.toneMapping = this.look.toneMapping;
    renderer.toneMappingExposure = this.look.toneMappingExposure;
    renderer.shadowMap.enabled = this.look.shadows;
    this.draw(renderer);
    this.gauge.render(renderer);
  }
}

// Маленькая карта окружения, снятая с этой же улицы. Фонари и гирлянды повторяются
// каждые 24 метра, поэтому снимаем 8 карт через 3 метра и плавно идём по ним:
// в хроме и лаке проплывает настоящая улица, а новых кадров для этого не нужно.
import * as THREE from 'three';
import { LITE } from '../../lite.js';
import { heading, place } from '../../street.js';
import { Sim } from '../../sim.js';

const SHOTS = 8, PERIOD = 24, FROM = 192, SIZE = LITE ? 128 : 256;

export class StreetEnvironment {
  constructor(renderer) {
    this.renderer = renderer;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    // Пока улица не снята, стоит серая заглушка того же размера
    const grey = new THREE.Scene(); grey.background = new THREE.Color(0x8a939e);
    this.first = this.pmrem.fromScene(grey, 0, 0.1, 10, { size: SIZE }).texture;
    this.shots = [];
    this.live = false;    // пока идёт съёмка, отражения не двигаем
    this.next = { value: this.first };
    this.mix = { value: 0 };
    this.flowing = [];    // материалы пикапа: отражения едут
  }

  capture(world) {
    const sim = new Sim(), hidden = [world.truck.group, ...world.scene.children.filter((o) => o.isPoints || o.name.startsWith('oncoming'))];
    const seen = hidden.map((o) => o.visible), was = this.renderer.toneMapping, position = new THREE.Vector3();
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.live = false;
    world.crowd.range = (s) => [Math.floor(s / 48) - 1, Math.floor(s / 48) + 1];   // снимаем только ближние дома
    for (let i = 0; i < SHOTS; i++) {
      sim.s = FROM + (i * PERIOD) / SHOTS;
      world.update(sim, 0);
      hidden.forEach((o) => { o.visible = false; });
      place(position, sim.s, sim.d, 1.15, sim.origin);
      this.shots[i]?.dispose();
      this.shots[i] = this.pmrem.fromScene(world.scene, 0, 0.3, 200, { size: SIZE, position });
      if (LITE) this.renderer.getContext().finish();   // короткими порциями, иначе Windows сбросит видеокарту
    }
    hidden.forEach((o, i) => { o.visible = seen[i]; });
    this.renderer.toneMapping = was;
    this.live = true;
    world.crowd.range = null;
    world.crowd.key = '';
    world.scene.traverse((o) => { if (o.material?.envMap) o.material.envMap = this.shots[0].texture; });
  }

  update(sim) {
    if (!this.live) return;
    const f = ((((sim.s % PERIOD) + PERIOD) % PERIOD) / PERIOD) * SHOTS, i = Math.floor(f) % SHOTS;
    this.next.value = this.shots[(i + 1) % SHOTS].texture;
    this.mix.value = f - Math.floor(f);
    // Снимок сделан при одном курсе улицы, машина сейчас едет другим
    const turn = heading(FROM + PERIOD / 2) - heading(sim.s) - sim.yaw;
    for (const m of this.flowing) { m.envMap = this.shots[i].texture; m.envMapRotation.y = turn; }
  }
}

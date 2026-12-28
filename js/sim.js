// Движение пикапа. Одно на все версии игры, графики здесь нет.
import { curvature, forward } from './street.js';

export const TRUCK_LENGTH = 4.9;
export const CAMERA = { back: 6.5, height: 2.4, fov: 58 };   // back - от заднего бампера

const CRUISE = 70 / 3.6, MAX = 120 / 3.6;
const LANE = 2.3;          // своё место в правой полосе
const LIMIT = 3;           // дальше вбок стоят припаркованные машины
const ORIGIN_STEP = 4000;  // как часто переносить начало координат

const approach = (v, target, step) => v + Math.max(-step, Math.min(step, target - v));

export class Sim {
  s = 0;                   // пройденные метры, центр пикапа
  d = LANE;                // вбок от осевой
  speed = CRUISE;          // м/с
  sideSpeed = 0;
  accel = 0;               // сглаженное ускорение, для наклона кузова
  yaw = 0;                 // поворот пикапа относительно улицы, плюс - вправо
  wheel = 0;               // угол качения колёс
  camD = LANE;
  origin = 0;
  leftLimit = LIMIT;       // текущая граница слева, плавно идёт к leftTarget
  leftTarget = LIMIT;
  time = 0;
  needle = CRUISE * 3.6;   // показание стрелки спидометра, км/ч: догоняет скорость
  needleSpeed = 0;

  get kmh() { return this.speed * 3.6; }

  update(dt, keys) {
    // Мелкие шаги: поведение не зависит от частоты кадров
    const n = Math.ceil(dt / 0.01);
    for (let i = 0; i < n; i++) this.step(dt / n, keys);
    this.origin = forward(Math.floor(this.s / ORIGIN_STEP) * ORIGIN_STEP);
  }

  step(dt, keys) {
    const before = this.speed;
    if (keys.down) this.speed = approach(this.speed, 0, 10 * dt);
    else if (keys.up) this.speed = approach(this.speed, MAX, 5 * dt);
    else this.speed = approach(this.speed, CRUISE, 4 * dt);
    this.accel += ((this.speed - before) / dt - this.accel) * (1 - Math.exp(-6 * dt));

    // Стрелка на пружине без перелёта: на газу отстаёт чуть-чуть, на тормозе падает мягче
    const spring = this.needle > this.kmh ? 6 : 6.5;
    this.needleSpeed += ((this.kmh - this.needle) * spring * spring - 2 * spring * this.needleSpeed) * dt;
    this.needle += this.needleSpeed * dt;

    const steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    let want = steer ? steer * 3.6 : Math.max(-2.5, Math.min(2.5, (LANE - this.d) * 1.6));
    want *= Math.min(1, this.speed / 8);
    this.leftLimit = approach(this.leftLimit, this.leftTarget, 3 * dt);
    want = Math.max((-this.leftLimit - this.d) * 4, Math.min((LIMIT - this.d) * 4, want));
    this.sideSpeed += (want - this.sideSpeed) * (1 - Math.exp(-7 * dt));
    this.sideSpeed = Math.max(-this.speed * 0.45, Math.min(this.speed * 0.45, this.sideSpeed));
    this.d = Math.max(-this.leftLimit, Math.min(LIMIT, this.d + this.sideSpeed * dt));
    this.yaw = this.speed > 0.01 ? Math.asin(this.sideSpeed / this.speed) : 0;

    // Скорость на спидометре - по земле; вдоль осевой на повороте она чуть другая
    this.s += (this.speed * Math.cos(this.yaw) * dt) / (1 - curvature(this.s) * this.d);
    this.wheel += (this.speed * dt) / 0.38;
    this.camD += (this.d - this.camD) * (1 - Math.exp(-7 * dt));
    this.time += dt;
  }
}

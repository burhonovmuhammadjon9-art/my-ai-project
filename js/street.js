// Улица: формула осевой линии и план того, что вдоль неё стоит.
// Координаты улицы: s - метры вдоль осевой, d - вбок от неё (плюс - вправо), y - вверх.
// Координаты сцены: вперёд это -z, вправо +x.

import { LITE } from './lite.js';

export const ROAD_HALF = 6;        // дорога 12 м
export const HOUSE_D = 9.5;        // фасады домов
export const LAMP_STEP = 24;
export const LAMP_HEIGHT = 5.3;
export const CHUNK = 48;           // улица строится кусками; кратно шагу фонарей
// Какие куски сейчас нужны: чуть позади и до дальнего конца видимой улицы
export const chunkRange = (s) => [Math.floor((s - 20) / CHUNK), Math.floor((s + (LITE ? 260 : 430)) / CHUNK)];
export const PARKED_D = 5;         // ось ряда припаркованных машин

const WAVE = 400;
export const AMP = 15, K = (2 * Math.PI) / WAVE;

// Смещение осевой вбок
export const offset = (s) => AMP * Math.sin(K * s);
const slope = (s) => AMP * K * Math.cos(K * s);
// Курс: угол поворота вправо от направления -z
export const heading = (s) => Math.asin(slope(s));
export const curvature = (s) => (-AMP * K * K * Math.sin(K * s)) / Math.cos(heading(s));

// s - это настоящие пройденные метры (длина по дуге), поэтому продвижение вперёд
// чуть меньше s: интеграл от sqrt(1 - slope^2). Он периодичен, хватает таблицы на полволны.
const HALF = WAVE / 2, N = 800, H = HALF / N;
const table = new Float64Array(N + 1);
const fwd = (s) => Math.sqrt(1 - slope(s) ** 2);
for (let i = 0; i < N; i++) {
  const a = i * H;
  table[i + 1] = table[i] + (H / 6) * (fwd(a) + 4 * fwd(a + H / 2) + fwd(a + H));
}
export function forward(s) {
  const n = Math.floor(s / HALF);
  const f = (s - n * HALF) / H;
  const i = Math.min(N - 1, Math.floor(f));
  return n * table[N] + table[i] + (table[i + 1] - table[i]) * (f - i);
}

// Точка улицы в сцене. origin - значение forward(), принятое за z = 0:
// начало координат двигается за машиной, чтобы на больших s не терялась точность.
export function place(target, s, d, y, origin) {
  const h = heading(s);
  return target.set(offset(s) + d * Math.cos(h), y, -(forward(s) - origin) + d * Math.sin(h));
}

// Генератор случайных чисел с зерном: улица одинакова во всех версиях игры
export function random(seed) {
  let a = Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HOUSE_COLORS = [0xd9a066, 0xc97b5a, 0xe3c48d, 0x8fa9b8, 0xb98a78, 0xa9b48e, 0xd8b0a0, 0x9a8fb0];
const CAR_COLORS = [0x3f6fa8, 0xe8e4da, 0x4c5a63, 0x5f8f6b, 0xd9a441, 0x7fb0c9];

// План куска улицы номер index. Только данные, без графики:
// любой шаг может нарисовать те же дома, фонари и машины по-своему.
export function planChunk(index) {
  const rnd = random(index);
  const s0 = index * CHUNK;
  const houses = [], lamps = [], cars = [];
  for (const side of [-1, 1]) {
    // 3-4 дома вплотную друг к другу, ровно на длину куска
    const n = rnd() < 0.5 ? 3 : 4;
    const w = Array.from({ length: n }, () => 1 + rnd() * 0.5);
    const sum = w.reduce((a, b) => a + b);
    let s = s0, prev = -1;
    for (let i = 0; i < n; i++) {
      const s2 = i === n - 1 ? s0 + CHUNK : s + (w[i] / sum) * CHUNK;
      let c = Math.floor(rnd() * HOUSE_COLORS.length);
      if (c === prev) c = (c + 1) % HOUSE_COLORS.length;
      prev = c;
      houses.push({ side, s1: s, s2, floors: 4 + Math.floor(rnd() * 4), color: HOUSE_COLORS[c] });
      s = s2;
    }
    for (let k = 0; k < CHUNK / LAMP_STEP; k++) lamps.push({ side, s: s0 + k * LAMP_STEP });
    for (let k = 0; k < 6; k++) {
      if (rnd() < 0.45) {
        cars.push({
          side, s: s0 + (k + 0.5) * 8 + (rnd() - 0.5) * 2, d: side * PARKED_D,
          color: CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)],
        });
      }
    }
  }
  return { index, s0, s1: s0 + CHUNK, origin: forward(s0), houses, lamps, cars };
}

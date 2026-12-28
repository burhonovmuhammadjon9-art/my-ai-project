// Запуск: ввод, цикл кадров, переключение версий шторкой.
import * as THREE from 'three';
import { Sim } from './sim.js';
import { World } from './world.js';
import { STEPS } from './steps/index.js';
import { LITE, GPU, TOUCH } from './lite.js';
import { Sound } from './sound.js';
import { prepareTextures } from './steps/step2/textures.js';

const WIPE = 0.8;   // секунд на проезд белой линии

const renderer = new THREE.WebGLRenderer({ antialias: !LITE, powerPreference: 'high-performance' });
document.body.prepend(renderer.domElement);
const $ = (id) => document.getElementById(id);
const noteEl = $('note'), lineEl = $('wipe'), statsEl = $('stats');

const sim = new Sim(), sound = new Sound();
const keys = { up: false, down: false, left: false, right: false };
const worlds = new Map();
let width = 1, height = 1;
let quality = 1;      // доля разрешения; снижается сама, если видеокарта не успевает

// Шаги, которых ещё нет, показывают последнюю готовую версию
function getWorld(n) {
  const i = Math.min(n, STEPS.length - 1);
  if (!worlds.has(i)) {
    const w = new World(i, renderer);
    w.resize(width, height, renderer.getPixelRatio());
    worlds.set(i, w);
  }
  return worlds.get(i);
}

function resize() {
  width = Math.max(1, innerWidth); height = Math.max(1, innerHeight);
  // В облегчённом режиме кадр не больше 520 тысяч точек, браузер растягивает его на весь экран
  const full = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio((LITE ? Math.min(full, Math.sqrt(5.2e5 / (width * height))) : full) * quality);
  renderer.setSize(width, height);
  for (const w of worlds.values()) w.resize(width, height, renderer.getPixelRatio());
}
addEventListener('resize', resize);
resize();

let step = 0, current = getWorld(0);
let wipe = null;      // { world, step, t }
let queued = null;    // цифра, нажатая во время шторки
let building = false; // номер версии, которая сейчас собирается

function goTo(n) {
  if (wipe || building !== false) { queued = n; return; }
  if (n === step) return;
  if (!worlds.has(Math.min(n, STEPS.length - 1))) {
    building = n;
    note(`Готовлю шаг ${n}, подождите`, true);
    build(Math.min(n, STEPS.length - 1)).then(() => {
      building = false; hush(); goTo(n);
      if (!sound.ctx) note(TOUCH ? 'Коснитесь экрана, чтобы включить звук' : 'Нажмите на экран: будет звук. Стрелки: ехать. 0-6: шаги. M: звук', false, 6000);
    });
    return;
  }
  const world = getWorld(n);
  warm(world);
  wipe = { world, step: n, t: -1 };
  if (n >= STEPS.length) note(`Шаг ${n} ещё не сделан, пока выглядит как шаг ${STEPS.length - 1}`);
}

// Собрать версию небольшими порциями. Слабая видеокарта, занятая одной работой дольше пары
// секунд, сбрасывается системой, и все нарисованные текстуры пропадают
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function build(i) {
  await pause(80);
  if (i >= 2) await prepareTextures(renderer);
  const w = new World(i, renderer, true), linear = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  w.resize(width, height, renderer.getPixelRatio());
  w.update(sim, 0);
  for (const target of i < 2 ? [null] : i < 4 ? [linear, null] : [linear]) {
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setRenderTarget(target);
    const done = renderer.compileAsync(w.scene, w.camera);
    renderer.setRenderTarget(null);
    await done;
  }
  linear.dispose();
  await pause(30);
  w.finish();
  w.resize(width, height, renderer.getPixelRatio());
  worlds.set(i, w);
  await pause(30);
}

// Пробный кадр в один пиксель: шейдеры и сетки готовы до старта, шторка не дёрнется
function warm(world) {
  world.update(sim, 0);
  drawPart(world, 0, 1 / renderer.getPixelRatio());
  current.render(renderer);
}

// Остальные версии собираются сразу после запуска, по одной
function preload(i) {
  if (i >= STEPS.length) { ready = true; return; }
  if (!worlds.has(i)) warm(getWorld(i));
  setTimeout(preload, 60, i + 1);
}

let noteTimer;
const hush = () => noteEl.classList.remove('on');
function note(text, stay = false, ms = 2200) {
  noteEl.textContent = text;
  noteEl.classList.add('on');
  clearTimeout(noteTimer);
  if (!stay) noteTimer = setTimeout(hush, ms);
}

const ARROWS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
addEventListener('keydown', (e) => {
  if (ARROWS[e.code]) { keys[ARROWS[e.code]] = true; e.preventDefault(); return; }
  if (e.code === 'KeyF' && !e.repeat) { statsEl.hidden = !statsEl.hidden; return; }
  if (e.code === 'KeyM' && !e.repeat) { note(sound.next()); return; }
  const digit = /^(?:Digit|Numpad)([0-6])$/.exec(e.code);
  if (digit && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) goTo(Number(digit[1]));
});
addEventListener('keyup', (e) => { if (ARROWS[e.code]) keys[ARROWS[e.code]] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

// Звук включается с первой клавишей или касанием, в свёрнутой вкладке молчит
for (const type of ['keydown', 'pointerdown', 'pointerup']) addEventListener(type, () => sound.unlock());
document.addEventListener('visibilitychange', () => { if (document.hidden) sound.ctx?.suspend(); else if (sound.ctx) sound.unlock(); });

// Кнопки на экране для телефона и планшета
if (TOUCH) {
  $('touch').hidden = false;
  for (const b of document.querySelectorAll('#touch [data-key]')) {
    const set = (on) => (e) => { e.preventDefault(); keys[b.dataset.key] = on; b.classList.toggle('on', on); };
    b.addEventListener('pointerdown', set(true));
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, set(false));
  }
  for (const b of document.querySelectorAll('#touch [data-step]')) b.addEventListener('click', () => goTo(Number(b.dataset.step)));
  $('mute').addEventListener('click', () => note(sound.next()));
  $('touch').addEventListener('contextmenu', (e) => e.preventDefault());
}

// Нарисовать вертикальную полосу кадра [x, x + w)
function drawPart(world, x, w) {
  if (w <= 0) return;
  renderer.setScissorTest(true);
  renderer.setScissor(x, 0, w, height);
  world.render(renderer);
  renderer.setScissorTest(false);
}

// Плавность важнее резкости: если кадры в среднем дольше нормы, разрешение падает на ступеньку.
// Не помогло - значит, дело не в точках: возвращаем ступеньку и больше не трогаем
const NORM = LITE ? 0.03 : 0.022, FLOOR = LITE ? 0.5 : 0.6;
let ready = LITE, slow = [], rest = 0, tried = null, settled = null;
function pace(real) {
  if (settled !== step) { settled = step; tried = null; rest = 1.5; slow.length = 0; }
  if (!ready || wipe || building !== false || real > 1) { rest = 1; slow.length = 0; return; }
  if ((rest -= real) > 0) return;       // первые кадры после смены версии неровные
  slow.push(real);
  const total = slow.reduce((a, b) => a + b);
  if (slow.length < 50 && !(total > 2 && slow.length > 5)) return;
  const mean = total / slow.length;
  slow.length = 0;
  if (tried === 'stop') return;
  if (tried && mean > tried.mean * 0.94) { quality = tried.quality; tried = 'stop'; resize(); return; }
  if (mean <= NORM || quality <= FLOOR) { tried = null; return; }
  tried = { mean, quality };
  quality = Math.max(FLOOR, quality * (LITE ? 0.8 : 0.85));
  resize();
}

// Клавиша F: кадры в секунду, размер кадра и видеокарта
let ticks = 0, since = 0;
function stats(now) {
  ticks++;
  if (now - since < 1000) return;
  const fps = Math.round((ticks * 1000) / (now - since)), c = renderer.domElement;
  ticks = 0; since = now;
  if (!statsEl.hidden) statsEl.textContent = `${fps} кадр/с, шаг ${step}, ${c.width}x${c.height}, ${LITE ? 'облегчённый режим' : 'полный режим'}, ${GPU}`;
}

let last = 0;
function frame(now) {
  const real = last ? (now - last) / 1000 : 0, dt = Math.min(0.1, real);
  last = now;
  pace(real);
  stats(now);
  sim.leftTarget = Math.min(current.leftLimit, wipe ? wipe.world.leftLimit : Infinity);
  sim.update(dt, keys);
  sound.update(sim, keys, dt);
  current.update(sim, dt);

  if (wipe) {
    // Первый кадр шторки - ровно с нуля, сколько бы ни готовилась новая версия
    // Дальше по реальному времени; заминка в один кадр не проглатывает всю шторку
    if (wipe.t < 0) sound.swish(WIPE);
    wipe.t = wipe.t < 0 ? 0 : wipe.t + Math.min(0.15, real) / WIPE;
    if (wipe.t >= 1) {
      if (wipe.world !== current) wipe.world.update(sim, dt);
      current = wipe.world; step = wipe.step; wipe = null;
      lineEl.style.display = 'none';
      const n = queued; queued = null;
      if (n !== null) goTo(n);
    }
  }

  if (wipe) {
    const ratio = renderer.getPixelRatio();
    const x = Math.round(wipe.t * width * ratio) / ratio;
    if (wipe.world === current) current.render(renderer);
    else {
      wipe.world.update(sim, dt);
      drawPart(wipe.world, 0, x);            // слева уже новая
      drawPart(current, x, width - x);       // справа ещё старая
    }
    lineEl.style.display = 'block';
    lineEl.style.transform = `translateX(${x}px)`;
  } else current.render(renderer);
}
renderer.setAnimationLoop(frame);
// Слабой видеокарте семь версий сразу не по силам: собираем только ту, что просят
if (!LITE) setTimeout(preload, 300, 1);

// Видеокарта сбросилась: нарисованные текстуры потеряны. Загружаемся заново на тот же шаг
const memory = (() => {
  try { const m = JSON.parse(sessionStorage.getItem('reset')); sessionStorage.removeItem('reset'); return m; } catch { return null; }
})();
const tries = memory?.tries ?? 0;
renderer.domElement.addEventListener('webglcontextlost', () => {
  try { sessionStorage.setItem('reset', JSON.stringify({ step: building !== false ? building : step, tries: tries + 1 })); } catch { /* начнём сначала */ }
  note('Видеокарта сбросилась, загружаю заново', true);
  setTimeout(() => location.reload(), 1500);
});
// С какого шага начать: ?step=6 в адресе; у себя на компьютере с нулевого, в интернете сразу с готового
const HOME = /^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname);
const asked = new URLSearchParams(location.search).get('step'), first = memory?.step ?? (/^[0-6]$/.test(asked ?? '') ? Number(asked) : HOME ? 0 : STEPS.length - 1);
if (tries > 2) note(`Видеокарта не справилась с шагом ${first}`, true);
else if (first) goTo(first);
else note(TOUCH ? 'Коснитесь экрана, чтобы включить звук' : 'Стрелки: ехать. 0-6: шаги. M: звук', false, 6000);

// Для проверок из консоли
window.game = { sim, sound, renderer, worlds, get step() { return step; }, get wipe() { return wipe; }, get quality() { return quality; } };

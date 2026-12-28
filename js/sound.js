// Звук, тоже весь кодом: мотор, шины и ветер, тормоза, взмах при смене версии и мелодия.
// Мелодия - Jingle Bells (Джеймс Пирпонт, 1857), авторские права на неё давно истекли.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const MODES = ['Звук и музыка', 'Звук без музыки', 'Звук выключен'];

// Повторяемая случайность: звук одинаков при каждом запуске
function dice(seed) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

// Шесть цилиндров: двенадцать циклов мотора при 1000 об/мин, каждая вспышка чуть своя
const CYCLE = 0.12, CYCLES = 12;
function engineBuffer(ctx) {
  const rate = ctx.sampleRate, n = Math.round(rate * CYCLE * CYCLES), buf = ctx.createBuffer(1, n, rate), out = buf.getChannelData(0);
  const rnd = dice(41), own = [1, 0.82, 0.94, 0.78, 1.04, 0.88];
  for (let k = 0; k < CYCLES * 6; k++) {
    const start = Math.round((k * CYCLE / 6 + (rnd() - 0.5) * 0.0011) * rate), power = own[k % 6] * (0.9 + 0.2 * rnd());
    for (let i = 0; i < rate * 0.09; i++) {
      const t = i / rate, soft = Math.min(1, t / 0.0012);
      const v = Math.exp(-t * 48) * Math.sin(2 * Math.PI * 62 * t) + 0.55 * Math.exp(-t * 85) * Math.sin(2 * Math.PI * 148 * t)
        + 0.3 * Math.exp(-t * 130) * Math.sin(2 * Math.PI * 331 * t) + 0.16 * Math.exp(-t * 170) * (rnd() * 2 - 1);
      out[(start + i + n) % n] += v * soft * power * 0.5;     // хвост переходит в начало: петля без щелчка
    }
  }
  const mean = out.reduce((a, b) => a + b) / n;
  for (let i = 0; i < n; i++) out[i] -= mean;
  return buf;
}

function noiseBuffer(ctx, seconds = 4) {
  const n = Math.round(ctx.sampleRate * seconds), lap = Math.round(ctx.sampleRate * 0.25), rnd = dice(7);
  const raw = Float32Array.from({ length: n + lap }, () => rnd() * 2 - 1), buf = ctx.createBuffer(1, n, ctx.sampleRate), out = buf.getChannelData(0);
  for (let i = 0; i < n; i++) out[i] = i < lap ? raw[i] * Math.sqrt(i / lap) + raw[n + i] * Math.sqrt(1 - i / lap) : raw[i];
  return buf;
}

// Ноты: [полутон от до первой октавы, доли]; t - четыре доли на такт
const VERSE = [[-5, 1], [4, 1], [2, 1], [0, 1], [-5, 3], [-5, .5], [-5, .5], [-5, 1], [4, 1], [2, 1], [0, 1], [-3, 4],
  [-3, 1], [5, 1], [4, 1], [2, 1], [-1, 4], [7, 1], [7, 1], [5, 1], [2, 1], [4, 4],
  [-5, 1], [4, 1], [2, 1], [0, 1], [-5, 4], [-5, 1], [4, 1], [2, 1], [0, 1], [-3, 4],
  [-3, 1], [5, 1], [4, 1], [2, 1], [7, 1], [7, 1], [7, 1], [7, 1], [9, 1], [7, 1], [5, 1], [2, 1], [0, 2], [7, 2]];
const HOOK = [[4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, .5], [4, 4],
  [5, 1], [5, 1], [5, 1.5], [5, .5], [5, 1], [4, 1], [4, 1], [4, .5], [4, .5]];
const CHORUS = [...HOOK, [4, 1], [2, 1], [2, 1], [4, 1], [2, 2], [7, 2], ...HOOK, [7, 1], [7, 1], [5, 1], [2, 1], [0, 4]];
const C = [0, 4, 7], F = [-7, 0, 5], G = [-5, 2, 7], D = [-10, 0, 6], DM = [-10, -3, 5];
const CHORDS = [C, C, C, F, DM, G, G, C, C, C, C, F, DM, G, G, C, C, C, C, C, F, C, D, G, C, C, C, C, F, C, G, C];
const BEAT = 60 / 158, SONG = CHORDS.length * 4 * BEAT;

// Песня заранее считается в буфер: пока игра собирает новую версию, музыка не запинается.
// Считаем порциями по несколько миллисекунд, чтобы не дёргать кадры
async function songBuffer(rate) {
  const n = Math.round(SONG * rate), left = new Float32Array(n), right = new Float32Array(n), rnd = dice(19), jobs = [];
  const add = (t, seconds, pan, sample) => jobs.push(() => {
    const from = Math.round(t * rate), l = Math.cos((pan + 1) * Math.PI / 4), r = Math.sin((pan + 1) * Math.PI / 4);
    for (let i = 0, m = seconds * rate; i < m; i++) { const v = sample(i), k = (from + i) % n; left[k] += v * l; right[k] += v * r; }   // хвост последних нот - в начало петли
  });
  const tone = (t, f, level, decay, pan, attack = 0.002) => {
    // Синус поворотом вектора: без Math.sin на каждый отсчёт
    const a = 2 * Math.PI * f / rate, ca = Math.cos(a), sa = Math.sin(a), fall = Math.exp(-1 / (decay * rate)), rise = attack * rate;
    let x = 1, y = 0, env = level;
    add(t, attack + decay * 7, pan, (i) => {
      const nx = x * ca - y * sa; y = x * sa + y * ca; x = nx;
      if (i < rise) return y * level * i / rise;
      return y * (env *= fall);
    });
  };
  const hz = (k) => 261.63 * 2 ** ((k + 7) / 12);           // соль мажор
  // Колокольчик: основной тон и негармонические обертоны, которые гаснут быстрее
  const bell = (t, k, level, pan) => {
    const f = hz(k + 12);
    for (const [m, a, d] of [[1, 1, 0.42], [2.01, 0.34, 0.24], [3.93, 0.22, 0.1], [6.8, 0.07, 0.04]]) tone(t, f * m, level * a, d, pan);
  };
  const shake = (t, level) => {                             // бубенцы саней
    let p = 0, q = 0;
    add(t, 0.22, 0.2, (i) => { const x = rnd() * 2 - 1, v = x - 2 * p + q; q = p; p = x; return v * 0.2 * level * Math.exp(-i / rate / 0.035); });
    for (const f of [5230, 6110, 7340]) tone(t, f * (0.99 + 0.02 * rnd()), level * 0.09, 0.05, 0.3);
  };
  let t = 0;
  for (const [k, beats] of [...VERSE, ...CHORUS]) { bell(t, k, 0.2, -0.12); bell(t, k + 12, 0.035, 0.25); t += beats * BEAT; }
  CHORDS.forEach((chord, bar) => {
    const at = bar * 4 * BEAT;
    for (const b of [0, 2]) tone(at + b * BEAT, hz((b ? chord[2] : chord[0]) - 12), 0.15, 0.22, 0, 0.012);
    for (const b of [1, 3]) for (const k of chord) tone(at + b * BEAT, hz(k), 0.045, 0.16, 0.2, 0.006);
    for (let b = 0; b < 4; b += 0.5) if (bar >= 16 || b % 1 === 0) shake(at + b * BEAT, b % 1 ? 0.07 : 0.13);
  });
  let since = performance.now();
  for (const job of jobs) {
    job();
    if (performance.now() - since > 4) { await new Promise((r) => setTimeout(r)); since = performance.now(); }
  }
  // Эхо зимней улицы
  const TAIL = 1.6, off = new OfflineAudioContext(2, n + Math.ceil(TAIL * rate), rate), src = off.createBufferSource(), hall = off.createConvolver(), wet = off.createGain();
  const dry = off.createBuffer(2, n, rate), ir = off.createBuffer(2, Math.round(rate * TAIL), rate);
  dry.copyToChannel(left, 0); dry.copyToChannel(right, 1);
  for (let c = 0; c < 2; c++) {
    const a = ir.getChannelData(c);
    for (let i = 0; i < a.length; i++) a[i] = (rnd() * 2 - 1) * Math.exp((-i / rate) * 4.2);
  }
  src.buffer = dry; src.loop = true; hall.buffer = ir; wet.gain.value = 0.28;
  src.connect(off.destination); src.connect(hall).connect(wet).connect(off.destination); src.start();
  // Начало петли берём со второго круга: в нём уже слышно эхо конца песни
  const full = await off.startRendering(), buf = off.createBuffer(2, n, rate), tail = full.length - n;
  for (let c = 0; c < 2; c++) {
    const a = full.getChannelData(c);
    buf.copyToChannel(a.subarray(0, n), c); buf.copyToChannel(a.subarray(n, n + tail), c, 0);
  }
  return buf;
}

export class Sound {
  mode = 0;
  gear = 3;
  rpm = 2000;
  shift = 0;      // секунд до конца переключения передачи

  // Браузер разрешает звук только после клавиши или касания
  unlock() {
    if (!this.ctx) {
      const Audio = window.AudioContext ?? window.webkitAudioContext;
      if (!Audio) return;
      this.start(new Audio());
    }
    if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume();
  }

  start(ctx) {
    this.ctx = ctx;
    this.born = performance.now();
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const filter = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
    const loop = (buffer, to, offset = 0) => { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.connect(to); s.start(0, offset); return s; };
    const press = ctx.createDynamicsCompressor();
    press.threshold.value = -14; press.ratio.value = 5; press.connect(ctx.destination);
    this.master = gain(0, press);
    this.music = gain(0, this.master);
    this.engineGain = gain(0, this.master);
    this.engineTone = filter('lowpass', 600, 0.6, this.engineGain);
    this.engine = loop(engineBuffer(ctx), this.engineTone);
    this.noise = noiseBuffer(ctx);
    this.tyres = gain(0, this.master);
    loop(this.noise, filter('lowpass', 420, 0.4, this.tyres));
    this.wind = gain(0, this.master);
    this.windTone = filter('bandpass', 700, 0.7, this.wind);
    loop(this.noise, this.windTone, 1.7);
    this.brake = gain(0, this.master);
    loop(this.noise, filter('bandpass', 1900, 3, this.brake), 2.9);
    this.setMode(this.mode);
    this.ready = songBuffer(ctx.sampleRate).then((song) => loop(song, this.music)).catch(() => {});
  }

  setMode(mode) {
    this.mode = mode;
    if (!this.ctx) return;
    this.aim(this.master.gain, mode === 2 ? 0 : 0.9, 0.12);
    this.aim(this.music.gain, mode === 0 ? 0.55 : 0, 0.2);
  }

  // Следующий режим. Самое первое нажатие только включает звук
  next() {
    if (!this.ctx || performance.now() - this.born < 400) { this.unlock(); return MODES[this.mode]; }
    this.setMode((this.mode + 1) % MODES.length);
    return MODES[this.mode];
  }

  aim(param, value, time) { param.setTargetAtTime(value, this.ctx.currentTime, time); }

  update(sim, keys, dt) {
    if (!this.ctx || dt <= 0) return;
    const v = sim.kmh, up = [0, 24, 50, 999][this.gear], down = [0, -1, 16, 40][this.gear];
    if (v > up || v < down) { this.gear += v > up ? 1 : -1; this.shift = 0.28; }
    this.shift -= dt;
    const want = Math.max(620, v * [0, 110, 52, 29][this.gear]);
    this.rpm += (want - this.rpm) * (1 - Math.exp(-7 * dt));
    // Нагрузка: на газу мотор громче и звонче, на тормозе глухо урчит
    const load = this.shift > 0 ? 0.12 : clamp(0.4 + sim.accel * 0.12, 0.08, 1);
    const still = clamp(v / 5, 0, 1), fast = v / 120;
    this.aim(this.engineTone.frequency, 420 + 1500 * load + this.rpm * 0.16, 0.06);
    const idle = 1 - clamp((this.rpm - 620) / 1200, 0, 1);      // на холостых бас слышен хуже
    this.aim(this.engineGain.gain, 0.3 + 0.32 * load + 0.35 * idle, 0.06);
    this.aim(this.engine.playbackRate, this.rpm / 1000, 0.03);
    this.aim(this.tyres.gain, 0.5 * fast ** 1.2, 0.1);
    this.aim(this.wind.gain, 0.2 * fast ** 2, 0.15);
    this.aim(this.windTone.frequency, 450 + 750 * fast + 90 * Math.sin(sim.time * 0.7), 0.2);
    this.aim(this.brake.gain, keys.down ? 0.07 * still : 0, 0.07);
  }

  // Взмах, пока белая линия едет по экрану
  swish(seconds) {
    if (!this.ctx) return;
    const { ctx } = this, t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = 1.6;
    f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(4200, t + seconds);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.3, t + seconds * 0.5); g.gain.linearRampToValueAtTime(0, t + seconds);
    p.pan.setValueAtTime(-0.8, t); p.pan.linearRampToValueAtTime(0.8, t + seconds);
    s.connect(f).connect(g).connect(p).connect(this.master); s.start(t, 1); s.stop(t + seconds + 0.05);
  }
}

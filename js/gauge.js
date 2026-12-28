// Круглый спидометр. Рисуется шейдером поверх готового кадра своей версии мира,
// поэтому белая линия переключает его вместе со всей картинкой.
import * as THREE from 'three';
import { TONE } from './steps/step6.js';

const MAX = 120, FROM = 210, SWEEP = 240;   // шкала от 0 (210 градусов) до 120 (-30)
const EXTENT = 1.9;                         // половина квадрата в радиусах прибора: запас на ореол
const FACE = 'Futura, "Century Gothic", "Trebuchet MS", Arial, sans-serif';
const angleOf = (v) => THREE.MathUtils.degToRad(FROM - (SWEEP * v) / MAX);

let shared;
// Маски чернил: в красном деления и числа шкалы, в зелёном "км/ч"; рядом полоса цифр 0-9
function inks() {
  if (shared) return shared;
  const canvas = (w, h) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.globalCompositeOperation = 'lighter';
    return x;
  };
  // Текст ставится по измеренным границам: шрифт на компьютере может быть любым
  const text = (x, s, cx, cy, height, wide, weight = 'bold') => {
    x.font = `${weight} 100px ${FACE}`;
    let m = x.measureText(s);
    const k = Math.min(height / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent), wide / m.width);
    x.font = `${weight} ${100 * k}px ${FACE}`;
    m = x.measureText(s);
    x.fillText(s, cx, cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  };
  const texture = (x) => {
    const t = new THREE.CanvasTexture(x.canvas);
    t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  };

  const N = 1024, H = N / 2, dial = canvas(N, N);
  dial.fillStyle = dial.strokeStyle = '#f00';
  for (let v = 0; v <= MAX; v += 5) {
    const a = angleOf(v), big = v % 20 === 0, mid = v % 10 === 0, r0 = big ? 0.68 : mid ? 0.73 : 0.77;
    dial.lineWidth = (big ? 0.034 : mid ? 0.022 : 0.013) * H;
    dial.beginPath();
    for (const r of [r0, 0.83]) dial.lineTo(H + Math.cos(a) * r * H, H - Math.sin(a) * r * H);
    dial.stroke();
    if (big) text(dial, String(v), H + Math.cos(a) * 0.53 * H, H - Math.sin(a) * 0.53 * H, 0.125 * H, 0.27 * H);
  }
  dial.fillStyle = '#0f0';
  text(dial, 'км/ч', H, H + 0.745 * H, 0.11 * H, 0.3 * H);

  const digits = canvas(1000, 160);
  digits.fillStyle = '#f00';
  for (let i = 0; i < 10; i++) text(digits, String(i), i * 100 + 50, 80, 124, 88);
  return (shared = { dial: texture(dial), digits: texture(digits) });
}

const VERT = /* glsl */ `
uniform vec4 rect; varying vec2 vP;
void main() { vP = position.xy * ${EXTENT.toFixed(1)}; gl_Position = vec4(rect.xy + position.xy * rect.zw, 0.0, 1.0); }`;

const FRAG = /* glsl */ `
varying vec2 vP;
uniform sampler2D dial, digits, street;
uniform vec3 number;       // цифры скорости слева направо, -1 - пусто
uniform float count, angle, px;
${TONE}
// Закраска фигуры по расстоянию до её края
float fill(float d) { return clamp(0.5 - d / px, 0.0, 1.0); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }

float bigNumber(vec2 p) {
  const vec2 cell = vec2(0.2125, 0.34);
  vec2 q = (p - vec2(0.0, -0.49)) / cell + vec2(count * 0.5, 0.5);
  float i = floor(q.x);
  if (i < 0.0 || i >= count || q.y < 0.0 || q.y > 1.0) return 0.0;
  float n = i < 0.5 ? number.x : i < 1.5 ? number.y : number.z;
  vec2 g = vec2(px / cell.x / 10.0, px / cell.y);
  return textureGrad(digits, vec2((n + q.x - i) / 10.0, q.y), vec2(g.x, 0.0), vec2(0.0, g.y)).r;
}
// Стрелка: x вдоль, y поперёк; клин с противовесом
float needle(vec2 p) {
  vec2 d = vec2(cos(angle), sin(angle)), q = vec2(dot(p, d), dot(p, vec2(-d.y, d.x)));
#if STEP < 2
  return max(abs(q.x - 0.36) - 0.42, abs(q.y) - 0.02);
#else
  float w = q.x < 0.0 ? 0.036 : mix(0.032, 0.007, q.x / 0.79);
  return max(max(q.x - 0.79, -0.2 - q.x), abs(q.y) - w);
#endif
}
// Хром видит небо сверху, снег снизу и тёмную линию домов между ними
vec3 chrome(vec3 n, float houses) {
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
  float h = r.y + houses * (0.09 * sin(r.x * 9.0) + 0.05 * sin(r.x * 23.0 + 1.0));
#if STEP < 4
  vec3 c = mix(vec3(0.62, 0.66, 0.70), vec3(0.95, 0.97, 1.0), smoothstep(0.1, 0.9, h));
  c = mix(c, vec3(0.05, 0.055, 0.07), smoothstep(0.24, 0.08, h));
  return mix(c, vec3(0.60, 0.59, 0.57), smoothstep(-0.10, -0.5, h));
#else
  // Ночью в нём синее небо, золотая полоса витрин и тёмная дорога
  vec3 c = mix(vec3(0.05, 0.065, 0.13), vec3(0.012, 0.02, 0.06), smoothstep(0.2, 0.9, h));
  c += vec3(1.0, 0.56, 0.2) * 0.75 * exp(-pow((h - 0.02) / 0.13, 2.0));
  return c + vec3(0.06, 0.055, 0.07) * smoothstep(-0.1, -0.7, h);
#endif
}

void main() {
  vec2 p = vP; float r = length(p);
  vec2 dir = p / max(r, 1e-4);
  const float RIM = 0.885;                  // внутренний край ободка
  vec2 uv = p * 0.5 + 0.5;
  vec2 mask = r < 0.95 ? texture(dial, uv).rg : vec2(0.0);
#if STEP == 0
  mask.r = 0.0;
#endif
  float ink = max(max(mask.r, mask.g), bigNumber(p)), hand = needle(p);
  const vec3 cream = vec3(0.86, 0.75, 0.54), black = vec3(0.012, 0.010, 0.009);
  vec3 copper = vec3(0.50, 0.135, 0.045), c;

#if STEP < 2
  c = mix(cream, black, ink);
  c = mix(c, copper, max(fill(hand), fill(r - 0.075)));
  #if STEP == 1
  c = mix(vec3(0.33, 0.35, 0.38), c, fill(r - 0.93));
  #endif
#else
  // Эмаль: свет сверху слева, у ободка тень от него
  float lit = 0.94 + 0.10 * dot(p, vec2(-0.45, 0.8));
  float shade = 1.0 - 0.45 * smoothstep(0.70, RIM, length(p - vec2(0.02, -0.035)));
  vec3 enamel = cream * lit * shade;
  #if STEP >= 4
  // Лампочки спрятаны под ободком: к краю светлее, к центру гуще
  vec3 bulb = vec3(1.0, 0.60, 0.25) * (0.58 + 0.36 * smoothstep(0.0, 0.85, r)) * (0.93 + 0.07 * cos(atan(p.y, p.x) * 4.0));
  enamel = cream * (bulb * 1.05 + vec3(0.012, 0.016, 0.03));
  copper = vec3(0.34, 0.055, 0.012);
  #endif
  c = mix(enamel, black, ink);
  c *= 1.0 - 0.42 * smoothstep(0.035, -0.02, needle(p + vec2(-0.022, 0.035)));
  // Медь: грань стрелки к свету ярче
  float side = dot(p, vec2(-sin(angle), cos(angle))) * (cos(angle) > 0.0 ? 1.0 : -1.0);
  c = mix(c, copper * mix(0.75, 1.55, smoothstep(-0.006, 0.006, side)), fill(hand));
  c *= 1.0 - 0.45 * smoothstep(0.15, 0.09, length(p - vec2(0.018, -0.03)));
  vec2 k = p / 0.10; float kz = sqrt(max(0.0, 1.0 - dot(k, k)));
  c = mix(c, chrome(vec3(k, kz), 0.0) * vec3(1.0, 0.62, 0.42) + copper * 0.25, fill(r - 0.10));

  // Стекло
  float inside = fill(r - RIM);
  #if STEP >= 3
  // Зеркальный кадр улицы: слева левые дома, справа правые, середину кадра с днищем
  // пикапа пропускаем. К краю отражение сильнее, в центре его нет, и шкала читается
  vec2 sv = vec2(0.5 + sign(p.x) * (0.21 + 0.30 * abs(p.x)), 0.78 + p.y * 0.24);
  vec3 seen = min(textureLod(street, clamp(sv, 0.01, 0.99), 0.6).rgb, vec3(STEP < 4 ? 0.8 : 1.6));
  float fresnel = (0.14 + 0.40 * smoothstep(0.35, 0.9, r)) * smoothstep(0.02, 0.35, abs(p.x));
    #if STEP >= 4
  c += seen * fresnel * 0.55 * inside;
    #else
  c = mix(c, seen, fresnel * inside * (1.0 - 0.6 * ink));   // чернила под отражением не бледнеют
    #endif
  #endif
  float cap = smoothstep(0.012, -0.012, length(p - vec2(-0.03, 0.05)) - 0.78) * smoothstep(-0.02, 0.05, length(p - vec2(0.24, -0.42)) - 0.99);
  float glint = exp(-pow((r - 0.83) / 0.018, 2.0)) * smoothstep(0.90, 1.0, dot(dir, vec2(0.62, -0.78)));
  #if STEP >= 4
  c += vec3(0.30, 0.42, 0.85) * 0.07 * cap + vec3(1.0, 0.7, 0.4) * 0.22 * glint;
  #else
  c = mix(c, vec3(1.0), (0.15 * cap + 0.55 * glint) * (1.0 - 0.5 * ink));
  #endif

  // Ободок - блестящий валик, внутри тонкая тёмная щель
  float t = clamp((r - (RIM + 1.0) * 0.5) / ((1.0 - RIM) * 0.5), -1.0, 1.0);
  vec3 ring = chrome(vec3(dir * t, sqrt(max(0.0, 1.0 - t * t))), 1.0);
  #if STEP >= 4
  ring += vec3(1.0, 0.55, 0.2) * 0.30 * smoothstep(-0.2, -1.0, t);   // отсвет шкалы
  #endif
  ring *= smoothstep(-1.0, -0.72, t) * (1.0 - 0.5 * smoothstep(0.7, 1.0, t));
  c = mix(ring, c, inside);
#endif

  float body = fill(r - 1.0 + px * 0.5);
#if STEP == 4 || STEP == 5
  float m = max(c.r, max(c.g, c.b));       // та же кривая, что у кадра этих шагов
  c *= (m < 0.6 ? m : 0.6 + 0.4 * (1.0 - exp(-(m - 0.6) / 0.4))) / max(m, 1e-5);
#elif STEP >= 6
  c = tone(c * 1.55);
#endif
  c = srgb(clamp(c, 0.0, 1.0));

  vec3 add = vec3(0.0); float dark = 0.0;
#if STEP >= 2
  dark = 0.38 * smoothstep(1.16, 0.96, length(p - vec2(0.02, -0.04)));     // мягкая тень под прибором
#endif
#if STEP >= 5
  // Ореол только прибавляется к кадру и сходит на нет до края квадрата
  dark = 0.0;
  float away = max(0.0, r - 1.0), fade = 1.0 - smoothstep(0.35, ${(EXTENT - 1).toFixed(1)}, away);
  vec3 gold = vec3(1.0, 0.56, 0.2) * 0.17 * exp(-away * 4.2) * fade;
  #if STEP >= 6
  gold = tone(gold * 1.55);
  #endif
  add = srgb(gold) * fade;
#endif
  gl_FragColor = vec4(c * body + add * (1.0 - body), body + dark * (1.0 - body));
}`;

export class Gauge {
  constructor(world, step) {
    const { dial, digits } = inks();
    this.uniforms = {
      dial: { value: dial }, digits: { value: digits }, street: { value: world.mirror?.target.texture ?? null },
      rect: { value: new THREE.Vector4() }, number: { value: new THREE.Vector3() },
      count: { value: 1 }, angle: { value: 0 }, px: { value: 0.01 },
    };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      defines: { STEP: step }, vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms,
      depthTest: false, depthWrite: false, toneMapped: false, transparent: true,
      // Цвет уже умножен на непрозрачность: так один проход и закрывает кадр, и добавляет ореол
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene().add(this.quad);
    this.camera = new THREE.Camera();
  }

  // Пятая часть ширины. Прибор стоит либо ниже пикапа, либо сбоку от него
  resize(w, h, ratio) {
    const margin = Math.max(10, Math.min(w, h) * 0.03);
    const size = Math.min(w * 0.2, h * 0.5, Math.max(h * 0.27 - margin * 1.5, w * 0.5 - h * 0.28 - margin * 1.5)), R = size / 2;
    const x = margin + R, y = margin + R;
    this.uniforms.rect.value.set((x / w) * 2 - 1, (y / h) * 2 - 1, (R * EXTENT * 2) / w, (R * EXTENT * 2) / h);
    this.uniforms.px.value = 1 / (R * ratio);
  }

  update(sim) {
    // Дрожь от дороги: сильнее на ходу, на месте стрелка стоит
    const t = sim.time, shake = Math.min(1, sim.speed / 12) * (0.45 * Math.sin(t * 31) + 0.35 * Math.sin(t * 47.3 + 1) + 0.4 * Math.sin(t * 11.7 + 2));
    this.uniforms.angle.value = angleOf(Math.max(0, Math.min(MAX, sim.needle + shake)));
    const s = String(Math.round(sim.kmh));
    this.uniforms.count.value = s.length;
    this.uniforms.number.value.set(+s[0], +(s[1] ?? -1), +(s[2] ?? -1));
  }

  render(renderer) {
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.render(this.scene, this.camera);
    renderer.autoClear = clear;
  }
}

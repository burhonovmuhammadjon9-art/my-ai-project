// Шаг 6. Цветокоррекция: кривая ACES, синяя ночь против золотых огней,
// плотный чёрный с читаемыми тенями и лёгкое затемнение к краям кадра.
import { LITE } from '../lite.js';

// Кривая и цвет без виньетки: ими же окрашен спидометр
export const TONE = /* glsl */ `
// ACES: матрицы и кривая RRT + ODT в приближении Стивена Хилла
vec3 aces(vec3 c) {
  c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
  c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
  return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
}
vec3 tone(vec3 c) {
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)), dark = 1.0 - smoothstep(0.0, 0.16, l), light = smoothstep(0.12, 0.8, l);
  // Тёплое и холодное расходятся: серые тени синеют, светлое уходит в золото.
  // Насыщенный красный (пикап, фонари) тонировка не трогает
  float red = smoothstep(0.35, 0.8, (c.r - max(c.g, c.b)) / max(c.r, 1e-4));
  c *= mix(vec3(1.0), vec3(0.7, 0.95, 1.4), dark * (1.0 - red));
  c *= mix(vec3(1.0), vec3(1.06, 0.97, 0.8), light * (1.0 - red));
  c += c * 0.018 / (c + 0.018);     // приподнять самые тени: у ACES они слишком глухие
  // Чистый ACES уводит яркое красное в оранжевый, а золото в кремовый. Поэтому половина
  // кривой идёт по самому яркому каналу с сохранением оттенка, а у красного - почти вся
  float m = max(c.r, max(c.g, c.b)); vec3 hue = c / max(m, 1e-5) * aces(vec3(m)).r;
  c = mix(aces(c), hue, mix(0.55, 0.92, red));
  // Контраст вокруг тёмно-серого, в самых тенях кривая мягче, чтобы детали не пропали
  vec3 s = pow(c, vec3(1.0 / 2.2));
  s = mix(s, s * s * (3.0 - 2.0 * s), 0.28);
  float g = dot(s, vec3(0.2126, 0.7152, 0.0722));
  s = max(vec3(0.0), mix(vec3(g), s, 1.12));
  return pow(s, vec3(2.2));
}`;

const GRADE = /* glsl */ `
uniform float exposure, aspect;
${TONE}
vec3 grade(vec3 c) {
  // Виньетка до кривой, как у объектива: огни у края тускнеют меньше стен
  vec2 q = (vUv - 0.5) * vec2(min(1.0, aspect * 1.25), 1.0) * 2.0;
  return tone(c * exposure * mix(1.0, 0.5, smoothstep(0.45, 1.5, length(q))));
}
void main() {`;

export default function step6(world) {
  const out = world.bloom.mats.out;
  out.uniforms.exposure = { value: 1.55 };
  out.uniforms.aspect = { value: 0.5625 };
  world.resizers.push((w, h) => { out.uniforms.aspect.value = w / h; });
  const f = out.fragmentShader, from = f.indexOf('// Сжимаем'), to = f.indexOf('c = mix(c * 12.92');
  if (from < 0 || to < 0) throw new Error('step6: вывод кадра изменился');
  out.fragmentShader = (f.slice(0, from) + 'c = grade(c);\n  ' + f.slice(to)).replace('void main() {', () => GRADE);
  out.needsUpdate = true;

  roundLights(world.glow);
  world.beams.own = 0.3;     // туман от своих фар не должен светлым пятном спорить с кабиной
  if (!LITE) smoothTrails(world.mats.road);

  // Пикап - герой кадра: мягкая заполняющая подсветка со стороны камеры не даёт
  // борту провалиться в темноту между фонарями
  const mats = new Set();
  world.truck.group.traverse((o) => { if (o.isMesh && world.nightMats.includes(o.material)) mats.add(o.material); });
  for (const m of mats) if (![...world.crowd.kinds.values()].some((k) => k.near.material === m)) fill(m);
}

// Огонь не плоский: светлая середина, к краю густое золото (у красных и мятных - свой цвет)
function roundLights(m) {
  m.vertexShader = m.vertexShader.replace('void main() {', 'varying vec3 vAt; flat varying vec4 vMid;\nvoid main() {')
    .replace(/}\s*$/, `  vec3 p = center.xyz + (position - center.xyz) * k;
        vAt = (m * vec4(p, 1.0)).xyz; vMid = vec4((m * vec4(center.xyz, 1.0)).xyz, center.w * size * k * 1.25);
      }`);
  m.fragmentShader = m.fragmentShader.replace('void main() {', 'varying vec3 vAt; flat varying vec4 vMid;\nvoid main() {')
    .replace('vec3 c = vGlow * f', `float r = length(vAt.xy / vAt.z - vMid.xy / vMid.z) * abs(vMid.z) / vMid.w, top = max(vGlow.r, max(vGlow.g, vGlow.b));
        vec3 pure = vGlow / max(top, 1e-4), rim = pow(pure, vec3(2.3)) * 0.62, heart = mix(pure, vec3(1.0), 0.12);
        vec3 c = mix(heart, rim, smoothstep(0.12, 0.95, r)) * top * f`)
    // Доля яркости для цвета считается от середины огня, иначе край снова упрётся в потолок
    .replace('max(c.r, max(c.g, c.b)) / cap', 'top * f / cap');
  m.needsUpdate = true;
}

// Дорожки огней в мокрой дороге: выборки перекрываются сильнее, без "гребёнки"
function smoothTrails(material) {
  const base = material.onBeforeCompile, key = material.customProgramCacheKey.bind(material)();
  material.customProgramCacheKey = () => key + ':trails';
  material.onBeforeCompile = (sh, renderer) => {
    base.call(material, sh, renderer);
    sh.fragmentShader = sh.fragmentShader.replace('int i = -12; i <= 12;', 'int i = -20; i <= 20;').replace('float(i) / 12.0', 'float(i) / 20.0')
      .replace('spread * mirrorSize.y / 12.0', 'spread * mirrorSize.y / 13.0');
  };
  material.needsUpdate = true;
}

function fill(material) {
  const base = material.onBeforeCompile, key = material.customProgramCacheKey.bind(material)();
  material.customProgramCacheKey = () => key + ':fill';
  material.onBeforeCompile = (sh, renderer) => {
    base.call(material, sh, renderer);
    sh.fragmentShader = sh.fragmentShader.replace('reflectedLight.directDiffuse += e *', () => `e += vec3(1.0, 0.74, 0.5) * 0.55 * (0.3 + 0.7 * saturate(dot(geometryNormal, geometryViewDir)));
  reflectedLight.directDiffuse += e *`);
  };
  material.needsUpdate = true;
}

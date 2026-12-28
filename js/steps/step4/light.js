// Ночной свет улицы считается формулой в каждом материале, без источников three.js.
// Точка переводится в координаты улицы (d вбок, y вверх, s вдоль). Там фонари стоят
// ровно через 24 м, поэтому шесть ближайших находятся без списков и поиска,
// а ряд витрин - это длинная светящаяся полоса, у неё есть точное решение.
import { LITE } from '../../lite.js';
import { AMP, K, LAMP_STEP, forward, heading } from '../../street.js';

// Улица повторяется через 400 м, фонари через 24: общий период 1200
const PERIOD = 1200;
const f = (x) => { const s = String(x); return /[.e]/.test(s) ? s : s + '.0'; };
const C = forward(200) / 200, A = C * 50 - forward(50);

export const uniforms = () => ({
  streetZ: { value: 0 },
  tail: { value: [0, 0] },   // s и d заднего борта пикапа
});
export function follow(u, sim) {
  const base = Math.floor(sim.s / PERIOD) * PERIOD;
  u.streetZ.value = sim.origin - forward(base);
  u.tail.value = [sim.s - base - 2.45, sim.d];
}

// Из координат сцены в координаты улицы: vec3(d, y, s) и курс
export const TO_STREET = /* glsl */ `
uniform float streetZ;
float streetS(float f) { float s = f / ${f(C)}; for (int i = 0; i < 3; i++) s = (f + ${f(A)} * sin(${f(2 * K)} * s)) / ${f(C)}; return s; }
float streetH(float s) { return asin(${f(AMP * K)} * cos(${f(K)} * s)); }
vec3 toStreet(vec3 p, out float h) {
  float f = streetZ - p.z, s = streetS(f); h = streetH(s);
  for (int i = 0; i < 2; i++) { s = streetS(f + (p.x - ${f(AMP)} * sin(${f(K)} * s)) * cos(h) * sin(h)); h = streetH(s); }
  return vec3((p.x - ${f(AMP)} * sin(${f(K)} * s)) / cos(h), p.y, s);
}`;

// Освещённость; направления в координатах улицы
export const STREET_LIGHT = /* glsl */ `
const vec3 LAMP_COLOR = vec3(1.0, 0.66, 0.32), SHOP_COLOR = vec3(1.0, 0.7, 0.35);
// Фонарь i из шести. Колпак сверху непрозрачный: свет идёт только вниз
vec3 lampAt(int i, vec3 p, out vec3 l) {
  vec3 q = vec3(i % 2 == 0 ? 5.52 : -5.52, 4.45, (floor(p.z / ${f(LAMP_STEP)} + 0.5) + float(i / 2 - 1)) * ${f(LAMP_STEP)});
  l = q - p; float r2 = dot(l, l), r = sqrt(r2), w = r2 / (34.0 * 34.0); w = max(0.0, 1.0 - w * w);
  l /= r;
  return LAMP_COLOR * (60.0 * w * w / (r2 + 1.0) * smoothstep(0.0, 0.22, l.y));
}
// Площадь с ёлкой: справа на 38 м до неё и 21 м после домов нет
float squareS(float s) { return mod(s - 116.0 + 200.0, 400.0) - 200.0; }
// Витрины: бесконечная полоса от 0,55 до 2,75 м на фасаде. Длина вектора - освещённость
vec3 shopsAt(vec3 p, float side) {
  float q = 9.2 - side * p.x;
  if (q <= 0.0) return vec3(0.0);
  vec2 a = normalize(vec2(side * q, 0.55 - p.y)), b = normalize(vec2(side * q, 2.75 - p.y));
  float on = smoothstep(0.0, 0.3, q) * (1.0 - smoothstep(2.5, 3.6, p.y));
  if (side > 0.0) { float t = squareS(p.z); on *= 1.0 - smoothstep(-40.0, -34.0, t) * (1.0 - smoothstep(17.0, 23.0, t)); }
  return vec3(b.y - a.y, a.x - b.x, 0.0) * side * 1.57 * 1.05 * on;
}
vec3 treeAt(vec3 p, out vec3 l) {
  l = vec3(15.1, 5.0, 0.0) - vec3(p.xy, squareS(p.z)); float r2 = dot(l, l), w = max(0.0, 1.0 - r2 / 1600.0);
  l /= sqrt(r2);
  return vec3(1.0, 0.62, 0.28) * 34.0 * w * w / (r2 + 12.0);
}`;

const VERTEX_PARS = `${TO_STREET}
varying vec3 vStreetP; varying float vStreetH;
void main() {`;
const VERTEX = /* glsl */ `#include <project_vertex>
{
  vec4 nw = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    nw = instanceMatrix * nw;
  #endif
  vStreetP = toStreet((modelMatrix * nw).xyz, vStreetH);
}`;

const PARS = /* glsl */ `
varying vec3 vStreetP; varying float vStreetH; uniform vec2 tail;
${STREET_LIGHT}
vec3 streetToView(vec3 l) {
  float s = sin(vStreetH), c = cos(vStreetH);
  return (viewMatrix * vec4(l.x * c + l.z * s, l.y, l.x * s - l.z * c, 0.0)).xyz;
}
void main() {`;

// matte: дорога, её блики рисует зеркало. own - собственное сияние вокруг хвои
const light = ({ matte, own }) => /* glsl */ `#include <lights_fragment_end>
{
  vec3 l, e = vec3(${f(own)}) * vec3(1.0, 0.62, 0.3), p = vStreetP;
  for (int i = 0; i < 6; i++) {
    vec3 c = lampAt(i, p, l);
    if (c.r < 0.002) continue;
    l = streetToView(l);
    ${matte ? 'e += c * saturate(dot(geometryNormal, l));' : `IncidentLight il; il.color = c; il.direction = l; il.visible = true;
    RE_Direct_Physical(il, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);`}
  }
  vec3 strip = shopsAt(p, 1.0); e += SHOP_COLOR * max(0.0, dot(geometryNormal, streetToView(strip)));
  strip = shopsAt(p, -1.0); e += SHOP_COLOR * max(0.0, dot(geometryNormal, streetToView(strip)));
  vec3 c = treeAt(p, l);
  if (c.r > 0.002) e += c * saturate(dot(geometryNormal, streetToView(l)));
  // Красный свет задних фонарей на дороге и снегу позади пикапа
  vec3 t = vec3(tail.y - p.x, 0.8 - p.y, tail.x - p.z); float r2 = dot(t, t);
  if (r2 < 100.0) e += vec3(1.0, 0.035, 0.02) * 2.6 / (r2 + 0.8) * smoothstep(-0.1, 0.6, t.z) * (1.0 - r2 / 100.0) * saturate(dot(geometryNormal, streetToView(normalize(t))));
  // В темноте глаз почти не видит цвета: слабый свет неба красит всё в синее
  float grey = dot(material.diffuseColor, vec3(0.3, 0.55, 0.15));
  reflectedLight.indirectDiffuse += vec3(0.012, 0.075, 0.36) * grey * RECIPROCAL_PI * (0.75 + 0.25 * dot(geometryNormal, streetToView(vec3(0.0, 1.0, 0.0))));
  reflectedLight.directDiffuse += e * BRDF_Lambert(material.diffuseColor);
}`;

// Витрины, окна и маркизы: вещество записано в surf.w, см. step4.js
const EMIT = /* glsl */ `#include <emissivemap_fragment>
{
  vec3 P = vLP; int w = int(floor(vSurf.w + 0.5));
  if (w == 4) {
    // Задняя стенка витрины: золотой экран, ярче под лампами
    float u = abs(abs(P.x) - 1.54), lampSpot = exp(-u * u * 1.6) * smoothstep(0.6, 2.7, P.y);
    totalEmissiveRadiance = mix(vec3(1.0, 0.68, 0.27), vec3(1.0, 0.78, 0.42), lampSpot) * (1.08 + 0.5 * lampSpot);
    diffuseColor.rgb *= 0.3;
  } else if (w == 5) {
    totalEmissiveRadiance = diffuseColor.rgb * vec3(1.0, 0.7, 0.36) * 0.34 + vec3(0.03, 0.015, 0.005);   // полки и товар против света
  } else if (w == 6) {
    totalEmissiveRadiance = diffuseColor.rgb * vec3(1.0, 0.66, 0.34) * 0.34 * smoothstep(3.1, 2.3, P.y);   // ткань просвечивает
  } else if (w == 3) {
    // Окно: x -0.5..0.5, y 0..1.6. Половина мансардных и две трети обычных горят
    bool dormer = vSurf.z > 0.5;
    vec2 q = dormer ? vec2(P.x / 0.76, (P.y - 0.2) / 1.23) : vec2(P.x, P.y / 1.6);
    float a = vShift.x, b = vShift.y, c = vShift.z, lit = step(fract(a * 57.31 + b * 3.7), 0.74), far = smoothstep(0.02, 0.12, fwidth(q.x));
    vec3 warm = mix(vec3(1.0, 0.56, 0.22), vec3(1.0, 0.68, 0.34), c);
    float room = 0.74 + 0.16 * q.y, open = 0.2 + 0.14 * b;
    // Шторы: складки по бокам, сверху ламбрекен
    float x = abs(q.x), edge = open + 0.1 * (1.0 - q.y) * (1.0 - q.y), cur = smoothstep(edge - 0.01, edge + 0.02, x);
    float fold = mix(0.5 + 0.5 * sin(q.x * 75.0 + 2.0 * sin(q.y * 4.0 + a * 6.0)), 0.5, far);
    vec3 cloth = mix(vec3(1.0, 0.5, 0.2), a > 0.5 ? vec3(1.0, 0.36, 0.18) : vec3(1.0, 0.7, 0.4), 0.5) * (0.42 + 0.28 * fold);
    float val = smoothstep(0.86, 0.88, q.y + 0.02 * sin(q.x * 40.0));
    // Лампа: абажур на столике или под потолком
    vec2 lp = b > 0.45 ? vec2((c - 0.5) * 0.3, 0.3) : vec2((c - 0.5) * 0.2, 0.72);
    vec2 g = (q - lp) * vec2(1.0, 1.6); float shade = smoothstep(0.02, 0.0, max(abs(g.x) - 0.075 + 0.3 * (g.y), abs(g.y) - 0.085));
    vec3 col = warm * (room * 0.86 + 0.42 * exp(-dot(g, g) * 16.0));
    col = mix(col, vec3(0.16, 0.07, 0.03), 0.8 * smoothstep(0.17, 0.155, q.y) * step(0.45, b));   // край стола
    col = mix(col, vec3(1.35, 1.0, 0.6), shade);
    col = mix(col, cloth, max(cur, val) * 0.92);
    totalEmissiveRadiance = col * lit * (0.88 + 0.24 * c);
    diffuseColor.rgb *= mix(0.12, 0.02, lit);
  }
}`;

export function night(material, u, { matte = false, own = 0, surf = false } = {}) {
  const base = material.onBeforeCompile, key = material.customProgramCacheKey.bind(material)();
  material.customProgramCacheKey = () => `${key}:night${+matte}${own}${+surf}`;
  material.onBeforeCompile = (sh, renderer) => {
    base.call(material, sh, renderer);
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('void main() {', () => VERTEX_PARS).replace('#include <project_vertex>', () => VERTEX);
    let fr = sh.fragmentShader.replace('void main() {', () => PARS).replace('#include <lights_fragment_end>', () => light({ matte, own }));
    // Стена дома - только код 1, у светящихся веществ коды от 3
    if (surf) fr = fr.replace('#include <emissivemap_fragment>', () => EMIT).replace('vSurf.w > 0.5', 'vSurf.w > 0.5 && vSurf.w < 1.5');
    // На мокрой дороге огни тянутся длинными дорожками: размытие по вертикали длиннее и чище
    if (matte && !LITE) fr = fr.replace('float spread = 0.1 * wetBlur, lod = max(0.0, log2(spread * mirrorSize.y / 6.0) + 0.4);', 'float spread = 0.2 * wetBlur, lod = max(0.0, log2(spread * mirrorSize.y / 12.0));')
      .replace('for (int i = -6; i <= 6; i++)', 'for (int i = -12; i <= 12; i++)').replace('float(i) / 6.0', 'float(i) / 12.0');
    sh.fragmentShader = fr;
  };
  material.needsUpdate = true;
  return material;
}

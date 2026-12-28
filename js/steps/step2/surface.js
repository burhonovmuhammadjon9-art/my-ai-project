// Материалы. Развёрток у деталей нет: текстура ложится по размерам в метрах
// с той стороны, куда смотрит грань. Что за вещество, записано в вершинах:
// surf = (слой, множитель шероховатости, металл, 1 = стена дома).
import * as THREE from 'three';
import { COUNT, LAYER, TILE } from './textures.js';

const L = LAYER;
// Вещество по цвету вершины из шага 1
const BY_COLOR = new Map();
const kind = (spec, ...hexes) => { for (const h of hexes) BY_COLOR.set(h, spec); };
kind([L.snow, 1, 0, 0], 0xf1f5fa, 0xf2f7fc, 0xf4f8fc, 0xeef3f8, 0xe6ecf2);
kind([L.lime, 1, 0, 0], 0xe9e2d3, 0x9aa1a8, 0xaeb4ba);
kind([L.wood, 0.75, 0, 0], 0xf6f3ea, 0x8d6a45);
kind([L.metal, 0.75, 0.35, 0], 0x23282d, 0x6d7378);
kind([L.slate, 1, 0, 0], 0x59616b);
kind([L.plain, 0.1, 0, 0], 0x53687a, 0x3d4e5c, 0x9fa79a);
kind([L.brick, 1, 0, 0], 0x9a5f4c, 0x80503f);
kind([L.plain, 0.13, 1, 0], 0xc9ced3);
kind([L.plain, 0.3, 0.9, 0], 0xffd046, 0xd9b45a);
kind([L.plain, 1.05, 0, 0], 0x26292d, 0x1c1f22);
kind([L.plain, 0.25, 0, 0], 0xfff4d6, 0xb3221f);

const c = new THREE.Color();
export function tag(geometry, fallback) {
  const col = geometry.attributes.color, out = new Float32Array(col.count * 4);
  for (let i = 0; i < col.count; i++) {
    out.set(BY_COLOR.get(c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).getHex()) ?? fallback, i * 4);
  }
  geometry.setAttribute('surf', new THREE.BufferAttribute(out, 4));
  return geometry;
}

// Острота рёбер по вершинам: сколько поверхность поворачивает на сантиметр. Для сколов
export function tagEdges(geometry) {
  const p = geometry.attributes.position, n = geometry.attributes.normal, ix = geometry.index.array;
  const e = new Float32Array(p.count), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < ix.length; i += 3) for (let k = 0; k < 3; k++) {
    const i1 = ix[i + k], i2 = ix[i + ((k + 1) % 3)];
    d.fromBufferAttribute(p, i2).sub(a.fromBufferAttribute(p, i1));
    const len = d.length();
    if (len < 1e-5) continue;
    // Только выпуклые: нормали расходятся вдоль ребра
    const turn = m.fromBufferAttribute(n, i2).sub(b.fromBufferAttribute(n, i1)).dot(d) / (len * len) / 100;
    if (turn > 0) { e[i1] = Math.max(e[i1], turn); e[i2] = Math.max(e[i2], turn); }
  }
  // Вершины плоских граней не считаются ребром, иначе сколы расползаются по всей плоскости
  for (let i = 0; i < ix.length; i += 3) {
    a.fromBufferAttribute(n, ix[i]); b.fromBufferAttribute(n, ix[i + 1]); d.fromBufferAttribute(n, ix[i + 2]);
    if (a.dot(b) > 0.9998 && a.dot(d) > 0.9998) for (let k = 0; k < 3; k++) e[ix[i + k]] = 0;
  }
  geometry.setAttribute('edge', new THREE.BufferAttribute(e, 1));
  return geometry;
}

const VERTEX_PARS = /* glsl */ `
#ifdef SURF_ROAD
  attribute vec2 street; varying vec2 vStreet;
#else
  attribute vec4 surf; flat varying vec4 vSurf; varying vec3 vLP; flat varying vec3 vShift; varying vec3 vLN;
  #ifdef SURF_PAINT
    attribute float edge; varying float vEdge;
  #endif
#endif
void main() {`;
const VERTEX = /* glsl */ `#include <begin_vertex>
#ifdef SURF_ROAD
  vStreet = street;
#else
  vSurf = surf; vLP = position; vLN = normal; vShift = vec3(0.0);
  #ifdef USE_INSTANCING
    vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    vLP *= sc; vLN /= sc;
    // Сдвиг рисунка, чтобы соседние копии не были близнецами
    float hs = fract(sin(floor(instanceMatrix[3].x * 16.0) * 0.137 + floor(instanceMatrix[3].y * 16.0) * 0.731) * 437.5);
    vShift = vec3(hs, fract(hs * 7.31), fract(hs * 13.7));
  #endif
  #ifdef SURF_PAINT
    vEdge = edge;
  #endif
#endif`;

const PARS = /* glsl */ `
uniform sampler2DArray texColor, texNormal;
const float TILES[${COUNT}] = float[${COUNT}](${TILE.map((t) => t.toFixed(2)).join(', ')});
vec4 sColor(float layer, vec2 uv, vec2 dx, vec2 dy) { vec4 t = textureGrad(texColor, vec3(uv, layer), dx, dy); return vec4(t.rgb * t.rgb * 2.0, t.a); }
vec4 sNormal(float layer, vec2 uv, vec2 dx, vec2 dy) { vec4 t = textureGrad(texNormal, vec3(uv, layer), dx, dy); return vec4(t.rgb * 2.0 - 1.0, t.a); }
vec4 sMask(vec2 uv) { return texture(texColor, vec3(uv, ${L.masks}.0)); }
vec3 bend(vec3 N, vec3 m, vec2 dx, vec2 dy) {
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), a = cross(q1, N), b = cross(N, q0);
  vec3 T = a * dx.x + b * dy.x, B = a * dx.y + b * dy.y;
  float d = max(dot(T, T), dot(B, B)); d = d == 0.0 ? 0.0 : inversesqrt(d);
  return normalize(T * (m.x * d) + B * (m.y * d) + N * m.z);
}
float sfRough, sfMetal, sfAO = 1.0, sfDull = 0.0; vec3 sfN; vec2 sfDx, sfDy;
#ifdef SURF_ROAD
  varying vec2 vStreet;
#else
  flat varying vec4 vSurf; varying vec3 vLP; flat varying vec3 vShift; varying vec3 vLN;
  #ifdef SURF_PAINT
    varying float vEdge; uniform float saltAll;
  #endif
#endif
void main() {`;

const SURFACE = /* glsl */ `#include <color_fragment>
{
  vec3 dPx = dFdx(vLP), dPy = dFdy(vLP), P = vLP, aN = abs(vLN);
  float layer = floor(vSurf.x + 0.5);
  vec3 tint = diffuseColor.rgb;
  if (vSurf.w > 0.5) {
    // Стена: первый этаж из крупного камня, выше кирпич или штукатурка с потёками
    if (P.y < 3.86) { layer = ${L.stone}.0; tint = mix(vec3(0.34, 0.32, 0.3), tint, 0.18); }
    vec2 w = aN.x > aN.z ? P.zy : P.xy;
    vec4 big = sMask(w / vec2(13.0, 19.0) + vShift.xy), run = sMask(w / vec2(5.0, 17.0) + vShift.yz);
    float dirt = smoothstep(0.46, 0.72, big.r) * 0.45 + smoothstep(0.5, 0.75, run.a) * 0.26 + (1.0 - smoothstep(0.0, 1.4, P.y)) * 0.35;
    tint *= 1.0 - 0.62 * clamp(dirt, 0.0, 1.0);
  }
  vec2 uv, dx, dy;
  if (aN.x > aN.y && aN.x > aN.z) { uv = P.zy; dx = dPx.zy; dy = dPy.zy; }
  else if (aN.y > aN.z) { uv = P.zx; dx = dPx.zx; dy = dPy.zx; }
  else { uv = P.xy; dx = dPx.xy; dy = dPy.xy; }
  #ifdef SURF_WOOD
    if (vSurf.w < -0.5) { uv = uv.yx; dx = dx.yx; dy = dy.yx; }   // стойки: волокна вдоль стойки
  #endif
  if (layer == ${L.slate}.0) { uv = -uv.yx; dx = -dx.yx; dy = -dy.yx; }
  float k = 1.0 / TILES[int(layer)];
  uv = uv * k; dx *= k; dy *= k;
  #ifdef USE_INSTANCING
    // Камни и кирпичи сдвигаем только на целый ряд, чтобы швы шли ровно
    uv += layer == ${L.brick}.0 ? floor(vShift.xy * vec2(8.0, 13.0)) / vec2(8.0, 13.0) : layer == ${L.stone}.0 ? vec2(vShift.x, 0.0) : vShift.xy;
  #endif
  vec4 A = sColor(layer, uv, dx, dy), N = sNormal(layer, uv, dx, dy);
  diffuseColor.rgb = tint * A.rgb * mix(1.0, N.a, 0.75);
  sfRough = A.a * vSurf.y; sfMetal = vSurf.z; sfAO = N.a; sfN = N.xyz; sfDx = dx; sfDy = dy;
  #ifdef SURF_CHROME
    // Зеркало почти чистое, лишь редкие мутные пятна
    vec4 m = sMask(uv * 1.7); sfN = vec3(0.0, 0.0, 1.0);
    sfRough = 0.035 + 0.16 * smoothstep(0.58, 0.8, m.g) + 0.2 * smoothstep(0.62, 0.75, m.b) * (1.0 - smoothstep(0.3, 0.7, P.y));
  #endif
  #ifdef SURF_PAINT
    vec4 m1 = sMask(uv * vec2(0.9, 0.6)), m2 = sMask(uv * vec2(2.7, 1.4) + 0.37), m3 = sMask(uv * 3.1 + 0.11);
    sfN = vec3(0.0, 0.0, 1.0);
    // Соль: сплошной налёт снизу, выше разводы и потёки
    float low = max(1.0 - smoothstep(0.3, 0.8, P.y + (m1.r - 0.5) * 0.5), saltAll);
    float salt = low * smoothstep(0.34, 0.66, 0.5 * m2.g + 0.3 * m2.a + 0.35 * m3.b * low + 0.12 * low);
    salt = clamp(salt * 0.7, 0.0, 0.65);
    float ring = smoothstep(0.03, 0.0, abs(m1.g - 0.52)) * low * 0.22;   // высохшие границы луж
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.41, 0.4), clamp(salt + ring, 0.0, 0.85));
    // Сколы на острых рёбрах: светлый грунт по краю, тёмный металл в середине
    vec4 c1 = sMask(P.xz * 1.3 + P.y * 0.9), c2 = sMask(uv * 4.3 + 0.63);
    float at = smoothstep(0.2, 0.45, vEdge) * smoothstep(0.54, 0.62, c1.g) * c2.b;
    float primer = smoothstep(0.5, 0.52, at), steel = smoothstep(0.55, 0.57, at);
    diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(0.42, 0.36, 0.33), primer), vec3(0.075, 0.055, 0.045), steel);
    sfDull = clamp(max(salt * 1.15 + ring, primer), 0.0, 1.0); sfRough = mix(0.42, 0.9, sfDull);
  #endif
}`;

// Дорога: d поперёк (vStreet.x), s вдоль (vStreet.y, повтор 240 м)
const ROAD = /* glsl */ `#include <color_fragment>
{
  vec2 q = vStreet, dx = dFdx(q) / 3.0, dy = dFdy(q) / 3.0; float d = q.x, s = q.y;
  vec4 A = sColor(${L.asphalt}.0, q / 3.0, dx, dy), N = sNormal(${L.asphalt}.0, q / 3.0, dx, dy);
  vec4 S = sColor(${L.snow}.0, q / 3.0 + 0.3, dx, dy), M = sNormal(${L.snow}.0, q / 3.0 + 0.3, dx, dy);
  vec4 m1 = sMask(vec2(d / 23.0, s / 80.0)), m2 = sMask(vec2(d / 7.0 + 0.4, s / 15.0)), m3 = sMask(vec2(d / 2.5, s / 3.0));
  float w = d + (m1.g - 0.5) * 0.35 + (m2.r - 0.5) * 0.12;
  // Колеи: пикап держится на 2,3 м справа, встречные на 2,6 м слева
  vec4 t = (vec4(1.5, 3.1, -1.85, -3.35) - w) / 0.33; t = exp(-t * t);
  float rut = max(max(t.x, t.y), max(t.z, t.w));
  float edge = smoothstep(3.75, 4.75, abs(d) + (m1.r - 0.5) * 2.2 + (m2.g - 0.5) * 1.3 + (m3.r - 0.5) * 0.4);
  vec3 g = (vec3(2.3, -2.6, 0.0) - w) / vec3(0.42, 0.42, 0.5); g = exp(-g * g);
  float mid = max(max(g.x, g.y), g.z * 0.8) * smoothstep(0.42, 0.57, 0.55 * m2.r + 0.3 * m1.b + 0.2 * m3.g);
  float slush = clamp(max(edge, smoothstep(0.25, 0.5, mid) * 0.95) - rut * 0.55 * (1.0 - edge), 0.0, 1.0);
  slush = smoothstep(0.18, 0.62, slush + (m3.g - 0.5) * 0.5 + (S.a - 0.8) * 0.3);

  float wet = clamp(rut * 1.2 + smoothstep(0.55, 0.7, m2.b) * 0.3 + edge * 0.6, 0.0, 1.0);
  vec3 road = vec3(0.1, 0.103, 0.11) * A.rgb * mix(1.0, N.a, 0.7) * mix(1.25, 0.42, wet);
  road += vec3(0.05) * smoothstep(0.5, 0.7, m2.g) * (1.0 - wet);          // белёсая соль
  // Разметка: штрих 3 м через 5, краска держится в основном на бугорках зерна
  float fw = fwidth(d), u = mod(s, 8.0);
  float dash = (1.0 - smoothstep(0.085 - fw, 0.085 + fw, abs(d))) * smoothstep(0.0, 0.05, u) * (1.0 - smoothstep(2.95, 3.0, u));
  dash *= smoothstep(0.36, 0.56, 0.45 * m3.r + 0.25 * m3.b + 0.3 * m2.b + 0.12 * (A.r - 0.6)) * 0.9;
  road = mix(road, vec3(0.6, 0.6, 0.57) * (0.7 + 0.3 * A.g), dash);

  float fresh = smoothstep(4.2, 5.2, abs(d) + (m2.r - 0.5) * 2.0);
  vec3 mush = mix(vec3(0.3, 0.295, 0.29) * (0.65 + 0.7 * m3.r), vec3(0.74, 0.78, 0.84), fresh) * S.rgb * mix(1.0, M.a, 0.8);
  float rim = slush * (1.0 - slush) * 4.0;
  diffuseColor.rgb = mix(road, mush, slush) * (1.0 - 0.3 * rim);
  sfRough = mix(mix(A.a, 0.34, wet * 0.85), mix(0.5, 0.88, fresh), slush);
  sfMetal = 0.0; sfAO = 1.0; sfN = normalize(mix(N.xyz * vec3(mix(1.0, 0.5, wet), mix(1.0, 0.5, wet), 1.0), M.xyz * vec3(1.5, 1.5, 1.0), slush)); sfDx = dx; sfDy = dy;
  /*ROAD_END*/
}`;

export function makeMaterial({ textures, env, defines = {}, physical = false, uniforms = {}, ...params }) {
  const Type = physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const m = new Type({ vertexColors: true, roughness: 1, metalness: 1, envMap: env?.first ?? null, ...params });
  m.defines = { ...m.defines, ...defines };
  const flow = 'ENV_FLOW' in defines, road = 'SURF_ROAD' in defines;
  m.customProgramCacheKey = () => 'step2' + Object.keys(defines).join();
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { texColor: { value: textures.color }, texNormal: { value: textures.normal } }, uniforms);
    if (flow) { sh.uniforms.envNext = env.next; sh.uniforms.envMix = env.mix; }
    sh.vertexShader = sh.vertexShader.replace('void main() {', VERTEX_PARS).replace('#include <begin_vertex>', VERTEX);
    // Рассеянный свет дают лампы сцены, а карта окружения отвечает только за отражения
    let pars = THREE.ShaderChunk.envmap_physical_pars_fragment.replace('return PI * envMapColor.rgb * envMapIntensity;', 'return vec3( 0.0 );');
    if (flow) {
      const from = 'vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );';
      if (!pars.includes(from)) console.warn('step2: чанк отражений изменился, улица в хроме не поедет');
      pars = pars.replace(from, 'vec3 ed = envMapRotation * reflectVec; float el = roughnessToMip( roughness ); vec4 envMapColor = mix( textureLod( envMap, ed, el ), textureLod( envNext, ed, el ), envMix );');
    }
    let f = sh.fragmentShader;
    const swap = (a, b) => { f = f.replace(a, () => b); };
    swap('void main() {', PARS);
    swap('#include <envmap_physical_pars_fragment>', (flow ? 'uniform samplerCube envNext; uniform float envMix;\n' : '') + pars);
    swap('#include <color_fragment>', road ? ROAD : SURFACE);
    swap('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( sfRough * roughness, 0.03, 1.0 );');
    swap('#include <metalnessmap_fragment>', 'float metalnessFactor = sfMetal * metalness;');
    swap('#include <normal_fragment_maps>', 'normal = bend( normal, sfN, sfDx, sfDy );');
    swap('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat *= 1.0 - sfDull; material.clearcoatRoughness = mix( material.clearcoatRoughness, 0.6, sfDull );\n#endif');
    swap('#include <aomap_fragment>', 'reflectedLight.indirectSpecular *= sfAO;');
    sh.fragmentShader = f;
  };
  return m;
}

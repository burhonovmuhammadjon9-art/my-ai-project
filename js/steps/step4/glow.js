// Огоньки: лампочки, звёзды, плафоны, фары. Светят сами, без теней на гранях.
// Каждый огонёк знает свой центр и радиус: если на экране он меньше пикселя,
// вершины раздвигаются до пикселя, а яркость падает во столько же раз по площади.
import * as THREE from 'three';

const srgb = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
export const GOLD = srgb(255, 225, 170), RED = srgb(255, 92, 72), MINT = srgb(178, 255, 214), WHITE = srgb(255, 248, 232), TAIL = srgb(255, 52, 36);

export function glowMaterial(fog) {
  return new THREE.ShaderMaterial({
    // cap: в главном кадре цвет не ярче cap, остаток яркости уходит в альфу для bloom.
    // Иначе сглаживание краёв не работает: и половина от шестикратной яркости - белое
    uniforms: { view: { value: 1000 }, cap: { value: 1000 }, fogColor: { value: fog.color }, fogDensity: { value: fog.density } },
    vertexShader: /* glsl */ `
      attribute vec4 center; attribute vec4 glow; uniform float view; varying vec3 vGlow; varying float vDist;
      void main() {
        mat4 m = modelViewMatrix; vec3 tint = vec3(1.0); float size = 1.0;
        #ifdef USE_INSTANCING
          m = modelViewMatrix * instanceMatrix; size = length(instanceMatrix[1].xyz);
        #endif
        #ifdef USE_INSTANCING_COLOR
          tint = instanceColor.rgb;
        #endif
        vDist = max(0.1, -(m * vec4(center.xyz, 1.0)).z);
        float px = center.w * size * projectionMatrix[1][1] * view * 0.5 / vDist, k = max(1.0, 0.75 / px);
        vGlow = glow.rgb * tint * glow.a / (k * k);
        gl_Position = projectionMatrix * m * vec4(center.xyz + (position - center.xyz) * k, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vGlow; varying float vDist; uniform vec3 fogColor; uniform float fogDensity, cap;
      void main() {
        float f = exp(-fogDensity * fogDensity * vDist * vDist);
        vec3 c = vGlow * f + fogColor * (1.0 - f); float s = max(1.0, max(c.r, max(c.g, c.b)) / cap);
        gl_FragColor = vec4(c / s, s);
      }`,
  });
}

// Вынуть из детали огоньки: треугольники цветов из map (hex -> [цвет, яркость]).
// Связные куски - отдельные огоньки. Возвращает [остаток, огоньки], null - если пусто
export function takeLights(geometry, map) {
  const g = geometry.index ? geometry : geometry.clone().setIndex([...Array(geometry.attributes.position.count).keys()]);
  const p = g.attributes.position, col = g.attributes.color, ix = g.index.array, c = new THREE.Color();
  const hex = Array.from({ length: p.count }, (_, i) => c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).getHex());
  const parent = new Map(), find = (a) => { while (parent.get(a) !== a) a = parent.get(a); return a; };
  const id = (i) => { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 2e4)).join(); if (!parent.has(k)) parent.set(k, k); return k; };
  const rest = [], own = [];
  for (let i = 0; i < ix.length; i += 3) {
    if (!map.has(hex[ix[i]])) { rest.push(ix[i], ix[i + 1], ix[i + 2]); continue; }
    own.push(ix[i], ix[i + 1], ix[i + 2]);
    const a = id(ix[i]);
    for (const k of [1, 2]) parent.set(find(id(ix[i + k])), find(a));
  }
  if (!own.length) return [geometry, null];
  const boxes = new Map(), v = new THREE.Vector3();
  for (const i of own) {
    const r = find(id(i));
    if (!boxes.has(r)) boxes.set(r, new THREE.Box3());
    boxes.get(r).expandByPoint(v.fromBufferAttribute(p, i));
  }
  const pos = [], cen = [], glow = [], size = new THREE.Vector3();
  for (const i of own) {
    const b = boxes.get(find(id(i))), [color, power] = map.get(hex[i]);
    b.getCenter(v); b.getSize(size);
    pos.push(p.getX(i), p.getY(i), p.getZ(i));
    cen.push(v.x, v.y, v.z, Math.max(size.x, size.y, size.z) * 0.4);
    glow.push(color.r, color.g, color.b, power);
  }
  const l = new THREE.BufferGeometry();
  l.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  l.setAttribute('center', new THREE.Float32BufferAttribute(cen, 4));
  l.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 4));
  if (!rest.length) return [null, l];
  const r = g.clone();
  r.setIndex(rest);
  return [r, l];
}

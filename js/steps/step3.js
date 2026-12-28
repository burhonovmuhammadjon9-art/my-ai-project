// Шаг 3. Мокрая дорога: сцена второй раз рисуется камерой, отражённой относительно
// полотна (y = 0), в текстуру в половину экрана, и материал дороги подмешивает её там, где мокро.
import * as THREE from 'three';
import { LITE } from '../lite.js';
import { LAYER as L } from './step2/textures.js';

export default function step3(world) {
  const mirror = new Mirror(world);
  world.mirror = mirror;
  wetRoad(world.mats.road, mirror.uniforms);
  world.resizers.push((w, h, ratio) => mirror.resize(w * ratio, h * ratio));
  const draw = world.draw;
  world.draw = (renderer) => { mirror.render(renderer); draw(renderer); };
  // Карта окружения снимается без зеркала: оно посчитано для другой камеры
  world.ready.unshift(() => { mirror.uniforms.mirrorOn.value = 0; });
  world.ready.push(() => { mirror.uniforms.mirrorOn.value = 1; });
}

// Чего на слабой видеокарте не рисовать в отражении: этого там всё равно не разглядеть
const SMALL = /^(goods|mini|bough|signIron|chimney|dormerTrim|pipe|shopInside|cable|car\dr)/;

class Mirror {
  constructor(world) {
    this.world = world;
    this.target = new THREE.WebGLRenderTarget(2, 2, {
      type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    });
    this.camera = new THREE.PerspectiveCamera();
    this.uniforms = {
      mirrorMap: { value: this.target.texture }, mirrorMatrix: { value: new THREE.Matrix4() },
      mirrorSize: { value: new THREE.Vector2(2, 2) }, mirrorOn: { value: 0 },
    };
  }

  resize(w, h) {
    const k = LITE ? 3 : 2;
    w = Math.max(2, Math.round(w / k)); h = Math.max(2, Math.round(h / k));
    this.target.setSize(w, h);
    this.uniforms.mirrorSize.value.set(w, h);
  }

  render(renderer) {
    // Слабой видеокарте отражение через кадр: матрица остаётся от того же снимка, картинка не съезжает
    if (LITE && this.uniforms.mirrorOn.value && (this.turn = !this.turn) === false) return;
    const { world, camera: c } = this, eye = world.camera;
    eye.updateMatrixWorld();
    // Положение, взгляд и верх зеркально отражены по y. Картинка при этом не выворачивается
    const e = eye.matrixWorld.elements, flip = (v) => { v.y *= -1; return v; };
    const look = flip(new THREE.Vector3(-e[8], -e[9], -e[10]));
    flip(c.position.setFromMatrixPosition(eye.matrixWorld));
    c.up.copy(flip(new THREE.Vector3(e[4], e[5], e[6]))).negate();
    c.lookAt(look.add(c.position));
    c.updateMatrixWorld();
    c.projectionMatrix.copy(eye.projectionMatrix);
    c.projectionMatrixInverse.copy(eye.projectionMatrixInverse);
    this.uniforms.mirrorMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);

    // Полотно в зеркале не нужно, снежинки тоже; мелким деталям хватает упрощённой формы
    const undo = [], hide = (o) => { if (o?.visible) { o.visible = false; undo.push(() => { o.visible = true; }); } };
    for (const chunk of world.chunks.values()) hide(chunk.group.getObjectByName('road'));
    hide(world.snow);
    for (const [name, { near, far }] of world.crowd.kinds) {
      if (!near.mesh) continue;
      if (LITE && SMALL.test(name)) { hide(near.mesh); hide(far?.mesh); continue; }
      if (name.startsWith('goods')) hide(near.mesh);
      else if (far && name !== 'lamp') { const g = near.mesh.geometry; near.mesh.geometry = far.geometry; undo.push(() => { near.mesh.geometry = g; }); }
    }
    const shadows = renderer.shadowMap.autoUpdate, before = renderer.getRenderTarget();
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.render(world.scene, c);
    renderer.setRenderTarget(before);
    renderer.shadowMap.autoUpdate = shadows;
    for (const f of undo) f();
  }
}

const PARS = /* glsl */ `
uniform sampler2D mirrorMap; uniform vec2 mirrorSize; uniform float mirrorOn;
varying vec4 vMirror;
float wetMirror = 0.0, wetBlur = 1.0; vec2 wetBend = vec2(0.0);
void main() {`;

// Продолжение расчёта дороги из шага 2: rut, slush, wet, m1..m3 оттуда
const WET = /* glsl */ `
  // Лужи собираются в колеях и низинах, вытянуты вдоль улицы
  float basin = 0.55 * m1.g + 0.3 * m2.r + 0.15 * m1.r + 0.045 * rut + (m3.r - 0.5) * 0.05;
  float puddle = smoothstep(0.522, 0.545, basin) * (1.0 - smoothstep(0.05, 0.3, slush));
  float film = (1.0 - slush) * clamp(0.62 + 0.38 * wet, 0.0, 1.0);
  diffuseColor.rgb *= mix(1.0, mix(0.62, 0.4, puddle), 1.0 - slush);
  sfRough = mix(sfRough, 0.3, film * 0.8); sfRough = mix(sfRough, 0.06, puddle);
  sfN = normalize(mix(sfN, vec3(0.0, 0.0, 1.0), max(puddle * 0.97, film * 0.35)));
  wetMirror = max(film * 0.8, puddle);
  wetBlur = mix(1.0, 0.035, puddle) * mix(1.0, 0.75, rut * (1.0 - puddle));
  // Искажает только крупный рельеф: мелкое зерно усреднено мипами, иначе была бы рябь
  // (градиенты перпендикулярны, иначе анизотропный фильтр возьмёт слишком подробный мип)
  float broad = max(0.03, max(length(dx), length(dy)));
  vec2 soft = sNormal(${L.asphalt}.0, q / 3.0, vec2(broad, 0.0), vec2(0.0, broad)).xy;
  wetBend = soft * mix(0.12, 0.05, puddle);
/*ROAD_END*/`;

const MIX = /* glsl */ `
if (mirrorOn > 0.5 && wetMirror > 0.003) {
  float cosV = saturate(dot(normalize(vViewPosition), nonPerturbedNormal));
  float F = 0.12 + 0.88 * pow(1.0 - cosV, 2.1);     // чем острее взгляд, тем сильнее зеркало
  vec2 ruv = vMirror.xy / vMirror.w + wetBend * min(1.0, 9.0 / length(vViewPosition));
  float spread = 0.1 * wetBlur, lod = max(0.0, log2(spread * mirrorSize.y / 6.0) + 0.4);
  vec3 sum = vec3(0.0); float n = 0.0;
  for (int i = -6; i <= 6; i++) {                    // размытие только по вертикали, вширь - лишь мип
    float t = float(i) / 6.0, w = exp(-t * t * 2.5);
    sum += w * textureLod(mirrorMap, clamp(ruv + vec2(0.0, t * spread), 0.001, 0.999), lod).rgb; n += w;
  }
  outgoingLight = mix(outgoingLight, sum / n, F * wetMirror);
}
#include <opaque_fragment>`;

function wetRoad(material, uniforms) {
  const base = material.onBeforeCompile, key = material.customProgramCacheKey;
  material.customProgramCacheKey = () => key() + ':wet3';
  material.onBeforeCompile = (sh, renderer) => {
    base(sh, renderer);
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform mat4 mirrorMatrix; varying vec4 vMirror;\nvoid main() {')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vMirror = mirrorMatrix * modelMatrix * vec4( transformed, 1.0 );');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', () => PARS).replace('/*ROAD_END*/', () => WET)
      .replace('#include <opaque_fragment>', () => MIX)
      // Где отражает зеркало, карта окружения молчит, иначе блик был бы двойным
      .replace('reflectedLight.indirectSpecular *= sfAO;', 'reflectedLight.indirectSpecular *= sfAO * ( 1.0 - wetMirror * mirrorOn );');
  };
  material.needsUpdate = true;
}

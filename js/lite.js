// Облегчённый режим для слабых видеокарт: встроенных, мобильных и программной отрисовки.
// Картинка та же, но меньше разрешение, дальность и число мелких деталей.
// ?lite или ?full в адресе страницы выбирают режим вручную.
const WEAK = /Intel.*(HD|UHD|Iris|Graphics Family)|Basic Render|SwiftShader|llvmpipe|Mali|Adreno|PowerVR/i;

function probe() {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return '';
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return name;
}

const page = typeof document !== 'undefined', query = page ? new URLSearchParams(location.search) : null;
export const GPU = page ? probe() : '';
export const TOUCH = page && matchMedia('(pointer: coarse)').matches;   // телефон или планшет
export const LITE = page && !query.has('full') && (query.has('lite') || TOUCH || WEAK.test(GPU));

// Проредить сетку: вершины ближе eps (в метрах детали) сливаются, схлопнувшиеся треугольники
// выбрасываются. Нормали и цвета остаются свои, поэтому блики на кузове не ломаются.
export function thin(geometry, eps) {
  const p = geometry.attributes.position, idx = geometry.index, n = idx ? idx.count : p.count;
  const cells = new Map(), rep = new Int32Array(p.count).fill(-1);
  const at = (v) => {
    if (rep[v] < 0) {
      const key = `${Math.round(p.getX(v) / eps)},${Math.round(p.getY(v) / eps)},${Math.round(p.getZ(v) / eps)}`;
      if (!cells.has(key)) cells.set(key, v);
      rep[v] = cells.get(key);
    }
    return rep[v];
  };
  const keep = [];
  for (let i = 0; i < n; i += 3) {
    const t = [0, 1, 2].map((k) => (idx ? idx.getX(i + k) : i + k)), [a, b, c] = t.map(at);
    if (a !== b && b !== c && a !== c) keep.push(...t);
  }
  const from = p.array.slice(), size = p.itemSize;
  for (const v of keep) for (let k = 0; k < size; k++) p.array[v * size + k] = from[rep[v] * size + k];
  geometry.setIndex(keep);
  p.needsUpdate = true;
}

// После всех шагов: мелкие детали города и пикап, у которых треугольников больше, чем точек на экране
export function thinWorld(world) {
  const EPS = [[/^goods/, 0.05], [/^(signIron|lamp$|car|oncoming)/, 0.045], [/^mini/, 0.05]], done = new Set();
  const go = (g, eps) => { if (!done.has(g)) { done.add(g); thin(g, eps); } };
  for (const [name, { near }] of world.crowd?.kinds ?? []) for (const [re, eps] of EPS) if (re.test(name)) go(near.geometry, eps);
  world.truck.group.traverse((o) => { if (o.isMesh) o.renderOrder ||= -2; });   // не у групп: их порядок важнее неба
  world.truck.group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && /^(paint|chrome|dark|rubber)$/.test(o.name)) go(o.geometry, 0.014); });
}

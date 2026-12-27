// Giant Egg, part 2 - everything is drawn by code. renderAt(t) is a pure function of time.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), W = 720, H = 1280, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
const ss = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const back = k => { k = clamp(k); const c = 1.9; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
const rng = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H); document.body.appendChild(R.domElement);
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.0;
const S = new THREE.Scene(); S.background = new THREE.Color('#f59a4c'); S.fog = new THREE.Fog('#f7a45c', 45, 110);
S.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture; S.environmentIntensity = 0.42;
const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
const hemi = new THREE.HemisphereLight('#fff4e0', '#5a78c8', 1.0); S.add(hemi);
const sun = new THREE.DirectionalLight('#fff0d8', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 24, bottom: -22, near: 1, far: 90 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; sun.shadow.radius = 5;
S.add(sun, sun.target); const fill = new THREE.DirectionalLight('#fff6e6', 0.75); S.add(fill, fill.target);
const M = (color, rough = 0.38, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: rough < 0.5 ? 0.45 : 0, clearcoatRoughness: 0.25, ...extra });
const mesh = (g, m, p, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p && p.add(o); return o; };
const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); f(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const sph = new THREE.SphereGeometry(1, 40, 28), SPH = (m, p, x, y, z, a, b = a, c = a) => { const o = mesh(sph, m, p, x, y, z); o.scale.set(a, b, c); return o; };

// super-ellipsoid: a soft block
const superZ = (x, y, a, b, c, n) => c * Math.pow(Math.max(0, 1 - Math.abs(x / a) ** n - Math.abs(y / b) ** n), 1 / n);
function superE(a, b, c, n = 4) {
  const g = new THREE.SphereGeometry(1, 72, 54), p = g.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = Math.pow(Math.abs(v.x) ** n + Math.abs(v.y) ** n + Math.abs(v.z) ** n, -1 / n); p.setXYZ(i, v.x * k * a, v.y * k * b, v.z * k * c); }
  g.computeVertexNormals(); return g;
}
// tapered curved lock (hair, claw fingers, banana) with optional tip colour
function lock(pts, r, { flat = 1, tip = 0.02, c1, c2, cut = 0.6, seg = 22 } = {}) {
  const cv = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(cv, seg, 1, 12, false), p = g.attributes.position, col = [], a = V(), q = V(), A = new THREE.Color(c1 || '#fff'), B = new THREE.Color(c2 || c1 || '#fff');
  for (let i = 0; i <= seg; i++) { const k = i / seg; cv.getPointAt(k, a); const w = r * Math.max(tip, Math.pow(Math.sin(Math.PI * Math.min(1, 0.32 + k * 0.68)), 0.75));
    for (let j = 0; j <= 12; j++) { const n = i * 13 + j; q.fromBufferAttribute(p, n).sub(a).multiplyScalar(w); q.z *= flat; q.add(a); p.setXYZ(n, q.x, q.y, q.z); const c = k > cut ? B : A; col.push(c.r, c.g, c.b); } }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}

/* ---------- room ---------- */
const room = new THREE.Group(); S.add(room);
const END = 100;
{ const L = 150, wallT = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#f58a35'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f79644' : '#f28230'; g.fillRect(i * 128, 0, 128, h); } });
  wallT.wrapS = wallT.wrapT = THREE.RepeatWrapping; wallT.repeat.set(8, 1);
  const floorT = canvasTex(512, 512, (g) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#3f8fe0' : '#357fd2'; g.fillRect(i * 256, j * 256, 256, 256); } }); floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping; floorT.repeat.set(3, 25);
  const fl = mesh(new THREE.PlaneGeometry(20, L), M('#fff', 0.42, { map: floorT, clearcoat: 0.2 }), room, 0, 0, END - L / 2); fl.rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(L, 26), M('#fff', 0.9, { map: wallT }), room, s * 10, 13, END - L / 2); w.rotation.y = -s * Math.PI / 2;
    mesh(new THREE.BoxGeometry(0.25, 0.9, L), M('#fff6e8', 0.6), room, s * 9.9, 0.45, END - L / 2); }
  const e = mesh(new THREE.PlaneGeometry(20, 26), M('#f58a35', 0.9), room, 0, 13, END); e.rotation.y = Math.PI; mesh(new THREE.BoxGeometry(20, 0.9, 0.25), M('#fff6e8', 0.6), room, 0, 0.45, END - 0.1);
  const ce = mesh(new THREE.PlaneGeometry(20, L), new THREE.MeshBasicMaterial({ color: '#ffe3bd' }), room, 0, 26, END - L / 2); ce.rotation.x = Math.PI / 2; ce.castShadow = ce.receiveShadow = false;
  for (let z = -45; z < END; z += 9) { const o = mesh(new THREE.BoxGeometry(20, .7, .9), new THREE.MeshBasicMaterial({ color: '#ffc98a' }), room, 0, 25.6, z); o.castShadow = o.receiveShadow = false; }
  const r = rng(77), pas = ['#ff7d7d', '#ffd257', '#6fd08c', '#6bb8ff', '#b78cf2', '#ff9f5a'];
  const box = new RoundedBoxGeometry(1, 1, 1, 4, 0.1);
  const sky = canvasTex(256, 256, (g) => { const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#5cb8ff'); q.addColorStop(1, '#d6f1ff'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); g.fillStyle = '#fff'; [[70, 90, 26], [100, 80, 34], [135, 92, 26], [190, 160, 18], [212, 155, 24]].forEach(a => { g.beginPath(); g.arc(...a, 0, 7); g.fill(); }); });
  for (let z = -40; z < END - 4; z += 13) for (const s of [-1, 1]) { const o = new THREE.Group(); o.position.set(s * 9.85, 0, z + (s > 0 ? 6 : 0)); o.rotation.y = -s * Math.PI / 2; room.add(o);
      mesh(new RoundedBoxGeometry(5, 5.4, 0.4, 3, 0.15), M('#fffaf0', 0.5), o, 0, 8.2, 0); const p = mesh(new THREE.PlaneGeometry(4.2, 4.6), new THREE.MeshBasicMaterial({ map: sky, fog: false }), o, 0, 8.2, 0.22); p.castShadow = false; mesh(new THREE.BoxGeometry(0.2, 4.6, 0.16), M('#fffaf0', 0.5), o, 0, 8.2, 0.25); mesh(new THREE.BoxGeometry(4.2, 0.2, 0.16), M('#fffaf0', 0.5), o, 0, 8.2, 0.25);
      let y = 0; for (let k = 0; k < 5; k++) { const q = 1.1 + r() * 0.7, b = mesh(box, M(pas[r() * 6 | 0], 0.55), o, (k % 3 - 1) * 1.75 + r() * 0.3, k < 3 ? q / 2 : 1.5 + q / 2, 1.1 + r() * 0.3); b.scale.setScalar(q); b.rotation.y = (r() - .5) * 0.7; }
      const pot = mesh(new THREE.CylinderGeometry(0.7, 0.5, 1.1, 24), M('#fff', 0.5), o, 4.6, 0.55, 1.1); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, l = mesh(lock([V(0, 0, 0), V(Math.cos(a) * 0.5, 1.4, Math.sin(a) * 0.5), V(Math.cos(a) * 1.3, 2.1, Math.sin(a) * 1.1)], 0.32, { flat: 0.5 }), M('#3fae55', 0.5), o, 4.6, 1, 1.1); } } }

/* ---------- faces: flat 2D cartoon ---------- */
const faceC = document.createElement('canvas'); faceC.width = faceC.height = 768; const fg = faceC.getContext('2d'); const faceT = new THREE.CanvasTexture(faceC); faceT.colorSpace = THREE.SRGBColorSpace; faceT.anisotropy = 8;
function face({ ew = 82, eh = 108, pup = 16, lx = 0, ly = 0, lid = 0, brow = 0, browY = 0, mouth = 'scream', open = 1 }) {
  const g = fg; g.clearRect(0, 0, 768, 768); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#15100f';
  for (const s of [-1, 1]) { const x = 384 + s * 128, y = 300; g.save(); g.beginPath(); g.ellipse(x, y, ew, eh, 0, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.clip(); g.fillStyle = '#15100f'; g.beginPath(); g.arc(x + lx, y + ly, pup, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + lx + pup * .35, y + ly - pup * .35, pup * .3, 0, TAU); g.fill();
    if (lid > 0) { g.fillStyle = '#ffd64e'; g.fillRect(x - 140, y - eh - 10, 280, (eh * 2 + 10) * lid); g.lineWidth = 12; g.beginPath(); g.moveTo(x - 140, y - eh + eh * 2 * lid); g.lineTo(x + 140, y - eh + eh * 2 * lid); g.stroke(); } g.restore();
    g.lineWidth = 11; g.beginPath(); g.ellipse(x, y, ew, eh, 0, 0, TAU); g.stroke();
    g.lineWidth = 20; g.beginPath(); g.moveTo(x - 70, 168 - browY + s * brow * -34); g.quadraticCurveTo(x, 146 - browY, x + 70, 168 - browY + s * brow * 34); g.stroke(); }
  g.lineWidth = 12; const my = 545;
  if (mouth === 'scream') { const w = 96, h = 40 + 95 * open, m = new Path2D(); m.moveTo(384 - w * .75, my - h * .55); m.quadraticCurveTo(384, my - h * .9, 384 + w * .75, my - h * .55); m.quadraticCurveTo(384 + w * 1.35, my + h, 384 + w * .7, my + h); m.lineTo(384 - w * .7, my + h); m.quadraticCurveTo(384 - w * 1.35, my + h, 384 - w * .75, my - h * .55); g.fillStyle = '#7d1220'; g.fill(m); g.save(); g.clip(m); g.fillStyle = '#fff'; g.fillRect(260, my - h, 260, h * .62); g.fillStyle = '#ff6f7d'; g.beginPath(); g.ellipse(384, my + h * 1.05, 70, h * .5, 0, 0, TAU); g.fill(); g.restore(); g.stroke(m); }
  if (mouth === 'grin') { g.beginPath(); g.moveTo(262, my - 45); g.quadraticCurveTo(384, my + 5, 520, my - 70); g.quadraticCurveTo(500, my + 75, 384, my + 72); g.quadraticCurveTo(285, my + 60, 262, my - 45); g.fillStyle = '#fff'; g.fill(); g.stroke(); g.lineWidth = 6; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(262 + i * 50, my - 28 - (i > 2 ? 8 : 0)); g.lineTo(272 + i * 46, my + 66); g.stroke(); } }
  if (mouth === 'crook') { g.beginPath(); g.moveTo(280, my + 5); g.bezierCurveTo(330, my - 35, 360, my + 60, 410, my + 8); g.bezierCurveTo(440, my - 25, 470, my + 20, 500, my - 45); g.stroke(); }
  if (mouth === 'small') { g.beginPath(); g.ellipse(384, my, 26 + 8 * open, 30 + 16 * open, 0, 0, TAU); g.fillStyle = '#7d1220'; g.fill(); g.stroke(); }
  faceT.needsUpdate = true;
}

/* ---------- boy: the same blocky character ---------- */
const boy = new THREE.Group(); S.add(boy); const B = {};
{ const skin = M('#ffd64e', 0.45), knit = canvasTex(256, 256, (g) => { g.fillStyle = '#999'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 32; i++) { g.fillStyle = i % 2 ? '#fff' : '#555'; g.fillRect(i * 8, 0, 5, 256); } }); knit.wrapS = knit.wrapT = THREE.RepeatWrapping; knit.repeat.set(2.5, 1);
  const blue = M('#1f62c9', 0.62), rib = M('#174da3', 0.7, { bumpMap: knit, bumpScale: 2 }), navy = M('#1f2b52', 0.5), shoe = M('#141a30', 0.35), red = M('#e3202a', 0.66, { bumpMap: knit, bumpScale: 1.4 });
  B.body = new THREE.Group(); boy.add(B.body);
  const T = B.torso = new THREE.Group(); T.position.y = 2; B.body.add(T);
  mesh(new RoundedBoxGeometry(2.05, 2, 1.15, 6, 0.24), blue, T, 0, 1.02, 0); mesh(new RoundedBoxGeometry(2.1, 0.28, 1.2, 5, 0.13), rib, T, 0, 0.16, 0);
  const col = mesh(new THREE.SphereGeometry(0.62, 32, 20), M('#fbfbff', 0.6), T, 0, 1.88, 0.18); col.scale.set(1, 0.42, 0.78); const cr = mesh(new THREE.TorusGeometry(0.62, 0.08, 12, 40), rib, T, 0, 1.86, 0.2); cr.rotation.x = 1.25; cr.scale.y = 0.8;
  const arm = s => { const a = new THREE.Group(); a.position.set(s * 1.4, 1.72, 0); T.add(a); mesh(new RoundedBoxGeometry(0.86, 1.5, 0.9, 6, 0.24), blue, a, 0, -0.5, 0); mesh(new RoundedBoxGeometry(0.93, 0.3, 0.97, 5, 0.12), rib, a, 0, -1.18, 0); mesh(superE(0.38, 0.4, 0.42, 3), skin, a, 0, -1.6, 0); const th = mesh(superE(0.14, 0.26, 0.15, 2.5), skin, a, -s * 0.36, -1.5, 0.2); th.rotation.z = s * 0.5; return a; };
  B.aR = arm(-1); B.aL = arm(1);
  const leg = s => { const a = new THREE.Group(); a.position.set(s * 0.53, 2.05, 0); B.body.add(a); mesh(new RoundedBoxGeometry(0.98, 1.75, 1.05, 6, 0.2), navy, a, 0, -0.82, 0); mesh(new RoundedBoxGeometry(1.04, 0.5, 1.45, 6, 0.2), shoe, a, 0, -1.8, 0.16); return a; };
  B.lR = leg(-1); B.lL = leg(1);
  const Hd = B.head = new THREE.Group(); Hd.position.y = 2.02; T.add(Hd); const C = V(0, 0.92, 0), a = 1.02, b = 0.92, c = 0.96, n = 3.4;
  mesh(superE(a, b, c, n), skin, Hd, 0, C.y, 0);
  const fp = new THREE.PlaneGeometry(1.7, 1.7, 40, 40), p = fp.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, superZ(p.getX(i), p.getY(i) - 0.06, a, b, c, n) + 0.012); fp.computeVertexNormals();
  const f = mesh(fp, new THREE.MeshStandardMaterial({ map: faceT, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }), Hd, 0, C.y - 0.06, 0); f.castShadow = false; f.renderOrder = 2;
  const hm = ['#5a2c18', '#6b361c', '#4c2413', '#7a4122'].map(q => M(q, 0.24, { clearcoat: 0.8 })), r = rng(5);
  mesh(new THREE.SphereGeometry(1, 48, 24, 0, TAU, 0, 1.75), hm[2], Hd, 0, C.y + 0.02, -0.12).scale.set(1.13, 1.06, 1.06);
  // fringe
  [[-0.98, 0.92, -.2, .27], [-0.74, 1.16, .12, .3], [-0.46, 1.34, -.2, .27], [-0.16, 1.02, .16, .3], [0.14, 1.36, -.12, .24], [0.42, 1.18, .22, .3], [0.72, 1.3, -.1, .27], [0.98, 0.9, .16, .28], [-.3, 1.42, -.3, .26], [.3, 1.44, .3, .26]].forEach(([x, y, dx, q], i) => { mesh(lock([V(x * 0.4, 1.92, 0.5), V(x * 0.85, 1.8, 1.0), V(x * 1.04 + dx * .4, 1.56, 1.17), V(x * 1.06 + dx, y, 1.1)], q, { flat: 0.75 }), hm[i % 4], Hd); });
  // sides and back
  for (let i = 0; i < 22; i++) { const an = Math.PI * (-0.04 + 1.08 * i / 21), cx = Math.cos(an), sz = -Math.sin(an), l = 0.05 + r() * 0.3; mesh(lock([V(cx * 0.6, 1.75, sz * 0.6), V(cx * 1.12, 1.35, sz * 1.05 + 0.12), V(cx * 1.2, 0.75, sz * 1.1 + 0.14), V(cx * 1.28, 0.12 - l, sz * 1.12 + 0.14)], 0.27, { flat: 1 }), hm[i % 4], Hd); }
  const bn = new THREE.Group(); bn.position.set(0, C.y + 0.42, -0.2); bn.rotation.x = -0.5; Hd.add(bn);
  mesh(new THREE.SphereGeometry(1, 56, 30, 0, TAU, 0, Math.PI / 2), red, bn, 0, 0.06, 0).scale.set(1.24, 1.12, 1.2); const bt = mesh(new THREE.TorusGeometry(1.2, 0.15, 14, 64), red, bn, 0, 0.1, 0); bt.rotation.x = Math.PI / 2; bt.scale.set(1.02, 0.99, 1.4); }

/* ---------- scorpion ---------- */
const PURPLE = '#5b2a9c', DEEP = '#43208a', GREEN = '#8dff2a';
const zig = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = PURPLE; g.fillRect(0, 0, w, h); g.lineJoin = 'miter'; for (const u of [0.14, 0.25, 0.36, 0.64, 0.75, 0.86]) { g.beginPath(); for (let k = 0; k <= 9; k++) { const y = 150 + k * 80, x = u * w + (k % 2 ? 30 : -30); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = GREEN; g.lineWidth = 17; g.stroke(); } });
const band = canvasTex(1024, 256, (g, w, h) => { g.fillStyle = PURPLE; g.fillRect(0, 0, w, h); g.beginPath(); for (let k = 0; k <= 16; k++) { const y = 128 + (k % 2 ? 26 : -26); k ? g.lineTo(k * 64, y) : g.moveTo(0, y); } g.strokeStyle = GREEN; g.lineWidth = 24; g.stroke(); });
const pm = M(PURPLE, 0.3), dm = M(DEEP, 0.32), gm = M(GREEN, 0.28, { emissive: '#3c8a00', emissiveIntensity: 0.35 }), zm = M('#fff', 0.28, { map: zig }), bm = M('#fff', 0.3, { map: band }), glow = M('#a6ff4a', 0.15, { emissive: '#79ff14', emissiveIntensity: 1.1 }), wm = M('#fff', 0.15), om = M('#ff8a12', 0.2), km = M('#120a14', 0.1, { clearcoat: 1 }), hl = new THREE.MeshBasicMaterial({ color: '#fff' });
const cyl = new THREE.CylinderGeometry(1, 1, 1, 18), UP = V(0, 1, 0);
const heartG = (() => { const s = new THREE.Shape(); s.moveTo(0, -0.9); s.bezierCurveTo(-1.6, 0.2, -0.9, 1.25, 0, 0.45); s.bezierCurveTo(0.9, 1.25, 1.6, 0.2, 0, -0.9); return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 4, curveSegments: 20 }); })();
const heartM = M('#ff3f74', 0.2, { emissive: '#ff1f5a', emissiveIntensity: 0.35 });
class Scorp {
  constructor(cute) { this.cute = cute;
    const g = this.g = new THREE.Group(), b = this.b = new THREE.Group(); g.add(b); S.add(g);
    const shell = SPH(zm, b, 0, 4.1, -2.4, 2.95, 3.9, 2.15); shell.rotation.x = Math.PI / 2; shell.scale.set(2.95, 3.9, 2.2); SPH(dm, b, 0, 3.35, -2.2, 2.7, 1.7, 3.6);
    const h = this.h = new THREE.Group(); h.position.set(0, 4, 1.5); b.add(h); const hs = cute ? 1.45 : 1; h.scale.setScalar(hs); SPH(pm, h, 0, 0, 0, 2.25, 1.95, 1.95);
    this.eyes = []; for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * 0.92, 0.42, 1.52); e.rotation.y = s * 0.28; h.add(e); SPH(wm, e, 0, 0, 0, 0.74, 0.78, 0.42);
      const ang = new THREE.Group(), lov = new THREE.Group(); e.add(ang, lov); SPH(om, ang, -s * 0.12, -0.05, 0.27, 0.4, 0.42, 0.2); SPH(km, ang, -s * 0.12, -0.05, 0.4, 0.2, 0.23, 0.12); const q = SPH(hl, ang, -s * 0.12 + 0.12, 0.12, 0.5, 0.07);
      SPH(om, lov, 0, -0.02, 0.14, 0.62, 0.66, 0.32); SPH(km, lov, 0, -0.02, 0.24, 0.5, 0.55, 0.28); SPH(hl, lov, 0.17, 0.2, 0.47, 0.16); SPH(hl, lov, -0.17, -0.2, 0.47, 0.09);
      const br = mesh(new THREE.CapsuleGeometry(0.2, 1.15, 8, 16), M('#24104f', 0.4), h, s * 0.95, 1.15, 1.75); this.eyes.push({ e, ang, lov, br, s }); }
    const arc = (r, a, len) => new THREE.TorusGeometry(r, 0.075, 10, 30, len);
    this.frown = mesh(arc(0.62, 0, 2), km, h, 0, -1.25, 1.72); this.frown.rotation.set(0.3, 0, 0.57); this.smile = mesh(arc(0.62, 0, 2.3), km, h, 0, -0.32, 1.98); this.smile.rotation.set(0.25, 0, Math.PI + 0.42);
    this.roar = SPH(M('#5a0f2a', 0.4), h, 0, -0.85, 1.72, 0.75, 0.45, 0.25); this.fang = [-1, 1].map(s => { const f = mesh(new THREE.ConeGeometry(0.17, 0.42, 16), wm, h, s * 0.42, -0.62, 1.98); f.rotation.x = Math.PI + .2; return f; });
    this.blush = [-1, 1].map(s => { const o = SPH(M('#ff6fae', 0.6), h, s * 1.55, -0.35, 1.28, 0.36, 0.22, 0.14); o.rotation.y = s * 0.75; return o; });
    const cap = (r, m = pm) => { const c = new THREE.Group(), y = mesh(cyl, m, c); const s1 = SPH(m, c, 0, 0, 0, r), s2 = SPH(dm, c, 0, 0, 0, r * 1.12); b.add(c); return { y, s1, s2, r }; };
    this.legs = []; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) this.legs.push({ s, i, a: cap(0.42), c: cap(0.34), f: mesh(new THREE.ConeGeometry(0.36, 0.9, 18), gm, b) });
    this.claws = [-1, 1].map(s => { const w = new THREE.Group(); b.add(w); SPH(pm, w, 0, 0.9, 0, 1.15, 1.45, 0.95);
      const zz = mesh(lock([V(-0.6, 0.75, 0.86), V(-0.25, 1.15, 0.98), V(0.05, 0.75, 1.0), V(0.4, 1.15, 0.94), V(0.7, 0.8, 0.78)], 0.09, { tip: 0.6 }), gm, w);
      const vc = M('#fff', 0.28, { vertexColors: true }); const big = mesh(lock([V(0, 0, 0), V(0.75, 0.9, 0), V(0.75, 2.0, 0), V(-0.05, 2.7, 0)], 0.62, { c1: PURPLE, c2: GREEN, cut: 0.5 }), vc, w, 0.25 * -s, 1.6, 0); if (s > 0) big.scale.x = -1;
      const sm = new THREE.Group(); sm.position.set(s * 0.55, 1.7, 0); w.add(sm); const m2 = mesh(lock([V(0, 0, 0), V(0.5, 0.6, 0), V(0.42, 1.4, 0), V(-0.1, 1.9, 0)], 0.46, { c1: PURPLE, c2: GREEN, cut: 0.5 }), vc, sm); if (s < 0) m2.scale.x = -1; return { s, w, sm, a: cap(0.55), c: cap(0.5) }; });
    this.tail = []; for (let i = 0; i < 9; i++) { const o = SPH(bm, b, 0, 0, 0, 1); this.tail.push(o); }
    this.bulb = new THREE.Group(); b.add(this.bulb); SPH(glow, this.bulb, 0, 0, 0, 1.15); const tp = mesh(lock([V(0, 0, 0.5), V(0, -0.5, 1.2), V(0, -1.3, 1.35), V(0, -1.9, 0.9)], 0.62), glow, this.bulb);
    this.hearts = [0, 1, 2, 3, 4, 5].map(i => { const o = mesh(heartG, heartM, b); o.castShadow = false; return o; });
  }
  set(o, a, b) { const d = V().subVectors(b, a), l = d.length(); o.y.position.copy(a).addScaledVector(d, 0.5); o.y.scale.set(o.r, l, o.r); o.y.quaternion.setFromUnitVectors(UP, d.normalize()); o.s1.position.copy(a); o.s2.position.copy(b); }
  // ph run phase, raise 0..1, hug 0..1, open claws, mood angry|love, amp leg amplitude
  pose({ ph = 0, amp = 1, raise = 0.5, hug = 0, open = 0.4, mood = 'angry', roar = 0, look = 0, tw = 0, heart = 0, t = 0, wave = 0 }) {
    const love = mood !== 'angry'; this.b.position.y = Math.abs(Math.sin(ph)) * 0.45 * amp; this.b.rotation.z = Math.sin(ph) * 0.035 * amp;
    this.h.rotation.set(look + Math.sin(ph * 2) * 0.03 * amp, 0, tw);
    for (const e of this.eyes) { e.ang.visible = !love; e.lov.visible = love; e.br.rotation.set(0.1, 0, Math.PI / 2 + (love ? -e.s * 0.28 : e.s * 0.42)); e.br.position.y = love ? 1.5 : 1.02; e.br.position.z = love ? 1.5 : 1.82; e.br.scale.setScalar(love ? 0.65 : 1); }
    this.frown.visible = !love && roar < 0.05; this.smile.visible = love && roar < 0.05; this.roar.visible = roar >= 0.05; this.roar.scale.set(0.8, 0.12 + 0.55 * roar, 0.25); this.fang.forEach(f => f.visible = !love && roar >= 0.05); this.blush.forEach(f => f.visible = love);
    for (const l of this.legs) { const k = ph + (l.i % 2) * Math.PI + (l.s > 0 ? Math.PI : 0), z = 0.4 - l.i * 1.55, lift = Math.max(0, Math.sin(k)) * 1.3 * amp, sw = Math.cos(k) * 1.25 * amp; const hip = V(l.s * 1.9, 3, z), kn = V(l.s * 3.9, 4.0 + lift * 0.6, z + sw * 0.5 + (l.i - 1.5) * -0.35), ft = V(l.s * 4.7, 0.75 + lift, z + sw + (l.i - 1.5) * -0.7); this.set(l.a, hip, kn); this.set(l.c, kn, ft); l.f.position.copy(ft).add(V(0, -0.35, 0)); l.f.rotation.x = Math.PI; }
    for (const c of this.claws) { const s = c.s, wv = Math.sin(ph + (s > 0 ? 1.4 : 0)) * 0.5 * amp + Math.sin(t * 13 + s) * wave; const sh = V(s * 1.9, 3.3, 1.2); const el = V(lerp(s * 4.3, s * 3.1, hug), lerp(3.2 + raise * 1.6, 1.6, hug) + wv * 0.4, lerp(2.6, 3.4, hug)), wr = V(lerp(s * 4.4, s * 1.75, hug), lerp(3.2 + raise * 4.0, 0.5, hug) + wv, lerp(4.4, 5.1, hug)); this.set(c.a, sh, el); this.set(c.c, el, wr); c.w.position.copy(wr); c.w.scale.setScalar(lerp(1, .5, hug)); c.w.rotation.set(lerp(0.75 - raise * 0.75, 0.15, hug), 0, lerp(-s * 0.15 + s * 0.25, s * 0.2, hug)); c.sm.rotation.z = -s * open * 0.7; }
    const sw = Math.sin(ph * 0.5 + t * 2) * 0.7, cy = this.cute ? .62 : 1, cv = new THREE.CatmullRomCurve3([V(0, 4, -5.6), V(sw * 0.3, 6.3 * cy, -8.0), V(sw * 0.7, 9.3 * cy, -8.2 + cy), V(sw, 11.0 * cy, -4.4), V(sw * 1.1, 10.8 * cy, -2.2)]);
    this.tail.forEach((o, i) => { const k = i / 8, p = cv.getPointAt(k), d = cv.getTangentAt(k), r = lerp(1.35, 0.8, k); o.position.copy(p); o.scale.set(r, 0.95, r); o.quaternion.setFromUnitVectors(UP, d); }); const e = cv.getPointAt(1); this.bulb.position.copy(e).add(V(0, -0.35, 0.9));
    this.hearts.forEach((o, i) => { const k = (heart + i / 6) % 1; o.visible = heart > 0; o.position.set(Math.sin(i * 2.4 + k * 4) * 3.0, 6 + k * 4.2, 2.6 + Math.cos(i * 1.7)); o.scale.setScalar(0.42 * Math.sin(Math.PI * Math.min(1, k * 1.15)) + 0.001); o.rotation.y = Math.sin(t * 4 + i) * 0.5; });
  }
}
const mom = new Scorp(false), baby = new Scorp(true); baby.g.scale.setScalar(0.155);

/* ---------- eggs ---------- */
function eggTex(crack) { return canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#84e02c'; g.fillRect(0, 0, w, h); for (const v of [0.3, 0.5, 0.7]) { g.beginPath(); for (let k = 0; k <= 16; k++) { const y = v * h + (k % 2 ? 38 : -38); k ? g.lineTo(k * 64, y) : g.moveTo(0, y); } g.strokeStyle = '#238a2c'; g.lineWidth = 46; g.stroke(); }
  if (crack > 0) { const r = rng(9); g.strokeStyle = '#17320f'; g.lineJoin = 'round'; for (const sd of [1, -1]) for (const c0 of [256, 768]) { g.beginPath(); g.moveTo(c0, 400); for (let k = 1; k <= 9 * crack; k++) { g.lineTo(c0 + sd * k * 27, 400 + (k % 2 ? 46 : -38) + r() * 14); g.lineWidth = 15; } g.stroke(); } for (let q = 0; q < 6; q++) { g.lineWidth = 8; g.beginPath(); let x = 130 + r() * 260 + (q % 2) * 512, y = 400; g.moveTo(x, y); for (let k = 0; k < 4 * crack; k++) { x += (r() - .5) * 70; y += (q % 3 ? 1 : -1) * 34; g.lineTo(x, y); } g.stroke(); } } }); }
const eggG = (() => { const pts = []; for (let i = 0; i <= 48; i++) { const a = -Math.PI / 2 + Math.PI * i / 48, y = Math.sin(a); pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a)) * (1 - 0.13 * y), y * 1.28)); } return new THREE.LatheGeometry(pts, 64); })();
const crackT = [0, 0.35, 0.7, 1].map(eggTex);
const eggs = [0, 1, 2].map(i => { const g = new THREE.Group(); S.add(g); mesh(eggG, M('#fff', 0.25, { map: crackT[0] }), g, 0, 1.28, 0); return g; });
const half = new THREE.Group(); { const N = 96, Kk = 20, P = [], uv = [], ix = []; for (let j = 0; j <= Kk; j++) for (let i = 0; i <= N; i++) { const zz = Math.abs(((i / N * 12) % 1) - .5) * 2, top = 0.05 + zz * 0.24, a = lerp(-Math.PI / 2, top, j / Kk), th = i / N * TAU, y = Math.sin(a), r = Math.cos(a) * (1 - 0.1 * y); P.push(Math.cos(th) * r, y * 1.05, Math.sin(th) * r); uv.push(i / N, 0.5 + a / Math.PI); } for (let j = 0; j < Kk; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  const ht = canvasTex(1024, 1024, (c, w, h) => { c.fillStyle = '#84e02c'; c.fillRect(0, 0, w, h); for (const v of [0.58, 0.76]) { c.beginPath(); for (let k = 0; k <= 24; k++) { const y = v * h + (k % 2 ? 30 : -30); k ? c.lineTo(k * 1024 / 24, y) : c.moveTo(0, y); } c.strokeStyle = '#238a2c'; c.lineWidth = 34; c.stroke(); } });
  mesh(g, M('#fff', 0.28, { map: ht }), half); const inn = mesh(g, M('#f3f0c9', 0.7, { side: THREE.BackSide }), half); inn.scale.setScalar(0.965); inn.castShadow = false; }
half.scale.setScalar(0.98);

/* ---------- props ---------- */
const pas = ['#ff7d7d', '#ffd257', '#6fd08c', '#6bb8ff', '#b78cf2', '#ff9f5a'], cubeG = new RoundedBoxGeometry(1, 1, 1, 5, 0.11);
const cubes = [...Array(34)].map((_, i) => { const o = mesh(cubeG, M(pas[i % 6], 0.5), S); return o; });
const balls = [...Array(70)].map((_, i) => SPH(M(pas[(i * 5) % 6], 0.55), S, 0, 0, 0, 0.85));
const peel = new THREE.Group(); S.add(peel); { const y = M('#ffe04a', 0.45), inn = M('#fff6c8', 0.7); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4, c = Math.cos(a), s = Math.sin(a); mesh(lock([V(0, 0.75, 0), V(c * 0.35, 0.72, s * 0.35), V(c * 0.95, 0.25, s * 0.95), V(c * 1.6, 0.08, s * 1.6)], 0.3, { flat: 1 }), y, peel); } mesh(new THREE.CylinderGeometry(0.1, 0.17, 0.5, 12), M('#7a5a1c', 0.6), peel, 0, 1.0, 0); }
const puffM = new THREE.MeshStandardMaterial({ color: '#fff', transparent: true, opacity: 0.6, roughness: 1 }); const puffs = [...Array(26)].map(() => { const o = SPH(puffM.clone(), S, 0, 0, 0, 1); o.castShadow = false; return o; });
const stars = [...Array(12)].map(() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? 0.42 : 1; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } const o = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelSize: 0.08, bevelThickness: 0.08 }), M('#ffe03a', 0.2, { emissive: '#ffb400', emissiveIntensity: 0.6 }), S); return o; });

/* ---------- helpers ---------- */
function runBoy(z, ph, { x = 0, ry = 0, amp = 1, armR = null, lean = 0.12, headY = 0, headX = 0 } = {}) {
  boy.visible = true; boy.position.set(x, 0, z); boy.rotation.set(0, ry, 0); B.body.position.y = Math.abs(Math.sin(ph)) * 0.4 * amp; B.body.rotation.x = lean; B.body.rotation.z = Math.sin(ph) * 0.045 * amp;
  B.lR.rotation.x = Math.sin(ph) * 1.0 * amp; B.lL.rotation.x = -Math.sin(ph) * 1.0 * amp; B.aL.rotation.set(-1.28, 0, -0.42); B.aR.rotation.set(-1.28, 0, 0.42); if (armR) B.aR.rotation.set(...armR);
  B.head.rotation.set(headX + Math.sin(ph * 2) * 0.04 * amp, headY, Math.sin(ph) * 0.05 * amp);
}
function hold(ph, t, { happy = 1, roar = 0 } = {}) { B.torso.add(half); half.position.set(0, 0.45, 1.6); half.visible = true; half.add(baby.g); baby.g.visible = true; baby.g.position.set(0, -0.18, 0.02); baby.g.rotation.set(-0.1, Math.sin(t * 5) * 0.12, Math.sin(t * 11) * 0.07); baby.g.scale.setScalar(0.135); baby.pose({ ph: 0, amp: 0, raise: 0.85, open: 0.5 + 0.5 * Math.sin(t * 16), mood: 'cute', wave: 0.8 * happy, t, roar }); }
function momAt(x, z, ry, p) { mom.g.visible = true; mom.g.position.set(x, 0, z); mom.g.rotation.set(0, ry, 0); mom.g.scale.setScalar(1.65); mom.pose(p); }
function light(z, x = 0, dx = 7, dz = 11, k = 1) { sun.target.position.set(x, 2, z); sun.position.set(x + dx, 20, z + dz); sun.intensity = 2.5 * k; fill.position.copy(cam.position); fill.target.position.set(x, 3, z); fill.intensity = 0.75 * k; hemi.intensity = 1.0 * k; S.environmentIntensity = 0.42 * k; sun.color.set('#fff0d8'); }
function look(px, py, pz, tx, ty, tz, fov = 45, sh = 0, t = 0) { cam.fov = fov; cam.updateProjectionMatrix(); const n = (a, b) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1) * 0.4; cam.position.set(px + n(37, 23) * sh, py + n(41, 29) * sh, pz); cam.lookAt(tx + n(31, 19) * sh * .5, ty + n(43, 17) * sh * .5, tz); }
const hop = (i, t) => { const s = 1 + (i % 3) * .3, k = (t * s + i * .37) % 1; return 4 * k * (1 - k) * (1.2 + (i % 4) * .5); };
function dust(z, t, n = 14, x = 0, w = 1.2) { for (let i = 0; i < n; i++) { const k = (t * 2.4 + i / n) % 1, o = puffs[i]; o.visible = true; o.position.set(x + Math.sin(i * 7.3) * w * (1 + k), 0.25 + k * 0.9, z - 0.6 - k * 5); o.scale.setScalar(0.16 + k * 0.5); o.material.opacity = 0.55 * (1 - k); } }
const SP = 12.5, PH = 15.5;

/* ---------- timeline ---------- */
function s1(t) { const z = -28 + t * SP, ph = t * PH; const say = ss(0.35, 0.5, t) * (1 - ss(1.35, 1.6, t)); face({ mouth: 'scream', open: 0.45 + 0.7 * say + 0.12 * Math.sin(t * 40) * say, pup: 15, lx: Math.sin(t * 23) * 5, browY: 14 + 10 * say, brow: -0.4 }); runBoy(z, ph, { x: Math.sin(t * 2.1) * 0.9, headX: -0.1 * say }); hold(ph, t);
  const gap = 13.2 - 1.6 * ss(1.8, 2.6, t) + 0.8 * Math.sin(t * 2); momAt(Math.sin(t * 1.7) * 0.7, z - gap, 0, { ph: t * 11, raise: 0.62 + 0.3 * Math.sin(t * 5), open: 0.5 + 0.5 * Math.sin(t * 17), roar: 0.35 + 0.45 * ss(1.7, 2.1, t) * (1 - ss(3, 3.4, t)), t }); dust(z, t);
  cubes.forEach((o, i) => { o.visible = true; const q = -34 + i * 2.1, x = (i % 2 ? 1 : -1) * (4.6 + (i * 13 % 7) * .45); o.scale.setScalar(1 + (i % 3) * .28); const near = clamp(1 - Math.abs(q - z + 5) / 12); o.position.set(x, 0.6 + hop(i, t * 1.7) * near * 1.6, q); o.rotation.set(near * t * 3 * (i % 2 ? 1 : -1), i, near * t * 2.2); });
  const d = 13.4 - 1.6 * ss(0.2, 1, t) + 1.4 * ss(2, 3.4, t); look(-1.2 + Math.sin(t * 1.3) * 1.8, 3.0 + 1.6 * ss(1.6, 3.6, t), z + d, 0, 6.3, z - 2.5, 53, 0.1, t); light(z - 4); }
function s2(t0) { const t = t0 - 4, zp = 14, z = 2 + t * SP, ph = t0 * PH; const say = ss(0.5, 0.62, t) * (1 - ss(1.1, 1.3, t)); face(t < 1.6 ? { mouth: 'scream', open: 0.25 + 0.7 * say, brow: 0.9, pup: 22, lx: -10, eh: 92 } : { mouth: 'scream', open: 0.9, pup: 13, browY: 16, lx: -26 }); const thr = ss(0.45, 0.6, t) * (1 - ss(1.2, 1.5, t)); runBoy(z, ph, { headY: 0.15 - 0.75 * ss(1.55, 1.75, t), armR: thr > 0 ? [lerp(-1.28, -3.0, thr) + Math.sin(t * 30) * 0.1, 0, lerp(0.42, -0.5, thr)] : null }); hold(ph, t0); dust(z, t0);
  const mz = z - 16.5, hit = (zp + 16.5 - 6 - 2) / SP; momAt(0, mz, 0, { ph: t0 * 11, raise: 0.35 + 0.5 * ss(hit - .3, hit, t), open: 0.6, roar: ss(hit - .25, hit, t), t: t0 });
  cubes.forEach((o, i) => { o.visible = i < 30; const c = i % 5, r = Math.floor(i / 5), sc = 1.55; const hx = (c - 2) * 1.62 + (r % 2) * .3, hy = 0.78 + r * 1.55, hz = zp + ((i * 7) % 3 - 1) * .18; const k = clamp((t - (0.72 + r * 0.07 + (i * 3 % 5) * .025)) / 0.38); const by = hy + (1 - k * k) * 15; let p = V(hx, by, hz), rot = [0, (i % 3 - 1) * .12, 0]; if (t > hit) { const q = t - hit, vx = (c - 2) * 4.2 + Math.sin(i * 5) * 3 - 1.5, vy = 7 + (i * 11 % 7) * 1.6, vz = 11 + (i * 5 % 6) * 2.6; let y = hy + vy * q - 15 * q * q; if (y < .78) y = .78 + Math.abs(Math.sin(q * 6 + i)) * .5 * Math.exp(-q); p = V(clamp(hx + vx * q, -8.6, 8.6), y, hz + vz * q * (y > 1.4 ? 1 : .85)); rot = [q * (4 + i % 5), q * 3, q * (i % 4)]; } o.position.copy(p); o.rotation.set(...rot); o.scale.setScalar(sc); });
  const f = lerp(z - 2, zp + 5 + Math.max(-.5, t - hit) * SP * .85, ss(1.45, 2.05, t)); look(-7.6, 5.0 + 1.6 * ss(1.3, 2, t), f + 17.5, 0.3, 5.2, f - 2.5, 50, 0.07 + 0.35 * Math.exp(-Math.max(0, t - hit) * 4) * (t > hit), t0); light(f - 2, 0, -7, 11); }
function s3(t0) { const t = t0 - 7, zb = 38; cubes.forEach((o, i) => { o.visible = i < 16; const q = 20 + i * 4; o.scale.setScalar(1.2); o.position.set((i % 2 ? 1 : -1) * 7.6, .6, q); o.rotation.set(0, i, 0); });
  if (t < 1.25) { const z = zb - 0.85 * SP + t * SP, ph = t0 * PH, say = ss(0.2, 0.32, t) * (1 - ss(0.85, 1.05, t)); face({ mouth: 'scream', open: 0.3 + 0.55 * say * (0.7 + 0.3 * Math.sin(t * 28)), brow: 0.8, pup: 24, eh: 95 }); const th = ss(0.78, 0.98, t); runBoy(z, ph, { armR: [lerp(-2.9, -0.2 + 1.0, th), 0, -0.45 + .2 * th] }); hold(ph, t0); dust(z, t0); peel.visible = true; const hp = V(); boy.updateMatrixWorld(true); B.aR.localToWorld(hp.set(0, -1.9, 0)); if (t < .84) { peel.position.copy(hp); peel.scale.setScalar(.75); peel.rotation.set(0, t * 3, 0); } else { const q = clamp((t - .84) / .4); peel.position.set(lerp(hp.x, 0, q), lerp(hp.y, 0, q * q) + Math.sin(q * 3.1) * 1.2, lerp(hp.z, z - 4, q)); peel.rotation.set(q * 6.28, 0, 0); }
    momAt(0, z - 16, 0, { ph: t0 * 11, raise: 0.6, open: .6, roar: .4, t: t0 }); look(-1.8, 3.6, z + 11, -0.4, 5.3, z - 2, 49, .06, t0); light(z - 2); return; }
  if (t < 2.85) { boy.visible = false; const q = t - 1.25, slip = 0.42; peel.visible = true; peel.position.set(0, 0, zb); peel.scale.setScalar(1.15); let mz, ry = 0, tilt = 0, up = 0, amp = 1, ph = t0 * 11; const v = 13; if (q < slip) mz = zb - 5 - (slip - q) * v; else { const u = q - slip; mz = zb - 5 + u * 15.5; ry = u * 8.6; tilt = -0.42 * Math.sin(clamp(u / .85) * Math.PI); up = 3 * Math.sin(clamp(u / .72) * Math.PI); ph = t0 * 34; peel.position.set(u * 4, Math.max(0, 7 * u - 9 * u * u), zb - u * 5); peel.rotation.set(u * 9, 0, u * 7); }
    const zc = zb + 13, hit = slip + (zc - 5 - zb + 5) / 15.5; const mzz = Math.min(mz, zc - 5 + Math.max(0, q - hit) * 1.2); momAt(0, mzz, (q < hit ? ry : 0) / ((hit - slip) * 8.6) * TAU, { ph, amp: q < slip ? 1 : q < hit ? 1.25 : .5, raise: 1, open: 1, roar: 1, t: t0 }); mom.g.rotation.x = tilt; mom.g.position.y = q < hit ? up : 0;
    balls.forEach((o, i) => { o.visible = true; const a = i * 2.4, r = 0.55 * Math.sqrt(i % 24) * 1.0, ly = Math.floor(i / 24); const hx = Math.cos(a) * r * 1.7, hz = zc + Math.sin(a) * r * 1.1 + 1.5, hy = .85 + ly * 1.45; let p = V(hx, hy, hz); if (q > hit) { const u = q - hit; let y = hy + (6 + (i * 7 % 9) * 1.6) * u - 16 * u * u; if (y < .85) y = .85 + Math.abs(Math.sin(u * 7 + i)) * .7; p = V(clamp(hx * (1 + u * 2.6) + Math.sin(i * 3) * 5 * u, -9, 9), y, hz + Math.cos(i * 5) * 8 * u + 2 * u); } o.position.copy(p); });
    stars.forEach((o, i) => { o.visible = q > hit; const a = i / 12 * TAU + t0 * 3; o.position.set(Math.cos(a) * 4.5, 11.5 + Math.sin(a * 2) * .6, mzz + 3 + Math.sin(a) * 4); o.scale.setScalar(.6); o.rotation.y = t0 * 4; });
    const f = lerp(zb, zb + 7, ss(.3, 1.2, q)); look(-7.6, 7 + 2 * ss(.4, 1.2, q), f + 27 * lerp(.72, 1, ss(.2, .8, q)), 0, 5.0, f, 52, .04 + .45 * Math.exp(-Math.max(0, q - hit) * 5) * (q > hit), t0); light(f + 1, 0, -7, 11); return; }
  const q = t - 2.85; face({ mouth: 'grin', lid: .42, pup: 30, eh: 88, lx: -4, brow: -.6, browY: 8 + 12 * Math.abs(Math.sin(q * 9)) }); runBoy(60, 0, { amp: 0, lean: -0.05, headX: .02 + .05 * Math.sin(q * 12), headY: -.12, armR: null }); B.head.rotation.z = .1; hold(0, t0); look(-.9, 4.7, 68.2 - q * 1, 0, 4.55, 60, 43); light(59);
  balls.forEach((o, i) => { o.visible = i < 40; const u = (q * 1.2 + i * .13) % 1; o.position.set(Math.sin(i * 9) * 6, .85 + 4 * u * (1 - u) * (3 + i % 3), 48 - (i % 9)); }); }
const ZB = END - 7;
function s4(t0) { const t = t0 - 10.5; cubes.forEach((o, i) => { o.visible = i < 8; o.scale.setScalar(1.5); o.position.set((i % 2 ? 1 : -1) * (6 + (i % 3)), .75 + (i > 5 ? 1.5 : 0), END - 2.4 - (i % 4) * 1.2); o.rotation.set(0, i, 0); });
  if (t < 1.35) { const k = ss(0, .55, t), z = lerp(ZB - 6, ZB + 3.6, k), ph = t0 * PH; face({ mouth: 'small' }); const turn = ss(.85, 1.1, t); runBoy(z, ph, { amp: 1 - ss(.45, .6, t), lean: lerp(.12, -.14, ss(.5, .6, t)) * (1 - .8 * turn), headY: turn * 2.4 }); face({ mouth: 'scream', open: .55 * turn, pup: 14, browY: 16 }); hold(ph, t0); momAt(0, lerp(ZB - 34, ZB - 19, ss(.4, 1.3, t)), 0, { ph: t0 * 7, raise: .4 + .6 * ss(.6, 1.2, t), open: .8, t: t0 }); look(-2.2, 6.4, ZB - 10.5, 0, 6.4, ZB + 6, 55, .03, t0); light(ZB, 0, 0, -34, lerp(1, .72, k)); sun.position.set(0, 15, ZB - 48); sun.target.position.set(0, 6, ZB); return; }
  const q = t - 1.35, k = ss(0, 1.6, q); face({ mouth: 'small', open: .2 + .15 * Math.sin(t0 * 30), pup: 11, lx: Math.sin(t0 * 34) * 3 + lerp(0, 24, ss(1.0, 1.25, q)), ly: -lerp(0, 34, ss(1.0, 1.25, q)), browY: 20, brow: -.7 }); runBoy(ZB, 0, { amp: 0, lean: 0, headX: 0 }); boy.position.x = Math.sin(t0 * 47) * .035; hold(0, t0, { happy: .5 }); momAt(0, ZB - lerp(14, 10.2, k), 0, { ph: q * 5, amp: .35 * (1 - k), raise: .95, open: .4 + .3 * Math.sin(t0 * 6), look: lerp(-.1, .22, k), t: t0 }); mom.g.position.y = lerp(1.8, 0.3, k); look(-.35, 4.5, ZB + lerp(13.5, 9.4, k), 0, lerp(7.2, 6.4, k), ZB - 1, 50, .015, t0); light(ZB, 0, 6, 10, lerp(.9, .5, k)); sun.color.set('#d9b8ff'); }
function s5(t0) { const t = t0 - 13.5; if (t < .95) { face({ mouth: 'small', open: .1, pup: 16, ly: 40, browY: 16 }); runBoy(ZB, 0, { amp: 0, lean: 0, headX: .25 }); const say = ss(.2, .28, t) * (1 - ss(.4, .46, t)) + ss(.5, .56, t) * (1 - ss(.72, .8, t)); hold(0, t0, { roar: say }); baby.g.position.y += .1 * Math.abs(Math.sin(t * 9)); baby.pose({ amp: 0, raise: 1, open: .6 + .4 * Math.sin(t0 * 14), mood: 'cute', wave: .9, t: t0, roar: say * .9, look: -.25 }); momAt(0, ZB - 10.2, 0, { amp: 0, raise: .9, t: t0 }); look(.5, 4.4, ZB + 6.3 - t * .5, 0, 3.55, ZB + 1.4, 42); light(ZB, 0, 5, 10, .8); return; }
  if (t < 1.7) { const q = t - .95, lv = q > .28; boy.visible = false; const p = lv ? 1 + .14 * Math.sin(clamp((q - .28) / .3) * Math.PI) : 1; momAt(0, ZB - 7, 0, { amp: 0, raise: lv ? .5 : .9, open: .4, mood: lv ? 'love' : 'angry', t: t0, heart: lv ? q * .9 : 0, look: .05, tw: lv ? .1 * Math.sin(q * 9) : 0 }); mom.eyes.forEach(e => e.e.scale.setScalar(p)); look(0, 7.6, ZB + 12.5, 0, 7.6, ZB - 5, 48); light(ZB - 4, 0, 5, 12, lv ? 1.05 : .55); return; }
  hug(t0, ss(0, .35, t - 1.7), 'crook'); }
function hug(t0, k, m, zoom = 0) { const sq = Math.sin(t0 * 5) * .05; face(m === 'crook' ? { mouth: 'crook', pup: 26, lid: .16, lx: Math.sin(t0 * 3) * 4, brow: -.8, browY: 6, eh: 98 } : { mouth: 'scream', open: 1.0, pup: 9, ew: 92, eh: 122, browY: 26, lx: Math.sin(t0 * 60) * 3 }); runBoy(ZB, 0, { amp: 0, lean: 0 }); B.head.rotation.z = m === 'crook' ? -.12 + sq : 0; boy.scale.set(1 - .07 * k, 1 + .05 * k, 1); hold(0, t0); momAt(0, ZB - lerp(9, 7.4, k), 0, { amp: 0, raise: .4, hug: k, open: .1, mood: 'love', t: t0, heart: t0 * .45, tw: -.13 + sq, look: .16 }); mom.g.position.y = .5; look(-.3, 5, ZB + lerp(14.5, 9.4, zoom), 0, lerp(6.3, 5.2, zoom), ZB - 1, 50); light(ZB, 0, 6, 11); }
function s6(t0) { const t = t0 - 16; if (t < 1.25) { boy.visible = false; eggs.forEach((e, i) => { e.visible = true; e.position.set([-3.1, 0, 3.1][i], 0, ZB - 24 + [0, 2.4, 0][i]); e.scale.setScalar(1.75); const a = ss(.05, .3, t) * (1 + ss(.5, .7, t)); e.rotation.set(Math.sin(t0 * 31 + i * 2) * .04 * a, i * .9 - .2, Math.sin(t0 * 26 + i * 1.7) * .1 * a); e.position.y = Math.abs(Math.sin(t0 * 15 + i)) * .22 * a; const st = clamp((t - .4 - i * .08) / .55); e.children[0].material.map = crackT[Math.min(3, Math.ceil(st * 3))]; }); cubes.forEach((o, i) => { o.visible = i < 9; o.scale.setScalar(1.5); o.position.set((i % 2 ? 1 : -1) * (5.6 + i % 3), .75, ZB - 31 - (i % 4) * 2); o.rotation.set(0, i, 0); }); look(0, 3.6, ZB - 24 + lerp(23, 19.5, ss(0, 1.2, t)), 0, 3.2, ZB - 24, 46, .03 * ss(.4, .6, t), t0); light(ZB - 24, 0, 6, 11); return; } hug(t0, 1, 'shock', back((t - 1.25) / .3)); }
window.DUR = 18;
window.renderAt = t => { for (const o of [...cubes, ...balls, ...puffs, ...stars, ...eggs, peel, mom.g, boy, half]) o.visible = false; boy.scale.set(1, 1, 1); boy.position.x = 0; mom.eyes.forEach(e => e.e.scale.setScalar(1)); boy.visible = true;
  (t < 4 ? s1 : t < 7 ? s2 : t < 10.5 ? s3 : t < 13.5 ? s4 : t < 16 ? s5 : s6)(t); R.render(S, cam); };
window.READY = true;

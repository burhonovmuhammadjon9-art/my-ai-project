// Сборка геометрии из простых тел в одну сетку с цветами в вершинах.
import * as THREE from 'three';
import { place } from './street.js';

const color = new THREE.Color();
const ab = new THREE.Vector3(), ac = new THREE.Vector3();

export class Builder {
  constructor(origin = 0) {
    this.origin = origin;   // для кусков улицы: forward() начала куска
    this.pos = []; this.nor = []; this.col = [];
  }

  // Четырёхугольник, вершины против часовой стрелки, если смотреть снаружи
  quad(a, b, c, d, hex) {
    const n = ab.subVectors(b, a).cross(ac.subVectors(c, a)).normalize();
    color.set(hex);
    for (const p of [a, b, c, a, c, d]) {
      this.pos.push(p.x, p.y, p.z);
      this.nor.push(n.x, n.y, n.z);
      this.col.push(color.r, color.g, color.b);
    }
    return this;
  }

  geometry(geo, matrix, hex) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (matrix) g.applyMatrix4(matrix);
    const { position, normal } = g.attributes;
    color.set(hex);
    for (let i = 0; i < position.count; i++) {
      this.pos.push(position.getX(i), position.getY(i), position.getZ(i));
      this.nor.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.col.push(color.r, color.g, color.b);
    }
    return this;
  }

  // Коробка по границам. top - насколько сужается верх: { x, front, back } в метрах
  box(x1, x2, y1, y2, z1, z2, hex, { matrix, top } = {}) {
    const g = new THREE.BoxGeometry(x2 - x1, y2 - y1, z2 - z1);
    g.translate((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    if (top) {
      const { x = 0, front = 0, back = 0 } = top;
      const p = g.attributes.position, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) < (y1 + y2) / 2) continue;
        p.setX(i, p.getX(i) + (p.getX(i) > mx ? -x : x));
        p.setZ(i, p.getZ(i) + (p.getZ(i) > mz ? -back : front));
      }
    }
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    return this.geometry(flat, matrix, hex);
  }

  // Цилиндр вдоль оси x (колёса, крылья)
  cylinderX(x1, x2, y, z, r, hex, { matrix, start = 0, sweep = Math.PI * 2, sides = 18 } = {}) {
    const g = new THREE.CylinderGeometry(r, r, x2 - x1, sides, 1, false, start, sweep);
    g.rotateZ(Math.PI / 2).translate((x1 + x2) / 2, y, z);
    return this.geometry(g, matrix, hex);
  }

  cone(x, y, z, r, h, hex, sides = 10) {
    return this.geometry(new THREE.ConeGeometry(r, h, sides).translate(x, y + h / 2, z), null, hex);
  }

  point(s, d, y) { return place(new THREE.Vector3(), s, d, y, this.origin); }

  // Матрица предмета, стоящего на улице и повёрнутого вдоль неё
  frame(s, d, headingAngle, y = 0) {
    return new THREE.Matrix4().makeRotationY(-headingAngle).setPosition(this.point(s, d, y));
  }

  // Плоская полоса вдоль улицы, изгибается вместе с ней
  strip(s1, s2, d1, d2, y, hex, step = 4) {
    const n = Math.max(1, Math.round((s2 - s1) / step));
    for (let i = 0; i < n; i++) {
      const a = s1 + ((s2 - s1) * i) / n, b = s1 + ((s2 - s1) * (i + 1)) / n;
      this.quad(this.point(a, d1, y), this.point(a, d2, y), this.point(b, d2, y), this.point(b, d1, y), hex);
    }
    return this;
  }

  // Коробка в координатах улицы: углы лежат точно на своих s и d,
  // поэтому соседние коробки стыкуются без щелей и на повороте
  streetBox(s1, s2, d1, d2, y1, y2, hex) {
    const p = (s, d, y) => this.point(s, d, y);
    this.quad(p(s1, d1, y2), p(s1, d2, y2), p(s2, d2, y2), p(s2, d1, y2), hex);
    this.quad(p(s1, d2, y1), p(s2, d2, y1), p(s2, d2, y2), p(s1, d2, y2), hex);
    this.quad(p(s2, d1, y1), p(s1, d1, y1), p(s1, d1, y2), p(s2, d1, y2), hex);
    this.quad(p(s1, d1, y1), p(s1, d2, y1), p(s1, d2, y2), p(s1, d1, y2), hex);
    this.quad(p(s2, d2, y1), p(s2, d1, y1), p(s2, d1, y2), p(s2, d2, y2), hex);
    return this;
  }

  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return new THREE.Mesh(g, material);
  }
}

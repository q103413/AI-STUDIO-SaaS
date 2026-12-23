import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V = [number, number, number];
export type Material = T.Material;
export const PI = Math.PI,
  TAU = PI * 2;
export const { cos, sin } = Math;
export function material(color: string, metalness = 0.1, roughness = 0.42) {
  return new T.MeshStandardMaterial({ color, metalness, roughness });
}
export function luminous(color: string, strength = 1) {
  const m = material(color, 0.08, 0.22);
  m.emissive.set(color);
  m.emissiveIntensity = strength;
  return m;
}
export function part(root: T.Group, name: string, spread: V) {
  const p = new T.Group();
  p.name = name;
  p.userData.spread = new T.Vector3(...spread);
  root.add(p);
  return p;
}
export function mesh(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  m: Material,
  at: V,
  rotation: V = [0, 0, 0],
) {
  const obj = new T.Mesh(geometry, m);
  obj.position.set(...at);
  obj.rotation.set(...rotation);
  parent.add(obj);
  return obj;
}
export function box(p: T.Object3D, m: Material, at: V, dim: V, r = 0, rot: V = [0, 0, 0]) {
  return mesh(p, r ? new RoundedBoxGeometry(...dim, 2, r) : new T.BoxGeometry(...dim), m, at, rot);
}
export function disk(
  p: T.Object3D,
  m: Material,
  at: V,
  r: number,
  h: number,
  axis: 'x' | 'y' | 'z' = 'z',
  segments = 48,
) {
  return mesh(
    p,
    new T.CylinderGeometry(r, r, h, segments),
    m,
    at,
    axis === 'z' ? [PI / 2, 0, 0] : axis === 'x' ? [0, 0, PI / 2] : [0, 0, 0],
  );
}
export function ring(p: T.Object3D, m: Material, at: V, r: number, d: number, axis: 'y' | 'z' = 'z') {
  return mesh(p, new T.TorusGeometry(r, d, 8, 64), m, at, axis === 'y' ? [PI / 2, 0, 0] : [0, 0, 0]);
}
export function oval(p: T.Object3D, m: Material, at: V, scale: V) {
  const obj = mesh(p, new T.SphereGeometry(1, 24, 16), m, at);
  obj.scale.set(...scale);
  return obj;
}
export function cable(p: T.Object3D, m: Material, points: V[], r: number, closed = false, steps = 32) {
  const curve = new T.CatmullRomCurve3(
    points.map((a) => new T.Vector3(...a)),
    closed,
  );
  return mesh(p, new T.TubeGeometry(curve, steps, r, 7, closed), m, [0, 0, 0]);
}
export function roundedPanel(
  p: T.Object3D,
  m: Material,
  at: V,
  w: number,
  h: number,
  depth: number,
  r: number,
  edge = 0.008,
) {
  const x = w / 2,
    y = h / 2;
  const s = new T.Shape();
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r);
  s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r);
  s.quadraticCurveTo(-x, -y, -x + r, -y);
  const geom = new T.ExtrudeGeometry(s, {
    curveSegments: 8,
    depth,
    bevelEnabled: edge > 0,
    bevelThickness: edge,
    bevelSize: edge,
    bevelSegments: 3,
  });
  geom.translate(0, 0, -depth / 2);
  return mesh(p, geom, m, at);
}
export function paintTexture(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d')!);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
export function print(
  p: T.Object3D,
  at: V,
  dim: [number, number],
  text: string,
  color: string,
  rot: V = [0, 0, 0],
) {
  const tex = paintTexture(768, 128, (c) => {
    c.fillStyle = color;
    c.font = '700 92px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 384, 68, 735);
  });
  return mesh(
    p,
    new T.PlaneGeometry(...dim),
    new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }),
    at,
    rot,
  );
}
// Small deterministic height map for woven cloth, leather and rubber.
export function grain(m: T.MeshStandardMaterial, repeat = 8, strength = 0.012) {
  const data = new Uint8Array(128 * 128);
  let v = 97;
  for (let i = 0; i < data.length; i++) {
    v = (v * 16807) % 2147483647;
    data[i] = (v & 127) + ((i + Math.floor(i / 128)) % 2) * 112;
  }
  const tex = new T.DataTexture(data, 128, 128, T.RedFormat);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  m.bumpMap = tex;
  m.bumpScale = strength;
  return m;
}
// Interpolate a series of elliptical cross sections along the X axis.
// Section = [x, base, top, half-width]. Exponents below one make flatter faces.
export type Section = [number, number, number, number];
export function shell(p: T.Group, m: Material, sections: Section[], power = 0.65) {
  const steps = 36;
  const verts: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  const n = (sections.length - 1) * 5;
  const lines = [1, 2, 3].map(
    (k) =>
      new T.CatmullRomCurve3(
        sections.map((a) => new T.Vector3(a[0], a[k], 0)),
        false,
        'catmullrom',
        0.42,
      ),
  );
  const sp = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), power);
  for (let i = 0; i <= n; i++) {
    const [b, t, r] = lines.map((line) => line.getPoint(i / n));
    for (let j = 0; j < steps; j++) {
      const a = (j * TAU) / steps;
      verts.push(b.x, (b.y + t.y) / 2 + (sp(cos(a)) * (t.y - b.y)) / 2, sp(sin(a)) * r.y);
      uv.push(i / n, j / steps);
      if (i < n) {
        const k = i * steps + j,
          l = i * steps + ((j + 1) % steps);
        idx.push(k, l, k + steps, l, l + steps, k + steps);
      }
    }
  }
  for (const i of [0, n]) {
    const k = i * steps;
    for (let j = 1; j < steps - 1; j++) i ? idx.push(k, k + j, k + j + 1) : idx.push(k, k + j + 1, k + j);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  return mesh(p, geometry, m, [0, 0, 0]);
}
// Merge repeated trim in each independently movable assembly to bound WebGL draw calls.
export function batch(root: T.Group) {
  for (const piece of root.children) {
    const sets = new Map<Material, T.Mesh[]>();
    for (const obj of piece.children) {
      if (!(obj instanceof T.Mesh) || Array.isArray(obj.material) || obj.material.transparent) continue;
      const list = sets.get(obj.material) || [];
      list.push(obj);
      sets.set(obj.material, list);
    }
    for (const [m, objects] of sets) {
      if (objects.length < 2) continue;
      const buffers = objects.map((o) => {
        o.updateMatrix();
        const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        return geo.applyMatrix4(o.matrix);
      });
      const joined = mergeGeometries(buffers);
      buffers.forEach((g) => g.dispose());
      if (joined) {
        objects.forEach((o) => {
          piece.remove(o);
          o.geometry.dispose();
        });
        mesh(piece, joined, m, [0, 0, 0]);
      }
    }
  }
}
export function stats(group: T.Object3D) {
  let vertices = 0,
    triangles = 0;
  group.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const g = o.geometry as T.BufferGeometry;
    const v = g.getAttribute('position')?.count || 0;
    vertices += v;
    triangles += (g.index?.count ?? v) / 3;
  });

  const s = new T.Box3().setFromObject(group, true).getSize(new T.Vector3());
  return {
    vertices,
    triangles: Math.round(triangles),
    size: { x: +s.x.toFixed(2), y: +s.y.toFixed(2), z: +s.z.toFixed(2) },
  };
}
export function finish(group: T.Group, mainMaterial: T.MeshStandardMaterial) {
  batch(group);
  return { group, mainMaterial, info: stats(group) };
}

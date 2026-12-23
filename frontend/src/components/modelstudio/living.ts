import * as T from 'three';
import {
  PI,
  TAU,
  cos,
  sin,
  box,
  disk,
  ring,
  cable,
  material,
  luminous,
  grain,
  mesh,
  part,
  oval,
  finish,
  type V,
} from './geometry';

export function sofa(color: string) {
  const root = new T.Group(),
    base = part(root, '实木底框', [0, -0.47, 0]),
    arms = part(root, '框架与扶手', [0, 0, 0]),
    seats = part(root, '坐垫', [0, 0.38, 0.59]),
    back = part(root, '靠垫', [0, 0.89, -0.28]),
    pillows = part(root, '抱枕', [0, 1.36, 0.61]);
  const main = grain(material(color, 0, 0.85), 22, 0.026),
    thread = material('#684a39', 0, 0.75),
    timber = material('#713e25', 0.08, 0.6);
  const cream = grain(material('#fff0d5', 0, 0.83), 18, 0.032),
    moss = grain(material('#3f6860', 0, 0.83), 17, 0.044),
    metal = material('#dda460', 0.72, 0.24);
  box(base, timber, [0, 0.253, 0], [3.94, 0.155, 1.48], 0.045);
  box(arms, main, [0, 0.45, 0], [4.16, 0.357, 1.618], 0.119);
  box(arms, main, [0, 0.951, -0.705], [4.112, 1.157, 0.3], 0.14, [-0.095, 0, 0]);
  for (const sign of [-1, 1]) {
    box(arms, main, [sign * 1.88, 0.821, 0], [0.428, 0.919, 1.651], 0.18);
    for (const z of [-0.56, 0.56]) {
      mesh(
        base,
        new T.CylinderGeometry(0.093, 0.061, 0.222, 18),
        timber,
        [sign * 1.758, 0.112, z],
        [0.12 * z, 0, sign * 0.16],
      );
      disk(base, metal, [sign * 1.774, 0.025, z], 0.069, 0.039, 'y');
    }
  }
  for (const i of [-1, 0, 1]) {
    const x = i * 1.104;
    box(seats, main, [x, 0.741, 0.197], [1.095, 0.343, 1.314], 0.137);
    const seam: V[] = [];
    for (let j = 0; j < 36; j++) {
      const a = (j * TAU) / 36;
      const p = (v: number) => Math.sign(v) * Math.abs(v) ** 0.19;
      seam.push([x + 0.548 * p(cos(a)), 0.781, 0.197 + 0.657 * p(sin(a))]);
    }
    cable(seats, thread, seam, 0.007, true, 72);
    box(back, main, [x, 1.253, -0.355], [1.096, 0.954, 0.446], 0.193, [-0.148, 0, 0]);
    for (const z of [-0.237, 0.237]) oval(back, thread, [x + z, 1.306, -0.142], [0.024, 0.024, 0.013]);
  }
  for (const s of [-1, 1]) {
    const m = s === 1 ? moss : cream;
    box(pillows, m, [1.206 * s, 1.196, 0.206], [0.727, 0.717, 0.279], 0.134, [-0.185, -s * 0.29, s * 0.274]);
  }
  box(pillows, cream, [0.708, 1.077, 0.421], [0.652, 0.367, 0.25], 0.116, [-0.22, -0.323, -0.12]);
  return finish(root, main);
}
export function towers(color: string) {
  const root = new T.Group(),
    ground = part(root, '基座与景观', [0, -0.34, 0]),
    a = part(root, '主楼', [-0.53, 0.56, -0.25]),
    b = part(root, '副楼', [0.72, 0.52, 0.25]),
    crowns = part(root, '空中花园', [0, 1.61, 0]);
  const main = material(color, 0.27, 0.4),
    glass = material('#2d5365', 0.65, 0.19),
    beam = material('#304149', 0.6, 0.28),
    pale = material('#d9d6c6', 0.08, 0.62);
  const windowLight = luminous('#ffd397', 0.35),
    foliage = material('#487959', 0.08, 0.79),
    wood = material('#674631'),
    copper = material('#ba774a', 0.59, 0.42);
  box(ground, beam, [0, 0.097, 0], [4.12, 0.181, 3.32], 0.08);
  box(ground, pale, [0, 0.223, 0], [4.06, 0.12, 3.26], 0.06);
  for (let i = 0; i < 4; i++)
    box(ground, main, [0, 0.28 + i * 0.042, 1.302 - i * 0.098], [2.43, 0.078, 0.22], 0.018);
  box(ground, glass, [0, 0.441, 0], [3.22, 0.35, 1.994], 0.082);
  box(ground, main, [0, 0.632, 0], [3.542, 0.102, 2.262], 0.047);
  function tree(parent: T.Group, x: number, y: number, z: number, k: number) {
    disk(parent, wood, [x, y + 0.117 * k, z], 0.022 * k, 0.255 * k, 'y', 7);
    mesh(parent, new T.IcosahedronGeometry(0.133 * k, 1), foliage, [x, y + 0.256 * k, z]).scale.y = 1.33;
  }
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 6; j++)
      tree(ground, sign * 1.813, 0.29, -1.27 + j * 0.488, 0.72 + ((j * 11) % 5) * 0.122);
  }
  function tower(parent: T.Group, x: number, z: number, count: number, dir: number) {
    for (let i = 0; i < count; i++) {
      const y = 0.688 + i * 0.212,
        theta = i * 0.046 * dir;
      const group = new T.Group();
      group.position.set(x, y, z);
      group.rotation.y = theta;
      box(group, glass, [0, 0.1, 0], [1.065, 0.206, 1.04], 0.067);
      box(group, main, [0, 0.207, 0], [1.292, 0.052, 1.254], 0.024);
      for (const sign of [-1, 1]) {
        for (let j = -2; j <= 2; j++) {
          box(group, beam, [j * 0.192, 0.105, sign * 0.521], [0.016, 0.198, 0.022]);
          box(group, beam, [sign * 0.535, 0.105, j * 0.192], [0.021, 0.198, 0.016]);
          if ((i * 3 + j * 7 + sign + 21) % 9 === 0)
            box(group, windowLight, [j * 0.192 + 0.095, 0.1, sign * 0.521], [0.149, 0.13, 0.006]);
          if ((i * 7 - j * 3 + 21) % 7 === 2)
            box(group, windowLight, [sign * 0.536, 0.1, j * 0.192 + 0.09], [0.008, 0.134, 0.143]);
        }
      }
      if (i % 4 === 2) box(group, copper, [0, 0.17, 0], [1.18, 0.026, 1.14], 0.01);
      // Bake each floor's small rotation before combining facade strips.
      group.updateMatrix();
      for (const obj of [...group.children]) {
        obj.applyMatrix4(group.matrix);
        parent.add(obj);
      }
    }
    const y = 0.704 + count * 0.212;
    box(crowns, foliage, [x, y, z], [0.912, 0.041, 0.873], 0.019, [0, dir * count * 0.046, 0]);
    box(crowns, beam, [x, y + 0.12, z], [0.468, 0.27, 0.398], 0.026, [0, dir * count * 0.046, 0]);
    for (let j = 0; j < 7; j++)
      tree(crowns, x + 0.399 * cos(j * 0.9), y, z + 0.394 * sin(j * 0.9), 0.39 + 0.21 * (j % 2));
  }
  tower(a, -0.792, -0.237, 16, 1);
  tower(b, 0.815, 0.194, 10, -1);
  return finish(root, main);
}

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
  paintTexture,
  print,
  roundedPanel,
  finish,
  type V,
} from './geometry';

function glass() {
  const map = paintTexture(512, 512, (c) => {
    const gradient = c.createRadialGradient(224, 284, 20, 256, 256, 259);
    [
      '#010210',
      '#080d22',
      '#373b76',
      '#254679',
      '#10223b',
      '#031e2a',
      '#338494',
      '#17234f',
      '#0d1029',
      '#020308',
    ].forEach((x, i) => gradient.addColorStop(i / 9, x));
    c.fillStyle = gradient;
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      c.fillStyle = i % 2 ? '#12131e' : '#161927';
      c.beginPath();
      c.moveTo(256 + cos(a) * 110, 256 + sin(a) * 110);
      for (const q of [a + 0.78, a + 1.5]) c.lineTo(256 + cos(q) * 53, 256 + sin(q) * 53);
      c.fill();
    }
    c.translate(256, 256);
    c.rotate(0.5);
    for (const [x, y, r] of [
      [0, -130, 92],
      [0, -32, 40],
      [-28, 170, 70],
    ]) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, '#b5ffff9e');
      g.addColorStop(1, '#3bbfff08');
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(x, y, r, r * 0.5, 0, 0, TAU);
      c.fill();
    }
    c.strokeStyle = '#75a2ff77';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(0, 0, 172, 1.5, 3.05);
    c.stroke();
  });
  return new T.MeshBasicMaterial({ map, toneMapped: false });
}
function markings() {
  const map = paintTexture(1024, 1024, (c) => {
    c.translate(512, 512);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '500 45px Arial';
    c.fillStyle = '#dadde2';
    for (const [label, offset] of [
      ['A U R A   •   O P T I C S', 0],
      ['3 5 m m    1 : 1 . 4    Ø 6 7', PI],
    ] as const) {
      Array.from(label).forEach((l, i) => {
        c.save();
        c.rotate(offset + (i - (label.length - 1) / 2) * 0.081);
        c.fillText(l, 0, -450);
        c.restore();
      });
    }
  });
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
}
export function camera(color: string) {
  const root = new T.Group();
  const leather = grain(material(color, 0.08, 0.59), 13, 0.022);
  const silver = material('#cacbc6', 0.86, 0.28),
    chrome = material('#e9ecf1', 0.93, 0.16);
  const body = material('#22242a', 0.58, 0.29),
    black = material('#0b0c0e', 0.28, 0.4);
  const trim = material('#47474e', 0.78, 0.29),
    vermilion = material('#ff4711', 0.2, 0.32);
  const frame = part(root, '机身', [0, 0, 0]),
    controls = part(root, '取景器与拨轮', [0, 1.02, 0]);
  const mount = part(root, '镜头卡口', [0, 0, 0.72]),
    lens = part(root, '对焦镜筒', [0, 0, 1.47]),
    front = part(root, '光学镜组', [0, 0, 2.29]);
  box(frame, leather, [0, 0.87, 0], [3.14, 1.48, 0.94], 0.14);
  box(frame, silver, [0, 0.1, 0], [3.16, 0.2, 0.97], 0.084);
  box(frame, body, [0, 0.19, 0], [3.12, 0.034, 0.953], 0.015);
  box(frame, leather, [-1.17, 0.865, 0.47], [0.68, 1.38, 0.45], 0.19);
  box(frame, black, [-1.17, 1.552, 0.482], [0.66, 0.09, 0.41], 0.044);
  box(frame, silver, [-1.17, 0.17, 0.47], [0.68, 0.16, 0.425], 0.076);
  box(controls, silver, [0, 1.679, 0], [3.16, 0.34, 0.97], 0.085);
  box(controls, trim, [0, 1.521, 0], [3.12, 0.036, 0.95], 0.014);
  // Two grip lugs, screws and side access panels.
  for (const s of [-1, 1]) {
    disk(frame, chrome, [s * 1.59, 1.32, 0], 0.08, 0.11, 'x');
    ring(frame, trim, [s * 1.67, 1.26, 0], 0.105, 0.02).rotation.y = PI / 2;
    for (const z of [-0.28, 0.28]) disk(controls, trim, [1.3 * s, 1.846, z], 0.022, 0.01, 'y', 12);
    box(frame, black, [s * 1.57, 0.79, -0.08], [0.012, 0.72, 0.43], 0.005);
    box(frame, leather, [s * 1.58, 0.79, -0.08], [0.014, 0.68, 0.392], 0.005);
  }
  // Rangefinder, hot shoe, stepped exposure and shutter dials.
  box(controls, body, [1.16, 1.69, 0.485], [0.49, 0.225, 0.047], 0.021);
  box(controls, material('#172d40', 0.8, 0.15), [1.17, 1.69, 0.517], [0.365, 0.155, 0.028], 0.012);
  box(controls, body, [0.18, 1.86, -0.05], [0.48, 0.05, 0.47], 0.02);
  for (const s of [-1, 1])
    box(controls, chrome, [0.18 + s * 0.195, 1.896, -0.05], [0.077, 0.055, 0.47], 0.018);
  print(controls, [-0.75, 1.69, 0.491], [0.9, 0.2], 'A U R A', '#171719');
  print(controls, [0.535, 1.69, 0.491], [0.43, 0.145], 'M  3 5', '#28282c');
  function dial(x: number, z: number, r: number, h: number) {
    const y = 1.85 + h / 2;
    disk(controls, body, [x, y, z], r, h, 'y');
    disk(controls, silver, [x, y + h / 2, z], r * 0.92, 0.025, 'y');
    for (let i = 0; i < 40; i++) {
      const a = (i * TAU) / 40;
      box(controls, trim, [x + r * cos(a), y, z + r * sin(a)], [0.012, h * 0.82, 0.017], 0, [0, -a, 0]);
      if (i % 2 === 0)
        box(
          controls,
          i === 0 ? vermilion : black,
          [x + r * 0.735 * cos(a), y + h / 2 + 0.014, z + r * 0.735 * sin(a)],
          [i % 10 === 0 ? 0.049 : 0.024, 0.008, 0.009],
          0,
          [0, -a, 0],
        );
    }
    ring(controls, chrome, [x, y + h / 2 + 0.016, z], r * 0.51, 0.01, 'y');
  }
  dial(-0.63, 0, 0.296, 0.17);
  dial(1.08, -0.035, 0.315, 0.16);
  dial(-1.23, -0.18, 0.202, 0.12);
  disk(controls, trim, [-1.2, 1.876, 0.24], 0.163, 0.075, 'y');
  disk(controls, vermilion, [-1.2, 1.945, 0.24], 0.129, 0.07, 'y');
  // Back display and controls.
  box(frame, body, [0.28, 0.878, -0.49], [2.07, 1.16, 0.095], 0.047);
  box(frame, material('#122130', 0.72, 0.13), [0.28, 0.885, -0.548], [1.936, 1.034, 0.025], 0.012);
  print(frame, [0.28, 0.875, -0.564], [1.11, 0.23], 'A U R A', '#dde7e7', [0, PI, 0]);
  disk(frame, body, [-1.14, 0.842, -0.51], 0.236, 0.11);
  ring(frame, chrome, [-1.14, 0.842, -0.568], 0.193, 0.012);
  disk(frame, trim, [-1.14, 0.842, -0.57], 0.111, 0.04);
  for (const y of [0.43, 1.255])
    for (const x of [-1.28, -1.01]) disk(frame, black, [x, y, -0.486], 0.072, 0.06);
  const x = 0.182,
    y = 0.85;
  // Sensor and bayonet contacts become visible when the lens is removed.
  disk(frame, black, [x, y, 0.47], 0.636, 0.038);
  box(frame, trim, [x, y, 0.496], [0.872, 0.633, 0.038], 0.024);
  box(frame, material('#31516a', 0.61, 0.16), [x, y, 0.52], [0.762, 0.498, 0.017], 0.01);
  disk(mount, body, [x, y, 0.505], 0.776, 0.14);
  disk(mount, chrome, [x, y, 0.61], 0.736, 0.11);
  disk(mount, black, [x, y, 0.668], 0.599, 0.012);
  ring(mount, chrome, [x, y, 0.679], 0.509, 0.025);
  disk(mount, trim, [x, y, 0.677], 0.464, 0.01);
  const gold = material('#ecb465', 0.69, 0.29);
  for (let i = -4; i <= 4; i++) {
    const a = 1.57 + i * 0.129;
    disk(mount, gold, [x + 0.554 * cos(a), y + 0.554 * sin(a), 0.681], 0.019, 0.018, 'z', 16);
  }
  ring(mount, vermilion, [x, y, 0.651], 0.731, 0.022);
  for (let i = 0; i < 6; i++)
    disk(mount, trim, [x + 0.684 * cos((TAU * i) / 6), y + 0.684 * sin((TAU * i) / 6), 0.668], 0.023, 0.015);
  disk(frame, chrome, [1.205, 1.247, 0.47], 0.103, 0.065);
  disk(frame, black, [1.205, 1.247, 0.508], 0.08, 0.033);
  print(frame, [1.226, 0.427, 0.474], [0.42, 0.156], 'S T U D I O', '#fff9f3');
  disk(lens, black, [x, y, 0.87], 0.675, 0.46);
  for (let i = 0; i < 6; i++) ring(lens, i === 0 ? chrome : trim, [x, y, 0.71 + i * 0.04], 0.677, 0.009);
  disk(lens, body, [x, y, 1.2], 0.711, 0.49);
  for (let i = 0; i < 104; i++) {
    const a = (i * TAU) / 104;
    box(lens, black, [x + 0.715 * cos(a), y + 0.715 * sin(a), 1.21], [0.027, 0.018, 0.327], 0, [0, 0, a]);
  }
  for (const z of [0.958, 1.022, 1.403]) ring(lens, z === 0.958 ? silver : trim, [x, y, z], 0.71, 0.012);
  disk(lens, trim, [x, y, 1.448], 0.57, 0.012);
  ring(lens, chrome, [x, y, 1.451], 0.534, 0.015);
  mesh(lens, new T.CircleGeometry(0.481, 64), glass(), [x, y, 1.457]);
  disk(front, black, [x, y, 1.501], 0.72, 0.14);
  ring(front, trim, [x, y, 1.565], 0.713, 0.012);
  ring(front, body, [x, y, 1.575], 0.568, 0.011);
  ring(front, chrome, [x, y, 1.579], 0.526, 0.007);
  for (let i = 0; i < 4; i++) ring(front, body, [x, y, 1.575], 0.452 + i * 0.017, 0.006);
  mesh(front, new T.PlaneGeometry(1.43, 1.43), markings(), [x, y, 1.585]);
  mesh(front, new T.CircleGeometry(0.445, 80), glass(), [x, y, 1.588]);
  return finish(root, leather);
}
export function phone(color: string) {
  const root = new T.Group(),
    frame = part(root, '钛金属边框', [0, 0, 0]),
    rear = part(root, '磨砂后盖', [0, 0, -0.48]),
    display = part(root, '显示模组', [0, 0, 0.6]),
    array = part(root, '影像模组', [0, 0, -1.15]);
  const main = material(color, 0.48, 0.32),
    metal = material('#bac3c4', 0.9, 0.26),
    trim = material('#17191d', 0.68, 0.23),
    black = material('#08090e', 0.34, 0.25);
  const y = 1.69;
  roundedPanel(frame, metal, [0, y, 0], 1.621, 3.355, 0.139, 0.23, 0.025);

  roundedPanel(rear, main, [0, y, -0.086], 1.58, 3.32, 0.04, 0.221, 0.018);
  roundedPanel(display, black, [0, y, 0.096], 1.615, 3.34, 0.025, 0.22, 0.013);
  const screen = paintTexture(512, 1080, (c) => {
    const bg = c.createLinearGradient(0, 0, 400, 1000);
    bg.addColorStop(0, '#071d32');
    bg.addColorStop(0.5, '#088b9b');
    bg.addColorStop(1, '#160e28');
    c.fillStyle = bg;
    c.fillRect(0, 0, 512, 1080);
    for (let i = 0; i < 5; i++) {
      const x = i % 2 ? 40 : 486,
        a = 790 - i * 103;
      const gr = c.createRadialGradient(x, a + 150, 5, x, a + 150, 285);
      gr.addColorStop(0, '#001d33');
      gr.addColorStop(0.64, i % 2 ? '#006e7a' : '#165db7');
      gr.addColorStop(0.9, i % 2 ? '#fff4ac' : '#54eae1');
      gr.addColorStop(1, '#dcfeff');
      c.beginPath();
      c.arc(x, a + 150, 285, 0, TAU);
      c.fillStyle = gr;
      c.fill();
    }
    c.textAlign = 'center';
    c.fillStyle = '#f1ffff';
    c.font = '600 112px Arial';
    c.fillText('09:41', 256, 244);
    c.font = '500 22px Arial';
    c.fillText('S T U D I O    •    M I S T', 256, 121);
    c.fillRect(180, 1045, 152, 7);
  });
  const face = roundedPanel(
    display,
    new T.MeshBasicMaterial({ map: screen, toneMapped: false }),
    [0, y, 0.124],
    1.541,
    3.27,
    0.002,
    0.203,
    0,
  );
  const attr = face.geometry.getAttribute('position'),
    uv = face.geometry.getAttribute('uv');
  for (let i = 0; i < attr.count; i++) uv.setXY(i, attr.getX(i) / 1.541 + 0.5, attr.getY(i) / 3.27 + 0.5);
  roundedPanel(display, black, [0, 3.2, 0.129], 0.417, 0.102, 0.008, 0.051, 0.001);
  disk(display, trim, [0.138, 3.2, 0.137], 0.033, 0.008);
  for (const [s, h] of [
    [-1, 2.31],
    [-1, 1.916],
    [1, 2.1],
  ])
    box(frame, metal, [s * 0.844, h, 0], [0.04, 0.316, 0.088], 0.02);
  box(frame, trim, [0, -0.013, 0], [0.283, 0.017, 0.067], 0.008);
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1]) disk(frame, black, [s * (0.22 + 0.063 * i), -0.011, 0], 0.019, 0.018, 'y', 12);
  roundedPanel(array, main, [0.25, 2.76, -0.159], 0.86, 0.945, 0.086, 0.186, 0.026);
  for (const [x, h] of [
    [0.446, 2.964],
    [0.446, 2.518],
    [0.041, 2.744],
  ]) {
    disk(array, metal, [x, h, -0.225], 0.215, 0.085);
    disk(array, black, [x, h, -0.268], 0.196, 0.038);
    ring(array, trim, [x, h, -0.292], 0.153, 0.018);
    mesh(array, new T.CircleGeometry(0.112, 40), glass(), [x, h, -0.297], [0, PI, 0]);
  }
  disk(array, luminous('#ffedce', 0.4), [0.056, 3.064, -0.215], 0.073, 0.019);
  disk(array, trim, [0.056, 2.419, -0.218], 0.051, 0.024);
  print(rear, [0, 0.406, -0.132], [0.72, 0.13], 'M I S T    /   01', '#203435', [0, PI, 0]);
  return finish(root, main);
}

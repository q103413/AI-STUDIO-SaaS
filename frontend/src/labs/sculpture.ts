// Analytic space curves sampled in a rotating perspective camera.
export const forms = ['潮汐之心', '星环回旋', '绽放', '引力结', '双螺旋', '极地光幕'];
export const palettes = [
  ['蓝焰', '#2661ff', '#9ffcff', '#7a44ff'],
  ['日冕', '#ff4018', '#ffda88', '#c4164c'],
  ['星芒', '#b036ff', '#f7c7ff', '#3c55ff'],
  ['薄荷', '#00e3aa', '#ecffd2', '#2776fa'],
  ['玫瑰', '#ff2269', '#ffcfc5', '#ea7327'],
  ['月光', '#8099ce', '#ffffff', '#b7d4e9'],
];
export const defaults = {
  form: 0,
  palette: 1,
  yaw: 0,
  tilt: -18,
  roll: -20,
  zoom: 100,
  volume: 64,
  glow: 66,
  density: 72,
  speed: 1,
  showTitle: true,
  title: '日冕之心',
  caption: 'S O L A R   /   0 1',
  format: '16:9',
  seconds: 4,
};
export type Scene = typeof defaults;
export function dimensions(format: string, side: number) {
  const [a, b] = format.split(':').map(Number);
  return [a, b].map((n) => Math.round((side * n) / Math.max(a, b) / 2) * 2);
}
const { sin, cos, PI } = Math;
const tau = 2 * PI;
const rad = PI / 180;
function point(type: number, a: number, b: number, t: number, vol: number) {
  const r = 1 + vol * 0.32 * cos(b + 3 * a + t);
  switch (type) {
    case 1: {
      const radius = 1 + vol * 0.54 * sin(b);
      const u = a + 0.3 * cos(3 * b + t);
      return [radius * cos(u), 0.25 * cos(b * 2) + vol * 0.21 * sin(3 * u + b + t), radius * sin(u)];
    }
    case 2: {
      const petal = sin(a * 3 + t) ** 2;
      const len = (0.45 + 0.89 * petal) * (0.85 + 0.28 * vol * cos(b));
      return [len * cos(a), len * sin(a), 0.2 + 0.48 * cos(a * 6 + t * 2) + vol * 0.48 * sin(b + 2 * a + t)];
    }
    case 3: {
      const d = 0.78 + 0.34 * cos(a * 3 + t) + vol * 0.16 * cos(5 * a + b);
      return [d * cos(a * 2), d * sin(a * 2), 0.42 * sin(a * 3 + t) + vol * 0.21 * sin(5 * a + b)];
    }
    case 4: {
      const x = a / PI - 1;
      const u = 2 * a + t + (b > PI ? PI : 0);
      return [
        x * 1.65,
        0.55 * cos(u) + vol * 0.32 * cos(b * 2 + a * 4),
        0.55 * sin(u) + vol * 0.32 * sin(b * 2 + a * 4),
      ];
    }
    case 5: {
      const x = a / PI - 1;
      return [
        x * 2,
        0.48 * sin(a * 1.8 + t + b * 0.45) + 0.28 * cos(a * 2.7 - t) + vol * 0.38 * sin(b),
        0.6 * cos(a + b + t) + 0.3 * sin(3 * a + b),
      ];
    }
    default: {
      const d = r + 0.14 * sin(4 * a + 2 * b - t);
      return [d * cos(a), 0.79 * d * sin(a), 0.28 * cos(3 * a - t) + vol * 0.61 * sin(2 * a + b + t)];
    }
  }
}
const stars = Array.from({ length: 850 }, (_, i) => {
  const f = (v: number) => v - Math.floor(v);
  return [f(sin(i * 1.32) * 8413), f(sin(i * 2.633) * 4127), f(sin(i + 1) * 5423)];
});
export function paint(canvas: HTMLCanvasElement, scene: Scene, phase: number) {
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const { width: w, height: h } = canvas,
    size = Math.min(w, h),
    k = size / 800;
  const t = phase * tau * scene.speed;
  const { form, yaw, tilt, roll, volume, glow, density } = scene;
  const [, first, second, third] = palettes[scene.palette];
  const color = [first, second, third];
  const ax = tilt * rad + 0.19 * sin(t),
    ay = yaw * rad + 0.32 * cos(t),
    az = roll * rad + 0.16 * sin(t);
  const cx = cos(ax),
    sx = sin(ax),
    cy = cos(ay),
    sy = sin(ay),
    cz = cos(az),
    sz = sin(az);
  const extent = (size * 0.32 * scene.zoom) / 100;
  const vol = volume / 75;
  const brightness = glow / 66;
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#05050b';
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'lighter';
  function light(x: number, y: number, r: number, tone: string, alpha: number) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, tone);
    gradient.addColorStop(0.44, tone + '55');
    gradient.addColorStop(1, tone + '00');
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.fillStyle = gradient;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  light(w * 0.62, h * 0.47, size * 0.75, first, 0.21 * brightness);
  light(w * 0.32, h * 0.45, size * 0.64, third, 0.18 * brightness);
  ctx.fillStyle = '#ffe4dc';
  for (const [x, y, z] of stars) {
    const d = (0.6 + 2.2 * z ** 6) * k;
    ctx.globalAlpha = 0.1 + z * 0.42 * (0.6 + 0.4 * sin(t + z * 44));
    ctx.fillRect(x * w + cos(t + y * 6) * z * 6 * k, y * h + sin(t + x * 6) * z * 6 * k, d, d);
  }
  const count = 48 + Math.round(density * 1.64);
  const samples = 144;
  const dots: number[][] = [];
  for (let i = 0; i < count; i++) {
    const b = (tau * i) / count;
    const tint = color[i % 8 === 0 ? 1 : sin(b * 3 + t) > 0.15 ? 2 : 0];
    ctx.beginPath();
    for (let j = 0; j <= samples; j++) {
      const a = (tau * j) / samples;
      const [x, y, z] = point(form, a, b, t, vol);
      const X = x * cy + z * sy,
        Z = z * cy - x * sy;
      const Y = y * cx - Z * sx,
        depth = y * sx + Z * cx;
      const scale = (extent * 4.6) / (4.6 - depth);
      const u = w / 2 + scale * (X * cz - Y * sz),
        v = h / 2 + scale * (Y * cz + X * sz);
      if (j === 0) ctx.moveTo(u, v);
      else ctx.lineTo(u, v);
      if ((j * 13 + i * 7) % 17 === 0) dots.push([u, v, depth, i, j]);
    }
    ctx.lineWidth = (i % 9 === 0 ? 1.56 : 0.85) * k;
    ctx.strokeStyle = tint;
    ctx.globalAlpha = (0.17 + 0.13 * (1 + sin(5 * b - t))) * Math.min(1.35, brightness);
    ctx.stroke();
  }
  ctx.fillStyle = second;
  for (const [u, v, z, i, j] of dots) {
    const wave = (1 + cos(j * 0.13 + i + t * 3)) / 2;
    const d = k * (0.45 + wave * wave * 2) * Math.max(0.15, 1 + z * 0.48);
    if (i % 13 === 0 && j % 3 === 1) light(u, v, 13 * d, first, 0.25 * brightness);
    ctx.globalAlpha = Math.min(1, (0.18 + wave * 0.58) * brightness);
    ctx.fillStyle = second;
    ctx.fillRect(u - d / 2, v - d / 2, d, d);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  if (scene.showTitle) {
    const left = w * 0.052;
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 ' + Math.round(size * 0.058) + 'px system-ui';
    ctx.fillText(scene.title, left, h - size * 0.106, w * 0.84);
    ctx.font = '500 ' + Math.round(size * 0.022) + 'px ui-monospace,monospace';
    ctx.fillStyle = second;
    ctx.fillText(scene.caption, left, h - size * 0.057, w * 0.82);
  }
}

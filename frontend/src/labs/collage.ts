import { dimensions } from './sculpture';
export type Frame = {
  image: HTMLImageElement;
  src: string;
  zoom: number;
  fit: boolean;
  x: number;
  y: number;
  filter: number;
};
export type Box = [number, number, number, number];
export const layouts = [
  {
    label: '主视觉',
    boxes: [
      [0, 0, 0.64, 1],
      [0.64, 0, 0.36, 0.55],
      [0.64, 0.55, 0.36, 0.45],
    ],
  },
  {
    label: '横向分镜',
    boxes: [
      [0, 0, 1, 0.34],
      [0, 0.34, 1, 0.33],
      [0, 0.67, 1, 0.33],
    ],
  },
  {
    label: '三联画',
    boxes: [
      [0, 0, 0.34, 1],
      [0.34, 0, 0.33, 1],
      [0.67, 0, 0.33, 1],
    ],
  },
  {
    label: '杂志内页',
    boxes: [
      [0, 0, 1, 0.64],
      [0, 0.64, 0.44, 0.36],
      [0.44, 0.64, 0.56, 0.36],
    ],
  },
  {
    label: '四格',
    boxes: [
      [0, 0, 0.5, 0.5],
      [0.5, 0, 0.5, 0.5],
      [0, 0.5, 0.5, 0.5],
      [0.5, 0.5, 0.5, 0.5],
    ],
  },
  {
    label: '非对称',
    boxes: [
      [0, 0, 0.34, 1],
      [0.34, 0, 0.66, 0.54],
      [0.34, 0.54, 0.33, 0.46],
      [0.67, 0.54, 0.33, 0.46],
    ],
  },
];
export const filters = [
  ['原片', 'none'],
  ['胶片', 'sepia(.26) brightness(.95) contrast(1.14)'],
  ['黑白', 'grayscale(1) contrast(1.22)'],
  ['冷调', 'hue-rotate(185deg) saturate(.86)'],
  ['浓郁', 'saturate(1.8) contrast(1.1)'],
];
export const settings = {
  headline: '赤日远征',
  kicker: 'ECLIPSE    /    VISUAL STUDY',
  format: '4:3',
  layout: 0,
  gutter: 12,
  theme: 0,
  label: true,
  palette: true,
};
export function paletteOf(img: HTMLImageElement) {
  const sample = document.createElement('canvas');
  sample.width = sample.height = 48;
  const ctx = sample.getContext('2d')!;
  ctx.drawImage(img, 0, 0, 48, 48);
  const data = ctx.getImageData(0, 0, 48, 48).data;
  const groups = new Map<number, number[]>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const k = (data[i] >> 5) * 64 + (data[i + 1] >> 5) * 8 + (data[i + 2] >> 5);
    const g = groups.get(k) || [0, 0, 0, 0];
    for (let c = 0; c < 3; c++) g[c] += data[i + c];
    g[3]++;
    groups.set(k, g);
  }
  const tones: number[][] = [];
  for (const color of [...groups.values()].sort((a, b) => b[3] - a[3])) {
    const rgb = color.slice(0, 3).map((n) => Math.round(n / color[3]));
    if (tones.every((t) => Math.hypot(...t.map((v, i) => v - rgb[i])) > 48)) tones.push(rgb);
    if (tones.length === 5) break;
  }
  return tones.map(
    (t) =>
      '#' +
      t
        .map((v) => v.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase(),
  );
}
export const papers = [
  ['雾白', '#f2f0e9', '#191919'],
  ['曜黑', '#111110', '#f7f6ef'],
  ['海盐', '#d9e7e8', '#1e314b'],
  ['沙丘', '#edd6ba', '#46230d'],
];
export function compose(
  canvas: HTMLCanvasElement,
  frames: Frame[],
  config: typeof settings,
  colors: string[],
  side = 1920,
) {
  const [w, h] = dimensions(config.format, side);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d')!;
  const [, paper, ink] = papers[config.theme];
  const k = Math.min(w, h);
  const pad = 0.041 * k,
    gap = (config.gutter * k) / 1000;
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);
  const header = config.label ? k * 0.105 : 0;
  const footer = config.palette ? k * 0.09 : 0;
  const W = w - 2 * pad + gap,
    H = h - 2 * pad - header - footer + gap;
  const boxes = layouts[config.layout].boxes.map(([u, v, a, b], i) => {
    const left = pad + u * W,
      top = pad + header + v * H,
      bw = a * W - gap,
      bh = b * H - gap;
    const frame = frames[i];
    if (frame) {
      const { image, x, y, zoom, filter } = frame;
      const scale =
        ((frame.fit ? Math.min : Math.max)(bw / image.naturalWidth, bh / image.naturalHeight) * zoom) / 100;
      const iw = image.naturalWidth * scale,
        ih = image.naturalHeight * scale;
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, bw, bh);
      ctx.clip();
      ctx.fillStyle = '#161616';
      ctx.fillRect(left, top, bw, bh);
      ctx.filter = filters[filter][1];
      ctx.drawImage(image, left - (iw - bw) * x, top - (ih - bh) * y, iw, ih);
      ctx.restore();
    }
    return [left, top, bw, bh] as Box;
  });
  ctx.fillStyle = ink;
  if (config.label) {
    ctx.font = '750 ' + k * 0.067 + 'px system-ui';
    ctx.fillText(config.headline, pad, pad + k * 0.063, w * 0.52);
    ctx.textAlign = 'right';
    ctx.font = '600 ' + k * 0.018 + 'px ui-monospace,monospace';
    ctx.fillText(config.kicker, w - pad, pad + k * 0.059, w * 0.37);
    ctx.textAlign = 'left';
  }
  if (config.palette) {
    const swatch = (w - 2 * pad) / colors.length;
    colors.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(pad + swatch * i, h - pad - 0.062 * k, swatch + 0.1, 0.035 * k);
      ctx.fillStyle = ink;
      ctx.font = '500 ' + 0.016 * k + 'px monospace';
      ctx.fillText(color, pad + swatch * i, h - pad, swatch * 0.96);
    });
  }
  return boxes;
}

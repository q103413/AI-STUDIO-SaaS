// Only remove connected border colours, preserving enclosed highlights.
export function isolate(img: HTMLImageElement, tolerance: number) {
  const layer = document.createElement('canvas'),
    c = layer.getContext('2d')!;
  const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
  const w = (layer.width = Math.max(1, Math.round(img.naturalWidth * scale))),
    h = (layer.height = Math.max(1, Math.round(img.naturalHeight * scale)));
  c.drawImage(img, 0, 0, w, h);
  if (!tolerance) return layer;
  const pixels = c.getImageData(0, 0, w, h),
    d = pixels.data;
  const queue = new Uint32Array(w * h),
    seen = new Uint8Array(w * h);
  for (const first of [0, w - 1, w * (h - 1), w * h - 1]) {
    if (seen[first]) continue;
    const p = first * 4;
    let count = 0;
    function add(i: number) {
      if (seen[i]) return;
      const j = i * 4;
      if (
        d[j + 3] &&
        (d[j] - d[p]) ** 2 + (d[j + 1] - d[p + 1]) ** 2 + (d[j + 2] - d[p + 2]) ** 2 > tolerance ** 2 * 3
      )
        return;
      seen[i] = 1;
      d[j + 3] = 0;
      queue[count++] = i;
    }
    add(first);
    for (let a = 0; a < count; a++) {
      const n = queue[a];
      if (n % w > 0) add(n - 1);
      if (n % w < w - 1) add(n + 1);
      if (n >= w) add(n - w);
      if (n < w * (h - 1)) add(n + w);
    }
  }
  c.putImageData(pixels, 0, 0);
  return layer;
}
export const formats = [
  [1080, 1350],
  [1080, 1080],
  [1920, 1080],
  [1080, 2160],
];
export const colors = [
  ['#ffecd1', '#f38557', '#3f1d22'],
  ['#e4ecff', '#828cff', '#19123c'],
  ['#394361', '#080d1c', '#f1eeff'],
  ['#d9ffed', '#47bda9', '#072d31'],
];
export function poster(
  canvas: HTMLCanvasElement,
  layer: HTMLCanvasElement,
  index: number,
  palette: number,
  title: string,
  tag: string,
  detail: string,
  scale: number,
  exposure = 1,
) {
  const [w, h] = formats[index],
    wide = w > h,
    extended = index === 3;
  canvas.width = w;
  canvas.height = h;
  const [a, b, ink] = colors[palette];
  const c = canvas.getContext('2d')!,
    g = c.createLinearGradient(w * 0.25, 0, w * 0.65, h);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const x = wide ? w * 0.71 : w * 0.5,
    y = extended ? h * 0.42 : wide ? h * 0.51 : h * 0.54;
  c.fillStyle = '#ffffff38';
  c.beginPath();
  c.arc(x, y, w * (wide ? 0.22 : 0.405), 0, Math.PI * 2);
  c.fill();
  c.textAlign = wide ? 'left' : 'center';
  const tx = wide ? w * 0.055 : w * 0.5;
  function line(text: string, x: number, y: number, size: number, max: number, bold = 500) {
    c.font = bold + ' ' + size + 'px "Microsoft YaHei", sans-serif';
    c.fillStyle = ink;
    c.fillText(text, x, y, max);
  }
  line(tag, tx, wide ? h * 0.34 : 93, 32, wide ? w * 0.39 : w * 0.88, 700);
  line(title, tx, wide ? h * 0.49 : 214, 96, wide ? w * 0.39 : w * 0.9, 900);
  const s =
    Math.min(
      (w * (wide ? 0.55 : 0.98)) / layer.width,
      (h * (extended ? 0.47 : wide ? 0.88 : 0.63)) / layer.height,
    ) * scale;
  c.save();
  c.filter = 'brightness(' + exposure + ')';
  c.shadowColor = '#18133342';
  c.shadowBlur = 38;
  c.shadowOffsetY = 29;
  c.drawImage(
    layer,
    x - (layer.width * s) / 2,
    y - (layer.height * s) / 2,
    layer.width * s,
    layer.height * s,
  );
  c.restore();
  if (extended) {
    c.fillStyle = '#ffffff70';
    c.beginPath();
    c.roundRect(50, h * 0.69, w - 100, h * 0.26, 54);
    c.fill();
    const rows = detail
      .split(/[，、·|]/)
      .filter(Boolean)
      .slice(0, 3);
    rows.forEach((t, i) =>
      line('0' + (i + 1) + '    /    ' + t, w / 2, h * 0.69 + 105 + i * 146, 46, w * 0.74, 650),
    );
  } else line(detail, tx, wide ? h * 0.59 : h - 100, 36, w * (wide ? 0.38 : 0.84));
  c.fillStyle = ink;
  c.fillRect(56, h - 52, w - 112, 2);
}

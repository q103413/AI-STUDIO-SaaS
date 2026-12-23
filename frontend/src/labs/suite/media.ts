export function download(src: string, name: string) {
  const a = document.createElement('a');
  a.href = src;
  a.download = name;
  a.click();
  if (src.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(src), 60000);
}
export function png(c: HTMLCanvasElement) {
  return new Promise<Blob>((ok, fail) =>
    c.toBlob((b) => (b ? ok(b) : fail(new Error('画面编码失败'))), 'image/png'),
  );
}
export async function picture(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}
export function cover(
  c: CanvasRenderingContext2D,
  image: HTMLImageElement | HTMLVideoElement,
  zoom = 1,
  pan = 0.5,
) {
  const { width: w, height: h } = c.canvas;
  const [iw, ih] =
    image instanceof HTMLImageElement
      ? [image.naturalWidth, image.naturalHeight]
      : [image.videoWidth, image.videoHeight];
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih) * zoom;
  c.drawImage(image, (w - iw * scale) * pan, (h - ih * scale) / 2, iw * scale, ih * scale);
}
export function subtitles(c: CanvasRenderingContext2D, line: string) {
  const { width: w, height: h } = c.canvas;
  const px = Math.min(w * 0.046, h * 0.054);
  c.save();
  c.font = '600 ' + px + 'px "Microsoft YaHei", sans-serif';
  c.textAlign = 'center';
  const width = Math.min(c.measureText(line).width, w * 0.84);
  c.fillStyle = '#050518a6';
  c.beginPath();
  c.roundRect((w - width) / 2 - px * 0.6, h * 0.89 - px * 1.25, width + px * 1.2, px * 1.9, 10);
  c.fill();
  c.fillStyle = 'white';
  c.fillText(line, w / 2, h * 0.89, w * 0.84);
  c.restore();
}
export function lines(text: string) {
  return text.split(/[。！？，；、!?;，\n]/).flatMap((t) => t.trim().match(/.{1,18}/gu) || []);
}
export function file(e: Event) {
  const el = e.target as HTMLInputElement;
  const item = el.files?.[0];
  el.value = '';
  return item;
}

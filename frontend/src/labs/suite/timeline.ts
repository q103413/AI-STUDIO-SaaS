import { cover, picture, subtitles } from './media';
export const grades = [
  'none',
  'saturate(1.35) contrast(1.13)',
  'sepia(.42) contrast(1.1)',
  'grayscale(1) contrast(1.2)',
];
export const camera = ['static', 'push', 'pull', 'pan'];
export interface Clip {
  id: number;
  src: string;
  end?: string;
  text: string;
  duration: number;
  motion: number;
  grade: number;
  transition: number;
  offset: number;
  video: boolean;
}
export type Media = HTMLImageElement | HTMLVideoElement;
export async function loadVideo(src: string) {
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.preload = 'auto';
  await new Promise<void>((ok, fail) => {
    v.onloadeddata = () => ok();
    v.onerror = () => fail(Error('无法解码视频'));
    v.src = src;
  });
  if (!Number.isFinite(v.duration) || v.duration < 0.5) throw Error('请使用至少半秒、包含时长的视频');
  return v;
}
export function locate(clips: Clip[], time: number) {
  let start = 0;
  for (const [i, clip] of clips.entries()) {
    if (time < start + clip.duration || i === clips.length - 1)
      return { i, local: Math.max(0, time - start) };
    start += clip.duration;
  }
  return { i: 0, local: 0 };
}
async function seek(v: HTMLVideoElement, time: number, accurate: boolean) {
  const t = Math.min(time, v.duration - 0.04);
  if (!v.seeking && Math.abs(t - v.currentTime) < 0.005) return;
  if (!accurate) {
    if (!v.seeking) v.currentTime = t;
    return;
  }
  await new Promise<void>((ok, fail) => {
    const timer = setTimeout(() => {
      v.onseeked = null;
      fail(Error('读取视频帧超时'));
    }, 5000);
    v.onseeked = () => {
      clearTimeout(timer);
      v.onseeked = null;
      ok();
    };
    v.currentTime = t;
  });
}
export function timeline() {
  const sources = new Map<string, Media>();
  const blobs = new Set<string>();
  function object(f: File) {
    const src = URL.createObjectURL(f);
    blobs.add(src);
    return src;
  }
  async function load(src: string, video = false) {
    const m = sources.get(src) ?? (await (video ? loadVideo(src) : picture(src)));
    sources.set(src, m);
    return m;
  }
  function dispose() {
    for (const m of sources.values())
      if (m instanceof HTMLVideoElement) {
        m.removeAttribute('src');
        m.load();
      }
    blobs.forEach((src) => URL.revokeObjectURL(src));
    blobs.clear();
    sources.clear();
  }
  async function paint(
    c: CanvasRenderingContext2D,
    clips: Clip[],
    t: number,
    show: boolean,
    accurate = false,
  ) {
    const { i, local } = locate(clips, t);
    const shot = clips[i];
    if (!shot) return;
    const scene = sources.get(shot.src);
    if (!scene) return;
    const part = Math.min(local / shot.duration, 1);
    const blend = i && shot.transition ? Math.min(1, local / Math.min(0.65, shot.duration * 0.45)) : 1;
    const prev = clips[i - 1],
      behind = blend < 1 ? sources.get(prev.src) : null;
    if (scene instanceof HTMLVideoElement) await seek(scene, local + shot.offset, accurate);
    if (behind instanceof HTMLVideoElement) await seek(behind, prev.duration + prev.offset - 0.04, accurate);
    function frame(clip: Clip, m: Media, f: number) {
      c.filter = grades[clip.grade];
      const zoom = [1, 1 + 0.21 * f, 1.21 - 0.21 * f, 1.25][clip.motion];
      const pan = clip.motion === 3 ? f : 0.5;
      cover(c, m, zoom, pan);
      const end = clip.end && sources.get(clip.end);
      if (end) {
        c.save();
        const phase = Math.min(1, Math.max(0, (f - 0.15) / 0.7));
        c.globalAlpha *= phase * phase * (3 - 2 * phase);
        cover(c, end, zoom, pan);
        c.restore();
      }
    }
    c.save();
    c.fillStyle = '#090911';
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    if (behind) {
      frame(prev, behind, 1);
      if (shot.transition === 1) c.globalAlpha = blend;
      else c.translate((1 - blend) * c.canvas.width, 0);
    }
    frame(shot, scene, part);
    c.restore();
    if (show && shot.text) subtitles(c, shot.text);
  }
  return { load, object, paint, dispose, sources };
}

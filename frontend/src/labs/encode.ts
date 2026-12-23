// A lossy WebP still is a RIFF container around a VP8 keyframe. Inspect the
// chunks rather than assuming a fixed byte offset (metadata may precede VP8).
async function videoFrame(canvas: HTMLCanvasElement) {
  const image = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob?.type === 'image/webp'
          ? resolve(blob)
          : reject(new Error('当前浏览器不支持 WebP 编码，请用 Chrome 或 Edge 体验')),
      'image/webp',
      0.89,
    ),
  );
  const bytes = await image.arrayBuffer();
  const data = new DataView(bytes);
  for (let at = 12; at + 8 <= bytes.byteLength; ) {
    const length = data.getUint32(at + 4, true);
    if (at + 8 + length > bytes.byteLength) break;
    if (data.getUint32(at) === 0x56503820) return new Uint8Array(bytes, at + 8, length);
    at += 8 + length + (length % 2);
  }
  throw new Error('浏览器未提供有效的 VP8 画面');
}
export async function encodeLoop(
  canvas: HTMLCanvasElement,
  seconds: number,
  draw: (time: number) => void | Promise<void>,
  options: { cancelled?: () => boolean; progress?: (fraction: number) => void } = {},
) {
  const { width: w, height: h } = canvas;
  const { Output, WebMOutputFormat, BufferTarget, EncodedVideoPacketSource, EncodedPacket } = await import(
    'mediabunny'
  );
  const fps = 24;
  const frames = Math.round(seconds * fps);
  const target = new BufferTarget();
  const output = new Output({ format: new WebMOutputFormat(), target });
  const video = new EncodedVideoPacketSource('vp8');
  output.addVideoTrack(video, { frameRate: fps });
  let url = '';
  try {
    await output.start();
    const decoderConfig = { codec: 'vp8', codedWidth: w, codedHeight: h };
    for (let i = 0; i < frames; i++) {
      if (options.cancelled?.()) throw new Error('已取消导出');
      await draw(i / frames);
      const packet = new EncodedPacket(await videoFrame(canvas), 'key', i / fps, 1 / fps);
      options.progress?.(i / frames);
      await video.add(packet, i === 0 ? { decoderConfig } : undefined);
    }
    await output.finalize();
    if (!target.buffer) throw new Error('动效导出失败');
    url = URL.createObjectURL(new Blob([target.buffer], { type: 'video/webm' }));
    const probe = document.createElement('video');
    try {
      probe.muted = true;
      probe.src = url;
      await new Promise<void>((ok, fail) => {
        const timer = window.setTimeout(() => fail(new Error('预览解码超时，请重试')), 4500);
        probe.onloadeddata = () => {
          clearTimeout(timer);
          if (
            !probe.videoWidth ||
            Math.abs(probe.duration - seconds) > 0.15 ||
            !Number.isFinite(probe.duration)
          ) {
            fail(new Error('视频时长校验失败，请重试'));
          } else ok();
        };
        probe.onerror = () => {
          clearTimeout(timer);
          fail(new Error('视频未能解码，请更换浏览器后重试'));
        };
      });
      options.progress?.(1);
      return url;
    } finally {
      probe.removeAttribute('src');
      probe.load();
    }
  } catch (e) {
    if (url) URL.revokeObjectURL(url);

    throw e;
  }
}

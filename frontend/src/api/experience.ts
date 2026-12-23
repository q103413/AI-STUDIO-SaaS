import { encodeLoop } from '@/labs/encode';
import { ref } from 'vue';
import { EXAMPLES } from '@/data/scenarios';
import type { AIModel, Asset, Job, Project, SubmitJobPayload, SubmitJobResult, Plan } from '@/types';

// 独立访客空间，不签发令牌，不调用受保护的 API，不写入服务器。
export const visiting = ref(false);
const time = () => new Date().toISOString();
let serial = 0;
const uid = () => Date.now().toString(36) + '-' + ++serial;
const projects: Project[] = [];
const jobs: Job[] = [];
const assets: Asset[] = [];
let models: AIModel[] = [];
export const guestUser = {
  id: 'visitor',
  username: 'visitor',
  nickname: '体验访客',
  email: '',
  role: 'guest',
  status: 1,
  points: 0,
  created_at: time(),
};
function project(title: string): Project {
  const item = {
    id: uid(),
    user_id: guestUser.id,
    title,
    created_at: time(),
    updated_at: time(),
    agent_state_json: '{}',
  };
  projects.unshift(item);
  return item;
}
function asset(
  url: string,
  type: string,
  project_id: string,
  tag: string,
  job_id?: string,
  thumb_url?: string,
) {
  const a = { id: uid(), project_id, job_id, url, tag, asset_type: type, created_at: time(), thumb_url };
  assets.unshift(a);
  return a;
}
export function enterVisitor() {
  if (!projects.length) {
    const id = project('我的体验项目').id;
    for (const src of [
      '/thumbs/portrait-3.jpg',
      '/thumbs/pet-2.jpg',
      '/thumbs/music-1.jpg',
      '/heroes/comic.jpg',
      '/heroes/sky.webp',
    ]) {
      asset(src, 'image', id, 'ref');
    }
  }
  visiting.value = true;
}
export function leaveVisitor() {
  visiting.value = false;
  for (const a of assets) if (a.url.startsWith('blob:')) URL.revokeObjectURL(a.url);
  projects.length = jobs.length = assets.length = 0;
}
export function visitorModels(catalog: AIModel[]) {
  const name = { image: '图像构图', video: '粒子动效', doc: '文案提纲' };
  models = catalog
    .filter((m) => m.provider === 'mock')
    .map((m) => ({
      ...m,
      points_cost: 0,
      display_name: '体验 · ' + name[m.task_type],
      capabilities: {
        ...m.capabilities,
        modes: m.capabilities.modes.filter((x) => m.task_type !== 'video' || x !== 'i2v'),
        max_ref_images: m.task_type === 'image' ? 1 : 0,
        params: m.capabilities.params.filter((p) => ['ratio', 'n', 'duration'].includes(p.key)),
      },
    }));
  return models;
}
function artwork(prompt: string) {
  const item = EXAMPLES.find((x) => x.thumb && prompt.startsWith(x.template.prompt.slice(0, 12)));
  if (item?.thumb) return item.thumb;
  const matches: [RegExp, string][] = [
    [/云海|蝠鲼|飞鱼|鲸|天空/, 'sky.webp'],
    [/剑|侠|竹林|武士/, 'comic.jpg'],
    [/国潮|祥云|龙|金色/, 'guochao.jpg'],
    [/猫|狗|宠物/, 'pet.jpg'],
    [/人像|少女|写真|肖像/, 'portrait.jpg'],
    [/耳机|音乐|霓虹/, 'music.jpg'],
    [/电商|香水|产品|鞋/, 'ecom.jpg'],
  ];
  return '/heroes/' + (matches.find(([r]) => r.test(prompt))?.[1] || 'sky.webp');
}
function dimensions(ratio: string, size: number) {
  const [a, b] = ratio.split(':').map(Number);
  const r = a / b > 0 && Number.isFinite(a / b) ? Math.min(3, Math.max(0.33, a / b)) : 1;
  return [Math.round((size * Math.min(r, 1)) / 2) * 2, Math.round((size * Math.min(1 / r, 1)) / 2) * 2];
}
async function crop(p: SubmitJobPayload, ratio: string, i: number) {
  const img = new Image();
  img.src = p.ref_images?.[0] || artwork(p.prompt);
  await img.decode();
  const canvas = document.createElement('canvas');
  const [w, h] = dimensions(ratio, 1440);
  canvas.width = w;
  canvas.height = h;
  const scale = Math.max(w / img.width, h / img.height) * (1 + i * 0.08);
  const ctx = canvas.getContext('2d')!;
  const style = p.style || '';
  ctx.filter = style.includes('胶片')
    ? 'sepia(.25) saturate(.88)'
    : style.includes('朋克')
      ? 'saturate(1.6) hue-rotate(20deg)'
      : style.includes('电影')
        ? 'contrast(1.1) saturate(.9)'
        : 'none';
  ctx.drawImage(
    img,
    (w - img.width * scale) * 0.58,
    (h - img.height * scale) * 0.42,
    img.width * scale,
    img.height * scale,
  );
  return await blobUrl(canvas);
}
function blobUrl(canvas: HTMLCanvasElement) {
  return new Promise<string>((ok, fail) =>
    canvas.toBlob(
      (b) => (b ? ok(URL.createObjectURL(b)) : fail(new Error('图片导出失败'))),
      'image/jpeg',
      0.94,
    ),
  );
}
export function particleFrames(ctx: CanvasRenderingContext2D, prompt:string){
  const {width:w,height:h}=ctx.canvas
  const hue = Array.from(prompt).reduce((s, c) => s + c.charCodeAt(0), 0) % 360;
  const size = Math.min(w, h);
  const tau = Math.PI * 2;
  // 立体扭结轨道，逐帧透视投影到画布。
  return function draw(t: number) {
    const bg = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, size * 0.78);
    bg.addColorStop(0, 'hsl(' + hue + ' 53% 16%)');
    bg.addColorStop(1, '#04050c');
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 30; j++) {
      const angle = (tau * j) / 30;
      ctx.fillStyle = 'hsla(' + ((hue + 70 * Math.sin(angle) + 360) % 360) + ',92%,68%,.61)';
      for (let i = 0; i < 185; i++) {
        const u = ((i + t * 12) * tau) / 185;
        const r = 0.64 + 0.25 * Math.cos(3 * u) + 0.08 * Math.sin(angle + u * 6);
        const x = Math.sin(2 * u) * r,
          y = Math.cos(2 * u) * r,
          z = 0.34 * Math.sin(3 * u) + 0.09 * Math.cos(angle + u * 6);
        const depth = z * Math.cos(t * tau) - x * Math.sin(t * tau);
        const a = x * Math.cos(t * tau) + z * Math.sin(t * tau);
        const k = (0.4 * size) / (1.05 - depth * 0.32),
          d = ((1.13 + depth) * size) / 345;
        ctx.fillRect(w / 2 + (a * 0.9 - y * 0.43) * k, h / 2 + (y * 0.9 + a * 0.43) * k, d, d);
      }
    }
  }
}

async function motion(p: SubmitJobPayload, ratio: string) {
  const canvas = document.createElement('canvas');
  const [w, h] = dimensions(ratio, 960);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!;
  const seconds = Math.min(8, Math.max(2, Number(p.params?.duration) || 4));
  const draw = particleFrames(ctx, p.prompt)
  draw(0);
  const thumb = await blobUrl(canvas);
  try {
    const url = await encodeLoop(canvas, seconds, draw, { cancelled: () => !visiting.value });
    return { thumb, url };
  } catch (e) {
    URL.revokeObjectURL(thumb);
    throw e;
  }
}
async function render(p: SubmitJobPayload): Promise<SubmitJobResult> {
  const model = models.find((m) => m.id === p.model_id);
  if (!model) throw new Error('请选择体验模型');
  const kind = model.task_type,
    pid = p.project_id || projects[0]?.id;
  const ratio = String(p.ratio || p.params?.ratio || '16:9');
  const urls: string[] = [];
  let thumb: string | undefined;
  if (kind === 'image') {
    for (let i = 0; i < Math.min(4, Math.max(1, Number(p.params?.n) || 1)); i++)
      urls.push(await crop(p, ratio, i));
  } else if (kind === 'video') {
    const clip = await motion(p, ratio);
    thumb = clip.thumb;
    urls.push(clip.url);
  } else {
    const lines = p.prompt.split(/[。；\n]/).filter(Boolean);
    const md = [
      '# ' + p.prompt.slice(0, 24),
      '',
      '> 演示文稿 · 本地提纲模板',
      '',
      '## 创作简报',
      p.prompt,
      '',
      '## 内容结构',
      ...lines.slice(0, 6).map((l, i) => '- 第 ' + (i + 1) + ' 节 · ' + l.trim()),
      '',
      '## 执行清单',
      '- 明确目标读者，确定开场问题',
      '- 为每节准备一个案例和一条可核实的依据',
      '- 删除重复信息，核对引用和结尾行动建议',
    ].join('\n');
    urls.push(URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=UTF-8' })));
  }
  if (!visiting.value) throw new Error('体验已结束');
  const job: Job = {
    id: uid(),
    project_id: pid,
    parent_job_id: p.parent_job_id,
    model_id: model.id,
    model_name: model.display_name,
    provider: 'mock',
    task_type: kind,
    status: 'succeeded',
    prompt: p.prompt,
    params_json: JSON.stringify(p.params || {}),
    ref_images: p.ref_images || [],
    result_urls: urls,
    result_url: urls[0],
    thumb_url: thumb,
    progress: 100,
    cost_actual: 0,
    created_at: time(),
    finished_at: time(),
  };
  jobs.unshift(job);
  urls.forEach((url) => asset(url, kind, pid, 'output', job.id, thumb));
  return { job, model, match_reason: '本地体验', provider_ready: true, points_cost: 0, balance: 0 };
}
export const visitor = {
  projects: () => [...projects],
  patch: (id: string, payload: { title?: string; agent_state?: unknown }) => {
    const item = projects.find((p) => p.id === id);
    if (!item) throw new Error('没有找到体验项目');
    if (payload.title?.trim()) item.title = payload.title.trim();
    if (payload.agent_state !== undefined) item.agent_state_json = JSON.stringify(payload.agent_state);
    item.updated_at = time();
    return item;
  },
  project,
  jobs: (id?: string) => jobs.filter((j) => !id || j.project_id === id),
  assets: (id?: string, tag?: string) =>
    assets.filter((a) => (!id || a.project_id === id) && (!tag || a.tag === tag)),
  render,
  retry: async (id: string) => {
    const j = jobs.find((j) => j.id === id);
    if (!j) throw new Error('未找到体验作品');
    return (await render({ ...j, parent_job_id: id, params: JSON.parse(j.params_json) })).job;
  },
  upload: (file: File, pid?: string, tag = 'ref') => {
    if (!/^image\/(png|jpeg|webp|gif)$/i.test(file.type))
      throw new Error('访客支持上传 PNG、JPEG、WebP 与 GIF');
    return asset(URL.createObjectURL(file), 'image', pid || projects[0].id, tag);
  },
  remove: (id: string) => {
    const i = assets.findIndex((a) => a.id === id);
    if (i >= 0) assets.splice(i, 1);
    return { ok: true };
  },
  plan: (p: { brief: string; shot_count?: number; ratio?: string; model_id?: string }): Plan => {
    const parts = p.brief
      .split(/[。；，\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const model_id = p.model_id || 'mock-video';
    return {
      task_type: 'video',
      model_id,
      model_name: '演示分镜',
      reason: '浏览器分句模板',
      shots: Array.from({ length: Math.min(8, Math.max(1, p.shot_count || 4)) }, (_, i) => {
        const title = [
          '全景建立',
          '人物特写',
          '动作推进',
          '场景转换',
          '情绪特写',
          '远景收束',
          '细节补拍',
          '定格',
        ][i];
        return {
          index: i + 1,
          title,
          prompt: title + '，' + (parts[i % parts.length] || p.brief),
          duration: 4,
          ratio: p.ratio || '16:9',
          model_id,
        };
      }),
    };
  },
};

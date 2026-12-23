import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';
export interface LocalItem {
  recipe?: string;
  id: string;
  owner: string;
  name: string;
  created: number;
  blob: Blob;
  kind: '拼贴' | '光影' | '动效';
}
function owner() {
  return useAuthStore().user?.id || 'visitor';
}
async function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('ai-studio-local-art', 1);
    open.onupgradeneeded = () =>
      open.result.createObjectStore('works', { keyPath: 'id' }).createIndex('owner', 'owner');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('works', mode);
      tx.onabort = () => reject(tx.error);
      const req = op(tx.objectStore('works'));
      tx.oncomplete = () => resolve(req.result);
    });
  } finally {
    db.close();
  }
}
// Include canvas encoding and Blob reads in the same pending write as the
// IndexedDB transaction. A newly opened shelf must see the last save.
const pendingWrites = new Set<Promise<void>>();
export async function listItems(): Promise<LocalItem[]> {
  await Promise.allSettled([...pendingWrites]);
  const result: LocalItem[] = await run('readonly', (s) => s.index('owner').getAll(owner()));
  return result.sort((a, b) => b.created - a.created);
}
export async function deleteItem(item: LocalItem) {
  if (item.owner !== owner()) throw Error('无法操作其他人的作品');
  return run('readwrite', (s) => s.delete(item.id));
}
export function download(url: string, name: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
}
export function snapshot(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error('导出失败，请检查图片来源或尺寸'))),
      'image/png',
    ),
  );
}
export async function saveWork(
  source: Promise<Blob>,
  name: string,
  kind: LocalItem['kind'],
  recipe?: string,
) {
  const ui = useUiStore();
  const account = owner();
  const created = Date.now();
  const id = created.toString(36) + '-' + Math.random().toString(36).slice(2);
  const write = source.then(async (blob) => {
    const item: LocalItem = { id, owner: account, name, created, blob, kind, recipe };
    await run('readwrite', (store) => store.add(item));
  });
  pendingWrites.add(write);
  try {
    await write;
    ui.ok('已保存到作品库 · 本机作品', '仅保存在当前浏览器，清理站点数据后将丢失');
  } catch {
    ui.err('本机保存失败，请检查浏览器存储权限和可用空间，或直接下载作品');
  } finally {
    pendingWrites.delete(write);
  }
}
export function savePNG(canvas: HTMLCanvasElement, name: string) {
  download(canvas.toDataURL('image/png'), name + '.png');
}
export function openCanvas(canvas: HTMLCanvasElement) {
  const ui = useUiStore();
  ui.canvasImport = canvas.toDataURL('image/png');
  ui.goCanvas();
}

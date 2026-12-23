// 兼容局域网和 IP 上通过 HTTP 打开的页面。
export async function copyText(value: string) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return;
    } catch {
      /* 尝试传统复制 */
    }
  }
  const previous = document.activeElement as HTMLElement | null;
  const input = document.createElement('textarea');
  input.value = value;
  input.style.cssText = 'position:fixed;top:0;left:-999px;opacity:0';
  document.body.appendChild(input);
  try {
    input.select();
    if (!document.execCommand('copy')) throw new Error('请手动复制');
  } finally {
    input.remove();
    previous?.focus({ preventScroll: true });
  }
}

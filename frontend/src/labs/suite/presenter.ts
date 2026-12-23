import { cover, subtitles } from './media';
export const script =
  '欢迎来到创意工作室。从一张照片，到一段故事，再到一支完整的短片。现在，和我一起，开始创作吧。';
export const voices = ['星澜', '琥珀', '青柠'];
const sets = [
  ['#30224f', '#a793ff', '#130e39', '#fbcaaf'],
  ['#602334', '#ffb78a', '#341530', '#e7a185'],
  ['#134054', '#7cead9', '#111e36', '#ffd4b2'],
];
export function present(
  c: CanvasRenderingContext2D,
  time: number,
  level: number,
  caption: string,
  style = 0,
  cloth = '#716bea',
  mood = 0,
  motion = 1,
  room = 0,
  portrait?: HTMLImageElement,
) {
  const { width: w, height: h } = c.canvas;
  const [hair, light, ink, skin] = sets[style];
  const [glow, wall] = [
    ['#9992fe', '#30265e'],
    ['#41cdcb', '#103052'],
    ['#ffaa7d', '#672152'],
  ][room];
  function fill(d: string, col: string | CanvasGradient) {
    c.fillStyle = col;
    c.fill(new Path2D(d));
  }
  function oval(x: number, y: number, a: number, b: number, col: string | CanvasGradient) {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
    c.fill();
  }
  function grad(y: number, end: number, col: string, last: string) {
    const g = c.createLinearGradient(0, y, 0, end);
    g.addColorStop(0, col);
    g.addColorStop(1, last);
    return g;
  }
  c.save();
  const bg = c.createRadialGradient(0.5 * w, h * 0.28, 1, 0.5 * w, h * 0.4, h * 0.9);
  bg.addColorStop(0, glow);
  bg.addColorStop(1, wall);
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  c.translate(w / 2, h * 0.48);
  const scale = Math.min(h / 560, w / 410);
  c.scale(scale, scale);
  for (let i = 0; i < 5; i++) {
    c.strokeStyle = '#ffffff24';
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(0, 25, 215 + i * 74, 215 + i * 74, 0, 0, Math.PI * 2);
    c.stroke();
  }
  for (let i = -12; i <= 12; i++) {
    const a = 12 + (Math.sin(i * 9 + time * 3) + 1) * level * 49;
    c.fillStyle = '#ffffff30';
    c.beginPath();
    c.roundRect(i * 39, 20 - a / 2, 6, a, 3);
    c.fill();
  }
  if (!portrait) {
    const sway = Math.sin(time * 2) * motion;
    c.translate(sway * 4, 6 + sway * 2);
    const locks = grad(-210, 127, hair, ink);
    if (style !== 1)
      fill('M-133 -52Q-130 -199 0 -188Q141 -194 138 -39L160 132Q112 185 0 172Q-103 188 -160 132Z', locks);
    if (style === 2) for (const s of [-1, 1]) oval(107 * s, -143, 58, 58, locks);
    fill('M-44 52L-48 120L-153 150L0 241L153 150L48 120L44 52Z', grad(65, 134, '#bb605f', skin));
    fill(
      'M-210 350L-183 195Q-173 138 -68 117Q0 165 68 117Q173 138 183 195L210 350Z',
      grad(120, 288, cloth, ink),
    );
    fill('M-69 117L-41 105Q0 149 41 105L69 117L0 237Z', ink);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      fill('M42 100L108 128L79 152L96 173L0 239Z', '#ffffff48');
      fill('M126 207L157 207L157 216L126 216Z', light);
      c.restore();
    }
    c.rotate(0.034 * sway);
    oval(0, -63, 144, 152, locks);
    for (const s of [-1, 1]) {
      oval(s * 123, -11, 25, 31, skin);
      oval(s * 129, 15, 9, 14, light);
      oval(s * 143, -24, 22, 47, ink);
      oval(s * 150, -24, 14, 35, cloth);
      oval(s * 154, -24, 5, 21, light);
    }
    fill(
      'M-121 -65C-116 -220 117 -220 122 -65L112 9C100 67 33 102 0 102C-33 102 -100 67 -112 9Z',
      grad(-125, 104, skin, '#ffe0c9'),
    );
    fill(
      'M-126 -2Q-160 -187 -34 -193Q118 -220 133 -115L123 -10Q99 -86 39 -133Q9 -64 -111 -54Q-37 -84 -28 -124Q-74 -81 -110 -77Z',
      locks,
    );
    fill('M-107 -124Q-55 -206 21 -175Q-56 -165 -107 -124Z', '#ffffff28');
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      oval(76, 18, 24, 9, '#ff777547');
      fill('M25 -49Q57 -71 86 -46Q57 -59 25 -42Z', hair);
      if ((time % 3.2 > 2.99 && time % 3.2 < 3.15) || mood === 2) {
        fill('M25 -4Q55 -39 85 -8Q56 -26 25 -4Z', ink);
      } else {
        oval(55, -13, 24, 22, '#fff');
        oval(51, -12, 17, 22, grad(-28, 6, ink, hair));
        oval(51, -17, 12, 14, ink);
        oval(47, -22, 6, 6, 'white');
        oval(58, -8, 3, 3, light);
        fill('M26 -20Q44 -46 77 -32L89 -37L76 -21Q55 -41 26 -20Z', ink);
      }
      c.restore();
    }
    fill('M-3 2L-8 13L5 14Z', '#d3736980');
    const open = 3 + level * 22;
    fill(
      'M-28 ' +
        (mood === 1 ? 41 : 32) +
        ' Q0 44 28 ' +
        (mood === 1 ? 41 : 32) +
        ' Q0 ' +
        (43 + open * 2) +
        ' -28 ' +
        (mood === 1 ? 41 : 32) +
        'Z',
      '#8f343e',
    );
    if (level > 0.35) oval(0, 37 + open * 0.85, 10, level * 5, '#ff8f93');
    c.strokeStyle = ink;
    c.lineWidth = 5;
    c.stroke(new Path2D('M141 6Q135 55 72 49'));
    oval(72, 49, 13, 8, ink);
  }
  c.restore();
  if (portrait) cover(c, portrait);
  if (caption) subtitles(c, caption);
}

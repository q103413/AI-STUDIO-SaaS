import { defaults, type Scene, forms, palettes } from './sculpture';
// The URL fragment is untrusted. Reconstruct only supported fields without loading remote content.
export function restoreRecipe(source: string): Scene {
  const params = new URLSearchParams(source.slice(0, 2048));
  const conf = { ...defaults };
  const numbers = {
    form: [0, forms.length - 1],
    palette: [0, palettes.length - 1],
    tilt: [-360, 360],
    roll: [-180, 180],
    yaw: [-360, 360],
    zoom: [45, 155],
    density: [8, 100],
    volume: [5, 105],
    glow: [15, 110],
    speed: [1, 3],
  };
  for (const k of Object.keys(numbers) as Array<keyof typeof numbers>) {
    const v = Number(params.get(k));
    const [min, max] = numbers[k];
    if (params.has(k) && Number.isInteger(v) && min <= v && v <= max) conf[k] = v;
  }
  const format = params.get('format'),
    seconds = Number(params.get('seconds'));
  if (format && ['16:9', '1:1', '9:16', '4:3'].includes(format)) conf.format = format;
  if ([2, 4, 6].includes(seconds)) conf.seconds = seconds;
  conf.showTitle = params.get('showTitle') !== 'false';
  conf.title = (params.get('title') ?? conf.title).slice(0, 24);
  conf.caption = (params.get('caption') ?? conf.caption).slice(0, 50);
  return conf;
}
export function recipe(scene: Scene) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(scene)) {
    if (key === 'yaw' || key === 'tilt') {
      params.set(key, String(Math.round(Number(value) % 360)));
      continue;
    }
    if (!scene.showTitle && (key === 'title' || key === 'caption')) params.set(key, '');
    else params.set(key, String(value));
  }
  return params.toString();
}

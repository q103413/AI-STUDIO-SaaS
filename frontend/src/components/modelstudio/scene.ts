import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import {
  ENV_PRESETS,
  FINISHES,
  type ProductTemplate,
  type Angle,
  type BuiltModel,
} from '@/data/modelStudioDefs';
import { stats, paintTexture, PI } from './geometry';

function disposeObject(root: T.Object3D) {
  const textures = new Set<T.Texture>(),
    materials = new Set<T.Material>(),
    geometries = new Set<T.BufferGeometry>();
  root.traverse((o) => {
    if (!(o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points)) return;
    geometries.add(o.geometry);
    const list = Array.isArray(o.material) ? o.material : [o.material];
    for (const mat of list) {
      materials.add(mat);
      for (const val of Object.values(mat)) if (val instanceof T.Texture) textures.add(val);
    }
  });
  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
  geometries.forEach((g) => g.dispose());
}

export async function readModel(file: File) {
  const ext = file.name.split('.').pop()?.toLowerCase();
  let model: T.Object3D;
  if (ext === 'obj') {
    model = new OBJLoader().parse(await file.text());
  } else if (ext === 'glb' || ext === 'gltf') {
    const manager = new T.LoadingManager();
    manager.setURLModifier((url) => {
      if (!url.startsWith('data:') && !url.startsWith('blob:'))
        throw Error('请将外部贴图和数据打包到 GLB 文件中');
      return url;
    });
    model = (await new GLTFLoader(manager).parseAsync(await file.arrayBuffer(), '')).scene;
  } else throw Error('支持 .glb、内嵌资源的 .gltf 或 .obj 文件');
  const group = new T.Group();
  group.add(model);
  const info = stats(group);
  if (!info.vertices || !Object.values(info.size).every(Number.isFinite)) {
    disposeObject(group);
    throw Error('文件中没有可显示的网格');
  }
  return { group, info };
}
export function discard(group: T.Group) {
  disposeObject(group);
}

const angles: Angle[] = [
  [0, 0],
  [0, 0],
  [90, 0],
  [180, 0],
  [0, 89.9],
];
const toRad = PI / 180;
type FinishMaterial = T.MeshStandardMaterial | T.MeshPhongMaterial;
type Original = { color: T.Color; roughness?: number; metalness?: number };
function backdrop(i: number) {
  const preset = ENV_PRESETS[i];
  return paintTexture(768, 768, (c) => {
    const g = c.createRadialGradient(355, 350, 70, 390, 380, 575);
    g.addColorStop(0, preset.color);
    g.addColorStop(1, preset.color2);
    c.fillStyle = g;
    c.fillRect(0, 0, 768, 768);
  });
}
export class StudioScene {
  renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(32, 1, 0.01, 200);
  private controls: OrbitControls;
  private env: T.WebGLRenderTarget;
  private background = backdrop(0);
  private grid = new T.GridHelper(8, 32, 0x647284, 0x8a92a6);
  private shadow: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  private key = new T.DirectionalLight();
  private fill = new T.DirectionalLight();
  private edge = new T.DirectionalLight();
  private group?: T.Group;
  private originals = new Map<FinishMaterial, Original>();
  private bounds = new T.Box3();
  private recommended: Angle = [-30, 16];
  private observer: ResizeObserver;
  private targetSpread = 0;
  private spread = 0;
  private autoFit = true;
  private focus = -1;
  private expandedView?: Angle;
  private dirty = true;
  private raf = 0;
  private last = 0;
  private camTween?: { start: number; from: T.Spherical; to: T.Spherical; target: T.Vector3 };
  private hasParts = false;
  private size = 1;
  constructor(
    private host: HTMLElement,
    interaction: () => void,
    transparent = false,
  ) {
    const r = (this.renderer = new T.WebGLRenderer({ antialias: true, alpha: transparent }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.82;
    r.outputColorSpace = T.SRGBColorSpace;
    host.appendChild(r.domElement);
    this.scene.background = this.background;
    const room = new RoomEnvironment(),
      pmrem = new T.PMREMGenerator(r);
    this.env = pmrem.fromScene(room, 0.04);
    this.scene.environment = this.env.texture;
    room.dispose();
    pmrem.dispose();
    this.scene.add(this.key, this.key.target, this.fill, this.edge);
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    Object.assign(this.key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.1, far: 25 });
    this.key.shadow.camera.updateProjectionMatrix();
    this.key.shadow.normalBias = 0.008;
    this.key.shadow.bias = -0.00018;
    this.key.shadow.radius = 3;
    this.key.target.position.set(0, 1, 0);
    this.lighting(0);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.105;
    this.controls.autoRotateSpeed = 1.42;
    this.controls.addEventListener('change', () => {
      this.dirty = true;
    });
    this.controls.addEventListener('start', () => {
      this.autoFit = false;
      this.camTween = undefined;
      interaction();
    });
    this.grid.visible = false;
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.31;
    const map = paintTexture(256, 256, (c) => {
      const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, '#11121bbb');
      g.addColorStop(0.45, '#14141e88');
      g.addColorStop(0.78, '#16182828');
      g.addColorStop(1, '#1a1a2600');
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 256);
    });
    this.shadow = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
    );
    this.shadow.rotation.x = -PI / 2;
    this.scene.add(this.grid, this.shadow);
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(host);
    this.resize();
    this.frame(0);
  }
  private resize = () => {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.autoFit && this.group) this.refit();
    this.dirty = true;
  };
  private frame = (now: number) => {
    const dt = Math.min((now - this.last) / 1000, 0.08);
    this.last = now;
    if (Math.abs(this.targetSpread - this.spread) > 0.00001) {
      this.spread += (this.targetSpread - this.spread) * (1 - Math.exp(-dt * 12));
      if (Math.abs(this.targetSpread - this.spread) < 0.001) this.spread = this.targetSpread;
      this.positionParts();
    }
    if (this.camTween) {
      const { from, to, start, target } = this.camTween;
      const t = Math.min(1, Math.max(0, (now - start) / 550));
      const ease = t * t * (3 - 2 * t);

      const spherical = new T.Spherical(
        T.MathUtils.lerp(from.radius, to.radius, ease),
        T.MathUtils.lerp(from.phi, to.phi, ease),
        T.MathUtils.lerp(from.theta, to.theta, ease),
      );
      this.controls.target.lerpVectors(target, this.bounds.getCenter(new T.Vector3()), ease);
      this.camera.position.setFromSpherical(spherical).add(this.controls.target);
      if (t === 1) {
        this.camTween = undefined;
        this.refit();
      }
      this.dirty = true;
    }
    this.controls.update(dt);
    if (this.hasParts && this.controls.autoRotate && this.autoFit && !this.camTween) this.refit();
    if (this.dirty) {
      this.shadow.visible = this.camera.position.y > this.shadow.position.y;
      this.renderer.render(this.scene, this.camera);
      this.dirty = false;
    }
    this.raf = requestAnimationFrame(this.frame);
  };
  private place(
    built: { group: T.Group; info: BuiltModel['info'] },
    angle: Angle,
    main?: T.MeshStandardMaterial,
  ) {
    if (this.group) {
      this.scene.remove(this.group);
      disposeObject(this.group);
    }
    this.group = built.group;
    this.originals.clear();
    const remember = (m: FinishMaterial) => {
      this.originals.set(m, {
        color: m.color.clone(),
        ...(m instanceof T.MeshStandardMaterial ? { roughness: m.roughness, metalness: m.metalness } : {}),
      });
    };
    if (main) remember(main);
    else
      this.group.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          if ((m instanceof T.MeshStandardMaterial || m instanceof T.MeshPhongMaterial) && !m.map)
            remember(m);
        }
      });
    this.scene.add(this.group);
    this.recommended = angle;
    this.spread = this.targetSpread = 0;
    this.hasParts = !!main;
    this.focus = -1;
    this.shadow.material.opacity = 1;
    this.key.castShadow = this.hasParts;
    this.renderer.shadowMap.needsUpdate = true;
    if (main)
      this.group.traverse((o) => {
        if (o instanceof T.Mesh && !o.material.transparent) o.castShadow = o.receiveShadow = true;
      });
    this.bounds.setFromObject(this.group, true);
    const size = this.bounds.getSize(new T.Vector3()),
      center = this.bounds.getCenter(new T.Vector3());
    this.size = Math.max(size.length(), 0.00001);
    this.grid.position.set(center.x, this.bounds.min.y - 0.003 * this.size, center.z);
    this.grid.scale.setScalar(this.size * 0.93);
    this.shadow.scale.set(
      Math.max(size.x * 1.65, this.size * 0.41),
      Math.max(size.z * 1.52, this.size * 0.32),
      1,
    );
    this.shadow.position.set(center.x, this.bounds.min.y - 0.001 * this.size, center.z);
    this.controls.minDistance = this.size * 0.1;
    this.controls.maxDistance = this.size * 15;
    this.camera.near = this.size * 0.001;
    this.camera.far = this.size * 80;
    this.camera.updateProjectionMatrix();
    this.view(0, false);
    return {
      info: built.info,
      recolor: this.originals.size > 0,
      canFinish: [...this.originals.keys()].some((m) => m instanceof T.MeshStandardMaterial),
      parts: main ? this.group.children.map((a) => a.name) : [],
    };
  }
  template(t: ProductTemplate) {
    const built = t.build(t.defaultColor);
    this.expandedView = t.expandedView;
    return this.place(built, t.view, built.mainMaterial);
  }
  upload(built: Awaited<ReturnType<typeof readModel>>) {
    this.expandedView = undefined;
    return this.place(built, [32, 18]);
  }

  private positionParts() {
    if (!this.hasParts || !this.group) return;
    for (const obj of this.group.children) obj.position.copy(obj.userData.spread).multiplyScalar(this.spread);
    this.bounds.setFromObject(this.group.children[this.focus] ?? this.group);
    const center = this.bounds.getCenter(new T.Vector3());
    this.shadow.position.set(center.x, this.bounds.min.y - 0.002 * this.size, center.z);
    this.grid.position.copy(this.shadow.position);
    this.shadow.material.opacity = this.focus < 0 ? 1 - 0.65 * this.spread : 0;
    this.renderer.shadowMap.needsUpdate = true;
    if (this.autoFit && !this.camTween) this.refit();
    this.dirty = true;
  }
  isolate(index: number) {
    if (!this.hasParts || !this.group) return;
    this.focus = index;
    this.camTween = undefined;
    this.group.children.forEach((o, i) => (o.visible = index === -1 || index === i));
    this.autoFit = true;
    this.positionParts();
    this.view(0, false);
  }
  explode(value: number, recommended: boolean) {
    const switchView = !!this.targetSpread !== !!value;
    this.autoFit = true;
    this.targetSpread = value;
    if (recommended && this.expandedView && switchView) this.view(0);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.spread = value;
      this.positionParts();
    }
  }
  // Fit to projected mesh vertices instead of using the longest world-space edge.
  private distance(direction: T.Vector3) {
    if (!this.group) return 6;
    const right = new T.Vector3().crossVectors(this.camera.up, direction).normalize();
    const up = new T.Vector3().crossVectors(direction, right);
    const center = this.bounds.getCenter(new T.Vector3());
    const v = new T.Vector3();
    const halfHeight =
      Math.tan((this.camera.fov * toRad) / 2) * (this.host.clientHeight < 490 ? 0.585 : 0.64);
    const halfWidth =
      Math.tan((this.camera.fov * toRad) / 2) *
      this.camera.aspect *
      (this.host.clientWidth < 520 ? 0.83 : 0.768);
    let required = this.size * 0.6;
    this.group.updateMatrixWorld();
    this.group.traverseVisible((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      const pos = obj.geometry.getAttribute('position');
      if (!pos) return;
      const step = Math.max(1, Math.floor(pos.count / 2500));
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld).sub(center);
        required = Math.max(
          required,
          v.dot(direction) + Math.max(Math.abs(v.dot(right)) / halfWidth, Math.abs(v.dot(up)) / halfHeight),
        );
      }
    });
    return required;
  }
  private refit() {
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    const distance = this.distance(dir);
    this.bounds.getCenter(this.controls.target);
    this.camera.position.copy(this.controls.target).addScaledVector(dir, distance);
    this.dirty = true;
  }
  view(index: number, animate = true) {
    const suggested =
      this.targetSpread && this.focus < 0 ? (this.expandedView ?? this.recommended) : this.recommended;
    const [yaw, tilt] = index === 0 ? suggested : angles[index];
    const dir = new T.Vector3().setFromSphericalCoords(1, (90 - tilt) * toRad, yaw * toRad);
    const distance = this.distance(dir);
    this.autoFit = true;
    this.controls.enableDamping = false;
    this.controls.update(0);
    this.controls.enableDamping = true;
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const from = new T.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
      const to = new T.Spherical().setFromVector3(dir.multiplyScalar(distance));
      to.theta = from.theta + Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta));
      this.camTween = { start: performance.now(), from, to, target: this.controls.target.clone() };
    } else {
      this.camTween = undefined;
      this.bounds.getCenter(this.controls.target);
      this.camera.position.copy(this.controls.target).addScaledVector(dir, distance);
      this.controls.update(0);
    }
    this.dirty = true;
  }
  rotate(on: boolean) {
    this.controls.autoRotate = on;
    if (on) this.camTween = undefined;
  }
  showGrid(on: boolean) {
    this.grid.visible = on;
    this.dirty = true;
  }
  wireframe(on: boolean) {
    this.group?.traverse((o) => {
      if (o instanceof T.Mesh) {
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.wireframe = on;
      }
    });
    this.shadow.material.visible = !on;
    this.dirty = true;
  }
  surface(color: string, finish: number) {
    const preset = FINISHES[finish];
    for (const [mat, initial] of this.originals) {
      if (color) mat.color.set(color);
      else mat.color.copy(initial.color);
      if (mat instanceof T.MeshStandardMaterial) {
        mat.metalness = preset.metalness ?? initial.metalness!;
        mat.roughness = preset.roughness ?? initial.roughness!;
      }
    }
    this.dirty = true;
  }
  lighting(index: number) {
    const scheme = [
      ['#fff6e7', '#c9daff', '#fff2ee', 2.14, 0.96, 2.02, 0.85],
      ['#ffcf93', '#ffedcd', '#ffb66f', 2.63, 0.84, 2.51, 0.7],
      ['#c5e6ff', '#c5d4ff', '#7fafff', 2.38, 0.97, 2.8, 0.73],
      ['#ffc887', '#b9b1ff', '#8ca4ff', 2.11, 0.25, 5.2, 0.28],
    ] as const;
    const [key, fill, rim, k, f, r, ambient] = scheme[index];
    this.key.color.set(key);
    this.key.intensity = k;
    this.fill.color.set(fill);
    this.fill.intensity = f;
    this.edge.color.set(rim);
    this.edge.intensity = r;
    this.key.position.set(index === 3 ? 6 : -4, 6, 4);
    this.fill.position.set(4, 1, 2);
    this.edge.position.set(1, 3, -5);
    this.scene.environmentIntensity = ambient * 0.79;
    this.renderer.shadowMap.needsUpdate = true;
    this.dirty = true;
  }
  expose(value: number) {
    this.renderer.toneMappingExposure = value * 0.82;
    this.dirty = true;
  }
  backdrop(index: number) {
    this.background.dispose();
    this.background = backdrop(index);
    this.scene.background = this.background;
    this.dirty = true;
  }
  // Offscreen product layer. Restore the viewer before its next animation frame.
  productLayer() {
    const {renderer, scene} = this;
    const before = scene.background;
    const dim = renderer.getSize(new T.Vector2()), dpr = renderer.getPixelRatio();
    const layer = document.createElement('canvas');
    try {
      scene.background = null;
      renderer.setDrawingBufferSize(dim.x, dim.y, 1350 / Math.max(dim.x, dim.y));
      renderer.render(scene, this.camera);
      layer.width = renderer.domElement.width;
      layer.height = renderer.domElement.height;
      layer.getContext('2d')!.drawImage(renderer.domElement,0,0);
      return layer;
    } finally {
      scene.background = before;
      renderer.setDrawingBufferSize(dim.x, dim.y, dpr);
      this.dirty = true;
    }
  }
  snapshot() {
    const renderer = this.renderer,
      dim = renderer.getSize(new T.Vector2()),
      dpr = renderer.getPixelRatio();
    try {
      renderer.setDrawingBufferSize(dim.x, dim.y, 1920 / Math.max(dim.x, dim.y));
      renderer.render(this.scene, this.camera);
      return renderer.domElement.toDataURL('image/png');
    } finally {
      renderer.setDrawingBufferSize(dim.x, dim.y, dpr);
      this.dirty = true;
    }
  }
  dispose() {
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    this.controls.dispose();
    disposeObject(this.scene);
    this.background.dispose();
    this.env.dispose();
    this.key.shadow.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

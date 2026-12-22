/**
 * @mkkellogg/gaussian-splats-3d 的类型声明（库本身不提供 .d.ts）。
 * 仅声明本项目用到的最小 API 面。
 */
declare module '@mkkellogg/gaussian-splats-3d' {
  export interface ViewerOptions {
    cameraUp?: [number, number, number]
    initialCameraPosition?: [number, number, number]
    initialCameraLookAt?: [number, number, number]
    rootElement?: HTMLElement
    selfDrivenMode?: boolean
    useBuiltInControls?: boolean
    sharedMemoryForWorkers?: boolean
    gpuAcceleratedSort?: boolean
    integerBasedSort?: boolean
    ignoreDevicePixelRatio?: boolean
    sphericalHarmonicsDegree?: number
    renderMode?: number
    sceneRevealMode?: number
    logLevel?: number
    dynamicScene?: boolean
    antialiased?: boolean
    focalAdjustment?: number
    maxScreenSpaceSplatSize?: number
    [key: string]: unknown
  }

  export interface AddSplatSceneOptions {
    format?: number
    splatAlphaRemovalThreshold?: number
    showLoadingUI?: boolean
    position?: [number, number, number]
    rotation?: [number, number, number, number]
    scale?: [number, number, number]
    progressiveLoad?: boolean
    onProgress?: (progress: number, loadedSplatCount: number, totalSplatCount: number) => void
    [key: string]: unknown
  }

  export interface OrbitLikeControls {
    autoRotate: boolean
    autoRotateSpeed: number
    target: { set(x: number, y: number, z: number): void }
    update(): void
  }

  export class Viewer {
    constructor(options?: ViewerOptions)
    addSplatScene(path: string, options?: AddSplatSceneOptions): Promise<void>
    addSplatScenes(scenes: Array<{ path: string } & AddSplatSceneOptions>): Promise<void>
    removeSplatScene(index: number): Promise<void>
    start(): void
    stop(): void
    dispose(): Promise<void>
    update(): void
    render(): void
    setSplatScale(scale: number): void
    setRenderMode(mode: number): void
    getSceneCount(): number
    isDisposingOrDisposed(): boolean
    camera: { position: { set(x: number, y: number, z: number): void }; up: { set(x: number, y: number, z: number): void } } | null
    controls: OrbitLikeControls | null
    renderer: { setPixelRatio(v: number): void; domElement: HTMLCanvasElement } | null
  }

  export const SceneFormat: { Ply: number; Splat: number; KSplat: number }
  export const RenderMode: { Always: number; OnChange: number; Never: number }
  export const SceneRevealMode: { Default: number; Gradual: number; Instant: number }
  export const LogLevel: { None: number; Error: number; Warning: number; Info: number; Debug: number }
  export const SplatRenderMode: { ThreeD: number; TwoD: number }
}

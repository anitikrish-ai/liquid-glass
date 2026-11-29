// Type definitions for Native Web Liquid Glass Engine

export type GlassPresetName =
  | 'button'
  | 'panel'
  | 'navbar'
  | 'toolbar'
  | 'sidebar'
  | 'dialog'
  | 'liquid_lens'
  | 'custom';

export type EngineBackend = 'webgpu' | 'webgl2' | 'css';

export interface RGBAColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface GlassMaterialConfig {
  refractiveIndex?: number;      // Optical index n (e.g. 1.52)
  dispersion?: number;           // Cauchy dispersion coefficient (e.g. 0.018)
  roughness?: number;            // 0.0 (crystal clear) to 1.0 (frosted)
  thickness?: number;            // Physical depth in px (e.g. 20.0)

  cornerRadius?: number;         // Outer corner rounding in px
  bevelWidth?: number;           // Curved chamfer band in px
  curvaturePower?: number;       // Squircle exponent (4.0 = continuous curve)
  surfaceTension?: number;       // Fluid boundary tension

  specularPower?: number;        // GGX exponent (e.g. 48.0)
  specularIntensity?: number;    // Highlight glint factor
  fresnelF0?: number;            // Base reflectance at normal incidence
  rimIllumination?: number;      // Edge caustics glow intensity

  tintColor?: RGBAColor;         // Volumetric absorption color
  rimColor?: RGBAColor;          // Edge caustics color

  pointerTracking?: boolean;     // Whether specular highlight tracks cursor
  enableRipples?: boolean;       // Fluid surface ripples on tap/click
}

export interface GlassElementDescriptor {
  id: string;
  target: HTMLElement;
  preset: GlassPresetName;
  material: GlassMaterialConfig;
  active: boolean;
  bounds: DOMRect;
}

export interface EngineOptions {
  preferredBackend?: EngineBackend;
  targetCanvas?: HTMLCanvasElement;
  autoResize?: boolean;
  dpr?: number;
  respectA11y?: boolean;
  powerPreference?: 'low-power' | 'high-performance';
}

export interface EngineDiagnostics {
  backend: EngineBackend;
  fps: number;
  activeElements: number;
  isSleeping: boolean;
  drawCallCount: number;
  gpuMemoryEstimateMB: number;
}

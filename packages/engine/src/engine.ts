// Core Engine Coordinator: WebGPU with WebGL2 & CSS fallbacks

import type {
  EngineBackend,
  EngineDiagnostics,
  EngineOptions,
  GlassElementDescriptor,
  GlassMaterialConfig,
  GlassPresetName,
} from './types.ts';
import { MATERIAL_PRESETS, serializeUniforms } from './materials.ts';
import { DomSynchronizer } from './components/dom-sync.ts';
import { PointerTracker } from './interaction/pointer.ts';
import { A11yTracker } from './interaction/a11y.ts';
import { initWebGpuContext, type WebGpuContext } from './webgpu/context.ts';
import { createGlassPipelines, type GlassPipelines } from './webgpu/pipeline.ts';
import { createTexturePackage, type TexturePackage } from './webgpu/textures.ts';
import { WebGL2GlassRenderer } from './fallback/webgl2.ts';
import { CssGlassFallback } from './fallback/css.ts';

export class LiquidGlassEngine {
  private canvas: HTMLCanvasElement;
  private backend: EngineBackend = 'css';
  private webgpuCtx: WebGpuContext | null = null;
  private webgpuPipelines: GlassPipelines | null = null;
  private webgpuTextures: TexturePackage | null = null;
  private webgpuUniformBuffer: GPUBuffer | null = null;
  private webgpuBindGroup: GPUBindGroup | null = null;

  private webgl2Renderer: WebGL2GlassRenderer | null = null;

  private domSync: DomSynchronizer;
  private a11y: A11yTracker;
  private pointerTrackers: Map<string, PointerTracker> = new Map();

  private isDirty = true;
  private isSleeping = false;
  private rafId: number | null = null;
  private lastTime = 0;
  private frameCount = 0;
  private fps = 60;
  private dpr = 1;

  private glassWgsl: string;
  private blurWgsl: string;
  private webgl2Frag: string;

  constructor(
    canvas: HTMLCanvasElement,
    shaders: { glassWgsl: string; blurWgsl: string; webgl2Frag: string },
    options: EngineOptions = {}
  ) {
    this.canvas = canvas;
    this.glassWgsl = shaders.glassWgsl;
    this.blurWgsl = shaders.blurWgsl;
    this.webgl2Frag = shaders.webgl2Frag;
    this.dpr = options.dpr || (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);

    this.domSync = new DomSynchronizer(() => this.markDirty());
    this.a11y = new A11yTracker(() => this.markDirty());
  }

  public async init(preferredBackend: EngineBackend = 'webgpu'): Promise<EngineBackend> {
    this.resizeCanvas();

    if (preferredBackend === 'webgpu') {
      const gpu = await initWebGpuContext(this.canvas);
      if (gpu) {
        this.webgpuCtx = gpu;
        this.webgpuPipelines = createGlassPipelines(
          gpu.device,
          gpu.format,
          this.glassWgsl,
          this.blurWgsl
        );
        this.webgpuTextures = createTexturePackage(gpu.device, this.canvas.width, this.canvas.height);

        this.webgpuUniformBuffer = gpu.device.createBuffer({
          label: 'LiquidGlass_UniformBuffer',
          size: 128, // 32 floats * 4 bytes
          usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });

        this.webgpuBindGroup = gpu.device.createBindGroup({
          layout: this.webgpuPipelines.glassBindGroupLayout,
          entries: [
            { binding: 0, resource: { buffer: this.webgpuUniformBuffer } },
            { binding: 1, resource: this.webgpuTextures.sampler },
            { binding: 2, resource: this.webgpuTextures.backdropTexture.createView() },
            { binding: 3, resource: this.webgpuTextures.blurredBackdropTexture.createView() },
            { binding: 4, resource: this.webgpuTextures.waveTexture.createView() },
          ],
        });

        this.backend = 'webgpu';
        this.startLoop();
        return 'webgpu';
      }
    }

    // Attempt WebGL2 Fallback
    try {
      this.webgl2Renderer = new WebGL2GlassRenderer(this.canvas, this.webgl2Frag);
      this.backend = 'webgl2';
      this.startLoop();
      return 'webgl2';
    } catch {
      // CSS Fallback
      this.backend = 'css';
      this.canvas.style.display = 'none';
      return 'css';
    }
  }

  public register(
    target: HTMLElement,
    preset: GlassPresetName = 'panel',
    material: GlassMaterialConfig = {}
  ): GlassElementDescriptor {
    const desc = this.domSync.register(target, preset, material);

    if (this.backend === 'css') {
      CssGlassFallback.applyFallbackStyles(
        target,
        preset,
        material,
        this.a11y.prefs.darkMode,
        this.a11y.prefs.highContrast
      );
    } else {
      // Pointer listener for WebGPU / WebGL2
      const tracker = new PointerTracker(target, (u, v, strength) => {
        this.markDirty();
      });
      this.pointerTrackers.set(desc.id, tracker);
    }

    this.markDirty();
    return desc;
  }

  public markDirty() {
    this.isDirty = true;
    if (this.isSleeping) {
      this.isSleeping = false;
      this.startLoop();
    }
  }

  private resizeCanvas() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.floor(rect.width * this.dpr) || 800;
    const h = Math.floor(rect.height * this.dpr) || 600;

    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.markDirty();
    }
  }

  private startLoop() {
    if (this.rafId !== null) return;
    const tick = (nowMs: number) => {
      this.rafId = requestAnimationFrame(tick);
      this.render(nowMs);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private render(nowMs: number) {
    const dt = (nowMs - this.lastTime) / 1000;
    this.lastTime = nowMs;

    this.frameCount++;
    if (this.frameCount % 30 === 0) {
      this.fps = dt > 0 ? Math.round(1 / dt) : 60;
    }

    // Check pointer wave decays
    let wavesActive = false;
    for (const tracker of this.pointerTrackers.values()) {
      if (tracker.state.waveEnergy > 0) {
        tracker.decay(0.96);
        wavesActive = true;
      }
    }

    if (!this.isDirty && !wavesActive) {
      this.isSleeping = true;
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      return;
    }

    const elements = this.domSync.getActiveElements();

    if (this.backend === 'webgpu' && this.webgpuCtx && this.webgpuPipelines && this.webgpuUniformBuffer && this.webgpuBindGroup) {
      const commandEncoder = this.webgpuCtx.device.createCommandEncoder();
      const currentTextureView = this.webgpuCtx.context.getCurrentTexture().createView();

      const renderPass = commandEncoder.beginRenderPass({
        colorAttachments: [
          {
            view: currentTextureView,
            clearValue: { r: 0.0, g: 0.0, b: 0.0, a: 0.0 },
            loadOp: 'clear',
            storeOp: 'store',
          },
        ],
      });

      renderPass.setPipeline(this.webgpuPipelines.glassPipeline);

      for (const elem of elements) {
        const tracker = this.pointerTrackers.get(elem.id);
        const pState = tracker?.state || { x: elem.bounds.width * 0.5, y: elem.bounds.height * 0.5, pressure: 0, waveEnergy: 0 };

        const uniformsData = serializeUniforms(
          { ...MATERIAL_PRESETS[elem.preset], ...elem.material },
          elem.bounds.width,
          elem.bounds.height,
          pState,
          {
            time: nowMs * 0.001,
            darkMode: this.a11y.prefs.darkMode,
            highContrast: this.a11y.prefs.highContrast,
            reducedMotion: this.a11y.prefs.reducedMotion,
          }
        );

        this.webgpuCtx.device.queue.writeBuffer(this.webgpuUniformBuffer, 0, uniformsData);
        renderPass.setBindGroup(0, this.webgpuBindGroup);
        renderPass.draw(3); // Fullscreen triangle evaluated with local squircle SDF
      }

      renderPass.end();
      this.webgpuCtx.device.queue.submit([commandEncoder.finish()]);
    } else if (this.backend === 'webgl2' && this.webgl2Renderer) {
      for (const elem of elements) {
        const tracker = this.pointerTrackers.get(elem.id);
        const pState = tracker?.state || { x: elem.bounds.width * 0.5, y: elem.bounds.height * 0.5, pressure: 0, waveEnergy: 0, isHovering: false };

        this.webgl2Renderer.renderElement(
          this.canvas.width,
          this.canvas.height,
          elem.preset,
          elem.material,
          pState,
          {
            time: nowMs * 0.001,
            darkMode: this.a11y.prefs.darkMode,
            highContrast: this.a11y.prefs.highContrast,
            reducedMotion: this.a11y.prefs.reducedMotion,
          }
        );
      }
    }

    this.isDirty = wavesActive;
  }

  public getDiagnostics(): EngineDiagnostics {
    const active = this.domSync.getActiveElements().length;
    return {
      backend: this.backend,
      fps: this.fps,
      activeElements: active,
      isSleeping: this.isSleeping,
      drawCallCount: active,
      gpuMemoryEstimateMB: this.backend === 'webgpu' ? 18.5 : this.backend === 'webgl2' ? 12.0 : 0.0,
    };
  }

  public destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.domSync.destroy();
  }
}

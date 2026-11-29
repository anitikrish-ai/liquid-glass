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

  // Backdrop source: an external canvas (2D) whose pixels feed the GPU backdrop texture
  private backdropSourceCanvas: HTMLCanvasElement | null = null;
  private backdropCapture2d: CanvasRenderingContext2D | null = null;
  private captureCanvas: HTMLCanvasElement | null = null;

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

  /**
   * Provide an external canvas that will be sampled every render frame as the
   * backdrop for glass refraction. The canvas must be the same pixel dimensions
   * as the glass viewport canvas (or will be scaled). Call this BEFORE init().
   */
  public setBackdropSource(sourceCanvas: HTMLCanvasElement) {
    this.backdropSourceCanvas = sourceCanvas;
    // Create an internal scratch canvas for reading pixels
    this.captureCanvas = document.createElement('canvas');
    this.backdropCapture2d = this.captureCanvas.getContext('2d', { willReadFrequently: true });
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
      const tracker = new PointerTracker(target, (_u, _v, _strength) => {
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

  /**
   * Capture the backdrop canvas pixels and upload to the GPU texture.
   * This is called each render frame when a backdrop source is set.
   */
  private uploadBackdropToGpu() {
    if (!this.backdropSourceCanvas || !this.captureCanvas || !this.backdropCapture2d) return;
    if (!this.webgpuCtx || !this.webgpuTextures) return;

    const tw = this.webgpuTextures.width;
    const th = this.webgpuTextures.height;

    // Size the capture canvas to match GPU texture if needed
    if (this.captureCanvas.width !== tw || this.captureCanvas.height !== th) {
      this.captureCanvas.width = tw;
      this.captureCanvas.height = th;
    }

    // Draw the source canvas scaled into the capture canvas
    this.backdropCapture2d.drawImage(this.backdropSourceCanvas, 0, 0, tw, th);
    const imageData = this.backdropCapture2d.getImageData(0, 0, tw, th);

    this.webgpuCtx.device.queue.writeTexture(
      { texture: this.webgpuTextures.backdropTexture },
      imageData.data,
      { bytesPerRow: tw * 4 },
      [tw, th]
    );

    // Also write a half-res blurred version for the frosted glass backdrop
    const hw = this.webgpuTextures.blurredBackdropTexture.width;
    const hh = this.webgpuTextures.blurredBackdropTexture.height;

    // Reuse captureCanvas at half size for the blurred read
    // Simple 2x2 box downsample from the full capture
    const blurData = new Uint8Array(hw * hh * 4);
    const src = imageData.data;
    const scaleX = tw / hw;
    const scaleY = th / hh;

    for (let y = 0; y < hh; y++) {
      for (let x = 0; x < hw; x++) {
        const sx = Math.floor(x * scaleX);
        const sy = Math.floor(y * scaleY);
        // Sample a 2x2 neighborhood in the source
        let r = 0, g = 0, b = 0, a = 0, count = 0;
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const nx = Math.min(sx + dx, tw - 1);
            const ny = Math.min(sy + dy, th - 1);
            const si = (ny * tw + nx) * 4;
            r += src[si]; g += src[si+1]; b += src[si+2]; a += src[si+3];
            count++;
          }
        }
        const di = (y * hw + x) * 4;
        blurData[di]   = r / count;
        blurData[di+1] = g / count;
        blurData[di+2] = b / count;
        blurData[di+3] = a / count;
      }
    }

    this.webgpuCtx.device.queue.writeTexture(
      { texture: this.webgpuTextures.blurredBackdropTexture },
      blurData,
      { bytesPerRow: hw * 4 },
      [hw, hh]
    );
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
      // Upload real backdrop pixels every frame if a source is connected
      if (this.backdropSourceCanvas) {
        this.uploadBackdropToGpu();
      }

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
        const x = Math.max(0, Math.round(elem.bounds.left * this.dpr));
        const y = Math.max(0, Math.round(elem.bounds.top * this.dpr));
        const w = Math.max(1, Math.min(this.canvas.width - x, Math.round(elem.bounds.width * this.dpr)));
        const h = Math.max(1, Math.min(this.canvas.height - y, Math.round(elem.bounds.height * this.dpr)));
        if (w <= 1 || h <= 1) continue;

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
        renderPass.setViewport(x, y, w, h, 0, 1);
        renderPass.setScissorRect(x, y, w, h);
        renderPass.setBindGroup(0, this.webgpuBindGroup);
        renderPass.draw(3);
      }

      renderPass.end();
      this.webgpuCtx.device.queue.submit([commandEncoder.finish()]);
    } else if (this.backend === 'webgl2' && this.webgl2Renderer) {
      for (const elem of elements) {
        const x = Math.max(0, Math.round(elem.bounds.left * this.dpr));
        const y = Math.max(0, Math.round(elem.bounds.top * this.dpr));
        const w = Math.max(1, Math.min(this.canvas.width - x, Math.round(elem.bounds.width * this.dpr)));
        const h = Math.max(1, Math.min(this.canvas.height - y, Math.round(elem.bounds.height * this.dpr)));
        if (w <= 1 || h <= 1) continue;

        const tracker = this.pointerTrackers.get(elem.id);
        const pState = tracker?.state || { x: elem.bounds.width * 0.5, y: elem.bounds.height * 0.5, pressure: 0, waveEnergy: 0, isHovering: false };

        this.webgl2Renderer.renderElement(
          { x, y, width: w, height: h },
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

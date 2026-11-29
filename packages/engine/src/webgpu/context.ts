// WebGPU Device and Context Manager

export interface WebGpuContext {
  device: GPUDevice;
  adapter: GPUAdapter;
  context: GPUCanvasContext;
  format: GPUTextureFormat;
  canvas: HTMLCanvasElement;
}

export async function initWebGpuContext(
  canvas: HTMLCanvasElement,
  powerPreference: GPUPowerPreference = 'high-performance'
): Promise<WebGpuContext | null> {
  if (typeof navigator === 'undefined' || !navigator.gpu) {
    return null;
  }

  try {
    const adapter = await navigator.gpu.requestAdapter({ powerPreference });
    if (!adapter) {
      return null;
    }

    const device = await adapter.requestDevice({
      requiredFeatures: [],
      requiredLimits: {},
    });

    const context = canvas.getContext('webgpu');
    if (!context) {
      return null;
    }

    const format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({
      device,
      format,
      alphaMode: 'premultiplied',
    });

    return {
      device,
      adapter,
      context,
      format,
      canvas,
    };
  } catch (err) {
    console.warn('[LiquidGlass] WebGPU initialization failed:', err);
    return null;
  }
}

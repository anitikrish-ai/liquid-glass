// WebGPU Texture Manager: Backdrop, Blur Ping-Pong, and Wave Texture

export interface TexturePackage {
  backdropTexture: GPUTexture;
  blurredBackdropTexture: GPUTexture;
  waveTexture: GPUTexture;
  sampler: GPUSampler;
  width: number;
  height: number;
}

export function createTexturePackage(
  device: GPUDevice,
  width: number,
  height: number
): TexturePackage {
  const w = Math.max(1, width);
  const h = Math.max(1, height);

  const backdropTexture = device.createTexture({
    label: 'BackdropTexture',
    size: [w, h],
    format: 'rgba8unorm',
    usage:
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT,
  });

  const blurredBackdropTexture = device.createTexture({
    label: 'BlurredBackdropTexture',
    size: [Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))],
    format: 'rgba8unorm',
    usage:
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT,
  });

  const waveTexture = device.createTexture({
    label: 'WaveTexture',
    size: [128, 128],
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });

  const sampler = device.createSampler({
    label: 'LiquidGlassSampler',
    addressModeU: 'clamp-to-edge',
    addressModeV: 'clamp-to-edge',
    magFilter: 'linear',
    minFilter: 'linear',
  });

  // Populate neutral wave texture (0.5 in G & B = zero normal perturbation)
  const neutralWave = new Uint8Array(128 * 128 * 4);
  for (let i = 0; i < 128 * 128; i++) {
    neutralWave[i * 4 + 0] = 0;   // Height
    neutralWave[i * 4 + 1] = 128; // dX = 0.5
    neutralWave[i * 4 + 2] = 128; // dY = 0.5
    neutralWave[i * 4 + 3] = 255;
  }
  device.queue.writeTexture(
    { texture: waveTexture },
    neutralWave,
    { bytesPerRow: 128 * 4 },
    [128, 128]
  );

  return {
    backdropTexture,
    blurredBackdropTexture,
    waveTexture,
    sampler,
    width: w,
    height: h,
  };
}

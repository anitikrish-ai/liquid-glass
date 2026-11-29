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
  const halfW = Math.max(1, Math.floor(w / 2));
  const halfH = Math.max(1, Math.floor(h / 2));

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
    size: [halfW, halfH],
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

  // Initialize backdrop textures with luminous gradient so refraction never samples black
  const backdropData = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const idx = (y * w + x) * 4;
      backdropData[idx + 0] = Math.round(235 + 18 * Math.sin(u * 3.1415));
      backdropData[idx + 1] = Math.round(242 + 12 * Math.cos(v * 3.1415));
      backdropData[idx + 2] = Math.round(252 + 3 * Math.sin((u + v) * 3.1415));
      backdropData[idx + 3] = 255;
    }
  }
  device.queue.writeTexture(
    { texture: backdropTexture },
    backdropData,
    { bytesPerRow: w * 4 },
    [w, h]
  );

  const blurredData = new Uint8Array(halfW * halfH * 4);
  for (let y = 0; y < halfH; y++) {
    for (let x = 0; x < halfW; x++) {
      const idx = (y * halfW + x) * 4;
      blurredData[idx + 0] = 240;
      blurredData[idx + 1] = 245;
      blurredData[idx + 2] = 255;
      blurredData[idx + 3] = 255;
    }
  }
  device.queue.writeTexture(
    { texture: blurredBackdropTexture },
    blurredData,
    { bytesPerRow: halfW * 4 },
    [halfW, halfH]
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

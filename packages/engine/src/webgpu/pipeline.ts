// WebGPU Pipeline and Shader Manager

export interface GlassPipelines {
  glassPipeline: GPURenderPipeline;
  glassBindGroupLayout: GPUBindGroupLayout;
  blurPipeline: GPURenderPipeline;
  blurBindGroupLayout: GPUBindGroupLayout;
}

export function createGlassPipelines(
  device: GPUDevice,
  surfaceFormat: GPUTextureFormat,
  glassShaderCode: string,
  blurShaderCode: string
): GlassPipelines {
  // Bind Group Layout for Glass Shader
  const glassBindGroupLayout = device.createBindGroupLayout({
    label: 'LiquidGlass_BindGroupLayout',
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.FRAGMENT,
        buffer: { type: 'uniform' },
      },
      {
        binding: 1,
        visibility: GPUShaderStage.FRAGMENT,
        sampler: { type: 'filtering' },
      },
      {
        binding: 2,
        visibility: GPUShaderStage.FRAGMENT,
        texture: { sampleType: 'float' },
      },
      {
        binding: 3,
        visibility: GPUShaderStage.FRAGMENT,
        texture: { sampleType: 'float' },
      },
      {
        binding: 4,
        visibility: GPUShaderStage.FRAGMENT,
        texture: { sampleType: 'float' },
      },
    ],
  });

  const glassShaderModule = device.createShaderModule({
    label: 'LiquidGlass_GlassShader',
    code: glassShaderCode,
  });

  const glassPipelineLayout = device.createPipelineLayout({
    label: 'LiquidGlass_PipelineLayout',
    bindGroupLayouts: [glassBindGroupLayout],
  });

  const glassPipeline = device.createRenderPipeline({
    label: 'LiquidGlass_RenderPipeline',
    layout: glassPipelineLayout,
    vertex: {
      module: glassShaderModule,
      entryPoint: 'vs_main',
    },
    fragment: {
      module: glassShaderModule,
      entryPoint: 'fs_main',
      targets: [
        {
          format: surfaceFormat,
          blend: {
            color: {
              srcFactor: 'src-alpha',
              dstFactor: 'one-minus-src-alpha',
              operation: 'add',
            },
            alpha: {
              srcFactor: 'one',
              dstFactor: 'one-minus-src-alpha',
              operation: 'add',
            },
          },
        },
      ],
    },
    primitive: {
      topology: 'triangle-list',
    },
  });

  // Bind Group Layout for Blur Downsample
  const blurBindGroupLayout = device.createBindGroupLayout({
    label: 'LiquidGlass_BlurBindGroupLayout',
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.FRAGMENT,
        buffer: { type: 'uniform' },
      },
      {
        binding: 1,
        visibility: GPUShaderStage.FRAGMENT,
        sampler: { type: 'filtering' },
      },
      {
        binding: 2,
        visibility: GPUShaderStage.FRAGMENT,
        texture: { sampleType: 'float' },
      },
    ],
  });

  const blurShaderModule = device.createShaderModule({
    label: 'LiquidGlass_BlurShader',
    code: blurShaderCode,
  });

  const blurPipeline = device.createRenderPipeline({
    label: 'LiquidGlass_BlurPipeline',
    layout: device.createPipelineLayout({
      bindGroupLayouts: [blurBindGroupLayout],
    }),
    vertex: {
      module: blurShaderModule,
      entryPoint: 'vs_main',
    },
    fragment: {
      module: blurShaderModule,
      entryPoint: 'fs_main',
      targets: [{ format: surfaceFormat }],
    },
    primitive: {
      topology: 'triangle-list',
    },
  });

  return {
    glassPipeline,
    glassBindGroupLayout,
    blurPipeline,
    blurBindGroupLayout,
  };
}

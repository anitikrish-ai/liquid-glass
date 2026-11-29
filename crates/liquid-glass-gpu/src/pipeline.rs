//! WebGPU Pipeline orchestration for Liquid Glass rendering.

use liquid-glass-core::GlassMaterialUniforms;

pub struct GlassPipelineConfig {
    pub surface_format: wgpu::TextureFormat,
    pub msaa_samples: u32,
}

impl Default for GlassPipelineConfig {
    fn default() -> Self {
        Self {
            surface_format: wgpu::TextureFormat::Bgra8UnormSrgb,
            msaa_samples: 1,
        }
    }
}

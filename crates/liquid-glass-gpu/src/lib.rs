//! Liquid Glass GPU Shaders and Pipeline Management.

pub mod pipeline;

pub use pipeline::*;

pub const GLASS_WGSL: &str = include_str!("../../../shaders/glass.wgsl");
pub const BLUR_WGSL: &str = include_str!("../../../shaders/blur.wgsl");
pub const WAVE_WGSL: &str = include_str!("../../../shaders/wave.wgsl");

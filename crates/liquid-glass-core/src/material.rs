//! Material Descriptors and GPU Uniform Buffer memory layout.
//!
//! Provides std140/WGSL compatible byte alignment for zero-copy upload
//! to WebGPU uniform buffers.

use bytemuck::{Pod, Zeroable};
use crate::math::{Color, Vec4};

/// Comprehensive Material Configuration describing physical glass optics
#[repr(C, align(16))]
#[derive(Debug, Clone, Copy, PartialEq, Pod, Zeroable)]
pub struct GlassMaterialUniforms {
    // 16 bytes: Refractive index and dispersion
    pub refractive_index: f32,       // e.g. 1.52 (Crown Glass)
    pub dispersion: f32,             // e.g. 0.015 (chromatic spread strength)
    pub roughness: f32,              // 0.0 = crystal clear mirror, 1.0 = heavy frosted
    pub thickness: f32,              // Physical depth scale in px (e.g. 24.0)

    // 16 bytes: Bevel and geometry properties
    pub corner_radius: f32,          // Outer corner rounding (px)
    pub bevel_width: f32,            // Edge bevel transition band (px)
    pub curvature_power: f32,        // Continuous squircle power (typically 4.0)
    pub surface_tension: f32,        // Fluid edge meniscus pull (0.0 to 1.0)

    // 16 bytes: Lighting and specular terms
    pub specular_power: f32,         // GGX highlight exponent
    pub specular_intensity: f32,     // Glint highlight intensity
    pub fresnel_f0: f32,             // Reflectance at normal incidence
    pub rim_illumination: f32,       // Edge caustics / light trapping intensity

    // 16 bytes: Absorption / Tint color (RGBA linear)
    pub tint_color: Color,

    // 16 bytes: Inner glow & edge rim color (RGBA linear)
    pub rim_color: Color,

    // 16 bytes: Element dimensions & viewport resolution
    pub element_size: Vec4,          // x: width, y: height, z: inv_width, w: inv_height

    // 16 bytes: Pointer position & interaction state
    pub pointer_info: Vec4,          // x: pointer_x, y: pointer_y, z: pressure/hover, w: wave_energy

    // 16 bytes: Temporal & rendering flags
    pub time_and_flags: Vec4,        // x: time (s), y: dark_mode (1/0), z: high_contrast (1/0), w: reduced_motion (1/0)
}

impl Default for GlassMaterialUniforms {
    fn default() -> Self {
        Self {
            refractive_index: 1.52,
            dispersion: 0.018,
            roughness: 0.12,
            thickness: 20.0,

            corner_radius: 24.0,
            bevel_width: 14.0,
            curvature_power: 4.0,
            surface_tension: 0.85,

            specular_power: 48.0,
            specular_intensity: 1.25,
            fresnel_f0: 0.042,
            rim_illumination: 1.35,

            tint_color: Color::rgba(1.0, 1.0, 1.0, 0.06),
            rim_color: Color::rgba(1.0, 1.0, 1.0, 0.85),

            element_size: Vec4::new(400.0, 240.0, 1.0 / 400.0, 1.0 / 240.0),
            pointer_info: Vec4::ZERO,
            time_and_flags: Vec4::ZERO,
        }
    }
}

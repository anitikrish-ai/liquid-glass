//! Standard Apple Liquid Glass material presets for UI systems.

use crate::material::GlassMaterialUniforms;
use crate::math::{Color, Vec4};

/// Returns preset material uniforms calibrated for specific UI roles
pub struct GlassPresets;

impl GlassPresets {
    /// Ultra-clear optical lens glass with crisp refraction and edge dispersion.
    /// Perfect for interactive buttons, controls, and floating action elements.
    pub fn ultra_clear_button() -> GlassMaterialUniforms {
        GlassMaterialUniforms {
            refractive_index: 1.54,
            dispersion: 0.024,
            roughness: 0.04,
            thickness: 18.0,

            corner_radius: 16.0,
            bevel_width: 8.0,
            curvature_power: 4.0,
            surface_tension: 0.90,

            specular_power: 64.0,
            specular_intensity: 1.6,
            fresnel_f0: 0.045,
            rim_illumination: 1.5,

            tint_color: Color::rgba(1.0, 1.0, 1.0, 0.08),
            rim_color: Color::rgba(1.0, 1.0, 1.0, 0.95),

            ..Default::default()
        }
    }

    /// Frosted floating panel with soft backdrop diffusion and subtle edge highlight.
    /// Ideal for modal dialogs, HUD panels, and inspection sheets.
    pub fn frosted_panel() -> GlassMaterialUniforms {
        GlassMaterialUniforms {
            refractive_index: 1.48,
            dispersion: 0.010,
            roughness: 0.42,
            thickness: 32.0,

            corner_radius: 28.0,
            bevel_width: 16.0,
            curvature_power: 4.0,
            surface_tension: 0.75,

            specular_power: 32.0,
            specular_intensity: 0.85,
            fresnel_f0: 0.038,
            rim_illumination: 0.95,

            tint_color: Color::rgba(0.96, 0.98, 1.0, 0.12),
            rim_color: Color::rgba(1.0, 1.0, 1.0, 0.65),

            ..Default::default()
        }
    }

    /// Luminous Navigation Bar with continuous curvature squircle and adaptive rim glow.
    /// Designed for top navigation and bottom dock floating surfaces.
    pub fn floating_navbar() -> GlassMaterialUniforms {
        GlassMaterialUniforms {
            refractive_index: 1.51,
            dispersion: 0.016,
            roughness: 0.22,
            thickness: 24.0,

            corner_radius: 24.0,
            bevel_width: 12.0,
            curvature_power: 4.0,
            surface_tension: 0.82,

            specular_power: 40.0,
            specular_intensity: 1.1,
            fresnel_f0: 0.041,
            rim_illumination: 1.25,

            tint_color: Color::rgba(1.0, 1.0, 1.0, 0.09),
            rim_color: Color::rgba(1.0, 1.0, 1.0, 0.80),

            ..Default::default()
        }
    }

    /// Thick acrylic sidebar sheet with anisotropic directional light falloff and high legibility.
    pub fn sidebar_sheet() -> GlassMaterialUniforms {
        GlassMaterialUniforms {
            refractive_index: 1.46,
            dispersion: 0.008,
            roughness: 0.35,
            thickness: 40.0,

            corner_radius: 0.0, // Docked edge
            bevel_width: 6.0,
            curvature_power: 2.0,
            surface_tension: 0.50,

            specular_power: 28.0,
            specular_intensity: 0.70,
            fresnel_f0: 0.035,
            rim_illumination: 0.75,

            tint_color: Color::rgba(0.92, 0.94, 0.98, 0.15),
            rim_color: Color::rgba(1.0, 1.0, 1.0, 0.50),

            ..Default::default()
        }
    }

    /// Liquid Lens with dynamic fluid ripple response and exaggerated dispersion.
    pub fn liquid_lens() -> GlassMaterialUniforms {
        GlassMaterialUniforms {
            refractive_index: 1.58,
            dispersion: 0.036,
            roughness: 0.02,
            thickness: 28.0,

            corner_radius: 36.0,
            bevel_width: 20.0,
            curvature_power: 3.5,
            surface_tension: 0.95,

            specular_power: 80.0,
            specular_intensity: 1.85,
            fresnel_f0: 0.051,
            rim_illumination: 1.80,

            tint_color: Color::rgba(0.98, 1.0, 1.0, 0.05),
            rim_color: Color::rgba(1.0, 1.0, 1.0, 0.98),

            ..Default::default()
        }
    }

    /// Adapts any preset for Dark Appearance
    pub fn adapt_dark_mode(mut uniforms: GlassMaterialUniforms) -> GlassMaterialUniforms {
        uniforms.time_and_flags.y = 1.0; // dark_mode = true
        // In dark mode, specular highlights pop with higher contrast, while glass body tint deepens
        uniforms.tint_color = Color::rgba(0.08, 0.10, 0.14, 0.40);
        uniforms.rim_color = Color::rgba(1.0, 1.0, 1.0, 0.35);
        uniforms.rim_illumination *= 0.85;
        uniforms
    }

    /// Adapts any preset for High Contrast Accessibility Mode
    pub fn adapt_high_contrast(mut uniforms: GlassMaterialUniforms) -> GlassMaterialUniforms {
        uniforms.time_and_flags.z = 1.0; // high_contrast = true
        // Enhance edge boundary delineation and reduce internal refraction distorting text
        uniforms.refractive_index = 1.25;
        uniforms.dispersion = 0.002;
        uniforms.roughness = 0.55;
        uniforms.rim_illumination = 2.0;
        uniforms.rim_color = Color::rgba(1.0, 1.0, 1.0, 0.90);
        uniforms
    }
}

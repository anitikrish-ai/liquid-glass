//! WebAssembly bindings for Liquid Glass Engine.
//!
//! Exposes optical physics, surface SDF calculations, material management,
//! fluid ripple stimulation, and frame scheduler to the JavaScript/TypeScript runtime.

use wasm_bindgen::prelude::*;
use std::collections::HashMap;
use liquid_glass_core::{
    math::{Vec2, Vec3, Color},
    optics::{snell_refraction, fresnel_schlick, CauchyDispersion},
    sdf::GlassGeometry,
    wave::WaveSimulation,
    material::GlassMaterialUniforms,
    presets::GlassPresets,
    scheduler::{FrameScheduler, DirtyFlag},
};

#[wasm_bindgen]
pub struct WasmOpticalCalculator {
    dispersion: CauchyDispersion,
}

#[wasm_bindgen]
impl WasmOpticalCalculator {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            dispersion: CauchyDispersion::CROWN_GLASS,
        }
    }

    /// Calculates 3D refraction vector according to Snell's Law
    #[wasm_bindgen]
    pub fn refract(&self, inc_x: f32, inc_y: f32, inc_z: f32, norm_x: f32, norm_y: f32, norm_z: f32, eta: f32) -> js_sys::Float32Array {
        let inc = Vec3::new(inc_x, inc_y, inc_z);
        let norm = Vec3::new(norm_x, norm_y, norm_z);
        let result = snell_refraction(inc, norm, eta).unwrap_or(Vec3::ZERO);

        let arr = js_sys::Float32Array::new_with_length(3);
        arr.copy_from(&[result.x, result.y, result.z]);
        arr
    }

    /// Evaluates Fresnel reflectance for angle cos_theta
    #[wasm_bindgen]
    pub fn fresnel(&self, cos_theta: f32, f0: f32) -> f32 {
        fresnel_schlick(cos_theta, f0)
    }

    /// Computes refractive index for a specific wavelength (micrometers)
    #[wasm_bindgen]
    pub fn refractive_index(&self, wavelength_um: f32) -> f32 {
        self.dispersion.index_at_wavelength(wavelength_um)
    }

    /// Evaluates squircle continuous-curvature SDF
    #[wasm_bindgen]
    pub fn evaluate_squircle(&self, px: f32, py: f32, width: f32, height: f32, radius: f32, power: f32) -> f32 {
        let geom = GlassGeometry {
            size: Vec2::new(width, height),
            corner_radius: radius,
            bevel_width: 12.0,
            thickness: 20.0,
            curvature_power: power,
        };
        geom.sdf_2d(Vec2::new(px, py))
    }
}

/// Registered Glass Element in the WASM engine scene
struct RegisteredElement {
    pub bounds: [f32; 4], // x, y, width, height
    pub uniforms: GlassMaterialUniforms,
    pub wave_sim: WaveSimulation,
    pub is_active: bool,
}

#[wasm_bindgen]
pub struct WasmLiquidGlassEngine {
    elements: HashMap<String, RegisteredElement>,
    scheduler: FrameScheduler,
    dark_mode: bool,
    high_contrast: bool,
    reduced_motion: bool,
    viewport_width: u32,
    viewport_height: u32,
}

#[wasm_bindgen]
impl WasmLiquidGlassEngine {
    #[wasm_bindgen(constructor)]
    pub fn new(viewport_width: u32, viewport_height: u32) -> Self {
        Self {
            elements: HashMap::new(),
            scheduler: FrameScheduler::new(),
            dark_mode: false,
            high_contrast: false,
            reduced_motion: false,
            viewport_width,
            viewport_height,
        }
    }

    /// Registers a UI glass element with preset
    #[wasm_bindgen]
    pub fn register_element(&mut self, id: &str, x: f32, y: f32, w: f32, h: f32, preset: &str) {
        let mut uniforms = match preset {
            "button" => GlassPresets::ultra_clear_button(),
            "panel" => GlassPresets::frosted_panel(),
            "navbar" => GlassPresets::floating_navbar(),
            "sidebar" => GlassPresets::sidebar_sheet(),
            "liquid_lens" => GlassPresets::liquid_lens(),
            _ => GlassMaterialUniforms::default(),
        };

        uniforms.element_size = liquid_glass_core::math::Vec4::new(w, h, 1.0 / w.max(1.0), 1.0 / h.max(1.0));
        uniforms.time_and_flags.y = if self.dark_mode { 1.0 } else { 0.0 };
        uniforms.time_and_flags.z = if self.high_contrast { 1.0 } else { 0.0 };
        uniforms.time_and_flags.w = if self.reduced_motion { 1.0 } else { 0.0 };

        let elem = RegisteredElement {
            bounds: [x, y, w, h],
            uniforms,
            wave_sim: WaveSimulation::new(64, 64),
            is_active: true,
        };

        self.elements.insert(id.to_string(), elem);
        self.scheduler.mark_dirty(DirtyFlag::All, 0.0);
    }

    /// Updates bounds of an element during resize/layout change
    #[wasm_bindgen]
    pub fn update_element_bounds(&mut self, id: &str, x: f32, y: f32, w: f32, h: f32) {
        if let Some(elem) = self.elements.get_mut(id) {
            elem.bounds = [x, y, w, h];
            elem.uniforms.element_size = liquid_glass_core::math::Vec4::new(w, h, 1.0 / w.max(1.0), 1.0 / h.max(1.0));
            self.scheduler.mark_dirty(DirtyFlag::Geometry, 0.0);
        }
    }

    /// Injects a fluid ripple at normalized (0..1) coordinates on the element
    #[wasm_bindgen]
    pub fn inject_ripple(&mut self, id: &str, u: f32, v: f32, radius: f32, strength: f32) {
        if self.reduced_motion {
            return;
        }
        if let Some(elem) = self.elements.get_mut(id) {
            elem.wave_sim.inject_ripple(Vec2::new(u, v), radius, strength);
            elem.uniforms.pointer_info.w = 1.0;
            self.scheduler.mark_dirty(DirtyFlag::WaveSimulation, 0.0);
        }
    }

    /// Updates pointer location over element
    #[wasm_bindgen]
    pub fn update_pointer(&mut self, id: &str, local_x: f32, local_y: f32, pressure: f32) {
        if let Some(elem) = self.elements.get_mut(id) {
            elem.uniforms.pointer_info.x = local_x;
            elem.uniforms.pointer_info.y = local_y;
            elem.uniforms.pointer_info.z = pressure;
            self.scheduler.mark_dirty(DirtyFlag::Pointer, 0.0);
        }
    }

    /// Advances simulation frame and returns whether rendering is needed
    #[wasm_bindgen]
    pub fn tick(&mut self, timestamp_sec: f64) -> bool {
        let mut sim_active = false;
        if !self.reduced_motion {
            for elem in self.elements.values_mut() {
                if elem.wave_sim.step() {
                    sim_active = true;
                    elem.uniforms.pointer_info.w = (elem.wave_sim.active_energy * 0.1).min(1.0);
                } else {
                    elem.uniforms.pointer_info.w *= 0.95;
                }
                elem.uniforms.time_and_flags.x = timestamp_sec as f32;
            }
        }

        if sim_active {
            self.scheduler.mark_dirty(DirtyFlag::WaveSimulation, timestamp_sec);
        }

        let need_render = self.scheduler.should_render(timestamp_sec);
        if need_render {
            self.scheduler.clear_flags();
        }
        need_render
    }

    /// Sets appearance mode
    #[wasm_bindgen]
    pub fn set_appearance(&mut self, dark_mode: bool, high_contrast: bool, reduced_motion: bool) {
        self.dark_mode = dark_mode;
        self.high_contrast = high_contrast;
        self.reduced_motion = reduced_motion;

        for elem in self.elements.values_mut() {
            elem.uniforms.time_and_flags.y = if dark_mode { 1.0 } else { 0.0 };
            elem.uniforms.time_and_flags.z = if high_contrast { 1.0 } else { 0.0 };
            elem.uniforms.time_and_flags.w = if reduced_motion { 1.0 } else { 0.0 };
        }
        self.scheduler.mark_dirty(DirtyFlag::Material, 0.0);
    }

    /// Serializes uniform bytes for upload to WebGPU buffer
    #[wasm_bindgen]
    pub fn get_element_uniform_bytes(&self, id: &str) -> Option<js_sys::Uint8Array> {
        self.elements.get(id).map(|elem| {
            let bytes = bytemuck::bytes_of(&elem.uniforms);
            let arr = js_sys::Uint8Array::new_with_length(bytes.len() as u32);
            arr.copy_from(bytes);
            arr
        })
    }
}

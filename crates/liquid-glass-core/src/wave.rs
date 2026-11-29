//! Real-time 2D Wave Equation Fluid Physics for interactive liquid glass ripple responses.
//!
//! Solves the discrete 2D wave partial differential equation:
//!
//! $$\frac{\partial^2 z}{\partial t^2} = c^2 \nabla^2 z - \gamma \frac{\partial z}{\partial t}$$
//!
//! Optimized for auto-vectorization and zero-allocation frame updates.

use crate::math::Vec2;

#[derive(Debug, Clone)]
pub struct WaveSimulation {
    pub width: usize,
    pub height: usize,
    pub current: Vec<f32>,
    pub previous: Vec<f32>,
    pub wave_speed: f32,
    pub damping: f32,
    pub active_energy: f32,
}

impl WaveSimulation {
    pub fn new(width: usize, height: usize) -> Self {
        let size = width * height;
        Self {
            width,
            height,
            current: vec![0.0; size],
            previous: vec![0.0; size],
            wave_speed: 0.35,
            damping: 0.985,
            active_energy: 0.0,
        }
    }

    /// Injects a liquid droplet disturbance or pointer ripple at normalized coordinate (u, v)
    pub fn inject_ripple(&mut self, uv: Vec2, radius: f32, strength: f32) {
        let cx = (uv.x * (self.width as f32)).clamp(0.0, (self.width - 1) as f32);
        let cy = (uv.y * (self.height as f32)).clamp(0.0, (self.height - 1) as f32);
        let r = radius.max(1.0);
        let r2 = r * r;

        let min_x = (cx - r).floor().max(1.0) as usize;
        let max_x = (cx + r).ceil().min((self.width - 2) as f32) as usize;
        let min_y = (cy - r).floor().max(1.0) as usize;
        let max_y = (cy + r).ceil().min((self.height - 2) as f32) as usize;

        for y in min_y..=max_y {
            let dy = (y as f32) - cy;
            for x in min_x..=max_x {
                let dx = (x as f32) - cx;
                let d2 = dx * dx + dy * dy;
                if d2 < r2 {
                    let falloff = (1.0 - (d2 / r2)).powi(2);
                    let idx = y * self.width + x;
                    self.current[idx] += strength * falloff;
                }
            }
        }
        self.active_energy += strength.abs();
    }

    /// Performs one discrete time-step integration using Störmer-Verlet / leapfrog scheme:
    ///
    /// $$z^{t+1}_{i,j} = \left[ 2 z^t_{i,j} - z^{t-1}_{i,j} + c^2 \left( z^t_{i+1,j} + z^t_{i-1,j} + z^t_{i,j+1} + z^t_{i,j-1} - 4 z^t_{i,j} \right) \right] \cdot \gamma$$
    pub fn step(&mut self) -> bool {
        if self.active_energy < 1e-4 {
            // Quiescent state: save CPU/GPU cycles
            return false;
        }

        let w = self.width;
        let h = self.height;
        let c2 = self.wave_speed * self.wave_speed;
        let damp = self.damping;
        let mut total_energy = 0.0f32;

        let curr = &self.current;
        let prev = &mut self.previous;

        for y in 1..(h - 1) {
            let row = y * w;
            let row_up = (y - 1) * w;
            let row_down = (y + 1) * w;

            for x in 1..(w - 1) {
                let idx = row + x;
                let z_curr = curr[idx];
                let z_prev = prev[idx];

                // 4-point discrete 2D Laplacian operator (SIMD auto-vectorizable)
                let laplacian = curr[idx + 1]
                    + curr[idx - 1]
                    + curr[row_down + x]
                    + curr[row_up + x]
                    - 4.0 * z_curr;

                let next = (2.0 * z_curr - z_prev + c2 * laplacian) * damp;
                prev[idx] = next; // Reuse prev buffer for next state
                total_energy += next.abs();
            }
        }

        // Swap ping-pong buffers without reallocations
        std::mem::swap(&mut self.current, &mut self.previous);

        self.active_energy = total_energy;
        self.active_energy > 1e-4
    }

    /// Returns height and finite-difference slope at coordinate (u, v)
    #[inline]
    pub fn sample(&self, uv: Vec2) -> (f32, Vec2) {
        let x = (uv.x * (self.width as f32)).clamp(1.0, (self.width - 2) as f32);
        let y = (uv.y * (self.height as f32)).clamp(1.0, (self.height - 2) as f32);

        let x0 = x.floor() as usize;
        let y0 = y.floor() as usize;
        let fx = x - (x0 as f32);
        let fy = y - (y0 as f32);

        let idx = y0 * self.width + x0;
        let z00 = self.current[idx];
        let z10 = self.current[idx + 1];
        let z01 = self.current[idx + self.width];
        let z11 = self.current[idx + self.width + 1];

        // Bilinear interpolation
        let z = (1.0 - fx) * (1.0 - fy) * z00
            + fx * (1.0 - fy) * z10
            + (1.0 - fx) * fy * z01
            + fx * fy * z11;

        let slope_x = (z10 - z00) * (1.0 - fy) + (z11 - z01) * fy;
        let slope_y = (z01 - z00) * (1.0 - fx) + (z11 - z10) * fx;

        (z, Vec2::new(slope_x, slope_y))
    }
}

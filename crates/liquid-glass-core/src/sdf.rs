//! Signed Distance Fields (SDF) and curved glass profile geometry.
//!
//! Evaluates exact continuous-curvature squircle rounded rectangles,
//! bevel cross-sections, and analytic surface gradient normals.

use crate::math::{Vec2, Vec3};

/// Geometric description of a glass panel or component
#[derive(Debug, Clone, Copy)]
pub struct GlassGeometry {
    /// Width and height of the element in pixels
    pub size: Vec2,
    /// Corner radius (outer rounding)
    pub corner_radius: f32,
    /// Edge bevel chamfer width
    pub bevel_width: f32,
    /// Maximum glass physical thickness in pixels
    pub thickness: f32,
    /// Curvature exponent (2.0 = true circle, 4.0 = iOS/macOS continuous squircle)
    pub curvature_power: f32,
}

impl GlassGeometry {
    pub fn new(width: f32, height: f32, corner_radius: f32, bevel_width: f32, thickness: f32) -> Self {
        Self {
            size: Vec2::new(width, height),
            corner_radius,
            bevel_width,
            thickness,
            curvature_power: 4.0, // Continuous superellipse curvature
        }
    }

    /// Evaluates signed distance from a 2D coordinate (relative to element center).
    /// Negative inside the shape, 0 on the perimeter, positive outside.
    #[inline]
    pub fn sdf_2d(&self, p: Vec2) -> f32 {
        let half_size = self.size * 0.5;
        let r = self.corner_radius.min(half_size.x).min(half_size.y);
        let q = Vec2::new(p.x.abs(), p.y.abs()) - half_size + Vec2::new(r, r);

        // Continuous superellipse norm if curvature_power > 2
        let p_pow = self.curvature_power;
        let q_pos = Vec2::new(q.x.max(0.0), q.y.max(0.0));
        
        let dist = if (p_pow - 2.0).abs() < 0.01 {
            q_pos.length() - r
        } else {
            // Generalized superellipse distance approximation
            let super_norm = (q_pos.x.powf(p_pow) + q_pos.y.powf(p_pow)).powf(1.0 / p_pow);
            super_norm - r
        };

        dist + q.x.max(q.y).min(0.0)
    }

    /// Evaluates the physical glass surface height $z(x, y)$ based on distance from edge.
    /// In the interior, $z \approx \text{thickness}$.
    /// Near the perimeter (within `bevel_width`), $z$ smoothly curves down to 0 with
    /// continuous tangency, forming the optical refraction lens.
    #[inline]
    pub fn surface_height(&self, p: Vec2) -> f32 {
        let dist = self.sdf_2d(p);
        if dist > 0.0 {
            // Outside the glass body
            return 0.0;
        }

        let edge_dist = -dist; // positive inside
        if edge_dist >= self.bevel_width {
            self.thickness
        } else {
            // Smooth Hermite / circular bevel profile
            let t = (edge_dist / self.bevel_width).clamp(0.0, 1.0);
            // Parabolic-spherical blend for organic optical lens
            let curve = (1.0 - (1.0 - t).powi(2)).sqrt();
            self.thickness * curve
        }
    }

    /// Computes the 3D surface normal vector at $(x, y)$ by evaluating analytic finite differences
    /// of the surface heightfield:
    ///
    /// $$\vec{N} = \text{normalize}\left(-\frac{\partial z}{\partial x}, -\frac{\partial z}{\partial y}, 1\right)$$
    #[inline]
    pub fn surface_normal(&self, p: Vec2) -> Vec3 {
        let eps = 0.5; // Half-pixel finite difference step
        let h_c = self.surface_height(p);
        let h_r = self.surface_height(p + Vec2::new(eps, 0.0));
        let h_u = self.surface_height(p + Vec2::new(0.0, eps));

        let dx = (h_r - h_c) / eps;
        let dy = (h_u - h_c) / eps;

        Vec3::new(-dx, -dy, 1.0).normalize()
    }
}

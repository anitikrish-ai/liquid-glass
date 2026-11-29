//! Optical Physics: Snell's Law refraction, Fresnel reflectance,
//! Cauchy's chromatic dispersion, and Beer-Lambert transmission.

use crate::math::{Vec3, Color};

/// Computes refraction vector using Snell's Law in 3D:
///
/// $$\vec{T} = \eta \vec{I} + (\eta \cos \theta_i - \sqrt{1 - \eta^2 (1 - \cos^2 \theta_i)}) \vec{N}$$
///
/// Where:
/// - `incident`: Normalized vector from camera / light toward surface
/// - `normal`: Normalized surface normal pointing outward
/// - `eta`: Ratio of refractive indices (n1 / n2), typically 1.0 / 1.52 for air-to-glass
///
/// Returns `None` if Total Internal Reflection (TIR) occurs.
#[inline]
pub fn snell_refraction(incident: Vec3, normal: Vec3, eta: f32) -> Option<Vec3> {
    let cos_i = -normal.dot(incident);
    let sin2_t = eta * eta * (1.0 - cos_i * cos_i);
    
    if sin2_t > 1.0 {
        // Total Internal Reflection
        return None;
    }
    
    let cos_t = (1.0 - sin2_t).sqrt();
    let refracted = incident * eta + normal * (eta * cos_i - cos_t);
    Some(refracted.normalize())
}

/// Evaluates Fresnel reflectance using Schlick's approximation:
///
/// $$R(\theta) = R_0 + (1 - R_0)(1 - \cos \theta)^5$$
///
/// Where $R_0 = \left(\frac{n_1 - n_2}{n_1 + n_2}\right)^2$
#[inline]
pub fn fresnel_schlick(cos_theta: f32, f0: f32) -> f32 {
    let clamped_cos = cos_theta.clamp(0.0, 1.0);
    let x = 1.0 - clamped_cos;
    let x2 = x * x;
    f0 + (1.0 - f0) * (x2 * x2 * x)
}

/// Calculates base reflectance F0 for an interface between medium 1 and medium 2.
/// Example: Air (n1 = 1.0) to Crown Glass (n2 = 1.52) gives F0 = ~0.0426
#[inline]
pub fn calculate_f0(n1: f32, n2: f32) -> f32 {
    let r0 = (n1 - n2) / (n1 + n2);
    r0 * r0
}

/// Cauchy's empirical equation for chromatic dispersion:
///
/// $$n(\lambda) = A + \frac{B}{\lambda^2}$$
///
/// Provides wavelength-dependent refractive indices for Red (~650nm),
/// Green (~532nm), and Blue (~450nm) wavelengths.
#[derive(Debug, Clone, Copy)]
pub struct CauchyDispersion {
    pub a: f32, // Base refractive index
    pub b: f32, // Dispersion coefficient (in nm^2 * 10^-6 or normalized)
}

impl CauchyDispersion {
    /// Standard optical crown glass (n_d ≈ 1.52, slight dispersion)
    pub const CROWN_GLASS: Self = Self {
        a: 1.5046,
        b: 0.00420,
    };

    /// High-dispersion flint glass (vibrant rainbow caustics at edges)
    pub const FLINT_GLASS: Self = Self {
        a: 1.6200,
        b: 0.01250,
    };

    /// Liquid acrylic (soft, subtle dispersion)
    pub const LIQUID_ACRYLIC: Self = Self {
        a: 1.4850,
        b: 0.00310,
    };

    /// Computes refractive index at specific wavelength in micrometers (e.g. 0.65 for red)
    #[inline]
    pub fn index_at_wavelength(&self, lambda_um: f32) -> f32 {
        let inv_lambda2 = 1.0 / (lambda_um * lambda_um);
        self.a + self.b * inv_lambda2
    }

    /// Returns the triplet (n_red, n_green, n_blue)
    #[inline]
    pub fn rgb_indices(&self) -> (f32, f32, f32) {
        // Red = 0.650 um, Green = 0.532 um, Blue = 0.450 um
        (
            self.index_at_wavelength(0.650),
            self.index_at_wavelength(0.532),
            self.index_at_wavelength(0.450),
        )
    }
}

/// Beer-Lambert volumetric light absorption:
///
/// $$I(d) = I_0 \cdot \exp(-\alpha \cdot d)$$
///
/// Where $\alpha$ is the absorption coefficient vector (per RGB channel) and $d$ is path length.
#[inline]
pub fn beer_lambert_absorption(base_color: Color, absorption_coefficient: Vec3, depth: f32) -> Color {
    let decay_r = (-absorption_coefficient.x * depth).exp();
    let decay_g = (-absorption_coefficient.y * depth).exp();
    let decay_b = (-absorption_coefficient.z * depth).exp();

    Color::rgba(
        base_color.r * decay_r,
        base_color.g * decay_g,
        base_color.b * decay_b,
        base_color.a,
    )
}

/// Microfacet GGX distribution term for realistic specular highlights on curved glass:
///
/// $$D(N, H) = \frac{\alpha^2}{\pi ((N \cdot H)^2 (\alpha^2 - 1) + 1)^2}$$
#[inline]
pub fn distribution_ggx(n_dot_h: f32, roughness: f32) -> f32 {
    let alpha = roughness * roughness;
    let alpha2 = alpha * alpha;
    let n_dot_h2 = n_dot_h * n_dot_h;
    
    let denom = n_dot_h2 * (alpha2 - 1.0) + 1.0;
    alpha2 / (std::f32::consts::PI * denom * denom)
}

// Native Web Liquid Glass Engine - Optical Refraction & Dispersion WGSL Shader
// Implements Snell's Law vector refraction, Cauchy chromatic dispersion,
// Schlick-Fresnel reflectance, continuous-curvature squircle SDF,
// and GGX specular edge caustics.

struct GlassUniforms {
    // 0: Refractive properties
    refractive_index: f32,
    dispersion: f32,
    roughness: f32,
    thickness: f32,

    // 16: Geometry & Bevel
    corner_radius: f32,
    bevel_width: f32,
    curvature_power: f32,
    surface_tension: f32,

    // 32: Lighting & Specular
    specular_power: f32,
    specular_intensity: f32,
    fresnel_f0: f32,
    rim_illumination: f32,

    // 48: Tint Color (linear RGBA)
    tint_color: vec4<f32>,

    // 64: Rim Glow Color (linear RGBA)
    rim_color: vec4<f32>,

    // 80: Element Dimensions (width, height, 1/width, 1/height)
    element_size: vec4<f32>,

    // 96: Pointer info (pointer_x, pointer_y, pressure/active, wave_energy)
    pointer_info: vec4<f32>,

    // 112: Time and flags (time, dark_mode, high_contrast, reduced_motion)
    time_and_flags: vec4<f32>,
};

@group(0) @binding(0) var<uniform> uniforms: GlassUniforms;
@group(0) @binding(1) var backdrop_sampler: sampler;
@group(0) @binding(2) var backdrop_texture: texture_2d<f32>;
@group(0) @binding(3) var blurred_backdrop_texture: texture_2d<f32>;
@group(0) @binding(4) var wave_texture: texture_2d<f32>;

struct VertexInput {
    @builtin(vertex_index) vertex_index: u32,
};

struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) uv: vec2<f32>,
};

// Generates a full-screen triangle covering [-1, 1] clipping space
@vertex
fn vs_main(input: VertexInput) -> VertexOutput {
    var output: VertexOutput;
    let x = f32(i32(input.vertex_index << 1u) & 2) * 2.0 - 1.0;
    let y = f32(i32(input.vertex_index & 2u) * -2) + 1.0;
    output.position = vec4<f32>(x, y, 0.0, 1.0);
    output.uv = vec2<f32>((x + 1.0) * 0.5, (1.0 - y) * 0.5);
    return output;
}

// 2D Continuous Superellipse / Squircle Signed Distance Field
fn sd_squircle(p: vec2<f32>, half_size: vec2<f32>, r: f32, power: f32) -> f32 {
    let q = abs(p) - half_size + vec2<f32>(r, r);
    let q_pos = max(q, vec2<f32>(0.0));
    
    // Generalized superellipse norm: (x^p + y^p)^(1/p)
    let p_safe = max(power, 2.0);
    let norm = pow(pow(q_pos.x, p_safe) + pow(q_pos.y, p_safe), 1.0 / p_safe);
    let dist = norm - r;
    return dist + min(max(q.x, q.y), 0.0);
}

// Evaluates height of curved glass surface
fn evaluate_glass_height(p: vec2<f32>) -> f32 {
    let half_size = uniforms.element_size.xy * 0.5;
    let radius = min(uniforms.corner_radius, min(half_size.x, half_size.y));
    let dist = sd_squircle(p, half_size, radius, uniforms.curvature_power);

    if (dist > 0.0) {
        return 0.0;
    }

    let edge_dist = -dist;
    let bevel = max(uniforms.bevel_width, 1.0);

    if (edge_dist >= bevel) {
        return uniforms.thickness;
    }

    // Parabolic-spherical continuous lens curve
    let t = clamp(edge_dist / bevel, 0.0, 1.0);
    let curve = sqrt(max(0.0, 1.0 - pow(1.0 - t, 2.0)));
    return uniforms.thickness * curve;
}

// Vector Snell's Law refraction calculation
fn refract_snell(incident: vec3<f32>, normal: vec3<f32>, eta: f32) -> vec3<f32> {
    let cos_i = -dot(normal, incident);
    let sin2_t = eta * eta * (1.0 - cos_i * cos_i);
    if (sin2_t > 1.0) {
        // Total internal reflection fallback (reflect vector)
        return reflect(incident, normal);
    }
    let cos_t = sqrt(1.0 - sin2_t);
    return normalize(incident * eta + normal * (eta * cos_i - cos_t));
}

// GGX Normal Distribution Function
fn distribution_ggx(n_dot_h: f32, roughness: f32) -> f32 {
    let a = roughness * roughness;
    let a2 = a * a;
    let n_dot_h2 = n_dot_h * n_dot_h;
    let denom = n_dot_h2 * (a2 - 1.0) + 1.0;
    return a2 / (3.14159265 * denom * denom);
}

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4<f32> {
    let half_size = uniforms.element_size.xy * 0.5;
    let p_center = (input.uv * uniforms.element_size.xy) - half_size;

    let radius = min(uniforms.corner_radius, min(half_size.x, half_size.y));
    let dist = sd_squircle(p_center, half_size, radius, uniforms.curvature_power);

    // Alpha anti-aliasing on glass perimeter boundary
    let edge_aa = 1.0 - smoothstep(-0.75, 0.75, dist);
    if (edge_aa <= 0.001) {
        discard;
    }

    // Calculate analytic normal from heightfield derivatives
    let eps = 0.75;
    let h_c = evaluate_glass_height(p_center);
    let h_r = evaluate_glass_height(p_center + vec2<f32>(eps, 0.0));
    let h_u = evaluate_glass_height(p_center + vec2<f32>(0.0, eps));

    var grad_x = (h_r - h_c) / eps;
    var grad_y = (h_u - h_c) / eps;

    // Sample dynamic fluid wave ripple perturbation if motion is enabled
    if (uniforms.time_and_flags.w < 0.5) {
        let wave_sample = textureSample(wave_texture, backdrop_sampler, input.uv);
        grad_x += (wave_sample.r - 0.5) * uniforms.pointer_info.w * 0.6;
        grad_y += (wave_sample.g - 0.5) * uniforms.pointer_info.w * 0.6;
    }

    let normal = normalize(vec3<f32>(-grad_x, -grad_y, 1.0));
    let view_dir = vec3<f32>(0.0, 0.0, 1.0); // Orthogonal camera looking straight down -Z

    // Base refractive indices with Cauchy dispersion: Red < Green < Blue
    let base_n = uniforms.refractive_index;
    let disp = uniforms.dispersion;
    let eta_r = 1.0 / (base_n - disp * 0.8);
    let eta_g = 1.0 / base_n;
    let eta_b = 1.0 / (base_n + disp * 1.2);

    let incident = -view_dir;

    let refract_r = refract_snell(incident, normal, eta_r);
    let refract_g = refract_snell(incident, normal, eta_g);
    let refract_b = refract_snell(incident, normal, eta_b);

    // Optical displacement scaling based on physical thickness and resolution
    let depth_factor = (h_c / max(uniforms.element_size.x, uniforms.element_size.y)) * 0.45;
    let uv_offset_r = refract_r.xy * depth_factor;
    let uv_offset_g = refract_g.xy * depth_factor;
    let uv_offset_b = refract_b.xy * depth_factor;

    // Sample crisp backdrop with chromatic separation
    let sample_r = textureSample(backdrop_texture, backdrop_sampler, input.uv + uv_offset_r).r;
    let sample_g = textureSample(backdrop_texture, backdrop_sampler, input.uv + uv_offset_g).g;
    let sample_b = textureSample(backdrop_texture, backdrop_sampler, input.uv + uv_offset_b).b;
    let clear_backdrop = vec3<f32>(sample_r, sample_g, sample_b);

    // Sample blurred backdrop for frosted translucency diffusion
    let blurred_backdrop = textureSample(blurred_backdrop_texture, backdrop_sampler, input.uv + uv_offset_g).rgb;

    // Blend clear transmission and frosted diffusion according to material roughness
    let transmitted_light = mix(clear_backdrop, blurred_backdrop, uniforms.roughness);

    // Beer-Lambert light absorption tint
    let tinted_light = mix(transmitted_light, transmitted_light * uniforms.tint_color.rgb, uniforms.tint_color.a);

    // Schlick Fresnel reflectance
    let cos_theta = max(0.0, dot(normal, view_dir));
    let fresnel = uniforms.fresnel_f0 + (1.0 - uniforms.fresnel_f0) * pow(1.0 - cos_theta, 5.0);

    // Dynamic light source tracking pointer or virtual studio key light
    var light_pos = vec3<f32>(
        (uniforms.pointer_info.x - half_size.x) * uniforms.element_size.z,
        (half_size.y - uniforms.pointer_info.y) * uniforms.element_size.w,
        0.85
    );
    let light_dir = normalize(light_pos - vec3<f32>(p_center * uniforms.element_size.zw, 0.0));
    let half_vec = normalize(light_dir + view_dir);

    // Specular highlight (GGX microfacet distribution)
    let n_dot_h = max(0.0, dot(normal, half_vec));
    let specular = distribution_ggx(n_dot_h, max(0.05, uniforms.roughness * 0.5)) * uniforms.specular_intensity;

    // Rim caustics / edge lighting along curved chamfer bevel
    let edge_proximity = smoothstep(uniforms.bevel_width, 0.0, -dist);
    let rim_factor = pow(1.0 - cos_theta, 3.0) * edge_proximity * uniforms.rim_illumination;
    let rim_glow = uniforms.rim_color.rgb * rim_factor;

    // Accessibility high-contrast mode enhancement
    var contrast_boost = 1.0;
    if (uniforms.time_and_flags.z > 0.5) {
        contrast_boost = 1.5;
    }

    // Final optical composite
    var final_color = mix(tinted_light, vec3<f32>(1.0), fresnel * 0.4);
    final_color += vec3<f32>(specular);
    final_color += rim_glow * contrast_boost;

    // Dark mode balance
    if (uniforms.time_and_flags.y > 0.5) {
        final_color = mix(final_color, final_color * 0.75, 0.3);
    }

    return vec4<f32>(final_color, edge_aa);
}

// Native Web Liquid Glass Engine - High-Performance Optical Refraction WGSL Shader
// Optimized with fast bounding rejection, analytic flat-interior bypass,
// branchless Schlick Fresnel polynomial, and GGX microfacet specular edge caustics.

struct GlassUniforms {
    refractive_index: f32,
    dispersion: f32,
    roughness: f32,
    thickness: f32,

    corner_radius: f32,
    bevel_width: f32,
    curvature_power: f32,
    surface_tension: f32,

    specular_power: f32,
    specular_intensity: f32,
    fresnel_f0: f32,
    rim_illumination: f32,

    tint_color: vec4<f32>,
    rim_color: vec4<f32>,
    element_size: vec4<f32>,
    pointer_info: vec4<f32>,
    time_and_flags: vec4<f32>,
};

@group(0) @binding(0) var<uniform> uniforms: GlassUniforms;
@group(0) @binding(1) var backdrop_sampler: sampler;
@group(0) @binding(2) var backdrop_texture: texture_2d<f32>;
@group(0) @binding(3) var blurred_backdrop_texture: texture_2d<f32>;
@group(0) @binding(4) var wave_texture: texture_2d<f32>;

struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) uv: vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vi: u32) -> VertexOutput {
    var out: VertexOutput;
    let x = f32(i32(vi << 1u) & 2) * 2.0 - 1.0;
    let y = f32(i32(vi & 2u) * -2) + 1.0;
    out.position = vec4<f32>(x, y, 0.0, 1.0);
    out.uv = vec2<f32>((x + 1.0) * 0.5, (1.0 - y) * 0.5);
    return out;
}

// Optimized 2D Continuous Superellipse / Squircle Signed Distance Field
fn sd_squircle(p: vec2<f32>, half_size: vec2<f32>, r: f32, power: f32) -> f32 {
    let q = abs(p) - half_size + vec2<f32>(r, r);
    let q_pos = max(q, vec2<f32>(0.0));
    let p_safe = max(power, 2.0);
    let norm = pow(pow(q_pos.x, p_safe) + pow(q_pos.y, p_safe), 1.0 / p_safe);
    return (norm - r) + min(max(q.x, q.y), 0.0);
}

// Evaluates height of curved glass surface along the bevel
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

    let t = clamp(edge_dist / bevel, 0.0, 1.0);
    let inv_t = 1.0 - t;
    return uniforms.thickness * sqrt(max(0.0, 1.0 - inv_t * inv_t));
}

// Vector Snell's Law refraction calculation (branchless)
fn refract_snell(incident: vec3<f32>, normal: vec3<f32>, eta: f32) -> vec3<f32> {
    let cos_i = -dot(normal, incident);
    let sin2_t = eta * eta * (1.0 - cos_i * cos_i);
    let tir = step(1.0, sin2_t);
    let cos_t = sqrt(max(0.0, 1.0 - sin2_t));
    let refracted = normalize(incident * eta + normal * (eta * cos_i - cos_t));
    let reflected = reflect(incident, normal);
    return mix(refracted, reflected, tir);
}

// Fast GGX Normal Distribution Function
fn distribution_ggx(n_dot_h: f32, roughness: f32) -> f32 {
    let a = roughness * roughness;
    let a2 = a * a;
    let n_dot_h2 = n_dot_h * n_dot_h;
    let denom = n_dot_h2 * (a2 - 1.0) + 1.0;
    return a2 / (3.14159265 * denom * denom + 1e-5);
}

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4<f32> {
    let half_size = uniforms.element_size.xy * 0.5;
    let p_center = (input.uv * uniforms.element_size.xy) - half_size;

    // Fast bounding box rejection
    if (abs(p_center.x) > half_size.x + 1.5 || abs(p_center.y) > half_size.y + 1.5) {
        discard;
    }

    let radius = min(uniforms.corner_radius, min(half_size.x, half_size.y));
    let dist = sd_squircle(p_center, half_size, radius, uniforms.curvature_power);

    // Subpixel alpha antialiasing along squircle boundary
    let edge_aa = 1.0 - smoothstep(-0.75, 0.75, dist);
    if (edge_aa <= 0.001) {
        discard;
    }

    let edge_dist = -dist;
    let bevel = max(uniforms.bevel_width, 1.0);

    var normal = vec3<f32>(0.0, 0.0, 1.0);
    var h_c = uniforms.thickness;

    // Flat interior optimization
    if (edge_dist < bevel) {
        let t = clamp(edge_dist / bevel, 0.0, 1.0);
        let inv_t = 1.0 - t;
        h_c = uniforms.thickness * sqrt(max(0.0, 1.0 - inv_t * inv_t));

        let eps = 0.5;
        let h_r = evaluate_glass_height(p_center + vec2<f32>(eps, 0.0));
        let h_u = evaluate_glass_height(p_center + vec2<f32>(0.0, eps));
        var grad_x = (h_r - h_c) / eps;
        var grad_y = (h_u - h_c) / eps;

        if (uniforms.time_and_flags.w < 0.5 && uniforms.pointer_info.w > 0.001) {
            let wave_sample = textureSample(wave_texture, backdrop_sampler, input.uv);
            grad_x += (wave_sample.g - 0.5) * uniforms.pointer_info.w * 0.6;
            grad_y += (wave_sample.b - 0.5) * uniforms.pointer_info.w * 0.6;
        }

        normal = normalize(vec3<f32>(-grad_x, -grad_y, 1.0));
    }

    let view_dir = vec3<f32>(0.0, 0.0, 1.0);
    let incident = -view_dir;

    // Cauchy dispersion coefficients
    let base_n = uniforms.refractive_index;
    let disp = uniforms.dispersion;
    let eta_r = 1.0 / (base_n - disp * 0.8);
    let eta_g = 1.0 / base_n;
    let eta_b = 1.0 / (base_n + disp * 1.2);

    let refract_r = refract_snell(incident, normal, eta_r);
    let refract_g = refract_snell(incident, normal, eta_g);
    let refract_b = refract_snell(incident, normal, eta_b);

    let depth_factor = (h_c / max(uniforms.element_size.x, uniforms.element_size.y)) * 0.45;
    let uv_offset_r = refract_r.xy * depth_factor;
    let uv_offset_g = refract_g.xy * depth_factor;
    let uv_offset_b = refract_b.xy * depth_factor;

    // Sample background with chromatic separation
    let sample_r = textureSample(backdrop_texture, backdrop_sampler, input.uv + uv_offset_r).r;
    let sample_g = textureSample(backdrop_texture, backdrop_sampler, input.uv + uv_offset_g).g;
    let sample_b = textureSample(backdrop_texture, backdrop_sampler, input.uv + uv_offset_b).b;
    let clear_backdrop = vec3<f32>(sample_r, sample_g, sample_b);

    // Frosted diffusion
    let blurred_backdrop = textureSample(blurred_backdrop_texture, backdrop_sampler, input.uv + uv_offset_g).rgb;
    var transmitted_light = mix(clear_backdrop, blurred_backdrop, uniforms.roughness);

    // Luminous glass substrate fallback if backdrop is uninitialized
    let luma = dot(transmitted_light, vec3<f32>(0.299, 0.587, 0.114));
    if (luma < 0.05) {
        if (uniforms.time_and_flags.y > 0.5) {
            transmitted_light = vec3<f32>(0.12, 0.14, 0.18);
        } else {
            transmitted_light = vec3<f32>(0.92, 0.95, 0.99);
        }
    }

    let tinted_light = mix(transmitted_light, uniforms.tint_color.rgb, uniforms.tint_color.a);

    // Fast Schlick Fresnel polynomial
    let cos_theta = max(0.0, dot(normal, view_dir));
    let x = 1.0 - cos_theta;
    let x2 = x * x;
    let fresnel = uniforms.fresnel_f0 + (1.0 - uniforms.fresnel_f0) * (x2 * x2 * x);

    // Dynamic light tracking
    let light_pos = vec3<f32>(
        (uniforms.pointer_info.x - half_size.x) * uniforms.element_size.z,
        (half_size.y - uniforms.pointer_info.y) * uniforms.element_size.w,
        0.85
    );
    let light_dir = normalize(light_pos - vec3<f32>(p_center * uniforms.element_size.zw, 0.0));
    let half_vec = normalize(light_dir + view_dir);

    let n_dot_h = max(0.0, dot(normal, half_vec));
    let specular = distribution_ggx(n_dot_h, max(0.04, uniforms.roughness * 0.5)) * uniforms.specular_intensity;

    // Rim caustics along curved bevel
    let edge_proximity = smoothstep(bevel, 0.0, edge_dist);
    let rim_factor = (x2 * x) * edge_proximity * uniforms.rim_illumination;
    let rim_glow = uniforms.rim_color.rgb * rim_factor;

    var final_color = mix(tinted_light, vec3<f32>(1.0), fresnel * 0.4);
    final_color += vec3<f32>(specular);
    final_color += rim_glow;

    // Dark appearance
    if (uniforms.time_and_flags.y > 0.5) {
        final_color = mix(final_color, final_color * 0.75, 0.3);
    }

    // High contrast
    if (uniforms.time_and_flags.z > 0.5) {
        final_color += rim_glow * 0.5;
    }

    // Glass translucency alpha: lets the underlying webpage remain visible through the glass
    var glass_alpha = uniforms.tint_color.a * 1.5 + fresnel * 0.45 + rim_factor * 0.85;
    if (uniforms.time_and_flags.y > 0.5) {
        glass_alpha = clamp(glass_alpha * 1.3, 0.25, 0.88);
    } else {
        glass_alpha = clamp(glass_alpha * 0.85, 0.15, 0.75);
    }

    return vec4<f32>(final_color, edge_aa * glass_alpha);
}

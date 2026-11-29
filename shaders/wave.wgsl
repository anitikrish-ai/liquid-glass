// 2D Wave Equation Fluid Perturbation Simulation WGSL Shader
// Solves discrete wave propagation for interactive liquid glass ripple responses

struct WaveSimUniforms {
    inv_resolution: vec2<f32>,
    wave_speed: f32, // c^2
    damping: f32,    // gamma
    pointer: vec4<f32>, // x, y, radius, strength
};

@group(0) @binding(0) var<uniform> uniforms: WaveSimUniforms;
@group(0) @binding(1) var sim_sampler: sampler;
@group(0) @binding(2) var current_state: texture_2d<f32>;
@group(0) @binding(3) var previous_state: texture_2d<f32>;

struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) uv: vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vertex_index: u32) -> VertexOutput {
    var output: VertexOutput;
    let x = f32(i32(vertex_index << 1u) & 2) * 2.0 - 1.0;
    let y = f32(i32(vertex_index & 2u) * -2) + 1.0;
    output.position = vec4<f32>(x, y, 0.0, 1.0);
    output.uv = vec2<f32>((x + 1.0) * 0.5, (1.0 - y) * 0.5);
    return output;
}

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4<f32> {
    let dx = vec2<f32>(uniforms.inv_resolution.x, 0.0);
    let dy = vec2<f32>(0.0, uniforms.inv_resolution.y);

    let z_c = textureSample(current_state, sim_sampler, input.uv).r;
    let z_prev = textureSample(previous_state, sim_sampler, input.uv).r;

    let z_left  = textureSample(current_state, sim_sampler, input.uv - dx).r;
    let z_right = textureSample(current_state, sim_sampler, input.uv + dx).r;
    let z_up    = textureSample(current_state, sim_sampler, input.uv + dy).r;
    let z_down  = textureSample(current_state, sim_sampler, input.uv - dy).r;

    let laplacian = z_left + z_right + z_up + z_down - 4.0 * z_c;
    var z_next = (2.0 * z_c - z_prev + uniforms.wave_speed * laplacian) * uniforms.damping;

    // Inject pointer disturbance
    if (uniforms.pointer.w > 0.0) {
        let dist = distance(input.uv, uniforms.pointer.xy);
        let r = uniforms.pointer.z;
        if (dist < r) {
            let falloff = pow(1.0 - (dist / r), 2.0);
            z_next += uniforms.pointer.w * falloff;
        }
    }

    // Output height in R channel, gradient dx in G, gradient dy in B
    let slope_x = (z_right - z_left) * 0.5 + 0.5;
    let slope_y = (z_up - z_down) * 0.5 + 0.5;

    return vec4<f32>(z_next, slope_x, slope_y, 1.0);
}

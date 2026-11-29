// Separable Dual-Filter Backdrop Blur WGSL Shader
// Provides frosted glass diffusion mip-chain downsampling

struct BlurUniforms {
    direction: vec2<f32>, // (1.0, 0.0) horizontal or (0.0, 1.0) vertical
    inv_resolution: vec2<f32>,
    blur_radius: f32,
    _pad: f32,
};

@group(0) @binding(0) var<uniform> uniforms: BlurUniforms;
@group(0) @binding(1) var blur_sampler: sampler;
@group(0) @binding(2) var source_texture: texture_2d<f32>;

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
    let offset = uniforms.direction * uniforms.inv_resolution * uniforms.blur_radius;

    // 9-tap optimized Gaussian kernel
    let w0 = 0.2270270270;
    let w1 = 0.3162162162;
    let w2 = 0.0702702703;

    var color = textureSample(source_texture, blur_sampler, input.uv) * w0;
    color += textureSample(source_texture, blur_sampler, input.uv + offset * 1.3846153846) * w1;
    color += textureSample(source_texture, blur_sampler, input.uv - offset * 1.3846153846) * w1;
    color += textureSample(source_texture, blur_sampler, input.uv + offset * 3.2307692308) * w2;
    color += textureSample(source_texture, blur_sampler, input.uv - offset * 3.2307692308) * w2;

    return color;
}

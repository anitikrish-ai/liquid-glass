// Native Web Liquid Glass Engine - Interactive Showcase Entry Point

import { LiquidGlassEngine, MATERIAL_PRESETS, GlassPresetName } from '@liquid-glass/engine';

// Raw WGSL and WebGL2 Shaders embedded for standalone client runtime
const GLASS_WGSL = `
struct GlassUniforms {
    refractive_index: f32, dispersion: f32, roughness: f32, thickness: f32,
    corner_radius: f32, bevel_width: f32, curvature_power: f32, surface_tension: f32,
    specular_power: f32, specular_intensity: f32, fresnel_f0: f32, rim_illumination: f32,
    tint_color: vec4<f32>, rim_color: vec4<f32>,
    element_size: vec4<f32>, pointer_info: vec4<f32>, time_and_flags: vec4<f32>,
};

@group(0) @binding(0) var<uniform> uniforms: GlassUniforms;
@group(0) @binding(1) var backdrop_sampler: sampler;
@group(0) @binding(2) var backdrop_texture: texture_2d<f32>;
@group(0) @binding(3) var blurred_backdrop_texture: texture_2d<f32>;
@group(0) @binding(4) var wave_texture: texture_2d<f32>;

struct VertexOutput { @builtin(position) position: vec4<f32>, @location(0) uv: vec2<f32> };

@vertex
fn vs_main(@builtin(vertex_index) vi: u32) -> VertexOutput {
    var out: VertexOutput;
    let x = f32(i32(vi << 1u) & 2) * 2.0 - 1.0;
    let y = f32(i32(vi & 2u) * -2) + 1.0;
    out.position = vec4<f32>(x, y, 0.0, 1.0);
    out.uv = vec2<f32>((x + 1.0) * 0.5, (1.0 - y) * 0.5);
    return out;
}

fn sd_squircle(p: vec2<f32>, half_size: vec2<f32>, r: f32, power: f32) -> f32 {
    let q = abs(p) - half_size + vec2<f32>(r, r);
    let q_pos = max(q, vec2<f32>(0.0));
    let p_safe = max(power, 2.0);
    let norm = pow(pow(q_pos.x, p_safe) + pow(q_pos.y, p_safe), 1.0 / p_safe);
    return (norm - r) + min(max(q.x, q.y), 0.0);
}

fn evaluate_glass_height(p: vec2<f32>) -> f32 {
    let half_size = uniforms.element_size.xy * 0.5;
    let radius = min(uniforms.corner_radius, min(half_size.x, half_size.y));
    let dist = sd_squircle(p, half_size, radius, uniforms.curvature_power);
    if (dist > 0.0) { return 0.0; }
    let edge_dist = -dist;
    let bevel = max(uniforms.bevel_width, 1.0);
    if (edge_dist >= bevel) { return uniforms.thickness; }
    let t = clamp(edge_dist / bevel, 0.0, 1.0);
    return uniforms.thickness * sqrt(max(0.0, 1.0 - pow(1.0 - t, 2.0)));
}

fn refract_snell(incident: vec3<f32>, normal: vec3<f32>, eta: f32) -> vec3<f32> {
    let cos_i = -dot(normal, incident);
    let sin2_t = eta * eta * (1.0 - cos_i * cos_i);
    if (sin2_t > 1.0) { return reflect(incident, normal); }
    let cos_t = sqrt(1.0 - sin2_t);
    return normalize(incident * eta + normal * (eta * cos_i - cos_t));
}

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
    let edge_aa = 1.0 - smoothstep(-0.75, 0.75, dist);
    if (edge_aa <= 0.001) { discard; }

    let edge_dist = -dist;
    let bevel = max(uniforms.bevel_width, 1.0);

    var normal = vec3<f32>(0.0, 0.0, 1.0);
    var h_c = uniforms.thickness;

    if (edge_dist < bevel) {
        let t = clamp(edge_dist / bevel, 0.0, 1.0);
        let inv_t = 1.0 - t;
        h_c = uniforms.thickness * sqrt(max(0.0, 1.0 - inv_t * inv_t));

        let eps = 0.5;
        let h_r = evaluate_glass_height(p_center + vec2<f32>(eps, 0.0));
        let h_u = evaluate_glass_height(p_center + vec2<f32>(0.0, eps));
        let grad_x = (h_r - h_c) / eps;
        let grad_y = (h_u - h_c) / eps;
        normal = normalize(vec3<f32>(-grad_x, -grad_y, 1.0));
    }

    let view_dir = vec3<f32>(0.0, 0.0, 1.0);
    let incident = -view_dir;

    let base_n = uniforms.refractive_index;
    let disp = uniforms.dispersion;
    let eta_r = 1.0 / (base_n - disp * 0.8);
    let eta_g = 1.0 / base_n;
    let eta_b = 1.0 / (base_n + disp * 1.2);

    let refract_r = refract_snell(incident, normal, eta_r);
    let refract_g = refract_snell(incident, normal, eta_g);
    let refract_b = refract_snell(incident, normal, eta_b);

    // Scale offset by element size relative to viewport
    let depth_factor = (h_c / max(uniforms.element_size.x, uniforms.element_size.y)) * 0.6;
    let uv_offset_r = refract_r.xy * depth_factor;
    let uv_offset_g = refract_g.xy * depth_factor;
    let uv_offset_b = refract_b.xy * depth_factor;

    let sample_r = textureSample(backdrop_texture, backdrop_sampler, input.uv + uv_offset_r).r;
    let sample_g = textureSample(backdrop_texture, backdrop_sampler, input.uv + uv_offset_g).g;
    let sample_b = textureSample(backdrop_texture, backdrop_sampler, input.uv + uv_offset_b).b;
    let clear_backdrop = vec3<f32>(sample_r, sample_g, sample_b);
    let blurred_backdrop = textureSample(blurred_backdrop_texture, backdrop_sampler, input.uv + uv_offset_g).rgb;
    var transmitted_light = mix(clear_backdrop, blurred_backdrop, uniforms.roughness * 0.7);

    // Luminous fallback when backdrop is too dark
    let luma = dot(transmitted_light, vec3<f32>(0.299, 0.587, 0.114));
    if (luma < 0.08) {
        if (uniforms.time_and_flags.y > 0.5) {
            transmitted_light = vec3<f32>(0.15, 0.17, 0.22);
        } else {
            transmitted_light = vec3<f32>(0.90, 0.93, 0.98);
        }
    }

    let tinted_light = mix(transmitted_light, uniforms.tint_color.rgb, uniforms.tint_color.a * 0.6);

    let cos_theta = max(0.0, dot(normal, view_dir));
    let x = 1.0 - cos_theta;
    let x2 = x * x;
    let fresnel = uniforms.fresnel_f0 + (1.0 - uniforms.fresnel_f0) * (x2 * x2 * x);

    let light_pos = vec3<f32>(
        (uniforms.pointer_info.x - half_size.x) * uniforms.element_size.z,
        (half_size.y - uniforms.pointer_info.y) * uniforms.element_size.w,
        0.85
    );
    let light_dir = normalize(light_pos - vec3<f32>(p_center * uniforms.element_size.zw, 0.0));
    let half_vec = normalize(light_dir + view_dir);

    let n_dot_h = max(0.0, dot(normal, half_vec));
    let specular = distribution_ggx(n_dot_h, max(0.04, uniforms.roughness * 0.5)) * uniforms.specular_intensity;

    let edge_proximity = smoothstep(bevel, 0.0, edge_dist);
    let rim_factor = (x2 * x) * edge_proximity * uniforms.rim_illumination;
    let rim_glow = uniforms.rim_color.rgb * rim_factor;

    // Compose final color: transmitted + fresnel white + specular + rim
    var final_color = mix(tinted_light, vec3<f32>(1.0), fresnel * 0.35);
    final_color += vec3<f32>(specular * 0.9);
    final_color += rim_glow;

    if (uniforms.time_and_flags.y > 0.5) {
        final_color = mix(final_color, final_color * 0.78, 0.25);
    }

    if (uniforms.time_and_flags.z > 0.5) {
        final_color += rim_glow * 0.4;
    }

    // Glass alpha: enough to show refraction, not so much it becomes an opaque panel
    // Interior: driven by tint + slight Fresnel
    // Edge: rim glow pushes it brighter
    var glass_alpha = uniforms.tint_color.a * 0.8 + fresnel * 0.55 + rim_factor * 1.1;
    if (uniforms.time_and_flags.y > 0.5) {
        glass_alpha = clamp(glass_alpha, 0.22, 0.82);
    } else {
        glass_alpha = clamp(glass_alpha, 0.12, 0.70);
    }

    return vec4<f32>(final_color, edge_aa * glass_alpha);
}
`;

const BLUR_WGSL = `
struct BlurUniforms { direction: vec2<f32>, inv_resolution: vec2<f32>, blur_radius: f32, _pad: f32 };
@group(0) @binding(0) var<uniform> uniforms: BlurUniforms;
@group(0) @binding(1) var blur_sampler: sampler;
@group(0) @binding(2) var source_texture: texture_2d<f32>;

struct VertexOutput { @builtin(position) position: vec4<f32>, @location(0) uv: vec2<f32> };

@vertex
fn vs_main(@builtin(vertex_index) vi: u32) -> VertexOutput {
    var out: VertexOutput;
    let x = f32(i32(vi << 1u) & 2) * 2.0 - 1.0;
    let y = f32(i32(vi & 2u) * -2) + 1.0;
    out.position = vec4<f32>(x, y, 0.0, 1.0);
    out.uv = vec2<f32>((x + 1.0) * 0.5, (1.0 - y) * 0.5);
    return out;
}

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4<f32> {
    let offset = uniforms.direction * uniforms.inv_resolution * uniforms.blur_radius;
    var color = textureSample(source_texture, blur_sampler, input.uv) * 0.227;
    color += textureSample(source_texture, blur_sampler, input.uv + offset * 1.384) * 0.316;
    color += textureSample(source_texture, blur_sampler, input.uv - offset * 1.384) * 0.316;
    color += textureSample(source_texture, blur_sampler, input.uv + offset * 3.23) * 0.070;
    color += textureSample(source_texture, blur_sampler, input.uv - offset * 3.23) * 0.070;
    return color;
}
`;

const WEBGL2_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_backdrop;
uniform sampler2D u_blurredBackdrop;
uniform float u_refractiveIndex;
uniform float u_dispersion;
uniform float u_roughness;
uniform float u_thickness;
uniform vec2  u_elementSize;
uniform float u_cornerRadius;
uniform float u_bevelWidth;
uniform float u_curvaturePower;
uniform float u_specularPower;
uniform float u_specularIntensity;
uniform float u_fresnelF0;
uniform float u_rimIllumination;
uniform vec4  u_tintColor;
uniform vec4  u_rimColor;
uniform vec4  u_pointer;
uniform vec4  u_flags;

float sdSquircle(vec2 p, vec2 halfSize, float r, float power) {
    vec2 q = abs(p) - halfSize + vec2(r);
    vec2 qPos = max(q, 0.0);
    float pSafe = max(power, 2.0);
    float norm = pow(pow(qPos.x, pSafe) + pow(qPos.y, pSafe), 1.0 / pSafe);
    return (norm - r) + min(max(q.x, q.y), 0.0);
}

float evaluateGlassHeight(vec2 p) {
    vec2 halfSize = u_elementSize * 0.5;
    float r = min(u_cornerRadius, min(halfSize.x, halfSize.y));
    float dist = sdSquircle(p, halfSize, r, u_curvaturePower);
    if (dist > 0.0) return 0.0;
    float edgeDist = -dist;
    float bevel = max(u_bevelWidth, 1.0);
    if (edgeDist >= bevel) return u_thickness;
    float t = clamp(edgeDist / bevel, 0.0, 1.0);
    return u_thickness * sqrt(max(0.0, 1.0 - pow(1.0 - t, 2.0)));
}

vec3 snellRefract(vec3 incident, vec3 normal, float eta) {
    float cosI = -dot(normal, incident);
    float sin2T = eta * eta * (1.0 - cosI * cosI);
    if (sin2T > 1.0) return reflect(incident, normal);
    float cosT = sqrt(1.0 - sin2T);
    return normalize(incident * eta + normal * (eta * cosI - cosT));
}

void main() {
    vec2 halfSize = u_elementSize * 0.5;
    vec2 pCenter = (v_uv * u_elementSize) - halfSize;

    if (abs(pCenter.x) > halfSize.x + 1.5 || abs(pCenter.y) > halfSize.y + 1.5) {
        discard;
    }

    float r = min(u_cornerRadius, min(halfSize.x, halfSize.y));
    float dist = sdSquircle(pCenter, halfSize, r, u_curvaturePower);
    float edgeAA = 1.0 - smoothstep(-0.75, 0.75, dist);
    if (edgeAA <= 0.001) discard;

    float edgeDist = -dist;
    float bevel = max(u_bevelWidth, 1.0);

    vec3 normal = vec3(0.0, 0.0, 1.0);
    float hC = u_thickness;

    if (edgeDist < bevel) {
        float t = clamp(edgeDist / bevel, 0.0, 1.0);
        float invT = 1.0 - t;
        hC = u_thickness * sqrt(max(0.0, 1.0 - invT * invT));

        float eps = 0.5;
        float hR = evaluateGlassHeight(pCenter + vec2(eps, 0.0));
        float hU = evaluateGlassHeight(pCenter + vec2(0.0, eps));
        vec2 grad = vec2((hR - hC) / eps, (hU - hC) / eps);
        normal = normalize(vec3(-grad.x, -grad.y, 1.0));
    }

    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 incident = -viewDir;

    float baseN = u_refractiveIndex;
    float disp = u_dispersion;
    float etaR = 1.0 / (baseN - disp * 0.8);
    float etaG = 1.0 / baseN;
    float etaB = 1.0 / (baseN + disp * 1.2);

    vec3 refractR = snellRefract(incident, normal, etaR);
    vec3 refractG = snellRefract(incident, normal, etaG);
    vec3 refractB = snellRefract(incident, normal, etaB);

    float depthFactor = (hC / max(u_elementSize.x, u_elementSize.y)) * 0.6;
    vec2 uvR = v_uv + refractR.xy * depthFactor;
    vec2 uvG = v_uv + refractG.xy * depthFactor;
    vec2 uvB = v_uv + refractB.xy * depthFactor;

    float sampleR = texture(u_backdrop, uvR).r;
    float sampleG = texture(u_backdrop, uvG).g;
    float sampleB = texture(u_backdrop, uvB).b;
    vec3 clearBackdrop = vec3(sampleR, sampleG, sampleB);
    vec3 blurredBackdrop = texture(u_blurredBackdrop, uvG).rgb;

    vec3 transmitted = mix(clearBackdrop, blurredBackdrop, u_roughness * 0.7);

    float luma = dot(transmitted, vec3(0.299, 0.587, 0.114));
    if (luma < 0.08) {
        if (u_flags.y > 0.5) {
            transmitted = vec3(0.15, 0.17, 0.22);
        } else {
            transmitted = vec3(0.90, 0.93, 0.98);
        }
    }

    vec3 tinted = mix(transmitted, u_tintColor.rgb, u_tintColor.a * 0.6);

    float cosTheta = max(0.0, dot(normal, viewDir));
    float x = 1.0 - cosTheta;
    float x2 = x * x;
    float fresnel = u_fresnelF0 + (1.0 - u_fresnelF0) * (x2 * x2 * x);

    vec3 lightPos = vec3((u_pointer.x - halfSize.x) / u_elementSize.x, (halfSize.y - u_pointer.y) / u_elementSize.y, 0.85);
    vec3 lightDir = normalize(lightPos - vec3(pCenter / u_elementSize, 0.0));
    vec3 halfVec = normalize(lightDir + viewDir);

    float nDotH = max(0.0, dot(normal, halfVec));
    float alpha = max(0.04, u_roughness * 0.5);
    float denom = nDotH * nDotH * (alpha * alpha - 1.0) + 1.0;
    float specular = (alpha * alpha / (3.14159265 * denom * denom + 1e-5)) * u_specularIntensity * 0.9;

    float edgeProximity = smoothstep(u_bevelWidth, 0.0, -dist);
    float rimFactor = (x2 * x) * edgeProximity * u_rimIllumination;
    vec3 rimGlow = u_rimColor.rgb * rimFactor;

    if (u_flags.z > 0.5) rimGlow *= 1.4;

    vec3 finalColor = mix(tinted, vec3(1.0), fresnel * 0.35) + vec3(specular) + rimGlow;
    if (u_flags.y > 0.5) finalColor = mix(finalColor, finalColor * 0.78, 0.25);

    float glassAlpha = u_tintColor.a * 0.8 + fresnel * 0.55 + rimFactor * 1.1;
    if (u_flags.y > 0.5) {
        glassAlpha = clamp(glassAlpha, 0.22, 0.82);
    } else {
        glassAlpha = clamp(glassAlpha, 0.12, 0.70);
    }

    fragColor = vec4(finalColor, edgeAA * glassAlpha);
}
`;

// ─────────────────────────────────────────────────────────────────────────────
// Background Canvas Renderer
// Draws the animated orb background into a 2D canvas so the engine can
// sample real pixel colours as the glass backdrop texture.
// ─────────────────────────────────────────────────────────────────────────────
function setupBackdropCanvas(): HTMLCanvasElement {
  const backdropCanvas = document.createElement('canvas');
  backdropCanvas.id = 'backdrop-render';
  backdropCanvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:0;opacity:0;';
  document.body.prepend(backdropCanvas);

  const ctx = backdropCanvas.getContext('2d')!;
  let animT = 0;

  const orbs = [
    { x: 0.25, y: -0.05, r: 0.42, c0: '#5ac8fa', c1: '#0071e3', spd: 0.00028 },
    { x: 0.80, y: 0.80,  r: 0.50, c0: '#34c759', c1: '#30b0c7', spd: 0.00022 },
    { x: 0.55, y: 0.45,  r: 0.32, c0: '#ff9500', c1: '#ff2d55', spd: 0.00035 },
  ];

  function resize() {
    backdropCanvas.width = window.innerWidth;
    backdropCanvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  function drawFrame(ts: number) {
    animT = ts;
    const W = backdropCanvas.width;
    const H = backdropCanvas.height;
    const isDark = document.body.classList.contains('dark-theme');

    // Background fill
    ctx.fillStyle = isDark ? '#000000' : '#f2f4f8';
    ctx.fillRect(0, 0, W, H);

    // Draw animated orbs
    for (const orb of orbs) {
      const ox = (orb.x + Math.sin(animT * orb.spd * 1.1) * 0.08) * W;
      const oy = (orb.y + Math.cos(animT * orb.spd * 0.9) * 0.07) * H;
      const r = orb.r * Math.min(W, H);

      const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, r);
      grad.addColorStop(0, orb.c0 + 'cc');
      grad.addColorStop(0.65, orb.c1 + '88');
      grad.addColorStop(1, 'transparent');

      ctx.globalAlpha = isDark ? 0.55 : 0.60;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Draw grid lines
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.045)';
    ctx.lineWidth = 1;
    const step = 40;
    for (let gx = 0; gx < W; gx += step) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    }
    for (let gy = 0; gy < H; gy += step) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }

    // Large hero text (so glass refracts visible text)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isDark ? 'rgba(245,245,247,0.70)' : 'rgba(29,29,31,0.70)';

    const fontSize = Math.max(48, Math.min(W * 0.09, 110));
    ctx.font = `700 ${fontSize}px -apple-system, "SF Pro Display", "Helvetica Neue", sans-serif`;
    ctx.fillText('Native Liquid Glass', W * 0.5, H * 0.42);

    ctx.font = `400 ${Math.round(fontSize * 0.28)}px -apple-system, "Helvetica Neue", sans-serif`;
    ctx.fillStyle = isDark ? 'rgba(134,134,139,0.85)' : 'rgba(110,110,115,0.85)';
    ctx.fillText('True Physical Refraction  \u00b7  Cauchy Dispersion  \u00b7  Squircle Curvature', W * 0.5, H * 0.42 + fontSize * 0.72);

    requestAnimationFrame(drawFrame);
  }

  requestAnimationFrame(drawFrame);
  return backdropCanvas;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Init
// ─────────────────────────────────────────────────────────────────────────────
async function initShowcase() {
  // Render the background into a hidden canvas for GPU sampling
  const backdropCanvas = setupBackdropCanvas();

  const canvas = document.getElementById('glass-viewport') as HTMLCanvasElement;
  const engine = new LiquidGlassEngine(canvas, {
    glassWgsl: GLASS_WGSL,
    blurWgsl: BLUR_WGSL,
    webgl2Frag: WEBGL2_FRAG,
  });

  // Wire the backdrop canvas BEFORE init so the GPU texture is populated from frame 1
  engine.setBackdropSource(backdropCanvas);

  const activeBackend = await engine.init('webgpu');
  console.log(`[Showcase] Liquid Glass Engine active on: ${activeBackend.toUpperCase()}`);

  const backendBadge = document.getElementById('backend-badge');
  const diagBackend = document.getElementById('diag-backend');
  if (backendBadge) backendBadge.textContent = activeBackend.toUpperCase();
  if (diagBackend) diagBackend.textContent = activeBackend.toUpperCase();

  // Register interactive elements
  const navbar = document.getElementById('demo-navbar')!;
  const sidebar = document.getElementById('demo-sidebar')!;
  const heroPanel = document.getElementById('demo-hero-panel')!;
  const btnPrimary = document.getElementById('demo-btn-primary')!;
  const btnSecondary = document.getElementById('demo-btn-secondary')!;
  const diagnostics = document.getElementById('demo-diagnostics')!;
  const themeToggle = document.getElementById('theme-toggle')!;

  engine.register(navbar, 'navbar');
  engine.register(sidebar, 'sidebar');
  const heroDesc = engine.register(heroPanel, 'panel');
  engine.register(btnPrimary, 'button');
  engine.register(btnSecondary, 'button');
  engine.register(diagnostics, 'toolbar');
  engine.register(themeToggle, 'button');

  // Keep the engine alive while the background animates
  function keepAlive() {
    engine.markDirty();
    requestAnimationFrame(keepAlive);
  }
  requestAnimationFrame(keepAlive);

  // Wire Material Controls
  const presetSelect = document.getElementById('preset-select') as HTMLSelectElement;
  const sliderRefraction = document.getElementById('param-refraction') as HTMLInputElement;
  const sliderDispersion = document.getElementById('param-dispersion') as HTMLInputElement;
  const sliderRoughness = document.getElementById('param-roughness') as HTMLInputElement;
  const sliderThickness = document.getElementById('param-thickness') as HTMLInputElement;
  const sliderCurvature = document.getElementById('param-curvature') as HTMLInputElement;
  const sliderBevel = document.getElementById('param-bevel') as HTMLInputElement;

  const valRefraction = document.getElementById('val-refraction')!;
  const valDispersion = document.getElementById('val-dispersion')!;
  const valRoughness = document.getElementById('val-roughness')!;
  const valThickness = document.getElementById('val-thickness')!;
  const valCurvature = document.getElementById('val-curvature')!;
  const valBevel = document.getElementById('val-bevel')!;

  const updateHeroMaterial = () => {
    const mat = {
      refractiveIndex: parseFloat(sliderRefraction.value),
      dispersion: parseFloat(sliderDispersion.value),
      roughness: parseFloat(sliderRoughness.value),
      thickness: parseFloat(sliderThickness.value),
      curvaturePower: parseFloat(sliderCurvature.value),
      bevelWidth: parseFloat(sliderBevel.value),
    };

    valRefraction.textContent = sliderRefraction.value;
    valDispersion.textContent = sliderDispersion.value;
    valRoughness.textContent = sliderRoughness.value;
    valThickness.textContent = sliderThickness.value;
    valCurvature.textContent = sliderCurvature.value;
    valBevel.textContent = sliderBevel.value;

    heroDesc.material = mat;
    engine.markDirty();
  };

  presetSelect.addEventListener('change', () => {
    const preset = presetSelect.value as GlassPresetName;
    const config = MATERIAL_PRESETS[preset];
    if (config) {
      if (config.refractiveIndex !== undefined) sliderRefraction.value = String(config.refractiveIndex);
      if (config.dispersion !== undefined) sliderDispersion.value = String(config.dispersion);
      if (config.roughness !== undefined) sliderRoughness.value = String(config.roughness);
      if (config.thickness !== undefined) sliderThickness.value = String(config.thickness);
      if (config.curvaturePower !== undefined) sliderCurvature.value = String(config.curvaturePower);
      if (config.bevelWidth !== undefined) sliderBevel.value = String(config.bevelWidth);
      heroDesc.preset = preset;
      updateHeroMaterial();
    }
  });

  [sliderRefraction, sliderDispersion, sliderRoughness, sliderThickness, sliderCurvature, sliderBevel].forEach((s) => {
    s.addEventListener('input', updateHeroMaterial);
  });

  // Dark / Light Theme Toggle
  let isDarkMode = false;
  themeToggle.addEventListener('click', () => {
    isDarkMode = !isDarkMode;
    document.body.classList.toggle('dark-theme', isDarkMode);
    const icon = document.getElementById('theme-icon');
    if (icon) icon.textContent = isDarkMode ? '\u263C' : '\u25D0';
    engine.markDirty();
  });

  // High contrast & reduced motion
  const checkContrast = document.getElementById('param-contrast') as HTMLInputElement;
  const checkReducedMotion = document.getElementById('param-reduced-motion') as HTMLInputElement;

  checkContrast.addEventListener('change', () => engine.markDirty());
  checkReducedMotion.addEventListener('change', () => engine.markDirty());

  // Diagnostics Update Loop
  const diagFps = document.getElementById('diag-fps')!;
  const diagStatus = document.getElementById('diag-status')!;
  setInterval(() => {
    const diag = engine.getDiagnostics();
    diagFps.textContent = `${diag.fps} FPS`;
    diagStatus.textContent = diag.isSleeping ? 'Sleeping (Idle)' : 'Active (Rendering)';
    diagStatus.style.color = diag.isSleeping ? '#86868b' : '#34c759';
  }, 300);
}

window.addEventListener('DOMContentLoaded', initShowcase);

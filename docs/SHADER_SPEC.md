# WebGPU Uniforms & Shader Specification

## Uniform Buffer Memory Layout (std140, 128 Bytes)

The `GlassUniforms` structure is aligned to 16-byte boundaries for direct upload to WebGPU and WebGL2 uniform buffers:

| Offset (Bytes) | Field Name | Type | Description |
|---|---|---|---|
| `0x00 - 0x03` | `refractive_index` | `f32` | Base refractive index $n$ (default: 1.52) |
| `0x04 - 0x07` | `dispersion` | `f32` | Cauchy chromatic dispersion coefficient (0.005 - 0.04) |
| `0x08 - 0x0B` | `roughness` | `f32` | Surface roughness (0.0 = clear, 1.0 = frosted) |
| `0x0C - 0x0F` | `thickness` | `f32` | Physical glass thickness scale in pixels (default: 20.0) |
| `0x10 - 0x13` | `corner_radius` | `f32` | Outer corner rounding in pixels |
| `0x14 - 0x17` | `bevel_width` | `f32` | Beveled chamfer transition band in pixels |
| `0x18 - 0x1B` | `curvature_power`| `f32` | Squircle exponent (4.0 = continuous curve) |
| `0x1C - 0x1F` | `surface_tension`| `f32` | Fluid edge meniscus pull (0.0 - 1.0) |
| `0x20 - 0x23` | `specular_power` | `f32` | GGX exponent |
| `0x24 - 0x27` | `specular_intensity` | `f32` | Glint brightness multiplier |
| `0x28 - 0x2B` | `fresnel_f0` | `f32` | Reflectance at normal incidence ($R_0$) |
| `0x2C - 0x2F` | `rim_illumination` | `f32` | Edge caustics / light trapping intensity |
| `0x30 - 0x3F` | `tint_color` | `vec4<f32>` | Volumetric light absorption color (linear RGBA) |
| `0x40 - 0x4F` | `rim_color` | `vec4<f32>` | Perimeter caustics highlight color (linear RGBA) |
| `0x50 - 0x5F` | `element_size` | `vec4<f32>` | `width`, `height`, `1/width`, `1/height` |
| `0x60 - 0x6F` | `pointer_info` | `vec4<f32>` | `pointer_x`, `pointer_y`, `pressure`, `wave_energy` |
| `0x70 - 0x7F` | `time_and_flags` | `vec4<f32>` | `time_s`, `dark_mode`, `high_contrast`, `reduced_motion` |

## WebGPU Bind Group Layout

- **Binding 0**: `uniform` buffer (128 bytes)
- **Binding 1**: `sampler` (filtering, clamp-to-edge)
- **Binding 2**: `texture_2d<f32>` (raw background texture)
- **Binding 3**: `texture_2d<f32>` (blurred background texture for frosted diffusion)
- **Binding 4**: `texture_2d<f32>` (wave simulation displacement texture)

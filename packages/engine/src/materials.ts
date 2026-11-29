// Material Presets & GPU Uniform Serialization

import type { GlassMaterialConfig, GlassPresetName, RGBAColor } from './types.ts';

export const MATERIAL_PRESETS: Record<GlassPresetName, GlassMaterialConfig> = {
  button: {
    refractiveIndex: 1.54,
    dispersion: 0.024,
    roughness: 0.04,
    thickness: 18.0,
    cornerRadius: 16.0,
    bevelWidth: 8.0,
    curvaturePower: 4.0,
    surfaceTension: 0.90,
    specularPower: 64.0,
    specularIntensity: 1.6,
    fresnelF0: 0.045,
    rimIllumination: 1.5,
    tintColor: { r: 1.0, g: 1.0, b: 1.0, a: 0.08 },
    rimColor: { r: 1.0, g: 1.0, b: 1.0, a: 0.95 },
    pointerTracking: true,
    enableRipples: true,
  },
  panel: {
    refractiveIndex: 1.48,
    dispersion: 0.010,
    roughness: 0.42,
    thickness: 32.0,
    cornerRadius: 28.0,
    bevelWidth: 16.0,
    curvaturePower: 4.0,
    surfaceTension: 0.75,
    specularPower: 32.0,
    specularIntensity: 0.85,
    fresnelF0: 0.038,
    rimIllumination: 0.95,
    tintColor: { r: 0.96, g: 0.98, b: 1.0, a: 0.12 },
    rimColor: { r: 1.0, g: 1.0, b: 1.0, a: 0.65 },
    pointerTracking: true,
    enableRipples: false,
  },
  navbar: {
    refractiveIndex: 1.51,
    dispersion: 0.016,
    roughness: 0.22,
    thickness: 24.0,
    cornerRadius: 24.0,
    bevelWidth: 12.0,
    curvaturePower: 4.0,
    surfaceTension: 0.82,
    specularPower: 40.0,
    specularIntensity: 1.1,
    fresnelF0: 0.041,
    rimIllumination: 1.25,
    tintColor: { r: 1.0, g: 1.0, b: 1.0, a: 0.09 },
    rimColor: { r: 1.0, g: 1.0, b: 1.0, a: 0.80 },
    pointerTracking: true,
    enableRipples: true,
  },
  toolbar: {
    refractiveIndex: 1.50,
    dispersion: 0.014,
    roughness: 0.18,
    thickness: 20.0,
    cornerRadius: 20.0,
    bevelWidth: 10.0,
    curvaturePower: 4.0,
    surfaceTension: 0.80,
    specularPower: 48.0,
    specularIntensity: 1.2,
    fresnelF0: 0.040,
    rimIllumination: 1.2,
    tintColor: { r: 1.0, g: 1.0, b: 1.0, a: 0.08 },
    rimColor: { r: 1.0, g: 1.0, b: 1.0, a: 0.85 },
    pointerTracking: true,
    enableRipples: true,
  },
  sidebar: {
    refractiveIndex: 1.46,
    dispersion: 0.008,
    roughness: 0.35,
    thickness: 40.0,
    cornerRadius: 0.0,
    bevelWidth: 6.0,
    curvaturePower: 2.0,
    surfaceTension: 0.50,
    specularPower: 28.0,
    specularIntensity: 0.70,
    fresnelF0: 0.035,
    rimIllumination: 0.75,
    tintColor: { r: 0.92, g: 0.94, b: 0.98, a: 0.15 },
    rimColor: { r: 1.0, g: 1.0, b: 1.0, a: 0.50 },
    pointerTracking: false,
    enableRipples: false,
  },
  dialog: {
    refractiveIndex: 1.49,
    dispersion: 0.012,
    roughness: 0.38,
    thickness: 36.0,
    cornerRadius: 32.0,
    bevelWidth: 18.0,
    curvaturePower: 4.0,
    surfaceTension: 0.78,
    specularPower: 36.0,
    specularIntensity: 0.95,
    fresnelF0: 0.039,
    rimIllumination: 1.1,
    tintColor: { r: 0.95, g: 0.97, b: 1.0, a: 0.14 },
    rimColor: { r: 1.0, g: 1.0, b: 1.0, a: 0.75 },
    pointerTracking: true,
    enableRipples: false,
  },
  liquid_lens: {
    refractiveIndex: 1.58,
    dispersion: 0.036,
    roughness: 0.02,
    thickness: 28.0,
    cornerRadius: 36.0,
    bevelWidth: 20.0,
    curvaturePower: 3.5,
    surfaceTension: 0.95,
    specularPower: 80.0,
    specularIntensity: 1.85,
    fresnelF0: 0.051,
    rimIllumination: 1.80,
    tintColor: { r: 0.98, g: 1.0, b: 1.0, a: 0.05 },
    rimColor: { r: 1.0, g: 1.0, b: 1.0, a: 0.98 },
    pointerTracking: true,
    enableRipples: true,
  },
  custom: {
    refractiveIndex: 1.52,
    dispersion: 0.018,
    roughness: 0.12,
    thickness: 20.0,
    cornerRadius: 24.0,
    bevelWidth: 14.0,
    curvaturePower: 4.0,
    surfaceTension: 0.85,
    specularPower: 48.0,
    specularIntensity: 1.25,
    fresnelF0: 0.042,
    rimIllumination: 1.35,
    tintColor: { r: 1.0, g: 1.0, b: 1.0, a: 0.06 },
    rimColor: { r: 1.0, g: 1.0, b: 1.0, a: 0.85 },
    pointerTracking: true,
    enableRipples: true,
  },
};

/**
 * Serializes material settings and component dimensions to a 128-byte Float32Array
 * matching the Rust `GlassMaterialUniforms` memory layout and WGSL `GlassUniforms` struct.
 */
export function serializeUniforms(
  mat: GlassMaterialConfig,
  width: number,
  height: number,
  pointer: { x: number; y: number; pressure: number; waveEnergy: number },
  flags: { time: number; darkMode: boolean; highContrast: boolean; reducedMotion: boolean }
): Float32Array {
  const buffer = new Float32Array(32); // 32 floats = 128 bytes (8 * 16-byte blocks)

  // 0-3: Optical properties
  buffer[0] = mat.refractiveIndex ?? 1.52;
  buffer[1] = mat.dispersion ?? 0.018;
  buffer[2] = mat.roughness ?? 0.12;
  buffer[3] = mat.thickness ?? 20.0;

  // 4-7: Geometry & Bevel
  buffer[4] = mat.cornerRadius ?? 24.0;
  buffer[5] = mat.bevelWidth ?? 14.0;
  buffer[6] = mat.curvaturePower ?? 4.0;
  buffer[7] = mat.surfaceTension ?? 0.85;

  // 8-11: Lighting & Specular
  buffer[8] = mat.specularPower ?? 48.0;
  buffer[9] = mat.specularIntensity ?? 1.25;
  buffer[10] = mat.fresnelF0 ?? 0.042;
  buffer[11] = mat.rimIllumination ?? 1.35;

  // 12-15: Tint Color RGBA
  const tint = mat.tintColor ?? { r: 1.0, g: 1.0, b: 1.0, a: 0.06 };
  buffer[12] = tint.r;
  buffer[13] = tint.g;
  buffer[14] = tint.b;
  buffer[15] = tint.a;

  // 16-19: Rim Color RGBA
  const rim = mat.rimColor ?? { r: 1.0, g: 1.0, b: 1.0, a: 0.85 };
  buffer[16] = rim.r;
  buffer[17] = rim.g;
  buffer[18] = rim.b;
  buffer[19] = rim.a;

  // 20-23: Element size & inverse dimensions
  buffer[20] = width;
  buffer[21] = height;
  buffer[22] = 1.0 / Math.max(width, 1.0);
  buffer[23] = 1.0 / Math.max(height, 1.0);

  // 24-27: Pointer Info
  buffer[24] = pointer.x;
  buffer[25] = pointer.y;
  buffer[26] = pointer.pressure;
  buffer[27] = pointer.waveEnergy;

  // 28-31: Time & Flags
  buffer[28] = flags.time;
  buffer[29] = flags.darkMode ? 1.0 : 0.0;
  buffer[30] = flags.highContrast ? 1.0 : 0.0;
  buffer[31] = flags.reducedMotion ? 1.0 : 0.0;

  return buffer;
}

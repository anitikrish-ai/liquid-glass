// WebAssembly bridge with native TypeScript optical math fallback

export interface OpticalCalculations {
  refract(incident: [number, number, number], normal: [number, number, number], eta: number): [number, number, number] | null;
  fresnel(cosTheta: number, f0: number): number;
  dispersion(wavelengthUm: number): number;
  squircleSdf(x: number, y: number, width: number, height: number, radius: number, power: number): number;
}

/**
 * Pure TypeScript implementation of the core optical equations.
 * Operates when WASM binary is not loaded or for zero-overhead inline calculations.
 */
export class NativeOpticalMath implements OpticalCalculations {
  refract(incident: [number, number, number], normal: [number, number, number], eta: number): [number, number, number] | null {
    const cosI = -(normal[0] * incident[0] + normal[1] * incident[1] + normal[2] * incident[2]);
    const sin2T = eta * eta * (1.0 - cosI * cosI);
    if (sin2T > 1.0) {
      return null; // Total internal reflection
    }
    const cosT = Math.sqrt(1.0 - sin2T);
    const k = eta * cosI - cosT;
    const rx = incident[0] * eta + normal[0] * k;
    const ry = incident[1] * eta + normal[1] * k;
    const rz = incident[2] * eta + normal[2] * k;
    const len = Math.hypot(rx, ry, rz);
    return len > 1e-6 ? [rx / len, ry / len, rz / len] : [0, 0, 0];
  }

  fresnel(cosTheta: number, f0: number): number {
    const clamped = Math.max(0, Math.min(1, cosTheta));
    const x = 1.0 - clamped;
    return f0 + (1.0 - f0) * Math.pow(x, 5);
  }

  dispersion(wavelengthUm: number): number {
    // Cauchy formula: n(lambda) = A + B / lambda^2
    const A = 1.5046;
    const B = 0.00420;
    return A + B / (wavelengthUm * wavelengthUm);
  }

  squircleSdf(x: number, y: number, width: number, height: number, radius: number, power: number): number {
    const halfW = width * 0.5;
    const halfH = height * 0.5;
    const r = Math.min(radius, halfW, halfH);

    const qx = Math.max(Math.abs(x) - halfW + r, 0);
    const qy = Math.max(Math.abs(y) - halfH + r, 0);

    const norm = Math.pow(Math.pow(qx, power) + Math.pow(qy, power), 1 / power);
    return norm - r;
  }
}

export const opticalMath = new NativeOpticalMath();

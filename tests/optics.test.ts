// Automated test suite for optical physics calculations

import test from 'node:test';
import assert from 'node:assert/strict';
import { opticalMath } from '../packages/engine/src/wasm-bridge.ts';

test('Snell Refraction: perpendicular incident ray transmits unbent', () => {
  const incident: [number, number, number] = [0, 0, -1];
  const normal: [number, number, number] = [0, 0, 1];
  const eta = 1.0 / 1.52; // Air to glass

  const refracted = opticalMath.refract(incident, normal, eta);
  assert.notEqual(refracted, null);
  assert.ok(Math.abs(refracted![0]) < 1e-5);
  assert.ok(Math.abs(refracted![1]) < 1e-5);
  assert.ok(Math.abs(refracted![2] - (-1)) < 1e-5);
});

test('Snell Refraction: angled incident bends towards normal in denser medium', () => {
  // 45 degree incident in X-Z plane
  const invSqrt2 = Math.SQRT1_2;
  const incident: [number, number, number] = [invSqrt2, 0, -invSqrt2];
  const normal: [number, number, number] = [0, 0, 1];
  const eta = 1.0 / 1.52; // Air to glass

  const refracted = opticalMath.refract(incident, normal, eta);
  assert.notEqual(refracted, null);
  // Refracted ray should bend closer to -Z
  const incidentAngleWithZ = Math.acos(invSqrt2);
  const refractedAngleWithZ = Math.acos(-refracted![2]);
  assert.ok(refractedAngleWithZ < incidentAngleWithZ, 'Refraction must bend toward surface normal');
});

test('Snell Refraction: detects Total Internal Reflection (TIR)', () => {
  // Glass to air: critical angle is arcsin(1 / 1.52) ≈ 41.14 degrees
  const incident: [number, number, number] = [0.8, 0, -0.6]; // ~53.1 degrees > critical angle
  const normal: [number, number, number] = [0, 0, 1];
  const eta = 1.52 / 1.0; // Dense to rare

  const refracted = opticalMath.refract(incident, normal, eta);
  assert.equal(refracted, null, 'Expected total internal reflection above critical angle');
});

test('Fresnel Schlick: normal incidence matches F0 and grazing incidence approaches 1.0', () => {
  const f0 = 0.042; // Crown glass base reflectance
  const normalReflectance = opticalMath.fresnel(1.0, f0); // cos(0) = 1.0
  assert.ok(Math.abs(normalReflectance - f0) < 1e-5);

  const grazingReflectance = opticalMath.fresnel(0.0, f0); // cos(90) = 0.0
  assert.ok(Math.abs(grazingReflectance - 1.0) < 1e-5);
});

test('Cauchy Dispersion: blue light has higher refractive index than red light', () => {
  const nRed = opticalMath.dispersion(0.650);   // Red ~650nm
  const nGreen = opticalMath.dispersion(0.532); // Green ~532nm
  const nBlue = opticalMath.dispersion(0.450);  // Blue ~450nm

  assert.ok(nBlue > nGreen, 'Blue wavelength must experience higher refractive index than Green');
  assert.ok(nGreen > nRed, 'Green wavelength must experience higher refractive index than Red');
  assert.ok(nRed > 1.50 && nBlue < 1.55, 'Refractive indices must stay within physical crown glass bounds');
});

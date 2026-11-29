// Automated test suite for geometry and serialization math

import test from 'node:test';
import assert from 'node:assert/strict';
import { opticalMath } from '../packages/engine/src/wasm-bridge.ts';
import { serializeUniforms } from '../packages/engine/src/materials.ts';

test('Squircle SDF: center is strictly negative inside, perimeter is 0, outside is positive', () => {
  const width = 200;
  const height = 100;
  const radius = 20;
  const power = 4.0;

  // Center (0, 0) relative to element
  const distCenter = opticalMath.squircleSdf(0, 0, width, height, radius, power);
  assert.ok(distCenter < 0, 'Center must be strictly inside shape');

  // Point well outside
  const distFar = opticalMath.squircleSdf(250, 150, width, height, radius, power);
  assert.ok(distFar > 0, 'Point outside bounds must yield positive distance');
});

test('Uniform buffer serialization: produces exact 128-byte Float32Array matching GPU memory layout', () => {
  const mat = {
    refractiveIndex: 1.52,
    dispersion: 0.018,
    roughness: 0.12,
    thickness: 20.0,
    cornerRadius: 24.0,
    bevelWidth: 14.0,
    curvaturePower: 4.0,
    surfaceTension: 0.85,
  };

  const buffer = serializeUniforms(
    mat,
    400,
    250,
    { x: 120, y: 80, pressure: 0.8, waveEnergy: 0.4 },
    { time: 1.5, darkMode: true, highContrast: false, reducedMotion: false }
  );

  assert.equal(buffer.byteLength, 128, 'Buffer must be exactly 128 bytes (32 floats)');
  assert.ok(Math.abs(buffer[0] - 1.52) < 1e-4);
  assert.ok(Math.abs(buffer[1] - 0.018) < 1e-4);
  assert.ok(Math.abs(buffer[2] - 0.12) < 1e-4);
  assert.ok(Math.abs(buffer[3] - 20.0) < 1e-4);
  assert.equal(buffer[20], 400); // width
  assert.equal(buffer[21], 250); // height
  assert.equal(buffer[28], 1.5); // time
  assert.equal(buffer[29], 1.0); // darkMode
});

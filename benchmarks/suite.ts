// Microbenchmarks for Optical Math & Uniform Serialization

import { opticalMath } from '../packages/engine/src/wasm-bridge.ts';
import { serializeUniforms, MATERIAL_PRESETS } from '../packages/engine/src/materials.ts';

function benchmark(name: string, iterations: number, fn: () => void) {
  const start = performance.now();
  for (let i = 0; i < iterations; i++) {
    fn();
  }
  const end = performance.now();
  const totalMs = end - start;
  const opsPerSec = Math.round((iterations / totalMs) * 1000);
  console.log(`[Benchmark] ${name.padEnd(35)}: ${opsPerSec.toLocaleString()} ops/sec (${totalMs.toFixed(2)} ms for ${iterations.toLocaleString()} iterations)`);
}

console.log('--- Liquid Glass Engine Performance Benchmark Suite ---\n');

const inc: [number, number, number] = [0.3, 0.2, -0.93];
const norm: [number, number, number] = [0.05, 0.05, 0.99];

benchmark('Snell Vector Refraction', 1_000_000, () => {
  opticalMath.refract(inc, norm, 1.0 / 1.52);
});

benchmark('Fresnel Schlick Evaluator', 2_000_000, () => {
  opticalMath.fresnel(0.707, 0.042);
});

benchmark('Cauchy Dispersion Formula', 2_000_000, () => {
  opticalMath.dispersion(0.532);
});

benchmark('Squircle SDF Distance Calculation', 1_000_000, () => {
  opticalMath.squircleSdf(45.2, 32.1, 300, 180, 24, 4.0);
});

const preset = MATERIAL_PRESETS.button;
const pointer = { x: 150, y: 40, pressure: 0.7, waveEnergy: 0.5 };
const flags = { time: 10.5, darkMode: true, highContrast: false, reducedMotion: false };

benchmark('Uniform Buffer Pack (128-byte)', 500_000, () => {
  serializeUniforms(preset, 300, 80, pointer, flags);
});

console.log('\n--- Benchmarks Finished Successfully ---');

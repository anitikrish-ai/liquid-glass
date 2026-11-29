// Automated test suite for Material Presets and Engine state

import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIAL_PRESETS } from '../packages/engine/src/materials.ts';

test('Material Presets: all required presets exist with valid physical constants', () => {
  const presets = ['button', 'panel', 'navbar', 'toolbar', 'sidebar', 'dialog', 'liquid_lens'] as const;

  for (const preset of presets) {
    const config = MATERIAL_PRESETS[preset];
    assert.ok(config, `Preset ${preset} must be defined`);
    assert.ok(config.refractiveIndex! >= 1.0 && config.refractiveIndex! <= 2.0, 'Refractive index in physical range');
    assert.ok(config.roughness! >= 0.0 && config.roughness! <= 1.0, 'Roughness normalized');
    assert.ok(config.thickness! > 0, 'Thickness must be positive');
    assert.ok(config.cornerRadius! >= 0, 'Corner radius must be non-negative');
    assert.ok(config.bevelWidth! >= 0, 'Bevel width must be non-negative');
  }
});

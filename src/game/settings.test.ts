import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONTROLS_LAYOUT,
  DEFAULT_SETTINGS,
  GRAPHICS_PRESETS,
  sanitizeSettings,
} from './settings';
import { clampBotCount, computeTrainingAccuracy } from './trainingTypes';

test('sanitizeSettings returns defaults for invalid input', () => {
  const s = sanitizeSettings(null);
  assert.equal(s.sensitivity, DEFAULT_SETTINGS.sensitivity);
  assert.equal(s.graphicsQuality, 'medium');
  assert.equal(s.showFps, true);
  assert.deepEqual(s.controlsLayout.fire, DEFAULT_CONTROLS_LAYOUT.fire);
});

test('sanitizeSettings clamps out-of-range values safely', () => {
  const s = sanitizeSettings({
    sensitivity: 99,
    masterVolume: -2,
    sfxVolume: 4,
    musicVolume: 0.5,
    muted: true,
    graphicsQuality: 'ultra',
    showFps: false,
    controlsLayout: {
      fire: { x: 200, y: -50, scale: 5, opacity: 0.01 },
    },
  });
  assert.equal(s.sensitivity, 2.5);
  assert.equal(s.masterVolume, 0);
  assert.equal(s.sfxVolume, 1);
  assert.equal(s.musicVolume, 0.5);
  assert.equal(s.muted, true);
  assert.equal(s.graphicsQuality, 'medium');
  assert.equal(s.showFps, false);
  assert.equal(s.controlsLayout.fire.x, 94);
  assert.equal(s.controlsLayout.fire.y, 14);
  assert.equal(s.controlsLayout.fire.scale, 1.45);
  assert.equal(s.controlsLayout.fire.opacity, 0.25);
});

test('graphics presets increase quality monotonically from low to high', () => {
  assert.ok(GRAPHICS_PRESETS.low.dprCap < GRAPHICS_PRESETS.medium.dprCap);
  assert.ok(GRAPHICS_PRESETS.medium.dprCap < GRAPHICS_PRESETS.high.dprCap);
  assert.ok(GRAPHICS_PRESETS.low.cameraFar < GRAPHICS_PRESETS.medium.cameraFar);
  assert.ok(GRAPHICS_PRESETS.medium.cameraFar < GRAPHICS_PRESETS.high.cameraFar);
  assert.equal(GRAPHICS_PRESETS.low.shadows, false);
  assert.equal(GRAPHICS_PRESETS.high.shadows, true);
});

test('training helpers clamp bot count 1-10 and compute accuracy safely', () => {
  assert.equal(clampBotCount(0), 1);
  assert.equal(clampBotCount(15), 10);
  assert.equal(clampBotCount(5.8), 6);
  assert.equal(computeTrainingAccuracy(0, 0), 0);
  assert.equal(computeTrainingAccuracy(20, 11), 55);
});

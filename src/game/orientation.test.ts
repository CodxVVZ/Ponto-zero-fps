import test from 'node:test';
import assert from 'node:assert/strict';
import { computeResponsiveFov, isPortraitViewport, requestLandscapeFullscreen } from './orientation';

test('isPortraitViewport detects portrait vs landscape reliably', () => {
  assert.equal(isPortraitViewport(390, 844), true);
  assert.equal(isPortraitViewport(844, 390), false);
  assert.equal(isPortraitViewport(1440, 900), false);
  assert.equal(isPortraitViewport(800, 800), false);
});

test('computeResponsiveFov adapts cleanly across ultrawide, standard, and portrait', () => {
  assert.equal(computeResponsiveFov(2400, 1080), 68);
  assert.equal(computeResponsiveFov(1440, 900), 72);
  assert.equal(computeResponsiveFov(844, 390), 68);
  assert.equal(computeResponsiveFov(1024, 900), 78);
  assert.equal(computeResponsiveFov(390, 844), 86);
});

test('requestLandscapeFullscreen never throws when browser APIs are missing', async () => {
  const result = await requestLandscapeFullscreen();
  assert.equal(typeof result.fullscreen, 'boolean');
  assert.equal(typeof result.locked, 'boolean');
});

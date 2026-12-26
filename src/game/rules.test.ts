import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDamage,
  calculateAccuracy,
  computeShotDamage,
  createWeaponState,
  evaluateRoundOutcome,
  formatTime,
  startReload,
  tickWeapon,
  tryFireWeapon,
} from './rules';
import { CARBINE_CONFIG } from './types';

test('weapon fires, decrements ammo, and enforces cooldown', () => {
  const state = createWeaponState(CARBINE_CONFIG);
  assert.equal(tryFireWeapon(state, CARBINE_CONFIG), 'fired');
  assert.equal(state.ammo, CARBINE_CONFIG.magazineSize - 1);
  assert.equal(tryFireWeapon(state, CARBINE_CONFIG), 'cooldown');

  tickWeapon(state, CARBINE_CONFIG, CARBINE_CONFIG.fireInterval + 0.01);
  assert.equal(tryFireWeapon(state, CARBINE_CONFIG), 'fired');
  assert.equal(state.shotsFired, 2);
});

test('weapon reloads properly from reserve ammo', () => {
  const state = createWeaponState(CARBINE_CONFIG);
  state.ammo = 0;
  state.reserve = 10;

  assert.equal(tryFireWeapon(state, CARBINE_CONFIG), 'empty');
  assert.equal(startReload(state, CARBINE_CONFIG), true);
  assert.equal(tryFireWeapon(state, CARBINE_CONFIG), 'reloading');

  const finishedEarly = tickWeapon(state, CARBINE_CONFIG, CARBINE_CONFIG.reloadDuration * 0.5);
  assert.equal(finishedEarly, false);

  const finishedNow = tickWeapon(state, CARBINE_CONFIG, CARBINE_CONFIG.reloadDuration * 0.6);
  assert.equal(finishedNow, true);
  assert.equal(state.ammo, 10);
  assert.equal(state.reserve, 0);
  assert.equal(startReload(state, CARBINE_CONFIG), false);
});

test('damage, headshots, and round outcome transitions', () => {
  assert.ok(computeShotDamage(CARBINE_CONFIG, true) > computeShotDamage(CARBINE_CONFIG, false));
  const hit1 = applyDamage(50, 30);
  assert.equal(hit1.hp, 20);
  assert.equal(hit1.defeated, false);

  const hit2 = applyDamage(hit1.hp, 62);
  assert.equal(hit2.hp, 0);
  assert.equal(hit2.defeated, true);

  assert.equal(evaluateRoundOutcome(100, 2), 'none');
  assert.equal(evaluateRoundOutcome(100, 0), 'victory');
  assert.equal(evaluateRoundOutcome(0, 1), 'defeat');
  assert.equal(evaluateRoundOutcome(0, 0), 'defeat');
});

test('accuracy and timer formatting', () => {
  assert.equal(calculateAccuracy(0, 0), 0);
  assert.equal(calculateAccuracy(20, 9), 45);
  assert.equal(formatTime(75.34), '1:15.3');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeZoneDamage,
  createWeaponState,
  startReload,
  tickWeaponDetailed,
  tryFireWeapon,
} from './rules';
import { getWeaponsByCategory, WEAPON_LIST, WEAPONS } from './weapons';

test('arsenal defines all 8 weapons across the 5 categories', () => {
  assert.equal(WEAPON_LIST.length, 8);
  assert.equal(getWeaponsByCategory('rifle').length, 2);
  assert.equal(getWeaponsByCategory('sniper').length, 1);
  assert.equal(getWeaponsByCategory('pistol').length, 3);
  assert.equal(getWeaponsByCategory('smg').length, 1);
  assert.equal(getWeaponsByCategory('shotgun').length, 1);
});

test('headshots deal more damage than body shots, and legs deal less', () => {
  for (const w of WEAPON_LIST) {
    const head = computeZoneDamage(w, 'head', 8);
    const body = computeZoneDamage(w, 'body', 8);
    const legs = computeZoneDamage(w, 'legs', 8);
    assert.ok(head > body, `${w.id} head (${head}) should exceed body (${body})`);
    assert.ok(legs < body, `${w.id} legs (${legs}) should be lower than body (${body})`);
  }
});

test('sniper kills any bot in one shot to body or head and has 2 zoom levels', () => {
  const s = WEAPONS.sniper;
  assert.equal(s.zoomLevels.length, 2);
  assert.equal(s.fireMode, 'bolt');
  assert.ok(computeZoneDamage(s, 'body', 40) >= 135);
  assert.ok(computeZoneDamage(s, 'head', 40) >= 250);
});

test('ak hits harder with stronger recoil than m4, while m4 is more accurate', () => {
  assert.ok(WEAPONS.ak.damage > WEAPONS.m4.damage);
  assert.ok(WEAPONS.ak.recoilPitch > WEAPONS.m4.recoilPitch);
  assert.ok(WEAPONS.m4.spreadBase < WEAPONS.ak.spreadBase);
  assert.equal(WEAPONS.pistol_std.magazineSize, 12);
  assert.equal(WEAPONS.pistol_heavy.magazineSize, 7);
  assert.equal(WEAPONS.pistol_auto.magazineSize, 18);
});

test('shotgun fires 8 pellets, falls off strongly at range, and reloads shell by shell', () => {
  const sg = WEAPONS.shotgun;
  assert.equal(sg.pellets, 8);
  assert.equal(sg.reloadMode, 'shell');
  assert.ok(computeZoneDamage(sg, 'body', 3) > computeZoneDamage(sg, 'body', 24) * 2.5);

  const state = createWeaponState(sg);
  state.ammo = 5;
  assert.equal(startReload(state, sg), true);

  assert.equal(tickWeaponDetailed(state, sg, sg.reloadDuration + 0.01), 'shell');
  assert.equal(state.ammo, 6);
  assert.equal(state.isReloading, true);

  // Shooting interrupts shell reload if shells are loaded
  assert.equal(tryFireWeapon(state, sg), 'fired');
  assert.equal(state.isReloading, false);
  assert.equal(state.ammo, 5);
});

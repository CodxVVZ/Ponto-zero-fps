import assert from 'node:assert/strict';
import test from 'node:test';
import { CRATE_LIST, CRATES, getDuplicateRefund, rollRarity } from './crates.ts';
import {
  computeTrainingCoinReward,
  createInitialEconomyState,
  equipSkinOnState,
  openCrateOnState,
  sanitizeEconomyState,
  STARTING_COINS,
} from './economy.ts';
import { getSkinsForWeapon, SKIN_LIST } from './skins.ts';
import { WEAPON_LIST } from './weapons.ts';

test('every weapon has default plus 4 rarity skins (40 total)', () => {
  assert.equal(WEAPON_LIST.length, 8);
  assert.equal(SKIN_LIST.length, 40);
  for (const w of WEAPON_LIST) {
    const skins = getSkinsForWeapon(w.id);
    assert.equal(skins.length, 5);
    assert.deepEqual(
      skins.map((s) => s.rarity),
      ['default', 'common', 'rare', 'epic', 'legendary'],
    );
  }
});

test('crates have exact prices, 100% chance sums, and Elite has 0% common', () => {
  assert.equal(CRATE_LIST.length, 3);
  assert.equal(CRATES.basic.price, 100);
  assert.equal(CRATES.tactical.price, 250);
  assert.equal(CRATES.elite.price, 600);
  assert.equal(CRATES.elite.chances.common, 0);

  for (const c of CRATE_LIST) {
    const sum = c.chances.common + c.chances.rare + c.chances.epic + c.chances.legendary;
    assert.equal(sum, 100);
  }

  assert.equal(getDuplicateRefund('common'), 25);
  assert.equal(getDuplicateRefund('rare'), 60);
  assert.equal(getDuplicateRefund('epic'), 150);
  assert.equal(getDuplicateRefund('legendary'), 400);
});

test('rollRarity respects crate weight boundaries', () => {
  assert.equal(rollRarity(CRATES.basic, () => 0.0), 'common');
  assert.equal(rollRarity(CRATES.basic, () => 0.699), 'common');
  assert.equal(rollRarity(CRATES.basic, () => 0.7), 'rare');
  assert.equal(rollRarity(CRATES.basic, () => 0.929), 'rare');
  assert.equal(rollRarity(CRATES.basic, () => 0.93), 'epic');
  assert.equal(rollRarity(CRATES.basic, () => 0.995), 'legendary');

  assert.equal(rollRarity(CRATES.elite, () => 0.0), 'rare');
  assert.equal(rollRarity(CRATES.elite, () => 0.55), 'epic');
  assert.equal(rollRarity(CRATES.elite, () => 0.88), 'legendary');
});

test('initial economy starts with 500 coins and handles crate unlock & duplicate refund', () => {
  const init = createInitialEconomyState();
  assert.equal(init.coins, STARTING_COINS);
  assert.equal(init.coins, 500);
  assert.equal(init.unlockedSkinIds.length, 8);

  // Cannot afford elite crate with 500 coins
  assert.equal(openCrateOnState(init, 'elite', () => 0.1), null);

  // Open basic crate (100 coins) with deterministic roll -> new skin
  const first = openCrateOnState(init, 'basic', () => 0.0);
  assert.ok(first);
  assert.equal(first.isDuplicate, false);
  assert.equal(first.refundCoins, 0);
  assert.equal(first.nextState.coins, 400);
  assert.equal(first.nextState.unlockedSkinIds.length, 9);

  // Same deterministic roll again -> duplicate refund (25 coins for common)
  const second = openCrateOnState(first.nextState, 'basic', () => 0.0);
  assert.ok(second);
  assert.equal(second.isDuplicate, true);
  assert.equal(second.refundCoins, 25);
  assert.equal(second.nextState.coins, 325);
  assert.equal(second.nextState.unlockedSkinIds.length, 9);

  // Equip unlocked skin works; locked skin is rejected and preserves current selection
  const equipped = equipSkinOnState(first.nextState, first.drop.weaponId, first.drop.id);
  assert.equal(equipped.equippedSkins[first.drop.weaponId], first.drop.id);
  const blocked = equipSkinOnState(equipped, 'ak', 'ak_legendary');
  assert.equal(blocked.equippedSkins.ak, first.drop.id);
});

test('training coin rewards pay less for idle or immortal bots', () => {
  assert.equal(
    computeTrainingCoinReward({ eliminated: true, headshot: false, behavior: 'walk', immortalBots: false }),
    5,
  );
  assert.equal(
    computeTrainingCoinReward({ eliminated: true, headshot: true, behavior: 'run', immortalBots: false }),
    8,
  );
  assert.ok(
    computeTrainingCoinReward({ eliminated: true, headshot: true, behavior: 'idle', immortalBots: false }) <
      computeTrainingCoinReward({ eliminated: true, headshot: true, behavior: 'walk', immortalBots: false }),
  );
  assert.ok(
    computeTrainingCoinReward({ eliminated: false, headshot: true, behavior: 'walk', immortalBots: true }) <
      computeTrainingCoinReward({ eliminated: true, headshot: true, behavior: 'walk', immortalBots: false }),
  );
});

test('sanitizeEconomyState recovers safely from malformed data', () => {
  const safe = sanitizeEconomyState({
    coins: -50,
    unlockedSkinIds: ['ak_legendary', 'fake_skin'],
    equippedSkins: { ak: 'ak_legendary', m4: 'm4_legendary' },
  });
  assert.equal(safe.coins, 500);
  assert.ok(safe.unlockedSkinIds.includes('ak_default'));
  assert.ok(safe.unlockedSkinIds.includes('ak_legendary'));
  assert.ok(!safe.unlockedSkinIds.includes('fake_skin'));
  assert.equal(safe.equippedSkins.ak, 'ak_legendary');
  assert.equal(safe.equippedSkins.m4, 'm4_default');
});

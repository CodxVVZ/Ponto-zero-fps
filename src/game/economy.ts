import { CRATES, CrateId, getDuplicateRefund, rollCrateDrop } from './crates';
import { DropRarity, makeDefaultSkinId, SKINS_BY_ID, SkinDef } from './skins';
import { TrainingBehavior } from './trainingTypes';
import { WEAPON_LIST, WeaponId } from './weapons';

export const STARTING_COINS = 500;
export const ECONOMY_STORAGE_KEY = 'ponto_zero_economy_v1';

export interface EconomyState {
  coins: number;
  unlockedSkinIds: string[];
  equippedSkins: Record<WeaponId, string>;
}

export interface CrateOpenResult {
  nextState: EconomyState;
  drop: SkinDef;
  isDuplicate: boolean;
  refundCoins: number;
}

export function createDefaultEquippedSkins(): Record<WeaponId, string> {
  const equipped = {} as Record<WeaponId, string>;
  for (const w of WEAPON_LIST) {
    equipped[w.id] = makeDefaultSkinId(w.id);
  }
  return equipped;
}

export function createInitialEconomyState(): EconomyState {
  return {
    coins: STARTING_COINS,
    unlockedSkinIds: WEAPON_LIST.map((w) => makeDefaultSkinId(w.id)),
    equippedSkins: createDefaultEquippedSkins(),
  };
}

export function sanitizeEconomyState(raw: unknown): EconomyState {
  const base = createInitialEconomyState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<EconomyState>;

  const coins =
    typeof obj.coins === 'number' && Number.isFinite(obj.coins) && obj.coins >= 0
      ? Math.floor(obj.coins)
      : STARTING_COINS;

  const unlockedSet = new Set<string>(base.unlockedSkinIds);
  if (Array.isArray(obj.unlockedSkinIds)) {
    for (const id of obj.unlockedSkinIds) {
      if (typeof id === 'string' && SKINS_BY_ID[id]) {
        unlockedSet.add(id);
      }
    }
  }

  const equipped = createDefaultEquippedSkins();
  if (obj.equippedSkins && typeof obj.equippedSkins === 'object') {
    for (const w of WEAPON_LIST) {
      const candidate = (obj.equippedSkins as Record<string, unknown>)[w.id];
      if (
        typeof candidate === 'string' &&
        SKINS_BY_ID[candidate] &&
        SKINS_BY_ID[candidate].weaponId === w.id &&
        unlockedSet.has(candidate)
      ) {
        equipped[w.id] = candidate;
      }
    }
  }

  return {
    coins,
    unlockedSkinIds: Array.from(unlockedSet),
    equippedSkins: equipped,
  };
}

export function loadEconomyState(): EconomyState {
  if (typeof window === 'undefined') return createInitialEconomyState();
  try {
    const raw = window.localStorage.getItem(ECONOMY_STORAGE_KEY);
    if (!raw) return createInitialEconomyState();
    return sanitizeEconomyState(JSON.parse(raw));
  } catch {
    return createInitialEconomyState();
  }
}

export function saveEconomyState(state: EconomyState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      ECONOMY_STORAGE_KEY,
      JSON.stringify(sanitizeEconomyState(state)),
    );
  } catch {
    // ignore storage quota errors
  }
}

export function isSkinUnlocked(state: EconomyState, skinId: string): boolean {
  return state.unlockedSkinIds.includes(skinId);
}

export function equipSkinOnState(
  state: EconomyState,
  weaponId: WeaponId,
  skinId: string,
): EconomyState {
  const skin = SKINS_BY_ID[skinId];
  if (!skin || skin.weaponId !== weaponId) return state;
  if (!isSkinUnlocked(state, skinId)) return state;
  return {
    ...state,
    equippedSkins: {
      ...state.equippedSkins,
      [weaponId]: skinId,
    },
  };
}

export function openCrateOnState(
  state: EconomyState,
  crateId: CrateId,
  rng: () => number = Math.random,
): CrateOpenResult | null {
  const crate = CRATES[crateId];
  if (!crate || state.coins < crate.price) return null;

  const drop = rollCrateDrop(crate, rng);
  const alreadyOwned = isSkinUnlocked(state, drop.id);
  const refundCoins = alreadyOwned
    ? getDuplicateRefund(drop.rarity as DropRarity)
    : 0;

  const nextUnlocked = alreadyOwned
    ? state.unlockedSkinIds
    : [...state.unlockedSkinIds, drop.id];

  return {
    nextState: {
      coins: state.coins - crate.price + refundCoins,
      unlockedSkinIds: nextUnlocked,
      equippedSkins: { ...state.equippedSkins },
    },
    drop,
    isDuplicate: alreadyOwned,
    refundCoins,
  };
}

/**
 * Computes coin reward earned in Training mode.
 * - Active mortal bots: 5 per kill + 3 extra on headshot kill (8 total).
 * - Idle mortal bots: reduced to 2 per kill + 1 extra on headshot kill (3 total).
 * - Immortal bots: cannot be killed, so awards 1 reduced coin on a headshot hit (once per trigger pull).
 */
export function computeTrainingCoinReward(opts: {
  eliminated: boolean;
  headshot: boolean;
  behavior: TrainingBehavior;
  immortalBots: boolean;
}): number {
  if (opts.immortalBots) {
    return opts.headshot ? 1 : 0;
  }
  if (!opts.eliminated) return 0;
  if (opts.behavior === 'idle') {
    return 2 + (opts.headshot ? 1 : 0);
  }
  return 5 + (opts.headshot ? 3 : 0);
}

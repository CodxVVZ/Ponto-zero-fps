import {
  DROP_RARITIES,
  DropRarity,
  getSkinsByRarity,
  RARITY_META,
  SkinDef,
} from './skins';

export type CrateId = 'basic' | 'tactical' | 'elite';

export interface CrateDef {
  id: CrateId;
  name: string;
  price: number;
  accent: string;
  border: string;
  bgGradient: string;
  desc: string;
  /** Exact percentage chances summing to 100 */
  chances: Record<DropRarity, number>;
}

export const DUPLICATE_REFUNDS: Record<DropRarity, number> = {
  common: RARITY_META.common.refundCoins,
  rare: RARITY_META.rare.refundCoins,
  epic: RARITY_META.epic.refundCoins,
  legendary: RARITY_META.legendary.refundCoins,
};

export const CRATES: Record<CrateId, CrateDef> = {
  basic: {
    id: 'basic',
    name: 'Básica',
    price: 100,
    accent: '#94a3b8',
    border: '#64748b',
    bgGradient: 'linear-gradient(160deg, rgba(58,69,80,0.95) 0%, rgba(22,29,37,0.96) 100%)',
    desc: 'Ótima para iniciar a coleção.',
    chances: {
      common: 70,
      rare: 23,
      epic: 6,
      legendary: 1,
    },
  },
  tactical: {
    id: 'tactical',
    name: 'Tática',
    price: 250,
    accent: '#60a5fa',
    border: '#3b82f6',
    bgGradient: 'linear-gradient(160deg, rgba(24,52,98,0.95) 0%, rgba(16,24,38,0.96) 100%)',
    desc: 'Equilíbrio entre Raras e Épicas.',
    chances: {
      common: 40,
      rare: 40,
      epic: 16,
      legendary: 4,
    },
  },
  elite: {
    id: 'elite',
    name: 'Elite',
    price: 600,
    accent: '#f5b82e',
    border: '#eab308',
    bgGradient: 'linear-gradient(160deg, rgba(78,48,14,0.96) 0%, rgba(28,18,40,0.96) 100%)',
    desc: 'Sem skins Comuns. Alta chance Lendária.',
    chances: {
      common: 0,
      rare: 55,
      epic: 33,
      legendary: 12,
    },
  },
};

export const CRATE_LIST: CrateDef[] = [CRATES.basic, CRATES.tactical, CRATES.elite];

export function rollRarity(crate: CrateDef, rng: () => number = Math.random): DropRarity {
  const roll = rng() * 100;
  let accum = 0;
  for (const r of DROP_RARITIES) {
    accum += crate.chances[r];
    if (roll < accum) return r;
  }
  return 'legendary';
}

export function rollCrateDrop(crate: CrateDef, rng: () => number = Math.random): SkinDef {
  const rarity = rollRarity(crate, rng);
  const pool = getSkinsByRarity(rarity);
  const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return pool[idx];
}

export function getDuplicateRefund(rarity: DropRarity): number {
  return DUPLICATE_REFUNDS[rarity];
}

export function buildRouletteStrip(
  crate: CrateDef,
  winner: SkinDef,
  totalItems = 42,
  winnerIndex = 32,
  rng: () => number = Math.random,
): SkinDef[] {
  const strip: SkinDef[] = [];
  for (let i = 0; i < totalItems; i++) {
    if (i === winnerIndex) {
      strip.push(winner);
    } else {
      strip.push(rollCrateDrop(crate, rng));
    }
  }
  return strip;
}

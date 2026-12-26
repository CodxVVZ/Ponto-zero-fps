import * as THREE from 'three';
import { WEAPON_LIST, WeaponId } from './weapons';

export type SkinRarity = 'default' | 'common' | 'rare' | 'epic' | 'legendary';
export type DropRarity = Exclude<SkinRarity, 'default'>;

export interface RarityMeta {
  id: SkinRarity;
  label: string;
  color: string;
  glow: string;
  bgTint: string;
  border: string;
  refundCoins: number;
  roughness: number;
  metalness: number;
  emissiveHex: number;
  emissiveIntensity: number;
}

export const RARITY_ORDER: SkinRarity[] = ['default', 'common', 'rare', 'epic', 'legendary'];
export const DROP_RARITIES: DropRarity[] = ['common', 'rare', 'epic', 'legendary'];

export const RARITY_META: Record<SkinRarity, RarityMeta> = {
  default: {
    id: 'default',
    label: 'Padrão',
    color: '#9aa7b4',
    glow: 'rgba(154,167,180,0.2)',
    bgTint: 'rgba(26,34,43,0.92)',
    border: 'rgba(255,255,255,0.2)',
    refundCoins: 0,
    roughness: 0.65,
    metalness: 0.25,
    emissiveHex: 0x000000,
    emissiveIntensity: 0,
  },
  common: {
    id: 'common',
    label: 'Comum',
    color: '#a3b1be',
    glow: 'rgba(163,177,190,0.35)',
    bgTint: 'rgba(42,50,58,0.94)',
    border: '#94a3b8',
    refundCoins: 25,
    roughness: 0.68,
    metalness: 0.3,
    emissiveHex: 0x101418,
    emissiveIntensity: 0.04,
  },
  rare: {
    id: 'rare',
    label: 'Rara',
    color: '#3b82f6',
    glow: 'rgba(59,130,246,0.45)',
    bgTint: 'rgba(19,38,72,0.94)',
    border: '#60a5fa',
    refundCoins: 60,
    roughness: 0.44,
    metalness: 0.56,
    emissiveHex: 0x1d4ed8,
    emissiveIntensity: 0.14,
  },
  epic: {
    id: 'epic',
    label: 'Épica',
    color: '#a855f7',
    glow: 'rgba(168,85,247,0.52)',
    bgTint: 'rgba(46,20,74,0.94)',
    border: '#c084fc',
    refundCoins: 150,
    roughness: 0.32,
    metalness: 0.68,
    emissiveHex: 0x7e22ce,
    emissiveIntensity: 0.22,
  },
  legendary: {
    id: 'legendary',
    label: 'Lendária',
    color: '#f5b82e',
    glow: 'rgba(245,184,46,0.62)',
    bgTint: 'rgba(62,43,12,0.95)',
    border: '#fcd34d',
    refundCoins: 400,
    roughness: 0.2,
    metalness: 0.88,
    emissiveHex: 0xd97706,
    emissiveIntensity: 0.26,
  },
};

export interface SkinDef {
  id: string;
  weaponId: WeaponId;
  rarity: SkinRarity;
  name: string;
  swatchPrimary: string;
  swatchSecondary: string;
  swatchAccent: string;
  /** Seed used to make each weapon's pattern subtly original */
  seed: number;
}

const SKIN_NAMES_BY_WEAPON: Record<
  WeaponId,
  Record<Exclude<SkinRarity, 'default'>, string>
> = {
  ak: {
    common: 'Aço Urbano',
    rare: 'Maré Cobalto',
    epic: 'Pulso Violeta',
    legendary: 'Imperador Dourado',
  },
  m4: {
    common: 'Grafite Tático',
    rare: 'Glacial Azul',
    epic: 'Espectro Neon',
    legendary: 'Coroa Solar',
  },
  sniper: {
    common: 'Nevoeiro Cinza',
    rare: 'Horizonte Safira',
    epic: 'Vórtice Arcano',
    legendary: 'Fênix de Ouro',
  },
  pistol_std: {
    common: 'Ardósia FOS',
    rare: 'Tempestade Azul',
    epic: 'Nébula Púrpura',
    legendary: 'Relíquia Real',
  },
  pistol_heavy: {
    common: 'Ferro Forjado',
    rare: 'Aço Ártico',
    epic: 'Fúria Ametista',
    legendary: 'Soberano Áureo',
  },
  pistol_auto: {
    common: 'Concreto 18',
    rare: 'Circuito Ciano',
    epic: 'Hipervioleta',
    legendary: 'Tormenta Dourada',
  },
  smg: {
    common: 'Chumbo Rápido',
    rare: 'Turbo Safira',
    epic: 'Raio Orquídea',
    legendary: 'Midas Tático',
  },
  shotgun: {
    common: 'Cinza de Choque',
    rare: 'Lobo Polar',
    epic: 'Eclipse Roxo',
    legendary: 'Dragão Dourado',
  },
};

const PALETTES: Record<
  SkinRarity,
  { p: string; s: string; a: string }
> = {
  default: { p: '#4a5562', s: '#2b323b', a: '#8c96a1' },
  common: { p: '#707b87', s: '#4c555f', a: '#b0bac4' },
  rare: { p: '#1f5bbf', s: '#0f2f69', a: '#60c3ff' },
  epic: { p: '#7a25c4', s: '#2e104d', a: '#e879f9' },
  legendary: { p: '#d99a1e', s: '#241a0d', a: '#fff0a8' },
};

export function makeDefaultSkinId(weaponId: WeaponId): string {
  return `${weaponId}_default`;
}

export function buildAllSkins(): SkinDef[] {
  const result: SkinDef[] = [];
  WEAPON_LIST.forEach((weapon, wi) => {
    RARITY_ORDER.forEach((rarity, ri) => {
      const pal = PALETTES[rarity];
      result.push({
        id: `${weapon.id}_${rarity}`,
        weaponId: weapon.id,
        rarity,
        name:
          rarity === 'default'
            ? 'Padrão'
            : SKIN_NAMES_BY_WEAPON[weapon.id][rarity],
        swatchPrimary: pal.p,
        swatchSecondary: pal.s,
        swatchAccent: pal.a,
        seed: (wi + 1) * 37 + (ri + 1) * 13,
      });
    });
  });
  return result;
}

export const SKIN_LIST: SkinDef[] = buildAllSkins();

export const SKINS_BY_ID: Record<string, SkinDef> = Object.fromEntries(
  SKIN_LIST.map((s) => [s.id, s]),
);

export function getSkinsForWeapon(weaponId: WeaponId): SkinDef[] {
  return SKIN_LIST.filter((s) => s.weaponId === weaponId);
}

export function getSkinsByRarity(rarity: DropRarity): SkinDef[] {
  return SKIN_LIST.filter((s) => s.rarity === rarity);
}

export function getSkinDef(skinId: string | undefined, weaponId: WeaponId): SkinDef {
  if (skinId && SKINS_BY_ID[skinId] && SKINS_BY_ID[skinId].weaponId === weaponId) {
    return SKINS_BY_ID[skinId];
  }
  return SKINS_BY_ID[makeDefaultSkinId(weaponId)];
}

/** Deterministic pseudo-random helper so CanvasTextures are reproducible */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Persistent texture cache — each CanvasTexture is created once and reused everywhere.
const skinTextureCache = new Map<string, THREE.CanvasTexture>();

export function getCachedSkinTexture(skin: SkinDef): THREE.CanvasTexture | null {
  if (skin.rarity === 'default') return null;
  const cached = skinTextureCache.get(skin.id);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;

  const size = skin.rarity === 'legendary' ? 512 : skin.rarity === 'epic' ? 384 : 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rand = mulberry32(skin.seed);

  if (skin.rarity === 'common') {
    // Matte brushed tactical slate with diagonal stripes & seam rivets
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#788490');
    grad.addColorStop(0.5, '#59636e');
    grad.addColorStop(1, '#464f59');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle brushed grain
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(0, Math.floor(rand() * size), size, 1);
    }

    // Diagonal tactical bands
    ctx.save();
    ctx.fillStyle = 'rgba(210, 218, 226, 0.16)';
    for (let x = -size; x < size * 2; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x - 64, size);
      ctx.lineTo(x - 88, size);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Panel seam line + rivets
    ctx.strokeStyle = 'rgba(20,25,30,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, size - 20, size - 20);
    ctx.fillStyle = 'rgba(215,222,230,0.4)';
    [18, size - 18].forEach((px) => {
      [18, size / 2, size - 18].forEach((py) => {
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  } else if (skin.rarity === 'rare') {
    // Cobalt metallic anodized base + digital camo blocks + cyan technical lines
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#1e4ea8');
    grad.addColorStop(0.5, '#133475');
    grad.addColorStop(1, '#0b1e47');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const blocks = ['#2f7cf6', '#60a5fa', '#0e285a', '#38bdf8'];
    for (let i = 0; i < 42; i++) {
      const bw = 16 + Math.floor(rand() * 44);
      const bh = 12 + Math.floor(rand() * 28);
      const bx = Math.floor(rand() * size);
      const by = Math.floor(rand() * size);
      ctx.fillStyle = blocks[Math.floor(rand() * blocks.length)];
      ctx.globalAlpha = 0.25 + rand() * 0.35;
      ctx.fillRect(bx, by, bw, bh);
    }
    ctx.globalAlpha = 1;

    // Crisp racing/circuit stripes
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.28);
    ctx.lineTo(size * 0.55, size * 0.28);
    ctx.lineTo(size * 0.72, size * 0.45);
    ctx.lineTo(size, size * 0.45);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(224,242,254,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.72);
    ctx.lineTo(size * 0.35, size * 0.72);
    ctx.lineTo(size * 0.48, size * 0.58);
    ctx.lineTo(size, size * 0.58);
    ctx.stroke();

    // Brushed metallic sheen dots
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = 'rgba(186,230,253,0.12)';
      ctx.fillRect(rand() * size, rand() * size, 6, 1.2);
    }
  } else if (skin.rarity === 'epic') {
    // Deep violet obsidian + honeycomb grid + glowing magenta/purple chevrons
    const grad = ctx.createRadialGradient(
      size * 0.35,
      size * 0.35,
      size * 0.05,
      size * 0.5,
      size * 0.5,
      size * 0.78,
    );
    grad.addColorStop(0, '#a855f7');
    grad.addColorStop(0.45, '#581c87');
    grad.addColorStop(1, '#1e0b36');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle hexagonal honeycomb overlay
    const step = 36;
    ctx.strokeStyle = 'rgba(216, 180, 254, 0.22)';
    ctx.lineWidth = 1.5;
    for (let y = -step; y < size + step; y += step * 0.86) {
      const offsetX = Math.floor(y / (step * 0.86)) % 2 === 0 ? 0 : step * 0.5;
      for (let x = -step; x < size + step; x += step) {
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k + Math.PI / 6;
          const hx = x + offsetX + Math.cos(ang) * (step * 0.45);
          const hy = y + Math.sin(ang) * (step * 0.45);
          if (k === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }

    // Glowing diagonal energy chevrons
    for (let i = 0; i < 6; i++) {
      const y = (i / 5) * size;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(240, 171, 252, 0.82)' : 'rgba(94, 234, 212, 0.5)';
      ctx.lineWidth = i % 2 === 0 ? 5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(0, y + 40);
      ctx.lineTo(size * 0.5, y - 24);
      ctx.lineTo(size, y + 40);
      ctx.stroke();
    }

    // Sparkle flecks
    for (let i = 0; i < 95; i++) {
      const sx = rand() * size;
      const sy = rand() * size;
      const r = 1 + rand() * 2.5;
      ctx.fillStyle = rand() > 0.3 ? 'rgba(250, 232, 255, 0.6)' : 'rgba(94, 242, 214, 0.55)';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // LEGENDARY: Hammered obsidian carbon + rich gold metallic plates + geometric filigree + bright highlights
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#ffe07a');
    grad.addColorStop(0.24, '#d99614');
    grad.addColorStop(0.5, '#1f1810');
    grad.addColorStop(0.76, '#c78312');
    grad.addColorStop(1, '#fff3b0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Carbon-weave band through the middle
    ctx.save();
    ctx.fillStyle = 'rgba(18, 13, 8, 0.82)';
    ctx.beginPath();
    ctx.moveTo(0, size * 0.2);
    ctx.lineTo(size, size * 0.36);
    ctx.lineTo(size, size * 0.78);
    ctx.lineTo(0, size * 0.62);
    ctx.closePath();
    ctx.fill();

    // Fine carbon crosshatch inside band
    ctx.clip();
    for (let y = 0; y < size; y += 12) {
      for (let x = 0; x < size; x += 12) {
        ctx.fillStyle = ((x + y) / 12) % 2 === 0 ? 'rgba(255,215,100,0.08)' : 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, y, 6, 6);
      }
    }
    ctx.restore();

    // Ornate golden geometric filigree chevrons
    ctx.strokeStyle = '#fcd34d';
    ctx.lineWidth = 6;
    for (let i = -1; i < 4; i++) {
      const y = i * (size * 0.28) + 20;
      ctx.beginPath();
      ctx.moveTo(0, y + 48);
      ctx.lineTo(size * 0.5, y - 34);
      ctx.lineTo(size, y + 48);
      ctx.stroke();

      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y + 48);
      ctx.lineTo(size * 0.5, y - 34);
      ctx.lineTo(size, y + 48);
      ctx.stroke();
      ctx.strokeStyle = '#fcd34d';
      ctx.lineWidth = 6;
    }

    // Golden border frame + crimson/amber diamond accents
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, size - 20, size - 20);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3;
    ctx.strokeRect(22, 22, size - 44, size - 44);

    const drawDiamond = (cx: number, cy: number, r: number, fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.72, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r * 0.72, cy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 2;
      ctx.stroke();
    };

    drawDiamond(size * 0.5, size * 0.5, 28, '#dc2626');
    drawDiamond(size * 0.2, size * 0.44, 14, '#fef08a');
    drawDiamond(size * 0.8, size * 0.54, 14, '#fef08a');

    // Sunburst metallic gleam streaks
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = 'rgba(255, 248, 200, 0.24)';
      const gx = rand() * size;
      const gy = rand() * size;
      ctx.fillRect(gx, gy, 14 + rand() * 24, 1.5);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.2, 1.2);
  texture.needsUpdate = true;

  skinTextureCache.set(skin.id, texture);
  return texture;
}

export function getSkinSwatchBackground(rarity: SkinRarity): string {
  switch (rarity) {
    case 'common':
      return 'linear-gradient(135deg, #788490 0%, #4b5563 60%, #94a3b8 100%)';
    case 'rare':
      return 'linear-gradient(135deg, #2563eb 0%, #0e285a 55%, #38bdf8 100%)';
    case 'epic':
      return 'linear-gradient(135deg, #9333ea 0%, #2e104d 52%, #e879f9 100%)';
    case 'legendary':
      return 'linear-gradient(135deg, #fde68a 0%, #d97706 38%, #1f1810 62%, #facc15 100%)';
    default:
      return 'linear-gradient(135deg, #525d69 0%, #252c34 100%)';
  }
}

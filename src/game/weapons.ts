export type WeaponCategory = 'rifle' | 'sniper' | 'pistol' | 'smg' | 'shotgun';

export type WeaponSlot = 'primary' | 'secondary';

export type WeaponId =
  | 'ak'
  | 'm4'
  | 'sniper'
  | 'pistol_std'
  | 'pistol_heavy'
  | 'pistol_auto'
  | 'smg'
  | 'shotgun';

export type FireMode = 'auto' | 'semi' | 'bolt';

export type ReloadMode = 'mag' | 'shell';

export type HitZone = 'head' | 'body' | 'legs';

export interface WeaponBars {
  damage: number;
  fireRate: number;
  accuracy: number;
  recoil: number; // higher bar = MORE recoil shown clearly
  range: number;
  mobility: number;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  category: WeaponCategory;
  categoryLabel: string;
  slot: WeaponSlot;
  desc: string;
  /** Base torso damage (at optimal range) */
  damage: number;
  /** Damage multiplier on headshot */
  headMultiplier: number;
  /** Damage multiplier on leg shots */
  legMultiplier: number;
  /** Rounds per minute */
  fireRateRpm: number;
  /** Delay between shots in seconds */
  fireInterval: number;
  fireMode: FireMode;
  magazineSize: number;
  reserveStart: number;
  /** Seconds per full mag reload (or per single shell if reloadMode === 'shell') */
  reloadDuration: number;
  reloadMode: ReloadMode;
  /** Camera recoil kick per shot (radians pitch lift) */
  recoilPitch: number;
  /** Viewmodel kickback multiplier */
  recoilVisual: number;
  /** Hipfire spread radius (radians) */
  spreadBase: number;
  /** Aimed/ADS spread radius (radians) */
  spreadAds: number;
  /** Extra spread added when moving at full speed */
  spreadMovePenalty: number;
  /** Maximum raycast range (meters) */
  range: number;
  /** Distance where damage falloff begins (meters) */
  falloffStart: number;
  /** Distance where damage reaches minimum multiplier (meters) */
  falloffEnd: number;
  /** Minimum multiplier at max range */
  minFalloffMult: number;
  /** Player movement speed multiplier while holding weapon */
  moveSpeedMult: number;
  /** Projectiles fired per trigger pull (8 for shotgun) */
  pellets: number;
  /** Zoom magnification levels (empty or [1.3] for iron/red-dot, [2.4, 5.2] for sniper) */
  zoomLevels: number[];
  /** True if weapon uses full-screen sniper scope overlay when zoomed */
  hasScopeOverlay: boolean;
  /** Normalized 0-100 display bars for the Arsenal menu */
  bars: WeaponBars;
}

export const WEAPON_CATEGORIES: Array<{ id: WeaponCategory; label: string }> = [
  { id: 'rifle', label: 'Fuzis' },
  { id: 'sniper', label: 'Sniper' },
  { id: 'pistol', label: 'Pistolas' },
  { id: 'smg', label: 'SMG' },
  { id: 'shotgun', label: 'Doze' },
];

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  ak: {
    id: 'ak',
    name: 'AK-47',
    shortName: 'AK-47',
    category: 'rifle',
    categoryLabel: 'Fuzil',
    slot: 'primary',
    desc: 'Dano alto e recuo forte.',
    damage: 36,
    headMultiplier: 2.4,
    legMultiplier: 0.72,
    fireRateRpm: 560,
    fireInterval: 60 / 560,
    fireMode: 'auto',
    magazineSize: 30,
    reserveStart: 120,
    reloadDuration: 2.05,
    reloadMode: 'mag',
    recoilPitch: 0.028,
    recoilVisual: 1.28,
    spreadBase: 0.015,
    spreadAds: 0.0045,
    spreadMovePenalty: 0.022,
    range: 85,
    falloffStart: 22,
    falloffEnd: 65,
    minFalloffMult: 0.72,
    moveSpeedMult: 0.92,
    pellets: 1,
    zoomLevels: [1.38],
    hasScopeOverlay: false,
    bars: { damage: 78, fireRate: 62, accuracy: 66, recoil: 82, range: 76, mobility: 64 },
  },

  m4: {
    id: 'm4',
    name: 'M4A1',
    shortName: 'M4A1',
    category: 'rifle',
    categoryLabel: 'Fuzil',
    slot: 'primary',
    desc: 'Mais precisa e recuo leve.',
    damage: 28,
    headMultiplier: 2.25,
    legMultiplier: 0.72,
    fireRateRpm: 680,
    fireInterval: 60 / 680,
    fireMode: 'auto',
    magazineSize: 30,
    reserveStart: 120,
    reloadDuration: 1.75,
    reloadMode: 'mag',
    recoilPitch: 0.015,
    recoilVisual: 0.9,
    spreadBase: 0.009,
    spreadAds: 0.0022,
    spreadMovePenalty: 0.014,
    range: 85,
    falloffStart: 26,
    falloffEnd: 70,
    minFalloffMult: 0.76,
    moveSpeedMult: 0.96,
    pellets: 1,
    zoomLevels: [1.4],
    hasScopeOverlay: false,
    bars: { damage: 62, fireRate: 76, accuracy: 86, recoil: 42, range: 80, mobility: 72 },
  },

  sniper: {
    id: 'sniper',
    name: 'AWP-X Ferrolho',
    shortName: 'AWP-X',
    category: 'sniper',
    categoryLabel: 'Sniper',
    slot: 'primary',
    desc: 'Ferrolho, zoom 2 níveis, abate em 1 tiro no corpo ou cabeça.',
    damage: 145,
    headMultiplier: 2.1,
    legMultiplier: 0.62,
    fireRateRpm: 42,
    fireInterval: 1.42,
    fireMode: 'bolt',
    magazineSize: 5,
    reserveStart: 25,
    reloadDuration: 2.7,
    reloadMode: 'mag',
    recoilPitch: 0.052,
    recoilVisual: 1.65,
    spreadBase: 0.042,
    spreadAds: 0.0005,
    spreadMovePenalty: 0.055,
    range: 140,
    falloffStart: 90,
    falloffEnd: 140,
    minFalloffMult: 0.94,
    moveSpeedMult: 0.82,
    pellets: 1,
    zoomLevels: [2.4, 5.2],
    hasScopeOverlay: true,
    bars: { damage: 100, fireRate: 18, accuracy: 99, recoil: 92, range: 100, mobility: 42 },
  },

  pistol_std: {
    id: 'pistol_std',
    name: 'Pistola Padrão',
    shortName: 'P-12',
    category: 'pistol',
    categoryLabel: 'Pistola',
    slot: 'secondary',
    desc: 'Equilibrada e confiável, 12 balas.',
    damage: 24,
    headMultiplier: 2.15,
    legMultiplier: 0.72,
    fireRateRpm: 400,
    fireInterval: 0.15,
    fireMode: 'semi',
    magazineSize: 12,
    reserveStart: 72,
    reloadDuration: 1.25,
    reloadMode: 'mag',
    recoilPitch: 0.016,
    recoilVisual: 0.85,
    spreadBase: 0.011,
    spreadAds: 0.0035,
    spreadMovePenalty: 0.009,
    range: 55,
    falloffStart: 14,
    falloffEnd: 42,
    minFalloffMult: 0.62,
    moveSpeedMult: 1.04,
    pellets: 1,
    zoomLevels: [1.22],
    hasScopeOverlay: false,
    bars: { damage: 46, fireRate: 52, accuracy: 74, recoil: 40, range: 48, mobility: 96 },
  },

  pistol_heavy: {
    id: 'pistol_heavy',
    name: 'Pistola Pesada',
    shortName: 'D-50',
    category: 'pistol',
    categoryLabel: 'Pistola',
    slot: 'secondary',
    desc: 'Dano alto, recuo forte, 7 balas.',
    damage: 54,
    headMultiplier: 2.35,
    legMultiplier: 0.68,
    fireRateRpm: 190,
    fireInterval: 0.31,
    fireMode: 'semi',
    magazineSize: 7,
    reserveStart: 42,
    reloadDuration: 1.65,
    reloadMode: 'mag',
    recoilPitch: 0.044,
    recoilVisual: 1.5,
    spreadBase: 0.016,
    spreadAds: 0.004,
    spreadMovePenalty: 0.02,
    range: 68,
    falloffStart: 18,
    falloffEnd: 52,
    minFalloffMult: 0.65,
    moveSpeedMult: 0.99,
    pellets: 1,
    zoomLevels: [1.25],
    hasScopeOverlay: false,
    bars: { damage: 88, fireRate: 30, accuracy: 70, recoil: 86, range: 62, mobility: 88 },
  },

  pistol_auto: {
    id: 'pistol_auto',
    name: 'Pistola Automática',
    shortName: 'P-18A',
    category: 'pistol',
    categoryLabel: 'Pistola',
    slot: 'secondary',
    desc: 'Rajada rápida, dano baixo, 18 balas.',
    damage: 14,
    headMultiplier: 1.95,
    legMultiplier: 0.72,
    fireRateRpm: 880,
    fireInterval: 60 / 880,
    fireMode: 'auto',
    magazineSize: 18,
    reserveStart: 90,
    reloadDuration: 1.4,
    reloadMode: 'mag',
    recoilPitch: 0.019,
    recoilVisual: 0.88,
    spreadBase: 0.026,
    spreadAds: 0.012,
    spreadMovePenalty: 0.012,
    range: 42,
    falloffStart: 9,
    falloffEnd: 28,
    minFalloffMult: 0.52,
    moveSpeedMult: 1.05,
    pellets: 1,
    zoomLevels: [1.2],
    hasScopeOverlay: false,
    bars: { damage: 30, fireRate: 92, accuracy: 52, recoil: 58, range: 34, mobility: 98 },
  },

  smg: {
    id: 'smg',
    name: 'SMG MP-9',
    shortName: 'MP-9',
    category: 'smg',
    categoryLabel: 'SMG',
    slot: 'primary',
    desc: 'Cadência alta, pouco recuo, ótima andando, fraca de longe.',
    damage: 19,
    headMultiplier: 2.0,
    legMultiplier: 0.74,
    fireRateRpm: 920,
    fireInterval: 60 / 920,
    fireMode: 'auto',
    magazineSize: 32,
    reserveStart: 128,
    reloadDuration: 1.5,
    reloadMode: 'mag',
    recoilPitch: 0.011,
    recoilVisual: 0.68,
    spreadBase: 0.014,
    spreadAds: 0.007,
    spreadMovePenalty: 0.005,
    range: 48,
    falloffStart: 10,
    falloffEnd: 30,
    minFalloffMult: 0.42,
    moveSpeedMult: 1.03,
    pellets: 1,
    zoomLevels: [1.28],
    hasScopeOverlay: false,
    bars: { damage: 42, fireRate: 96, accuracy: 68, recoil: 28, range: 38, mobility: 94 },
  },

  shotgun: {
    id: 'shotgun',
    name: 'Doze M870',
    shortName: 'M870',
    category: 'shotgun',
    categoryLabel: 'Doze',
    slot: 'primary',
    desc: '8 projéteis por tiro, letal de perto, recarga cartucho por cartucho.',
    damage: 18, // per pellet (8 * 18 = 144 close range)
    headMultiplier: 1.55,
    legMultiplier: 0.7,
    fireRateRpm: 72,
    fireInterval: 0.82,
    fireMode: 'semi',
    magazineSize: 8,
    reserveStart: 32,
    reloadDuration: 0.52, // per individual shell
    reloadMode: 'shell',
    recoilPitch: 0.048,
    recoilVisual: 1.55,
    spreadBase: 0.072,
    spreadAds: 0.052,
    spreadMovePenalty: 0.015,
    range: 34,
    falloffStart: 5,
    falloffEnd: 20,
    minFalloffMult: 0.22,
    moveSpeedMult: 0.91,
    pellets: 8,
    zoomLevels: [1.18],
    hasScopeOverlay: false,
    bars: { damage: 94, fireRate: 24, accuracy: 32, recoil: 88, range: 22, mobility: 62 },
  },
};

export const WEAPON_LIST: WeaponDef[] = [
  WEAPONS.ak,
  WEAPONS.m4,
  WEAPONS.sniper,
  WEAPONS.pistol_std,
  WEAPONS.pistol_heavy,
  WEAPONS.pistol_auto,
  WEAPONS.smg,
  WEAPONS.shotgun,
];

export const DEFAULT_PRIMARY_WEAPON: WeaponId = 'm4';
export const DEFAULT_SECONDARY_WEAPON: WeaponId = 'pistol_std';

export function getWeaponsByCategory(category: WeaponCategory): WeaponDef[] {
  return WEAPON_LIST.filter((w) => w.category === category);
}

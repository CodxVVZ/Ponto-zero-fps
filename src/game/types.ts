import { DEFAULT_SETTINGS, GameSettings } from './settings';
import {
  createInitialTrainingStats,
  DEFAULT_TRAINING_CONFIG,
  GameMode,
  TrainingConfig,
  TrainingStats,
} from './trainingTypes';
import {
  createInitialEconomyState,
  STARTING_COINS,
} from './economy';
import {
  DEFAULT_PRIMARY_WEAPON,
  DEFAULT_SECONDARY_WEAPON,
  HitZone,
  WeaponId,
  WeaponSlot,
} from './weapons';
import { MapId } from './maps/types';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type RoundOutcome = 'none' | 'victory' | 'defeat';

export type BotArchetype = 'patrol' | 'marksman' | 'heavy';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AabbCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  /** True if player can jump on top of this block */
  walkableTop?: boolean;
  /** True if bullets stop against this collider */
  blocksBullets?: boolean;
  /** Material palette hint for 3D builder */
  kind: 'wall' | 'crate' | 'barrier' | 'tower' | 'ramp' | 'sandbag' | 'barrel' | 'pillar';
  color?: number;
}

export interface WeaponConfig {
  id: string;
  name: string;
  magazineSize: number;
  reserveStart: number;
  fireInterval: number;
  reloadDuration: number;
  bodyDamage: number;
  headDamage: number;
  range: number;
  hipSpreadRad: number;
}

export interface WeaponState {
  ammo: number;
  reserve: number;
  isReloading: boolean;
  reloadTimer: number;
  fireCooldown: number;
  shotsFired: number;
  shotsHit: number;
  headshots: number;
  recoilKick: number;
}

export interface BotConfig {
  archetype: BotArchetype;
  label: string;
  maxHp: number;
  moveSpeed: number;
  fireInterval: number;
  windupDuration: number;
  damage: number;
  preferredRange: number;
  accuracy: number;
  bodyColor: number;
  accentColor: number;
  helmetColor: number;
  scale: number;
}

export interface HudSnapshot {
  mode: GameMode;
  phase: GamePhase;
  outcome: RoundOutcome;
  hp: number;
  maxHp: number;
  hpGhost: number;
  ammo: number;
  magazineSize: number;
  reserve: number;
  isReloading: boolean;
  reloadProgress: number;
  botsAlive: number;
  botsTotal: number;
  botStates: Array<{
    id: string;
    label: string;
    archetype: BotArchetype;
    hp: number;
    maxHp: number;
    alive: boolean;
  }>;
  fps: number;
  elapsedTime: number;
  damageTaken: number;
  eliminations: number;
  shotsFired: number;
  shotsHit: number;
  headshots: number;
  bestTime: number | null;
  muted: boolean;
  showFps: boolean;
  isSoftwareGl: boolean;
  pointerLocked: boolean;
  hitMarkerAlpha: number;
  hitMarkerHeadshot: boolean;
  hitMarkerZone: HitZone;
  damageFlashAlpha: number;
  lowAmmo: boolean;
  minimapPlayer: { x: number; z: number; yaw: number };
  minimapBots: Array<{ x: number; z: number; alive: boolean; archetype: BotArchetype }>;
  damageDirectionAngle: number | null;
  settings: GameSettings;
  trainingConfig: TrainingConfig;
  trainingStats: TrainingStats;
  primaryWeaponId: WeaponId;
  secondaryWeaponId: WeaponId;
  activeSlot: WeaponSlot;
  activeWeaponId: WeaponId;
  activeWeaponName: string;
  activeWeaponShort: string;
  zoomLevel: number;
  zoomMagnification: number;
  scopeActive: boolean;
  coins: number;
  unlockedSkinIds: string[];
  equippedSkins: Record<WeaponId, string>;
  coinPopupAmount: number;
  coinPopupAlpha: number;
  mapId: MapId;
  mapName: string;
  mapHalfSize: number;
}

export interface PlayerConfig {
  radius: number;
  eyeHeight: number;
  moveSpeed: number;
  jumpSpeed: number;
  gravity: number;
  maxHp: number;
  coyoteDuration: number;
  jumpBufferDuration: number;
  lookSensitivityTouch: number;
  lookSensitivityMouse: number;
}

export const MAP_HALF_SIZE = 22;

export const PLAYER_CONFIG: PlayerConfig = {
  radius: 0.48,
  eyeHeight: 1.62,
  moveSpeed: 7.4,
  jumpSpeed: 7.6,
  gravity: 21.0,
  maxHp: 100,
  coyoteDuration: 0.11,
  jumpBufferDuration: 0.12,
  lookSensitivityTouch: 0.0056,
  lookSensitivityMouse: 0.0024,
};

export const CARBINE_CONFIG: WeaponConfig = {
  id: 'carbine-pz',
  name: 'KR-14 Tática',
  magazineSize: 24,
  reserveStart: 96,
  fireInterval: 0.125,
  reloadDuration: 1.35,
  bodyDamage: 30,
  headDamage: 62,
  range: 75,
  hipSpreadRad: 0.008,
};

export const BOT_CONFIGS: Record<BotArchetype, BotConfig> = {
  patrol: {
    archetype: 'patrol',
    label: 'Flanco',
    maxHp: 85,
    moveSpeed: 4.3,
    fireInterval: 1.15,
    windupDuration: 0.34,
    damage: 9,
    preferredRange: 10,
    accuracy: 0.62,
    bodyColor: 0x4b5b4f,
    accentColor: 0xe6a23c,
    helmetColor: 0x2f3b34,
    scale: 0.96,
  },
  marksman: {
    archetype: 'marksman',
    label: 'Atirador',
    maxHp: 75,
    moveSpeed: 3.1,
    fireInterval: 2.1,
    windupDuration: 0.62,
    damage: 18,
    preferredRange: 18,
    accuracy: 0.78,
    bodyColor: 0x3b4e66,
    accentColor: 0x45b5c4,
    helmetColor: 0x222f3f,
    scale: 1.0,
  },
  heavy: {
    archetype: 'heavy',
    label: 'Assalto',
    maxHp: 135,
    moveSpeed: 2.9,
    fireInterval: 1.0,
    windupDuration: 0.42,
    damage: 12,
    preferredRange: 7.5,
    accuracy: 0.56,
    bodyColor: 0x734032,
    accentColor: 0xe05d44,
    helmetColor: 0x3c2520,
    scale: 1.1,
  },
};

export const INITIAL_HUD: HudSnapshot = {
  mode: 'lobby',
  phase: 'title',
  outcome: 'none',
  hp: PLAYER_CONFIG.maxHp,
  maxHp: PLAYER_CONFIG.maxHp,
  hpGhost: PLAYER_CONFIG.maxHp,
  ammo: CARBINE_CONFIG.magazineSize,
  magazineSize: CARBINE_CONFIG.magazineSize,
  reserve: CARBINE_CONFIG.reserveStart,
  isReloading: false,
  reloadProgress: 0,
  botsAlive: DEFAULT_TRAINING_CONFIG.botCount,
  botsTotal: DEFAULT_TRAINING_CONFIG.botCount,
  botStates: [],
  fps: 60,
  elapsedTime: 0,
  damageTaken: 0,
  eliminations: 0,
  shotsFired: 0,
  shotsHit: 0,
  headshots: 0,
  bestTime: null,
  muted: false,
  showFps: true,
  isSoftwareGl: false,
  pointerLocked: false,
  hitMarkerAlpha: 0,
  hitMarkerHeadshot: false,
  hitMarkerZone: 'body',
  damageFlashAlpha: 0,
  lowAmmo: false,
  minimapPlayer: { x: 0, z: 16, yaw: 0 },
  minimapBots: [],
  damageDirectionAngle: null,
  settings: DEFAULT_SETTINGS,
  trainingConfig: DEFAULT_TRAINING_CONFIG,
  trainingStats: createInitialTrainingStats(),
  primaryWeaponId: DEFAULT_PRIMARY_WEAPON,
  secondaryWeaponId: DEFAULT_SECONDARY_WEAPON,
  activeSlot: 'primary',
  activeWeaponId: DEFAULT_PRIMARY_WEAPON,
  activeWeaponName: 'M4A1',
  activeWeaponShort: 'M4A1',
  zoomLevel: 0,
  zoomMagnification: 1,
  scopeActive: false,
  coins: STARTING_COINS,
  unlockedSkinIds: createInitialEconomyState().unlockedSkinIds,
  equippedSkins: createInitialEconomyState().equippedSkins,
  coinPopupAmount: 0,
  coinPopupAlpha: 0,
  mapId: 'arena',
  mapName: 'Arena',
  mapHalfSize: MAP_HALF_SIZE,
};

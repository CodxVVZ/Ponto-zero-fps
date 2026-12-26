import { HitZone, WeaponDef } from './weapons';
import { RoundOutcome, WeaponConfig, WeaponState } from './types';

type AnyWeaponSpec = Pick<
  WeaponConfig,
  'magazineSize' | 'reserveStart' | 'fireInterval' | 'reloadDuration'
> & {
  reloadMode?: 'mag' | 'shell';
};

export function createWeaponState(config: AnyWeaponSpec): WeaponState {
  return {
    ammo: config.magazineSize,
    reserve: config.reserveStart,
    isReloading: false,
    reloadTimer: 0,
    fireCooldown: 0,
    shotsFired: 0,
    shotsHit: 0,
    headshots: 0,
    recoilKick: 0,
  };
}

export function canStartReload(state: WeaponState, config: AnyWeaponSpec): boolean {
  if (state.isReloading) return false;
  if (state.ammo >= config.magazineSize) return false;
  return state.reserve > 0;
}

export function startReload(state: WeaponState, config: AnyWeaponSpec): boolean {
  if (!canStartReload(state, config)) return false;
  state.isReloading = true;
  state.reloadTimer = config.reloadDuration;
  return true;
}

export type ReloadTickResult = 'none' | 'shell' | 'done';

/**
 * Advances weapon timers. Supports both magazine reload and shell-by-shell reload.
 * Returns 'shell' when a single shotgun shell finishes loading (and more follow),
 * 'done' when the reload completes, or 'none' otherwise.
 */
export function tickWeaponDetailed(
  state: WeaponState,
  config: AnyWeaponSpec,
  dt: number,
): ReloadTickResult {
  state.fireCooldown = Math.max(0, state.fireCooldown - dt);
  state.recoilKick = Math.max(0, state.recoilKick - dt * 5.8);

  if (!state.isReloading) return 'none';

  state.reloadTimer -= dt;
  if (state.reloadTimer <= 0) {
    if (config.reloadMode === 'shell') {
      if (state.ammo < config.magazineSize && state.reserve > 0) {
        state.ammo += 1;
        state.reserve -= 1;
      }
      if (state.ammo >= config.magazineSize || state.reserve <= 0) {
        state.isReloading = false;
        state.reloadTimer = 0;
        return 'done';
      }
      state.reloadTimer = config.reloadDuration;
      return 'shell';
    }

    const needed = config.magazineSize - state.ammo;
    const transfer = Math.min(needed, state.reserve);
    state.ammo += transfer;
    state.reserve -= transfer;
    state.isReloading = false;
    state.reloadTimer = 0;
    return 'done';
  }
  return 'none';
}

/** Completes weapon timers. Returns true on the exact frame a reload finishes. */
export function tickWeapon(state: WeaponState, config: AnyWeaponSpec, dt: number): boolean {
  return tickWeaponDetailed(state, config, dt) === 'done';
}

export type FireResult = 'fired' | 'empty' | 'reloading' | 'cooldown';

export function tryFireWeapon(state: WeaponState, config: AnyWeaponSpec): FireResult {
  // Allow interrupting shell-by-shell shotgun reload if at least 1 shell is chambered
  if (state.isReloading) {
    if (config.reloadMode === 'shell' && state.ammo > 0) {
      state.isReloading = false;
      state.reloadTimer = 0;
    } else {
      return 'reloading';
    }
  }
  if (state.fireCooldown > 0) return 'cooldown';
  if (state.ammo <= 0) return 'empty';

  state.ammo -= 1;
  state.shotsFired += 1;
  state.fireCooldown = config.fireInterval;
  state.recoilKick = Math.min(1, state.recoilKick + 0.55);
  return 'fired';
}

export function computeFalloffMultiplier(weapon: WeaponDef, distance: number): number {
  if (distance <= weapon.falloffStart) return 1;
  if (distance >= weapon.falloffEnd) return weapon.minFalloffMult;
  const span = Math.max(0.001, weapon.falloffEnd - weapon.falloffStart);
  const t = (distance - weapon.falloffStart) / span;
  return 1 + (weapon.minFalloffMult - 1) * t;
}

export function computeZoneDamage(weapon: WeaponDef, zone: HitZone, distance: number): number {
  const falloff = computeFalloffMultiplier(weapon, distance);
  const zoneMult =
    zone === 'head'
      ? weapon.headMultiplier
      : zone === 'legs'
        ? weapon.legMultiplier
        : 1.0;
  return Math.max(1, Math.round(weapon.damage * zoneMult * falloff));
}

export function computeShotDamage(config: WeaponConfig, headshot: boolean): number {
  return headshot ? config.headDamage : config.bodyDamage;
}

export function applyDamage(currentHp: number, amount: number): { hp: number; defeated: boolean } {
  const safeAmount = Math.max(0, amount);
  const hp = Math.max(0, currentHp - safeAmount);
  return { hp, defeated: currentHp > 0 && hp <= 0 };
}

export function evaluateRoundOutcome(playerHp: number, botsAlive: number): RoundOutcome {
  if (playerHp <= 0) return 'defeat';
  if (botsAlive <= 0) return 'victory';
  return 'none';
}

export function calculateAccuracy(shotsFired: number, shotsHit: number): number {
  if (shotsFired <= 0) return 0;
  return Math.round((shotsHit / shotsFired) * 100);
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe % 1) * 10);
  return `${mins}:${String(secs).padStart(2, '0')}.${tenths}`;
}

import { RoundOutcome, WeaponConfig, WeaponState } from './types';

export function createWeaponState(config: WeaponConfig): WeaponState {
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

export function canStartReload(state: WeaponState, config: WeaponConfig): boolean {
  if (state.isReloading) return false;
  if (state.ammo >= config.magazineSize) return false;
  return state.reserve > 0;
}

export function startReload(state: WeaponState, config: WeaponConfig): boolean {
  if (!canStartReload(state, config)) return false;
  state.isReloading = true;
  state.reloadTimer = config.reloadDuration;
  return true;
}

/** Completes weapon timers. Returns true on the exact frame a reload finishes. */
export function tickWeapon(state: WeaponState, config: WeaponConfig, dt: number): boolean {
  state.fireCooldown = Math.max(0, state.fireCooldown - dt);
  state.recoilKick = Math.max(0, state.recoilKick - dt * 5.8);

  if (!state.isReloading) return false;

  state.reloadTimer -= dt;
  if (state.reloadTimer <= 0) {
    const needed = config.magazineSize - state.ammo;
    const transfer = Math.min(needed, state.reserve);
    state.ammo += transfer;
    state.reserve -= transfer;
    state.isReloading = false;
    state.reloadTimer = 0;
    return true;
  }
  return false;
}

export type FireResult = 'fired' | 'empty' | 'reloading' | 'cooldown';

export function tryFireWeapon(state: WeaponState, config: WeaponConfig): FireResult {
  if (state.isReloading) return 'reloading';
  if (state.fireCooldown > 0) return 'cooldown';
  if (state.ammo <= 0) return 'empty';

  state.ammo -= 1;
  state.shotsFired += 1;
  state.fireCooldown = config.fireInterval;
  state.recoilKick = Math.min(1, state.recoilKick + 0.55);
  return 'fired';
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

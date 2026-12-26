export type GameMode = 'lobby' | 'training';

export type TrainingBehavior = 'idle' | 'walk' | 'run' | 'crouch' | 'shoot';

export interface TrainingConfig {
  behavior: TrainingBehavior;
  botCount: number;
  immortalBots: boolean;
  infiniteAmmo: boolean;
}

export interface TrainingStats {
  damageDealt: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  kills: number;
}

export const TRAINING_BEHAVIORS: Array<{ id: TrainingBehavior; label: string }> = [
  { id: 'idle', label: 'Parado' },
  { id: 'walk', label: 'Andando' },
  { id: 'run', label: 'Correndo' },
  { id: 'crouch', label: 'Agachando' },
  { id: 'shoot', label: 'Atirando' },
];

export const DEFAULT_TRAINING_CONFIG: TrainingConfig = {
  behavior: 'idle',
  botCount: 5,
  immortalBots: false,
  infiniteAmmo: true,
};

export function createInitialTrainingStats(): TrainingStats {
  return {
    damageDealt: 0,
    headshots: 0,
    shotsFired: 0,
    shotsHit: 0,
    kills: 0,
  };
}

export function clampBotCount(count: number): number {
  if (!Number.isFinite(count)) return DEFAULT_TRAINING_CONFIG.botCount;
  return Math.max(1, Math.min(10, Math.round(count)));
}

export function computeTrainingAccuracy(shotsFired: number, shotsHit: number): number {
  if (shotsFired <= 0) return 0;
  return Math.round((shotsHit / shotsFired) * 100);
}

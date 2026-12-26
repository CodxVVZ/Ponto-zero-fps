import { BOT_SPAWNS, COVER_POINTS, MAP_COLLIDERS, PLAYER_SPAWN } from '../mapData';
import { MAP_HALF_SIZE } from '../types';
import { GameMapDef } from './types';

export const ARENA_MAP: GameMapDef = {
  id: 'arena',
  name: 'Arena',
  subtitle: 'Campo de treino rápido',
  halfSize: MAP_HALF_SIZE,
  theme: 'arena',
  fogColor: 0xd9ccb4,
  playerSpawn: PLAYER_SPAWN,
  attackSpawns: [
    { x: -3.2, y: 0, z: 16.5 },
    { x: -1.6, y: 0, z: 16.5 },
    { x: 0.0, y: 0, z: 16.5 },
    { x: 1.6, y: 0, z: 16.5 },
    { x: 3.2, y: 0, z: 16.5 },
  ],
  defenseSpawns: [
    { x: -3.2, y: 0, z: -15.5 },
    { x: -1.6, y: 0, z: -15.5 },
    { x: 0.0, y: 0, z: -15.5 },
    { x: 1.6, y: 0, z: -15.5 },
    { x: 3.2, y: 0, z: -15.5 },
  ],
  botSpawns: BOT_SPAWNS,
  bombSites: [],
  buyZones: [],
  waypoints: [
    { id: 'ar_s', x: 0, z: 16.5, area: 'Base', neighbors: ['ar_ml', 'ar_mr'] },
    { id: 'ar_ml', x: -7.5, z: 2.5, area: 'Esq.', neighbors: ['ar_s', 'ar_n'] },
    { id: 'ar_mr', x: 7.5, z: 2.5, area: 'Dir.', neighbors: ['ar_s', 'ar_n'] },
    { id: 'ar_n', x: 0, z: -14.5, area: 'Fundo', neighbors: ['ar_ml', 'ar_mr'] },
  ],
  areaLabels: [
    { id: 'al_mid', label: 'TORRE', x: 0, z: -2.5, color: '#a8b8c4' },
    { id: 'al_s', label: 'BASE', x: 0, z: 16.5, color: '#5ef2d6' },
  ],
  colliders: MAP_COLLIDERS,
  tunnels: [],
  awnings: [],
  palmPositions: [],
  coverPoints: COVER_POINTS,
};

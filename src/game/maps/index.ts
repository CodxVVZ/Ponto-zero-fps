import { ARENA_MAP } from './arena';
import { DESERTO_MAP } from './deserto';
import { GameMapDef, MapId } from './types';

export type { MapId, GameMapDef, BombSiteZone, BuyZone, NavWaypoint, MapAreaLabel } from './types';

export const MAPS: Record<MapId, GameMapDef> = {
  arena: ARENA_MAP,
  deserto: DESERTO_MAP,
};

export const MAP_LIST: GameMapDef[] = [MAPS.arena, MAPS.deserto];

export const DEFAULT_MAP_ID: MapId = 'arena';

export function getMapDef(id: MapId): GameMapDef {
  return MAPS[id] ?? MAPS.arena;
}

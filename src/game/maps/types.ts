import { BotSpawnDef } from '../mapData';
import { AabbCollider, Vec3 } from '../types';

export type MapId = 'arena' | 'deserto';

export interface BombSiteZone {
  id: 'A' | 'B';
  label: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  color: string;
  accentHex: number;
}

export interface BuyZone {
  team: 'attack' | 'defense';
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  color: string;
  hex: number;
}

export interface NavWaypoint {
  id: string;
  x: number;
  z: number;
  area: string;
  neighbors: string[];
}

export interface MapAreaLabel {
  id: string;
  label: string;
  x: number;
  z: number;
  color?: string;
}

export interface TunnelArchDef {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Height of the walkable ceiling underside */
  clearanceY: number;
  thickness: number;
}

export interface DecorativeAwningDef {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  color: number;
}

export interface GameMapDef {
  id: MapId;
  name: string;
  subtitle: string;
  halfSize: number;
  theme: 'arena' | 'deserto';
  fogColor: number;
  playerSpawn: { position: Vec3; yaw: number; pitch: number };
  attackSpawns: Vec3[];
  defenseSpawns: Vec3[];
  botSpawns: BotSpawnDef[];
  bombSites: BombSiteZone[];
  buyZones: BuyZone[];
  waypoints: NavWaypoint[];
  areaLabels: MapAreaLabel[];
  colliders: AabbCollider[];
  tunnels: TunnelArchDef[];
  awnings: DecorativeAwningDef[];
  palmPositions: Array<{ x: number; z: number; scale: number }>;
  coverPoints: Vec3[];
}

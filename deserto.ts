import { AabbCollider, Vec3 } from '../types';
import { GameMapDef, NavWaypoint } from './types';

function box(
  id: string,
  cx: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  kind: AabbCollider['kind'],
  opts?: { yBase?: number; walkableTop?: boolean; color?: number },
): AabbCollider {
  const yBase = opts?.yBase ?? 0;
  return {
    id,
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minY: yBase,
    maxY: yBase + h,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
    kind,
    walkableTop: opts?.walkableTop ?? h <= 1.32,
    blocksBullets: true,
    color: opts?.color,
  };
}

const H = 70; // 140m x 140m
const WALL_H = 7;
type R = [number, number, number, number];
const rect = (id: string, [a, b, c, d]: R, h: number, kind: AabbCollider['kind'], walk = false, color?: number) =>
  box(id, (a + b) / 2, (c + d) / 2, b - a, h, d - c, kind, { walkableTop: walk, color });

const WALLS: R[] = [[-70.0, 70.0, -70.0, -63.0], [-70.0, 70.0, 65.8, 70.0], [-70.0, -63.0, -63.0, -25.2], [-28.0, 70.0, -63.0, -58.8], [-28.0, 8.4, -58.8, -56.0], [-28.0, 8.4, -47.6, -35.0], [33.6, 70.0, -58.8, -53.2], [50.4, 70.0, -53.2, -22.4], [33.6, 42.0, -43.4, -39.2], [19.6, 42.0, -39.2, -22.4], [-5.6, 8.4, -35.0, -14.0], [-70.0, -42.0, -25.2, 7.0], [-30.8, -16.8, -25.2, -4.2], [19.6, 30.8, -22.4, -14.0], [63.0, 70.0, -22.4, 8.4], [-30.8, -5.6, -4.2, 18.2], [5.6, 30.8, -4.2, 8.4], [-70.0, -53.2, 7.0, 63.0], [5.6, 47.6, 8.4, 47.6], [58.8, 70.0, 8.4, 63.0], [-42.0, -5.6, 18.2, 47.6], [-42.0, -21.0, 47.6, 53.2], [21.0, 47.6, 47.6, 53.2], [-70.0, -21.0, 63.0, 65.8], [21.0, 70.0, 63.0, 65.8], [8.4, 15.4, -36.4, -35.0], [12.6, 19.6, -30.8, -29.4], [-5.6, 1.4, 37.8, 39.2], [-1.4, 5.6, 43.4, 44.8], [-2.8, -1.4, -56.0, -50.96], [-8.4, -7.0, -52.64, -47.6]];
const CRATES: R[] = [[-54.6, -49.0, -50.4, -44.8], [-39.2, -36.4, -39.2, -36.4], [37.8, 42.0, -18.2, -14.0], [51.8, 54.6, -1.4, 1.4]];
const LOW: [number, number][] = [[-57.4, -57.4], [-33.6, -57.4], [-57.4, -30.8], [-43.4, -39.2], [36.4, -18.2], [58.8, -18.2], [36.4, 4.2], [56.0, 5.6], [-16.8, 54.6], [16.8, 54.6], [2.8, 14.0], [-50.4, 35.0], [56.0, 28.0], [-14.0, -28.0]];

const DESERTO_COLLIDERS: AabbCollider[] = [
  rect('wall-north', [-H - 0.7, H + 0.7, -H - 0.7, -H + 0.7], WALL_H, 'wall'),
  rect('wall-south', [-H - 0.7, H + 0.7, H - 0.7, H + 0.7], WALL_H, 'wall'),
  rect('wall-west', [-H - 0.7, -H + 0.7, -H, H], WALL_H, 'wall'),
  rect('wall-east', [H - 0.7, H + 0.7, -H, H], WALL_H, 'wall'),
  ...WALLS.map((r, i) => rect(`wall-${i}`, r, WALL_H, 'wall')),
  ...CRATES.map((r, i) => rect(`crate-${i}`, r, 1.85, 'crate', false, r[0] < 0 ? 0x365b6d : 0xb2553f)),
  ...LOW.map(([x, z], i) => rect(`low-${i}`, [x - 1.1, x + 1.1, z - 0.9, z + 0.9], 1.05, 'crate', true, 0xa47448)),
];

// Pontos de navegação gerados em grade; só liga pares com caminho livre
const isFree = (x: number, z: number) =>
  Math.abs(x) < H - 1.5 && Math.abs(z) < H - 1.5 &&
  !DESERTO_COLLIDERS.some((c) => x > c.minX - 0.7 && x < c.maxX + 0.7 && z > c.minZ - 0.7 && z < c.maxZ + 0.7);
const isClear = (a: NavWaypoint, b: NavWaypoint) => {
  for (let t = 0; t <= 1; t += 0.04) if (!isFree(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
  return true;
};
const node = (id: string, x: number, z: number, area: string): NavWaypoint => ({ id, x, z, area, neighbors: [] });
const areaAt = (x: number, z: number) =>
  z > 47 ? 'Ataque' : x > 30 && z > -23 && z < 9 ? 'Bomba A' : x < -28 && z < -25 ? 'Bomba B' : z < -38 ? 'Defesa' : x < -28 ? 'Túnel' : x > 30 ? 'Longa A' : 'Meio';
const DESERTO_WAYPOINTS: NavWaypoint[] = [
  node('atk_mid', 0, 57, 'Ataque'), node('def_mid', 21, -49, 'Defesa'),
  node('site_a', 47, -7, 'Bomba A'), node('site_b', -45, -45, 'Bomba B'),
  node('mid_c', 0, 14, 'Meio'), node('tun_m', -47.6, 35, 'Túnel'), node('long_m', 53, 32, 'Longa A'),
  node('lig_b', -11, -9, 'Ligação B'), node('lig_a', 25, -9, 'Ligação A'),
];
for (let x = -66; x <= 66; x += 3) {
  for (let z = -66; z <= 66; z += 3) if (isFree(x, z)) DESERTO_WAYPOINTS.push(node(`g_${x}_${z}`, x, z, areaAt(x, z)));
}
for (const a of DESERTO_WAYPOINTS) {
  a.neighbors = DESERTO_WAYPOINTS.filter((b) => b !== a && Math.hypot(a.x - b.x, a.z - b.z) <= 4.5 && isClear(a, b)).map((b) => b.id);
}

export const DESERTO_MAP: GameMapDef = {
  id: 'deserto',
  name: 'Deserto',
  subtitle: 'Mapa 5×5 · Bomba A e B',
  halfSize: H,
  theme: 'deserto',
  fogColor: 0xe3cfab,
  playerSpawn: {
    position: { x: 0, y: 0, z: 57 },
    yaw: 0,
    pitch: 0,
  },
  attackSpawns: [
    { x: -6, y: 0, z: 57 },
    { x: -3, y: 0, z: 57 },
    { x: 0, y: 0, z: 57 },
    { x: 3, y: 0, z: 57 },
    { x: 6, y: 0, z: 57 },
  ],
  defenseSpawns: [
    { x: 15, y: 0, z: -49 },
    { x: 18, y: 0, z: -49 },
    { x: 21, y: 0, z: -49 },
    { x: 24, y: 0, z: -49 },
    { x: 27, y: 0, z: -49 },
  ],
  botSpawns: [
    { id: 'd-bot-1', archetype: 'patrol', spawn: { x: -47, y: 0, z: 35 }, patrol: [{ x: -47, y: 0, z: 10 }, { x: -47, y: 0, z: 35 }] },
    { id: 'd-bot-2', archetype: 'marksman', spawn: { x: 0, y: 0, z: 6 }, patrol: [{ x: 0, y: 0, z: 30 }, { x: 0, y: 0, z: 6 }] },
    { id: 'd-bot-3', archetype: 'heavy', spawn: { x: 53, y: 0, z: 32 }, patrol: [{ x: 53, y: 0, z: 12 }, { x: 53, y: 0, z: 32 }] },
    { id: 'd-bot-4', archetype: 'patrol', spawn: { x: -7, y: 0, z: 57 }, patrol: [{ x: 7, y: 0, z: 57 }, { x: -7, y: 0, z: 57 }] },
    { id: 'd-bot-5', archetype: 'heavy', spawn: { x: 25, y: 0, z: -9 }, patrol: [{ x: 4, y: 0, z: -9 }, { x: 25, y: 0, z: -9 }] },
    { id: 'd-bot-6', archetype: 'marksman', spawn: { x: -55, y: 0, z: -40 }, patrol: [{ x: -40, y: 0, z: -32 }, { x: -55, y: 0, z: -40 }] },
    { id: 'd-bot-7', archetype: 'marksman', spawn: { x: 52, y: 0, z: -14 }, patrol: [{ x: 40, y: 0, z: 4 }, { x: 52, y: 0, z: -14 }] },
    { id: 'd-bot-8', archetype: 'patrol', spawn: { x: -11, y: 0, z: -9 }, patrol: [{ x: -11, y: 0, z: -28 }, { x: -11, y: 0, z: -9 }] },
    { id: 'd-bot-9', archetype: 'patrol', spawn: { x: 47, y: 0, z: -38 }, patrol: [{ x: 47, y: 0, z: -28 }, { x: 47, y: 0, z: -38 }] },
    { id: 'd-bot-10', archetype: 'heavy', spawn: { x: 18, y: 0, z: -46 }, patrol: [{ x: 24, y: 0, z: -46 }, { x: 18, y: 0, z: -46 }] },
  ],
  bombSites: [
    {
      id: 'A',
      label: 'BOMBA A',
      x: 47,
      z: -7,
      halfW: 8,
      halfD: 8,
      color: '#f07e42',
      accentHex: 0xe0642f,
    },
    {
      id: 'B',
      label: 'BOMBA B',
      x: -45,
      z: -45,
      halfW: 8,
      halfD: 8,
      color: '#45b5c4',
      accentHex: 0x3b9fb0,
    },
  ],
  buyZones: [
    {
      team: 'attack',
      label: 'ZONA DE COMPRA · ATAQUE',
      minX: -10,
      maxX: 10,
      minZ: 51,
      maxZ: 63,
      color: '#f5b82e',
      hex: 0xd99614,
    },
    {
      team: 'defense',
      label: 'ZONA DE COMPRA · DEFESA',
      minX: 11,
      maxX: 31,
      minZ: -55,
      maxZ: -43,
      color: '#5ef2d6',
      hex: 0x2d8d87,
    },
  ],
  waypoints: DESERTO_WAYPOINTS,
  areaLabels: [
    { id: 'lb_atk', label: 'ATAQUE', x: 0, z: 57, color: '#f7f3ea' },
    { id: 'lb_def', label: 'CT', x: 21, z: -49, color: '#f7f3ea' },
    { id: 'lb_a', label: 'A', x: 47, z: -7, color: '#f7f3ea' },
    { id: 'lb_b', label: 'B', x: -45, z: -45, color: '#f7f3ea' },
    { id: 'lb_mid', label: 'MEIO', x: 0, z: 17, color: '#f7f3ea' },
    { id: 'lb_tun', label: 'TÚNEL', x: -47, z: 35, color: '#f7f3ea' },
    { id: 'lb_long', label: 'LONGA A', x: 53, z: 32, color: '#f7f3ea' },
  ],
  colliders: DESERTO_COLLIDERS,
  tunnels: [
    { id: 'tunnel-west-roof', minX: -53.2, maxX: -42, minZ: 24, maxZ: 58, clearanceY: 3.6, thickness: 0.7 },
  ],
  awnings: [
  ],
  palmPositions: [
    { x: -76, z: -40, scale: 1.2 },
    { x: -76, z: 20, scale: 1.2 },
    { x: 76, z: -40, scale: 1.2 },
    { x: 76, z: 20, scale: 1.2 },
    { x: -30, z: -77, scale: 1.2 },
    { x: 30, z: -77, scale: 1.2 },
    { x: 0, z: 78, scale: 1.2 },
  ],
  coverPoints: [
    { x: -45, y: 0, z: -45 },
    { x: 47, y: 0, z: -7 },
    { x: 0, y: 0, z: 14 },
    { x: -47, y: 0, z: 35 },
    { x: 53, y: 0, z: 32 },
    { x: 21, y: 0, z: -49 },
  ],
};

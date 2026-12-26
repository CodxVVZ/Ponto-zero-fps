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

const H = 34; // 68m x 68m 5v5 tactical village
const WALL_T = 1.4;
const WALL_H = 5.0;

/**
 * Original 5v5 Bomb Defusal map: "Deserto"
 * - Sunlit sandstone village with walls, crates, and an indoor west tunnel.
 * - Three main lanes: Rota A (East / Longa A), Meio (Center), Rota B (West / Túnel).
 * - Connectors: Ligação B (Túnel <-> Meio) and Ligação A / Curta A (Meio <-> Bomba A).
 * - Staggered sightline blockers guarantee ZERO direct spawn-to-spawn visibility.
 */
const DESERTO_COLLIDERS: AabbCollider[] = [
  // === Outer sandstone compound walls ===
  box('wall-north', 0, -H, H * 2 + WALL_T, WALL_H, WALL_T, 'wall', { walkableTop: false }),
  box('wall-south', 0, H, H * 2 + WALL_T, WALL_H, WALL_T, 'wall', { walkableTop: false }),
  box('wall-west', -H, 0, WALL_T, WALL_H, H * 2, 'wall', { walkableTop: false }),
  box('wall-east', H, 0, WALL_T, WALL_H, H * 2, 'wall', { walkableTop: false }),

  // === Attack Spawn (South) sightline shields — blocks ALL straight views to Defense ===
  box('atk-shield-center', 0, 17.5, 11.4, 5.2, 3.6, 'wall', { walkableTop: false }),
  box('atk-low-crate-w', -8.8, 22.8, 2.2, 1.05, 1.8, 'crate', { walkableTop: true, color: 0xa47448 }),
  box('atk-low-crate-e', 8.8, 22.8, 2.2, 1.05, 1.8, 'crate', { walkableTop: true, color: 0x3f6f79 }),
  box('atk-corner-box-w', -18.5, 27.0, 2.6, 1.6, 2.2, 'crate', { walkableTop: false, color: 0x8f623c }),
  box('atk-corner-box-e', 18.5, 27.0, 2.6, 1.6, 2.2, 'crate', { walkableTop: false, color: 0x365b6d }),

  // === Defense Spawn (North) sightline baffle — guarantees ZERO spawn-to-spawn LOS ===
  box('def-baffle', 0, -18.8, 12.6, 4.9, 2.4, 'wall', { walkableTop: false }),
  box('def-cover-w', -10.5, -26.5, 3.2, 1.25, 1.0, 'sandbag', { walkableTop: true }),
  box('def-cover-e', 10.5, -26.5, 3.2, 1.25, 1.0, 'sandbag', { walkableTop: true }),
  box('def-crate-mid', 0, -22.2, 2.0, 1.0, 1.6, 'crate', { walkableTop: true, color: 0x9b6e44 }),

  // === Main Structural Walls separating Lanes (A / Meio / B) ===
  // West divider (between Túnel/B and Meio) with TWO passages: south entry (z=4..9) and Ligação B (z=-10..-4.5)
  box('div-w-south', -13.2, 13.5, 3.0, 4.8, 8.8, 'wall', { walkableTop: false }),
  box('div-w-mid', -13.2, -0.2, 3.0, 4.8, 8.6, 'wall', { walkableTop: false }),
  box('div-w-north', -13.2, -16.8, 3.0, 4.8, 12.8, 'wall', { walkableTop: false }),

  // East divider (between Meio and Longa A / A) with Curta A (z=3..9) and Ligação A (z=-10..-4.5)
  box('div-e-south', 13.2, 14.0, 3.0, 4.8, 9.6, 'wall', { walkableTop: false }),
  box('div-e-mid', 13.2, -0.2, 3.0, 4.8, 8.4, 'wall', { walkableTop: false }),
  box('div-e-north', 13.2, -16.2, 3.0, 4.8, 11.4, 'wall', { walkableTop: false }),

  // Mid horizontal gate wall (classic tactical Mid Gate at z = -10.5)
  box('mid-gate-l', -6.8, -10.5, 9.8, 4.6, 2.0, 'wall', { walkableTop: false }),
  box('mid-gate-r', 6.8, -10.5, 9.8, 4.6, 2.0, 'wall', { walkableTop: false }),

  // === West Lane: TÚNEL & Bomba B Entry ===
  // Outer west tunnel wall forming the shaded corridor along x = -27.5..-17.5
  box('tun-west-wall', -29.2, 6.0, 3.0, 4.6, 20.0, 'wall', { walkableTop: false }),
  // Tunnel inner dividing pillar framing corner cover
  box('tun-pillar-1', -21.5, 11.0, 2.2, 4.6, 2.2, 'pillar', { walkableTop: false }),
  box('tun-crate-1', -25.8, 1.5, 1.9, 1.05, 1.9, 'crate', { walkableTop: true, color: 0xa47448 }),
  box('tun-barrel-1', -20.2, -1.5, 0.9, 1.05, 0.9, 'barrel', { walkableTop: true, color: 0xb84a39 }),

  // Entry choke walls to Bomba B (Porta B)
  box('b-entry-l', -29.6, -9.8, 7.6, 4.4, 2.0, 'wall', { walkableTop: false }),
  box('b-entry-r', -17.6, -9.8, 5.4, 4.4, 2.0, 'wall', { walkableTop: false }),

  // === BOMBA B Site (Northwest: center ~ -22.5, -21.5) ===
  box('b-plant-crate-1', -23.0, -21.0, 2.4, 1.85, 2.4, 'crate', { walkableTop: false, color: 0x365b6d }),
  box('b-plant-step', -20.9, -21.0, 1.6, 1.0, 1.6, 'crate', { walkableTop: true, color: 0xa8764a }),
  box('b-back-wall-cover', -29.5, -26.5, 3.8, 1.2, 1.2, 'sandbag', { walkableTop: true }),
  box('b-sniper-crate', -29.8, -28.6, 2.1, 1.05, 2.1, 'crate', { walkableTop: true, color: 0x8f623c }),
  box('b-car-barrier', -17.8, -25.5, 3.4, 1.25, 1.1, 'barrier', { walkableTop: true }),
  box('b-barrel-nw', -26.8, -16.8, 0.9, 1.05, 0.9, 'barrel', { walkableTop: true, color: 0x3d7080 }),

  // === Meio (Center Courtyard: x in [-11.5, 11.5], z in [-9, 15.5]) ===
  box('mid-crate-stack-s', -5.4, 10.2, 2.2, 1.75, 2.2, 'crate', { walkableTop: false, color: 0x9b6e44 }),
  box('mid-crate-step-s', -3.3, 10.2, 1.5, 0.98, 1.5, 'crate', { walkableTop: true, color: 0xb08052 }),
  box('mid-cover-e', 5.8, 7.6, 3.4, 1.25, 1.1, 'barrier', { walkableTop: true }),
  box('mid-crate-center', -0.4, 2.0, 2.2, 1.08, 2.2, 'crate', { walkableTop: true, color: 0x3f6f79 }),
  box('mid-pillar-w', -7.2, -1.8, 1.8, 3.6, 1.8, 'pillar', { walkableTop: false }),
  box('mid-pillar-e', 7.2, -1.8, 1.8, 3.6, 1.8, 'pillar', { walkableTop: false }),
  box('mid-sandbag-n', 3.4, -5.8, 2.8, 1.15, 1.0, 'sandbag', { walkableTop: true }),
  box('mid-barrel-w', -8.8, 6.2, 0.9, 1.05, 0.9, 'barrel', { walkableTop: true, color: 0xb84a39 }),

  // === East Lane: LONGA A & CURTA A ===
  // Corner wall separating Attack East plaza from Longa A approach
  box('long-a-corner-w', 20.4, 15.2, 6.4, 4.6, 2.8, 'wall', { walkableTop: false }),
  // Mid-Longa sniper cover pillars & crates
  box('long-a-pillar-1', 27.6, 7.8, 2.0, 3.8, 2.0, 'pillar', { walkableTop: false }),
  box('long-a-crate-1', 22.8, 3.0, 2.2, 1.1, 2.0, 'crate', { walkableTop: true, color: 0xa47448 }),
  box('long-a-barrier', 28.2, -2.5, 4.2, 1.25, 1.0, 'barrier', { walkableTop: true }),
  box('long-a-step', 31.2, 12.2, 1.8, 1.0, 1.8, 'crate', { walkableTop: true, color: 0x8f623c }),
  box('long-a-barrel', 18.8, 10.6, 0.9, 1.05, 0.9, 'barrel', { walkableTop: true, color: 0x3d7080 }),

  // Low Curta A cover on the connector ramp into Bomba A
  box('short-a-cover', 18.5, -5.5, 3.4, 1.25, 1.0, 'barrier', { walkableTop: true }),
  box('short-a-crate', 17.6, 2.2, 1.8, 1.05, 1.8, 'crate', { walkableTop: true, color: 0x3f6f79 }),

  // === BOMBA A Site (Northeast: center ~ 22.5, -20.5) ===
  box('a-plant-crate-1', 22.6, -20.2, 2.4, 1.85, 2.4, 'crate', { walkableTop: false, color: 0xb2553f }),
  box('a-plant-crate-2', 25.0, -20.2, 2.2, 1.1, 2.2, 'crate', { walkableTop: true, color: 0xa47448 }),
  box('a-sniper-platform', 29.8, -26.8, 3.4, 1.12, 3.4, 'tower', { walkableTop: true }),
  box('a-back-sandbag', 20.8, -27.2, 3.8, 1.2, 1.0, 'sandbag', { walkableTop: true }),
  box('a-ramp-step', 27.6, -24.2, 1.6, 0.65, 1.6, 'crate', { walkableTop: true, color: 0x8f623c }),
  box('a-wall-screen', 29.2, -13.0, 5.2, 3.8, 1.6, 'wall', { walkableTop: false }),
  box('a-barrel-1', 17.8, -16.8, 0.9, 1.05, 0.9, 'barrel', { walkableTop: true, color: 0xb84a39 }),
];

/** Connected navigation waypoint graph covering all 3 routes, connectors, tunnel, and sites */
const DESERTO_WAYPOINTS: NavWaypoint[] = [
  // Attack Spawn
  { id: 'atk_mid', x: 0, z: 27.5, area: 'Ataque', neighbors: ['atk_w', 'atk_e'] },
  { id: 'atk_w', x: -12.0, z: 25.0, area: 'Ataque', neighbors: ['atk_mid', 'tun_s', 'mid_s_w'] },
  { id: 'atk_e', x: 12.0, z: 25.0, area: 'Ataque', neighbors: ['atk_mid', 'long_s', 'mid_s_e'] },

  // West Route: Túnel -> Porta B -> Bomba B
  { id: 'tun_s', x: -23.0, z: 16.5, area: 'Túnel', neighbors: ['atk_w', 'tun_m'] },
  { id: 'tun_m', x: -23.8, z: 6.5, area: 'Túnel', neighbors: ['tun_s', 'tun_n', 'mid_s_w'] },
  { id: 'tun_n', x: -23.2, z: -4.2, area: 'Porta B', neighbors: ['tun_m', 'b_entry', 'lig_b'] },
  { id: 'b_entry', x: -23.0, z: -13.5, area: 'Porta B', neighbors: ['tun_n', 'site_b'] },
  { id: 'site_b', x: -22.5, z: -26.5, area: 'Bomba B', neighbors: ['b_entry', 'b_flank', 'def_w'] },
  { id: 'b_flank', x: -17.5, z: -16.8, area: 'Bomba B', neighbors: ['site_b', 'lig_b'] },

  // Connector West <-> Mid
  { id: 'lig_b', x: -14.2, z: -7.2, area: 'Ligação B', neighbors: ['tun_n', 'b_flank', 'mid_n'] },

  // Mid Route
  { id: 'mid_s_w', x: -8.5, z: 12.5, area: 'Meio', neighbors: ['atk_w', 'tun_m', 'mid_c'] },
  { id: 'mid_s_e', x: 8.5, z: 12.5, area: 'Meio', neighbors: ['atk_e', 'mid_c', 'short_a'] },
  { id: 'mid_c', x: 0, z: 6.5, area: 'Meio', neighbors: ['mid_s_w', 'mid_s_e', 'mid_n'] },
  { id: 'mid_n', x: 0, z: -5.5, area: 'Meio', neighbors: ['mid_c', 'lig_b', 'lig_a', 'mid_gate'] },
  { id: 'mid_gate', x: 0, z: -14.5, area: 'Defesa', neighbors: ['mid_n', 'def_w', 'def_e'] },

  // Connector Mid <-> A
  { id: 'lig_a', x: 13.8, z: -7.2, area: 'Ligação A', neighbors: ['mid_n', 'short_a_n', 'site_a_w'] },
  { id: 'short_a', x: 17.6, z: 6.2, area: 'Curta A', neighbors: ['mid_s_e', 'long_m', 'short_a_n'] },
  { id: 'short_a_n', x: 21.5, z: -6.5, area: 'Curta A', neighbors: ['short_a', 'lig_a', 'site_a_w'] },

  // East Route: Longa A -> Bomba A
  { id: 'long_s', x: 26.2, z: 22.0, area: 'Longa A', neighbors: ['atk_e', 'long_m'] },
  { id: 'long_m', x: 25.0, z: 9.0, area: 'Longa A', neighbors: ['long_s', 'short_a', 'long_n'] },
  { id: 'long_n', x: 23.5, z: -2.0, area: 'Longa A', neighbors: ['long_m', 'short_a_n', 'site_a_w'] },

  // Bomba A
  { id: 'site_a_w', x: 19.2, z: -19.5, area: 'Bomba A', neighbors: ['lig_a', 'short_a_n', 'long_n', 'site_a'] },
  { id: 'site_a', x: 25.5, z: -25.0, area: 'Bomba A', neighbors: ['site_a_w', 'def_e'] },

  // Defense Spawn
  { id: 'def_w', x: -10.0, z: -29.0, area: 'Defesa', neighbors: ['site_b', 'mid_gate', 'def_mid'] },
  { id: 'def_mid', x: 0, z: -29.0, area: 'Defesa', neighbors: ['def_w', 'def_e'] },
  { id: 'def_e', x: 10.0, z: -29.0, area: 'Defesa', neighbors: ['def_mid', 'mid_gate', 'site_a'] },
];

export const DESERTO_MAP: GameMapDef = {
  id: 'deserto',
  name: 'Deserto',
  subtitle: 'Mapa 5×5 · Bomba A e B',
  halfSize: H,
  theme: 'deserto',
  fogColor: 0xe3cfab,
  playerSpawn: {
    position: { x: 0, y: 0, z: 27.5 },
    yaw: 0,
    pitch: 0,
  },
  attackSpawns: [
    { x: -6.0, y: 0, z: 27.5 },
    { x: -3.0, y: 0, z: 28.5 },
    { x: 0.0, y: 0, z: 27.5 },
    { x: 3.0, y: 0, z: 28.5 },
    { x: 6.0, y: 0, z: 27.5 },
  ],
  defenseSpawns: [
    { x: -6.0, y: 0, z: -28.0 },
    { x: -3.0, y: 0, z: -29.0 },
    { x: 0.0, y: 0, z: -28.0 },
    { x: 3.0, y: 0, z: -29.0 },
    { x: 6.0, y: 0, z: -28.0 },
  ],
  botSpawns: [
    {
      id: 'd-bot-1',
      archetype: 'patrol',
      spawn: { x: -23.0, y: 0, z: 16.5 },
      patrol: [
        { x: -23.8, y: 0, z: 6.5 },
        { x: -23.2, y: 0, z: -4.2 },
        { x: -23.0, y: 0, z: 16.5 },
      ],
    },
    {
      id: 'd-bot-2',
      archetype: 'marksman',
      spawn: { x: 0, y: 0, z: -5.5 },
      patrol: [
        { x: -4.2, y: 0, z: -5.5 },
        { x: 4.2, y: 0, z: -5.5 },
      ],
    },
    {
      id: 'd-bot-3',
      archetype: 'heavy',
      spawn: { x: 25.0, y: 0, z: 9.0 },
      patrol: [
        { x: 23.5, y: 0, z: -2.0 },
        { x: 17.6, y: 0, z: 6.2 },
        { x: 25.0, y: 0, z: 9.0 },
      ],
    },
    {
      id: 'd-bot-4',
      archetype: 'patrol',
      spawn: { x: -8.5, y: 0, z: 12.5 },
      patrol: [
        { x: 0, y: 0, z: 6.5 },
        { x: -8.5, y: 0, z: 12.5 },
      ],
    },
    {
      id: 'd-bot-5',
      archetype: 'heavy',
      spawn: { x: 8.5, y: 0, z: 12.5 },
      patrol: [
        { x: 17.6, y: 0, z: 6.2 },
        { x: 8.5, y: 0, z: 12.5 },
      ],
    },
    {
      id: 'd-bot-6',
      archetype: 'marksman',
      spawn: { x: -22.5, y: 0, z: -26.5 },
      patrol: [
        { x: -27.0, y: 0, z: -23.0 },
        { x: -17.5, y: 0, z: -16.8 },
      ],
    },
    {
      id: 'd-bot-7',
      archetype: 'marksman',
      spawn: { x: 25.5, y: 0, z: -25.0 },
      patrol: [
        { x: 19.2, y: 0, z: -19.5 },
        { x: 25.5, y: 0, z: -25.0 },
      ],
    },
    {
      id: 'd-bot-8',
      archetype: 'patrol',
      spawn: { x: -14.2, y: 0, z: -7.2 },
      patrol: [
        { x: -23.2, y: 0, z: -4.2 },
        { x: 0, y: 0, z: -5.5 },
      ],
    },
    {
      id: 'd-bot-9',
      archetype: 'patrol',
      spawn: { x: 13.8, y: 0, z: -7.2 },
      patrol: [
        { x: 21.5, y: 0, z: -6.5 },
        { x: 0, y: 0, z: -5.5 },
      ],
    },
    {
      id: 'd-bot-10',
      archetype: 'heavy',
      spawn: { x: 0, y: 0, z: -29.0 },
      patrol: [
        { x: -10.0, y: 0, z: -29.0 },
        { x: 10.0, y: 0, z: -29.0 },
      ],
    },
  ],
  bombSites: [
    {
      id: 'A',
      label: 'BOMBA A',
      x: 23.0,
      z: -20.5,
      halfW: 5.8,
      halfD: 5.2,
      color: '#f07e42',
      accentHex: 0xe0642f,
    },
    {
      id: 'B',
      label: 'BOMBA B',
      x: -23.0,
      z: -21.0,
      halfW: 5.8,
      halfD: 5.2,
      color: '#45b5c4',
      accentHex: 0x3b9fb0,
    },
  ],
  buyZones: [
    {
      team: 'attack',
      label: 'ZONA DE COMPRA · ATAQUE',
      minX: -9.5,
      maxX: 9.5,
      minZ: 23.5,
      maxZ: 31.8,
      color: '#f5b82e',
      hex: 0xd99614,
    },
    {
      team: 'defense',
      label: 'ZONA DE COMPRA · DEFESA',
      minX: -9.5,
      maxX: 9.5,
      minZ: -31.8,
      maxZ: -24.2,
      color: '#5ef2d6',
      hex: 0x2d8d87,
    },
  ],
  waypoints: DESERTO_WAYPOINTS,
  areaLabels: [
    { id: 'lb_atk', label: 'ATAQUE', x: 0, z: 28.5, color: '#fcd34d' },
    { id: 'lb_def', label: 'DEFESA', x: 0, z: -29.0, color: '#5ef2d6' },
    { id: 'lb_a', label: 'A', x: 23.0, z: -20.5, color: '#ff9666' },
    { id: 'lb_b', label: 'B', x: -23.0, z: -21.0, color: '#5eead4' },
    { id: 'lb_mid', label: 'MEIO', x: 0, z: 5.5, color: '#f7f3ea' },
    { id: 'lb_tun', label: 'TÚNEL', x: -22.2, z: 7.0, color: '#cbd5e1' },
    { id: 'lb_long', label: 'LONGA A', x: 22.8, z: 7.5, color: '#cbd5e1' },
    { id: 'lb_short', label: 'CURTA A', x: 17.5, z: -1.8, color: '#cbd5e1' },
    { id: 'lb_ligb', label: 'LIG. B', x: -14.2, z: -7.2, color: '#94a3b8' },
  ],
  colliders: DESERTO_COLLIDERS,
  tunnels: [
    {
      id: 'tunnel-west-roof',
      minX: -28.0,
      maxX: -14.7,
      minZ: -3.5,
      maxZ: 14.5,
      clearanceY: 3.45,
      thickness: 0.75,
    },
    {
      id: 'connector-b-arch',
      minX: -14.8,
      maxX: -11.6,
      minZ: -10.5,
      maxZ: -4.2,
      clearanceY: 3.3,
      thickness: 0.6,
    },
    {
      id: 'connector-a-arch',
      minX: 11.6,
      maxX: 14.8,
      minZ: -10.5,
      maxZ: -4.2,
      clearanceY: 3.3,
      thickness: 0.6,
    },
  ],
  awnings: [
    { x: -6.5, y: 3.6, z: 12.2, w: 4.5, d: 2.2, color: 0xc25438 },
    { x: 6.5, y: 3.6, z: 12.2, w: 4.5, d: 2.2, color: 0x326e7d },
    { x: 22.8, y: 3.7, z: -27.5, w: 5.5, d: 2.6, color: 0xd17e34 },
    { x: -23.0, y: 3.7, z: -27.5, w: 5.5, d: 2.6, color: 0x2f6c78 },
  ],
  palmPositions: [
    { x: -38, z: -24, scale: 1.15 },
    { x: -40, z: 4, scale: 1.0 },
    { x: -37, z: 26, scale: 1.2 },
    { x: 38, z: -22, scale: 1.1 },
    { x: 40, z: 6, scale: 1.25 },
    { x: 38, z: 24, scale: 0.95 },
    { x: -18, z: -40, scale: 1.15 },
    { x: 18, z: -40, scale: 1.05 },
    { x: 0, z: 41, scale: 1.2 },
  ],
  coverPoints: [
    { x: -8.5, y: 0, z: 12.5 },
    { x: 8.5, y: 0, z: 12.5 },
    { x: -23.2, y: 0, z: -4.2 },
    { x: 23.5, y: 0, z: -2.0 },
    { x: -22.5, y: 0, z: -26.5 },
    { x: 25.5, y: 0, z: -25.0 },
    { x: 0, y: 0, z: -14.5 },
  ],
};

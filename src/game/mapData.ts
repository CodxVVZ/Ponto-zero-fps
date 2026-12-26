import { AabbCollider, BotArchetype, MAP_HALF_SIZE, Vec3 } from './types';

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
    walkableTop: opts?.walkableTop ?? (h <= 1.45),
    blocksBullets: true,
    color: opts?.color,
  };
}

export const PLAYER_SPAWN: { position: Vec3; yaw: number; pitch: number } = {
  position: { x: 0, y: 0, z: 16.5 },
  yaw: 0, // Faces -Z straight toward central radar tower landmark & mid courtyard
  pitch: 0,
};

export interface BotSpawnDef {
  id: string;
  archetype: BotArchetype;
  spawn: Vec3;
  patrol: Vec3[];
}

export const BOT_SPAWNS: BotSpawnDef[] = [
  {
    id: 'bot-1',
    archetype: 'patrol',
    spawn: { x: -7.5, y: 0, z: -2.0 },
    patrol: [
      { x: -7.5, y: 0, z: 2.5 },
      { x: -3.5, y: 0, z: 2.5 },
      { x: -7.5, y: 0, z: -6.5 },
    ],
  },
  {
    id: 'bot-2',
    archetype: 'marksman',
    spawn: { x: 0.0, y: 0, z: -13.8 },
    patrol: [
      { x: -5.5, y: 0, z: -14.8 },
      { x: 5.5, y: 0, z: -14.8 },
    ],
  },
  {
    id: 'bot-3',
    archetype: 'heavy',
    spawn: { x: 7.5, y: 0, z: -2.5 },
    patrol: [
      { x: 7.5, y: 0, z: 2.0 },
      { x: 3.5, y: 0, z: 1.5 },
      { x: 7.5, y: 0, z: -7.0 },
    ],
  },
  {
    id: 'bot-4',
    archetype: 'patrol',
    spawn: { x: -2.4, y: 0, z: 1.8 },
    patrol: [
      { x: -6.5, y: 0, z: 2.0 },
      { x: -1.5, y: 0, z: 2.0 },
    ],
  },
  {
    id: 'bot-5',
    archetype: 'heavy',
    spawn: { x: 2.4, y: 0, z: 1.4 },
    patrol: [
      { x: 1.5, y: 0, z: 1.4 },
      { x: 6.5, y: 0, z: 1.4 },
    ],
  },
  {
    id: 'bot-6',
    archetype: 'marksman',
    spawn: { x: -4.2, y: 0, z: -7.5 },
    patrol: [
      { x: -7.5, y: 0, z: -7.5 },
      { x: -2.2, y: 0, z: -7.5 },
    ],
  },
  {
    id: 'bot-7',
    archetype: 'patrol',
    spawn: { x: 4.2, y: 0, z: -7.5 },
    patrol: [
      { x: 2.2, y: 0, z: -7.5 },
      { x: 7.5, y: 0, z: -7.5 },
    ],
  },
  {
    id: 'bot-8',
    archetype: 'marksman',
    spawn: { x: -11.5, y: 0, z: -13.0 },
    patrol: [
      { x: -13.5, y: 0, z: -12.5 },
      { x: -8.5, y: 0, z: -15.0 },
    ],
  },
  {
    id: 'bot-9',
    archetype: 'heavy',
    spawn: { x: 11.5, y: 0, z: -13.0 },
    patrol: [
      { x: 13.5, y: 0, z: -12.5 },
      { x: 8.5, y: 0, z: -15.0 },
    ],
  },
  {
    id: 'bot-10',
    archetype: 'patrol',
    spawn: { x: 0.0, y: 0, z: -8.8 },
    patrol: [
      { x: -4.0, y: 0, z: -9.5 },
      { x: 4.0, y: 0, z: -9.5 },
    ],
  },
];

const wallThickness = 1.2;
const wallHeight = 3.2;

/**
 * Compact 44m x 44m sunlit desert tactical compound.
 * Open perimeter sightlines rise above low outer jersey/compound walls so the
 * extended desert plateau and distant rock mesas stay clearly visible.
 */
export const MAP_COLLIDERS: AabbCollider[] = [
  // Low compound perimeter walls (waist-to-chest/overhead fence base; desert mesas rise beyond)
  box('wall-north-l', -11.5, -MAP_HALF_SIZE, 21, wallHeight, wallThickness, 'wall', { walkableTop: false }),
  box('wall-north-r', 11.5, -MAP_HALF_SIZE, 21, wallHeight, wallThickness, 'wall', { walkableTop: false }),
  box('wall-north-mid', 0, -MAP_HALF_SIZE, 3.2, 2.2, wallThickness, 'barrier', { walkableTop: false }),
  box('wall-south', 0, MAP_HALF_SIZE, MAP_HALF_SIZE * 2, wallHeight, wallThickness, 'wall', { walkableTop: false }),
  box('wall-west', -MAP_HALF_SIZE, 0, wallThickness, wallHeight, MAP_HALF_SIZE * 2, 'wall', { walkableTop: false }),
  box('wall-east', MAP_HALF_SIZE, 0, wallThickness, wallHeight, MAP_HALF_SIZE * 2, 'wall', { walkableTop: false }),

  // Central landmark plinth (radar tower sits on top at z = -2, clear lane around both sides)
  box('center-plinth', 0, -2.5, 4.4, 1.05, 4.4, 'tower', { walkableTop: true }),
  box('center-pillar', 0, -2.5, 2.1, 4.9, 2.1, 'pillar', { yBase: 1.05, walkableTop: false }),

  // Mid courtyard tactical cover (open spawn sightline right past player)
  box('spawn-cover-l', -5.2, 11.0, 3.6, 1.25, 0.9, 'barrier', { walkableTop: true }),
  box('spawn-cover-r', 5.2, 11.0, 3.6, 1.25, 0.9, 'barrier', { walkableTop: true }),
  box('mid-crate-low-l', -3.6, 4.8, 1.5, 1.05, 1.5, 'crate', { walkableTop: true, color: 0x3f6e78 }),
  box('mid-crate-low-r', 4.1, 4.0, 1.7, 1.15, 1.7, 'crate', { walkableTop: true, color: 0x8b6747 }),

  // Left flank lane (shipping crate cluster + concrete wall segment)
  box('left-wall-1', -10.5, 4.5, 4.2, 2.6, 0.9, 'wall', { walkableTop: false }),
  box('left-crate-1', -13.5, 0.5, 2.3, 1.8, 2.3, 'crate', { walkableTop: false, color: 0x365b6d }),
  box('left-crate-step', -13.5, 2.45, 1.4, 0.95, 1.4, 'crate', { walkableTop: true, color: 0xa67449 }),
  box('left-wall-2', -9.8, -8.5, 0.9, 2.5, 5.2, 'wall', { walkableTop: false }),
  box('left-sandbag', -15.2, -9.5, 3.2, 1.05, 1.1, 'sandbag', { walkableTop: true }),
  box('left-barrel-1', -16.8, -4.0, 0.85, 1.05, 0.85, 'barrel', { walkableTop: true, color: 0xb84a39 }),

  // Right flank lane (yard crates + tactical L-wall)
  box('right-wall-1', 10.5, 6.2, 4.6, 2.6, 0.9, 'wall', { walkableTop: false }),
  box('right-crate-1', 13.8, -1.2, 2.4, 2.1, 4.6, 'crate', { walkableTop: false, color: 0xb2553f }),
  box('right-crate-step', 11.4, -1.2, 1.45, 1.0, 1.45, 'crate', { walkableTop: true, color: 0x8f6b47 }),
  box('right-barrier-1', 8.5, -10.2, 4.4, 1.25, 0.95, 'barrier', { walkableTop: true }),
  box('right-crate-2', 16.5, -11.0, 2.2, 1.8, 2.2, 'crate', { walkableTop: false, color: 0x3f6e78 }),
  box('right-barrel-1', 16.2, 8.2, 0.85, 1.05, 0.85, 'barrel', { walkableTop: true, color: 0x3d7080 }),

  // North back-site cover (frames marksman sightline)
  box('north-cover-l', -6.2, -13.0, 3.2, 1.3, 0.95, 'sandbag', { walkableTop: true }),
  box('north-cover-r', 6.2, -13.0, 3.2, 1.3, 0.95, 'sandbag', { walkableTop: true }),
  box('north-pillar-l', -15.2, -15.5, 2.2, 3.1, 2.2, 'pillar', { walkableTop: false }),
  box('north-pillar-r', 15.2, -15.5, 2.2, 3.1, 2.2, 'pillar', { walkableTop: false }),

  // South flanking cover behind spawn
  box('south-crate-l', -14.2, 14.2, 2.2, 1.4, 2.2, 'crate', { walkableTop: true, color: 0x8b6747 }),
  box('south-crate-r', 14.5, 14.0, 2.4, 1.6, 1.8, 'crate', { walkableTop: false, color: 0x365b6d }),
];

/** Fast cover positions bots can strafe behind */
export const COVER_POINTS: Vec3[] = [
  { x: -5.2, y: 0, z: 9.2 },
  { x: 5.2, y: 0, z: 9.2 },
  { x: -7.5, y: 0, z: -2.0 },
  { x: 7.5, y: 0, z: -2.0 },
  { x: -6.2, y: 0, z: -14.8 },
  { x: 6.2, y: 0, z: -14.8 },
  { x: 11.2, y: 0, z: -10.8 },
  { x: -11.5, y: 0, z: -8.5 },
];

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampDt,
  findClosestWallHit,
  hasLineOfSight,
  resolveCylinderXZ,
  stepPlayerPhysics,
  wrapAngleRad,
} from './physics';
import { MAP_COLLIDERS, PLAYER_SPAWN } from './mapData';
import { AabbCollider, PLAYER_CONFIG } from './types';

test('clampDt clamps extreme values and negatives', () => {
  assert.equal(clampDt(0.25), 0.05);
  assert.equal(clampDt(0.016), 0.016);
  assert.equal(clampDt(-1), 0);
  assert.equal(clampDt(Number.NaN), 0);
});

test('resolveCylinderXZ pushes player out of walls and clamps to map bounds', () => {
  const wall: AabbCollider[] = [
    { id: 'w', minX: 1, maxX: 3, minY: 0, maxY: 2, minZ: -2, maxZ: 2, kind: 'wall', blocksBullets: true },
  ];
  const resolved = resolveCylinderXZ(1.2, 0, 0, 0.5, 1.7, wall);
  assert.ok(resolved.x <= 0.501, `expected pushed left of wall, got ${resolved.x}`);

  const clamped = resolveCylinderXZ(50, 0, -50, 0.5, 1.7, []);
  assert.ok(clamped.x < 22);
  assert.ok(clamped.z > -22);
});

test('stepPlayerPhysics handles jump, gravity, and landing on walkable crates', () => {
  const crate: AabbCollider[] = [
    { id: 'c', minX: -1, maxX: 1, minY: 0, maxY: 1, minZ: -1, maxZ: 1, kind: 'crate', walkableTop: true },
  ];
  const state = { x: 0, y: 0, z: 0, vy: 0, grounded: true, coyoteTimer: 0.1, jumpBufferTimer: 0 };
  const step1 = stepPlayerPhysics(
    state,
    { wishX: 0, wishZ: 0, jumpJustPressed: true },
    0.016,
    {
      radius: PLAYER_CONFIG.radius,
      height: PLAYER_CONFIG.eyeHeight,
      moveSpeed: PLAYER_CONFIG.moveSpeed,
      jumpSpeed: PLAYER_CONFIG.jumpSpeed,
      gravity: PLAYER_CONFIG.gravity,
      coyoteDuration: PLAYER_CONFIG.coyoteDuration,
      jumpBufferDuration: PLAYER_CONFIG.jumpBufferDuration,
    },
    crate,
  );
  assert.equal(step1.jumped, true);
  assert.ok(state.y > 0);
});

test('player spawn sits in open space with clear sightline toward center', () => {
  const res = resolveCylinderXZ(
    PLAYER_SPAWN.position.x,
    0,
    PLAYER_SPAWN.position.z,
    PLAYER_CONFIG.radius,
    PLAYER_CONFIG.eyeHeight,
    MAP_COLLIDERS,
  );
  assert.ok(Math.hypot(res.x - PLAYER_SPAWN.position.x, res.z - PLAYER_SPAWN.position.z) < 0.01);

  const eye = { x: PLAYER_SPAWN.position.x, y: PLAYER_CONFIG.eyeHeight, z: PLAYER_SPAWN.position.z };
  const hit = findClosestWallHit(eye, { x: 0, y: 0, z: -1 }, 30, MAP_COLLIDERS);
  assert.ok(hit >= 10, `expected clear initial forward sightline >= 10m, got ${hit}`);
});

test('line of sight detects intervening wall and clears open path', () => {
  const wall: AabbCollider[] = [
    { id: 'w', minX: -2, maxX: 2, minY: 0, maxY: 3, minZ: -0.5, maxZ: 0.5, kind: 'wall', blocksBullets: true },
  ];
  assert.equal(hasLineOfSight({ x: 0, y: 1.4, z: 5 }, { x: 0, y: 1.4, z: -5 }, wall), false);
  assert.equal(hasLineOfSight({ x: 5, y: 1.4, z: 5 }, { x: 5, y: 1.4, z: -5 }, wall), true);
});

test('wrapAngleRad keeps angles inside [-PI, PI]', () => {
  assert.ok(Math.abs(wrapAngleRad(Math.PI * 2.5) - Math.PI * 0.5) < 1e-6);
  assert.ok(Math.abs(wrapAngleRad(-Math.PI * 2.5) + Math.PI * 0.5) < 1e-6);
});

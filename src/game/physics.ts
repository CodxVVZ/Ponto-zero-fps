import { AabbCollider, MAP_HALF_SIZE, Vec3 } from './types';

export interface PlayerMoveState {
  x: number;
  y: number;
  z: number;
  vy: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
}

export interface MoveInput {
  wishX: number;
  wishZ: number;
  jumpJustPressed: boolean;
}

export function clampDt(rawDt: number): number {
  if (!Number.isFinite(rawDt) || rawDt < 0) return 0;
  return Math.min(rawDt, 0.05);
}

/**
 * Resolves a vertical cylinder (centered at x,z from feet y to y+height) against
 * horizontal AABBs. Modifies x/z in place via returned object.
 */
export function resolveCylinderXZ(
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
  colliders: AabbCollider[],
  mapHalfSize: number = MAP_HALF_SIZE,
): { x: number; z: number } {
  let outX = x;
  let outZ = z;

  const stepTolerance = 0.25;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (y >= c.maxY - stepTolerance) continue;
      if (y + height <= c.minY + 0.05) continue;

      const closestX = Math.max(c.minX, Math.min(outX, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(outZ, c.maxZ));
      const dx = outX - closestX;
      const dz = outZ - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          outX += (dx / dist) * push;
          outZ += (dz / dist) * push;
        } else {
          // Center is inside AABB — push out along shallowest axis
          const penLeft = outX - c.minX;
          const penRight = c.maxX - outX;
          const penFront = outZ - c.minZ;
          const penBack = c.maxZ - outZ;
          const minPen = Math.min(penLeft, penRight, penFront, penBack);
          if (minPen === penLeft) outX = c.minX - radius;
          else if (minPen === penRight) outX = c.maxX + radius;
          else if (minPen === penFront) outZ = c.minZ - radius;
          else outZ = c.maxZ + radius;
        }
      }
    }
  }

  const bound = mapHalfSize - 0.65 - radius;
  outX = Math.max(-bound, Math.min(bound, outX));
  outZ = Math.max(-bound, Math.min(bound, outZ));

  return { x: outX, z: outZ };
}

/** Finds highest walkable surface under the actor footprint */
export function getSupportHeight(
  x: number,
  z: number,
  currentY: number,
  radius: number,
  colliders: AabbCollider[],
): number {
  let maxSupport = 0;
  const footMargin = 0.35;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (!c.walkableTop) continue;
    if (c.maxY > currentY + footMargin) continue;
    if (
      x + radius * 0.72 > c.minX &&
      x - radius * 0.72 < c.maxX &&
      z + radius * 0.72 > c.minZ &&
      z - radius * 0.72 < c.maxZ
    ) {
      if (c.maxY > maxSupport) maxSupport = c.maxY;
    }
  }
  return maxSupport;
}

export function stepPlayerPhysics(
  state: PlayerMoveState,
  input: MoveInput,
  dt: number,
  opts: {
    radius: number;
    height: number;
    moveSpeed: number;
    jumpSpeed: number;
    gravity: number;
    coyoteDuration: number;
    jumpBufferDuration: number;
  },
  colliders: AabbCollider[],
  mapHalfSize: number = MAP_HALF_SIZE,
): { landed: boolean; jumped: boolean; horizontalSpeed: number } {
  const safeDt = clampDt(dt);

  if (state.grounded) {
    state.coyoteTimer = opts.coyoteDuration;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - safeDt);
  }

  if (input.jumpJustPressed) {
    state.jumpBufferTimer = opts.jumpBufferDuration;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - safeDt);
  }

  let jumped = false;
  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.vy = opts.jumpSpeed;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    jumped = true;
  }

  // Clamp horizontal wish length so diagonals don't exceed max speed
  const wishLen = Math.hypot(input.wishX, input.wishZ);
  const scale = wishLen > 1 ? 1 / wishLen : 1;
  const vx = input.wishX * scale * opts.moveSpeed;
  const vz = input.wishZ * scale * opts.moveSpeed;

  const nextPos = resolveCylinderXZ(
    state.x + vx * safeDt,
    state.y,
    state.z + vz * safeDt,
    opts.radius,
    opts.height,
    colliders,
    mapHalfSize,
  );
  const horizontalSpeed = safeDt > 1e-6
    ? Math.hypot(nextPos.x - state.x, nextPos.z - state.z) / safeDt
    : 0;

  state.x = nextPos.x;
  state.z = nextPos.z;

  const wasGrounded = state.grounded;
  state.vy -= opts.gravity * safeDt;
  state.y += state.vy * safeDt;

  const supportY = getSupportHeight(state.x, state.z, state.y, opts.radius, colliders);
  let landed = false;
  if (state.y <= supportY) {
    if (!wasGrounded && state.vy < -2.2) landed = true;
    state.y = supportY;
    state.vy = 0;
    state.grounded = true;
  } else {
    state.grounded = false;
  }

  return { landed, jumped, horizontalSpeed };
}

/**
 * Slab-method ray vs AABB intersection. Returns hit distance t in [0, maxDist] or null.
 */
export function rayIntersectAabb(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  box: AabbCollider,
): number | null {
  let tMin = 0;
  let tMax = maxDist;

  if (Math.abs(dx) < 1e-8) {
    if (ox < box.minX || ox > box.maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (box.minX - ox) * inv;
    let t2 = (box.maxX - ox) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < box.minY || oy > box.maxY) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (box.minY - oy) * inv;
    let t2 = (box.maxY - oy) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (Math.abs(dz) < 1e-8) {
    if (oz < box.minZ || oz > box.maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (box.minZ - oz) * inv;
    let t2 = (box.maxZ - oz) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  return tMin >= 0 && tMin <= maxDist ? tMin : null;
}

export function findClosestWallHit(
  origin: Vec3,
  dir: Vec3,
  maxDist: number,
  colliders: AabbCollider[],
): number {
  let closest = maxDist;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.blocksBullets === false) continue;
    const hit = rayIntersectAabb(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, closest, c);
    if (hit !== null && hit < closest) closest = hit;
  }
  return closest;
}

export function hasLineOfSight(
  from: Vec3,
  to: Vec3,
  colliders: AabbCollider[],
): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 1e-5) return true;
  const inv = 1 / dist;
  const dir = { x: dx * inv, y: dy * inv, z: dz * inv };
  const hit = findClosestWallHit(from, dir, dist - 0.15, colliders);
  return hit >= dist - 0.2;
}

export function wrapAngleRad(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

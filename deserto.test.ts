import assert from 'node:assert/strict';
import test from 'node:test';
import { hasLineOfSight, resolveCylinderXZ } from '../physics';
import { PLAYER_CONFIG } from '../types';
import { DESERTO_MAP } from './deserto';

test('Deserto has 5 attack spawns and 5 defense spawns inside buy zones', () => {
  assert.equal(DESERTO_MAP.attackSpawns.length, 5);
  assert.equal(DESERTO_MAP.defenseSpawns.length, 5);

  const atkZone = DESERTO_MAP.buyZones.find((z) => z.team === 'attack');
  const defZone = DESERTO_MAP.buyZones.find((z) => z.team === 'defense');
  assert.ok(atkZone, 'Attack buy zone must exist');
  assert.ok(defZone, 'Defense buy zone must exist');

  for (const s of DESERTO_MAP.attackSpawns) {
    assert.ok(
      s.x >= atkZone.minX && s.x <= atkZone.maxX && s.z >= atkZone.minZ && s.z <= atkZone.maxZ,
      `Attack spawn (${s.x}, ${s.z}) must lie inside attack buy zone`,
    );
  }
  for (const s of DESERTO_MAP.defenseSpawns) {
    assert.ok(
      s.x >= defZone.minX && s.x <= defZone.maxX && s.z >= defZone.minZ && s.z <= defZone.maxZ,
      `Defense spawn (${s.x}, ${s.z}) must lie inside defense buy zone`,
    );
  }
});

test('Deserto bomb sites A and B are clearly defined and well separated', () => {
  const siteA = DESERTO_MAP.bombSites.find((s) => s.id === 'A');
  const siteB = DESERTO_MAP.bombSites.find((s) => s.id === 'B');
  assert.ok(siteA && siteB, 'Both Bomb Site A and B must exist');
  const dist = Math.hypot(siteA.x - siteB.x, siteA.z - siteB.z);
  assert.ok(dist >= 35, `Expected A and B separated by >=35m, got ${dist.toFixed(1)}m`);
});

test('Deserto guarantees ZERO direct line-of-sight from Attack spawn to Defense spawn', () => {
  const eyeY = PLAYER_CONFIG.eyeHeight;
  for (const atk of DESERTO_MAP.attackSpawns) {
    for (const def of DESERTO_MAP.defenseSpawns) {
      const visible = hasLineOfSight(
        { x: atk.x, y: eyeY, z: atk.z },
        { x: def.x, y: eyeY, z: def.z },
        DESERTO_MAP.colliders,
      );
      assert.equal(
        visible,
        false,
        `Spawn pair ATK(${atk.x},${atk.z}) -> DEF(${def.x},${def.z}) must NOT have direct LOS`,
      );
    }
  }
});

test('Deserto player, team, bot spawns, and waypoints are clear of solid colliders', () => {
  const checkFree = (label: string, x: number, z: number, radius = PLAYER_CONFIG.radius) => {
    const resolved = resolveCylinderXZ(
      x,
      0,
      z,
      radius,
      PLAYER_CONFIG.eyeHeight,
      DESERTO_MAP.colliders,
      DESERTO_MAP.halfSize,
    );
    const drift = Math.hypot(resolved.x - x, resolved.z - z);
    assert.ok(
      drift < 0.05,
      `${label} (${x}, ${z}) clips collider — pushed by ${drift.toFixed(3)}m to (${resolved.x.toFixed(2)}, ${resolved.z.toFixed(2)})`,
    );
  };

  checkFree('playerSpawn', DESERTO_MAP.playerSpawn.position.x, DESERTO_MAP.playerSpawn.position.z);
  DESERTO_MAP.attackSpawns.forEach((s, i) => checkFree(`attackSpawn[${i}]`, s.x, s.z));
  DESERTO_MAP.defenseSpawns.forEach((s, i) => checkFree(`defenseSpawn[${i}]`, s.x, s.z));
  DESERTO_MAP.botSpawns.forEach((b) => checkFree(`botSpawn:${b.id}`, b.spawn.x, b.spawn.z, 0.5));
  DESERTO_MAP.waypoints.forEach((w) => checkFree(`waypoint:${w.id}`, w.x, w.z, 0.48));
});

test('Deserto waypoint graph connects all lanes, connectors, tunnel, and both bomb sites', () => {
  const byId = new Map(DESERTO_MAP.waypoints.map((w) => [w.id, w]));
  for (const w of DESERTO_MAP.waypoints) {
    for (const n of w.neighbors) {
      assert.ok(byId.has(n), `Waypoint ${w.id} references unknown neighbor ${n}`);
    }
  }

  const visited = new Set<string>(['atk_mid']);
  const queue = ['atk_mid'];
  while (queue.length > 0) {
    const id = queue.shift()!;
    const node = byId.get(id)!;
    for (const next of node.neighbors) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }

  for (const key of ['def_mid', 'site_a', 'site_b', 'mid_c', 'tun_m', 'long_m', 'lig_b', 'lig_a']) {
    assert.ok(visited.has(key), `Waypoint ${key} must be reachable from atk_mid`);
  }
});

test('Deserto includes jumpable crates and overhead tunnels with generous headroom', () => {
  const jumpSpots = DESERTO_MAP.colliders.filter((c) => c.walkableTop && c.maxY >= 0.6 && c.maxY <= 1.32);
  assert.ok(jumpSpots.length >= 10, `Expected >=10 jumpable spots, got ${jumpSpots.length}`);

  assert.ok(DESERTO_MAP.tunnels.length >= 1, 'Deserto must define overhead tunnel geometry');
  for (const t of DESERTO_MAP.tunnels) {
    assert.ok(t.clearanceY >= 3.0, `Tunnel ${t.id} clearance ${t.clearanceY}m must be >= 3.0m`);
  }
});

test('Deserto: CT nao ve as bombas, A nao ve B e todos os pontos sao alcancaveis', () => {
  const y = PLAYER_CONFIG.eyeHeight;
  const see = (a: { x: number; z: number }, b: { x: number; z: number }) =>
    hasLineOfSight({ x: a.x, y, z: a.z }, { x: b.x, y, z: b.z }, DESERTO_MAP.colliders);
  const [a, b] = DESERTO_MAP.bombSites.map((s) => {
    const pts: { x: number; z: number }[] = [];
    for (let x = -s.halfW; x <= s.halfW; x += 2) for (let z = -s.halfD; z <= s.halfD; z += 2) pts.push({ x: s.x + x, z: s.z + z });
    return pts;
  });
  let ct = 0;
  let ab = 0;
  for (const d of DESERTO_MAP.defenseSpawns) for (const p of [...a, ...b]) if (see(d, p)) ct++;
  for (const p of a) for (const q of b) if (see(p, q)) ab++;
  assert.deepEqual([ct, ab], [0, 0]);
  const byId = new Map(DESERTO_MAP.waypoints.map((w) => [w.id, w]));
  const seen = new Set(['atk_mid']);
  for (const id of seen) byId.get(id)!.neighbors.forEach((n) => seen.add(n));
  assert.equal(seen.size, byId.size);
});

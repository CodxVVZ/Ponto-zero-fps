import * as THREE from 'three';
import { ARENA_MAP } from './maps/arena';
import { BombSiteZone, BuyZone, GameMapDef } from './maps/types';
import { ProceduralTextureSet } from './textures';
import { AabbCollider } from './types';

export interface BuiltMap {
  group: THREE.Group;
  radarDish: THREE.Object3D | null;
  bulletMeshes: THREE.Object3D[];
  dispose: () => void;
}

/**
 * Generates a crisp painted floor stencil texture for Bomb Sites (A / B) with
 * diagonal hazard corners and high-contrast center letter.
 */
function createBombSiteTexture(site: BombSiteZone): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);

    // Subtle tinted zone wash
    ctx.fillStyle = site.id === 'A' ? 'rgba(224, 100, 47, 0.16)' : 'rgba(69, 181, 196, 0.16)';
    ctx.fillRect(10, 10, 236, 236);

    // Dashed tactical border
    ctx.strokeStyle = site.color;
    ctx.lineWidth = 10;
    ctx.setLineDash([22, 12]);
    ctx.strokeRect(14, 14, 228, 228);
    ctx.setLineDash([]);

    // Solid corner brackets
    ctx.lineWidth = 14;
    const c = 36;
    const corners: Array<[number, number, number, number]> = [
      [14, 14, 1, 1],
      [242, 14, -1, 1],
      [14, 242, 1, -1],
      [242, 242, -1, -1],
    ];
    for (const [x, y, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x + sx * c, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + sy * c);
      ctx.stroke();
    }

    // Center stenciled site letter
    ctx.font = '900 132px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(16, 22, 28, 0.6)';
    ctx.strokeText(site.id, 128, 134);
    ctx.fillStyle = site.color;
    ctx.fillText(site.id, 128, 134);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

/**
 * Generates a painted stencil banner sign texture ("A" or "B") mounted above site walls.
 */
function createSiteBannerTexture(site: BombSiteZone): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#18222c';
    ctx.fillRect(0, 0, 256, 96);
    ctx.fillStyle = site.color;
    ctx.fillRect(0, 0, 256, 12);
    ctx.fillRect(0, 84, 256, 12);
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f7f3ea';
    ctx.fillText(site.label, 128, 50);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a subtle dashed ground pad marking a team Buy Zone.
 */
function createBuyZoneTexture(zone: BuyZone): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 128);
    ctx.fillStyle = zone.team === 'attack' ? 'rgba(245, 184, 46, 0.14)' : 'rgba(94, 242, 214, 0.14)';
    ctx.fillRect(6, 6, 244, 116);
    ctx.strokeStyle = zone.color;
    ctx.lineWidth = 6;
    ctx.setLineDash([16, 10]);
    ctx.strokeRect(8, 8, 240, 112);
    ctx.setLineDash([]);
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = zone.color;
    ctx.fillText(zone.team === 'attack' ? 'ATAQUE · COMPRA' : 'DEFESA · COMPRA', 128, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds any GameMapDef using shared geometries/materials and InstancedMesh batching
 * for repeated props (walls/caps, crates, barrels, sandbags, mesas, rocks, palms, poles).
 */
export function buildMap(
  mapDef: GameMapDef,
  textures: ProceduralTextureSet,
  castShadows: boolean,
): BuiltMap {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  const isDesert = mapDef.theme === 'deserto';
  const H = mapDef.halfSize;

  // Clone repeating floor texture scale gently for larger 68x68 maps without extra image memory
  const floorColor = isDesert ? track(textures.groundColor.clone()) : textures.groundColor;
  const floorBump = isDesert ? track(textures.groundBump.clone()) : textures.groundBump;
  if (isDesert) {
    floorColor.repeat.set(9, 9);
    floorColor.needsUpdate = true;
    floorBump.repeat.set(9, 9);
    floorBump.needsUpdate = true;
  }

  const floorMat = track(
    new THREE.MeshStandardMaterial({
      color: isDesert ? 0xf2e3c6 : 0xffffff,
      map: floorColor,
      bumpMap: floorBump,
      bumpScale: 0.04,
      roughness: 0.93,
      metalness: 0.0,
    }),
  );

  const outerSandMat = track(
    new THREE.MeshStandardMaterial({
      color: isDesert ? 0xdec092 : 0xd8bc95,
      roughness: 0.97,
      metalness: 0.0,
      flatShading: true,
    }),
  );

  const wallMat = track(
    new THREE.MeshStandardMaterial({
      color: isDesert ? 0xf0d7b1 : 0xffffff,
      map: textures.wallColor,
      roughness: 0.87,
      metalness: 0.03,
    }),
  );

  const wallDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc29e74,
      map: textures.wallColor,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );

  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: isDesert ? 0x7c5a3f : 0x3b4956,
      roughness: 0.62,
      metalness: isDesert ? 0.14 : 0.45,
    }),
  );

  const metalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b4956,
      roughness: 0.48,
      metalness: 0.48,
    }),
  );

  const accentTealMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2d6d7a,
      roughness: 0.54,
      metalness: 0.22,
    }),
  );

  const accentOrangeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd16a38,
      roughness: 0.52,
      metalness: 0.14,
    }),
  );

  const sandbagMat = track(
    new THREE.MeshStandardMaterial({
      color: isDesert ? 0xc2a878 : 0xb7a078,
      roughness: 0.95,
      metalness: 0.0,
      flatShading: true,
    }),
  );

  const barrierMat = track(
    new THREE.MeshStandardMaterial({
      color: isDesert ? 0xcbc2b2 : 0xbcb7ad,
      roughness: 0.86,
      metalness: 0.05,
    }),
  );

  const crateBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.crateColor,
      roughness: 0.66,
      metalness: 0.2,
    }),
  );

  const barrelBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.55,
    }),
  );

  const contactMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );

  // Extended desert plateau beyond playable bounds
  const outerSize = Math.max(240, H * 6.5);
  const outerGeo = track(new THREE.PlaneGeometry(outerSize, outerSize, 1, 1));
  const outerGround = new THREE.Mesh(outerGeo, outerSandMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.06;
  outerGround.receiveShadow = false;
  group.add(outerGround);

  // Main playable slab
  const courtGeo = track(new THREE.PlaneGeometry(H * 2, H * 2, 1, 1));
  const courtFloor = new THREE.Mesh(courtGeo, floorMat);
  courtFloor.rotation.x = -Math.PI / 2;
  courtFloor.position.y = 0;
  courtFloor.receiveShadow = castShadows;
  group.add(courtFloor);

  // Shared reusable primitive geometries
  const boxGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const cylGeo = track(new THREE.CylinderGeometry(0.42, 0.42, 1, 10));
  const shadowDiscGeo = track(new THREE.CircleGeometry(0.9, 12));

  // Bucket colliders by kind so repeated props render via InstancedMesh (minimal draw calls!)
  const walls: AabbCollider[] = [];
  const pillars: AabbCollider[] = [];
  const towers: AabbCollider[] = [];
  const crates: AabbCollider[] = [];
  const barriers: AabbCollider[] = [];
  const sandbags: AabbCollider[] = [];
  const barrels: AabbCollider[] = [];

  for (const c of mapDef.colliders) {
    switch (c.kind) {
      case 'wall':
        walls.push(c);
        break;
      case 'pillar':
        pillars.push(c);
        break;
      case 'tower':
        towers.push(c);
        break;
      case 'crate':
        crates.push(c);
        break;
      case 'barrier':
        barriers.push(c);
        break;
      case 'sandbag':
        sandbags.push(c);
        break;
      case 'barrel':
        barrels.push(c);
        break;
      default:
        walls.push(c);
        break;
    }
  }

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const bulletMeshes: THREE.Object3D[] = [];

  const addBoxInstances = (
    list: AabbCollider[],
    material: THREE.Material,
    useColorTint: boolean,
    defaultColor: number,
    shadows: boolean,
  ): THREE.InstancedMesh | null => {
    if (list.length === 0) return null;
    const mesh = new THREE.InstancedMesh(boxGeo, material, list.length);
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      dummy.position.set((c.minX + c.maxX) * 0.5, (c.minY + c.maxY) * 0.5, (c.minZ + c.maxZ) * 0.5);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(c.maxX - c.minX, c.maxY - c.minY, c.maxZ - c.minZ);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (useColorTint) {
        tint.setHex(c.color ?? defaultColor);
        mesh.setColorAt(i, tint);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    bulletMeshes.push(mesh);
    return mesh;
  };

  // Walls + pillars + coping caps (instanced!)
  addBoxInstances(walls, wallMat, false, 0xffffff, castShadows);
  addBoxInstances(pillars, wallMat, false, 0xffffff, castShadows);
  addBoxInstances(towers, accentTealMat, false, 0x2d6d7a, castShadows);

  const cappedWalls = [...walls, ...pillars];
  if (cappedWalls.length > 0) {
    const caps = new THREE.InstancedMesh(boxGeo, trimMat, cappedWalls.length);
    for (let i = 0; i < cappedWalls.length; i++) {
      const c = cappedWalls[i];
      dummy.position.set((c.minX + c.maxX) * 0.5, c.maxY + 0.08, (c.minZ + c.maxZ) * 0.5);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(c.maxX - c.minX + 0.14, 0.16, c.maxZ - c.minZ + 0.14);
      dummy.updateMatrix();
      caps.setMatrixAt(i, dummy.matrix);
    }
    caps.instanceMatrix.needsUpdate = true;
    caps.computeBoundingSphere();
    group.add(caps);
  }

  // Crates + base trim frames (instanced with per-instance color!)
  addBoxInstances(crates, crateBaseMat, true, 0x3f6e78, castShadows);
  const groundedCrates = crates.filter((c) => c.minY === 0);
  if (groundedCrates.length > 0) {
    const frames = new THREE.InstancedMesh(boxGeo, trimMat, groundedCrates.length);
    for (let i = 0; i < groundedCrates.length; i++) {
      const c = groundedCrates[i];
      dummy.position.set((c.minX + c.maxX) * 0.5, 0.07, (c.minZ + c.maxZ) * 0.5);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(c.maxX - c.minX + 0.06, 0.14, c.maxZ - c.minZ + 0.06);
      dummy.updateMatrix();
      frames.setMatrixAt(i, dummy.matrix);
    }
    frames.instanceMatrix.needsUpdate = true;
    frames.computeBoundingSphere();
    group.add(frames);
  }

  // Barriers + orange top stripe (instanced!)
  addBoxInstances(barriers, barrierMat, false, 0xbcb7ad, castShadows);
  if (barriers.length > 0) {
    const stripes = new THREE.InstancedMesh(boxGeo, accentOrangeMat, barriers.length);
    for (let i = 0; i < barriers.length; i++) {
      const c = barriers[i];
      dummy.position.set((c.minX + c.maxX) * 0.5, c.maxY - 0.14, (c.minZ + c.maxZ) * 0.5);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(c.maxX - c.minX + 0.04, 0.16, c.maxZ - c.minZ + 0.04);
      dummy.updateMatrix();
      stripes.setMatrixAt(i, dummy.matrix);
    }
    stripes.instanceMatrix.needsUpdate = true;
    stripes.computeBoundingSphere();
    group.add(stripes);
  }

  // Sandbags + upper ridge (instanced!)
  addBoxInstances(sandbags, sandbagMat, false, 0xb7a078, castShadows);
  if (sandbags.length > 0) {
    const ridges = new THREE.InstancedMesh(boxGeo, sandbagMat, sandbags.length);
    for (let i = 0; i < sandbags.length; i++) {
      const c = sandbags[i];
      dummy.position.set((c.minX + c.maxX) * 0.5, c.maxY - 0.11, (c.minZ + c.maxZ) * 0.5);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set((c.maxX - c.minX) * 0.86, 0.24, (c.maxZ - c.minZ) * 0.72);
      dummy.updateMatrix();
      ridges.setMatrixAt(i, dummy.matrix);
    }
    ridges.instanceMatrix.needsUpdate = true;
    ridges.computeBoundingSphere();
    group.add(ridges);
  }

  // Barrels + metal ribs + contact shadows (instanced!)
  if (barrels.length > 0) {
    const bodies = new THREE.InstancedMesh(cylGeo, barrelBaseMat, barrels.length);
    const ribs = new THREE.InstancedMesh(cylGeo, metalMat, barrels.length * 2);
    const shadows = new THREE.InstancedMesh(shadowDiscGeo, contactMat, barrels.length);
    bodies.castShadow = castShadows;
    bodies.receiveShadow = castShadows;

    for (let i = 0; i < barrels.length; i++) {
      const c = barrels[i];
      const cx = (c.minX + c.maxX) * 0.5;
      const cz = (c.minZ + c.maxZ) * 0.5;
      const h = c.maxY - c.minY;

      dummy.position.set(cx, c.minY + h * 0.5, cz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix);
      tint.setHex(c.color ?? 0xb84a39);
      bodies.setColorAt(i, tint);

      dummy.scale.set(1.06, 0.08, 1.06);
      dummy.position.set(cx, c.minY + h * 0.25, cz);
      dummy.updateMatrix();
      ribs.setMatrixAt(i * 2, dummy.matrix);
      dummy.position.set(cx, c.minY + h * 0.72, cz);
      dummy.updateMatrix();
      ribs.setMatrixAt(i * 2 + 1, dummy.matrix);

      dummy.position.set(cx, 0.018, cz);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.setScalar(0.65);
      dummy.updateMatrix();
      shadows.setMatrixAt(i, dummy.matrix);
    }
    bodies.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    ribs.instanceMatrix.needsUpdate = true;
    shadows.instanceMatrix.needsUpdate = true;
    bodies.computeBoundingSphere();
    group.add(bodies, ribs, shadows);
    bulletMeshes.push(bodies);
  }

  // Tunnel roofs & connector arches (purely overhead visuals so walking/sight inside stays clear)
  if (mapDef.tunnels.length > 0) {
    const roofMesh = new THREE.InstancedMesh(boxGeo, wallDarkMat, mapDef.tunnels.length);
    const beamList: Array<{ x: number; y: number; z: number; sx: number; sz: number }> = [];

    for (let i = 0; i < mapDef.tunnels.length; i++) {
      const t = mapDef.tunnels[i];
      const w = t.maxX - t.minX;
      const d = t.maxZ - t.minZ;
      const cx = (t.minX + t.maxX) * 0.5;
      const cz = (t.minZ + t.maxZ) * 0.5;
      dummy.position.set(cx, t.clearanceY + t.thickness * 0.5, cz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(w, t.thickness, d);
      dummy.updateMatrix();
      roofMesh.setMatrixAt(i, dummy.matrix);

      // Transverse wood/steel support beams under tunnel ceiling
      const step = d > 10 ? 4.2 : 3.0;
      for (let bz = t.minZ + 0.6; bz <= t.maxZ - 0.4; bz += step) {
        beamList.push({ x: cx, y: t.clearanceY - 0.14, z: bz, sx: w * 0.98, sz: 0.36 });
      }
    }
    roofMesh.castShadow = castShadows;
    roofMesh.receiveShadow = castShadows;
    roofMesh.instanceMatrix.needsUpdate = true;
    group.add(roofMesh);

    if (beamList.length > 0) {
      const beams = new THREE.InstancedMesh(boxGeo, trimMat, beamList.length);
      for (let i = 0; i < beamList.length; i++) {
        const b = beamList[i];
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(b.sx, 0.28, b.sz);
        dummy.updateMatrix();
        beams.setMatrixAt(i, dummy.matrix);
      }
      beams.instanceMatrix.needsUpdate = true;
      group.add(beams);
    }
  }

  // Market cloth awnings for sandstone village atmosphere (instanced!)
  if (mapDef.awnings.length > 0) {
    const awningMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.9,
        metalness: 0.0,
        side: THREE.DoubleSide,
      }),
    );
    const awnings = new THREE.InstancedMesh(boxGeo, awningMat, mapDef.awnings.length);
    for (let i = 0; i < mapDef.awnings.length; i++) {
      const a = mapDef.awnings[i];
      dummy.position.set(a.x, a.y, a.z);
      dummy.rotation.set(0.14, 0, 0);
      dummy.scale.set(a.w, 0.08, a.d);
      dummy.updateMatrix();
      awnings.setMatrixAt(i, dummy.matrix);
      tint.setHex(a.color);
      awnings.setColorAt(i, tint);
    }
    awnings.instanceMatrix.needsUpdate = true;
    if (awnings.instanceColor) awnings.instanceColor.needsUpdate = true;
    group.add(awnings);
  }

  // Bomb site painted decals + overhead beacons/banners
  for (const site of mapDef.bombSites) {
    const decalTex = track(createBombSiteTexture(site));
    const decalMat = track(
      new THREE.MeshBasicMaterial({
        map: decalTex,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const decalGeo = track(new THREE.PlaneGeometry(site.halfW * 2, site.halfD * 2));
    const decal = new THREE.Mesh(decalGeo, decalMat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(site.x, 0.03, site.z);
    group.add(decal);

    // Tall overhead painted sign banner on site so A & B are recognizable across lanes
    const bannerTex = track(createSiteBannerTexture(site));
    const bannerMat = track(
      new THREE.MeshBasicMaterial({
        map: bannerTex,
        side: THREE.DoubleSide,
      }),
    );
    const poleGeo = track(new THREE.CylinderGeometry(0.08, 0.1, 4.9, 6));
    const pole = new THREE.Mesh(poleGeo, metalMat);
    const poleX = site.id === 'A' ? site.x + 2.8 : site.x - 2.8;
    const poleZ = site.z - site.halfD + 0.6;
    pole.position.set(poleX, 2.45, poleZ);
    group.add(pole);

    const signGeo = track(new THREE.PlaneGeometry(3.2, 1.2));
    const sign = new THREE.Mesh(signGeo, bannerMat);
    sign.position.set(poleX, 4.5, poleZ);
    group.add(sign);
  }

  // Buy zone painted ground pads
  for (const zone of mapDef.buyZones) {
    const zTex = track(createBuyZoneTexture(zone));
    const zMat = track(
      new THREE.MeshBasicMaterial({
        map: zTex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const zw = zone.maxX - zone.minX;
    const zd = zone.maxZ - zone.minZ;
    const zGeo = track(new THREE.PlaneGeometry(zw, zd));
    const pad = new THREE.Mesh(zGeo, zMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set((zone.minX + zone.maxX) * 0.5, 0.025, (zone.minZ + zone.maxZ) * 0.5);
    group.add(pad);
  }

  // Arena-specific subtle lane lines & central rotating radar tower landmark
  let radarDish: THREE.Object3D | null = null;
  if (mapDef.id === 'arena') {
    const markingMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x3b4d5c,
        roughness: 0.9,
        metalness: 0.0,
        transparent: true,
        opacity: 0.34,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const midLine = new THREE.Mesh(track(new THREE.PlaneGeometry(0.28, 32)), markingMat);
    midLine.rotation.x = -Math.PI / 2;
    midLine.position.set(0, 0.02, 2.5);
    group.add(midLine);

    const centerRing = new THREE.Mesh(track(new THREE.RingGeometry(4.2, 4.55, 24)), markingMat);
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.set(0, 0.022, -2.5);
    group.add(centerRing);

    const spawnPad = new THREE.Mesh(
      track(new THREE.PlaneGeometry(4.4, 2.4)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0x2d6d7a,
          roughness: 0.85,
          transparent: true,
          opacity: 0.32,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      ),
    );
    spawnPad.rotation.x = -Math.PI / 2;
    spawnPad.position.set(0, 0.022, 16.5);
    group.add(spawnPad);

    radarDish = buildArenaRadarTower(group, wallMat, metalMat, accentTealMat, accentOrangeMat, castShadows, track);

    const edge = H - 0.2;
    const northBeam = new THREE.Mesh(track(new THREE.BoxGeometry(H * 2, 0.14, 0.14)), metalMat);
    northBeam.position.set(0, 4.6, -edge);
    group.add(northBeam);

    const flagMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd16a38,
        roughness: 0.75,
        side: THREE.DoubleSide,
      }),
    );
    const bannerA = new THREE.Mesh(track(new THREE.PlaneGeometry(3.6, 0.75)), flagMat);
    bannerA.position.set(-10.5, 2.55, -H + 0.65);
    group.add(bannerA);
    const bannerB = new THREE.Mesh(track(new THREE.PlaneGeometry(3.6, 0.75)), accentTealMat);
    bannerB.position.set(10.5, 2.55, -H + 0.65);
    group.add(bannerB);
  } else {
    // Deserto central courtyard mosaic strip (helps players read Meio lane fast!)
    const laneMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x9b7a52,
        roughness: 0.94,
        transparent: true,
        opacity: 0.35,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const midPath = new THREE.Mesh(track(new THREE.PlaneGeometry(3.2, 26)), laneMat);
    midPath.rotation.x = -Math.PI / 2;
    midPath.position.set(0, 0.02, 2.0);
    group.add(midPath);

    // Tactical wayfinding mural painted on Attack spawn shield wall (← B TÚNEL | LONGA A →)
    const muralCanvas = document.createElement('canvas');
    muralCanvas.width = 512;
    muralCanvas.height = 160;
    const mctx = muralCanvas.getContext('2d');
    if (mctx) {
      mctx.clearRect(0, 0, 512, 160);
      mctx.fillStyle = 'rgba(24, 34, 44, 0.86)';
      mctx.fillRect(10, 18, 492, 124);
      mctx.fillStyle = '#45b5c4';
      mctx.fillRect(10, 18, 240, 10);
      mctx.fillStyle = '#f07e42';
      mctx.fillRect(262, 18, 240, 10);
      mctx.fillStyle = 'rgba(255,255,255,0.22)';
      mctx.fillRect(255, 34, 2, 92);

      mctx.font = '900 44px system-ui, sans-serif';
      mctx.textAlign = 'center';
      mctx.textBaseline = 'middle';
      mctx.fillStyle = '#5eead4';
      mctx.fillText('← B', 130, 74);
      mctx.fillStyle = '#ff9666';
      mctx.fillText('A →', 382, 74);

      mctx.font = '700 21px system-ui, sans-serif';
      mctx.fillStyle = '#e8eef2';
      mctx.fillText('TÚNEL · MEIO', 130, 118);
      mctx.fillText('LONGA · CURTA', 382, 118);
    }
    const muralTex = track(new THREE.CanvasTexture(muralCanvas));
    muralTex.colorSpace = THREE.SRGBColorSpace;
    const muralMat = track(
      new THREE.MeshBasicMaterial({
        map: muralTex,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const mural = new THREE.Mesh(track(new THREE.PlaneGeometry(7.2, 2.25)), muralMat);
    mural.position.set(0, 2.55, 19.34);
    group.add(mural);

    // Distant village minarets / silhouette towers outside perimeter for rich desert skyline
    const towerGeo = track(new THREE.BoxGeometry(4.2, 12, 4.2));
    const domeGeo = track(new THREE.ConeGeometry(2.6, 3.0, 6));
    const silhouetteCoords: Array<[number, number, number]> = [
      [-48, -32, 1.2],
      [48, -30, 1.1],
      [-52, 24, 0.9],
      [50, 28, 1.0],
    ];
    const towersBg = new THREE.InstancedMesh(towerGeo, wallDarkMat, silhouetteCoords.length);
    const domesBg = new THREE.InstancedMesh(domeGeo, accentTealMat, silhouetteCoords.length);
    for (let i = 0; i < silhouetteCoords.length; i++) {
      const [tx, tz, sc] = silhouetteCoords[i];
      dummy.position.set(tx, 6 * sc - 0.2, tz);
      dummy.rotation.set(0, i * 0.4, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      towersBg.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 12 * sc + 1.2 * sc, tz);
      dummy.updateMatrix();
      domesBg.setMatrixAt(i, dummy.matrix);
    }
    towersBg.instanceMatrix.needsUpdate = true;
    domesBg.instanceMatrix.needsUpdate = true;
    group.add(towersBg, domesBg);
  }

  // Instanced exterior palm trees (trunks + 5 low-poly fronds each)
  if (mapDef.palmPositions.length > 0) {
    const pCount = mapDef.palmPositions.length;
    const trunkGeo = track(new THREE.CylinderGeometry(0.18, 0.34, 6.2, 6));
    const trunkMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x7c5938,
        roughness: 0.95,
        flatShading: true,
      }),
    );
    const frondGeo = track(new THREE.BoxGeometry(0.65, 0.12, 3.2));
    const frondMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x527d42,
        roughness: 0.88,
        flatShading: true,
      }),
    );
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pCount);
    const fronds = new THREE.InstancedMesh(frondGeo, frondMat, pCount * 5);

    for (let i = 0; i < pCount; i++) {
      const p = mapDef.palmPositions[i];
      const topY = 6.0 * p.scale;
      dummy.position.set(p.x, topY * 0.5, p.z);
      dummy.rotation.set(0.05 * ((i % 3) - 1), i * 1.1, 0.04 * (i % 2 === 0 ? 1 : -1));
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      for (let f = 0; f < 5; f++) {
        const ang = (f / 5) * Math.PI * 2 + i * 0.5;
        dummy.position.set(
          p.x + Math.sin(ang) * 1.35 * p.scale,
          topY + 0.15,
          p.z + Math.cos(ang) * 1.35 * p.scale,
        );
        dummy.rotation.set(0.32, ang, 0);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        fronds.setMatrixAt(i * 5 + f, dummy.matrix);
      }
    }
    trunks.instanceMatrix.needsUpdate = true;
    fronds.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    fronds.computeBoundingSphere();
    group.add(trunks, fronds);
  }

  // Outer perimeter low-poly rock mesas & cliffs (InstancedMesh)
  const mesaGeo = track(new THREE.CylinderGeometry(0.55, 1.0, 1, 7));
  const mesaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.0,
      flatShading: true,
    }),
  );
  const mesaCount = isDesert ? 28 : 26;
  const mesas = new THREE.InstancedMesh(mesaGeo, mesaMat, mesaCount);
  const mesaPalette = [0xc48b63, 0xb57c57, 0xd19f74, 0x9e6c4e];

  for (let i = 0; i < mesaCount; i++) {
    const angle = (i / mesaCount) * Math.PI * 2 + (i % 3) * 0.08;
    const dist = H + 22 + ((i * 19) % 30);
    const height = 7 + ((i * 7) % 16);
    const rad = 6 + ((i * 5) % 9);
    dummy.position.set(Math.cos(angle) * dist, height * 0.5 - 0.5, Math.sin(angle) * dist);
    dummy.rotation.set(0, angle * 1.7, 0);
    dummy.scale.set(rad * (0.9 + (i % 3) * 0.12), height, rad * (0.85 + ((i + 1) % 3) * 0.14));
    dummy.updateMatrix();
    mesas.setMatrixAt(i, dummy.matrix);
    tint.setHex(mesaPalette[i % mesaPalette.length]);
    mesas.setColorAt(i, tint);
  }
  mesas.instanceMatrix.needsUpdate = true;
  if (mesas.instanceColor) mesas.instanceColor.needsUpdate = true;
  mesas.computeBoundingSphere();
  group.add(mesas);

  // Instanced desert boulders & low scrub bushes outside compound walls
  const rockGeo = track(new THREE.DodecahedronGeometry(1, 0));
  const rockMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.94,
      flatShading: true,
    }),
  );
  const rockCount = 28;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2 + 0.15;
    const dist = H + 5 + ((i * 11) % 15);
    const s = 0.75 + (i % 4) * 0.44;
    dummy.position.set(Math.cos(angle) * dist, s * 0.35 - 0.05, Math.sin(angle) * dist);
    dummy.rotation.set((i % 3) * 0.3, angle * 2.1, (i % 2) * 0.2);
    dummy.scale.set(s * 1.25, s * 0.65, s * 1.0);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    tint.setHex(i % 5 === 0 ? 0x67754f : 0xae9070);
    rocks.setColorAt(i, tint);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  group.add(rocks);

  // Perimeter security/lantern poles along courtyard walls (InstancedMesh)
  const poleGeo = track(new THREE.BoxGeometry(0.2, 2.2, 0.2));
  const poleCoords: Array<[number, number]> = [];
  const poleEdge = H - 0.2;
  const step = Math.round((H * 0.7) / 2);
  for (let k = -step; k <= step; k += step) {
    poleCoords.push([k, -poleEdge], [k, poleEdge], [-poleEdge, k], [poleEdge, k]);
  }
  const poles = new THREE.InstancedMesh(poleGeo, metalMat, poleCoords.length);
  for (let i = 0; i < poleCoords.length; i++) {
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.position.set(poleCoords[i][0], isDesert ? 5.9 : 3.8, poleCoords[i][1]);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
  }
  poles.instanceMatrix.needsUpdate = true;
  poles.computeBoundingSphere();
  group.add(poles);

  return {
    group,
    radarDish,
    bulletMeshes,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

function buildArenaRadarTower(
  group: THREE.Group,
  wallMat: THREE.MeshStandardMaterial,
  trimMat: THREE.MeshStandardMaterial,
  accentTealMat: THREE.MeshStandardMaterial,
  accentOrangeMat: THREE.MeshStandardMaterial,
  castShadows: boolean,
  track: <T extends { dispose: () => void }>(res: T) => T,
): THREE.Object3D {
  const towerTop = new THREE.Group();
  towerTop.position.set(0, 5.95, -2.5);

  const deckMesh = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.36, 3.2)), trimMat);
  deckMesh.position.y = 0.18;
  deckMesh.castShadow = castShadows;
  towerTop.add(deckMesh);

  const postGeo = track(new THREE.BoxGeometry(0.12, 0.8, 0.12));
  for (const [px, pz] of [
    [-1.45, -1.45],
    [1.45, -1.45],
    [-1.45, 1.45],
    [1.45, 1.45],
  ]) {
    const p = new THREE.Mesh(postGeo, accentOrangeMat);
    p.position.set(px, 0.72, pz);
    towerTop.add(p);
  }

  const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.7, 1.25, 1.7)), wallMat);
  cabin.position.y = 0.98;
  cabin.castShadow = castShadows;
  towerTop.add(cabin);

  const glass = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.78, 0.42, 1.78)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x26485e,
        roughness: 0.18,
        metalness: 0.75,
      }),
    ),
  );
  glass.position.y = 1.22;
  towerTop.add(glass);

  const roof = new THREE.Mesh(track(new THREE.ConeGeometry(1.75, 0.55, 4)), accentTealMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 1.88;
  towerTop.add(roof);

  const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.13, 2.2, 6)), trimMat);
  mast.position.y = 2.9;
  towerTop.add(mast);

  const radarDish = new THREE.Group();
  radarDish.position.y = 3.95;
  const dishBar = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.24, 0.14)), accentOrangeMat);
  const dishFinL = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.62, 0.36)), trimMat);
  dishFinL.position.x = -1.0;
  const dishFinR = dishFinL.clone();
  dishFinR.position.x = 1.0;
  radarDish.add(dishBar, dishFinL, dishFinR);
  towerTop.add(radarDish);

  const beacon = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.16, 0)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xff8a3d,
        emissive: 0xff6a1a,
        emissiveIntensity: 0.9,
        roughness: 0.3,
      }),
    ),
  );
  beacon.position.y = 4.28;
  towerTop.add(beacon);

  group.add(towerTop);
  return radarDish;
}

/** Backwards-compatible wrapper building the default Arena map */
export function buildTacticalMap(
  textures: ProceduralTextureSet,
  castShadows: boolean,
): BuiltMap {
  return buildMap(ARENA_MAP, textures, castShadows);
}

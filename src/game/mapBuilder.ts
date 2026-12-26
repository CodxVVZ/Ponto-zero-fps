import * as THREE from 'three';
import { MAP_COLLIDERS } from './mapData';
import { ProceduralTextureSet } from './textures';
import { AabbCollider, MAP_HALF_SIZE } from './types';

export interface BuiltMap {
  group: THREE.Group;
  radarDish: THREE.Object3D;
  bulletMeshes: THREE.Object3D[];
  dispose: () => void;
}

export function buildTacticalMap(
  textures: ProceduralTextureSet,
  castShadows: boolean,
): BuiltMap {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  // Shared materials calibrated for sunlit desert tactical readability
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.groundColor,
      bumpMap: textures.groundBump,
      bumpScale: 0.04,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const outerSandMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd8bc95,
      roughness: 0.96,
      metalness: 0.0,
      flatShading: true,
    }),
  );

  const wallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.wallColor,
      roughness: 0.85,
      metalness: 0.04,
    }),
  );

  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b4956,
      roughness: 0.48,
      metalness: 0.45,
    }),
  );

  const accentTealMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2d6d7a,
      roughness: 0.52,
      metalness: 0.25,
    }),
  );

  const accentOrangeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd16a38,
      roughness: 0.5,
      metalness: 0.15,
    }),
  );

  const sandbagMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb7a078,
      roughness: 0.94,
      metalness: 0.0,
      flatShading: true,
    }),
  );

  const barrierMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xbcb7ad,
      roughness: 0.86,
      metalness: 0.05,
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

  // Extended desert plateau beyond the playable courtyard so world never ends in a void
  const outerGeo = track(new THREE.PlaneGeometry(240, 240, 1, 1));
  const outerGround = new THREE.Mesh(outerGeo, outerSandMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.05;
  outerGround.receiveShadow = false;
  group.add(outerGround);

  // Main courtyard slab (slightly raised above outer sand to avoid Z-fighting)
  const courtGeo = track(new THREE.PlaneGeometry(MAP_HALF_SIZE * 2, MAP_HALF_SIZE * 2, 1, 1));
  const courtFloor = new THREE.Mesh(courtGeo, floorMat);
  courtFloor.rotation.x = -Math.PI / 2;
  courtFloor.position.y = 0;
  courtFloor.receiveShadow = castShadows;
  group.add(courtFloor);

  // Subtle painted tactical lane markings on courtyard floor (polygonOffset prevents Z-fight)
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
  const midLineGeo = track(new THREE.PlaneGeometry(0.28, 32));
  const midLine = new THREE.Mesh(midLineGeo, markingMat);
  midLine.rotation.x = -Math.PI / 2;
  midLine.position.set(0, 0.02, 2.5);
  group.add(midLine);

  const ringGeo = track(new THREE.RingGeometry(4.2, 4.55, 24));
  const centerRing = new THREE.Mesh(ringGeo, markingMat);
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.set(0, 0.022, -2.5);
  group.add(centerRing);

  const spawnPadGeo = track(new THREE.PlaneGeometry(4.4, 2.4));
  const spawnPadMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2d6d7a,
      roughness: 0.85,
      transparent: true,
      opacity: 0.32,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const spawnPad = new THREE.Mesh(spawnPadGeo, spawnPadMat);
  spawnPad.rotation.x = -Math.PI / 2;
  spawnPad.position.set(0, 0.022, 16.5);
  group.add(spawnPad);

  const crateMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const getCrateMat = (hex: number) => {
    const existing = crateMatCache.get(hex);
    if (existing) return existing;
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: hex,
        map: textures.crateColor,
        roughness: 0.62,
        metalness: 0.28,
      }),
    );
    crateMatCache.set(hex, mat);
    return mat;
  };

  const barrelMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const getBarrelMat = (hex: number) => {
    const existing = barrelMatCache.get(hex);
    if (existing) return existing;
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.42,
        metalness: 0.55,
      }),
    );
    barrelMatCache.set(hex, mat);
    return mat;
  };

  const shadowDiscGeo = track(new THREE.CircleGeometry(0.9, 12));
  const capGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const cylGeo = track(new THREE.CylinderGeometry(0.42, 0.42, 1, 10));
  const bulletMeshes: THREE.Object3D[] = [];

  for (const c of MAP_COLLIDERS) {
    buildColliderProp(c, {
      group,
      bulletMeshes,
      wallMat,
      trimMat,
      accentTealMat,
      accentOrangeMat,
      sandbagMat,
      barrierMat,
      contactMat,
      shadowDiscGeo,
      capGeo,
      cylGeo,
      getCrateMat,
      getBarrelMat,
      castShadows,
      track,
    });
  }

  // Tall Central Radar / Control Tower Landmark perched on center-pillar (y = 5.95)
  const towerTop = new THREE.Group();
  towerTop.position.set(0, 5.95, -2.5);

  const deckMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.2, 0.36, 3.2)),
    trimMat,
  );
  deckMesh.position.y = 0.18;
  deckMesh.castShadow = castShadows;
  towerTop.add(deckMesh);

  // Corner guardrail posts
  const postGeo = track(new THREE.BoxGeometry(0.12, 0.8, 0.12));
  const postCoords = [
    [-1.45, -1.45],
    [1.45, -1.45],
    [-1.45, 1.45],
    [1.45, 1.45],
  ];
  for (const [px, pz] of postCoords) {
    const p = new THREE.Mesh(postGeo, accentOrangeMat);
    p.position.set(px, 0.72, pz);
    towerTop.add(p);
  }
  // Control cabin housing
  const cabin = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.7, 1.25, 1.7)),
    wallMat,
  );
  cabin.position.y = 0.98;
  cabin.castShadow = castShadows;
  towerTop.add(cabin);

  // Tinted observation glass band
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

  // Slanted roof overhang
  const roof = new THREE.Mesh(
    track(new THREE.ConeGeometry(1.75, 0.55, 4)),
    accentTealMat,
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 1.88;
  towerTop.add(roof);

  // Mast + rotating radar dish assembly
  const mast = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.08, 0.13, 2.2, 6)),
    trimMat,
  );
  mast.position.y = 2.9;
  towerTop.add(mast);

  const radarDish = new THREE.Group();
  radarDish.position.y = 3.95;
  const dishBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.1, 0.24, 0.14)),
    accentOrangeMat,
  );
  const dishFinL = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.14, 0.62, 0.36)),
    trimMat,
  );
  dishFinL.position.x = -1.0;
  const dishFinR = dishFinL.clone();
  dishFinR.position.x = 1.0;
  radarDish.add(dishBar, dishFinL, dishFinR);
  towerTop.add(radarDish);

  // Small non-blinking static amber aviation beacon atop mast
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

  // Outer perimeter low-poly rock mesas & cliffs (InstancedMesh for minimal draw calls)
  const mesaGeo = track(new THREE.CylinderGeometry(0.55, 1.0, 1, 7));
  const mesaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.0,
      flatShading: true,
    }),
  );
  const mesaCount = 26;
  const mesas = new THREE.InstancedMesh(mesaGeo, mesaMat, mesaCount);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const mesaPalette = [0xc48b63, 0xb57c57, 0xd19f74, 0x9e6c4e];

  for (let i = 0; i < mesaCount; i++) {
    const angle = (i / mesaCount) * Math.PI * 2 + (i % 3) * 0.08;
    const dist = 42 + ((i * 19) % 28);
    const height = 6 + ((i * 7) % 14);
    const rad = 5 + ((i * 5) % 8);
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
    const dist = 26 + ((i * 11) % 14);
    const s = 0.7 + (i % 4) * 0.42;
    dummy.position.set(Math.cos(angle) * dist, s * 0.35 - 0.05, Math.sin(angle) * dist);
    dummy.rotation.set((i % 3) * 0.3, angle * 2.1, (i % 2) * 0.2);
    dummy.scale.set(s * 1.25, s * 0.65, s * 1.0);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    tint.setHex(i % 5 === 0 ? 0x67754f : 0xae9070); // occasional desert scrub tint
    rocks.setColorAt(i, tint);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  group.add(rocks);

  // Perimeter security light/fence poles along the courtyard edge (InstancedMesh)
  const poleGeo = track(new THREE.BoxGeometry(0.18, 2.2, 0.18));
  const poleCount = 16;
  const poles = new THREE.InstancedMesh(poleGeo, trimMat, poleCount);
  const edge = MAP_HALF_SIZE - 0.2;
  let pi = 0;
  for (let k = -15; k <= 15; k += 10) {
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.position.set(k, 3.8, -edge);
    dummy.updateMatrix();
    poles.setMatrixAt(pi++, dummy.matrix);
    dummy.position.set(k, 3.8, edge);
    dummy.updateMatrix();
    poles.setMatrixAt(pi++, dummy.matrix);
    dummy.position.set(-edge, 3.8, k);
    dummy.updateMatrix();
    poles.setMatrixAt(pi++, dummy.matrix);
    dummy.position.set(edge, 3.8, k);
    dummy.updateMatrix();
    poles.setMatrixAt(pi++, dummy.matrix);
  }
  poles.instanceMatrix.needsUpdate = true;
  poles.computeBoundingSphere();
  group.add(poles);

  // Simple low-poly perimeter cross cables/beams on north horizon for silhouette framing
  const northBeamGeo = track(new THREE.BoxGeometry(MAP_HALF_SIZE * 2, 0.14, 0.14));
  const northBeam = new THREE.Mesh(northBeamGeo, trimMat);
  northBeam.position.set(0, 4.6, -edge);
  group.add(northBeam);

  // Overhead tactical wire-frame sign bar on north wall ("SETOR A" visual color blocks, no font canvas cost)
  const flagMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd16a38,
      roughness: 0.75,
      side: THREE.DoubleSide,
    }),
  );
  const banner = new THREE.Mesh(track(new THREE.PlaneGeometry(3.6, 0.75)), flagMat);
  banner.position.set(-10.5, 2.55, -MAP_HALF_SIZE + 0.65);
  group.add(banner);
  const bannerB = new THREE.Mesh(track(new THREE.PlaneGeometry(3.6, 0.75)), accentTealMat);
  bannerB.position.set(10.5, 2.55, -MAP_HALF_SIZE + 0.65);
  group.add(bannerB);

  return {
    group,
    radarDish,
    bulletMeshes,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

interface BuilderCtx {
  group: THREE.Group;
  bulletMeshes: THREE.Object3D[];
  wallMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  accentTealMat: THREE.MeshStandardMaterial;
  accentOrangeMat: THREE.MeshStandardMaterial;
  sandbagMat: THREE.MeshStandardMaterial;
  barrierMat: THREE.MeshStandardMaterial;
  contactMat: THREE.MeshBasicMaterial;
  shadowDiscGeo: THREE.CircleGeometry;
  capGeo: THREE.BoxGeometry;
  cylGeo: THREE.CylinderGeometry;
  getCrateMat: (hex: number) => THREE.MeshStandardMaterial;
  getBarrelMat: (hex: number) => THREE.MeshStandardMaterial;
  castShadows: boolean;
  track: <T extends { dispose: () => void }>(res: T) => T;
}

function buildColliderProp(c: AabbCollider, ctx: BuilderCtx): void {
  const w = c.maxX - c.minX;
  const h = c.maxY - c.minY;
  const d = c.maxZ - c.minZ;
  const cx = (c.minX + c.maxX) * 0.5;
  const cy = (c.minY + c.maxY) * 0.5;
  const cz = (c.minZ + c.maxZ) * 0.5;

  if (c.kind === 'barrel') {
    const barrelGroup = new THREE.Group();
    barrelGroup.position.set(cx, c.minY, cz);
    const mat = ctx.getBarrelMat(c.color ?? 0xb84a39);
    const body = new THREE.Mesh(ctx.cylGeo, mat);
    body.scale.set(1, h, 1);
    body.position.y = h * 0.5;
    body.castShadow = ctx.castShadows;
    body.receiveShadow = ctx.castShadows;
    barrelGroup.add(body);

    // Accent metal ribs (composite detail)
    const ribA = new THREE.Mesh(ctx.cylGeo, ctx.trimMat);
    ribA.scale.set(1.06, 0.08, 1.06);
    ribA.position.y = h * 0.25;
    const ribB = ribA.clone();
    ribB.position.y = h * 0.72;
    barrelGroup.add(ribA, ribB);

    const shadow = new THREE.Mesh(ctx.shadowDiscGeo, ctx.contactMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    shadow.scale.setScalar(0.65);
    barrelGroup.add(shadow);

    ctx.group.add(barrelGroup);
    ctx.bulletMeshes.push(body);
    return;
  }

  let mat = ctx.wallMat;
  if (c.kind === 'crate') mat = ctx.getCrateMat(c.color ?? 0x3f6e78);
  else if (c.kind === 'sandbag') mat = ctx.sandbagMat;
  else if (c.kind === 'barrier') mat = ctx.barrierMat;
  else if (c.kind === 'tower') mat = ctx.accentTealMat;
  else if (c.kind === 'pillar') mat = ctx.wallMat;

  const mesh = new THREE.Mesh(ctx.capGeo, mat);
  mesh.position.set(cx, cy, cz);
  mesh.scale.set(w, h, d);
  mesh.castShadow = ctx.castShadows;
  mesh.receiveShadow = ctx.castShadows;
  ctx.group.add(mesh);
  ctx.bulletMeshes.push(mesh);

  // Add concrete/steel coping caps on walls & barriers for clean silhouette reads
  if (c.kind === 'wall' || c.kind === 'pillar') {
    const cap = new THREE.Mesh(ctx.capGeo, ctx.trimMat);
    cap.position.set(cx, c.maxY + 0.08, cz);
    cap.scale.set(w + 0.14, 0.16, d + 0.14);
    ctx.group.add(cap);
  } else if (c.kind === 'barrier') {
    const stripe = new THREE.Mesh(ctx.capGeo, ctx.accentOrangeMat);
    stripe.position.set(cx, c.maxY - 0.14, cz);
    stripe.scale.set(w + 0.03, 0.16, d + 0.03);
    ctx.group.add(stripe);
  } else if (c.kind === 'crate' && c.minY === 0) {
    const frame = new THREE.Mesh(ctx.capGeo, ctx.trimMat);
    frame.position.set(cx, 0.07, cz);
    frame.scale.set(w + 0.06, 0.14, d + 0.06);
    ctx.group.add(frame);
  } else if (c.kind === 'sandbag') {
    // Secondary upper sandbag ridge for low-poly layered silhouette
    const ridge = new THREE.Mesh(ctx.capGeo, ctx.sandbagMat);
    ridge.position.set(cx, c.maxY - 0.12, cz);
    ridge.scale.set(w * 0.88, 0.24, d * 0.72);
    ctx.group.add(ridge);
  }
}

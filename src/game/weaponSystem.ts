import * as THREE from 'three';
import { getCachedSkinTexture, getSkinDef, RARITY_META, SkinDef } from './skins';
import { WeaponId } from './weapons';

export interface WeaponRig {
  id: WeaponId;
  group: THREE.Group;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Group;
  magazine?: THREE.Object3D;
  magBaseY?: number;
  slideOrBolt?: THREE.Object3D;
  boltBaseZ?: number;
  boltAnimStyle?: 'slide' | 'pump' | 'bolt';
  adsOffset: THREE.Vector3;
  hipOffset: THREE.Vector3;
  flashScale: number;
  skinnableMeshes: THREE.Mesh[];
  currentSkinId: string;
}

export interface WeaponPaletteMaterials {
  polymer: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  silver: THREE.MeshStandardMaterial;
  tan: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  olive: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  redShell: THREE.MeshStandardMaterial;
  reticle: THREE.MeshBasicMaterial;
  glass: THREE.MeshStandardMaterial;
  flash: THREE.MeshBasicMaterial;
}

export function createWeaponPaletteMaterials(
  track: <T extends { dispose: () => void }>(r: T) => T,
): WeaponPaletteMaterials {
  return {
    polymer: track(new THREE.MeshStandardMaterial({ color: 0x252c34, roughness: 0.78, metalness: 0.08 })),
    steel: track(new THREE.MeshStandardMaterial({ color: 0x525d69, roughness: 0.3, metalness: 0.82 })),
    darkSteel: track(new THREE.MeshStandardMaterial({ color: 0x1a1f25, roughness: 0.35, metalness: 0.76 })),
    silver: track(new THREE.MeshStandardMaterial({ color: 0xaab4be, roughness: 0.22, metalness: 0.9 })),
    tan: track(new THREE.MeshStandardMaterial({ color: 0xb6956a, roughness: 0.68, metalness: 0.05 })),
    wood: track(new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.74, metalness: 0.04 })),
    olive: track(new THREE.MeshStandardMaterial({ color: 0x4b5c45, roughness: 0.72, metalness: 0.1 })),
    brass: track(new THREE.MeshStandardMaterial({ color: 0xd4a84f, roughness: 0.35, metalness: 0.75 })),
    redShell: track(new THREE.MeshStandardMaterial({ color: 0xb8372b, roughness: 0.55, metalness: 0.1 })),
    reticle: track(new THREE.MeshBasicMaterial({ color: 0x4ef0d0 })),
    glass: track(
      new THREE.MeshStandardMaterial({
        color: 0x2f7086,
        roughness: 0.1,
        metalness: 0.25,
        transparent: true,
        opacity: 0.42,
      }),
    ),
    flash: track(
      new THREE.MeshBasicMaterial({
        color: 0xffe082,
        transparent: true,
        opacity: 0.92,
      }),
    ),
  };
}

/**
 * Shared factory used by both the FPS viewmodel and the Loadout 3D rotating preview.
 * Keeps every gun silhouette 100% consistent across gameplay and customization.
 */
export function buildWeaponRig(
  id: WeaponId,
  mats: WeaponPaletteMaterials,
  track: <T extends { dispose: () => void }>(r: T) => T,
): WeaponRig {
  const spikeGeo = track(new THREE.ConeGeometry(0.042, 0.15, 4));
  const skinnableMeshes: THREE.Mesh[] = [];

  const registerSkinnable = (m: THREE.Mesh, mat: THREE.Material, fixed: boolean) => {
    m.userData.baseMat = mat;
    if (!fixed) skinnableMeshes.push(m);
    return m;
  };

  const makeFlash = (scale: number, z: number, y = 0.014): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(0, y, z);
    g.scale.setScalar(scale);
    const s1 = new THREE.Mesh(spikeGeo, mats.flash);
    s1.rotation.x = -Math.PI / 2;
    const s2 = new THREE.Mesh(spikeGeo, mats.flash);
    s2.scale.set(0.75, 0.9, 0.75);
    s2.rotation.z = Math.PI / 4;
    s2.rotation.x = -Math.PI / 2;
    g.add(s1, s2);
    g.visible = false;
    return g;
  };

  const box = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    fixed = false,
  ) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    return registerSkinnable(m, mat, fixed);
  };

  const cyl = (
    rt: number,
    rb: number,
    h: number,
    seg: number,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    rotX = Math.PI / 2,
    fixed = false,
  ) => {
    const m = new THREE.Mesh(track(new THREE.CylinderGeometry(rt, rb, h, seg)), mat);
    m.rotation.x = rotX;
    m.position.set(x, y, z);
    return registerSkinnable(m, mat, fixed);
  };

  switch (id) {
    case 'ak': {
      const g = new THREE.Group();
      g.add(box(0.068, 0.07, 0.34, mats.darkSteel, 0, 0.012, 0.02));
      g.add(box(0.066, 0.058, 0.19, mats.wood, 0, 0.008, -0.23));
      g.add(box(0.044, 0.032, 0.16, mats.darkSteel, 0, 0.048, -0.23));
      g.add(cyl(0.013, 0.013, 0.28, 8, mats.darkSteel, 0, 0.018, -0.42, Math.PI / 2, true));
      g.add(box(0.02, 0.048, 0.018, mats.darkSteel, 0, 0.044, -0.5, true));
      g.add(cyl(0.021, 0.016, 0.05, 6, mats.steel, 0, 0.018, -0.57, Math.PI / 2, true));
      const stock = box(0.048, 0.085, 0.2, mats.wood, 0, -0.02, 0.27);
      stock.rotation.x = 0.09;
      g.add(stock);
      const grip = box(0.034, 0.11, 0.044, mats.wood, 0, -0.085, 0.12);
      grip.rotation.x = 0.3;
      g.add(grip);
      const magGroup = new THREE.Group();
      magGroup.position.set(0, -0.085, -0.08);
      const m1 = box(0.038, 0.11, 0.062, mats.darkSteel, 0, 0, 0);
      m1.rotation.x = 0.22;
      const m2 = box(0.038, 0.1, 0.06, mats.steel, 0, -0.085, -0.025);
      m2.rotation.x = 0.48;
      magGroup.add(m1, m2);
      g.add(magGroup);
      const handle = box(0.026, 0.018, 0.055, mats.silver, 0.042, 0.026, -0.05, true);
      g.add(handle);
      const muzzleFlash = makeFlash(1.18, -0.63, 0.018);
      const muzzlePoint = new THREE.Object3D();
      muzzlePoint.position.set(0, 0.018, -0.58);
      g.add(muzzleFlash, muzzlePoint);
      return {
        id: 'ak',
        group: g,
        muzzlePoint,
        muzzleFlash,
        magazine: magGroup,
        magBaseY: -0.085,
        slideOrBolt: handle,
        boltBaseZ: -0.05,
        boltAnimStyle: 'slide',
        hipOffset: new THREE.Vector3(0, 0, 0),
        adsOffset: new THREE.Vector3(-0.24, 0.16, 0.05),
        flashScale: 1.18,
        skinnableMeshes,
        currentSkinId: 'ak_default',
      };
    }

    case 'm4': {
      const g = new THREE.Group();
      g.add(box(0.068, 0.068, 0.36, mats.steel, 0, 0.015, 0));
      g.add(box(0.062, 0.052, 0.24, mats.tan, 0, -0.032, 0.03));
      g.add(box(0.064, 0.058, 0.21, mats.polymer, 0, 0.01, -0.24));
      g.add(cyl(0.012, 0.013, 0.24, 8, mats.darkSteel, 0, 0.014, -0.39, Math.PI / 2, true));
      g.add(cyl(0.02, 0.016, 0.055, 6, mats.steel, 0, 0.014, -0.5, Math.PI / 2, true));
      g.add(box(0.034, 0.014, 0.42, mats.darkSteel, 0, 0.056, -0.06, true));
      g.add(box(0.048, 0.024, 0.088, mats.darkSteel, 0, 0.072, 0.015, true));
      g.add(box(0.008, 0.036, 0.066, mats.polymer, -0.022, 0.098, 0.015, true));
      g.add(box(0.008, 0.036, 0.066, mats.polymer, 0.022, 0.098, 0.015, true));
      g.add(box(0.052, 0.008, 0.066, mats.polymer, 0, 0.118, 0.015, true));
      const lens = new THREE.Mesh(track(new THREE.PlaneGeometry(0.038, 0.034)), mats.glass);
      lens.position.set(0, 0.1, 0.035);
      g.add(lens, box(0.005, 0.005, 0.005, mats.reticle, 0, 0.1, 0.028, true));
      const foregrip = box(0.034, 0.068, 0.044, mats.tan, 0, -0.048, -0.23);
      foregrip.rotation.x = 0.34;
      g.add(foregrip);
      const mag = box(0.038, 0.16, 0.064, mats.darkSteel, 0, -0.105, -0.06);
      mag.rotation.x = 0.14;
      g.add(mag);
      g.add(box(0.052, 0.082, 0.16, mats.polymer, 0, -0.005, 0.23));
      const grip = box(0.036, 0.11, 0.048, mats.polymer, 0, -0.088, 0.11);
      grip.rotation.x = 0.25;
      g.add(grip);
      const handle = box(0.022, 0.016, 0.048, mats.tan, -0.042, 0.026, -0.05, true);
      g.add(handle);
      const muzzleFlash = makeFlash(1.0, -0.56, 0.014);
      const muzzlePoint = new THREE.Object3D();
      muzzlePoint.position.set(0, 0.014, -0.54);
      g.add(muzzleFlash, muzzlePoint);
      return {
        id: 'm4',
        group: g,
        muzzlePoint,
        muzzleFlash,
        magazine: mag,
        magBaseY: -0.105,
        slideOrBolt: handle,
        boltBaseZ: -0.05,
        boltAnimStyle: 'slide',
        hipOffset: new THREE.Vector3(0, 0, 0),
        adsOffset: new THREE.Vector3(-0.24, 0.125, 0.09),
        flashScale: 1.0,
        skinnableMeshes,
        currentSkinId: 'm4_default',
      };
    }

    case 'sniper': {
      const g = new THREE.Group();
      g.add(box(0.066, 0.072, 0.44, mats.olive, 0, 0, 0.02));
      g.add(box(0.052, 0.045, 0.34, mats.darkSteel, 0, 0.034, -0.08));
      g.add(cyl(0.014, 0.016, 0.52, 8, mats.darkSteel, 0, 0.038, -0.49, Math.PI / 2, true));
      g.add(box(0.038, 0.032, 0.075, mats.steel, 0, 0.038, -0.76, true));
      g.add(cyl(0.024, 0.024, 0.24, 10, mats.darkSteel, 0, 0.095, -0.05));
      g.add(cyl(0.034, 0.024, 0.08, 10, mats.darkSteel, 0, 0.095, -0.19));
      g.add(cyl(0.029, 0.024, 0.06, 10, mats.darkSteel, 0, 0.095, 0.09));
      g.add(cyl(0.028, 0.028, 0.012, 10, mats.glass, 0, 0.095, 0.118, Math.PI / 2, true));
      g.add(box(0.018, 0.03, 0.024, mats.steel, 0, 0.066, -0.11, true));
      g.add(box(0.018, 0.03, 0.024, mats.steel, 0, 0.066, 0.01, true));
      g.add(box(0.058, 0.096, 0.22, mats.olive, 0, -0.012, 0.3));
      const grip = box(0.036, 0.1, 0.048, mats.olive, 0, -0.078, 0.15);
      grip.rotation.x = 0.22;
      g.add(grip);
      const mag = box(0.042, 0.11, 0.082, mats.darkSteel, 0, -0.075, -0.04);
      g.add(mag);
      g.add(cyl(0.007, 0.007, 0.2, 6, mats.darkSteel, -0.028, -0.028, -0.34, Math.PI / 2, true));
      g.add(cyl(0.007, 0.007, 0.2, 6, mats.darkSteel, 0.028, -0.028, -0.34, Math.PI / 2, true));
      const boltGroup = new THREE.Group();
      boltGroup.position.set(0.036, 0.036, 0.02);
      boltGroup.add(box(0.045, 0.012, 0.012, mats.silver, 0.022, 0, 0, true));
      boltGroup.add(cyl(0.014, 0.014, 0.02, 8, mats.silver, 0.048, 0, 0, 0, true));
      g.add(boltGroup);
      const muzzleFlash = makeFlash(1.55, -0.84, 0.038);
      const muzzlePoint = new THREE.Object3D();
      muzzlePoint.position.set(0, 0.038, -0.78);
      g.add(muzzleFlash, muzzlePoint);
      return {
        id: 'sniper',
        group: g,
        muzzlePoint,
        muzzleFlash,
        magazine: mag,
        magBaseY: -0.075,
        slideOrBolt: boltGroup,
        boltBaseZ: 0.02,
        boltAnimStyle: 'bolt',
        hipOffset: new THREE.Vector3(0.01, -0.01, -0.02),
        adsOffset: new THREE.Vector3(-0.24, 0.13, 0.08),
        flashScale: 1.55,
        skinnableMeshes,
        currentSkinId: 'sniper_default',
      };
    }

    case 'pistol_std': {
      const g = new THREE.Group();
      g.add(box(0.044, 0.04, 0.21, mats.polymer, 0, -0.004, -0.04));
      const slide = box(0.046, 0.038, 0.22, mats.steel, 0, 0.03, -0.04);
      g.add(slide);
      g.add(box(0.012, 0.012, 0.014, mats.reticle, 0, 0.053, -0.135, true));
      g.add(box(0.022, 0.01, 0.012, mats.darkSteel, 0, 0.052, 0.058, true));
      const grip = box(0.038, 0.125, 0.056, mats.polymer, 0, -0.078, 0.035);
      grip.rotation.x = 0.24;
      g.add(grip);
      const mag = box(0.028, 0.105, 0.044, mats.darkSteel, 0, -0.08, 0.035);
      mag.rotation.x = 0.24;
      g.add(mag);
      const muzzleFlash = makeFlash(0.68, -0.2, 0.028);
      const muzzlePoint = new THREE.Object3D();
      muzzlePoint.position.set(0, 0.028, -0.16);
      g.add(muzzleFlash, muzzlePoint);
      return {
        id: 'pistol_std',
        group: g,
        muzzlePoint,
        muzzleFlash,
        magazine: mag,
        magBaseY: -0.08,
        slideOrBolt: slide,
        boltBaseZ: -0.04,
        boltAnimStyle: 'slide',
        hipOffset: new THREE.Vector3(-0.02, -0.02, 0.06),
        adsOffset: new THREE.Vector3(-0.22, 0.19, 0.08),
        flashScale: 0.68,
        skinnableMeshes,
        currentSkinId: 'pistol_std_default',
      };
    }

    case 'pistol_heavy': {
      const g = new THREE.Group();
      g.add(box(0.056, 0.048, 0.27, mats.silver, 0, 0, -0.07));
      const slide = box(0.06, 0.052, 0.26, mats.silver, 0, 0.04, -0.06);
      g.add(slide);
      g.add(cyl(0.014, 0.014, 0.05, 8, mats.darkSteel, 0, 0.032, -0.2, Math.PI / 2, true));
      g.add(box(0.014, 0.014, 0.016, mats.brass, 0, 0.072, -0.165, true));
      const grip = box(0.044, 0.145, 0.068, mats.darkSteel, 0, -0.082, 0.032);
      grip.rotation.x = 0.26;
      g.add(grip);
      const mag = box(0.032, 0.125, 0.052, mats.silver, 0, -0.085, 0.032);
      mag.rotation.x = 0.26;
      g.add(mag);
      const muzzleFlash = makeFlash(1.15, -0.28, 0.035);
      const muzzlePoint = new THREE.Object3D();
      muzzlePoint.position.set(0, 0.035, -0.22);
      g.add(muzzleFlash, muzzlePoint);
      return {
        id: 'pistol_heavy',
        group: g,
        muzzlePoint,
        muzzleFlash,
        magazine: mag,
        magBaseY: -0.085,
        slideOrBolt: slide,
        boltBaseZ: -0.06,
        boltAnimStyle: 'slide',
        hipOffset: new THREE.Vector3(-0.02, -0.02, 0.04),
        adsOffset: new THREE.Vector3(-0.22, 0.17, 0.08),
        flashScale: 1.15,
        skinnableMeshes,
        currentSkinId: 'pistol_heavy_default',
      };
    }

    case 'pistol_auto': {
      const g = new THREE.Group();
      g.add(box(0.042, 0.036, 0.2, mats.tan, 0, -0.002, -0.04));
      const slide = box(0.044, 0.038, 0.21, mats.darkSteel, 0, 0.03, -0.04);
      g.add(slide);
      g.add(box(0.026, 0.044, 0.03, mats.darkSteel, 0, -0.032, -0.1, true));
      g.add(box(0.012, 0.012, 0.012, mats.reticle, 0, 0.054, -0.12, true));
      const grip = box(0.036, 0.12, 0.054, mats.tan, 0, -0.072, 0.035);
      grip.rotation.x = 0.24;
      g.add(grip);
      const mag = box(0.028, 0.18, 0.042, mats.darkSteel, 0, -0.118, 0.045);
      mag.rotation.x = 0.24;
      g.add(mag);
      const muzzleFlash = makeFlash(0.65, -0.19, 0.03);
      const muzzlePoint = new THREE.Object3D();
      muzzlePoint.position.set(0, 0.03, -0.15);
      g.add(muzzleFlash, muzzlePoint);
      return {
        id: 'pistol_auto',
        group: g,
        muzzlePoint,
        muzzleFlash,
        magazine: mag,
        magBaseY: -0.118,
        slideOrBolt: slide,
        boltBaseZ: -0.04,
        boltAnimStyle: 'slide',
        hipOffset: new THREE.Vector3(-0.02, -0.01, 0.06),
        adsOffset: new THREE.Vector3(-0.22, 0.175, 0.08),
        flashScale: 0.65,
        skinnableMeshes,
        currentSkinId: 'pistol_auto_default',
      };
    }

    case 'smg': {
      const g = new THREE.Group();
      g.add(box(0.06, 0.068, 0.26, mats.polymer, 0, 0.012, -0.01));
      g.add(box(0.056, 0.028, 0.15, mats.tan, 0, 0.026, -0.02));
      g.add(cyl(0.018, 0.018, 0.13, 8, mats.darkSteel, 0, 0.012, -0.2, Math.PI / 2, true));
      g.add(box(0.038, 0.03, 0.052, mats.darkSteel, 0, 0.062, -0.02, true));
      g.add(box(0.006, 0.006, 0.006, mats.reticle, 0, 0.072, -0.02, true));
      g.add(box(0.008, 0.008, 0.15, mats.steel, -0.02, 0.01, 0.18, true));
      g.add(box(0.008, 0.008, 0.15, mats.steel, 0.02, 0.01, 0.18, true));
      g.add(box(0.048, 0.062, 0.016, mats.polymer, 0, 0, 0.25));
      const foregrip = box(0.028, 0.065, 0.034, mats.polymer, 0, -0.048, -0.11);
      g.add(foregrip);
      const grip = box(0.032, 0.11, 0.046, mats.polymer, 0, -0.075, 0.06);
      grip.rotation.x = 0.2;
      g.add(grip);
      const mag = box(0.026, 0.175, 0.038, mats.darkSteel, 0, -0.132, 0.065);
      mag.rotation.x = 0.16;
      g.add(mag);
      const handle = box(0.022, 0.014, 0.038, mats.silver, -0.036, 0.026, -0.04, true);
      g.add(handle);
      const muzzleFlash = makeFlash(0.75, -0.32, 0.012);
      const muzzlePoint = new THREE.Object3D();
      muzzlePoint.position.set(0, 0.012, -0.27);
      g.add(muzzleFlash, muzzlePoint);
      return {
        id: 'smg',
        group: g,
        muzzlePoint,
        muzzleFlash,
        magazine: mag,
        magBaseY: -0.132,
        slideOrBolt: handle,
        boltBaseZ: -0.04,
        boltAnimStyle: 'slide',
        hipOffset: new THREE.Vector3(-0.01, -0.01, 0.05),
        adsOffset: new THREE.Vector3(-0.23, 0.15, 0.08),
        flashScale: 0.75,
        skinnableMeshes,
        currentSkinId: 'smg_default',
      };
    }

    case 'shotgun': {
      const g = new THREE.Group();
      g.add(box(0.064, 0.072, 0.26, mats.darkSteel, 0, 0.012, 0.04));
      g.add(cyl(0.018, 0.018, 0.48, 8, mats.darkSteel, 0, 0.03, -0.32, Math.PI / 2, true));
      g.add(cyl(0.015, 0.015, 0.42, 8, mats.steel, 0, -0.008, -0.29, Math.PI / 2, true));
      const pump = box(0.062, 0.054, 0.16, mats.wood, 0, -0.012, -0.26);
      g.add(pump);
      const stock = box(0.048, 0.09, 0.24, mats.wood, 0, -0.032, 0.27);
      stock.rotation.x = 0.2;
      g.add(stock);
      g.add(box(0.014, 0.014, 0.014, mats.brass, 0, 0.054, -0.54, true));
      const shellRack = new THREE.Group();
      shellRack.position.set(-0.038, 0.008, -0.01);
      for (let i = 0; i < 3; i++) {
        shellRack.add(cyl(0.01, 0.01, 0.055, 6, mats.redShell, 0, 0, (i - 1) * 0.032, 0, true));
        shellRack.add(cyl(0.011, 0.011, 0.012, 6, mats.brass, 0, -0.025, (i - 1) * 0.032, 0, true));
      }
      g.add(shellRack);
      const muzzleFlash = makeFlash(1.65, -0.62, 0.03);
      const muzzlePoint = new THREE.Object3D();
      muzzlePoint.position.set(0, 0.03, -0.56);
      g.add(muzzleFlash, muzzlePoint);
      return {
        id: 'shotgun',
        group: g,
        muzzlePoint,
        muzzleFlash,
        slideOrBolt: pump,
        boltBaseZ: -0.26,
        boltAnimStyle: 'pump',
        hipOffset: new THREE.Vector3(0.01, -0.01, 0),
        adsOffset: new THREE.Vector3(-0.25, 0.165, 0.06),
        flashScale: 1.65,
        skinnableMeshes,
        currentSkinId: 'shotgun_default',
      };
    }
  }
}

export function applySkinToRig(
  rig: WeaponRig,
  skin: SkinDef,
  skinMatCache: Map<string, THREE.MeshStandardMaterial>,
): void {
  if (rig.currentSkinId === skin.id) return;
  rig.currentSkinId = skin.id;

  if (skin.rarity === 'default') {
    for (const m of rig.skinnableMeshes) {
      const baseMat = m.userData.baseMat as THREE.Material | undefined;
      if (baseMat) m.material = baseMat;
    }
    return;
  }

  let mat = skinMatCache.get(skin.id);
  if (!mat) {
    const tex = getCachedSkinTexture(skin);
    const meta = RARITY_META[skin.rarity];
    mat = new THREE.MeshStandardMaterial({
      color: tex ? 0xffffff : new THREE.Color(skin.swatchPrimary),
      map: tex ?? undefined,
      roughness: meta.roughness,
      metalness: meta.metalness,
      emissive: new THREE.Color(meta.emissiveHex),
      emissiveIntensity: meta.emissiveIntensity,
    });
    skinMatCache.set(skin.id, mat);
  }

  for (const m of rig.skinnableMeshes) {
    m.material = mat;
  }
}

/**
 * First-person weapon viewmodel manager containing 8 distinct composite
 * low-poly 3D weapon models with individual fire, bolt/pump, reload animations, and skins.
 */
export class WeaponViewModel {
  public readonly root = new THREE.Group();
  private readonly gunPivot = new THREE.Group();
  private readonly rigs: Record<WeaponId, WeaponRig>;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly skinMatCache = new Map<string, THREE.MeshStandardMaterial>();

  private activeId: WeaponId = 'm4';
  private aspectScale = 1.0;
  private baseHipPos = new THREE.Vector3(0.24, -0.22, -0.44);

  private flashTimer = 0;
  private bobPhase = 0;
  private recoilOffsetZ = 0;
  private recoilPitch = 0;
  private actionTimer = 0;
  private actionDuration = 0;
  private adsBlend = 0;

  constructor(camera: THREE.PerspectiveCamera) {
    const track = <T extends { dispose: () => void }>(r: T): T => {
      this.disposables.push(r);
      return r;
    };

    const mats = createWeaponPaletteMaterials(track);
    this.rigs = {
      ak: buildWeaponRig('ak', mats, track),
      m4: buildWeaponRig('m4', mats, track),
      sniper: buildWeaponRig('sniper', mats, track),
      pistol_std: buildWeaponRig('pistol_std', mats, track),
      pistol_heavy: buildWeaponRig('pistol_heavy', mats, track),
      pistol_auto: buildWeaponRig('pistol_auto', mats, track),
      smg: buildWeaponRig('smg', mats, track),
      shotgun: buildWeaponRig('shotgun', mats, track),
    };

    this.root.position.copy(this.baseHipPos);
    this.gunPivot.rotation.set(0, -0.02, 0);
    this.root.add(this.gunPivot);

    for (const rig of Object.values(this.rigs)) {
      rig.group.visible = rig.id === this.activeId;
      this.gunPivot.add(rig.group);
    }

    camera.add(this.root);
  }

  public setWeaponSkin(weaponId: WeaponId, skinId: string): void {
    const rig = this.rigs[weaponId];
    if (!rig) return;
    applySkinToRig(rig, getSkinDef(skinId, weaponId), this.skinMatCache);
  }

  public syncEquippedSkins(equippedSkins: Record<WeaponId, string>): void {
    for (const id of Object.keys(this.rigs) as WeaponId[]) {
      this.setWeaponSkin(id, equippedSkins[id]);
    }
  }

  public setWeapon(id: WeaponId): void {
    if (id === this.activeId) return;
    this.rigs[this.activeId].group.visible = false;
    this.rigs[this.activeId].muzzleFlash.visible = false;
    this.activeId = id;
    this.rigs[id].group.visible = true;
    this.flashTimer = 0;
    this.recoilOffsetZ = 0.03;
    this.recoilPitch = -0.18;
    this.actionTimer = 0;
    this.adsBlend = 0;
  }

  public setHiddenForScope(hidden: boolean): void {
    this.root.visible = !hidden;
  }

  public triggerShot(recoilMult = 1.0, boltOrPumpDuration = 0): void {
    const rig = this.rigs[this.activeId];
    this.recoilOffsetZ = Math.min(0.13, this.recoilOffsetZ + 0.055 * recoilMult);
    this.recoilPitch = Math.min(0.24, this.recoilPitch + 0.08 * recoilMult);
    this.flashTimer = 0.048;
    rig.muzzleFlash.visible = true;
    rig.muzzleFlash.rotation.z = Math.random() * Math.PI;
    if (boltOrPumpDuration > 0 && rig.slideOrBolt) {
      this.actionDuration = boltOrPumpDuration;
      this.actionTimer = boltOrPumpDuration;
    }
  }

  public setAspect(aspect: number): void {
    if (aspect < 0.8) {
      this.baseHipPos.set(0.11, -0.21, -0.52);
      this.aspectScale = 0.86;
    } else if (aspect < 1.25) {
      this.baseHipPos.set(0.19, -0.22, -0.47);
      this.aspectScale = 0.95;
    } else if (aspect > 1.95) {
      this.baseHipPos.set(0.27, -0.21, -0.43);
      this.aspectScale = 0.98;
    } else {
      this.baseHipPos.set(0.24, -0.22, -0.44);
      this.aspectScale = 1.0;
    }
    this.root.scale.setScalar(this.aspectScale);
  }

  public getMuzzleWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.rigs[this.activeId].muzzlePoint.getWorldPosition(out);
    return out;
  }

  public update(
    dt: number,
    opts: {
      horizontalSpeed: number;
      grounded: boolean;
      isReloading: boolean;
      reloadProgress: number;
      reloadMode: 'mag' | 'shell';
      isAds: boolean;
      lookDeltaX: number;
      lookDeltaY: number;
    },
  ): void {
    const rig = this.rigs[this.activeId];

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) rig.muzzleFlash.visible = false;
    }

    const adsTarget = opts.isAds ? 1 : 0;
    this.adsBlend += (adsTarget - this.adsBlend) * (1 - Math.exp(-16 * dt));

    this.root.position.set(
      this.baseHipPos.x + rig.hipOffset.x + rig.adsOffset.x * this.adsBlend,
      this.baseHipPos.y + rig.hipOffset.y + rig.adsOffset.y * this.adsBlend,
      this.baseHipPos.z + rig.hipOffset.z + rig.adsOffset.z * this.adsBlend,
    );

    if (opts.grounded && opts.horizontalSpeed > 0.35) {
      this.bobPhase += dt * (opts.horizontalSpeed * 1.35);
    } else {
      this.bobPhase += dt * 1.1;
    }
    const adsDamp = 1 - this.adsBlend * 0.78;
    const moveFactor = (opts.grounded ? Math.min(1, opts.horizontalSpeed / 7.2) : 0.15) * adsDamp;
    const bobX = Math.cos(this.bobPhase) * 0.011 * moveFactor;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * 0.014 * moveFactor;

    const damp = 1 - Math.exp(-14 * dt);
    this.recoilOffsetZ += (0 - this.recoilOffsetZ) * damp;
    this.recoilPitch += (0 - this.recoilPitch) * damp;

    const swayX = THREE.MathUtils.clamp(-opts.lookDeltaX * 0.16 * adsDamp, -0.028, 0.028);
    const swayY = THREE.MathUtils.clamp(-opts.lookDeltaY * 0.16 * adsDamp, -0.022, 0.022);

    let reloadRoll = 0;
    let reloadPitch = 0;
    let reloadDropY = 0;
    let magDropY = 0;
    if (opts.isReloading) {
      const p = opts.reloadProgress;
      if (opts.reloadMode === 'shell') {
        const lift = Math.sin(p * Math.PI);
        reloadRoll = -0.35 * lift;
        reloadPitch = 0.22 * lift;
        reloadDropY = -0.03 * lift;
      } else {
        const tilt = Math.sin(p * Math.PI);
        reloadRoll = 0.42 * tilt;
        reloadPitch = -0.32 * tilt;
        reloadDropY = -0.06 * tilt;
        if (p < 0.45) magDropY = -0.22 * (p / 0.45);
        else if (p < 0.6) magDropY = -0.22;
        else magDropY = -0.22 * (1 - (p - 0.6) / 0.4);
      }
    }

    let actionZ = 0;
    let actionRoll = 0;
    if (this.actionTimer > 0 && rig.slideOrBolt) {
      this.actionTimer = Math.max(0, this.actionTimer - dt);
      const t = 1 - this.actionTimer / Math.max(0.01, this.actionDuration);
      if (rig.boltAnimStyle === 'pump') {
        const cycle = Math.sin(t * Math.PI);
        actionZ = 0.095 * cycle;
      } else if (rig.boltAnimStyle === 'bolt') {
        if (t > 0.22 && t < 0.85) {
          const bt = (t - 0.22) / 0.63;
          actionZ = 0.075 * Math.sin(bt * Math.PI);
          actionRoll = 0.75 * Math.sin(bt * Math.PI);
        }
      }
    }

    this.gunPivot.position.set(bobX + swayX, -bobY + swayY + reloadDropY, this.recoilOffsetZ);
    this.gunPivot.rotation.set(
      this.recoilPitch + reloadPitch,
      -0.02 * (1 - this.adsBlend) + swayX * 0.8,
      reloadRoll,
    );

    if (rig.magazine && rig.magBaseY !== undefined) {
      rig.magazine.position.y = rig.magBaseY + magDropY;
    }
    if (rig.slideOrBolt && rig.boltBaseZ !== undefined) {
      if (rig.boltAnimStyle === 'slide') {
        rig.slideOrBolt.position.z = rig.boltBaseZ + this.recoilOffsetZ * 1.1;
      } else if (rig.boltAnimStyle === 'pump') {
        rig.slideOrBolt.position.z = rig.boltBaseZ + actionZ;
      } else if (rig.boltAnimStyle === 'bolt') {
        rig.slideOrBolt.position.z = rig.boltBaseZ + actionZ;
        rig.slideOrBolt.rotation.z = actionRoll;
      }
    }
  }

  public dispose(camera: THREE.PerspectiveCamera): void {
    camera.remove(this.root);
    for (const d of this.disposables) d.dispose();
    // Dispose per-viewmodel materials only; shared CanvasTextures remain cached in skins.ts
    for (const m of this.skinMatCache.values()) m.dispose();
    this.skinMatCache.clear();
  }
}

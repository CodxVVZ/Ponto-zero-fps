import * as THREE from 'three';

/**
 * Composite 11-part low-poly tactical carbine ("KR-14") attached to the camera.
 * Uses varied roughness/metalness paired with RoomEnvironment reflections.
 */
export class WeaponViewModel {
  public readonly root = new THREE.Group();
  private readonly gunPivot = new THREE.Group();
  private readonly magazine: THREE.Mesh;
  private readonly chargingHandle: THREE.Mesh;
  private readonly muzzleFlash: THREE.Group;
  private readonly muzzlePoint = new THREE.Object3D();
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private flashTimer = 0;
  private bobPhase = 0;
  private recoilOffsetZ = 0;
  private recoilPitch = 0;

  constructor(camera: THREE.PerspectiveCamera) {
    const track = <T extends { dispose: () => void }>(r: T): T => {
      this.disposables.push(r);
      return r;
    };

    const polymerMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x262d34,
        roughness: 0.78,
        metalness: 0.08,
      }),
    );
    const steelMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x525d69,
        roughness: 0.28,
        metalness: 0.82,
      }),
    );
    const darkSteelMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1b2026,
        roughness: 0.34,
        metalness: 0.76,
      }),
    );
    const accentTanMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xb6956a,
        roughness: 0.68,
        metalness: 0.05,
      }),
    );
    const reticleMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x4ef0d0,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const opticGlassMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x2b5f6e,
        roughness: 0.1,
        metalness: 0.2,
        transparent: true,
        opacity: 0.38,
      }),
    );
    const flashMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffe082,
        transparent: true,
        opacity: 0.92,
      }),
    );

    // Rest framing in bottom-right corner — leaves crosshair & center unobstructed
    this.root.position.set(0.24, -0.22, -0.44);
    this.gunPivot.rotation.set(0, -0.02, 0);
    this.root.add(this.gunPivot);

    // 1. Upper receiver
    const upper = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.068, 0.36)), steelMat);
    upper.position.set(0, 0.015, 0);
    this.gunPivot.add(upper);

    // 2. Lower receiver (tan tactical accent)
    const lower = new THREE.Mesh(track(new THREE.BoxGeometry(0.062, 0.052, 0.24)), accentTanMat);
    lower.position.set(0, -0.032, 0.03);
    this.gunPivot.add(lower);

    // 3. Handguard / shroud
    const handguard = new THREE.Mesh(track(new THREE.BoxGeometry(0.064, 0.058, 0.21)), polymerMat);
    handguard.position.set(0, 0.01, -0.24);
    this.gunPivot.add(handguard);

    // 4. Barrel
    const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.013, 0.24, 8)), darkSteelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.014, -0.39);
    this.gunPivot.add(barrel);

    // 5. Muzzle brake
    const brake = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.016, 0.055, 6)), steelMat);
    brake.rotation.x = Math.PI / 2;
    brake.position.set(0, 0.014, -0.5);
    this.gunPivot.add(brake);

    // 6. Top Picatinny rail strip
    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.034, 0.014, 0.42)), darkSteelMat);
    rail.position.set(0, 0.056, -0.06);
    this.gunPivot.add(rail);

    // 7. Holographic optic housing + lens + glowing dot
    const opticBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.024, 0.088)), darkSteelMat);
    opticBase.position.set(0, 0.072, 0.015);
    this.gunPivot.add(opticBase);
    const opticFrameL = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.036, 0.066)), polymerMat);
    opticFrameL.position.set(-0.022, 0.098, 0.015);
    const opticFrameR = opticFrameL.clone();
    opticFrameR.position.x = 0.022;
    const opticTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.008, 0.066)), polymerMat);
    opticTop.position.set(0, 0.118, 0.015);
    const opticGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(0.038, 0.034)), opticGlassMat);
    opticGlass.position.set(0, 0.1, 0.035);
    const opticDot = new THREE.Mesh(track(new THREE.BoxGeometry(0.005, 0.005, 0.005)), reticleMat);
    opticDot.position.set(0, 0.1, 0.028);
    this.gunPivot.add(opticFrameL, opticFrameR, opticTop, opticGlass, opticDot);

    // 8. Angled foregrip
    const foregrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.034, 0.068, 0.044)), accentTanMat);
    foregrip.rotation.x = 0.34;
    foregrip.position.set(0, -0.048, -0.23);
    this.gunPivot.add(foregrip);

    // 9. Curved-style magazine (animates on reload)
    this.magazine = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.16, 0.064)), darkSteelMat);
    this.magazine.position.set(0, -0.105, -0.06);
    this.magazine.rotation.x = 0.16;
    this.gunPivot.add(this.magazine);

    // 10. Rear stock + pistol grip
    const stock = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.082, 0.16)), polymerMat);
    stock.position.set(0, -0.005, 0.23);
    const grip = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.11, 0.048)), polymerMat);
    grip.rotation.x = 0.25;
    grip.position.set(0, -0.088, 0.11);
    this.gunPivot.add(stock, grip);

    // 11. Side charging handle (kicks back when firing)
    this.chargingHandle = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.016, 0.048)), accentTanMat);
    this.chargingHandle.position.set(-0.042, 0.026, -0.05);
    this.gunPivot.add(this.chargingHandle);

    // Muzzle flash star (crossed low-poly cones)
    this.muzzleFlash = new THREE.Group();
    this.muzzleFlash.position.set(0, 0.014, -0.56);
    const spikeGeo = track(new THREE.ConeGeometry(0.045, 0.16, 4));
    const s1 = new THREE.Mesh(spikeGeo, flashMat);
    s1.rotation.x = -Math.PI / 2;
    const s2 = new THREE.Mesh(spikeGeo, flashMat);
    s2.scale.set(0.75, 0.9, 0.75);
    s2.rotation.z = Math.PI / 4;
    s2.rotation.x = -Math.PI / 2;
    this.muzzleFlash.add(s1, s2);
    this.muzzleFlash.visible = false;
    this.gunPivot.add(this.muzzleFlash);

    // World muzzle anchor for tracer origin
    this.muzzlePoint.position.set(0, 0.014, -0.54);
    this.gunPivot.add(this.muzzlePoint);

    camera.add(this.root);
  }

  public triggerShot(): void {
    this.recoilOffsetZ = Math.min(0.095, this.recoilOffsetZ + 0.062);
    this.recoilPitch = Math.min(0.16, this.recoilPitch + 0.09);
    this.flashTimer = 0.045;
    this.muzzleFlash.visible = true;
    this.muzzleFlash.rotation.z = Math.random() * Math.PI;
  }

  public setAspect(aspect: number): void {
    if (aspect < 0.8) {
      this.root.position.set(0.11, -0.21, -0.52);
      this.root.scale.setScalar(0.86);
    } else if (aspect < 1.25) {
      this.root.position.set(0.19, -0.22, -0.47);
      this.root.scale.setScalar(0.95);
    } else if (aspect > 1.95) {
      // Wide landscape smartphones (e.g. 844x390)
      this.root.position.set(0.28, -0.21, -0.43);
      this.root.scale.setScalar(0.98);
    } else {
      this.root.position.set(0.24, -0.22, -0.44);
      this.root.scale.setScalar(1.0);
    }
  }

  public getMuzzleWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.muzzlePoint.getWorldPosition(out);
    return out;
  }

  public update(
    dt: number,
    opts: {
      horizontalSpeed: number;
      grounded: boolean;
      isReloading: boolean;
      reloadProgress: number;
      lookDeltaX: number;
      lookDeltaY: number;
    },
  ): void {
    // Muzzle flash timer
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) this.muzzleFlash.visible = false;
    }

    // Distance-synced gentle walk bob
    if (opts.grounded && opts.horizontalSpeed > 0.35) {
      this.bobPhase += dt * (opts.horizontalSpeed * 1.35);
    } else {
      this.bobPhase += dt * 1.1;
    }
    const moveFactor = opts.grounded ? Math.min(1, opts.horizontalSpeed / 7.2) : 0.15;
    const bobX = Math.cos(this.bobPhase) * 0.011 * moveFactor;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * 0.014 * moveFactor;

    // Recoil spring decay
    const damp = 1 - Math.exp(-15 * dt);
    this.recoilOffsetZ += (0 - this.recoilOffsetZ) * damp;
    this.recoilPitch += (0 - this.recoilPitch) * damp;

    // Subtle aim sway
    const swayX = THREE.MathUtils.clamp(-opts.lookDeltaX * 0.16, -0.028, 0.028);
    const swayY = THREE.MathUtils.clamp(-opts.lookDeltaY * 0.16, -0.022, 0.022);

    // Reload choreography: tilt gun + drop/return magazine
    let reloadRoll = 0;
    let reloadPitch = 0;
    let reloadDropY = 0;
    let magDropY = 0;
    if (opts.isReloading) {
      const p = opts.reloadProgress; // 0 -> 1
      const tilt = Math.sin(p * Math.PI);
      reloadRoll = 0.42 * tilt;
      reloadPitch = -0.34 * tilt;
      reloadDropY = -0.06 * tilt;
      if (p < 0.45) {
        magDropY = -0.22 * (p / 0.45);
      } else if (p < 0.6) {
        magDropY = -0.22;
      } else {
        magDropY = -0.22 * (1 - (p - 0.6) / 0.4);
      }
    }

    this.gunPivot.position.set(
      bobX + swayX,
      -bobY + swayY + reloadDropY,
      this.recoilOffsetZ,
    );
    this.gunPivot.rotation.set(
      this.recoilPitch + reloadPitch,
      -0.02 + swayX * 0.8,
      reloadRoll,
    );
    this.magazine.position.y = -0.105 + magDropY;
    this.chargingHandle.position.z = -0.05 + this.recoilOffsetZ * 1.1;
  }

  public dispose(camera: THREE.PerspectiveCamera): void {
    camera.remove(this.root);
    for (const d of this.disposables) d.dispose();
  }
}

import * as THREE from 'three';

interface Particle {
  active: boolean;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
}

interface Tracer {
  active: boolean;
  life: number;
  maxLife: number;
  mesh: THREE.Mesh;
}

const MAX_PARTICLES = 64;
const MAX_TRACERS = 12;

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/**
 * Zero-GC pooled particle burst + bullet tracer system for low-end mobile devices.
 */
export class ParticlePool {
  private readonly instanced: THREE.InstancedMesh;
  private readonly particles: Particle[] = [];
  private particleCursor = 0;

  private readonly tracers: Tracer[] = [];
  private tracerCursor = 0;
  private readonly tracerGeo: THREE.CylinderGeometry;
  private readonly tracerMatPlayer: THREE.MeshBasicMaterial;
  private readonly tracerMatBot: THREE.MeshBasicMaterial;

  constructor(private readonly scene: THREE.Scene) {
    const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.instanced = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.instanced.frustumCulled = false;
    this.instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    _dummy.position.set(0, -100, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        px: 0,
        py: -100,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.3,
        size: 1,
      });
      this.instanced.setMatrixAt(i, _dummy.matrix);
      this.instanced.setColorAt(i, _color.setHex(0xffd27a));
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    scene.add(this.instanced);

    // Pooled tracer beams (aligned along local Y axis, scaled by beam length)
    this.tracerGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 4, 1, true);
    this.tracerMatPlayer = new THREE.MeshBasicMaterial({
      color: 0xffdf8c,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.tracerMatBot = new THREE.MeshBasicMaterial({
      color: 0xff6e52,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });

    for (let i = 0; i < MAX_TRACERS; i++) {
      const mesh = new THREE.Mesh(this.tracerGeo, this.tracerMatPlayer);
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.tracers.push({ active: false, life: 0, maxLife: 0.09, mesh });
    }
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    hexColor: number,
    speed = 4.8,
    size = 1,
  ): void {
    _color.setHex(hexColor);
    for (let n = 0; n < count; n++) {
      const idx = this.particleCursor;
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      const p = this.particles[idx];
      p.active = true;
      p.px = x;
      p.py = y;
      p.pz = z;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * 0.9 - 0.1;
      const sp = speed * (0.45 + Math.random() * 0.85);
      p.vx = Math.cos(theta) * Math.cos(phi) * sp;
      p.vy = Math.abs(Math.sin(phi)) * sp + 1.4;
      p.vz = Math.sin(theta) * Math.cos(phi) * sp;
      p.maxLife = 0.22 + Math.random() * 0.26;
      p.life = p.maxLife;
      p.size = size * (0.65 + Math.random() * 0.65);
      this.instanced.setColorAt(idx, _color);
    }
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
  }

  public spawnTracer(
    from: THREE.Vector3,
    to: THREE.Vector3,
    fromBot: boolean,
  ): void {
    const idx = this.tracerCursor;
    this.tracerCursor = (this.tracerCursor + 1) % MAX_TRACERS;
    const t = this.tracers[idx];
    const len = from.distanceTo(to);
    if (len < 0.2) return;

    _mid.addVectors(from, to).multiplyScalar(0.5);
    _dir.subVectors(to, from).normalize();

    t.mesh.material = fromBot ? this.tracerMatBot : this.tracerMatPlayer;
    t.mesh.position.copy(_mid);
    t.mesh.quaternion.setFromUnitVectors(_up, _dir);
    t.mesh.scale.set(fromBot ? 1.35 : 1, len, fromBot ? 1.35 : 1);
    t.mesh.visible = true;
    t.active = true;
    t.maxLife = fromBot ? 0.13 : 0.085;
    t.life = t.maxLife;
  }

  public update(dt: number): void {
    let anyDirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.instanced.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 14 * dt;
      p.px += p.vx * dt;
      p.py += p.vy * dt;
      p.pz += p.vz * dt;
      if (p.py < 0.05) {
        p.py = 0.05;
        p.vy *= -0.25;
        p.vx *= 0.6;
        p.vz *= 0.6;
      }
      const s = p.size * (p.life / p.maxLife);
      _dummy.position.set(p.px, p.py, p.pz);
      _dummy.rotation.set(p.life * 7, p.life * 5, 0);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      this.instanced.setMatrixAt(i, _dummy.matrix);
    }
    if (anyDirty) {
      this.instanced.instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < MAX_TRACERS; i++) {
      const t = this.tracers[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        t.mesh.visible = false;
      } else {
        const k = t.life / t.maxLife;
        t.mesh.scale.x = k * 1.1;
        t.mesh.scale.z = k * 1.1;
      }
    }
  }

  public clear(): void {
    _dummy.position.set(0, -100, 0);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles[i].active = false;
      this.instanced.setMatrixAt(i, _dummy.matrix);
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < MAX_TRACERS; i++) {
      this.tracers[i].active = false;
      this.tracers[i].mesh.visible = false;
    }
  }

  public dispose(): void {
    this.scene.remove(this.instanced);
    this.instanced.geometry.dispose();
    (this.instanced.material as THREE.Material).dispose();
    for (const t of this.tracers) {
      this.scene.remove(t.mesh);
    }
    this.tracerGeo.dispose();
    this.tracerMatPlayer.dispose();
    this.tracerMatBot.dispose();
  }
}

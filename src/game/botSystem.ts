import * as THREE from 'three';
import { BOT_SPAWNS, BotSpawnDef } from './mapData';
import { hasLineOfSight, resolveCylinderXZ } from './physics';
import { applyDamage } from './rules';
import { TrainingBehavior } from './trainingTypes';
import { AabbCollider, BOT_CONFIGS, BotArchetype, BotConfig, MAP_HALF_SIZE, PLAYER_CONFIG, Vec3 } from './types';

export interface BotHitTarget {
  botId: string;
  hitZone: 'head' | 'body' | 'legs';
  headshot: boolean;
  mesh: THREE.Object3D;
}

export interface BotAttackEvent {
  botId: string;
  muzzlePos: THREE.Vector3;
  targetPos: THREE.Vector3;
  hitPlayer: boolean;
  damage: number;
  archetype: BotArchetype;
}

type BotAiState = 'patrol' | 'engage' | 'windup' | 'recover' | 'dead';

export interface BotEntity {
  def: BotSpawnDef;
  config: BotConfig;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  visorMat: THREE.MeshStandardMaterial;
  bodyMat: THREE.MeshStandardMaterial;
  telegraphBeam: THREE.Mesh;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  muzzleNode: THREE.Object3D;
  hitBoxes: THREE.Object3D[];

  activeInPool: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  state: BotAiState;
  patrolIndex: number;
  strafeSign: number;
  strafeTimer: number;
  fireCooldown: number;
  windupTimer: number;
  recoverTimer: number;
  hitFlashTimer: number;
  koTimer: number;
  walkPhase: number;
  crouchAmount: number;
  alerted: boolean;
  hasAttackToken: boolean;
}

const _tmpVec = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/**
 * Pooled manager for up to 10 composite low-poly tactical bots.
 * Supports CS-style Training Mode behaviors: idle, walk, run, crouch, shoot,
 * plus immortalBots toggle and dynamic active count (1..10) with zero runtime allocations.
 */
export class BotManager {
  public readonly bots: BotEntity[] = [];
  public readonly hitTargets: BotHitTarget[] = [];
  public readonly hitMeshes: THREE.Object3D[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly maxConcurrentAttackers = 2;

  private activeCount = 5;
  private behavior: TrainingBehavior = 'idle';
  private immortal = false;

  constructor(
    private readonly scene: THREE.Scene,
    shadowTexture: THREE.CanvasTexture,
    castShadows: boolean,
  ) {
    const track = <T extends { dispose: () => void }>(res: T): T => {
      this.disposables.push(res);
      return res;
    };

    const sharedGeos = {
      leg: track(new THREE.BoxGeometry(0.18, 0.72, 0.2)),
      pelvis: track(new THREE.BoxGeometry(0.46, 0.2, 0.28)),
      torso: track(new THREE.BoxGeometry(0.56, 0.62, 0.34)),
      shoulder: track(new THREE.BoxGeometry(0.22, 0.22, 0.26)),
      pack: track(new THREE.BoxGeometry(0.32, 0.42, 0.16)),
      head: track(new THREE.BoxGeometry(0.34, 0.34, 0.34)),
      helmet: track(new THREE.BoxGeometry(0.39, 0.2, 0.39)),
      visor: track(new THREE.BoxGeometry(0.3, 0.1, 0.06)),
      gun: track(new THREE.BoxGeometry(0.1, 0.12, 0.56)),
      antenna: track(new THREE.CylinderGeometry(0.015, 0.015, 0.44, 5)),
      shadow: track(new THREE.CircleGeometry(0.68, 12)),
      hpBg: track(new THREE.PlaneGeometry(0.92, 0.11)),
      hpFill: track(new THREE.PlaneGeometry(0.86, 0.07)),
      beam: track(new THREE.CylinderGeometry(0.016, 0.016, 1, 4, 1, true)),
      hitLegs: track(new THREE.BoxGeometry(0.68, 0.72, 0.48)),
      hitBody: track(new THREE.BoxGeometry(0.74, 0.72, 0.52)),
      hitHead: track(new THREE.BoxGeometry(0.52, 0.48, 0.52)),
    };

    const darkMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x22262b,
        roughness: 0.78,
        metalness: 0.18,
      }),
    );
    const steelMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x454e57,
        roughness: 0.32,
        metalness: 0.72,
      }),
    );
    const shadowMat = track(
      new THREE.MeshBasicMaterial({
        map: shadowTexture,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
    );
    const hpBgMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x10161c,
        side: THREE.DoubleSide,
        depthTest: true,
      }),
    );
    const invisibleHitMat = track(new THREE.MeshBasicMaterial({ visible: false }));

    for (const def of BOT_SPAWNS) {
      const config = BOT_CONFIGS[def.archetype];
      const root = new THREE.Group();
      root.position.set(def.spawn.x, def.spawn.y, def.spawn.z);
      root.scale.setScalar(config.scale);

      const bodyGroup = new THREE.Group();
      root.add(bodyGroup);

      const bodyMat = track(
        new THREE.MeshStandardMaterial({
          color: config.bodyColor,
          roughness: 0.72,
          metalness: 0.12,
        }),
      );
      const accentMat = track(
        new THREE.MeshStandardMaterial({
          color: config.accentColor,
          roughness: 0.44,
          metalness: 0.25,
        }),
      );
      const helmetMat = track(
        new THREE.MeshStandardMaterial({
          color: config.helmetColor,
          roughness: 0.38,
          metalness: 0.42,
        }),
      );
      const visorMat = track(
        new THREE.MeshStandardMaterial({
          color: config.accentColor,
          emissive: config.accentColor,
          emissiveIntensity: 0.45,
          roughness: 0.2,
          metalness: 0.5,
        }),
      );

      const shadow = new THREE.Mesh(sharedGeos.shadow, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.02;
      root.add(shadow);

      const leftLeg = new THREE.Mesh(sharedGeos.leg, darkMat);
      leftLeg.position.set(-0.14, 0.36, 0);
      leftLeg.castShadow = castShadows;
      const rightLeg = new THREE.Mesh(sharedGeos.leg, darkMat);
      rightLeg.position.set(0.14, 0.36, 0);
      rightLeg.castShadow = castShadows;
      bodyGroup.add(leftLeg, rightLeg);

      const pelvis = new THREE.Mesh(sharedGeos.pelvis, darkMat);
      pelvis.position.set(0, 0.74, 0);
      bodyGroup.add(pelvis);

      const torso = new THREE.Mesh(sharedGeos.torso, bodyMat);
      torso.position.set(0, 1.12, 0);
      torso.castShadow = castShadows;
      bodyGroup.add(torso);

      const shScale = def.archetype === 'heavy' ? 1.4 : def.archetype === 'patrol' ? 0.86 : 1.0;
      const shoulderL = new THREE.Mesh(sharedGeos.shoulder, accentMat);
      shoulderL.scale.setScalar(shScale);
      shoulderL.position.set(-0.37, 1.32, 0);
      const shoulderR = shoulderL.clone();
      shoulderR.position.x = 0.37;
      bodyGroup.add(shoulderL, shoulderR);

      const pack = new THREE.Mesh(sharedGeos.pack, darkMat);
      pack.position.set(0, 1.16, -0.22);
      bodyGroup.add(pack);
      if (def.archetype !== 'heavy') {
        const antenna = new THREE.Mesh(sharedGeos.antenna, steelMat);
        antenna.position.set(0.12, 1.56, -0.24);
        bodyGroup.add(antenna);
      }

      const head = new THREE.Mesh(sharedGeos.head, darkMat);
      head.position.set(0, 1.59, 0);
      const helmet = new THREE.Mesh(sharedGeos.helmet, helmetMat);
      helmet.position.set(0, 1.69, 0);
      const visor = new THREE.Mesh(sharedGeos.visor, visorMat);
      visor.position.set(0, 1.61, 0.17);
      bodyGroup.add(head, helmet, visor);

      const gun = new THREE.Mesh(sharedGeos.gun, steelMat);
      gun.position.set(0.28, 1.1, 0.28);
      if (def.archetype === 'marksman') gun.scale.set(0.85, 0.85, 1.45);
      else if (def.archetype === 'heavy') gun.scale.set(1.25, 1.25, 1.15);
      bodyGroup.add(gun);

      const muzzleNode = new THREE.Object3D();
      muzzleNode.position.set(0.28, 1.12, 0.62);
      bodyGroup.add(muzzleNode);

      const beamMat = track(
        new THREE.MeshBasicMaterial({
          color: def.archetype === 'marksman' ? 0x45e5ff : 0xff7043,
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
        }),
      );
      const telegraphBeam = new THREE.Mesh(sharedGeos.beam, beamMat);
      telegraphBeam.visible = false;
      telegraphBeam.frustumCulled = false;
      scene.add(telegraphBeam);

      const hpBarBg = new THREE.Mesh(sharedGeos.hpBg, hpBgMat);
      hpBarBg.position.set(0, 2.08, 0);
      const hpFillMat = track(
        new THREE.MeshBasicMaterial({
          color: config.accentColor,
          side: THREE.DoubleSide,
        }),
      );
      const hpBarFill = new THREE.Mesh(sharedGeos.hpFill, hpFillMat);
      hpBarFill.position.set(0, 0, 0.01);
      hpBarBg.add(hpBarFill);
      root.add(hpBarBg);

      const hitLegs = new THREE.Mesh(sharedGeos.hitLegs, invisibleHitMat);
      hitLegs.position.set(0, 0.36, 0);
      hitLegs.userData = { botId: def.id, hitZone: 'legs', headshot: false };
      const hitBody = new THREE.Mesh(sharedGeos.hitBody, invisibleHitMat);
      hitBody.position.set(0, 1.06, 0);
      hitBody.userData = { botId: def.id, hitZone: 'body', headshot: false };
      const hitHead = new THREE.Mesh(sharedGeos.hitHead, invisibleHitMat);
      hitHead.position.set(0, 1.62, 0);
      hitHead.userData = { botId: def.id, hitZone: 'head', headshot: true };
      bodyGroup.add(hitLegs, hitBody, hitHead);

      scene.add(root);

      const entity: BotEntity = {
        def,
        config,
        root,
        bodyGroup,
        leftLeg,
        rightLeg,
        visorMat,
        bodyMat,
        telegraphBeam,
        hpBarBg,
        hpBarFill,
        muzzleNode,
        hitBoxes: [hitLegs, hitBody, hitHead],
        activeInPool: true,
        x: def.spawn.x,
        y: def.spawn.y,
        z: def.spawn.z,
        yaw: 0,
        hp: config.maxHp,
        maxHp: config.maxHp,
        alive: true,
        state: 'patrol',
        patrolIndex: 0,
        strafeSign: def.archetype === 'patrol' ? 1 : -1,
        strafeTimer: 1.8,
        fireCooldown: 0.9 + Math.random() * 0.8,
        windupTimer: 0,
        recoverTimer: 0,
        hitFlashTimer: 0,
        koTimer: 0,
        walkPhase: Math.random() * 6.28,
        crouchAmount: 0,
        alerted: false,
        hasAttackToken: false,
      };
      this.bots.push(entity);
      this.hitTargets.push({ botId: def.id, hitZone: 'legs', headshot: false, mesh: hitLegs });
      this.hitTargets.push({ botId: def.id, hitZone: 'body', headshot: false, mesh: hitBody });
      this.hitTargets.push({ botId: def.id, hitZone: 'head', headshot: true, mesh: hitHead });
      this.hitMeshes.push(hitLegs, hitBody, hitHead);
    }

    this.applyActiveCount();
  }

  public setCastShadows(enabled: boolean): void {
    for (const bot of this.bots) {
      bot.bodyGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
          obj.castShadow = enabled;
        }
      });
    }
  }

  public configureTraining(opts: {
    botCount: number;
    behavior: TrainingBehavior;
    immortal: boolean;
  }): void {
    const countChanged = this.activeCount !== opts.botCount;
    this.activeCount = Math.max(1, Math.min(this.bots.length, Math.round(opts.botCount)));
    this.behavior = opts.behavior;
    this.immortal = opts.immortal;

    if (opts.behavior !== 'shoot') {
      for (const b of this.bots) {
        b.telegraphBeam.visible = false;
        b.hasAttackToken = false;
        if (b.state === 'windup') b.state = 'patrol';
      }
    }

    if (countChanged) {
      this.applyActiveCount();
    }
  }

  private applyActiveCount(): void {
    for (let i = 0; i < this.bots.length; i++) {
      const bot = this.bots[i];
      const active = i < this.activeCount;
      const wasActive = bot.activeInPool;
      bot.activeInPool = active;
      bot.root.visible = active;
      if (!active) {
        bot.telegraphBeam.visible = false;
        bot.hasAttackToken = false;
        for (const h of bot.hitBoxes) h.visible = false;
      } else if (!wasActive) {
        this.resetSingleBot(bot);
      } else {
        for (const h of bot.hitBoxes) h.visible = bot.alive;
      }
    }
  }

  private resetSingleBot(bot: BotEntity): void {
    bot.x = bot.def.spawn.x;
    bot.y = bot.def.spawn.y;
    bot.z = bot.def.spawn.z;
    bot.yaw = 0;
    bot.hp = bot.maxHp;
    bot.alive = true;
    bot.state = 'patrol';
    bot.patrolIndex = 0;
    bot.fireCooldown = 0.8 + Math.random() * 0.8;
    bot.windupTimer = 0;
    bot.recoverTimer = 0;
    bot.hitFlashTimer = 0;
    bot.koTimer = 0;
    bot.crouchAmount = 0;
    bot.alerted = false;
    bot.hasAttackToken = false;
    bot.root.visible = bot.activeInPool;
    bot.root.position.set(bot.x, bot.y, bot.z);
    bot.root.rotation.set(0, 0, 0);
    bot.bodyGroup.rotation.set(0, 0, 0);
    bot.bodyGroup.position.set(0, 0, 0);
    bot.bodyMat.emissive.setHex(0x000000);
    bot.bodyMat.emissiveIntensity = 0;
    bot.visorMat.emissiveIntensity = 0.45;
    bot.telegraphBeam.visible = false;
    bot.hpBarBg.visible = bot.activeInPool;
    bot.hpBarFill.scale.x = 1;
    bot.hpBarFill.position.x = 0;
    for (const h of bot.hitBoxes) h.visible = bot.activeInPool;
  }

  public loadMapSpawns(spawns: BotSpawnDef[]): void {
    for (let i = 0; i < this.bots.length; i++) {
      const bot = this.bots[i];
      const def = spawns[i % spawns.length];
      if (!def) continue;
      bot.def = def;
      const cfg = BOT_CONFIGS[def.archetype];
      bot.config = cfg;
      bot.maxHp = cfg.maxHp;
      bot.root.scale.setScalar(cfg.scale);
      bot.bodyMat.color.setHex(cfg.bodyColor);
      bot.visorMat.color.setHex(cfg.accentColor);
      bot.visorMat.emissive.setHex(cfg.accentColor);
      for (const h of bot.hitBoxes) {
        h.userData.botId = def.id;
      }
      this.resetSingleBot(bot);
    }
    this.applyActiveCount();
  }

  public reset(): void {
    for (const bot of this.bots) {
      this.resetSingleBot(bot);
    }
    this.applyActiveCount();
  }

  public damageBot(
    botId: string,
    amount: number,
  ): { eliminated: boolean; hitPointColor: number } | null {
    const bot = this.bots.find((b) => b.def.id === botId);
    if (!bot || !bot.activeInPool || !bot.alive) return null;

    bot.hitFlashTimer = 0.08;
    bot.bodyMat.emissive.setHex(0xffffff);
    bot.bodyMat.emissiveIntensity = 0.85;

    if (this.immortal) {
      // Visual pulse on HP bar without eliminating immortal training bots
      const sim = Math.max(0.15, (bot.hp - amount * 0.65) / bot.maxHp);
      bot.hp = bot.hp - amount <= 1 ? bot.maxHp : bot.hp - amount;
      const ratio = bot.hp === bot.maxHp ? 1 : Math.max(0.1, sim);
      bot.hpBarFill.scale.x = ratio;
      bot.hpBarFill.position.x = -(1 - ratio) * 0.43;
      return { eliminated: false, hitPointColor: 0x6ae0b9 };
    }

    const result = applyDamage(bot.hp, amount);
    bot.hp = result.hp;
    bot.alerted = true;

    const ratio = Math.max(0, bot.hp / bot.maxHp);
    bot.hpBarFill.scale.x = Math.max(0.001, ratio);
    bot.hpBarFill.position.x = -(1 - ratio) * 0.43;

    if (result.defeated) {
      bot.alive = false;
      bot.state = 'dead';
      bot.koTimer = 0.55;
      bot.hasAttackToken = false;
      bot.telegraphBeam.visible = false;
      bot.hpBarBg.visible = false;
      for (const h of bot.hitBoxes) h.visible = false;
      return { eliminated: true, hitPointColor: bot.config.accentColor };
    }
    return { eliminated: false, hitPointColor: 0xffd27a };
  }

  public activeBots(): BotEntity[] {
    return this.bots.filter((b) => b.activeInPool);
  }

  public totalActiveCount(): number {
    return this.activeCount;
  }

  public aliveCount(): number {
    let count = 0;
    for (const b of this.bots) {
      if (b.activeInPool && b.alive) count++;
    }
    return count;
  }

  private countActiveTokens(): number {
    let n = 0;
    for (const b of this.bots) if (b.activeInPool && b.alive && b.hasAttackToken) n++;
    return n;
  }

  public update(
    dt: number,
    playerPos: Vec3,
    cameraPos: THREE.Vector3,
    colliders: AabbCollider[],
    combatEnabled: boolean,
    onTelegraph: (archetype: BotArchetype) => void,
    onAttack: (evt: BotAttackEvent) => void,
    mapHalfSize: number = MAP_HALF_SIZE,
  ): void {
    const playerEye: Vec3 = {
      x: playerPos.x,
      y: playerPos.y + PLAYER_CONFIG.eyeHeight * 0.85,
      z: playerPos.z,
    };

    for (const bot of this.bots) {
      if (!bot.activeInPool) continue;

      if (bot.hitFlashTimer > 0) {
        bot.hitFlashTimer -= dt;
        if (bot.hitFlashTimer <= 0) {
          bot.bodyMat.emissive.setHex(0x000000);
          bot.bodyMat.emissiveIntensity = 0;
        }
      }

      if (!bot.alive) {
        if (bot.koTimer > 0) {
          bot.koTimer = Math.max(0, bot.koTimer - dt);
          const p = 1 - bot.koTimer / 0.55;
          const ease = p * p;
          bot.bodyGroup.rotation.x = -ease * (Math.PI * 0.48);
          bot.bodyGroup.position.y = -ease * 0.14;
        }
        continue;
      }

      bot.hpBarBg.lookAt(cameraPos);

      const dxP = playerPos.x - bot.x;
      const dzP = playerPos.z - bot.z;
      const distToPlayer = Math.hypot(dxP, dzP);
      const botEye: Vec3 = { x: bot.x, y: 1.48 - bot.crouchAmount * 0.35, z: bot.z };

      let moveX = 0;
      let moveZ = 0;
      let desiredYaw = Math.atan2(dxP, dzP);
      let targetCrouch = 0;

      if (!combatEnabled) {
        // Gentle lobby showcase patrol
        const wp = bot.def.patrol[bot.patrolIndex];
        const wdx = wp.x - bot.x;
        const wdz = wp.z - bot.z;
        const wdist = Math.hypot(wdx, wdz);
        if (wdist < 0.65) {
          bot.patrolIndex = (bot.patrolIndex + 1) % bot.def.patrol.length;
        } else {
          moveX = (wdx / wdist) * bot.config.moveSpeed * 0.42;
          moveZ = (wdz / wdist) * bot.config.moveSpeed * 0.42;
          desiredYaw = Math.atan2(wdx, wdz);
        }
        bot.telegraphBeam.visible = false;
      } else if (this.behavior === 'idle') {
        bot.telegraphBeam.visible = false;
        bot.visorMat.emissiveIntensity = 0.55;
      } else if (this.behavior === 'crouch') {
        targetCrouch = 1;
        bot.telegraphBeam.visible = false;
        bot.visorMat.emissiveIntensity = 0.55;
      } else if (this.behavior === 'walk' || this.behavior === 'run') {
        bot.telegraphBeam.visible = false;
        const speedMult = this.behavior === 'run' ? 1.48 : 0.72;
        const wp = bot.def.patrol[bot.patrolIndex];
        const wdx = wp.x - bot.x;
        const wdz = wp.z - bot.z;
        const wdist = Math.hypot(wdx, wdz);
        if (wdist < 0.75) {
          bot.patrolIndex = (bot.patrolIndex + 1) % bot.def.patrol.length;
        } else {
          moveX = (wdx / wdist) * bot.config.moveSpeed * speedMult;
          moveZ = (wdz / wdist) * bot.config.moveSpeed * speedMult;
          desiredYaw = Math.atan2(wdx, wdz);
        }
      } else {
        // 'shoot' mode: active tactical movement + telegraphed attacks
        const canSeePlayer = distToPlayer < 32 && hasLineOfSight(botEye, playerEye, colliders);
        bot.fireCooldown = Math.max(0, bot.fireCooldown - dt);
        bot.strafeTimer -= dt;
        if (bot.strafeTimer <= 0) {
          bot.strafeSign *= -1;
          bot.strafeTimer = 1.4 + Math.random() * 1.4;
        }

        if (bot.state === 'windup') {
          bot.windupTimer -= dt;
          bot.visorMat.emissiveIntensity = 1.9;
          bot.muzzleNode.getWorldPosition(_tmpVec);
          _tmpTarget.set(playerEye.x, playerEye.y - 0.12, playerEye.z);
          _tmpDir.subVectors(_tmpTarget, _tmpVec);
          const beamLen = _tmpDir.length();
          if (beamLen > 0.25) {
            bot.telegraphBeam.position.addVectors(_tmpVec, _tmpTarget).multiplyScalar(0.5);
            bot.telegraphBeam.quaternion.setFromUnitVectors(_up, _tmpDir.normalize());
            bot.telegraphBeam.scale.set(
              bot.def.archetype === 'marksman' ? 1.4 : 0.9,
              beamLen,
              bot.def.archetype === 'marksman' ? 1.4 : 0.9,
            );
            bot.telegraphBeam.visible = true;
          }

          if (!canSeePlayer) {
            bot.state = 'engage';
            bot.hasAttackToken = false;
            bot.telegraphBeam.visible = false;
            bot.visorMat.emissiveIntensity = 0.45;
          } else if (bot.windupTimer <= 0) {
            bot.telegraphBeam.visible = false;
            bot.visorMat.emissiveIntensity = 0.45;
            bot.hasAttackToken = false;
            bot.fireCooldown = bot.config.fireInterval * (0.85 + Math.random() * 0.3);
            bot.state = 'recover';
            bot.recoverTimer = 0.28;

            const distPenalty = Math.min(0.28, distToPlayer / 95);
            const hitPlayer = Math.random() < Math.max(0.25, bot.config.accuracy - distPenalty);
            bot.muzzleNode.getWorldPosition(_tmpVec);
            const missOffset = hitPlayer
              ? 0
              : (Math.random() > 0.5 ? 1 : -1) * (0.75 + Math.random() * 0.65);
            const targetOut = new THREE.Vector3(
              playerEye.x + missOffset,
              playerEye.y + (hitPlayer ? -0.15 : 0.25),
              playerEye.z + missOffset * 0.5,
            );

            onAttack({
              botId: bot.def.id,
              muzzlePos: _tmpVec.clone(),
              targetPos: targetOut,
              hitPlayer,
              damage: bot.config.damage,
              archetype: bot.def.archetype,
            });
          }
        } else {
          bot.telegraphBeam.visible = false;
          bot.visorMat.emissiveIntensity = canSeePlayer ? 0.95 : 0.45;

          if (bot.state === 'recover') {
            bot.recoverTimer -= dt;
            if (bot.recoverTimer <= 0) bot.state = canSeePlayer ? 'engage' : 'patrol';
          }

          const isRecovering = bot.state === 'recover';
          if (canSeePlayer) {
            if (!isRecovering) bot.state = 'engage';
            const nx = distToPlayer > 0.01 ? dxP / distToPlayer : 0;
            const nz = distToPlayer > 0.01 ? dzP / distToPlayer : 1;
            const perpX = -nz * bot.strafeSign;
            const perpZ = nx * bot.strafeSign;

            if (bot.def.archetype === 'patrol') {
              const radial = distToPlayer > 12 ? 0.45 : distToPlayer < 6.5 ? -0.5 : 0.05;
              moveX = (nx * radial + perpX * 0.9) * bot.config.moveSpeed;
              moveZ = (nz * radial + perpZ * 0.9) * bot.config.moveSpeed;
            } else if (bot.def.archetype === 'marksman') {
              const radial = distToPlayer < 13.5 ? -0.65 : distToPlayer > 21 ? 0.4 : 0;
              moveX = (nx * radial + perpX * 0.4) * bot.config.moveSpeed;
              moveZ = (nz * radial + perpZ * 0.4) * bot.config.moveSpeed;
            } else {
              const radial = distToPlayer > 7.5 ? 0.78 : distToPlayer < 4.5 ? -0.25 : 0.1;
              moveX = (nx * radial + perpX * 0.35) * bot.config.moveSpeed;
              moveZ = (nz * radial + perpZ * 0.35) * bot.config.moveSpeed;
            }

            if (
              bot.fireCooldown <= 0 &&
              !isRecovering &&
              this.countActiveTokens() < this.maxConcurrentAttackers
            ) {
              bot.hasAttackToken = true;
              bot.state = 'windup';
              bot.windupTimer = bot.config.windupDuration;
              onTelegraph(bot.def.archetype);
            }
          } else {
            const wp = bot.def.patrol[bot.patrolIndex];
            const wdx = wp.x - bot.x;
            const wdz = wp.z - bot.z;
            const wdist = Math.hypot(wdx, wdz);
            if (wdist < 0.7) {
              bot.patrolIndex = (bot.patrolIndex + 1) % bot.def.patrol.length;
            } else {
              moveX = (wdx / wdist) * bot.config.moveSpeed * 0.55;
              moveZ = (wdz / wdist) * bot.config.moveSpeed * 0.55;
              desiredYaw = Math.atan2(wdx, wdz);
            }
          }
        }
      }

      // Soft separation between active bots
      for (const other of this.bots) {
        if (other === bot || !other.activeInPool || !other.alive) continue;
        const sx = bot.x - other.x;
        const sz = bot.z - other.z;
        const sd = Math.hypot(sx, sz);
        if (sd > 0.01 && sd < 1.8) {
          const push = (1.8 - sd) * 1.4;
          moveX += (sx / sd) * push;
          moveZ += (sz / sd) * push;
        }
      }

      const resolved = resolveCylinderXZ(
        bot.x + moveX * dt,
        0,
        bot.z + moveZ * dt,
        0.5,
        1.75,
        colliders,
        mapHalfSize,
      );
      const speed = dt > 1e-5 ? Math.hypot(resolved.x - bot.x, resolved.z - bot.z) / dt : 0;
      bot.x = resolved.x;
      bot.z = resolved.z;

      let diff = desiredYaw - bot.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      bot.yaw += diff * (1 - Math.exp(-8.5 * dt));

      // Smooth crouch transition (lowers body & head hitbox together!)
      bot.crouchAmount += (targetCrouch - bot.crouchAmount) * (1 - Math.exp(-10 * dt));
      const crouchDrop = bot.crouchAmount * 0.42;

      if (speed > 0.25) {
        bot.walkPhase += dt * speed * 2.2;
        const swing = Math.sin(bot.walkPhase) * 0.46;
        bot.leftLeg.rotation.x = swing;
        bot.rightLeg.rotation.x = -swing;
        bot.bodyGroup.position.y = Math.abs(Math.cos(bot.walkPhase)) * 0.045 - crouchDrop;
      } else {
        bot.leftLeg.rotation.x *= 0.85;
        bot.rightLeg.rotation.x *= 0.85;
        bot.bodyGroup.position.y = -crouchDrop;
      }

      bot.hpBarBg.position.y = 2.08 - crouchDrop;
      bot.root.position.set(bot.x, bot.y, bot.z);
      bot.root.rotation.y = bot.yaw;
    }
  }

  public dispose(): void {
    for (const bot of this.bots) {
      this.scene.remove(bot.root);
      this.scene.remove(bot.telegraphBeam);
    }
    for (const d of this.disposables) d.dispose();
  }
}

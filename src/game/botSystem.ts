import * as THREE from 'three';
import { BOT_SPAWNS, BotSpawnDef } from './mapData';
import { hasLineOfSight, resolveCylinderXZ } from './physics';
import { applyDamage } from './rules';
import { AabbCollider, BOT_CONFIGS, BotArchetype, BotConfig, PLAYER_CONFIG, Vec3 } from './types';

export interface BotHitTarget {
  botId: string;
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
  alerted: boolean;
  hasAttackToken: boolean;
}

const _tmpVec = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/**
 * Manages the 3 composite tactical bots with distinct movement & combat policies,
 * telegraphed attacks, hit-flash feedback, KO topple, and a shared attack token pool.
 */
export class BotManager {
  public readonly bots: BotEntity[] = [];
  public readonly hitTargets: BotHitTarget[] = [];
  public readonly hitMeshes: THREE.Object3D[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly maxConcurrentAttackers = 2;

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
      hitBody: track(new THREE.BoxGeometry(0.72, 1.32, 0.52)),
      hitHead: track(new THREE.BoxGeometry(0.5, 0.48, 0.5)),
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
    const invisibleHitMat = track(
      new THREE.MeshBasicMaterial({ visible: false }),
    );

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

      // Grounded contact shadow disc (stays flat under feet)
      const shadow = new THREE.Mesh(sharedGeos.shadow, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.02;
      root.add(shadow);

      // 1-2. Legs (pivoted near hip for stride animation)
      const leftLeg = new THREE.Mesh(sharedGeos.leg, darkMat);
      leftLeg.position.set(-0.14, 0.36, 0);
      leftLeg.castShadow = castShadows;
      const rightLeg = new THREE.Mesh(sharedGeos.leg, darkMat);
      rightLeg.position.set(0.14, 0.36, 0);
      rightLeg.castShadow = castShadows;
      bodyGroup.add(leftLeg, rightLeg);

      // 3. Pelvis
      const pelvis = new THREE.Mesh(sharedGeos.pelvis, darkMat);
      pelvis.position.set(0, 0.74, 0);
      bodyGroup.add(pelvis);

      // 4. Torso armored vest
      const torso = new THREE.Mesh(sharedGeos.torso, bodyMat);
      torso.position.set(0, 1.12, 0);
      torso.castShadow = castShadows;
      bodyGroup.add(torso);

      // 5-6. Shoulder pauldrons (larger on Heavy archetype)
      const shScale = def.archetype === 'heavy' ? 1.4 : def.archetype === 'patrol' ? 0.86 : 1.0;
      const shoulderL = new THREE.Mesh(sharedGeos.shoulder, accentMat);
      shoulderL.scale.setScalar(shScale);
      shoulderL.position.set(-0.37, 1.32, 0);
      const shoulderR = shoulderL.clone();
      shoulderR.position.x = 0.37;
      bodyGroup.add(shoulderL, shoulderR);

      // 7. Tactical backpack + antenna
      const pack = new THREE.Mesh(sharedGeos.pack, darkMat);
      pack.position.set(0, 1.16, -0.22);
      bodyGroup.add(pack);
      if (def.archetype !== 'heavy') {
        const antenna = new THREE.Mesh(sharedGeos.antenna, steelMat);
        antenna.position.set(0.12, 1.56, -0.24);
        bodyGroup.add(antenna);
      }

      // 8. Head + Helmet + Glowing Visor
      const head = new THREE.Mesh(sharedGeos.head, darkMat);
      head.position.set(0, 1.59, 0);
      const helmet = new THREE.Mesh(sharedGeos.helmet, helmetMat);
      helmet.position.set(0, 1.69, 0);
      const visor = new THREE.Mesh(sharedGeos.visor, visorMat);
      visor.position.set(0, 1.61, 0.17);
      bodyGroup.add(head, helmet, visor);

      // 9. Weapon silhouette & muzzle anchor
      const gun = new THREE.Mesh(sharedGeos.gun, steelMat);
      gun.position.set(0.28, 1.1, 0.28);
      if (def.archetype === 'marksman') gun.scale.set(0.85, 0.85, 1.45);
      else if (def.archetype === 'heavy') gun.scale.set(1.25, 1.25, 1.15);
      bodyGroup.add(gun);

      const muzzleNode = new THREE.Object3D();
      muzzleNode.position.set(0.28, 1.12, 0.62);
      bodyGroup.add(muzzleNode);

      // Telegraph beam (visible during windup before firing)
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

      // Compact floating world-space HP bar above helmet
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

      // Invisible fast raycast hitboxes (body + head)
      const hitBody = new THREE.Mesh(sharedGeos.hitBody, invisibleHitMat);
      hitBody.position.set(0, 0.72, 0);
      hitBody.userData = { botId: def.id, headshot: false };
      const hitHead = new THREE.Mesh(sharedGeos.hitHead, invisibleHitMat);
      hitHead.position.set(0, 1.62, 0);
      hitHead.userData = { botId: def.id, headshot: true };
      bodyGroup.add(hitBody, hitHead);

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
        hitBoxes: [hitBody, hitHead],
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
        alerted: false,
        hasAttackToken: false,
      };
      this.bots.push(entity);
      this.hitTargets.push({ botId: def.id, headshot: false, mesh: hitBody });
      this.hitTargets.push({ botId: def.id, headshot: true, mesh: hitHead });
      this.hitMeshes.push(hitBody, hitHead);
    }
  }

  public reset(): void {
    for (const bot of this.bots) {
      bot.x = bot.def.spawn.x;
      bot.y = bot.def.spawn.y;
      bot.z = bot.def.spawn.z;
      bot.yaw = 0;
      bot.hp = bot.maxHp;
      bot.alive = true;
      bot.state = 'patrol';
      bot.patrolIndex = 0;
      bot.fireCooldown = 1.0 + Math.random() * 0.7;
      bot.windupTimer = 0;
      bot.recoverTimer = 0;
      bot.hitFlashTimer = 0;
      bot.koTimer = 0;
      bot.alerted = false;
      bot.hasAttackToken = false;
      bot.root.visible = true;
      bot.root.position.set(bot.x, bot.y, bot.z);
      bot.root.rotation.set(0, 0, 0);
      bot.bodyGroup.rotation.set(0, 0, 0);
      bot.bodyGroup.position.set(0, 0, 0);
      bot.bodyMat.emissive.setHex(0x000000);
      bot.bodyMat.emissiveIntensity = 0;
      bot.visorMat.emissiveIntensity = 0.45;
      bot.telegraphBeam.visible = false;
      bot.hpBarBg.visible = true;
      bot.hpBarFill.scale.x = 1;
      bot.hpBarFill.position.x = 0;
      for (const h of bot.hitBoxes) h.visible = true;
    }
  }

  public damageBot(
    botId: string,
    amount: number,
  ): { eliminated: boolean; hitPointColor: number } | null {
    const bot = this.bots.find((b) => b.def.id === botId);
    if (!bot || !bot.alive) return null;

    const result = applyDamage(bot.hp, amount);
    bot.hp = result.hp;
    bot.alerted = true;
    bot.hitFlashTimer = 0.08;
    bot.bodyMat.emissive.setHex(0xffffff);
    bot.bodyMat.emissiveIntensity = 0.85;

    // Update HP bar scale & left-anchor offset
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

  public aliveCount(): number {
    let count = 0;
    for (const b of this.bots) if (b.alive) count++;
    return count;
  }

  private countActiveTokens(): number {
    let n = 0;
    for (const b of this.bots) if (b.alive && b.hasAttackToken) n++;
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
  ): void {
    const playerEye: Vec3 = { x: playerPos.x, y: playerPos.y + PLAYER_CONFIG.eyeHeight * 0.85, z: playerPos.z };

    for (const bot of this.bots) {
      // Handle hit flash fade
      if (bot.hitFlashTimer > 0) {
        bot.hitFlashTimer -= dt;
        if (bot.hitFlashTimer <= 0) {
          bot.bodyMat.emissive.setHex(0x000000);
          bot.bodyMat.emissiveIntensity = 0;
        }
      }

      // KO topple transition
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

      // Billboard HP bar toward camera
      bot.hpBarBg.lookAt(cameraPos);

      const botEye: Vec3 = { x: bot.x, y: 1.48, z: bot.z };
      const dxP = playerPos.x - bot.x;
      const dzP = playerPos.z - bot.z;
      const distToPlayer = Math.hypot(dxP, dzP);
      const canSeePlayer = combatEnabled && distToPlayer < 32 && hasLineOfSight(botEye, playerEye, colliders);

      if (canSeePlayer) bot.alerted = true;
      bot.fireCooldown = Math.max(0, bot.fireCooldown - dt);
      bot.strafeTimer -= dt;
      if (bot.strafeTimer <= 0) {
        bot.strafeSign *= -1;
        bot.strafeTimer = 1.4 + Math.random() * 1.4;
      }

      let moveX = 0;
      let moveZ = 0;
      let desiredYaw = bot.yaw;

      if (!combatEnabled) {
        // Gentle idle patrol on Title screen so world feels alive
        const wp = bot.def.patrol[bot.patrolIndex];
        const wdx = wp.x - bot.x;
        const wdz = wp.z - bot.z;
        const wdist = Math.hypot(wdx, wdz);
        if (wdist < 0.7) {
          bot.patrolIndex = (bot.patrolIndex + 1) % bot.def.patrol.length;
        } else {
          moveX = (wdx / wdist) * bot.config.moveSpeed * 0.45;
          moveZ = (wdz / wdist) * bot.config.moveSpeed * 0.45;
          desiredYaw = Math.atan2(wdx, wdz);
        }
        bot.telegraphBeam.visible = false;
      } else if (bot.state === 'windup') {
        desiredYaw = Math.atan2(dxP, dzP);
        bot.windupTimer -= dt;
        bot.visorMat.emissiveIntensity = 1.9;

        // Visible laser/sight telegraph pointing toward player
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

        // Cancel cleanly if line of sight breaks during windup
        if (!canSeePlayer) {
          bot.state = 'engage';
          bot.hasAttackToken = false;
          bot.telegraphBeam.visible = false;
          bot.visorMat.emissiveIntensity = 0.45;
        } else if (bot.windupTimer <= 0) {
          // Execute shot!
          bot.telegraphBeam.visible = false;
          bot.visorMat.emissiveIntensity = 0.45;
          bot.hasAttackToken = false;
          bot.fireCooldown = bot.config.fireInterval * (0.85 + Math.random() * 0.3);
          bot.state = 'recover';
          bot.recoverTimer = 0.28;

          // Distance & movement affect bot accuracy fairly
          const distPenalty = Math.min(0.28, distToPlayer / 95);
          const hitRoll = Math.random();
          const hitPlayer = hitRoll < Math.max(0.25, bot.config.accuracy - distPenalty);

          bot.muzzleNode.getWorldPosition(_tmpVec);
          const missOffset = hitPlayer ? 0 : (Math.random() > 0.5 ? 1 : -1) * (0.75 + Math.random() * 0.65);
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

        if (canSeePlayer || bot.alerted) {
          const isRecovering = bot.state === 'recover';
          if (!isRecovering) bot.state = 'engage';
          desiredYaw = Math.atan2(dxP, dzP);
          const nx = distToPlayer > 0.01 ? dxP / distToPlayer : 0;
          const nz = distToPlayer > 0.01 ? dzP / distToPlayer : 1;
          const perpX = -nz * bot.strafeSign;
          const perpZ = nx * bot.strafeSign;

          // 3 distinct archetype movement policies:
          if (bot.def.archetype === 'patrol') {
            // Flanker: circles aggressively perpendicular to player
            const radial = distToPlayer > 12 ? 0.45 : distToPlayer < 6.5 ? -0.5 : 0.05;
            moveX = (nx * radial + perpX * 0.95) * bot.config.moveSpeed;
            moveZ = (nz * radial + perpZ * 0.95) * bot.config.moveSpeed;
          } else if (bot.def.archetype === 'marksman') {
            // Kiter: backs up to preserve long sightline, gentle lateral sidestep
            const radial = distToPlayer < 13.5 ? -0.7 : distToPlayer > 21 ? 0.45 : 0;
            moveX = (nx * radial + perpX * 0.45) * bot.config.moveSpeed;
            moveZ = (nz * radial + perpZ * 0.45) * bot.config.moveSpeed;
          } else {
            // Heavy pusher: advances steadily to close-mid range
            const radial = distToPlayer > 7.5 ? 0.85 : distToPlayer < 4.5 ? -0.25 : 0.1;
            moveX = (nx * radial + perpX * 0.35) * bot.config.moveSpeed;
            moveZ = (nz * radial + perpZ * 0.35) * bot.config.moveSpeed;
          }

          // Request attack token when ready & clear LOS
          if (
            canSeePlayer &&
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
          // Patrol waypoints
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

      // Soft separation between bots so they never stack
      for (const other of this.bots) {
        if (other === bot || !other.alive) continue;
        const sx = bot.x - other.x;
        const sz = bot.z - other.z;
        const sd = Math.hypot(sx, sz);
        if (sd > 0.01 && sd < 2.2) {
          const push = (2.2 - sd) * 1.4;
          moveX += (sx / sd) * push;
          moveZ += (sz / sd) * push;
        }
      }

      const resolved = resolveCylinderXZ(
        bot.x + moveX * dt,
        0,
        bot.z + moveZ * dt,
        0.52,
        1.75,
        colliders,
      );
      const speed = dt > 1e-5 ? Math.hypot(resolved.x - bot.x, resolved.z - bot.z) / dt : 0;
      bot.x = resolved.x;
      bot.z = resolved.z;

      // Smooth yaw turn
      let diff = desiredYaw - bot.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      bot.yaw += diff * (1 - Math.exp(-8.5 * dt));

      // Distance-synced stride animation
      if (speed > 0.25) {
        bot.walkPhase += dt * speed * 2.2;
        const swing = Math.sin(bot.walkPhase) * 0.42;
        bot.leftLeg.rotation.x = swing;
        bot.rightLeg.rotation.x = -swing;
        bot.bodyGroup.position.y = Math.abs(Math.cos(bot.walkPhase)) * 0.04;
      } else {
        bot.leftLeg.rotation.x *= 0.85;
        bot.rightLeg.rotation.x *= 0.85;
        bot.bodyGroup.position.y *= 0.85;
      }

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

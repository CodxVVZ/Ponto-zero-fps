import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundSystem } from './audio';
import { BotManager } from './botSystem';
import { CrateId } from './crates';
import {
  computeTrainingCoinReward,
  CrateOpenResult,
  EconomyState,
  equipSkinOnState,
  loadEconomyState,
  openCrateOnState,
  saveEconomyState,
} from './economy';
import { InputSystem } from './inputSystem';
import { buildMap, BuiltMap } from './mapBuilder';
import { DEFAULT_MAP_ID, getMapDef } from './maps';
import { GameMapDef, MapId } from './maps/types';
import { computeResponsiveFov, isPortraitViewport, readViewportSize } from './orientation';
import { ParticlePool } from './particles';
import { clampDt, findClosestWallHit, PlayerMoveState, stepPlayerPhysics } from './physics';
import {
  applyDamage,
  computeZoneDamage,
  createWeaponState,
  startReload,
  tickWeaponDetailed,
  tryFireWeapon,
} from './rules';
import {
  GameSettings,
  GRAPHICS_PRESETS,
  loadSettings,
  sanitizeSettings,
  saveSettings,
} from './settings';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  clampBotCount,
  createInitialTrainingStats,
  DEFAULT_TRAINING_CONFIG,
  GameMode,
  TrainingConfig,
  TrainingStats,
} from './trainingTypes';
import {
  GamePhase,
  HudSnapshot,
  PLAYER_CONFIG,
  RoundOutcome,
  WeaponState,
} from './types';
import {
  DEFAULT_PRIMARY_WEAPON,
  DEFAULT_SECONDARY_WEAPON,
  HitZone,
  WeaponDef,
  WeaponId,
  WEAPONS,
  WeaponSlot,
} from './weapons';
import { WeaponViewModel } from './weaponSystem';

const BEST_TIME_STORAGE_KEY = 'ponto_zero_best_time_v1';

// Module-scoped scratch helpers — zero per-frame allocations
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _muzzleWorld = new THREE.Vector3();
const _hitPoint = new THREE.Vector3();
const _camEuler = new THREE.Euler(0, 0, 0, 'YXZ');

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function readBestTime(): number | null {
  try {
    const raw = window.localStorage.getItem(BEST_TIME_STORAGE_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function writeBestTime(val: number): void {
  try {
    window.localStorage.setItem(BEST_TIME_STORAGE_KEY, val.toFixed(2));
  } catch {
    // ignore storage errors
  }
}

export class GameEngine {
  public readonly input = new InputSystem();
  private readonly sound = new SoundSystem();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly fog: THREE.FogExp2;
  private readonly textures: ProceduralTextureSet;
  private currentMap: GameMapDef = getMapDef(DEFAULT_MAP_ID);
  private map: BuiltMap;
  private readonly weapon: WeaponViewModel;
  private readonly bots: BotManager;
  private readonly particles: ParticlePool;
  private readonly raycaster = new THREE.Raycaster();
  private readonly isSoftwareGl: boolean;
  private readonly resizeObserver: ResizeObserver;

  private mode: GameMode = 'lobby';
  private phase: GamePhase = 'title';
  private outcome: RoundOutcome = 'none';
  private settings: GameSettings = loadSettings();
  private economy: EconomyState = loadEconomyState();
  private trainingConfig: TrainingConfig = { ...DEFAULT_TRAINING_CONFIG };
  private trainingStats: TrainingStats = createInitialTrainingStats();
  private pendingDefeatDelay = 0;
  private coinPopupAmount = 0;
  private coinPopupTimer = 0;

  private player: PlayerMoveState = {
    x: this.currentMap.playerSpawn.position.x,
    y: this.currentMap.playerSpawn.position.y,
    z: this.currentMap.playerSpawn.position.z,
    vy: 0,
    grounded: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
  };
  private yaw = this.currentMap.playerSpawn.yaw;
  private pitch = this.currentMap.playerSpawn.pitch;
  private hp = PLAYER_CONFIG.maxHp;
  private hpGhost = PLAYER_CONFIG.maxHp;
  private damageTaken = 0;
  private primaryWeaponId: WeaponId = DEFAULT_PRIMARY_WEAPON;
  private secondaryWeaponId: WeaponId = DEFAULT_SECONDARY_WEAPON;
  private activeSlot: WeaponSlot = 'primary';
  private slotStates: Record<WeaponSlot, WeaponState> = {
    primary: createWeaponState(WEAPONS[DEFAULT_PRIMARY_WEAPON]),
    secondary: createWeaponState(WEAPONS[DEFAULT_SECONDARY_WEAPON]),
  };
  private zoomLevel = 0;
  private baseFov = 72;
  private currentFov = 72;
  private elapsedTime = 0;
  private bestTime: number | null = readBestTime();
  private titleOrbitAngle = 0.55;

  private hitstopTimer = 0;
  private trauma = 0;
  private hitMarkerTimer = 0;
  private hitMarkerHeadshot = false;
  private hitMarkerZone: HitZone = 'body';
  private damageFlashTimer = 0;
  private damageDirectionAngle: number | null = null;
  private damageDirTimer = 0;
  private footstepDist = 0;
  private pointerLocked = false;
  private orientationBlocked = false;
  private pausedByOrientation = false;
  private settingsOpen = false;
  private trainingPanelOpen = false;
  private weaponsPanelOpen = false;

  private frameId = 0;
  private disposed = false;
  private lastTickMs = 0;
  private fpsAccumTime = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private hudEmitTimer = 0;
  private lastEmitForce = true;

  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;
  private onResizeBound: () => void;
  private onOrientationBound: () => void;

  constructor(
    private readonly container: HTMLElement,
    private readonly onHudUpdate: (snapshot: HudSnapshot) => void,
    autostart: boolean,
  ) {
    this.isSoftwareGl = detectSoftwareWebGL();
    const preset = GRAPHICS_PRESETS[this.settings.graphicsQuality];

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, preset.dprCap),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && preset.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const vp = readViewportSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    const width = Math.max(1, container.clientWidth || vp.width);
    const height = Math.max(1, container.clientHeight || vp.height);
    this.orientationBlocked = isPortraitViewport(width, height);
    this.renderer.setSize(width, height, true);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.textures = createProceduralTextures(this.renderer);
    this.scene.background = this.textures.skyGradient;
    this.fog = new THREE.FogExp2(0xd9ccb4, preset.fogDensity);
    this.scene.fog = this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      computeResponsiveFov(width, height),
      width / height,
      0.1,
      preset.cameraFar,
    );
    this.scene.add(this.camera);

    const hemi = new THREE.HemisphereLight(0x9fc5e8, 0xc29e74, 0.92);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.65);
    this.sunLight.position.set(22, 34, 18);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = preset.shadows;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 6;
      this.sunLight.shadow.camera.far = 92;
      const d = 26;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.025;
    }
    this.scene.add(this.sunLight);

    this.map = buildMap(this.currentMap, this.textures, !this.isSoftwareGl && preset.shadows);
    this.scene.add(this.map.group);

    this.weapon = new WeaponViewModel(this.camera);
    this.weapon.setAspect(width / height);
    this.weapon.syncEquippedSkins(this.economy.equippedSkins);
    this.bots = new BotManager(
      this.scene,
      this.textures.contactShadow,
      !this.isSoftwareGl && preset.shadows,
    );
    this.bots.loadMapSpawns(this.currentMap.botSpawns);
    this.bots.configureTraining({
      botCount: this.trainingConfig.botCount,
      behavior: this.trainingConfig.behavior,
      immortal: this.trainingConfig.immortalBots,
    });
    this.particles = new ParticlePool(this.scene);

    this.sound.setVolumes({
      master: this.settings.masterVolume,
      sfx: this.settings.sfxVolume,
      music: this.settings.musicVolume,
      muted: this.settings.muted,
    });

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.stopLoop();
    };
    this.onContextRestoredBound = () => {
      this.lastTickMs = performance.now();
      this.scheduleNextTick();
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.input.attach(container);
    this.input.isPlayingQuery = () =>
      this.phase === 'playing' &&
      !this.settingsOpen &&
      !this.trainingPanelOpen &&
      !this.weaponsPanelOpen &&
      !this.orientationBlocked;
    this.input.onFirstInteract = () => this.sound.unlock();
    this.input.onPauseToggle = () => {
      if (this.orientationBlocked) return;
      if (this.settingsOpen) return;
      if (this.weaponsPanelOpen) {
        this.weaponsPanelOpen = false;
        this.emitHud();
        return;
      }
      if (this.trainingPanelOpen) {
        this.trainingPanelOpen = false;
        this.emitHud();
        return;
      }
      if (this.phase === 'playing') this.setPhase('paused');
      else if (this.phase === 'paused') this.setPhase('playing');
    };
    this.input.onMuteToggle = () => this.toggleMute();
    this.input.onSwapWeapon = () => this.swapWeapon();
    this.input.onSelectSlot = (slot) => this.selectSlot(slot);
    this.input.onToggleZoom = () => this.toggleZoom();
    this.input.onPointerLockChange = (locked) => {
      this.pointerLocked = locked;
      this.lastEmitForce = true;
    };

    this.onResizeBound = () => this.handleResize();
    this.onOrientationBound = () => {
      this.handleResize();
      window.setTimeout(() => {
        if (!this.disposed) this.handleResize();
      }, 120);
    };

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('orientationchange', this.onOrientationBound);
    window.visualViewport?.addEventListener('resize', this.onResizeBound);
    screen.orientation?.addEventListener?.('change', this.onOrientationBound);

    if (autostart) {
      this.enterTraining();
    } else {
      this.mode = 'lobby';
      this.setPhase('title');
      this.positionTitleCamera(0);
    }

    this.emitHud();
    this.lastTickMs = performance.now();
    this.tick();
  }

  public getSettings(): GameSettings {
    return this.settings;
  }

  public applySettings(next: GameSettings): void {
    const clean = sanitizeSettings(next);
    const prevQuality = this.settings.graphicsQuality;
    this.settings = clean;
    saveSettings(clean);

    this.sound.setVolumes({
      master: clean.masterVolume,
      sfx: clean.sfxVolume,
      music: clean.musicVolume,
      muted: clean.muted,
    });

    if (prevQuality !== clean.graphicsQuality) {
      const preset = GRAPHICS_PRESETS[clean.graphicsQuality];
      this.camera.far = preset.cameraFar;
      this.camera.updateProjectionMatrix();
      this.fog.density = preset.fogDensity;
      if (!this.isSoftwareGl) {
        this.renderer.shadowMap.enabled = preset.shadows;
        this.sunLight.castShadow = preset.shadows;
        this.bots.setCastShadows(preset.shadows);
      }
      this.handleResize();
    }

    this.lastEmitForce = true;
    this.emitHud();
  }

  public applyTrainingConfig(patch: Partial<TrainingConfig>): void {
    this.trainingConfig = {
      ...this.trainingConfig,
      ...patch,
      botCount: clampBotCount(patch.botCount ?? this.trainingConfig.botCount),
    };
    this.bots.configureTraining({
      botCount: this.trainingConfig.botCount,
      behavior: this.trainingConfig.behavior,
      immortal: this.trainingConfig.immortalBots,
    });
    this.lastEmitForce = true;
    this.emitHud();
  }

  public setSettingsOpen(open: boolean): void {
    this.settingsOpen = open;
    if (open) this.input.clearAll();
  }

  public setTrainingPanelOpen(open: boolean): void {
    this.trainingPanelOpen = open;
    if (open) {
      this.zoomLevel = 0;
      this.input.clearAll();
    }
  }

  public setWeaponsPanelOpen(open: boolean): void {
    this.weaponsPanelOpen = open;
    if (open) {
      this.zoomLevel = 0;
      this.input.clearAll();
    }
  }

  private getActiveWeaponDef(): WeaponDef {
    const id = this.activeSlot === 'primary' ? this.primaryWeaponId : this.secondaryWeaponId;
    return WEAPONS[id];
  }

  private getActiveWeaponState(): WeaponState {
    return this.slotStates[this.activeSlot];
  }

  public equipWeapon(id: WeaponId): void {
    this.sound.unlock();
    const def = WEAPONS[id];
    const slot = def.slot;
    if (slot === 'primary') {
      this.primaryWeaponId = id;
    } else {
      this.secondaryWeaponId = id;
    }
    this.slotStates[slot] = createWeaponState(def);
    this.activeSlot = slot;
    this.zoomLevel = 0;
    this.weapon.setWeapon(id);
    this.weapon.setHiddenForScope(false);
    this.sound.playWeaponSwap();
    this.lastEmitForce = true;
    this.emitHud();
  }

  public selectSlot(slot: WeaponSlot): void {
    if (this.activeSlot === slot) return;
    this.sound.unlock();
    // Cancel active reload on outgoing weapon cleanly
    this.slotStates[this.activeSlot].isReloading = false;
    this.slotStates[this.activeSlot].reloadTimer = 0;
    this.activeSlot = slot;
    this.zoomLevel = 0;
    const def = this.getActiveWeaponDef();
    this.weapon.setWeapon(def.id);
    this.weapon.setHiddenForScope(false);
    this.sound.playWeaponSwap();
    this.lastEmitForce = true;
    this.emitHud();
  }

  public swapWeapon(): void {
    this.selectSlot(this.activeSlot === 'primary' ? 'secondary' : 'primary');
  }

  public toggleZoom(): void {
    if (this.phase !== 'playing' || this.trainingPanelOpen || this.weaponsPanelOpen || this.settingsOpen) {
      return;
    }
    this.sound.unlock();
    const def = this.getActiveWeaponDef();
    const maxLevels = def.zoomLevels.length;
    if (maxLevels === 0) return;
    this.zoomLevel = (this.zoomLevel + 1) % (maxLevels + 1);
    const scopeActive = def.hasScopeOverlay && this.zoomLevel > 0;
    this.weapon.setHiddenForScope(scopeActive);
    this.sound.playZoomToggle(this.zoomLevel);
    this.lastEmitForce = true;
    this.emitHud();
  }

  public resetTrainingBots(): void {
    this.sound.unlock();
    this.bots.reset();
    this.bots.configureTraining({
      botCount: this.trainingConfig.botCount,
      behavior: this.trainingConfig.behavior,
      immortal: this.trainingConfig.immortalBots,
    });
    this.trainingStats = createInitialTrainingStats();
    this.lastEmitForce = true;
    this.emitHud();
  }

  public playTestSfx(): void {
    this.sound.unlock();
    this.sound.playHitMarker(true);
  }

  public openCrate(crateId: CrateId): CrateOpenResult | null {
    this.sound.unlock();
    const res = openCrateOnState(this.economy, crateId);
    if (!res) return null;
    this.economy = res.nextState;
    saveEconomyState(this.economy);
    this.lastEmitForce = true;
    this.emitHud();
    return res;
  }

  public equipSkin(weaponId: WeaponId, skinId: string): void {
    this.sound.unlock();
    const next = equipSkinOnState(this.economy, weaponId, skinId);
    if (next === this.economy) return;
    this.economy = next;
    saveEconomyState(this.economy);
    this.weapon.setWeaponSkin(weaponId, skinId);
    this.sound.playWeaponSwap();
    this.lastEmitForce = true;
    this.emitHud();
  }

  public playRouletteTick(pitchMult = 1): void {
    this.sound.unlock();
    this.sound.playRouletteTick(pitchMult);
  }

  public playCrateReveal(rarity: 'common' | 'rare' | 'epic' | 'legendary'): void {
    this.sound.unlock();
    this.sound.playCrateReveal(rarity);
  }

  public playUiError(): void {
    this.sound.unlock();
    this.sound.playUiError();
  }

  private handleResize(): void {
    const preset = GRAPHICS_PRESETS[this.settings.graphicsQuality];
    const vp = readViewportSize(
      this.container.clientWidth || window.innerWidth,
      this.container.clientHeight || window.innerHeight,
    );
    const w = Math.max(1, this.container.clientWidth || vp.width);
    const h = Math.max(1, this.container.clientHeight || vp.height);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.baseFov = computeResponsiveFov(w, h);
    const activeDef = this.getActiveWeaponDef();
    const mag = this.zoomLevel > 0 ? activeDef.zoomLevels[this.zoomLevel - 1] ?? 1 : 1;
    this.currentFov = this.baseFov / mag;
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();
    this.weapon.setAspect(aspect);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, preset.dprCap),
    );
    this.renderer.setSize(w, h, true);
  }

  public setOrientationPaused(isPortrait: boolean): void {
    if (this.orientationBlocked === isPortrait) return;
    this.orientationBlocked = isPortrait;

    if (isPortrait) {
      this.input.clearAll();
      this.sound.setMusicPlaying(false);
      if (this.phase === 'playing') {
        this.pausedByOrientation = true;
        this.setPhase('paused');
      }
    } else if (this.pausedByOrientation && this.phase === 'paused') {
      this.pausedByOrientation = false;
      this.setPhase('playing');
    }
    this.handleResize();
  }

  private setPhase(phase: GamePhase): void {
    this.phase = phase;
    document.body.dataset.state = phase;
    this.sound.setMusicPlaying(phase === 'playing' && !this.orientationBlocked);
    if (phase !== 'playing') {
      this.zoomLevel = 0;
      this.input.clearAll();
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
    const def = this.getActiveWeaponDef();
    this.weapon.setHiddenForScope(def.hasScopeOverlay && this.zoomLevel > 0);
    this.weapon.root.visible = phase !== 'title' && !(def.hasScopeOverlay && this.zoomLevel > 0);
    this.lastEmitForce = true;
    this.emitHud();
  }

  public getMapId(): MapId {
    return this.currentMap.id;
  }

  public setMap(mapId: MapId): void {
    const next = getMapDef(mapId);
    if (next.id === this.currentMap.id) return;
    const preset = GRAPHICS_PRESETS[this.settings.graphicsQuality];

    this.scene.remove(this.map.group);
    this.map.dispose();

    this.currentMap = next;
    this.fog.color.setHex(next.fogColor);
    if (!this.isSoftwareGl) {
      const d = next.halfSize + 6;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.far = Math.max(92, next.halfSize * 3.4);
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }

    this.map = buildMap(next, this.textures, !this.isSoftwareGl && preset.shadows);
    this.scene.add(this.map.group);

    this.bots.loadMapSpawns(next.botSpawns);
    this.trainingStats = createInitialTrainingStats();
    this.resetRoundState();
    this.lastEmitForce = true;
    this.emitHud();
  }

  public enterTraining(mapId?: MapId): void {
    this.sound.unlock();
    if (mapId && mapId !== this.currentMap.id) {
      this.setMap(mapId);
    }
    this.mode = 'training';
    this.trainingStats = createInitialTrainingStats();
    this.resetRoundState();
    this.bots.configureTraining({
      botCount: this.trainingConfig.botCount,
      behavior: this.trainingConfig.behavior,
      immortal: this.trainingConfig.immortalBots,
    });
    if (this.orientationBlocked) {
      this.pausedByOrientation = true;
      this.setPhase('paused');
    } else {
      this.pausedByOrientation = false;
      this.setPhase('playing');
    }
  }

  public returnToLobby(): void {
    this.pausedByOrientation = false;
    this.trainingPanelOpen = false;
    this.mode = 'lobby';
    this.bots.configureTraining({
      botCount: 5,
      behavior: 'walk',
      immortal: true,
    });
    this.resetRoundState();
    this.setPhase('title');
  }

  public startRound(): void {
    this.enterTraining();
  }

  public restartRound(): void {
    this.enterTraining();
  }

  public resumeRound(): void {
    if (this.phase !== 'paused' || this.orientationBlocked) return;
    this.sound.unlock();
    this.pausedByOrientation = false;
    this.setPhase('playing');
  }

  public goToTitle(): void {
    this.returnToLobby();
  }

  public togglePause(): void {
    if (this.orientationBlocked) return;
    if (this.phase === 'playing') {
      this.pausedByOrientation = false;
      this.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.pausedByOrientation = false;
      this.setPhase('playing');
    }
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.applySettings({
      ...this.settings,
      muted: !this.settings.muted,
    });
  }

  public triggerJump(): void {
    this.sound.unlock();
    this.input.triggerJump();
  }

  public triggerReload(): void {
    this.sound.unlock();
    this.input.triggerReload();
  }

  public setTouchMove(x: number, y: number): void {
    this.input.setTouchMove(x, y);
  }

  public addTouchLook(dxPx: number, dyPx: number): void {
    this.input.addTouchLook(
      dxPx,
      dyPx,
      PLAYER_CONFIG.lookSensitivityTouch * this.settings.sensitivity,
    );
  }

  public setTouchFire(held: boolean): void {
    this.sound.unlock();
    this.input.setTouchFire(held);
  }

  private resetRoundState(): void {
    const sp = this.currentMap.playerSpawn;
    this.outcome = 'none';
    this.player.x = sp.position.x;
    this.player.y = sp.position.y;
    this.player.z = sp.position.z;
    this.player.vy = 0;
    this.player.grounded = true;
    this.player.coyoteTimer = 0;
    this.player.jumpBufferTimer = 0;
    this.yaw = sp.yaw;
    this.pitch = sp.pitch;
    this.hp = PLAYER_CONFIG.maxHp;
    this.hpGhost = PLAYER_CONFIG.maxHp;
    this.damageTaken = 0;
    this.slotStates = {
      primary: createWeaponState(WEAPONS[this.primaryWeaponId]),
      secondary: createWeaponState(WEAPONS[this.secondaryWeaponId]),
    };
    this.zoomLevel = 0;
    const activeDef = this.getActiveWeaponDef();
    this.weapon.setWeapon(activeDef.id);
    this.weapon.setHiddenForScope(false);
    this.weapon.root.visible = this.phase !== 'title';
    this.elapsedTime = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.hitMarkerTimer = 0;
    this.hitMarkerZone = 'body';
    this.damageFlashTimer = 0;
    this.damageDirectionAngle = null;
    this.damageDirTimer = 0;
    this.pendingDefeatDelay = 0;
    this.footstepDist = 0;
    this.bots.reset();
    this.particles.clear();
    this.syncCamera();
    this.lastEmitForce = true;
  }

  private positionTitleCamera(dt: number): void {
    this.titleOrbitAngle += dt * 0.12;
    const isDesert = this.currentMap.theme === 'deserto';
    const radius = isDesert ? 34.0 : 22.5;
    const targetZ = isDesert ? -2.0 : -2.5;
    const cx = Math.sin(this.titleOrbitAngle) * radius;
    const cz = targetZ + Math.cos(this.titleOrbitAngle) * radius;
    this.camera.position.set(cx, isDesert ? 12.5 : 7.2, cz);
    this.camera.lookAt(0, isDesert ? 2.8 : 5.2, targetZ);
  }

  private syncCamera(): void {
    const activeDef = this.getActiveWeaponDef();
    const state = this.getActiveWeaponState();
    const shake = this.trauma * this.trauma;
    const shakeYaw = (Math.random() * 2 - 1) * 0.025 * shake;
    const shakePitch = (Math.random() * 2 - 1) * 0.022 * shake;
    const recoilLift = state.recoilKick * activeDef.recoilPitch * 1.45;

    this.camera.position.set(
      this.player.x,
      this.player.y + PLAYER_CONFIG.eyeHeight,
      this.player.z,
    );
    _camEuler.set(
      Math.max(-1.35, Math.min(1.35, this.pitch + recoilLift + shakePitch)),
      this.yaw + shakeYaw,
      0,
      'YXZ',
    );
    this.camera.quaternion.setFromEuler(_camEuler);
  }

  private performPlayerShot(moveSpeed: number): void {
    const def = this.getActiveWeaponDef();
    const state = this.getActiveWeaponState();
    const res = tryFireWeapon(state, def);
    if (res === 'empty') {
      if (this.trainingConfig.infiniteAmmo) {
        state.ammo = def.magazineSize;
        state.reserve = def.reserveStart;
        return;
      }
      if (startReload(state, def)) {
        this.sound.playReloadStart();
        this.lastEmitForce = true;
      } else {
        this.sound.playDryFire();
      }
      return;
    }
    if (res !== 'fired') return;

    if (this.trainingConfig.infiniteAmmo) {
      state.ammo = def.magazineSize;
      state.reserve = def.reserveStart;
    }

    this.trainingStats.shotsFired += 1;
    this.sound.playWeaponShot(def.id);
    const boltOrPumpDur = def.id === 'sniper' ? 0.85 : def.id === 'shotgun' ? 0.52 : 0;
    this.weapon.triggerShot(def.recoilVisual, boltOrPumpDur);
    this.trauma = Math.min(1, this.trauma + Math.min(0.45, 0.1 * def.recoilVisual));
    // Slight permanent pitch kick on strong-recoil guns for tactile gunplay
    this.pitch = Math.min(1.28, this.pitch + def.recoilPitch * 0.48);
    this.lastEmitForce = true;

    const isAds = this.zoomLevel > 0;
    const moveFactor = Math.min(1, moveSpeed / Math.max(1, PLAYER_CONFIG.moveSpeed));
    const spread =
      (isAds ? def.spreadAds : def.spreadBase) + def.spreadMovePenalty * moveFactor * (isAds ? 0.45 : 1);

    this.weapon.getMuzzleWorldPosition(_muzzleWorld);
    _rayOrigin.copy(this.camera.position);

    let hitAnyBot = false;
    let bestZone: HitZone = 'legs';
    let totalDamageThisShot = 0;
    let eliminatedAny = false;

    for (let i = 0; i < def.pellets; i++) {
      this.camera.getWorldDirection(_rayDir);
      _rayDir.x += (Math.random() * 2 - 1) * spread;
      _rayDir.y += (Math.random() * 2 - 1) * spread;
      _rayDir.z += (Math.random() * 2 - 1) * spread;
      _rayDir.normalize();

      const wallDist = findClosestWallHit(
        { x: _rayOrigin.x, y: _rayOrigin.y, z: _rayOrigin.z },
        { x: _rayDir.x, y: _rayDir.y, z: _rayDir.z },
        def.range,
        this.currentMap.colliders,
      );

      this.raycaster.set(_rayOrigin, _rayDir);
      this.raycaster.near = 0.2;
      this.raycaster.far = wallDist;

      const hits = this.raycaster.intersectObjects(this.bots.hitMeshes, false);

      if (hits.length > 0) {
        const hit = hits[0];
        const botId = String(hit.object.userData.botId);
        const zoneRaw = hit.object.userData.hitZone;
        const zone: HitZone =
          zoneRaw === 'head' || zoneRaw === 'legs' ? zoneRaw : 'body';
        const dmg = computeZoneDamage(def, zone, hit.distance);
        const dmgResult = this.bots.damageBot(botId, dmg);

        _hitPoint.copy(hit.point);
        this.particles.spawnTracer(_muzzleWorld, _hitPoint, false);

        if (dmgResult) {
          hitAnyBot = true;
          totalDamageThisShot += dmg;
          if (zone === 'head' || (zone === 'body' && bestZone === 'legs')) {
            bestZone = zone;
          }
          if (zone === 'head') {
            state.headshots += 1;
            this.trainingStats.headshots += 1;
          }
          this.particles.spawnBurst(
            _hitPoint.x,
            _hitPoint.y,
            _hitPoint.z,
            dmgResult.eliminated ? 16 : 6,
            dmgResult.hitPointColor,
            dmgResult.eliminated ? 6.2 : 4.2,
            dmgResult.eliminated ? 1.25 : 0.85,
          );
          if (dmgResult.eliminated) {
            eliminatedAny = true;
            this.trainingStats.kills += 1;
            if (this.bots.aliveCount() === 0 && !this.trainingConfig.immortalBots) {
              if (this.bestTime === null || this.elapsedTime < this.bestTime) {
                this.bestTime = this.elapsedTime;
                writeBestTime(this.elapsedTime);
              }
              this.sound.playVictory();
            }
          }
        }
      } else {
        _hitPoint.copy(_rayOrigin).addScaledVector(_rayDir, wallDist);
        if (i < 4) {
          this.particles.spawnTracer(_muzzleWorld, _hitPoint, false);
        }
        if (wallDist < def.range - 0.5 && i % 2 === 0) {
          this.particles.spawnBurst(_hitPoint.x, _hitPoint.y, _hitPoint.z, 3, 0xe8d6b3, 3.6, 0.72);
        }
      }
    }

    if (hitAnyBot) {
      state.shotsHit += 1;
      this.trainingStats.shotsHit += 1;
      this.trainingStats.damageDealt += totalDamageThisShot;
      this.hitMarkerTimer = 0.2;
      this.hitMarkerHeadshot = bestZone === 'head';
      this.hitMarkerZone = bestZone;
      this.sound.playHitMarker(bestZone === 'head');
    }
    if (this.mode === 'training' && (eliminatedAny || (hitAnyBot && bestZone === 'head' && this.trainingConfig.immortalBots))) {
      const reward = computeTrainingCoinReward({
        eliminated: eliminatedAny,
        headshot: bestZone === 'head',
        behavior: this.trainingConfig.behavior,
        immortalBots: this.trainingConfig.immortalBots,
      });
      if (reward > 0) {
        this.economy = {
          ...this.economy,
          coins: this.economy.coins + reward,
        };
        saveEconomyState(this.economy);
        this.coinPopupAmount = reward;
        this.coinPopupTimer = 1.25;
        this.sound.playCoinEarn();
      }
    }
    if (eliminatedAny) {
      this.sound.playBotEliminated();
      this.hitstopTimer = 0.04;
      this.trauma = Math.min(1, this.trauma + 0.22);
    }

    // Unscope briefly after bolt-action sniper shot for crisp cycling feel
    if (def.fireMode === 'bolt' && this.zoomLevel > 0) {
      this.zoomLevel = 0;
      this.weapon.setHiddenForScope(false);
    }
  }

  private updateSimulation(dt: number): void {
    if (this.map.radarDish) {
      this.map.radarDish.rotation.y += dt * 0.65;
    }

    if (this.phase === 'title') {
      this.positionTitleCamera(dt);
      this.bots.update(
        dt,
        { x: this.player.x, y: this.player.y, z: this.player.z },
        this.camera.position,
        this.currentMap.colliders,
        false,
        () => {},
        () => {},
        this.currentMap.halfSize,
      );
      return;
    }

    if (this.phase === 'paused' || this.phase === 'gameover') {
      this.particles.update(dt);
      return;
    }

    this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
    this.damageDirTimer = Math.max(0, this.damageDirTimer - dt);
    this.coinPopupTimer = Math.max(0, this.coinPopupTimer - dt);
    if (this.damageDirTimer <= 0) this.damageDirectionAngle = null;
    this.trauma = Math.max(0, this.trauma - dt * 2.2);
    this.hpGhost += (this.hp - this.hpGhost) * (1 - Math.exp(-5 * dt));

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.syncCamera();
      this.particles.update(dt);
      return;
    }

    if (this.pendingDefeatDelay > 0) {
      this.pendingDefeatDelay -= dt;
      if (this.pendingDefeatDelay <= 0) {
        // In training mode, auto-restore player HP smoothly so practice stays fluid
        this.hp = PLAYER_CONFIG.maxHp;
        this.hpGhost = PLAYER_CONFIG.maxHp;
        this.lastEmitForce = true;
      }
      this.syncCamera();
      this.particles.update(dt);
      return;
    }

    this.elapsedTime += dt;
    const frameInput = this.input.consume();

    const activeDef = this.getActiveWeaponDef();
    const state = this.getActiveWeaponState();

    // Scale desktop & zoom look sensitivity smoothly
    const zoomMag = this.zoomLevel > 0 ? activeDef.zoomLevels[this.zoomLevel - 1] ?? 1 : 1;
    const zoomSensScale = 1 / Math.sqrt(zoomMag);
    const sensScale = this.settings.sensitivity * zoomSensScale;
    this.yaw -= frameInput.lookDeltaX * (this.pointerLocked ? sensScale : zoomSensScale);
    this.pitch = Math.max(
      -1.28,
      Math.min(1.28, this.pitch - frameInput.lookDeltaY * (this.pointerLocked ? sensScale : zoomSensScale)),
    );

    // Smooth camera FOV zoom interpolation
    const targetFov = this.baseFov / zoomMag;
    if (Math.abs(this.currentFov - targetFov) > 0.08) {
      this.currentFov += (targetFov - this.currentFov) * (1 - Math.exp(-15 * dt));
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const wishX = frameInput.moveX * cosY - frameInput.moveForward * sinY;
    const wishZ = -frameInput.moveX * sinY - frameInput.moveForward * cosY;

    const adsMoveMult = this.zoomLevel > 0 ? 0.78 : 1.0;
    const moveRes = stepPlayerPhysics(
      this.player,
      { wishX, wishZ, jumpJustPressed: frameInput.jumpJustPressed },
      dt,
      {
        radius: PLAYER_CONFIG.radius,
        height: PLAYER_CONFIG.eyeHeight,
        moveSpeed: PLAYER_CONFIG.moveSpeed * activeDef.moveSpeedMult * adsMoveMult,
        jumpSpeed: PLAYER_CONFIG.jumpSpeed,
        gravity: PLAYER_CONFIG.gravity,
        coyoteDuration: PLAYER_CONFIG.coyoteDuration,
        jumpBufferDuration: PLAYER_CONFIG.jumpBufferDuration,
      },
      this.currentMap.colliders,
      this.currentMap.halfSize,
    );

    if (moveRes.jumped) this.sound.playJump();
    if (moveRes.landed) {
      this.sound.playLand();
      this.trauma = Math.min(1, this.trauma + 0.12);
    }

    if (this.player.grounded && moveRes.horizontalSpeed > 1.2) {
      this.footstepDist += moveRes.horizontalSpeed * dt;
      if (this.footstepDist >= 2.2) {
        this.footstepDist = 0;
        this.sound.playFootstep();
      }
    }

    if (frameInput.reloadJustPressed) {
      if (startReload(state, activeDef)) {
        this.sound.playReloadStart();
        this.zoomLevel = 0;
        this.weapon.setHiddenForScope(false);
        this.lastEmitForce = true;
      }
    }
    const reloadTick = tickWeaponDetailed(state, activeDef, dt);
    if (reloadTick === 'shell') {
      this.sound.playShellLoad();
      this.lastEmitForce = true;
    } else if (reloadTick === 'done') {
      this.sound.playReloadFinish();
      this.lastEmitForce = true;
    }

    const wantsFire =
      activeDef.fireMode === 'auto'
        ? frameInput.fireHeld || frameInput.fireJustPressed
        : frameInput.fireJustPressed;
    if (wantsFire) {
      this.performPlayerShot(moveRes.horizontalSpeed);
    }

    this.syncCamera();

    const reloadProgress = state.isReloading
      ? 1 - state.reloadTimer / activeDef.reloadDuration
      : 0;
    this.weapon.update(dt, {
      horizontalSpeed: moveRes.horizontalSpeed,
      grounded: this.player.grounded,
      isReloading: state.isReloading,
      reloadProgress,
      reloadMode: activeDef.reloadMode,
      isAds: this.zoomLevel > 0 && !activeDef.hasScopeOverlay,
      lookDeltaX: frameInput.lookDeltaX,
      lookDeltaY: frameInput.lookDeltaY,
    });

    this.bots.update(
      dt,
      { x: this.player.x, y: this.player.y, z: this.player.z },
      this.camera.position,
      this.currentMap.colliders,
      true,
      (archetype) => this.sound.playBotTelegraph(archetype === 'marksman'),
      (evt) => {
        const dist = Math.hypot(evt.muzzlePos.x - this.player.x, evt.muzzlePos.z - this.player.z);
        this.sound.playBotShot(dist);
        this.particles.spawnTracer(evt.muzzlePos, evt.targetPos, true);
        if (evt.hitPlayer && this.pendingDefeatDelay <= 0) {
          const applied = applyDamage(this.hp, evt.damage);
          this.hp = applied.hp;
          this.damageTaken += evt.damage;
          this.damageFlashTimer = 0.28;
          this.trauma = Math.min(1, this.trauma + 0.3);
          this.sound.playPlayerHurt();
          const angleToBot = Math.atan2(
            evt.muzzlePos.x - this.player.x,
            evt.muzzlePos.z - this.player.z,
          );
          this.damageDirectionAngle = angleToBot + this.yaw;
          this.damageDirTimer = 0.55;
          this.lastEmitForce = true;

          if (applied.defeated) {
            this.pendingDefeatDelay = 0.45;
          }
        }
      },
      this.currentMap.halfSize,
    );

    this.particles.update(dt);
  }

  private emitHud(): void {
    const activeBots = this.bots.activeBots();
    const botsAlive = this.bots.aliveCount();
    const activeDef = this.getActiveWeaponDef();
    const state = this.getActiveWeaponState();
    const reloadProgress = state.isReloading
      ? Math.max(0, Math.min(1, 1 - state.reloadTimer / activeDef.reloadDuration))
      : 0;
    const zoomMagnification =
      this.zoomLevel > 0 ? activeDef.zoomLevels[this.zoomLevel - 1] ?? 1 : 1;

    this.onHudUpdate({
      mode: this.mode,
      phase: this.phase,
      outcome: this.outcome,
      hp: Math.round(this.hp),
      maxHp: PLAYER_CONFIG.maxHp,
      hpGhost: Math.round(this.hpGhost),
      ammo: state.ammo,
      magazineSize: activeDef.magazineSize,
      reserve: state.reserve,
      isReloading: state.isReloading,
      reloadProgress,
      botsAlive,
      botsTotal: activeBots.length,
      botStates: activeBots.map((b) => ({
        id: b.def.id,
        label: b.config.label,
        archetype: b.def.archetype,
        hp: Math.round(b.hp),
        maxHp: b.maxHp,
        alive: b.alive,
      })),
      fps: this.currentFps,
      elapsedTime: this.elapsedTime,
      damageTaken: Math.round(this.damageTaken),
      eliminations: this.trainingStats.kills,
      shotsFired: this.trainingStats.shotsFired,
      shotsHit: this.trainingStats.shotsHit,
      headshots: this.trainingStats.headshots,
      bestTime: this.bestTime,
      muted: this.settings.muted,
      showFps: this.settings.showFps,
      isSoftwareGl: this.isSoftwareGl,
      pointerLocked: this.pointerLocked,
      hitMarkerAlpha: Math.min(1, this.hitMarkerTimer / 0.14),
      hitMarkerHeadshot: this.hitMarkerHeadshot,
      hitMarkerZone: this.hitMarkerZone,
      damageFlashAlpha: Math.min(1, this.damageFlashTimer / 0.28),
      lowAmmo:
        !this.trainingConfig.infiniteAmmo &&
        !state.isReloading &&
        state.ammo <= Math.max(1, Math.floor(activeDef.magazineSize * 0.25)),
      minimapPlayer: { x: this.player.x, z: this.player.z, yaw: this.yaw },
      minimapBots: activeBots.map((b) => ({
        x: b.x,
        z: b.z,
        alive: b.alive,
        archetype: b.def.archetype,
      })),
      damageDirectionAngle: this.damageDirectionAngle,
      settings: this.settings,
      trainingConfig: this.trainingConfig,
      trainingStats: { ...this.trainingStats },
      primaryWeaponId: this.primaryWeaponId,
      secondaryWeaponId: this.secondaryWeaponId,
      activeSlot: this.activeSlot,
      activeWeaponId: activeDef.id,
      activeWeaponName: activeDef.name,
      activeWeaponShort: activeDef.shortName,
      zoomLevel: this.zoomLevel,
      zoomMagnification,
      scopeActive: activeDef.hasScopeOverlay && this.zoomLevel > 0,
      coins: this.economy.coins,
      unlockedSkinIds: this.economy.unlockedSkinIds,
      equippedSkins: this.economy.equippedSkins,
      coinPopupAmount: this.coinPopupAmount,
      coinPopupAlpha: Math.min(1, this.coinPopupTimer / 0.45),
      mapId: this.currentMap.id,
      mapName: this.currentMap.name,
      mapHalfSize: this.currentMap.halfSize,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private stopLoop(): void {
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  }

  private readonly tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTickMs) / 1000;
    this.lastTickMs = now;
    const dt = clampDt(rawDt);

    this.fpsAccumTime += Math.max(0.0001, rawDt);
    this.fpsFrames += 1;
    if (this.fpsAccumTime >= 0.35) {
      this.currentFps = Math.max(1, Math.min(240, Math.round(this.fpsFrames / this.fpsAccumTime)));
      this.fpsAccumTime = 0;
      this.fpsFrames = 0;
    }

    this.updateSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudEmitTimer += Math.min(rawDt, 0.1);
    if (this.lastEmitForce || this.hudEmitTimer >= 0.085) {
      this.hudEmitTimer = 0;
      this.lastEmitForce = false;
      this.emitHud();
    }

    this.scheduleNextTick();
  };

  public dispose(): void {
    this.disposed = true;
    this.stopLoop();
    this.resizeObserver.disconnect();
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('orientationchange', this.onOrientationBound);
    window.visualViewport?.removeEventListener('resize', this.onResizeBound);
    screen.orientation?.removeEventListener?.('change', this.onOrientationBound);
    this.input.detach();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
    this.weapon.dispose(this.camera);
    this.bots.dispose();
    this.particles.dispose();
    this.map.dispose();
    this.textures.dispose();
    this.sound.dispose();
    this.renderer.dispose();
  }
}

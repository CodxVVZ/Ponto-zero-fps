/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { CratesModal } from './components/CratesModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameHud } from './components/GameHud';
import { HudEditorOverlay } from './components/HudEditorOverlay';
import { LoadoutModal } from './components/LoadoutModal';
import { RotateOverlay } from './components/RotateOverlay';
import { SettingsModal } from './components/SettingsModal';
import { StatusModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import { TouchControls } from './components/TouchControls';
import { TrainingPanel } from './components/TrainingPanel';
import { WeaponsModal } from './components/WeaponsModal';
import { CrateId } from './game/crates';
import { GameEngine } from './game/gameEngine';
import { MapId } from './game/maps/types';
import {
  exitFullscreen,
  isFullscreenActive,
  isPortraitViewport,
  readViewportSize,
  requestLandscapeFullscreen,
  subscribeFullscreenChange,
} from './game/orientation';
import { ControlsLayout, GameSettings } from './game/settings';
import { TrainingConfig } from './game/trainingTypes';
import { HudSnapshot, INITIAL_HUD } from './game/types';
import { WeaponId, WEAPONS, WeaponSlot } from './game/weapons';

function PontoZeroShell() {
  const shellRef = useRef<HTMLElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingHud, setEditingHud] = useState(false);
  const [trainingPanelOpen, setTrainingPanelOpen] = useState(false);
  const [weaponsPanelOpen, setWeaponsPanelOpen] = useState(false);
  const [cratesOpen, setCratesOpen] = useState(false);
  const [loadoutOpen, setLoadoutOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isFullscreenActive());
  const [fsNotice, setFsNotice] = useState<string | null>(null);
  const [isPortrait, setIsPortrait] = useState<boolean>(() => {
    const vp = readViewportSize();
    return isPortraitViewport(vp.width, vp.height);
  });

  const showFsNotice = useCallback((msg: string) => {
    setFsNotice(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setFsNotice(null);
      toastTimerRef.current = null;
    }, 3600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const syncOrientation = () => {
      const vp = readViewportSize();
      const portrait = isPortraitViewport(vp.width, vp.height);
      setIsPortrait(portrait);
      engineRef.current?.setOrientationPaused(portrait);
    };

    const handleOrientation = () => {
      syncOrientation();
      window.setTimeout(syncOrientation, 120);
    };

    const unsubFs = subscribeFullscreenChange((active) => {
      setIsFullscreen(active);
      syncOrientation();
      window.setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
        syncOrientation();
      }, 100);
    });

    syncOrientation();
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', handleOrientation);
    window.visualViewport?.addEventListener('resize', syncOrientation);
    screen.orientation?.addEventListener?.('change', handleOrientation);

    return () => {
      unsubFs();
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', handleOrientation);
      window.visualViewport?.removeEventListener('resize', syncOrientation);
      screen.orientation?.removeEventListener?.('change', handleOrientation);
    };
  }, []);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const mapParam = params.get('map');

    const engine = new GameEngine(el, setHud, autostart);
    if (mapParam === 'deserto' || mapParam === 'arena') {
      engine.setMap(mapParam);
    }
    engineRef.current = engine;

    const vp = readViewportSize();
    engine.setOrientationPaused(isPortraitViewport(vp.width, vp.height));

    return () => {
      engineRef.current = null;
      engine.dispose();
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setSettingsOpen(settingsOpen || editingHud || cratesOpen || loadoutOpen);
  }, [settingsOpen, editingHud, cratesOpen, loadoutOpen]);

  useEffect(() => {
    engineRef.current?.setTrainingPanelOpen(trainingPanelOpen);
  }, [trainingPanelOpen]);

  useEffect(() => {
    engineRef.current?.setWeaponsPanelOpen(weaponsPanelOpen);
  }, [weaponsPanelOpen]);

  const handleToggleFullscreen = useCallback(() => {
    if (isFullscreenActive()) {
      void exitFullscreen();
      return;
    }
    void requestLandscapeFullscreen(shellRef.current).then((res) => {
      setIsFullscreen(res.fullscreen);
      if (!res.fullscreen) {
        if (res.reason === 'unsupported') {
          showFsNotice('Tela cheia indisponível neste navegador. Use "Adicionar à tela inicial".');
        } else {
          showFsNotice('Tela cheia bloqueada pelo navegador ou modo incorporado. Abra o link direto.');
        }
      }
    });
  }, [showFsNotice]);

  const handleStartTraining = useCallback(() => {
    const fsPromise = requestLandscapeFullscreen(shellRef.current);
    setSettingsOpen(false);
    setEditingHud(false);
    setTrainingPanelOpen(false);
    setWeaponsPanelOpen(false);
    setCratesOpen(false);
    setLoadoutOpen(false);
    engineRef.current?.enterTraining();
    void fsPromise.then((res) => {
      setIsFullscreen(res.fullscreen);
    });
  }, []);

  const handleRotatePlay = useCallback(() => {
    const fsPromise = requestLandscapeFullscreen(shellRef.current);
    void fsPromise.then((res) => {
      setIsFullscreen(res.fullscreen);
      const vp = readViewportSize();
      const portrait = isPortraitViewport(vp.width, vp.height);
      setIsPortrait(portrait);
      engineRef.current?.setOrientationPaused(portrait);
      if (!portrait && hud.phase === 'title') {
        engineRef.current?.enterTraining();
      } else if (!res.fullscreen) {
        showFsNotice('Tela cheia bloqueada pelo navegador. Gire o aparelho manualmente.');
      }
    });
  }, [hud.phase, showFsNotice]);

  const handleResume = useCallback(() => {
    void requestLandscapeFullscreen(shellRef.current);
    setSettingsOpen(false);
    setEditingHud(false);
    engineRef.current?.resumeRound();
  }, []);

  const handleRestart = useCallback(() => {
    void requestLandscapeFullscreen(shellRef.current);
    setSettingsOpen(false);
    setEditingHud(false);
    setTrainingPanelOpen(false);
    setWeaponsPanelOpen(false);
    engineRef.current?.restartRound();
  }, []);

  const handleReturnLobby = useCallback(() => {
    setSettingsOpen(false);
    setEditingHud(false);
    setTrainingPanelOpen(false);
    setWeaponsPanelOpen(false);
    engineRef.current?.returnToLobby();
  }, []);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    engineRef.current?.applySettings(next);
  }, []);

  const handleLayoutChange = useCallback((nextLayout: ControlsLayout) => {
    const current = engineRef.current?.getSettings();
    if (!current) return;
    engineRef.current?.applySettings({ ...current, controlsLayout: nextLayout });
  }, []);

  const handleTrainingConfigChange = useCallback((patch: Partial<TrainingConfig>) => {
    engineRef.current?.applyTrainingConfig(patch);
  }, []);

  const handleResetTrainingBots = useCallback(() => {
    engineRef.current?.resetTrainingBots();
  }, []);

  const handleSelectMap = useCallback((id: MapId) => {
    engineRef.current?.setMap(id);
  }, []);

  const handleTestSfx = useCallback(() => {
    engineRef.current?.playTestSfx();
  }, []);

  const handleEquipWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.equipWeapon(id);
    setWeaponsPanelOpen(false);
  }, []);

  const handleOpenCrate = useCallback((crateId: CrateId) => {
    return engineRef.current?.openCrate(crateId) ?? null;
  }, []);

  const handleEquipSkin = useCallback((weaponId: WeaponId, skinId: string) => {
    engineRef.current?.equipSkin(weaponId, skinId);
  }, []);

  const handleRouletteTick = useCallback((pitchMult = 1) => {
    engineRef.current?.playRouletteTick(pitchMult);
  }, []);

  const handleCrateReveal = useCallback((rarity: 'common' | 'rare' | 'epic' | 'legendary') => {
    engineRef.current?.playCrateReveal(rarity);
  }, []);

  const handleUiError = useCallback(() => {
    engineRef.current?.playUiError();
  }, []);

  const handleSelectSlot = useCallback((slot: WeaponSlot) => {
    engineRef.current?.selectSlot(slot);
  }, []);

  const handleSwapWeapon = useCallback(() => {
    engineRef.current?.swapWeapon();
  }, []);

  const handleAimToggle = useCallback(() => {
    engineRef.current?.toggleZoom();
  }, []);

  const handleTogglePause = useCallback(() => {
    if (weaponsPanelOpen) {
      setWeaponsPanelOpen(false);
      return;
    }
    if (trainingPanelOpen) {
      setTrainingPanelOpen(false);
      return;
    }
    engineRef.current?.togglePause();
  }, [trainingPanelOpen, weaponsPanelOpen]);

  const handleToggleMute = useCallback(() => engineRef.current?.toggleMute(), []);
  const handleMove = useCallback((x: number, y: number) => engineRef.current?.setTouchMove(x, y), []);
  const handleLookDelta = useCallback(
    (dx: number, dy: number) => engineRef.current?.addTouchLook(dx, dy),
    [],
  );
  const handleFireChange = useCallback((held: boolean) => engineRef.current?.setTouchFire(held), []);
  const handleReload = useCallback(() => engineRef.current?.triggerReload(), []);
  const handleJump = useCallback(() => engineRef.current?.triggerJump(), []);

  const nextWeaponShort =
    WEAPONS[hud.activeSlot === 'primary' ? hud.secondaryWeaponId : hud.primaryWeaponId].shortName;

  return (
    <main
      ref={shellRef}
      className="fixed inset-0 w-screen h-dvh overflow-hidden bg-[#1c242b]"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Isolated WebGL canvas mount — always spans full viewport */}
      <div
        ref={mountRef}
        className="fixed inset-0 w-full h-full"
        aria-label="Arena 3D do Ponto Zero"
      />

      {!isPortrait && hud.phase === 'title' && (
        <TitleOverlay
          fps={hud.fps}
          showFps={hud.showFps}
          isFullscreen={isFullscreen}
          coins={hud.coins}
          mapId={hud.mapId}
          onSelectMap={handleSelectMap}
          onStartTraining={handleStartTraining}
          onOpenCrates={() => {
            setLoadoutOpen(false);
            setCratesOpen(true);
          }}
          onOpenLoadout={() => {
            setCratesOpen(false);
            setLoadoutOpen(true);
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onToggleFullscreen={handleToggleFullscreen}
          disabled={settingsOpen || editingHud || cratesOpen || loadoutOpen}
        />
      )}

      {!isPortrait && hud.phase === 'playing' && (
        <>
          {!trainingPanelOpen && !weaponsPanelOpen && !settingsOpen && !editingHud && (
            <TouchControls
              layout={hud.settings.controlsLayout}
              onMove={handleMove}
              onLookDelta={handleLookDelta}
              onFireChange={handleFireChange}
              onReload={handleReload}
              onJump={handleJump}
              onAimToggle={handleAimToggle}
              onSwapWeapon={handleSwapWeapon}
              isReloading={hud.isReloading}
              ammoEmpty={hud.ammo === 0 && hud.reserve > 0 && !hud.trainingConfig.infiniteAmmo}
              zoomLevel={hud.zoomLevel}
              zoomMagnification={hud.zoomMagnification}
              nextWeaponShort={nextWeaponShort}
            />
          )}
          <GameHud
            hud={hud}
            isFullscreen={isFullscreen}
            onTogglePause={handleTogglePause}
            onToggleMute={handleToggleMute}
            onToggleFullscreen={handleToggleFullscreen}
            onToggleTrainingPanel={() => {
              setWeaponsPanelOpen(false);
              setTrainingPanelOpen((prev) => !prev);
            }}
            onToggleWeaponsPanel={() => {
              setTrainingPanelOpen(false);
              setWeaponsPanelOpen((prev) => !prev);
            }}
            onSelectSlot={handleSelectSlot}
          />
        </>
      )}

      {!isPortrait && (hud.phase === 'paused' || hud.phase === 'gameover') && (
        <>
          <GameHud
            hud={hud}
            isFullscreen={isFullscreen}
            onTogglePause={handleTogglePause}
            onToggleMute={handleToggleMute}
            onToggleFullscreen={handleToggleFullscreen}
            onToggleTrainingPanel={() => setTrainingPanelOpen((prev) => !prev)}
            onToggleWeaponsPanel={() => setWeaponsPanelOpen((prev) => !prev)}
            onSelectSlot={handleSelectSlot}
          />
          {!settingsOpen && !editingHud && (
            <StatusModal
              hud={hud}
              onResume={handleResume}
              onRestart={handleRestart}
              onOpenSettings={() => setSettingsOpen(true)}
              onTitle={handleReturnLobby}
            />
          )}
        </>
      )}

      {!isPortrait && trainingPanelOpen && hud.phase === 'playing' && !settingsOpen && !editingHud && (
        <TrainingPanel
          mapId={hud.mapId}
          config={hud.trainingConfig}
          stats={hud.trainingStats}
          onSelectMap={handleSelectMap}
          onChangeConfig={handleTrainingConfigChange}
          onResetBots={handleResetTrainingBots}
          onReturnLobby={handleReturnLobby}
          onClose={() => setTrainingPanelOpen(false)}
        />
      )}

      {!isPortrait && weaponsPanelOpen && hud.phase === 'playing' && !settingsOpen && !editingHud && (
        <WeaponsModal
          primaryWeaponId={hud.primaryWeaponId}
          secondaryWeaponId={hud.secondaryWeaponId}
          onEquip={handleEquipWeapon}
          onClose={() => setWeaponsPanelOpen(false)}
        />
      )}

      {!isPortrait && settingsOpen && !editingHud && (
        <SettingsModal
          settings={hud.settings}
          onChange={handleSettingsChange}
          onOpenHudEditor={() => setEditingHud(true)}
          onTestSfx={handleTestSfx}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {!isPortrait && cratesOpen && !settingsOpen && !editingHud && (
        <CratesModal
          coins={hud.coins}
          onOpenCrate={handleOpenCrate}
          onEquipSkin={handleEquipSkin}
          onRouletteTick={handleRouletteTick}
          onCrateReveal={handleCrateReveal}
          onUiError={handleUiError}
          onClose={() => setCratesOpen(false)}
        />
      )}

      {!isPortrait && loadoutOpen && !settingsOpen && !editingHud && (
        <LoadoutModal
          coins={hud.coins}
          unlockedSkinIds={hud.unlockedSkinIds}
          equippedSkins={hud.equippedSkins}
          onEquipSkin={handleEquipSkin}
          onClose={() => setLoadoutOpen(false)}
        />
      )}

      {!isPortrait && editingHud && (
        <HudEditorOverlay
          layout={hud.settings.controlsLayout}
          onChange={handleLayoutChange}
          onDone={() => setEditingHud(false)}
        />
      )}

      {isPortrait && (
        <RotateOverlay
          phase={hud.phase}
          onPlayFullscreen={handleRotatePlay}
        />
      )}

      {fsNotice && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-md text-xs font-medium text-center max-w-[92vw] pointer-events-none"
          style={{
            backgroundColor: 'rgba(18, 25, 33, 0.94)',
            color: '#f7f3ea',
            border: '1px solid #f07e42',
            boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
          }}
        >
          {fsNotice}
        </div>
      )}
    </main>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PontoZeroShell />
    </ErrorBoundary>
  );
}

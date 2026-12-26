/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameHud } from './components/GameHud';
import { RotateOverlay } from './components/RotateOverlay';
import { StatusModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import { TouchControls } from './components/TouchControls';
import { GameEngine } from './game/gameEngine';
import {
  isPortraitViewport,
  readViewportSize,
  requestLandscapeFullscreen,
} from './game/orientation';
import { HudSnapshot, INITIAL_HUD } from './game/types';

function PontoZeroShell() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [isPortrait, setIsPortrait] = useState<boolean>(() => {
    const vp = readViewportSize();
    return isPortraitViewport(vp.width, vp.height);
  });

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

    syncOrientation();
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', handleOrientation);
    window.visualViewport?.addEventListener('resize', syncOrientation);
    screen.orientation?.addEventListener?.('change', handleOrientation);

    return () => {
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

    const engine = new GameEngine(el, setHud, autostart);
    engineRef.current = engine;

    const vp = readViewportSize();
    engine.setOrientationPaused(isPortraitViewport(vp.width, vp.height));

    return () => {
      engineRef.current = null;
      engine.dispose();
    };
  }, []);

  const handleStart = useCallback(() => {
    void requestLandscapeFullscreen().finally(() => {
      engineRef.current?.startRound();
    });
  }, []);

  const handleRotatePlay = useCallback(() => {
    void requestLandscapeFullscreen().then(() => {
      const vp = readViewportSize();
      const portrait = isPortraitViewport(vp.width, vp.height);
      setIsPortrait(portrait);
      engineRef.current?.setOrientationPaused(portrait);
      if (!portrait && hud.phase === 'title') {
        engineRef.current?.startRound();
      }
    });
  }, [hud.phase]);

  const handleResume = useCallback(() => {
    void requestLandscapeFullscreen();
    engineRef.current?.resumeRound();
  }, []);

  const handleRestart = useCallback(() => {
    void requestLandscapeFullscreen();
    engineRef.current?.restartRound();
  }, []);

  const handleTitle = useCallback(() => engineRef.current?.goToTitle(), []);
  const handleTogglePause = useCallback(() => engineRef.current?.togglePause(), []);
  const handleToggleMute = useCallback(() => engineRef.current?.toggleMute(), []);
  const handleMove = useCallback((x: number, y: number) => engineRef.current?.setTouchMove(x, y), []);
  const handleLookDelta = useCallback(
    (dx: number, dy: number) => engineRef.current?.addTouchLook(dx, dy),
    [],
  );
  const handleFireChange = useCallback((held: boolean) => engineRef.current?.setTouchFire(held), []);
  const handleReload = useCallback(() => engineRef.current?.triggerReload(), []);
  const handleJump = useCallback(() => engineRef.current?.triggerJump(), []);

  return (
    <main
      className="fixed inset-0 w-screen h-dvh overflow-hidden"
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
          bestTime={hud.bestTime}
          onStart={handleStart}
        />
      )}

      {!isPortrait && hud.phase === 'playing' && (
        <>
          <TouchControls
            onMove={handleMove}
            onLookDelta={handleLookDelta}
            onFireChange={handleFireChange}
            onReload={handleReload}
            onJump={handleJump}
            isReloading={hud.isReloading}
            ammoEmpty={hud.ammo === 0 && hud.reserve > 0}
          />
          <GameHud
            hud={hud}
            onTogglePause={handleTogglePause}
            onToggleMute={handleToggleMute}
          />
        </>
      )}

      {!isPortrait && (hud.phase === 'paused' || hud.phase === 'gameover') && (
        <>
          <GameHud
            hud={hud}
            onTogglePause={handleTogglePause}
            onToggleMute={handleToggleMute}
          />
          <StatusModal
            hud={hud}
            onResume={handleResume}
            onRestart={handleRestart}
            onTitle={handleTitle}
          />
        </>
      )}

      {isPortrait && (
        <RotateOverlay
          phase={hud.phase}
          onPlayFullscreen={handleRotatePlay}
        />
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

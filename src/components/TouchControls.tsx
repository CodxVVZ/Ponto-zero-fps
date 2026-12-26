import { useRef, useState } from 'react';
import { ArrowLeftRight, ArrowUp, Crosshair, Eye, RotateCw } from 'lucide-react';
import { ControlsLayout } from '../game/settings';

interface TouchControlsProps {
  layout: ControlsLayout;
  onMove: (x: number, y: number) => void;
  onLookDelta: (dxPx: number, dyPx: number) => void;
  onFireChange: (held: boolean) => void;
  onReload: () => void;
  onJump: () => void;
  onAimToggle: () => void;
  onSwapWeapon: () => void;
  isReloading: boolean;
  ammoEmpty: boolean;
  zoomLevel: number;
  zoomMagnification: number;
  nextWeaponShort: string;
}

const JOYSTICK_MAX_RADIUS = 44;

export function TouchControls({
  layout,
  onMove,
  onLookDelta,
  onFireChange,
  onReload,
  onJump,
  onAimToggle,
  onSwapWeapon,
  isReloading,
  ammoEmpty,
  zoomLevel,
  zoomMagnification,
  nextWeaponShort,
}: TouchControlsProps) {
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);

  const lookPointerId = useRef<number | null>(null);
  const lookPrev = useRef({ x: 0, y: 0 });

  const [firing, setFiring] = useState(false);

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== null) return;
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    e.currentTarget.setPointerCapture(e.pointerId);
    setJoyActive(true);
    updateJoystick(e.clientX, e.clientY);
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joyOrigin.current.x;
    const dy = clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const maxR = JOYSTICK_MAX_RADIUS * layout.joystick.scale;
    const clamped = Math.min(dist, maxR);
    const nx = dist > 1 ? dx / dist : 0;
    const ny = dist > 1 ? dy / dist : 0;
    const invScale = layout.joystick.scale > 0 ? 1 / layout.joystick.scale : 1;
    setJoyOffset({ x: nx * clamped * invScale, y: ny * clamped * invScale });
    const norm = maxR > 0 ? clamped / maxR : 0;
    onMove(nx * norm, ny * norm);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setJoyActive(false);
    setJoyOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    lookPrev.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    const dx = e.clientX - lookPrev.current.x;
    const dy = e.clientY - lookPrev.current.y;
    lookPrev.current = { x: e.clientX, y: e.clientY };
    onLookDelta(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    lookPointerId.current = null;
  };

  const handleFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setFiring(true);
    onFireChange(true);
  };

  const handleFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setFiring(false);
    onFireChange(false);
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Right-half invisible drag-to-aim touch surface */}
      <div
        className="fixed top-14 bottom-16 right-0 left-[46%] pointer-events-auto"
        style={{ touchAction: 'none' }}
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        data-testid="aim-surface"
        aria-label="Área de mira"
      />

      {/* Left Virtual Joystick */}
      <div
        className="fixed pointer-events-auto flex items-center justify-center rounded-full"
        style={{
          left: `${layout.joystick.x}%`,
          top: `${layout.joystick.y}%`,
          width: 112,
          height: 112,
          transform: `translate(-50%, -50%) scale(${layout.joystick.scale})`,
          opacity: layout.joystick.opacity,
          backgroundColor: joyActive ? 'rgba(16, 23, 31, 0.56)' : 'rgba(16, 23, 31, 0.4)',
          border: `2px solid ${joyActive ? 'rgba(94, 242, 214, 0.72)' : 'rgba(255, 255, 255, 0.28)'}`,
          touchAction: 'none',
        }}
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        data-testid="touch-joystick"
        aria-label="Joystick de movimento"
      >
        <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-45" viewBox="0 0 112 112" aria-hidden="true">
          <g stroke="#e8eef2" strokeWidth="1.5" strokeLinecap="round">
            <line x1="56" y1="9" x2="56" y2="17" />
            <line x1="56" y1="95" x2="56" y2="103" />
            <line x1="9" y1="56" x2="17" y2="56" />
            <line x1="95" y1="56" x2="103" y2="56" />
          </g>
        </svg>
        <div
          className="w-11 h-11 rounded-full pointer-events-none"
          style={{
            backgroundColor: joyActive ? 'rgba(94, 242, 214, 0.78)' : 'rgba(244, 241, 234, 0.52)',
            border: '2px solid rgba(16, 23, 31, 0.8)',
            transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)`,
          }}
        />
      </div>

      {/* Reload Button */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Recarregar arma"
        data-testid="btn-reload"
        onPointerDown={(e) => {
          e.stopPropagation();
          onReload();
        }}
        className="fixed pointer-events-auto w-13 h-13 rounded-full flex flex-col items-center justify-center cursor-pointer active:scale-90"
        style={{
          left: `${layout.reload.x}%`,
          top: `${layout.reload.y}%`,
          transform: `translate(-50%, -50%) scale(${layout.reload.scale})`,
          opacity: layout.reload.opacity,
          backgroundColor: ammoEmpty
            ? 'rgba(240, 126, 66, 0.92)'
            : isReloading
              ? 'rgba(69, 181, 196, 0.7)'
              : 'rgba(16, 23, 31, 0.78)',
          color: '#f7f3ea',
          border: `2px solid ${ammoEmpty ? '#ffd0a6' : 'rgba(255,255,255,0.28)'}`,
          touchAction: 'none',
        }}
      >
        <RotateCw className="w-4 h-4" aria-hidden="true" />
        <span className="text-[9px] font-bold tracking-wide leading-none mt-0.5">REC</span>
      </button>

      {/* Jump Button */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Pular"
        data-testid="btn-jump"
        onPointerDown={(e) => {
          e.stopPropagation();
          onJump();
        }}
        className="fixed pointer-events-auto w-13 h-13 rounded-full flex flex-col items-center justify-center cursor-pointer active:scale-90"
        style={{
          left: `${layout.jump.x}%`,
          top: `${layout.jump.y}%`,
          transform: `translate(-50%, -50%) scale(${layout.jump.scale})`,
          opacity: layout.jump.opacity,
          backgroundColor: 'rgba(16, 23, 31, 0.78)',
          color: '#f7f3ea',
          border: '2px solid rgba(255,255,255,0.28)',
          touchAction: 'none',
        }}
      >
        <ArrowUp className="w-4 h-4" aria-hidden="true" />
        <span className="text-[9px] font-bold tracking-wide leading-none mt-0.5">PULAR</span>
      </button>

      {/* Aim / Zoom Button */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Mira e zoom"
        data-testid="btn-aim"
        onPointerDown={(e) => {
          e.stopPropagation();
          onAimToggle();
        }}
        className="fixed pointer-events-auto w-13 h-13 rounded-full flex flex-col items-center justify-center cursor-pointer active:scale-90"
        style={{
          left: `${layout.aim.x}%`,
          top: `${layout.aim.y}%`,
          transform: `translate(-50%, -50%) scale(${layout.aim.scale})`,
          opacity: layout.aim.opacity,
          backgroundColor: zoomLevel > 0 ? 'rgba(31, 90, 106, 0.92)' : 'rgba(16, 23, 31, 0.78)',
          color: zoomLevel > 0 ? '#5ef2d6' : '#f7f3ea',
          border: `2px solid ${zoomLevel > 0 ? '#5ef2d6' : 'rgba(255,255,255,0.28)'}`,
          touchAction: 'none',
        }}
      >
        <Eye className="w-4 h-4" aria-hidden="true" />
        <span className="text-[9px] font-bold tracking-wide leading-none mt-0.5 font-mono-num">
          {zoomLevel > 0 ? `${zoomMagnification.toFixed(1)}×` : 'MIRA'}
        </span>
      </button>

      {/* Swap Weapon Button */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Trocar arma"
        data-testid="btn-swap"
        onPointerDown={(e) => {
          e.stopPropagation();
          onSwapWeapon();
        }}
        className="fixed pointer-events-auto w-12 h-12 rounded-full flex flex-col items-center justify-center cursor-pointer active:scale-90"
        style={{
          left: `${layout.swap.x}%`,
          top: `${layout.swap.y}%`,
          transform: `translate(-50%, -50%) scale(${layout.swap.scale})`,
          opacity: layout.swap.opacity,
          backgroundColor: 'rgba(16, 23, 31, 0.78)',
          color: '#f7f3ea',
          border: '2px solid rgba(255,255,255,0.26)',
          touchAction: 'none',
        }}
      >
        <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="text-[8px] font-bold leading-none mt-0.5 truncate max-w-[40px]">
          {nextWeaponShort}
        </span>
      </button>

      {/* Fire Button */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Atirar"
        data-testid="btn-fire"
        onPointerDown={handleFireDown}
        onPointerUp={handleFireUp}
        onPointerCancel={handleFireUp}
        className="fixed pointer-events-auto w-[76px] h-[76px] rounded-full flex flex-col items-center justify-center cursor-pointer active:scale-95"
        style={{
          left: `${layout.fire.x}%`,
          top: `${layout.fire.y}%`,
          transform: `translate(-50%, -50%) scale(${layout.fire.scale})`,
          opacity: layout.fire.opacity,
          backgroundColor: firing ? 'rgba(255, 118, 56, 0.96)' : 'rgba(224, 100, 47, 0.88)',
          color: '#fffaf4',
          border: `2.5px solid ${firing ? '#fff2cc' : '#f7a278'}`,
          boxShadow: '0 6px 18px rgba(12, 18, 24, 0.45)',
          touchAction: 'none',
        }}
      >
        <Crosshair className="w-7 h-7" aria-hidden="true" />
        <span className="text-[9.5px] font-extrabold tracking-wider leading-none mt-0.5">ATIRAR</span>
      </button>
    </div>
  );
}

import { useRef, useState } from 'react';
import { ArrowUp, Crosshair, RotateCw } from 'lucide-react';

interface TouchControlsProps {
  onMove: (x: number, y: number) => void;
  onLookDelta: (dxPx: number, dyPx: number) => void;
  onFireChange: (held: boolean) => void;
  onReload: () => void;
  onJump: () => void;
  isReloading: boolean;
  ammoEmpty: boolean;
}

const JOYSTICK_MAX_RADIUS = 44;

export function TouchControls({
  onMove,
  onLookDelta,
  onFireChange,
  onReload,
  onJump,
  isReloading,
  ammoEmpty,
}: TouchControlsProps) {
  // Left virtual joystick state
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);

  // Right drag-to-aim state
  const lookPointerId = useRef<number | null>(null);
  const lookPrev = useRef({ x: 0, y: 0 });

  // Fire button state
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
    const clamped = Math.min(dist, JOYSTICK_MAX_RADIUS);
    const nx = dist > 1 ? dx / dist : 0;
    const ny = dist > 1 ? dy / dist : 0;
    setJoyOffset({ x: nx * clamped, y: ny * clamped });
    const norm = clamped / JOYSTICK_MAX_RADIUS;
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
    // Allow desktop mouse clicks to pass through to canvas if mouse button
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
      {/* Right-half invisible drag-to-aim touch surface (behind action buttons) */}
      <div
        className="fixed top-14 bottom-0 right-0 left-[46%] pointer-events-auto"
        style={{ touchAction: 'none' }}
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        data-testid="aim-surface"
        aria-label="Área de mira"
      />

      {/* Left virtual joystick — bottom-left corner */}
      <div
        className="fixed left-4 bottom-3 sm:bottom-5 safe-left safe-bottom pointer-events-auto flex items-center justify-center rounded-full"
        style={{
          width: 112,
          height: 112,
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

      {/* Right thumb action cluster — bottom-right corner */}
      <div className="fixed right-4 bottom-3 sm:bottom-5 safe-right safe-bottom pointer-events-none flex items-end gap-2.5">
        <div className="flex flex-col gap-2 items-center pointer-events-none">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Recarregar arma"
            data-testid="btn-reload"
            onPointerDown={(e) => {
              e.stopPropagation();
              onReload();
            }}
            className="pointer-events-auto w-13 h-13 rounded-full flex flex-col items-center justify-center cursor-pointer active:scale-90"
            style={{
              backgroundColor: ammoEmpty
                ? 'rgba(240, 126, 66, 0.92)'
                : isReloading
                  ? 'rgba(69, 181, 196, 0.7)'
                  : 'rgba(16, 23, 31, 0.76)',
              color: '#f7f3ea',
              border: `2px solid ${ammoEmpty ? '#ffd0a6' : 'rgba(255,255,255,0.28)'}`,
              touchAction: 'none',
            }}
          >
            <RotateCw className="w-4 h-4" aria-hidden="true" />
            <span className="text-[9px] font-bold tracking-wide leading-none mt-0.5">REC</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pular"
            data-testid="btn-jump"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJump();
            }}
            className="pointer-events-auto w-13 h-13 rounded-full flex flex-col items-center justify-center cursor-pointer active:scale-90"
            style={{
              backgroundColor: 'rgba(16, 23, 31, 0.76)',
              color: '#f7f3ea',
              border: '2px solid rgba(255,255,255,0.28)',
              touchAction: 'none',
            }}
          >
            <ArrowUp className="w-4 h-4" aria-hidden="true" />
            <span className="text-[9px] font-bold tracking-wide leading-none mt-0.5">PULAR</span>
          </button>
        </div>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Atirar"
          data-testid="btn-fire"
          onPointerDown={handleFireDown}
          onPointerUp={handleFireUp}
          onPointerCancel={handleFireUp}
          className="pointer-events-auto w-[76px] h-[76px] rounded-full flex flex-col items-center justify-center cursor-pointer active:scale-95 mb-0.5"
          style={{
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
    </div>
  );
}

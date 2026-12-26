import { useEffect } from 'react';
import { Play } from 'lucide-react';
import { formatTime } from '../game/rules';

interface TitleOverlayProps {
  fps: number;
  bestTime: number | null;
  onStart: () => void;
}

export function TitleOverlay({ fps, bestTime, onStart }: TitleOverlayProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none safe-top safe-bottom safe-left safe-right"
      style={{
        background:
          'linear-gradient(180deg, rgba(16,26,38,0.68) 0%, rgba(16,26,38,0.18) 38%, rgba(16,26,38,0.0) 64%, rgba(16,26,38,0.52) 100%)',
      }}
    >
      {/* Top-right quiet FPS readout */}
      <div className="flex justify-end items-start px-3 pt-1">
        <div
          className="font-mono-num text-xs font-bold tracking-wider px-2.5 py-1 rounded-sm"
          style={{
            backgroundColor: 'rgba(18, 25, 33, 0.8)',
            color: '#d9e6ee',
            border: '1px solid rgba(255,255,255,0.14)',
          }}
        >
          {fps} FPS
        </div>
      </div>

      {/* Upper negative-space title lockup & primary Start CTA — clear of central tower */}
      <div className="flex flex-col items-center text-center px-4 mb-auto mt-0 sm:mt-2">
        <svg
          viewBox="0 0 360 96"
          className="w-[240px] sm:w-[340px] h-auto mb-1.5 sm:mb-2 drop-shadow-[0_6px_16px_rgba(12,18,24,0.6)]"
          role="img"
          aria-label="Ponto Zero"
        >
          {/* Minimal tactical crosshair emblem integrated into title */}
          <g stroke="#f07e42" strokeWidth="3" fill="none">
            <circle cx="44" cy="48" r="24" strokeOpacity="0.95" />
            <circle cx="44" cy="48" r="6" fill="#f07e42" stroke="none" />
            <line x1="44" y1="14" x2="44" y2="28" />
            <line x1="44" y1="68" x2="44" y2="82" />
            <line x1="10" y1="48" x2="24" y2="48" />
            <line x1="64" y1="48" x2="78" y2="48" />
          </g>
          <text
            x="92"
            y="58"
            fill="#f7f3ea"
            stroke="#101820"
            strokeWidth="5"
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: '56px',
              letterSpacing: '2px',
              paintOrder: 'stroke fill',
            }}
          >
            PONTO ZERO
          </text>
          <line x1="92" y1="70" x2="344" y2="70" stroke="#45b5c4" strokeWidth="3" />
          <text
            x="94"
            y="87"
            fill="#eef4f8"
            stroke="#101820"
            strokeWidth="3"
            style={{
              fontFamily: 'var(--font-mono)',
              fontWeight: 700,
              fontSize: '11.5px',
              letterSpacing: '2.2px',
              paintOrder: 'stroke fill',
            }}
          >
            COMBATE TÁTICO · 3 ALVOS
          </text>
        </svg>

        <div className="flex flex-col items-center gap-1.5 mt-0.5 pointer-events-auto">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="flex items-center gap-2.5 px-9 py-2.5 sm:py-3 text-base sm:text-lg font-display font-extrabold tracking-widest uppercase cursor-pointer transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            style={{
              backgroundColor: '#e0642f',
              color: '#fffaf4',
              border: '2px solid #f7a278',
              boxShadow: '0 8px 24px rgba(12,18,24,0.52)',
              borderRadius: '6px',
            }}
          >
            <Play className="w-5 h-5 fill-current" aria-hidden="true" />
            Jogar
          </button>

          {bestTime !== null && (
            <div className="text-xs font-mono-num hud-stroke" style={{ color: '#e6decb' }}>
              Melhor tempo: {formatTime(bestTime)}
            </div>
          )}
        </div>
      </div>

      {/* Flat inline bottom control hint (single line on mobile & desktop) */}
      <div
        className="text-center px-3 pb-1 text-[11px] sm:text-sm font-medium whitespace-nowrap truncate hud-stroke"
        style={{ color: '#e8e2d6' }}
      >
        <span className="hidden md:inline">
          WASD mover · Arrastar mirar · Clique ou F atirar · R recarregar · Espaço pular
        </span>
        <span className="md:hidden">
          Joystick esquerda mover · Arrastar direita mirar · Botões agir
        </span>
      </div>
    </div>
  );
}

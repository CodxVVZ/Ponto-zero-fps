import { Play } from 'lucide-react';
import { GamePhase } from '../game/types';

interface RotateOverlayProps {
  phase: GamePhase;
  onPlayFullscreen: () => void;
}

export function RotateOverlay({ phase, onPlayFullscreen }: RotateOverlayProps) {
  const isTitle = phase === 'title';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center pointer-events-auto"
      style={{ backgroundColor: '#131b24', color: '#f7f3ea' }}
      role="dialog"
      aria-modal="true"
      aria-label="Gire o celular"
      data-testid="rotate-overlay"
    >
      {/* Inline SVG rotating phone diagram */}
      <svg
        viewBox="0 0 120 96"
        className="w-28 h-24 mb-5"
        aria-hidden="true"
      >
        {/* Ghost portrait phone */}
        <rect
          x="18"
          y="16"
          width="34"
          height="58"
          rx="6"
          fill="none"
          stroke="#5c7182"
          strokeWidth="2.5"
          strokeDasharray="4 3"
        />
        <circle cx="35" cy="66" r="2.2" fill="#5c7182" />

        {/* Rotation arrow arc */}
        <path
          d="M 48 18 A 34 34 0 0 1 82 40"
          fill="none"
          stroke="#f07e42"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <polygon points="82,45 75,35 88,36" fill="#f07e42" />

        {/* Active landscape phone */}
        <rect
          x="48"
          y="46"
          width="58"
          height="34"
          rx="6"
          fill="#1d2a36"
          stroke="#5ef2d6"
          strokeWidth="3"
        />
        <circle cx="99" cy="63" r="2.2" fill="#5ef2d6" />
        <rect x="55" y="53" width="38" height="20" rx="2" fill="#263847" />
      </svg>

      <h2 className="font-display font-extrabold text-4xl tracking-wide uppercase mb-2">
        Gire o celular
      </h2>
      <p className="text-sm max-w-[260px] mb-6" style={{ color: '#a8b8c4' }}>
        {phase === 'playing'
          ? 'Partida pausada. Vire o aparelho na horizontal para continuar.'
          : 'Coloque o aparelho na horizontal para jogar Ponto Zero.'}
      </p>

      <button
        type="button"
        data-start={isTitle ? 'true' : undefined}
        onClick={(e) => {
          e.currentTarget.blur();
          onPlayFullscreen();
        }}
        className="flex items-center gap-2 px-7 py-3 rounded-md font-display font-extrabold text-lg tracking-wider uppercase cursor-pointer active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        style={{
          backgroundColor: '#e0642f',
          color: '#fffaf4',
          border: '2px solid #f7a278',
          boxShadow: '0 8px 20px rgba(0, 0, 0, 0.45)',
        }}
      >
        <Play className="w-5 h-5 fill-current" aria-hidden="true" />
        {isTitle ? 'Jogar' : 'Tela cheia'}
      </button>
    </div>
  );
}

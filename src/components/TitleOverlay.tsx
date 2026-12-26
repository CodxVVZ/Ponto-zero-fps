import { useEffect } from 'react';
import { Coins, Lock, Map as MapIcon, Maximize2, Minimize2, Package, Palette, Settings, Target } from 'lucide-react';
import { MAP_LIST } from '../game/maps';
import { MapId } from '../game/maps/types';

interface TitleOverlayProps {
  fps: number;
  showFps: boolean;
  isFullscreen: boolean;
  coins: number;
  mapId: MapId;
  onSelectMap: (id: MapId) => void;
  onStartTraining: () => void;
  onOpenCrates: () => void;
  onOpenLoadout: () => void;
  onOpenSettings: () => void;
  onToggleFullscreen: () => void;
  disabled?: boolean;
}

export function TitleOverlay({
  fps,
  showFps,
  isFullscreen,
  coins,
  mapId,
  onSelectMap,
  onStartTraining,
  onOpenCrates,
  onOpenLoadout,
  onOpenSettings,
  onToggleFullscreen,
  disabled = false,
}: TitleOverlayProps) {
  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStartTraining();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStartTraining, disabled]);

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none safe-top safe-bottom safe-left safe-right"
      style={{
        background:
          'linear-gradient(180deg, rgba(16,26,38,0.7) 0%, rgba(16,26,38,0.2) 38%, rgba(16,26,38,0.0) 62%, rgba(16,26,38,0.58) 100%)',
      }}
    >
      {/* Top bar: Settings + Fullscreen | Coins + FPS counter */}
      <div className="flex justify-between items-start px-3 pt-1">
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            data-testid="lobby-settings-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider cursor-pointer active:scale-95"
            style={{
              backgroundColor: 'rgba(18, 25, 33, 0.85)',
              color: '#e8eef2',
              border: '1px solid rgba(255,255,255,0.18)',
            }}
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
            Configurações
          </button>

          <button
            type="button"
            data-testid="lobby-fullscreen-btn"
            aria-label={isFullscreen ? 'Sair da tela cheia' : 'Ativar tela cheia'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFullscreen();
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider cursor-pointer active:scale-95"
            style={{
              backgroundColor: isFullscreen ? 'rgba(31, 58, 71, 0.9)' : 'rgba(18, 25, 33, 0.85)',
              color: isFullscreen ? '#5ef2d6' : '#e8eef2',
              border: `1px solid ${isFullscreen ? 'rgba(94,242,214,0.45)' : 'rgba(255,255,255,0.18)'}`,
            }}
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{isFullscreen ? 'Sair' : 'Tela cheia'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <div
            className="flex items-center gap-1.5 font-mono-num text-xs sm:text-sm font-extrabold px-2.5 py-1 rounded-md"
            style={{
              backgroundColor: 'rgba(22, 18, 12, 0.88)',
              color: '#fcd34d',
              border: '1px solid rgba(245, 184, 46, 0.55)',
            }}
            data-testid="lobby-coins"
          >
            <Coins className="w-4 h-4" aria-hidden="true" />
            {coins}
          </div>

          {showFps && (
            <div
              className="font-mono-num text-xs font-bold tracking-wider px-2.5 py-1 rounded-sm"
              style={{
                backgroundColor: 'rgba(18, 25, 33, 0.8)',
                color: '#d9e6ee',
                border: '1px solid rgba(255,255,255,0.14)',
              }}
              data-testid="lobby-fps"
            >
              {fps} FPS
            </div>
          )}
        </div>
      </div>

      {/* Upper negative-space title lockup + mode & arsenal buttons */}
      <div className="flex flex-col items-center text-center px-3 mb-auto mt-0 sm:mt-1">
        <svg
          viewBox="0 0 360 92"
          className="w-[215px] sm:w-[300px] h-auto mb-1.5 sm:mb-2 drop-shadow-[0_6px_16px_rgba(12,18,24,0.65)]"
          role="img"
          aria-label="Ponto Zero"
        >
          <g stroke="#f07e42" strokeWidth="3" fill="none">
            <circle cx="44" cy="46" r="24" strokeOpacity="0.95" />
            <circle cx="44" cy="46" r="6" fill="#f07e42" stroke="none" />
            <line x1="44" y1="12" x2="44" y2="26" />
            <line x1="44" y1="66" x2="44" y2="80" />
            <line x1="10" y1="46" x2="24" y2="46" />
            <line x1="64" y1="46" x2="78" y2="46" />
          </g>
          <text
            x="92"
            y="56"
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
          <line x1="92" y1="68" x2="344" y2="68" stroke="#45b5c4" strokeWidth="3" />
          <text
            x="94"
            y="84"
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
            SHOOTER TÁTICO · LOBBY
          </text>
        </svg>

        {/* Row 1: Modes */}
        <div className="flex flex-wrap items-stretch justify-center gap-2 sm:gap-2.5 mt-1 pointer-events-auto max-w-2xl w-full">
          <button
            type="button"
            data-start="true"
            data-testid="lobby-training-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartTraining();
            }}
            className="flex items-center justify-center gap-2 px-6 sm:px-8 py-2.5 sm:py-3 font-display font-extrabold text-base sm:text-lg tracking-widest uppercase cursor-pointer transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            style={{
              backgroundColor: '#e0642f',
              color: '#fffaf4',
              border: '2px solid #f7a278',
              boxShadow: '0 8px 24px rgba(12,18,24,0.52)',
              borderRadius: '6px',
            }}
          >
            <Target className="w-5 h-5" aria-hidden="true" />
            Treinamento
          </button>

          {(['Mata-Mata', 'Competitivo'] as const).map((modeLabel) => (
            <button
              key={modeLabel}
              type="button"
              disabled
              aria-label={`${modeLabel} - Em breve`}
              className="flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 text-left cursor-not-allowed"
              style={{
                backgroundColor: 'rgba(18, 25, 33, 0.9)',
                color: '#c2d0d9',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '6px',
              }}
            >
              <Lock className="w-4 h-4 shrink-0" style={{ color: '#8498a7' }} aria-hidden="true" />
              <div className="flex flex-col leading-tight">
                <span className="font-display font-bold text-sm sm:text-base tracking-wide uppercase">
                  {modeLabel}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: '#f0a66e' }}>
                  Em breve
                </span>
              </div>
            </button>
          ))}
        </div>

        {/* Row 2: Caixas, Loadout & Mapa selector */}
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 mt-2 pointer-events-auto">
          <button
            type="button"
            data-testid="lobby-crates-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCrates();
            }}
            className="flex items-center justify-center gap-2 px-5 sm:px-7 py-2 rounded-md font-display font-extrabold text-sm sm:text-base tracking-widest uppercase cursor-pointer transition-transform active:scale-95"
            style={{
              backgroundColor: 'rgba(66, 44, 14, 0.92)',
              color: '#fcd34d',
              border: '2px solid #f5b82e',
              boxShadow: '0 6px 18px rgba(12,18,24,0.48)',
            }}
          >
            <Package className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            Caixas
          </button>

          <button
            type="button"
            data-testid="lobby-loadout-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenLoadout();
            }}
            className="flex items-center justify-center gap-2 px-5 sm:px-7 py-2 rounded-md font-display font-extrabold text-sm sm:text-base tracking-widest uppercase cursor-pointer transition-transform active:scale-95"
            style={{
              backgroundColor: 'rgba(24, 52, 66, 0.92)',
              color: '#5ef2d6',
              border: '2px solid rgba(94, 242, 214, 0.65)',
              boxShadow: '0 6px 18px rgba(12,18,24,0.48)',
            }}
          >
            <Palette className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            Loadout
          </button>

          <div
            className="flex items-center gap-1 p-1 rounded-md"
            style={{
              backgroundColor: 'rgba(16, 23, 31, 0.9)',
              border: '1px solid rgba(255,255,255,0.2)',
            }}
            role="group"
            aria-label="Escolher mapa"
          >
            <MapIcon className="w-3.5 h-3.5 ml-1.5 mr-0.5" style={{ color: '#9ab0bf' }} aria-hidden="true" />
            {MAP_LIST.map((m) => {
              const active = mapId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`lobby-map-${m.id}`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectMap(m.id);
                  }}
                  className="px-2.5 py-1.5 rounded-sm font-display font-bold text-xs sm:text-sm uppercase tracking-wider cursor-pointer active:scale-95"
                  style={{
                    backgroundColor: active ? '#e0642f' : 'transparent',
                    color: active ? '#fffaf4' : '#b8c7d1',
                  }}
                >
                  {m.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom control hint */}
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

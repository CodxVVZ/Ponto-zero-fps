import { Home, Play, RotateCcw, Settings } from 'lucide-react';
import { calculateAccuracy, formatTime } from '../game/rules';
import { HudSnapshot } from '../game/types';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onTitle: () => void;
}

export function StatusModal({ hud, onResume, onRestart, onOpenSettings, onTitle }: StatusModalProps) {
  const isPause = hud.phase === 'paused';
  const isVictory = hud.phase === 'gameover' && hud.outcome === 'victory';
  const accuracy = calculateAccuracy(hud.shotsFired, hud.shotsHit);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 pointer-events-auto safe-top safe-bottom"
      style={{ backgroundColor: 'rgba(12, 18, 26, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label={isPause ? 'Jogo pausado' : isVictory ? 'Vitória' : 'Fim de partida'}
    >
      <div
        className="w-full max-w-sm rounded-lg p-5 text-center"
        style={{
          backgroundColor: '#18212b',
          border: `2px solid ${isVictory ? '#4ec9a0' : isPause ? '#45b5c4' : '#e05d44'}`,
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.55)',
        }}
      >
        <h2
          className="font-display font-extrabold text-3xl sm:text-4xl tracking-wider uppercase mb-0.5"
          style={{ color: isVictory ? '#6ae0b9' : isPause ? '#f7f3ea' : '#ff7b61' }}
        >
          {isPause ? 'Pausado' : isVictory ? 'Vitória' : 'Eliminado'}
        </h2>
        <p className="text-xs mb-4" style={{ color: '#a8b8c4' }}>
          {isPause
            ? `${hud.botsAlive} de ${hud.botsTotal} bots ativos · Treinamento`
            : isVictory
              ? 'Todos os alvos foram neutralizados.'
              : `Restavam ${hud.botsAlive} ${hud.botsAlive === 1 ? 'bot' : 'bots'} no setor.`}
        </p>

        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className="rounded-md py-2 px-1" style={{ backgroundColor: '#121922', border: '1px solid rgba(255,255,255,0.08)' }}>
            <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: '#8ca0ae' }}>
              Tempo
            </div>
            <div className="font-mono-num text-base font-bold mt-0.5" style={{ color: '#f7f3ea' }}>
              {formatTime(hud.elapsedTime)}
            </div>
          </div>

          <div className="rounded-md py-2 px-1" style={{ backgroundColor: '#121922', border: '1px solid rgba(255,255,255,0.08)' }}>
            <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: '#8ca0ae' }}>
              Precisão
            </div>
            <div className="font-mono-num text-base font-bold mt-0.5" style={{ color: '#f7f3ea' }}>
              {accuracy}%
            </div>
          </div>

          <div className="rounded-md py-2 px-1" style={{ backgroundColor: '#121922', border: '1px solid rgba(255,255,255,0.08)' }}>
            <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: '#8ca0ae' }}>
              {isVictory ? 'Recorde' : 'Cabeça'}
            </div>
            <div className="font-mono-num text-base font-bold mt-0.5" style={{ color: isVictory ? '#6ae0b9' : '#f07e42' }}>
              {isVictory && hud.bestTime !== null ? formatTime(hud.bestTime) : hud.trainingStats.headshots}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {isPause ? (
            <button
              type="button"
              onClick={onResume}
              className="w-full py-2.5 rounded-md font-display font-extrabold text-lg tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              style={{ backgroundColor: '#e0642f', color: '#fffaf4', border: '1px solid #f7a278' }}
            >
              <Play className="w-5 h-5 fill-current" aria-hidden="true" />
              Continuar
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="w-full py-2.5 rounded-md font-display font-extrabold text-lg tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              style={{ backgroundColor: '#e0642f', color: '#fffaf4', border: '1px solid #f7a278' }}
            >
              <RotateCcw className="w-5 h-5" aria-hidden="true" />
              {isVictory ? 'Jogar novamente' : 'Tentar novamente'}
            </button>
          )}

          {isPause && (
            <button
              type="button"
              data-testid="pause-settings-btn"
              onClick={onOpenSettings}
              className="w-full py-2 rounded-md text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
              style={{
                backgroundColor: '#23303d',
                color: '#5ef2d6',
                border: '1px solid rgba(94,242,214,0.3)',
              }}
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
              Configurações
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            {isPause && (
              <button
                type="button"
                onClick={onRestart}
                className="py-2 rounded-md text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                style={{
                  backgroundColor: '#23303d',
                  color: '#e8eef2',
                  border: '1px solid rgba(255,255,255,0.14)',
                }}
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Reiniciar
              </button>
            )}
            <button
              type="button"
              onClick={onTitle}
              className={`py-2 rounded-md text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 ${
                isPause ? '' : 'col-span-2'
              }`}
              style={{
                backgroundColor: '#23303d',
                color: '#d4e0e8',
                border: '1px solid rgba(255,255,255,0.14)',
              }}
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              Voltar ao lobby
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

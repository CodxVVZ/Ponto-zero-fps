import { Home, Map as MapIcon, Minus, Plus, RefreshCw, Shield, Infinity as InfinityIcon, X } from 'lucide-react';
import { MAP_LIST } from '../game/maps';
import { MapId } from '../game/maps/types';
import {
  clampBotCount,
  computeTrainingAccuracy,
  TRAINING_BEHAVIORS,
  TrainingConfig,
  TrainingStats,
} from '../game/trainingTypes';

interface TrainingPanelProps {
  mapId: MapId;
  config: TrainingConfig;
  stats: TrainingStats;
  onSelectMap: (id: MapId) => void;
  onChangeConfig: (patch: Partial<TrainingConfig>) => void;
  onResetBots: () => void;
  onReturnLobby: () => void;
  onClose: () => void;
}

export function TrainingPanel({
  mapId,
  config,
  stats,
  onSelectMap,
  onChangeConfig,
  onResetBots,
  onReturnLobby,
  onClose,
}: TrainingPanelProps) {
  const accuracy = computeTrainingAccuracy(stats.shotsFired, stats.shotsHit);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 pointer-events-auto safe-top safe-bottom safe-left safe-right"
      style={{ backgroundColor: 'rgba(10, 15, 22, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Painel de bots do treinamento"
      data-testid="training-panel"
    >
      <div
        className="w-full max-w-2xl max-h-[94dvh] flex flex-col rounded-lg overflow-hidden"
        style={{
          backgroundColor: '#18212b',
          border: '2px solid #e0642f',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-3.5 py-1.5 shrink-0"
          style={{ backgroundColor: '#121922', borderBottom: '1px solid rgba(255,255,255,0.1)' }}
        >
          <div className="flex items-baseline gap-2.5">
            <h2
              className="font-display font-extrabold text-xl tracking-wider uppercase leading-none"
              style={{ color: '#f7f3ea' }}
            >
              Painel de Bots
            </h2>
            <span className="text-[11px] hidden sm:inline" style={{ color: '#8ca0ae' }}>
              Treinamento em tempo real
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel de bots"
            data-testid="training-panel-close"
            className="w-8 h-8 rounded-md flex items-center justify-center cursor-pointer active:scale-95"
            style={{
              backgroundColor: '#23303d',
              color: '#e8eef2',
              border: '1px solid rgba(255,255,255,0.14)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-3 overflow-y-auto flex-1 flex flex-col gap-2">
          {/* Map selector */}
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider shrink-0" style={{ color: '#b8c7d1' }}>
              <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
              Mapa
            </span>
            <div className="grid grid-cols-2 gap-1.5 flex-1">
              {MAP_LIST.map((m) => {
                const active = mapId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`map-btn-${m.id}`}
                    onClick={() => onSelectMap(m.id)}
                    className="py-1.5 px-2.5 rounded-md flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                    style={{
                      backgroundColor: active ? '#1f3a47' : '#121922',
                      color: active ? '#5ef2d6' : '#c6d4de',
                      border: active ? '1.5px solid #5ef2d6' : '1px solid rgba(255,255,255,0.1)',
                    }}
                  >
                    <span className="font-display font-bold text-xs uppercase tracking-wider">{m.name}</span>
                    <span className="text-[9.5px] hidden sm:inline" style={{ color: active ? '#9eece0' : '#7d92a1' }}>
                      {m.id === 'deserto' ? '5×5' : 'Treino'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live stats summary + Bot count side-by-side in landscape */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="grid grid-cols-3 gap-1.5">
              <div
                className="rounded-md py-1.5 px-1.5 text-center flex flex-col justify-center"
                style={{ backgroundColor: '#121922', border: '1px solid rgba(255,255,255,0.08)' }}
              >
                <div className="text-[9.5px] font-bold uppercase tracking-wider" style={{ color: '#8ca0ae' }}>
                  Dano
                </div>
                <div className="font-mono-num text-base font-extrabold leading-tight" style={{ color: '#f7f3ea' }}>
                  {stats.damageDealt}
                </div>
              </div>
              <div
                className="rounded-md py-1.5 px-1.5 text-center flex flex-col justify-center"
                style={{ backgroundColor: '#121922', border: '1px solid rgba(255,255,255,0.08)' }}
              >
                <div className="text-[9.5px] font-bold uppercase tracking-wider" style={{ color: '#8ca0ae' }}>
                  Cabeça
                </div>
                <div className="font-mono-num text-base font-extrabold leading-tight" style={{ color: '#f07e42' }}>
                  {stats.headshots}
                </div>
              </div>
              <div
                className="rounded-md py-1.5 px-1.5 text-center flex flex-col justify-center"
                style={{ backgroundColor: '#121922', border: '1px solid rgba(255,255,255,0.08)' }}
              >
                <div className="text-[9.5px] font-bold uppercase tracking-wider" style={{ color: '#8ca0ae' }}>
                  Precisão
                </div>
                <div className="font-mono-num text-base font-extrabold leading-tight" style={{ color: '#5ef2d6' }}>
                  {accuracy}%
                </div>
              </div>
            </div>

            {/* Bot count 1-10 */}
            <div
              className="rounded-md px-3 py-1.5 flex flex-col justify-center"
              style={{ backgroundColor: '#121922', border: '1px solid rgba(255,255,255,0.08)' }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10.5px] font-bold uppercase tracking-wider" style={{ color: '#f7f3ea' }}>
                  Quantidade de bots
                </span>
                <span
                  className="font-mono-num text-xs font-extrabold px-2 py-0.5 rounded-sm leading-none"
                  style={{ backgroundColor: '#202b37', color: '#5ef2d6' }}
                  data-testid="training-bot-count-value"
                >
                  {config.botCount}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Diminuir bots"
                  onClick={() => onChangeConfig({ botCount: clampBotCount(config.botCount - 1) })}
                  className="w-7 h-7 rounded-md flex items-center justify-center cursor-pointer active:scale-95 shrink-0"
                  style={{ backgroundColor: '#23303d', color: '#e8eef2', border: '1px solid rgba(255,255,255,0.12)' }}
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  aria-label="Quantidade de bots"
                  value={config.botCount}
                  onChange={(e) => onChangeConfig({ botCount: clampBotCount(Number(e.target.value)) })}
                  className="flex-1 accent-[#e0642f] cursor-pointer h-2"
                />
                <button
                  type="button"
                  aria-label="Aumentar bots"
                  onClick={() => onChangeConfig({ botCount: clampBotCount(config.botCount + 1) })}
                  className="w-7 h-7 rounded-md flex items-center justify-center cursor-pointer active:scale-95 shrink-0"
                  style={{ backgroundColor: '#23303d', color: '#e8eef2', border: '1px solid rgba(255,255,255,0.12)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Behavior selector */}
          <div>
            <div className="text-[10.5px] font-bold uppercase tracking-wider mb-1" style={{ color: '#b8c7d1' }}>
              Comportamento dos bots
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {TRAINING_BEHAVIORS.map((b) => {
                const active = config.behavior === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    data-testid={`behavior-${b.id}`}
                    onClick={() => onChangeConfig({ behavior: b.id })}
                    className="py-2 px-1 rounded-md text-[11px] sm:text-xs font-bold tracking-wide cursor-pointer active:scale-95 truncate"
                    style={{
                      backgroundColor: active ? '#e0642f' : '#202b37',
                      color: active ? '#fffaf4' : '#c6d4de',
                      border: active ? '1px solid #f7a278' : '1px solid rgba(255,255,255,0.09)',
                    }}
                  >
                    {b.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toggles: Immortal bots + Infinite ammo */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="toggle-immortal-bots"
              onClick={() => onChangeConfig({ immortalBots: !config.immortalBots })}
              className="flex items-center justify-between gap-2 rounded-md px-3 py-2 cursor-pointer active:scale-95"
              style={{
                backgroundColor: config.immortalBots ? '#1f3a47' : '#121922',
                border: config.immortalBots ? '1.5px solid #45b5c4' : '1px solid rgba(255,255,255,0.1)',
              }}
            >
              <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-left" style={{ color: '#f7f3ea' }}>
                <Shield className="w-4 h-4 shrink-0" style={{ color: config.immortalBots ? '#5ef2d6' : '#8ca0ae' }} />
                Bots imortais
              </span>
              <span
                className="font-mono-num text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-sm"
                style={{
                  backgroundColor: config.immortalBots ? '#45b5c4' : '#2a3642',
                  color: config.immortalBots ? '#0d151c' : '#9ab0bf',
                }}
              >
                {config.immortalBots ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              data-testid="toggle-infinite-ammo"
              onClick={() => onChangeConfig({ infiniteAmmo: !config.infiniteAmmo })}
              className="flex items-center justify-between gap-2 rounded-md px-3 py-2 cursor-pointer active:scale-95"
              style={{
                backgroundColor: config.infiniteAmmo ? '#1f3a47' : '#121922',
                border: config.infiniteAmmo ? '1.5px solid #45b5c4' : '1px solid rgba(255,255,255,0.1)',
              }}
            >
              <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-left" style={{ color: '#f7f3ea' }}>
                <InfinityIcon className="w-4 h-4 shrink-0" style={{ color: config.infiniteAmmo ? '#5ef2d6' : '#8ca0ae' }} />
                Munição infinita
              </span>
              <span
                className="font-mono-num text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-sm"
                style={{
                  backgroundColor: config.infiniteAmmo ? '#45b5c4' : '#2a3642',
                  color: config.infiniteAmmo ? '#0d151c' : '#9ab0bf',
                }}
              >
                {config.infiniteAmmo ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="btn-reset-bots"
              onClick={onResetBots}
              className="py-2 rounded-md text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
              style={{
                backgroundColor: '#23303d',
                color: '#5ef2d6',
                border: '1px solid rgba(94,242,214,0.35)',
              }}
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Reiniciar bots
            </button>

            <button
              type="button"
              data-testid="btn-training-lobby"
              onClick={onReturnLobby}
              className="py-2 rounded-md text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
              style={{
                backgroundColor: '#23303d',
                color: '#e8eef2',
                border: '1px solid rgba(255,255,255,0.16)',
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

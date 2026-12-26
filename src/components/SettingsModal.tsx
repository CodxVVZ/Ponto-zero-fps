import { useState } from 'react';
import {
  Check,
  Gauge,
  Move,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  cloneDefaultLayout,
  GameSettings,
  GRAPHICS_PRESETS,
  GraphicsQuality,
} from '../game/settings';

type SettingsTab = 'buttons' | 'controls' | 'audio' | 'graphics';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onOpenHudEditor: () => void;
  onTestSfx: () => void;
  onClose: () => void;
}

const TABS: Array<{ id: SettingsTab; label: string; icon: typeof Move }> = [
  { id: 'buttons', label: 'Botões', icon: Move },
  { id: 'controls', label: 'Controles', icon: SlidersHorizontal },
  { id: 'audio', label: 'Som', icon: Volume2 },
  { id: 'graphics', label: 'Gráficos', icon: Gauge },
];

const QUALITY_ORDER: GraphicsQuality[] = ['low', 'medium', 'high'];

export function SettingsModal({
  settings,
  onChange,
  onOpenHudEditor,
  onTestSfx,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>('buttons');

  const patch = (partial: Partial<GameSettings>) => {
    onChange({ ...settings, ...partial });
  };

  const handleResetLayout = () => {
    patch({ controlsLayout: cloneDefaultLayout() });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 pointer-events-auto safe-top safe-bottom safe-left safe-right"
      style={{ backgroundColor: 'rgba(10, 15, 22, 0.8)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Configurações"
      data-testid="settings-modal"
    >
      <div
        className="w-full max-w-xl max-h-[92dvh] flex flex-col rounded-lg overflow-hidden"
        style={{
          backgroundColor: '#18212b',
          border: '2px solid #45b5c4',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-4 py-2.5 shrink-0"
          style={{ backgroundColor: '#121922', borderBottom: '1px solid rgba(255,255,255,0.1)' }}
        >
          <h2
            className="font-display font-extrabold text-xl sm:text-2xl tracking-wider uppercase"
            style={{ color: '#f7f3ea' }}
          >
            Configurações
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações"
            data-testid="settings-close"
            className="w-9 h-9 rounded-md flex items-center justify-center cursor-pointer active:scale-95"
            style={{
              backgroundColor: '#23303d',
              color: '#e8eef2',
              border: '1px solid rgba(255,255,255,0.14)',
            }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab strip */}
        <div
          className="grid grid-cols-4 gap-1 px-2.5 py-2 shrink-0"
          style={{ backgroundColor: '#141c26', borderBottom: '1px solid rgba(255,255,255,0.08)' }}
          role="tablist"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`settings-tab-${id}`}
                onClick={() => setTab(id)}
                className="flex items-center justify-center gap-1.5 py-2 px-1 rounded-md text-xs sm:text-sm font-bold tracking-wide cursor-pointer active:scale-95"
                style={{
                  backgroundColor: active ? '#e0642f' : '#202b37',
                  color: active ? '#fffaf4' : '#b8c7d1',
                  border: active ? '1px solid #f7a278' : '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-3.5 sm:p-4 overflow-y-auto flex-1 flex flex-col gap-3">
          {tab === 'buttons' && (
            <div className="flex flex-col gap-3">
              <p className="text-xs sm:text-sm leading-relaxed" style={{ color: '#b8c7d1' }}>
                Arraste o joystick e os botões de ação diretamente na tela, ajustando tamanho e opacidade para sua pegada em modo paisagem.
              </p>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {(
                  [
                    ['joystick', 'Joystick'],
                    ['fire', 'Atirar'],
                    ['reload', 'Recarregar'],
                    ['jump', 'Pular'],
                    ['aim', 'Mira'],
                    ['swap', 'Trocar'],
                  ] as const
                ).map(([id, label]) => {
                  const item = settings.controlsLayout[id];
                  return (
                    <div
                      key={id}
                      className="rounded-md px-2 py-1.5"
                      style={{ backgroundColor: '#121922', border: '1px solid rgba(255,255,255,0.08)' }}
                    >
                      <div className="text-[10.5px] font-bold uppercase tracking-wider truncate" style={{ color: '#f7f3ea' }}>
                        {label}
                      </div>
                      <div className="font-mono-num text-[10px] mt-0.5" style={{ color: '#8ca0ae' }}>
                        {Math.round(item.scale * 100)}% · {Math.round(item.opacity * 100)}%
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  data-testid="btn-open-hud-editor"
                  onClick={onOpenHudEditor}
                  className="flex-1 min-w-[190px] py-2.5 px-4 rounded-md font-display font-extrabold text-base tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                  style={{ backgroundColor: '#e0642f', color: '#fffaf4', border: '1px solid #f7a278' }}
                >
                  <Move className="w-4 h-4" aria-hidden="true" />
                  Editar posição dos botões
                </button>
                <button
                  type="button"
                  data-testid="btn-reset-hud-layout"
                  onClick={handleResetLayout}
                  className="py-2.5 px-4 rounded-md text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                  style={{
                    backgroundColor: '#23303d',
                    color: '#e8eef2',
                    border: '1px solid rgba(255,255,255,0.14)',
                  }}
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  Restaurar padrão
                </button>
              </div>
            </div>
          )}

          {tab === 'controls' && (
            <div className="flex flex-col gap-3">
              <div
                className="rounded-md p-3.5"
                style={{ backgroundColor: '#121922', border: '1px solid rgba(255,255,255,0.08)' }}
              >
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="sensitivity-slider"
                    className="text-xs sm:text-sm font-bold uppercase tracking-wider"
                    style={{ color: '#f7f3ea' }}
                  >
                    Sensibilidade da mira
                  </label>
                  <span
                    className="font-mono-num text-sm font-bold px-2 py-0.5 rounded-sm"
                    style={{ backgroundColor: '#202b37', color: '#5ef2d6' }}
                  >
                    {settings.sensitivity.toFixed(2)}×
                  </span>
                </div>
                <input
                  id="sensitivity-slider"
                  type="range"
                  min={0.3}
                  max={2.5}
                  step={0.05}
                  value={settings.sensitivity}
                  onChange={(e) => patch({ sensitivity: Number(e.target.value) })}
                  className="w-full accent-[#e0642f] cursor-pointer h-2"
                />
                <div className="flex justify-between text-[10px] font-mono-num mt-1" style={{ color: '#7d92a1' }}>
                  <span>0.30× (lenta)</span>
                  <span>1.00× (padrão)</span>
                  <span>2.50× (rápida)</span>
                </div>
              </div>
            </div>
          )}

          {tab === 'audio' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="settings-mute-toggle"
                  onClick={() => patch({ muted: !settings.muted })}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-bold uppercase tracking-wider cursor-pointer active:scale-95"
                  style={{
                    backgroundColor: settings.muted ? '#7f2d24' : '#23303d',
                    color: settings.muted ? '#ffd8d2' : '#e8eef2',
                    border: `1px solid ${settings.muted ? '#ef4444' : 'rgba(255,255,255,0.14)'}`,
                  }}
                >
                  {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  {settings.muted ? 'Som mudo' : 'Som ativo'}
                </button>

                <button
                  type="button"
                  onClick={onTestSfx}
                  className="px-3.5 py-2 rounded-md text-xs font-bold uppercase tracking-wider cursor-pointer active:scale-95"
                  style={{
                    backgroundColor: '#23303d',
                    color: '#5ef2d6',
                    border: '1px solid rgba(94,242,214,0.35)',
                  }}
                >
                  Testar som
                </button>
              </div>

              {(
                [
                  { id: 'masterVolume', label: 'Volume geral', value: settings.masterVolume },
                  { id: 'sfxVolume', label: 'Efeitos (tiro, passos, acerto)', value: settings.sfxVolume },
                  { id: 'musicVolume', label: 'Música de fundo', value: settings.musicVolume },
                ] as const
              ).map((item) => (
                <div
                  key={item.id}
                  className="rounded-md px-3 py-2"
                  style={{ backgroundColor: '#121922', border: '1px solid rgba(255,255,255,0.08)' }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor={`audio-${item.id}`}
                      className="text-xs font-bold uppercase tracking-wider"
                      style={{ color: settings.muted ? '#6c7e8c' : '#e8eef2' }}
                    >
                      {item.label}
                    </label>
                    <span className="font-mono-num text-xs font-bold" style={{ color: '#5ef2d6' }}>
                      {Math.round(item.value * 100)}%
                    </span>
                  </div>
                  <input
                    id={`audio-${item.id}`}
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={item.value}
                    onChange={(e) => patch({ [item.id]: Number(e.target.value) })}
                    className="w-full accent-[#e0642f] cursor-pointer h-2"
                  />
                </div>
              ))}
            </div>
          )}

          {tab === 'graphics' && (
            <div className="flex flex-col gap-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: '#b8c7d1' }}>
                  Qualidade gráfica
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {QUALITY_ORDER.map((q) => {
                    const preset = GRAPHICS_PRESETS[q];
                    const active = settings.graphicsQuality === q;
                    return (
                      <button
                        key={q}
                        type="button"
                        data-testid={`graphics-${q}`}
                        onClick={() => patch({ graphicsQuality: q })}
                        className="rounded-md p-2.5 text-left cursor-pointer active:scale-95 flex flex-col gap-0.5"
                        style={{
                          backgroundColor: active ? '#213542' : '#121922',
                          border: active ? '2px solid #45b5c4' : '1px solid rgba(255,255,255,0.1)',
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className="font-display font-extrabold text-base tracking-wide uppercase"
                            style={{ color: active ? '#5ef2d6' : '#f7f3ea' }}
                          >
                            {preset.label}
                          </span>
                          {active && <Check className="w-4 h-4" style={{ color: '#5ef2d6' }} />}
                        </div>
                        <span className="text-[10.5px] leading-snug" style={{ color: '#8ca0ae' }}>
                          {preset.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                data-testid="toggle-show-fps"
                onClick={() => patch({ showFps: !settings.showFps })}
                className="flex items-center justify-between rounded-md px-3.5 py-2.5 cursor-pointer active:scale-[0.99]"
                style={{
                  backgroundColor: '#121922',
                  border: '1px solid rgba(255,255,255,0.1)',
                }}
              >
                <span className="text-xs sm:text-sm font-bold uppercase tracking-wider" style={{ color: '#f7f3ea' }}>
                  Mostrar contador de FPS
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-sm font-mono-num text-xs font-bold uppercase"
                  style={{
                    backgroundColor: settings.showFps ? '#1f4a3f' : '#2c3642',
                    color: settings.showFps ? '#6ae0b9' : '#9ab0bf',
                    border: `1px solid ${settings.showFps ? '#4ec9a0' : 'rgba(255,255,255,0.12)'}`,
                  }}
                >
                  {settings.showFps ? 'Ativo' : 'Oculto'}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between px-4 py-2 shrink-0"
          style={{ backgroundColor: '#121922', borderTop: '1px solid rgba(255,255,255,0.08)' }}
        >
          <span className="text-[11px]" style={{ color: '#7d92a1' }}>
            Salvo automaticamente neste aparelho
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-1.5 rounded-md font-display font-extrabold text-sm tracking-wider uppercase cursor-pointer active:scale-95"
            style={{ backgroundColor: '#45b5c4', color: '#0d151c' }}
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
}

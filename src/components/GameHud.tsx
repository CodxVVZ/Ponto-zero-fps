import { Maximize2, Minimize2, Pause, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { MAP_COLLIDERS } from '../game/mapData';
import { computeTrainingAccuracy } from '../game/trainingTypes';
import { HudSnapshot, MAP_HALF_SIZE } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  isFullscreen: boolean;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onToggleTrainingPanel: () => void;
}

const ARCHETYPE_COLORS = {
  patrol: '#e6a23c',
  marksman: '#45b5c4',
  heavy: '#e05d44',
};

export function GameHud({
  hud,
  isFullscreen,
  onTogglePause,
  onToggleMute,
  onToggleFullscreen,
  onToggleTrainingPanel,
}: GameHudProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (hud.hpGhost / hud.maxHp) * 100));
  const criticalHp = hud.hp <= 30;
  const accuracy = computeTrainingAccuracy(hud.trainingStats.shotsFired, hud.trainingStats.shotsHit);
  const isInfiniteAmmo = hud.mode === 'training' && hud.trainingConfig.infiniteAmmo;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Damage vignette */}
      {(hud.damageFlashAlpha > 0.02 || criticalHp) && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 ${criticalHp ? '95px' : '70px'} rgba(210, 48, 36, ${Math.max(
              criticalHp ? 0.34 : 0,
              hud.damageFlashAlpha * 0.65,
            )})`,
          }}
        />
      )}

      {/* Exact-center tactical crosshair & hitmarker */}
      <div
        className="fixed pointer-events-none"
        style={{
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
        }}
      >
        <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
          <g stroke="rgba(12,18,24,0.85)" strokeWidth="4" strokeLinecap="square">
            <line x1="22" y1="9" x2="22" y2="16" />
            <line x1="22" y1="28" x2="22" y2="35" />
            <line x1="9" y1="22" x2="16" y2="22" />
            <line x1="28" y1="22" x2="35" y2="22" />
          </g>
          <g stroke={hud.lowAmmo && !isInfiniteAmmo ? '#f59e0b' : '#f4f7f8'} strokeWidth="2" strokeLinecap="square">
            <line x1="22" y1="9" x2="22" y2="16" />
            <line x1="22" y1="28" x2="22" y2="35" />
            <line x1="9" y1="22" x2="16" y2="22" />
            <line x1="28" y1="22" x2="35" y2="22" />
          </g>
          <circle
            cx="22"
            cy="22"
            r="1.8"
            fill={hud.lowAmmo && !isInfiniteAmmo ? '#f59e0b' : '#5ef2d6'}
            stroke="#101820"
            strokeWidth="1"
          />

          {hud.hitMarkerAlpha > 0.04 && (
            <g
              stroke={hud.hitMarkerHeadshot ? '#ff5733' : '#fff3cc'}
              strokeWidth={hud.hitMarkerHeadshot ? '2.8' : '2.2'}
              strokeLinecap="round"
              opacity={hud.hitMarkerAlpha}
            >
              <line x1="12" y1="12" x2="17" y2="17" />
              <line x1="32" y1="12" x2="27" y2="17" />
              <line x1="12" y1="32" x2="17" y2="27" />
              <line x1="32" y1="32" x2="27" y2="27" />
            </g>
          )}
        </svg>

        {hud.damageDirectionAngle !== null && (
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ transform: `rotate(${hud.damageDirectionAngle}rad)` }}
          >
            <div
              className="w-10 h-1.5 rounded-full"
              style={{
                backgroundColor: '#ef4444',
                transform: 'translateY(-44px)',
                opacity: 0.88,
              }}
            />
          </div>
        )}

        {hud.isReloading && (
          <div
            className="mt-1 mx-auto w-14 h-1.5 rounded-full overflow-hidden"
            style={{ backgroundColor: 'rgba(14, 20, 26, 0.8)', border: '1px solid rgba(255,255,255,0.2)' }}
          >
            <div
              className="h-full"
              style={{
                width: `${Math.round(hud.reloadProgress * 100)}%`,
                backgroundColor: '#f07e42',
              }}
            />
          </div>
        )}
      </div>

      {/* Top perimeter bar */}
      <div className="fixed top-0 left-0 right-0 flex items-start justify-between px-3 safe-top">
        {/* Top-left: Bots remaining + Training Stats + FPS */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <div
              className="flex items-center gap-2 px-2.5 py-1 rounded-md"
              style={{
                backgroundColor: 'rgba(16, 23, 31, 0.84)',
                border: '1px solid rgba(255,255,255,0.12)',
              }}
            >
              <div className="flex items-baseline gap-1">
                <span
                  className="font-display font-extrabold text-lg leading-none font-mono-num"
                  style={{ color: '#f7f3ea' }}
                  data-testid="bots-alive"
                >
                  {hud.botsAlive}
                </span>
                <span className="text-[10px] font-bold tracking-wider uppercase" style={{ color: '#a8b8c4' }}>
                  / {hud.botsTotal} BOTS
                </span>
              </div>
              {hud.botStates.length <= 5 && (
                <div className="flex items-center gap-1" aria-label="Status dos bots">
                  {hud.botStates.map((b) => (
                    <div
                      key={b.id}
                      title={b.label}
                      className="w-3 h-3 rounded-sm"
                      style={{
                        backgroundColor: b.alive ? ARCHETYPE_COLORS[b.archetype] : 'rgba(255,255,255,0.08)',
                        border: `1px solid ${b.alive ? '#101820' : 'rgba(255,255,255,0.2)'}`,
                        opacity: b.alive ? 1 : 0.45,
                      }}
                    />
                  ))}
                </div>
              )}
            </div>

            {hud.mode === 'training' && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="btn-open-training-panel"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleTrainingPanel();
                }}
                className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-bold uppercase tracking-wider cursor-pointer active:scale-95"
                style={{
                  backgroundColor: 'rgba(224, 100, 47, 0.9)',
                  color: '#fffaf4',
                  border: '1px solid #f7a278',
                }}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                Bots
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {hud.mode === 'training' && (
              <div
                className="flex items-center gap-2.5 px-2 py-0.5 rounded-sm font-mono-num text-[10.5px] font-bold"
                style={{
                  backgroundColor: 'rgba(16, 23, 31, 0.78)',
                  color: '#dce7ef',
                  border: '1px solid rgba(255,255,255,0.1)',
                }}
                data-testid="training-stats-strip"
              >
                <span>
                  Dano <span style={{ color: '#f7f3ea' }}>{hud.trainingStats.damageDealt}</span>
                </span>
                <span>
                  Cabeça <span style={{ color: '#f07e42' }}>{hud.trainingStats.headshots}</span>
                </span>
                <span>
                  Prec. <span style={{ color: '#5ef2d6' }}>{accuracy}%</span>
                </span>
              </div>
            )}

            {hud.showFps && (
              <div
                className="flex items-center gap-1 px-2 py-0.5 rounded-sm font-mono-num text-[10.5px] font-bold"
                style={{
                  backgroundColor: 'rgba(16, 23, 31, 0.78)',
                  color: hud.fps >= 45 ? '#7ce5be' : hud.fps >= 25 ? '#f5c062' : '#f27262',
                  border: '1px solid rgba(255,255,255,0.1)',
                }}
                data-testid="fps-counter"
              >
                {hud.fps} FPS
              </div>
            )}
          </div>
        </div>

        {/* Top-right: Tactical minimap + Mute / Pause utility buttons */}
        <div className="flex items-start gap-2">
          <div
            className="hidden sm:block rounded-md overflow-hidden"
            style={{
              width: 78,
              height: 78,
              backgroundColor: 'rgba(16, 23, 31, 0.82)',
              border: '1px solid rgba(255,255,255,0.16)',
            }}
            aria-label="Minimapa"
          >
            <Minimap hud={hud} />
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={isFullscreen ? 'Sair da tela cheia' : 'Ativar tela cheia'}
              data-testid="btn-fullscreen"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFullscreen();
              }}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-md flex items-center justify-center cursor-pointer active:scale-95"
              style={{
                backgroundColor: isFullscreen ? 'rgba(31, 58, 71, 0.9)' : 'rgba(16, 23, 31, 0.82)',
                color: isFullscreen ? '#5ef2d6' : '#e8eef2',
                border: `1px solid ${isFullscreen ? 'rgba(94,242,214,0.45)' : 'rgba(255,255,255,0.14)'}`,
              }}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4 sm:w-5 sm:h-5" /> : <Maximize2 className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Ativar som' : 'Silenciar som'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-md flex items-center justify-center cursor-pointer active:scale-95"
              style={{
                backgroundColor: 'rgba(16, 23, 31, 0.82)',
                color: '#e8eef2',
                border: '1px solid rgba(255,255,255,0.14)',
              }}
            >
              {hud.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pausar jogo"
              data-testid="btn-pause"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-md flex items-center justify-center cursor-pointer active:scale-95"
              style={{
                backgroundColor: 'rgba(16, 23, 31, 0.82)',
                color: '#e8eef2',
                border: '1px solid rgba(255,255,255,0.14)',
              }}
            >
              <Pause className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom-center status strip (HP + Ammo) framed cleanly between thumb corners */}
      <div className="fixed bottom-3 sm:bottom-0 left-1/2 -translate-x-1/2 sm:pb-[14px] flex items-end gap-2 sm:gap-2.5 px-2">
        <div
          className="px-2.5 py-1.5 rounded-md min-w-[112px] sm:min-w-[144px]"
          style={{
            backgroundColor: 'rgba(16, 23, 31, 0.84)',
            border: `1px solid ${criticalHp ? 'rgba(239,68,68,0.65)' : 'rgba(255,255,255,0.12)'}`,
          }}
        >
          <div className="flex items-baseline justify-between mb-1">
            <span className="text-[10px] font-bold tracking-wider uppercase" style={{ color: '#a8b8c4' }}>
              VIDA
            </span>
            <span
              className="font-display font-extrabold text-xl leading-none font-mono-num"
              style={{ color: criticalHp ? '#ff7d6e' : '#f7f3ea' }}
              data-testid="player-hp"
            >
              {hud.hp}
            </span>
          </div>
          <div className="relative w-full h-2 rounded-sm overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}>
            <div
              className="absolute inset-y-0 left-0"
              style={{ width: `${ghostPct}%`, backgroundColor: 'rgba(240, 126, 66, 0.55)' }}
            />
            <div
              className="absolute inset-y-0 left-0"
              style={{
                width: `${hpPct}%`,
                backgroundColor: criticalHp ? '#ef4444' : '#4ec9a0',
              }}
            />
          </div>
        </div>

        <div
          className="px-2.5 py-1.5 rounded-md min-w-[90px] sm:min-w-[108px] text-right"
          style={{
            backgroundColor: 'rgba(16, 23, 31, 0.84)',
            border: `1px solid ${hud.lowAmmo && !isInfiniteAmmo ? 'rgba(245,158,11,0.55)' : 'rgba(255,255,255,0.12)'}`,
          }}
        >
          <div className="text-[10px] font-bold tracking-wider uppercase" style={{ color: '#a8b8c4' }}>
            {hud.isReloading ? 'RECARR.' : 'KR-14'}
          </div>
          <div className="flex items-baseline justify-end gap-1 leading-none">
            <span
              className="font-display font-extrabold text-xl font-mono-num"
              style={{ color: hud.lowAmmo && !isInfiniteAmmo ? '#fbbf24' : '#f7f3ea' }}
              data-testid="player-ammo"
            >
              {hud.ammo}
            </span>
            <span className="font-mono-num text-xs" style={{ color: '#9ab0bf' }}>
              /{isInfiniteAmmo ? '∞' : hud.reserve}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Minimap({ hud }: { hud: HudSnapshot }) {
  const size = 78;
  const toSvg = (val: number) => ((val + MAP_HALF_SIZE) / (MAP_HALF_SIZE * 2)) * size;
  const px = toSvg(hud.minimapPlayer.x);
  const pz = toSvg(hud.minimapPlayer.z);
  const yawDeg = (-hud.minimapPlayer.yaw * 180) / Math.PI;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <rect width={size} height={size} fill="#18222c" />
      {MAP_COLLIDERS.map((c) => {
        if (c.id.startsWith('wall-')) return null;
        return (
          <rect
            key={c.id}
            x={toSvg(c.minX)}
            y={toSvg(c.minZ)}
            width={Math.max(1.5, toSvg(c.maxX) - toSvg(c.minX))}
            height={Math.max(1.5, toSvg(c.maxZ) - toSvg(c.minZ))}
            fill="#485a6a"
          />
        );
      })}
      {hud.minimapBots.map((b, i) =>
        b.alive ? (
          <circle
            key={i}
            cx={toSvg(b.x)}
            cy={toSvg(b.z)}
            r="3"
            fill={ARCHETYPE_COLORS[b.archetype]}
            stroke="#101820"
            strokeWidth="0.9"
          />
        ) : null,
      )}
      <g transform={`translate(${px}, ${pz}) rotate(${yawDeg})`}>
        <polygon points="0,-5 3.6,3.2 0,1.4 -3.6,3.2" fill="#f7f3ea" stroke="#101820" strokeWidth="0.9" />
      </g>
    </svg>
  );
}

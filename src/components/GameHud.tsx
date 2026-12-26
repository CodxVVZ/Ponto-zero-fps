import { Coins, Crosshair, Maximize2, Minimize2, Pause, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { getMapDef } from '../game/maps';
import { computeTrainingAccuracy } from '../game/trainingTypes';
import { HudSnapshot } from '../game/types';
import { WEAPONS, WeaponSlot } from '../game/weapons';

interface GameHudProps {
  hud: HudSnapshot;
  isFullscreen: boolean;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onToggleTrainingPanel: () => void;
  onToggleWeaponsPanel: () => void;
  onSelectSlot: (slot: WeaponSlot) => void;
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
  onToggleWeaponsPanel,
  onSelectSlot,
}: GameHudProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (hud.hpGhost / hud.maxHp) * 100));
  const criticalHp = hud.hp <= 30;
  const accuracy = computeTrainingAccuracy(hud.trainingStats.shotsFired, hud.trainingStats.shotsHit);
  const isInfiniteAmmo = hud.mode === 'training' && hud.trainingConfig.infiniteAmmo;
  const primaryDef = WEAPONS[hud.primaryWeaponId];
  const secondaryDef = WEAPONS[hud.secondaryWeaponId];

  const hitMarkerColor =
    hud.hitMarkerZone === 'head'
      ? '#ff5733'
      : hud.hitMarkerZone === 'legs'
        ? '#9ab0bf'
        : '#fff3cc';

  return (
    <div className="fixed inset-0 pointer-events-none select-none overflow-hidden">
      {/* Sniper 2-level telescopic scope overlay (sits below touch controls & HUD bars) */}
      {hud.scopeActive && (
        <div
          className="fixed inset-0 z-[5] pointer-events-none flex items-center justify-center"
          data-testid="sniper-scope-overlay"
        >
          {/* Solid black mask outside central circular optic */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at center, transparent 27vmin, rgba(5, 8, 12, 0.98) 29vmin)',
            }}
          />
          <svg
            viewBox="0 0 200 200"
            className="relative w-[62vmin] h-[62vmin] max-w-[340px] max-h-[340px]"
            aria-hidden="true"
          >
            <circle cx="100" cy="100" r="88" fill="none" stroke="#18222c" strokeWidth="5" />
            <circle cx="100" cy="100" r="85" fill="none" stroke="rgba(94,242,214,0.35)" strokeWidth="1" />
            <line x1="12" y1="100" x2="90" y2="100" stroke="#0c1218" strokeWidth="1.4" />
            <line x1="110" y1="100" x2="188" y2="100" stroke="#0c1218" strokeWidth="1.4" />
            <line x1="100" y1="12" x2="100" y2="90" stroke="#0c1218" strokeWidth="1.4" />
            <line x1="100" y1="110" x2="100" y2="188" stroke="#0c1218" strokeWidth="1.4" />
            {/* Thin inner reticle lines */}
            <line x1="58" y1="100" x2="142" y2="100" stroke="rgba(12,18,24,0.72)" strokeWidth="0.6" />
            <line x1="100" y1="58" x2="100" y2="142" stroke="rgba(12,18,24,0.72)" strokeWidth="0.6" />
            {/* Mil-dots */}
            {[72, 82, 91, 109, 118, 128].map((pos) => (
              <g key={pos}>
                <circle cx={pos} cy="100" r="1" fill="#0c1218" />
                <circle cx="100" cy={pos} r="1" fill="#0c1218" />
              </g>
            ))}
            <circle cx="100" cy="100" r="1.4" fill="#ff5733" />
          </svg>
          <div
            className="fixed top-[16%] left-1/2 -translate-x-1/2 font-mono-num text-xs font-extrabold px-2.5 py-0.5 rounded-sm"
            style={{ backgroundColor: 'rgba(12, 18, 26, 0.85)', color: '#5ef2d6', border: '1px solid rgba(94,242,214,0.4)' }}
          >
            ZOOM {hud.zoomMagnification.toFixed(1)}×
          </div>
        </div>
      )}

      {/* Damage vignette */}
      {(hud.damageFlashAlpha > 0.02 || criticalHp) && (
        <div
          className="fixed inset-0 z-[8] pointer-events-none"
          style={{
            boxShadow: `inset 0 0 ${criticalHp ? '95px' : '70px'} rgba(210, 48, 36, ${Math.max(
              criticalHp ? 0.34 : 0,
              hud.damageFlashAlpha * 0.65,
            )})`,
          }}
        />
      )}

      {/* Exact-center tactical crosshair & hitmarker (hidden crosshair lines while sniper scope active) */}
      <div
        className="fixed z-20 pointer-events-none"
        style={{
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
        }}
      >
        <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
          {!hud.scopeActive && (
            <>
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
            </>
          )}

          {hud.hitMarkerAlpha > 0.04 && (
            <g
              stroke={hitMarkerColor}
              strokeWidth={hud.hitMarkerZone === 'head' ? '2.9' : hud.hitMarkerZone === 'legs' ? '1.8' : '2.2'}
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
      <div className="fixed z-20 top-0 left-0 right-0 flex items-start justify-between px-3 safe-top">
        {/* Top-left: Bots remaining + Bots/Armas buttons + Training Stats + FPS */}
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
                <div className="hidden sm:flex items-center gap-1" aria-label="Status dos bots">
                  {hud.botStates.map((b) => (
                    <div
                      key={b.id}
                      title={b.label}
                      className="w-2.5 h-2.5 rounded-sm"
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
              <>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="btn-open-training-panel"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleTrainingPanel();
                  }}
                  className="pointer-events-auto flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-bold uppercase tracking-wider cursor-pointer active:scale-95"
                  style={{
                    backgroundColor: 'rgba(224, 100, 47, 0.9)',
                    color: '#fffaf4',
                    border: '1px solid #f7a278',
                  }}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  Bots
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="btn-open-weapons-panel"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleWeaponsPanel();
                  }}
                  className="pointer-events-auto flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-bold uppercase tracking-wider cursor-pointer active:scale-95"
                  style={{
                    backgroundColor: 'rgba(31, 58, 71, 0.92)',
                    color: '#5ef2d6',
                    border: '1px solid rgba(94, 242, 214, 0.5)',
                  }}
                >
                  <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                  Armas
                </button>
              </>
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

            {hud.mode === 'training' && (
              <div
                className="flex items-center gap-1 px-2 py-0.5 rounded-sm font-mono-num text-[10.5px] font-extrabold"
                style={{
                  backgroundColor: 'rgba(22, 18, 12, 0.84)',
                  color: '#fcd34d',
                  border: '1px solid rgba(245, 184, 46, 0.45)',
                }}
                data-testid="hud-coins"
              >
                <Coins className="w-3 h-3" aria-hidden="true" />
                {hud.coins}
              </div>
            )}

            {hud.coinPopupAlpha > 0.04 && hud.coinPopupAmount > 0 && (
              <div
                className="flex items-center gap-1 px-2 py-0.5 rounded-sm font-mono-num text-[11px] font-extrabold"
                style={{
                  backgroundColor: 'rgba(245, 184, 46, 0.24)',
                  color: '#fde68a',
                  border: '1px solid #f5b82e',
                  opacity: hud.coinPopupAlpha,
                }}
              >
                +{hud.coinPopupAmount}
              </div>
            )}
          </div>
        </div>

        {/* Top-right: Tactical minimap + Fullscreen / Mute / Pause utility buttons */}
        <div className="flex items-start gap-2">
          <div
            className="hidden sm:block rounded-md overflow-hidden"
            style={{
              width: 108,
              height: 108,
              backgroundColor: 'rgba(16, 23, 31, 0.88)',
              border: '1px solid rgba(255,255,255,0.2)',
            }}
            aria-label={`Minimapa ${hud.mapName}`}
            data-testid="minimap-container"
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
              className="w-10 h-10 rounded-md flex items-center justify-center cursor-pointer active:scale-95"
              style={{
                backgroundColor: isFullscreen ? 'rgba(31, 58, 71, 0.9)' : 'rgba(16, 23, 31, 0.82)',
                color: isFullscreen ? '#5ef2d6' : '#e8eef2',
                border: `1px solid ${isFullscreen ? 'rgba(94,242,214,0.45)' : 'rgba(255,255,255,0.14)'}`,
              }}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Ativar som' : 'Silenciar som'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-10 h-10 rounded-md flex items-center justify-center cursor-pointer active:scale-95"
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
              className="w-10 h-10 rounded-md flex items-center justify-center cursor-pointer active:scale-95"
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

      {/* Bottom-center status strip (HP + Slots + Active Ammo) */}
      <div className="fixed z-20 bottom-2.5 sm:bottom-0 left-1/2 -translate-x-1/2 sm:pb-[12px] flex items-end gap-1.5 sm:gap-2 px-2">
        {/* HP bar */}
        <div
          className="px-2.5 py-1.5 rounded-md min-w-[100px] sm:min-w-[126px]"
          style={{
            backgroundColor: 'rgba(16, 23, 31, 0.84)',
            border: `1px solid ${criticalHp ? 'rgba(239,68,68,0.65)' : 'rgba(255,255,255,0.12)'}`,
          }}
        >
          <div className="flex items-baseline justify-between mb-1">
            <span className="text-[9.5px] font-bold tracking-wider uppercase" style={{ color: '#a8b8c4' }}>
              VIDA
            </span>
            <span
              className="font-display font-extrabold text-lg leading-none font-mono-num"
              style={{ color: criticalHp ? '#ff7d6e' : '#f7f3ea' }}
              data-testid="player-hp"
            >
              {hud.hp}
            </span>
          </div>
          <div className="relative w-full h-1.5 rounded-sm overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}>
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

        {/* Clickable Primary / Secondary slots */}
        <div className="flex items-center gap-1 pointer-events-auto">
          {(
            [
              { slot: 'primary' as WeaponSlot, label: '1', short: primaryDef.shortName },
              { slot: 'secondary' as WeaponSlot, label: '2', short: secondaryDef.shortName },
            ]
          ).map((item) => {
            const active = hud.activeSlot === item.slot;
            return (
              <button
                key={item.slot}
                type="button"
                tabIndex={-1}
                data-testid={`slot-${item.slot}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectSlot(item.slot);
                }}
                className="px-2 py-1.5 rounded-md flex flex-col items-center justify-center min-w-[48px] sm:min-w-[56px] cursor-pointer active:scale-95"
                style={{
                  backgroundColor: active ? 'rgba(31, 58, 71, 0.92)' : 'rgba(16, 23, 31, 0.78)',
                  border: active ? '1.5px solid #5ef2d6' : '1px solid rgba(255,255,255,0.12)',
                }}
              >
                <span className="text-[8.5px] font-mono-num font-bold leading-none" style={{ color: active ? '#5ef2d6' : '#7d92a1' }}>
                  {item.label}
                </span>
                <span className="font-display font-bold text-xs leading-tight uppercase mt-0.5" style={{ color: active ? '#f7f3ea' : '#9ab0bf' }}>
                  {item.short}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active weapon ammo counter */}
        <div
          className="px-2.5 py-1.5 rounded-md min-w-[84px] sm:min-w-[100px] text-right"
          style={{
            backgroundColor: 'rgba(16, 23, 31, 0.84)',
            border: `1px solid ${hud.lowAmmo && !isInfiniteAmmo ? 'rgba(245,158,11,0.55)' : 'rgba(255,255,255,0.12)'}`,
          }}
        >
          <div className="text-[9.5px] font-bold tracking-wider uppercase truncate" style={{ color: '#a8b8c4' }}>
            {hud.isReloading ? 'RECARR.' : hud.activeWeaponShort}
          </div>
          <div className="flex items-baseline justify-end gap-1 leading-none">
            <span
              className="font-display font-extrabold text-lg font-mono-num"
              style={{ color: hud.lowAmmo && !isInfiniteAmmo ? '#fbbf24' : '#f7f3ea' }}
              data-testid="player-ammo"
            >
              {hud.ammo}
            </span>
            <span className="font-mono-num text-[11px]" style={{ color: '#9ab0bf' }}>
              /{isInfiniteAmmo ? '∞' : hud.reserve}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Minimap({ hud }: { hud: HudSnapshot }) {
  const size = 108;
  const mapDef = getMapDef(hud.mapId);
  const half = mapDef.halfSize;
  const toSvg = (val: number) => ((val + half) / (half * 2)) * size;
  const px = toSvg(hud.minimapPlayer.x);
  const pz = toSvg(hud.minimapPlayer.z);
  const yawDeg = (-hud.minimapPlayer.yaw * 180) / Math.PI;
  const isDesert = mapDef.theme === 'deserto';

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <rect width={size} height={size} fill={isDesert ? '#211c17' : '#18222c'} />

      {/* Buy zones */}
      {mapDef.buyZones.map((z) => (
        <rect
          key={z.team}
          x={toSvg(z.minX)}
          y={toSvg(z.minZ)}
          width={Math.max(2, toSvg(z.maxX) - toSvg(z.minX))}
          height={Math.max(2, toSvg(z.maxZ) - toSvg(z.minZ))}
          fill={z.team === 'attack' ? 'rgba(245, 184, 46, 0.16)' : 'rgba(94, 242, 214, 0.16)'}
          stroke={z.color}
          strokeOpacity="0.6"
          strokeWidth="0.7"
          strokeDasharray="2 1.5"
        />
      ))}

      {/* Bomb sites A & B */}
      {mapDef.bombSites.map((s) => (
        <rect
          key={s.id}
          x={toSvg(s.x - s.halfW)}
          y={toSvg(s.z - s.halfD)}
          width={Math.max(4, toSvg(s.x + s.halfW) - toSvg(s.x - s.halfW))}
          height={Math.max(4, toSvg(s.z + s.halfD) - toSvg(s.z - s.halfD))}
          fill={s.id === 'A' ? 'rgba(240, 126, 66, 0.24)' : 'rgba(69, 181, 196, 0.24)'}
          stroke={s.color}
          strokeWidth="0.9"
        />
      ))}

      {/* Tunnel overhead outline indicator */}
      {mapDef.tunnels.map((t) => (
        <rect
          key={t.id}
          x={toSvg(t.minX)}
          y={toSvg(t.minZ)}
          width={Math.max(2, toSvg(t.maxX) - toSvg(t.minX))}
          height={Math.max(2, toSvg(t.maxZ) - toSvg(t.minZ))}
          fill="rgba(15, 18, 22, 0.42)"
          stroke="#7b6b56"
          strokeWidth="0.6"
          strokeDasharray="2 2"
        />
      ))}

      {/* Map geometry */}
      {mapDef.colliders.map((c) => {
        if (c.id.startsWith('wall-')) return null;
        const isHighWall = c.kind === 'wall' || c.kind === 'pillar';
        return (
          <rect
            key={c.id}
            x={toSvg(c.minX)}
            y={toSvg(c.minZ)}
            width={Math.max(1.4, toSvg(c.maxX) - toSvg(c.minX))}
            height={Math.max(1.4, toSvg(c.maxZ) - toSvg(c.minZ))}
            fill={isDesert ? (isHighWall ? '#8a7254' : '#574837') : '#485a6a'}
          />
        );
      })}

      {/* Area labels (compact high-contrast callouts) */}
      {mapDef.areaLabels.map((lbl) => {
        const isSite = lbl.label === 'A' || lbl.label === 'B';
        return (
          <text
            key={lbl.id}
            x={toSvg(lbl.x)}
            y={toSvg(lbl.z)}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={lbl.color ?? '#f7f3ea'}
            stroke="#0e141a"
            strokeWidth={isSite ? 2.2 : 1.5}
            style={{
              fontFamily: 'system-ui, sans-serif',
              fontSize: isSite ? '10.5px' : '5.0px',
              fontWeight: 900,
              letterSpacing: '0.15px',
              paintOrder: 'stroke fill',
            }}
          >
            {lbl.label}
          </text>
        );
      })}

      {/* Active bots */}
      {hud.minimapBots.map((b, i) =>
        b.alive ? (
          <circle
            key={i}
            cx={toSvg(b.x)}
            cy={toSvg(b.z)}
            r="2.4"
            fill={ARCHETYPE_COLORS[b.archetype]}
            stroke="#101820"
            strokeWidth="0.7"
          />
        ) : null,
      )}

      {/* Player indicator */}
      <g transform={`translate(${px}, ${pz}) rotate(${yawDeg})`}>
        <polygon points="0,-4.8 3.2,3 0,1.2 -3.2,3" fill="#f7f3ea" stroke="#101820" strokeWidth="0.8" />
      </g>
    </svg>
  );
}

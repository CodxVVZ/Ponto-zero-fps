import { useCallback, useEffect, useRef, useState } from 'react';
import { Coins, FastForward, Package, Sparkles, X } from 'lucide-react';
import {
  buildRouletteStrip,
  CRATE_LIST,
  CRATES,
  CrateDef,
  CrateId,
  DUPLICATE_REFUNDS,
} from '../game/crates';
import { CrateOpenResult } from '../game/economy';
import {
  DROP_RARITIES,
  getSkinSwatchBackground,
  RARITY_META,
  SkinDef,
} from '../game/skins';
import { WeaponId, WEAPONS } from '../game/weapons';

interface CratesModalProps {
  coins: number;
  onOpenCrate: (crateId: CrateId) => CrateOpenResult | null;
  onEquipSkin: (weaponId: WeaponId, skinId: string) => void;
  onRouletteTick: (pitchMult?: number) => void;
  onCrateReveal: (rarity: 'common' | 'rare' | 'epic' | 'legendary') => void;
  onUiError: () => void;
  onClose: () => void;
}

const CARD_WIDTH = 108;
const CARD_GAP = 8;
const STEP_PX = CARD_WIDTH + CARD_GAP;
const TOTAL_STRIP = 42;
const WINNER_INDEX = 32;
const SPIN_DURATION_MS = 3800;

type ModalView = 'list' | 'spinning' | 'reveal';

export function CratesModal({
  coins,
  onOpenCrate,
  onEquipSkin,
  onRouletteTick,
  onCrateReveal,
  onUiError,
  onClose,
}: CratesModalProps) {
  const [view, setView] = useState<ModalView>('list');
  const [activeCrate, setActiveCrate] = useState<CrateDef>(CRATES.basic);
  const [strip, setStrip] = useState<SkinDef[]>([]);
  const [result, setResult] = useState<CrateOpenResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [equippedJustNow, setEquippedJustNow] = useState(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number>(0);
  const lastIndexRef = useRef<number>(-1);
  const resultRef = useRef<CrateOpenResult | null>(null);
  const revealedRef = useRef(false);

  const finishSpin = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    if (revealedRef.current) return;
    revealedRef.current = true;
    const res = resultRef.current;
    if (res) {
      const rar = res.drop.rarity === 'default' ? 'common' : res.drop.rarity;
      onCrateReveal(rar);
      setView('reveal');
    } else {
      setView('list');
    }
  }, [onCrateReveal]);

  useEffect(() => {
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const handleOpenCrate = (crate: CrateDef) => {
    setErrorMsg(null);
    setEquippedJustNow(false);
    const res = onOpenCrate(crate.id);
    if (!res) {
      onUiError();
      setErrorMsg(`Moedas insuficientes para abrir a Caixa ${crate.name} (${crate.price}).`);
      return;
    }

    const nextStrip = buildRouletteStrip(crate, res.drop, TOTAL_STRIP, WINNER_INDEX);
    setActiveCrate(crate);
    setStrip(nextStrip);
    setResult(res);
    resultRef.current = res;
    revealedRef.current = false;
    lastIndexRef.current = -1;
    setView('spinning');

    const startTime = performance.now();
    // Slight natural offset inside winning card so pointer lands authentically on it
    const targetOffset = WINNER_INDEX * STEP_PX + CARD_WIDTH / 2;

    const animate = () => {
      const elapsed = performance.now() - startTime;
      const t = Math.min(1, elapsed / SPIN_DURATION_MS);
      // Cubic ease-out for satisfying fast start & suspenseful slow stop
      const eased = 1 - Math.pow(1 - t, 3.35);
      const currentX = targetOffset * eased;

      if (trackRef.current) {
        trackRef.current.style.transform = `translate3d(${-currentX}px, 0, 0)`;
      }

      const currentIdx = Math.floor(currentX / STEP_PX);
      if (currentIdx !== lastIndexRef.current) {
        lastIndexRef.current = currentIdx;
        const pitch = 0.92 + (1 - t) * 0.25;
        onRouletteTick(pitch);
      }

      if (t >= 1) {
        finishSpin();
        return;
      }
      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);
  };

  const revealMeta = result ? RARITY_META[result.drop.rarity] : RARITY_META.common;
  const revealWeapon = result ? WEAPONS[result.drop.weaponId] : null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-3 pointer-events-auto"
      style={{ backgroundColor: 'rgba(10, 15, 22, 0.84)' }}
      data-testid="crates-modal"
      role="dialog"
      aria-label="Caixas de Skins"
    >
      <div
        className="w-full max-w-[820px] max-h-[95dvh] rounded-xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: '#161e28',
          border: '2px solid #45b5c4',
          boxShadow: '0 18px 44px rgba(0,0,0,0.6)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-3.5 py-2 shrink-0"
          style={{ backgroundColor: '#10161e', borderBottom: '1px solid rgba(255,255,255,0.1)' }}
        >
          <div className="flex items-center gap-2.5">
            <Package className="w-5 h-5" style={{ color: '#f5b82e' }} aria-hidden="true" />
            <h2 className="font-display font-extrabold text-lg sm:text-xl uppercase tracking-wider" style={{ color: '#f7f3ea' }}>
              Caixas de Skins
            </h2>
            <span className="hidden sm:inline text-[11px] font-medium" style={{ color: '#9ab0bf' }}>
              Repetidas: +{DUPLICATE_REFUNDS.common} / +{DUPLICATE_REFUNDS.rare} / +{DUPLICATE_REFUNDS.epic} / +{DUPLICATE_REFUNDS.legendary} moedas
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div
              className="flex items-center gap-1.5 px-3 py-1 rounded-md font-mono-num text-sm font-extrabold"
              style={{
                backgroundColor: 'rgba(245, 184, 46, 0.16)',
                color: '#fcd34d',
                border: '1px solid rgba(245, 184, 46, 0.5)',
              }}
              data-testid="crates-coin-balance"
            >
              <Coins className="w-4 h-4" aria-hidden="true" />
              {coins}
            </div>
            <button
              type="button"
              data-testid="crates-modal-close"
              aria-label="Fechar caixas"
              onClick={onClose}
              className="w-9 h-9 rounded-md flex items-center justify-center cursor-pointer active:scale-95"
              style={{
                backgroundColor: 'rgba(255,255,255,0.08)',
                color: '#f7f3ea',
                border: '1px solid rgba(255,255,255,0.18)',
              }}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 p-2.5 sm:p-3.5 overflow-y-auto flex flex-col justify-center">
          {view === 'list' && (
            <div className="flex flex-col gap-2.5">
              {errorMsg && (
                <div
                  className="px-3 py-1.5 rounded-md text-xs font-bold text-center"
                  style={{
                    backgroundColor: 'rgba(220, 38, 38, 0.2)',
                    color: '#fca5a5',
                    border: '1px solid rgba(239, 68, 68, 0.5)',
                  }}
                >
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                {CRATE_LIST.map((crate) => {
                  const canAfford = coins >= crate.price;
                  return (
                    <div
                      key={crate.id}
                      data-testid={`crate-card-${crate.id}`}
                      className="rounded-lg p-2.5 sm:p-3 flex flex-col justify-between gap-2"
                      style={{
                        background: crate.bgGradient,
                        border: `2px solid ${crate.border}`,
                        boxShadow: '0 8px 20px rgba(0,0,0,0.32)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div>
                          <div className="font-display font-extrabold text-base sm:text-xl uppercase tracking-wide leading-none" style={{ color: '#f7f3ea' }}>
                            {crate.name}
                          </div>
                          <div className="text-[10px] sm:text-[11px] leading-tight mt-0.5" style={{ color: '#b7c7d4' }}>
                            {crate.desc}
                          </div>
                        </div>
                        <Package className="w-6 h-6 shrink-0" style={{ color: crate.accent }} aria-hidden="true" />
                      </div>

                      {/* Exact drop chance breakdown */}
                      <div
                        className="rounded-md p-1.5 sm:p-2 flex flex-col gap-1"
                        style={{ backgroundColor: 'rgba(8, 12, 18, 0.55)', border: '1px solid rgba(255,255,255,0.08)' }}
                      >
                        {DROP_RARITIES.map((rarity) => {
                          const pct = crate.chances[rarity];
                          const meta = RARITY_META[rarity];
                          return (
                            <div key={rarity} className="flex items-center gap-1.5 text-[10px] sm:text-[11px]">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: meta.color }}
                              />
                              <span className="font-bold flex-1" style={{ color: pct > 0 ? '#dce7ef' : '#64748b' }}>
                                {meta.label}
                              </span>
                              <div
                                className="hidden sm:block w-14 h-1.5 rounded-sm overflow-hidden"
                                style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
                              >
                                <div
                                  className="h-full"
                                  style={{ width: `${pct}%`, backgroundColor: meta.color }}
                                />
                              </div>
                              <span
                                className="font-mono-num font-extrabold w-8 text-right"
                                style={{ color: pct > 0 ? meta.color : '#64748b' }}
                              >
                                {pct}%
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        data-testid={`btn-open-crate-${crate.id}`}
                        disabled={!canAfford}
                        onClick={() => handleOpenCrate(crate)}
                        className="w-full py-2.5 sm:py-3 rounded-md font-display font-extrabold text-sm sm:text-base uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed"
                        style={{
                          backgroundColor: canAfford ? '#e0642f' : '#2a3542',
                          color: canAfford ? '#fffaf4' : '#8da0af',
                          border: `2px solid ${canAfford ? '#f7a278' : 'rgba(255,255,255,0.16)'}`,
                        }}
                      >
                        <Coins className="w-4 h-4" aria-hidden="true" />
                        Abrir · {crate.price}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {view === 'spinning' && (
            <div className="flex flex-col items-center gap-3 py-2">
              <div className="font-display font-extrabold text-base sm:text-lg uppercase tracking-wider" style={{ color: activeCrate.accent }}>
                Abrindo Caixa {activeCrate.name}...
              </div>

              {/* Roulette viewport */}
              <div
                className="relative w-full h-[132px] rounded-lg overflow-hidden"
                style={{
                  backgroundColor: '#0c1218',
                  border: `2px solid ${activeCrate.border}`,
                  boxShadow: 'inset 0 0 28px rgba(0,0,0,0.85)',
                }}
                data-testid="crate-roulette"
              >
                {/* Center pointer needle */}
                <div
                  className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[3px] z-20 pointer-events-none"
                  style={{ backgroundColor: '#f5b82e', boxShadow: '0 0 10px rgba(245,184,46,0.9)' }}
                />
                <div
                  className="absolute top-0 left-1/2 -translate-x-1/2 z-20 w-0 h-0 pointer-events-none"
                  style={{
                    borderLeft: '8px solid transparent',
                    borderRight: '8px solid transparent',
                    borderTop: '10px solid #f5b82e',
                  }}
                />

                {/* Scrolling track */}
                <div
                  ref={trackRef}
                  className="absolute top-1/2 -translate-y-1/2 left-1/2 flex items-center will-change-transform"
                  style={{ gap: `${CARD_GAP}px` }}
                >
                  {strip.map((skin, idx) => {
                    const meta = RARITY_META[skin.rarity];
                    const wpn = WEAPONS[skin.weaponId];
                    return (
                      <div
                        key={`${skin.id}-${idx}`}
                        className="shrink-0 rounded-md p-2 flex flex-col justify-between"
                        style={{
                          width: `${CARD_WIDTH}px`,
                          height: '106px',
                          background: getSkinSwatchBackground(skin.rarity),
                          border: `2px solid ${meta.border}`,
                          boxShadow: `0 4px 12px ${meta.glow}`,
                        }}
                      >
                        <div className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-sm self-start" style={{ backgroundColor: 'rgba(10,15,22,0.75)', color: meta.color }}>
                          {meta.label}
                        </div>
                        <div style={{ backgroundColor: 'rgba(10,15,22,0.76)' }} className="rounded px-1.5 py-1">
                          <div className="font-display font-bold text-xs leading-tight truncate" style={{ color: '#f7f3ea' }}>
                            {wpn.shortName}
                          </div>
                          <div className="text-[9.5px] leading-tight truncate" style={{ color: '#cfdbe5' }}>
                            {skin.name}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                data-testid="btn-skip-roulette"
                onClick={finishSpin}
                className="flex items-center gap-2 px-7 py-2.5 rounded-md font-display font-extrabold text-sm sm:text-base uppercase tracking-wider cursor-pointer active:scale-95"
                style={{
                  backgroundColor: 'rgba(31, 58, 71, 0.94)',
                  color: '#5ef2d6',
                  border: '2px solid rgba(94, 242, 214, 0.5)',
                }}
              >
                <FastForward className="w-4 h-4" aria-hidden="true" />
                Pular animação
              </button>
            </div>
          )}

          {view === 'reveal' && result && revealWeapon && (
            <div
              className="rounded-xl p-4 flex flex-col sm:flex-row items-center gap-4"
              style={{
                background: `radial-gradient(circle at 25% 50%, ${revealMeta.glow} 0%, ${revealMeta.bgTint} 70%)`,
                border: `2.5px solid ${revealMeta.border}`,
                boxShadow: `0 0 36px ${revealMeta.glow}`,
              }}
              data-testid="crate-reveal"
            >
              {/* Skin showcase swatch */}
              <div
                className="w-36 h-28 sm:w-44 sm:h-32 rounded-lg p-3 flex flex-col justify-between shrink-0"
                style={{
                  background: getSkinSwatchBackground(result.drop.rarity),
                  border: `2px solid ${revealMeta.border}`,
                  boxShadow: `0 8px 24px ${revealMeta.glow}`,
                }}
              >
                <div className="flex items-center gap-1 self-start px-2 py-0.5 rounded-sm text-[10px] font-extrabold uppercase tracking-wider" style={{ backgroundColor: 'rgba(10,15,22,0.82)', color: revealMeta.color }}>
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  {revealMeta.label}
                </div>
                <div className="rounded px-2 py-1" style={{ backgroundColor: 'rgba(10,15,22,0.82)' }}>
                  <div className="font-display font-extrabold text-base leading-none" style={{ color: '#f7f3ea' }}>
                    {revealWeapon.shortName}
                  </div>
                </div>
              </div>

              {/* Details & action buttons */}
              <div className="flex-1 flex flex-col items-center sm:items-start text-center sm:text-left gap-1.5">
                <div className="flex items-center gap-2 flex-wrap justify-center sm:justify-start">
                  <span
                    className="px-2 py-0.5 rounded-sm text-[11px] font-extrabold uppercase tracking-wider"
                    style={{
                      backgroundColor: result.isDuplicate ? 'rgba(245, 184, 46, 0.22)' : 'rgba(78, 201, 160, 0.22)',
                      color: result.isDuplicate ? '#fcd34d' : '#7ce5be',
                      border: `1px solid ${result.isDuplicate ? '#f5b82e' : '#4ec9a0'}`,
                    }}
                    data-testid="crate-reveal-status"
                  >
                    {result.isDuplicate ? `Repetida · +${result.refundCoins} moedas` : 'Nova skin desbloqueada!'}
                  </span>
                </div>
                <div className="font-display font-extrabold text-2xl sm:text-3xl leading-tight" style={{ color: '#f7f3ea' }}>
                  {result.drop.name}
                </div>
                <div className="text-xs sm:text-sm font-medium" style={{ color: '#c8d6e2' }}>
                  {revealWeapon.name} · Raridade <strong style={{ color: revealMeta.color }}>{revealMeta.label}</strong>
                </div>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-2">
                  <button
                    type="button"
                    data-testid="btn-equip-dropped-skin"
                    onClick={() => {
                      onEquipSkin(result.drop.weaponId, result.drop.id);
                      setEquippedJustNow(true);
                    }}
                    className="px-5 py-2.5 rounded-md font-display font-extrabold text-sm uppercase tracking-wider cursor-pointer active:scale-95"
                    style={{
                      backgroundColor: equippedJustNow ? '#1f4d43' : '#e0642f',
                      color: equippedJustNow ? '#7ce5be' : '#fffaf4',
                      border: `2px solid ${equippedJustNow ? '#4ec9a0' : '#f7a278'}`,
                    }}
                  >
                    {equippedJustNow ? 'Equipada ✓' : 'Equipar skin'}
                  </button>

                  {coins >= activeCrate.price && (
                    <button
                      type="button"
                      data-testid="btn-open-another-crate"
                      onClick={() => handleOpenCrate(activeCrate)}
                      className="px-5 py-2.5 rounded-md font-display font-extrabold text-sm uppercase tracking-wider cursor-pointer active:scale-95 flex items-center gap-1.5"
                      style={{
                        backgroundColor: 'rgba(31, 58, 71, 0.92)',
                        color: '#5ef2d6',
                        border: '2px solid rgba(94, 242, 214, 0.5)',
                      }}
                    >
                      <Coins className="w-4 h-4" aria-hidden="true" />
                      Abrir outra ({activeCrate.price})
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="btn-back-to-crates"
                    onClick={() => setView('list')}
                    className="px-5 py-2.5 rounded-md font-display font-bold text-sm uppercase tracking-wider cursor-pointer active:scale-95"
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.08)',
                      color: '#dce7ef',
                      border: '1px solid rgba(255,255,255,0.2)',
                    }}
                  >
                    Voltar
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

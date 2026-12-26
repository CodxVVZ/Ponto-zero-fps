import { useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  getWeaponsByCategory,
  WEAPON_CATEGORIES,
  WeaponCategory,
  WeaponDef,
  WeaponId,
  WEAPONS,
} from '../game/weapons';

interface WeaponsModalProps {
  primaryWeaponId: WeaponId;
  secondaryWeaponId: WeaponId;
  onEquip: (id: WeaponId) => void;
  onClose: () => void;
}

const STAT_ROWS: Array<{
  key: keyof WeaponDef['bars'];
  label: string;
  color: string;
}> = [
  { key: 'damage', label: 'Dano', color: '#f07e42' },
  { key: 'fireRate', label: 'Cadência', color: '#45b5c4' },
  { key: 'accuracy', label: 'Precisão', color: '#5ef2d6' },
  { key: 'recoil', label: 'Recuo', color: '#e05d44' },
  { key: 'range', label: 'Alcance', color: '#6ea8fe' },
  { key: 'mobility', label: 'Velocidade', color: '#f5c062' },
];

export function WeaponsModal({
  primaryWeaponId,
  secondaryWeaponId,
  onEquip,
  onClose,
}: WeaponsModalProps) {
  const [category, setCategory] = useState<WeaponCategory>('rifle');
  const items = getWeaponsByCategory(category);
  const [selectedId, setSelectedId] = useState<WeaponId>(() => items[0]?.id ?? 'ak');

  const handleSelectCategory = (cat: WeaponCategory) => {
    setCategory(cat);
    const list = getWeaponsByCategory(cat);
    if (list.length > 0 && !list.some((w) => w.id === selectedId)) {
      setSelectedId(list[0].id);
    }
  };

  const selected = WEAPONS[selectedId] ?? items[0];
  const isEquipped =
    selected.id === primaryWeaponId || selected.id === secondaryWeaponId;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-4 pointer-events-auto safe-top safe-bottom safe-left safe-right"
      style={{ backgroundColor: 'rgba(10, 15, 22, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Arsenal de armas"
      data-testid="weapons-modal"
    >
      <div
        className="w-full max-w-3xl max-h-[94dvh] flex flex-col rounded-lg overflow-hidden"
        style={{
          backgroundColor: '#18212b',
          border: '2px solid #45b5c4',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.62)',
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
              Arsenal
            </h2>
            <span className="text-[11px] font-mono-num hidden sm:inline" style={{ color: '#8ca0ae' }}>
              1: {WEAPONS[primaryWeaponId].shortName} · 2: {WEAPONS[secondaryWeaponId].shortName}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar arsenal"
            data-testid="weapons-modal-close"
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

        {/* Category tabs */}
        <div
          className="grid grid-cols-5 gap-1 px-2.5 py-1.5 shrink-0"
          style={{ backgroundColor: '#141c26', borderBottom: '1px solid rgba(255,255,255,0.08)' }}
          role="tablist"
        >
          {WEAPON_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`weapon-cat-${cat.id}`}
                onClick={() => handleSelectCategory(cat.id)}
                className="py-1.5 px-1 rounded-md text-[11px] sm:text-xs font-bold uppercase tracking-wide cursor-pointer active:scale-95 truncate"
                style={{
                  backgroundColor: active ? '#e0642f' : '#202b37',
                  color: active ? '#fffaf4' : '#b8c7d1',
                  border: active ? '1px solid #f7a278' : '1px solid rgba(255,255,255,0.08)',
                }}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Main 2-column compact landscape body */}
        <div className="p-2.5 sm:p-3 overflow-y-auto flex-1 grid grid-cols-1 sm:grid-cols-[1fr_1.35fr] gap-2.5">
          {/* Left: weapon list in category */}
          <div className="flex flex-col gap-1.5">
            {items.map((w) => {
              const isSel = w.id === selected.id;
              const equipped = w.id === primaryWeaponId || w.id === secondaryWeaponId;
              return (
                <button
                  key={w.id}
                  type="button"
                  data-testid={`weapon-item-${w.id}`}
                  onClick={() => setSelectedId(w.id)}
                  className="text-left rounded-md px-3 py-2 cursor-pointer active:scale-[0.99] flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: isSel ? '#213542' : '#121922',
                    border: isSel ? '2px solid #45b5c4' : '1px solid rgba(255,255,255,0.1)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="font-display font-extrabold text-base tracking-wide uppercase leading-none truncate"
                        style={{ color: isSel ? '#5ef2d6' : '#f7f3ea' }}
                      >
                        {w.name}
                      </span>
                    </div>
                    <div className="text-[10.5px] leading-snug mt-0.5 truncate" style={{ color: '#9ab0bf' }}>
                      {w.magazineSize}/{w.reserveStart} · {w.fireMode === 'auto' ? 'Auto' : w.fireMode === 'bolt' ? 'Ferrolho' : 'Semi'}
                      {w.pellets > 1 ? ` · ${w.pellets} proj.` : ''}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-0.5 shrink-0">
                    <span
                      className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-sm"
                      style={{
                        backgroundColor: w.slot === 'primary' ? '#2c3d4c' : '#3d3328',
                        color: w.slot === 'primary' ? '#9fd8f0' : '#f5c062',
                      }}
                    >
                      {w.slot === 'primary' ? 'PRIMÁRIA' : 'SECUND.'}
                    </span>
                    {equipped && (
                      <span className="text-[9px] font-bold uppercase flex items-center gap-0.5" style={{ color: '#5ef2d6' }}>
                        <Check className="w-3 h-3" /> Equipada
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: detail + attribute bars + Equip CTA */}
          <div
            className="rounded-md p-2.5 sm:p-3 flex flex-col justify-between gap-2"
            style={{ backgroundColor: '#121922', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <div>
              <div className="flex items-start justify-between gap-2 mb-1">
                <div>
                  <div
                    className="font-display font-extrabold text-xl uppercase leading-none"
                    style={{ color: '#f7f3ea' }}
                  >
                    {selected.name}
                  </div>
                  <p className="text-[11px] leading-snug mt-0.5" style={{ color: '#a8b8c4' }}>
                    {selected.desc}
                  </p>
                </div>
                <span
                  className="font-mono-num text-[10px] font-bold px-2 py-0.5 rounded-sm shrink-0"
                  style={{ backgroundColor: '#202b37', color: '#5ef2d6' }}
                >
                  {selected.damage}
                  {selected.pellets > 1 ? `×${selected.pellets}` : ''} DANO
                </span>
              </div>

              {/* Attribute bars */}
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 mt-2">
                {STAT_ROWS.map((row) => {
                  const val = selected.bars[row.key];
                  return (
                    <div key={row.key}>
                      <div className="flex justify-between text-[10px] font-bold uppercase mb-0.5">
                        <span style={{ color: '#b8c7d1' }}>{row.label}</span>
                        <span className="font-mono-num" style={{ color: '#f7f3ea' }}>
                          {val}
                        </span>
                      </div>
                      <div
                        className="w-full h-1.5 rounded-sm overflow-hidden"
                        style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}
                      >
                        <div
                          className="h-full"
                          style={{ width: `${val}%`, backgroundColor: row.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quick numeric spec line */}
              <div
                className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-2 pt-1.5 text-[10px] font-mono-num"
                style={{ color: '#8ca0ae', borderTop: '1px solid rgba(255,255,255,0.08)' }}
              >
                <span>Pente: {selected.magazineSize}</span>
                <span>Reserva: {selected.reserveStart}</span>
                <span>
                  Recarga: {selected.reloadDuration.toFixed(2)}s
                  {selected.reloadMode === 'shell' ? '/cart.' : ''}
                </span>
                <span>Alcance: {selected.range}m</span>
              </div>
            </div>

            <button
              type="button"
              data-testid="btn-equip-weapon"
              onClick={() => onEquip(selected.id)}
              className="w-full py-2 rounded-md font-display font-extrabold text-base tracking-widest uppercase flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              style={{
                backgroundColor: isEquipped ? '#234a43' : '#e0642f',
                color: '#fffaf4',
                border: isEquipped ? '1.5px solid #5ef2d6' : '1.5px solid #f7a278',
              }}
            >
              {isEquipped ? (
                <>
                  <Check className="w-4 h-4" />
                  Usar {selected.shortName}
                </>
              ) : (
                <>Equipar {selected.shortName}</>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

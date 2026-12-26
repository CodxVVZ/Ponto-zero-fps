import { useState } from 'react';
import { Check, Coins, Lock, Palette, X } from 'lucide-react';
import {
  getSkinsForWeapon,
  getSkinSwatchBackground,
  RARITY_META,
} from '../game/skins';
import {
  getWeaponsByCategory,
  WEAPON_CATEGORIES,
  WeaponCategory,
  WeaponId,
  WEAPONS,
} from '../game/weapons';
import { WeaponPreview3D } from './WeaponPreview3D';

interface LoadoutModalProps {
  coins: number;
  unlockedSkinIds: string[];
  equippedSkins: Record<WeaponId, string>;
  onEquipSkin: (weaponId: WeaponId, skinId: string) => void;
  onClose: () => void;
}

/**
 * Loadout skin customization screen (accessible from the Lobby).
 * Strictly for swapping skins — does NOT pick primary or secondary weapons.
 */
export function LoadoutModal({
  coins,
  unlockedSkinIds,
  equippedSkins,
  onEquipSkin,
  onClose,
}: LoadoutModalProps) {
  const [category, setCategory] = useState<WeaponCategory>('rifle');
  const [selectedWeaponId, setSelectedWeaponId] = useState<WeaponId>('m4');
  const weaponsInCat = getWeaponsByCategory(category);
  const currentWeapon =
    weaponsInCat.find((w) => w.id === selectedWeaponId) ?? weaponsInCat[0];
  const weaponSkins = getSkinsForWeapon(currentWeapon.id);
  const equippedId = equippedSkins[currentWeapon.id];
  const [previewSkinId, setPreviewSkinId] = useState<string>(equippedId);

  const activePreviewSkin =
    weaponSkins.find((s) => s.id === previewSkinId) ??
    weaponSkins.find((s) => s.id === equippedId) ??
    weaponSkins[0];

  const isUnlocked = (skinId: string) => unlockedSkinIds.includes(skinId);
  const previewUnlocked = isUnlocked(activePreviewSkin.id);
  const previewEquipped = equippedId === activePreviewSkin.id;
  const previewMeta = RARITY_META[activePreviewSkin.rarity];

  const handleSelectCategory = (cat: WeaponCategory) => {
    setCategory(cat);
    const list = getWeaponsByCategory(cat);
    if (list.length > 0) {
      setSelectedWeaponId(list[0].id);
      setPreviewSkinId(equippedSkins[list[0].id]);
    }
  };

  const handleSelectWeapon = (id: WeaponId) => {
    setSelectedWeaponId(id);
    setPreviewSkinId(equippedSkins[id]);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-3 pointer-events-auto"
      style={{ backgroundColor: 'rgba(10, 15, 22, 0.84)' }}
      data-testid="loadout-modal"
      role="dialog"
      aria-label="Loadout de Skins"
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
            <Palette className="w-5 h-5" style={{ color: '#5ef2d6' }} aria-hidden="true" />
            <h2 className="font-display font-extrabold text-lg sm:text-xl uppercase tracking-wider" style={{ color: '#f7f3ea' }}>
              Loadout · Skins
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono-num text-xs sm:text-sm font-extrabold"
              style={{
                backgroundColor: 'rgba(245, 184, 46, 0.16)',
                color: '#fcd34d',
                border: '1px solid rgba(245, 184, 46, 0.45)',
              }}
            >
              <Coins className="w-3.5 h-3.5" aria-hidden="true" />
              {coins}
            </div>
            <button
              type="button"
              data-testid="loadout-modal-close"
              aria-label="Fechar loadout"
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

        {/* Category Tabs */}
        <div
          className="grid grid-cols-5 gap-1.5 px-2.5 py-2 shrink-0"
          style={{ backgroundColor: '#121922', borderBottom: '1px solid rgba(255,255,255,0.08)' }}
        >
          {WEAPON_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                data-testid={`loadout-cat-${cat.id}`}
                onClick={() => handleSelectCategory(cat.id)}
                className="py-1.5 rounded-md font-display font-bold text-xs sm:text-sm uppercase tracking-wider cursor-pointer active:scale-95"
                style={{
                  backgroundColor: active ? '#e0642f' : 'rgba(255,255,255,0.06)',
                  color: active ? '#fffaf4' : '#b4c4d1',
                  border: `1px solid ${active ? '#f7a278' : 'rgba(255,255,255,0.12)'}`,
                }}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Content: Weapon selector + 3D Preview + Skins grid */}
        <div className="flex-1 grid grid-cols-12 gap-2.5 p-2.5 min-h-0 overflow-hidden">
          {/* Left column: weapons inside selected category */}
          <div className="col-span-3 flex flex-col gap-1.5 overflow-y-auto">
            {weaponsInCat.map((w) => {
              const selected = w.id === currentWeapon.id;
              const eqSkin = getSkinsForWeapon(w.id).find((s) => s.id === equippedSkins[w.id]);
              const eqMeta = RARITY_META[eqSkin?.rarity ?? 'default'];
              return (
                <button
                  key={w.id}
                  type="button"
                  data-testid={`loadout-weapon-${w.id}`}
                  onClick={() => handleSelectWeapon(w.id)}
                  className="w-full px-2.5 py-2.5 rounded-lg text-left cursor-pointer active:scale-95 flex flex-col gap-0.5"
                  style={{
                    backgroundColor: selected ? 'rgba(31, 58, 71, 0.94)' : 'rgba(255,255,255,0.04)',
                    border: selected ? '2px solid #5ef2d6' : '1px solid rgba(255,255,255,0.12)',
                  }}
                >
                  <span className="font-display font-extrabold text-sm leading-tight uppercase" style={{ color: selected ? '#f7f3ea' : '#c6d3de' }}>
                    {w.shortName}
                  </span>
                  <span className="text-[10px] font-bold truncate" style={{ color: eqMeta.color }}>
                    {eqSkin?.name ?? 'Padrão'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Center-right: 3D Preview + 5 Skins row */}
          <div className="col-span-9 flex flex-col gap-2 min-h-0">
            {/* 3D Preview Header & Stage */}
            <div className="relative flex-1 min-h-[135px]">
              <WeaponPreview3D weaponId={currentWeapon.id} skin={activePreviewSkin} />
              <div
                className="absolute top-2 left-2.5 px-2 py-1 rounded-md pointer-events-none"
                style={{ backgroundColor: 'rgba(10,15,22,0.8)', border: `1px solid ${previewMeta.border}` }}
              >
                <div className="font-display font-extrabold text-sm leading-none uppercase" style={{ color: '#f7f3ea' }}>
                  {WEAPONS[currentWeapon.id].name} · {activePreviewSkin.name}
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider mt-0.5" style={{ color: previewMeta.color }}>
                  {previewMeta.label}
                </div>
              </div>

              {/* Equip / Locked status button pinned neatly bottom-left of stage */}
              <div className="absolute bottom-2 left-2.5">
                {previewEquipped ? (
                  <div
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-md font-display font-extrabold text-xs sm:text-sm uppercase tracking-wider"
                    style={{
                      backgroundColor: 'rgba(31, 77, 67, 0.94)',
                      color: '#7ce5be',
                      border: '1.5px solid #4ec9a0',
                    }}
                    data-testid="loadout-status-equipped"
                  >
                    <Check className="w-4 h-4" />
                    Equipada
                  </div>
                ) : previewUnlocked ? (
                  <button
                    type="button"
                    data-testid="btn-equip-skin"
                    onClick={() => onEquipSkin(currentWeapon.id, activePreviewSkin.id)}
                    className="px-5 py-2 rounded-md font-display font-extrabold text-xs sm:text-sm uppercase tracking-wider cursor-pointer active:scale-95"
                    style={{
                      backgroundColor: '#e0642f',
                      color: '#fffaf4',
                      border: '2px solid #f7a278',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
                    }}
                  >
                    Equipar skin
                  </button>
                ) : (
                  <div
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md font-display font-bold text-xs uppercase tracking-wider"
                    style={{
                      backgroundColor: 'rgba(18, 25, 33, 0.92)',
                      color: '#9ab0bf',
                      border: '1px solid rgba(255,255,255,0.2)',
                    }}
                    data-testid="loadout-status-locked"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Bloqueada · Abra caixas
                  </div>
                )}
              </div>
            </div>

            {/* 5 Skin cards */}
            <div className="grid grid-cols-5 gap-1.5 shrink-0">
              {weaponSkins.map((skin) => {
                const unlocked = isUnlocked(skin.id);
                const equipped = equippedId === skin.id;
                const selected = activePreviewSkin.id === skin.id;
                const meta = RARITY_META[skin.rarity];
                return (
                  <button
                    key={skin.id}
                    type="button"
                    data-testid={`skin-card-${skin.rarity}`}
                    onClick={() => {
                      setPreviewSkinId(skin.id);
                    }}
                    className="rounded-lg p-1.5 text-left flex flex-col justify-between h-[64px] cursor-pointer active:scale-95 relative overflow-hidden"
                    style={{
                      background: getSkinSwatchBackground(skin.rarity),
                      border: selected
                        ? `2.5px solid #ffffff`
                        : `1.5px solid ${meta.border}`,
                      opacity: unlocked ? 1 : 0.62,
                      boxShadow: selected ? `0 0 12px ${meta.glow}` : undefined,
                    }}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className="text-[8.5px] font-extrabold uppercase px-1 rounded-sm"
                        style={{ backgroundColor: 'rgba(10,15,22,0.8)', color: meta.color }}
                      >
                        {meta.label}
                      </span>
                      {equipped ? (
                        <Check className="w-3.5 h-3.5 shrink-0" style={{ color: '#7ce5be' }} aria-label="Equipada" />
                      ) : !unlocked ? (
                        <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: '#f7f3ea' }} aria-label="Bloqueada" />
                      ) : null}
                    </div>
                    <div
                      className="text-[10px] font-display font-bold leading-tight truncate px-1 py-0.5 rounded-sm"
                      style={{ backgroundColor: 'rgba(10,15,22,0.8)', color: '#f7f3ea' }}
                    >
                      {skin.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useRef, useState } from 'react';
import { ArrowLeftRight, ArrowUp, Check, Crosshair, Eye, RotateCcw, RotateCw } from 'lucide-react';
import {
  ButtonId,
  clampButtonItem,
  cloneDefaultLayout,
  ControlsLayout,
} from '../game/settings';

interface HudEditorOverlayProps {
  layout: ControlsLayout;
  onChange: (next: ControlsLayout) => void;
  onDone: () => void;
}

const BUTTON_LABELS: Record<ButtonId, string> = {
  joystick: 'Joystick',
  fire: 'Atirar',
  reload: 'Recarregar',
  jump: 'Pular',
  aim: 'Mira/Zoom',
  swap: 'Trocar',
};

export function HudEditorOverlay({ layout, onChange, onDone }: HudEditorOverlayProps) {
  const [selected, setSelected] = useState<ButtonId>('fire');
  const dragRef = useRef<{
    id: ButtonId;
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const selectedItem = layout[selected];

  const handlePointerDown = (id: ButtonId, e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    setSelected(id);
    const currentCenterPxX = (layout[id].x / 100) * window.innerWidth;
    const currentCenterPxY = (layout[id].y / 100) * window.innerHeight;
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      offsetX: currentCenterPxX - e.clientX,
      offsetY: currentCenterPxY - e.clientY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    e.stopPropagation();
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const nextX = ((e.clientX + drag.offsetX) / w) * 100;
    const nextY = ((e.clientY + drag.offsetY) / h) * 100;
    onChange({
      ...layout,
      [drag.id]: clampButtonItem({ ...layout[drag.id], x: nextX, y: nextY }, layout[drag.id]),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current && e.pointerId === dragRef.current.pointerId) {
      e.stopPropagation();
      dragRef.current = null;
    }
  };

  const updateSelected = (patch: Partial<{ scale: number; opacity: number }>) => {
    onChange({
      ...layout,
      [selected]: clampButtonItem({ ...selectedItem, ...patch }, selectedItem),
    });
  };

  const handleReset = () => {
    onChange(cloneDefaultLayout());
  };

  return (
    <div
      className="fixed inset-0 z-50 select-none overflow-hidden pointer-events-auto"
      style={{ backgroundColor: 'rgba(10, 15, 22, 0.72)' }}
      data-testid="hud-editor-overlay"
      aria-label="Editor de posição dos botões"
    >
      {/* Subtle tactical placement grid */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(94,242,214,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(94,242,214,0.08) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Top compact single-row editor toolbar */}
      <div
        className="fixed top-2 left-1/2 -translate-x-1/2 z-20 flex flex-nowrap items-center justify-center gap-2 sm:gap-2.5 px-3 py-1.5 rounded-lg max-w-[97vw] whitespace-nowrap"
        style={{
          backgroundColor: '#18212b',
          border: '2px solid #45b5c4',
          boxShadow: '0 10px 28px rgba(0, 0, 0, 0.55)',
        }}
      >
        <div className="flex items-center gap-1 pr-0.5 shrink-0">
          <span className="font-display font-extrabold text-sm sm:text-base uppercase tracking-wide" style={{ color: '#5ef2d6' }}>
            {BUTTON_LABELS[selected]}
          </span>
        </div>

        <label className="flex items-center gap-1 text-[10.5px] font-bold uppercase shrink-0" style={{ color: '#e8eef2' }}>
          <span>Tam.</span>
          <input
            type="range"
            min={0.65}
            max={1.45}
            step={0.05}
            value={selectedItem.scale}
            onChange={(e) => updateSelected({ scale: Number(e.target.value) })}
            className="w-16 sm:w-20 accent-[#e0642f] cursor-pointer"
          />
          <span className="font-mono-num w-8 text-right" style={{ color: '#5ef2d6' }}>
            {Math.round(selectedItem.scale * 100)}%
          </span>
        </label>

        <label className="flex items-center gap-1 text-[10.5px] font-bold uppercase shrink-0" style={{ color: '#e8eef2' }}>
          <span>Opac.</span>
          <input
            type="range"
            min={0.25}
            max={1.0}
            step={0.05}
            value={selectedItem.opacity}
            onChange={(e) => updateSelected({ opacity: Number(e.target.value) })}
            className="w-16 sm:w-20 accent-[#e0642f] cursor-pointer"
          />
          <span className="font-mono-num w-8 text-right" style={{ color: '#5ef2d6' }}>
            {Math.round(selectedItem.opacity * 100)}%
          </span>
        </label>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="px-2 py-1 rounded-md text-[10.5px] font-bold uppercase flex items-center gap-1 cursor-pointer active:scale-95"
            style={{
              backgroundColor: '#23303d',
              color: '#e8eef2',
              border: '1px solid rgba(255,255,255,0.14)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Padrão
          </button>
          <button
            type="button"
            data-testid="hud-editor-done"
            onClick={onDone}
            className="px-3 py-1 rounded-md text-[10.5px] font-extrabold uppercase flex items-center gap-1 cursor-pointer active:scale-95"
            style={{ backgroundColor: '#e0642f', color: '#fffaf4', border: '1px solid #f7a278' }}
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            Concluir
          </button>
        </div>
      </div>

      {/* Draggable Joystick */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Mover joystick"
        data-testid="edit-joystick"
        onPointerDown={(e) => handlePointerDown('joystick', e)}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="fixed rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing"
        style={{
          left: `${layout.joystick.x}%`,
          top: `${layout.joystick.y}%`,
          width: 112,
          height: 112,
          transform: `translate(-50%, -50%) scale(${layout.joystick.scale})`,
          opacity: layout.joystick.opacity,
          backgroundColor: 'rgba(16, 23, 31, 0.56)',
          border: `2.5px solid ${selected === 'joystick' ? '#5ef2d6' : 'rgba(255,255,255,0.4)'}`,
          touchAction: 'none',
        }}
      >
        <div
          className="w-11 h-11 rounded-full pointer-events-none flex items-center justify-center"
          style={{ backgroundColor: 'rgba(244, 241, 234, 0.65)', border: '2px solid rgba(16,23,31,0.8)' }}
        >
          <span className="text-[8px] font-extrabold text-[#101820] uppercase">JOY</span>
        </div>
      </div>

      {/* Draggable Reload */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Mover botão recarregar"
        data-testid="edit-reload"
        onPointerDown={(e) => handlePointerDown('reload', e)}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="fixed w-13 h-13 rounded-full flex flex-col items-center justify-center cursor-grab active:cursor-grabbing"
        style={{
          left: `${layout.reload.x}%`,
          top: `${layout.reload.y}%`,
          transform: `translate(-50%, -50%) scale(${layout.reload.scale})`,
          opacity: layout.reload.opacity,
          backgroundColor: 'rgba(16, 23, 31, 0.84)',
          color: '#f7f3ea',
          border: `2.5px solid ${selected === 'reload' ? '#5ef2d6' : 'rgba(255,255,255,0.4)'}`,
          touchAction: 'none',
        }}
      >
        <RotateCw className="w-4 h-4 pointer-events-none" />
        <span className="text-[9px] font-bold leading-none mt-0.5 pointer-events-none">REC</span>
      </div>

      {/* Draggable Jump */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Mover botão pular"
        data-testid="edit-jump"
        onPointerDown={(e) => handlePointerDown('jump', e)}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="fixed w-13 h-13 rounded-full flex flex-col items-center justify-center cursor-grab active:cursor-grabbing"
        style={{
          left: `${layout.jump.x}%`,
          top: `${layout.jump.y}%`,
          transform: `translate(-50%, -50%) scale(${layout.jump.scale})`,
          opacity: layout.jump.opacity,
          backgroundColor: 'rgba(16, 23, 31, 0.84)',
          color: '#f7f3ea',
          border: `2.5px solid ${selected === 'jump' ? '#5ef2d6' : 'rgba(255,255,255,0.4)'}`,
          touchAction: 'none',
        }}
      >
        <ArrowUp className="w-4 h-4 pointer-events-none" />
        <span className="text-[9px] font-bold leading-none mt-0.5 pointer-events-none">PULAR</span>
      </div>

      {/* Draggable Aim */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Mover botão mira"
        data-testid="edit-aim"
        onPointerDown={(e) => handlePointerDown('aim', e)}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="fixed w-13 h-13 rounded-full flex flex-col items-center justify-center cursor-grab active:cursor-grabbing"
        style={{
          left: `${layout.aim.x}%`,
          top: `${layout.aim.y}%`,
          transform: `translate(-50%, -50%) scale(${layout.aim.scale})`,
          opacity: layout.aim.opacity,
          backgroundColor: 'rgba(16, 23, 31, 0.84)',
          color: '#f7f3ea',
          border: `2.5px solid ${selected === 'aim' ? '#5ef2d6' : 'rgba(255,255,255,0.4)'}`,
          touchAction: 'none',
        }}
      >
        <Eye className="w-4 h-4 pointer-events-none" />
        <span className="text-[9px] font-bold leading-none mt-0.5 pointer-events-none">MIRA</span>
      </div>

      {/* Draggable Swap */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Mover botão trocar arma"
        data-testid="edit-swap"
        onPointerDown={(e) => handlePointerDown('swap', e)}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="fixed w-12 h-12 rounded-full flex flex-col items-center justify-center cursor-grab active:cursor-grabbing"
        style={{
          left: `${layout.swap.x}%`,
          top: `${layout.swap.y}%`,
          transform: `translate(-50%, -50%) scale(${layout.swap.scale})`,
          opacity: layout.swap.opacity,
          backgroundColor: 'rgba(16, 23, 31, 0.84)',
          color: '#f7f3ea',
          border: `2.5px solid ${selected === 'swap' ? '#5ef2d6' : 'rgba(255,255,255,0.4)'}`,
          touchAction: 'none',
        }}
      >
        <ArrowLeftRight className="w-3.5 h-3.5 pointer-events-none" />
        <span className="text-[8px] font-bold leading-none mt-0.5 pointer-events-none">TROCA</span>
      </div>

      {/* Draggable Fire */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Mover botão atirar"
        data-testid="edit-fire"
        onPointerDown={(e) => handlePointerDown('fire', e)}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="fixed w-[76px] h-[76px] rounded-full flex flex-col items-center justify-center cursor-grab active:cursor-grabbing"
        style={{
          left: `${layout.fire.x}%`,
          top: `${layout.fire.y}%`,
          transform: `translate(-50%, -50%) scale(${layout.fire.scale})`,
          opacity: layout.fire.opacity,
          backgroundColor: 'rgba(224, 100, 47, 0.9)',
          color: '#fffaf4',
          border: `2.5px solid ${selected === 'fire' ? '#5ef2d6' : '#f7a278'}`,
          touchAction: 'none',
        }}
      >
        <Crosshair className="w-7 h-7 pointer-events-none" />
        <span className="text-[9.5px] font-extrabold leading-none mt-0.5 pointer-events-none">ATIRAR</span>
      </div>

      {/* Bottom hint */}
      <div
        className="fixed bottom-2 left-1/2 -translate-x-1/2 text-[11px] font-medium px-3 py-1 rounded-sm pointer-events-none whitespace-nowrap"
        style={{ backgroundColor: 'rgba(16, 23, 31, 0.85)', color: '#d9e6ee' }}
      >
        Toque em um botão e arraste para posicionar
      </div>
    </div>
  );
}

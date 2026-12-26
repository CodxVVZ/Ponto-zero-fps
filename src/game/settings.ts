export type GraphicsQuality = 'low' | 'medium' | 'high';

export type ButtonId = 'joystick' | 'fire' | 'reload' | 'jump' | 'aim' | 'swap';

export interface ButtonLayoutItem {
  /** Normalized center X position as percentage of viewport width (5..95) */
  x: number;
  /** Normalized center Y position as percentage of viewport height (12..92) */
  y: number;
  /** Visual scale multiplier (0.65..1.45) */
  scale: number;
  /** Opacity multiplier (0.25..1.0) */
  opacity: number;
}

export type ControlsLayout = Record<ButtonId, ButtonLayoutItem>;

export interface GraphicsPresetSpec {
  label: string;
  dprCap: number;
  shadows: boolean;
  cameraFar: number;
  fogDensity: number;
  desc: string;
}

export const GRAPHICS_PRESETS: Record<GraphicsQuality, GraphicsPresetSpec> = {
  low: {
    label: 'Baixo',
    dprCap: 1.0,
    shadows: false,
    cameraFar: 105,
    fogDensity: 0.017,
    desc: 'Res. 1x · Sem sombras · Visão curta',
  },
  medium: {
    label: 'Médio',
    dprCap: 1.35,
    shadows: true,
    cameraFar: 155,
    fogDensity: 0.012,
    desc: 'Res. 1.35x · Sombras · Visão média',
  },
  high: {
    label: 'Alto',
    dprCap: 2.0,
    shadows: true,
    cameraFar: 220,
    fogDensity: 0.0085,
    desc: 'Res. máx · Sombras suaves · Visão longa',
  },
};

export interface GameSettings {
  sensitivity: number;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
  graphicsQuality: GraphicsQuality;
  showFps: boolean;
  controlsLayout: ControlsLayout;
}

export const DEFAULT_CONTROLS_LAYOUT: ControlsLayout = {
  joystick: { x: 12, y: 78, scale: 1.0, opacity: 0.9 },
  fire: { x: 91, y: 74, scale: 1.0, opacity: 0.95 },
  reload: { x: 80, y: 54, scale: 0.92, opacity: 0.9 },
  jump: { x: 80, y: 78, scale: 0.92, opacity: 0.9 },
  aim: { x: 91, y: 46, scale: 0.95, opacity: 0.9 },
  swap: { x: 71, y: 65, scale: 0.88, opacity: 0.9 },
};

export const DEFAULT_SETTINGS: GameSettings = {
  sensitivity: 1.0,
  masterVolume: 0.85,
  sfxVolume: 0.9,
  musicVolume: 0.32,
  muted: false,
  graphicsQuality: 'medium',
  showFps: true,
  controlsLayout: {
    joystick: { ...DEFAULT_CONTROLS_LAYOUT.joystick },
    fire: { ...DEFAULT_CONTROLS_LAYOUT.fire },
    reload: { ...DEFAULT_CONTROLS_LAYOUT.reload },
    jump: { ...DEFAULT_CONTROLS_LAYOUT.jump },
    aim: { ...DEFAULT_CONTROLS_LAYOUT.aim },
    swap: { ...DEFAULT_CONTROLS_LAYOUT.swap },
  },
};

export function cloneDefaultLayout(): ControlsLayout {
  return {
    joystick: { ...DEFAULT_CONTROLS_LAYOUT.joystick },
    fire: { ...DEFAULT_CONTROLS_LAYOUT.fire },
    reload: { ...DEFAULT_CONTROLS_LAYOUT.reload },
    jump: { ...DEFAULT_CONTROLS_LAYOUT.jump },
    aim: { ...DEFAULT_CONTROLS_LAYOUT.aim },
    swap: { ...DEFAULT_CONTROLS_LAYOUT.swap },
  };
}

export const SETTINGS_STORAGE_KEY = 'ponto_zero_settings_v1';

function clamp(n: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function clampButtonItem(
  raw: Partial<ButtonLayoutItem> | undefined,
  fallback: ButtonLayoutItem,
): ButtonLayoutItem {
  return {
    x: clamp(Number(raw?.x), 6, 94, fallback.x),
    y: clamp(Number(raw?.y), 14, 92, fallback.y),
    scale: clamp(Number(raw?.scale), 0.65, 1.45, fallback.scale),
    opacity: clamp(Number(raw?.opacity), 0.25, 1.0, fallback.opacity),
  };
}

export function sanitizeSettings(raw: unknown): GameSettings {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_SETTINGS,
      controlsLayout: cloneDefaultLayout(),
    };
  }
  const obj = raw as Partial<GameSettings> & { controlsLayout?: Partial<ControlsLayout> };
  const quality: GraphicsQuality =
    obj.graphicsQuality === 'low' || obj.graphicsQuality === 'medium' || obj.graphicsQuality === 'high'
      ? obj.graphicsQuality
      : DEFAULT_SETTINGS.graphicsQuality;

  return {
    sensitivity: clamp(Number(obj.sensitivity), 0.3, 2.5, DEFAULT_SETTINGS.sensitivity),
    masterVolume: clamp(Number(obj.masterVolume), 0, 1, DEFAULT_SETTINGS.masterVolume),
    sfxVolume: clamp(Number(obj.sfxVolume), 0, 1, DEFAULT_SETTINGS.sfxVolume),
    musicVolume: clamp(Number(obj.musicVolume), 0, 1, DEFAULT_SETTINGS.musicVolume),
    muted: typeof obj.muted === 'boolean' ? obj.muted : DEFAULT_SETTINGS.muted,
    graphicsQuality: quality,
    showFps: typeof obj.showFps === 'boolean' ? obj.showFps : DEFAULT_SETTINGS.showFps,
    controlsLayout: {
      joystick: clampButtonItem(obj.controlsLayout?.joystick, DEFAULT_CONTROLS_LAYOUT.joystick),
      fire: clampButtonItem(obj.controlsLayout?.fire, DEFAULT_CONTROLS_LAYOUT.fire),
      reload: clampButtonItem(obj.controlsLayout?.reload, DEFAULT_CONTROLS_LAYOUT.reload),
      jump: clampButtonItem(obj.controlsLayout?.jump, DEFAULT_CONTROLS_LAYOUT.jump),
      aim: clampButtonItem(obj.controlsLayout?.aim, DEFAULT_CONTROLS_LAYOUT.aim),
      swap: clampButtonItem(obj.controlsLayout?.swap, DEFAULT_CONTROLS_LAYOUT.swap),
    },
  };
}

export function loadSettings(): GameSettings {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_SETTINGS, controlsLayout: cloneDefaultLayout() };
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, controlsLayout: cloneDefaultLayout() };
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS, controlsLayout: cloneDefaultLayout() };
  }
}

export function saveSettings(settings: GameSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(sanitizeSettings(settings)));
  } catch {
    // ignore storage quota errors
  }
}

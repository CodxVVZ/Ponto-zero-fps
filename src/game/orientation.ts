/**
 * Pure orientation helpers + robust cross-browser fullscreen/landscape lock.
 */

export function isPortraitViewport(width: number, height: number): boolean {
  if (!Number.isFinite(width) || !Number.isFinite(height)) return false;
  return height > width;
}

export function computeResponsiveFov(width: number, height: number): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || height <= 0) return 72;
  const aspect = width / height;
  if (aspect < 0.8) return 86;
  if (aspect < 1.25) return 78;
  if (aspect > 2.05) return 68;
  return 72;
}

export function readViewportSize(fallbackWidth = 1280, fallbackHeight = 720): {
  width: number;
  height: number;
} {
  if (typeof window === 'undefined') {
    return { width: fallbackWidth, height: fallbackHeight };
  }
  const vv = window.visualViewport;
  const width = Math.max(1, Math.round(vv?.width || window.innerWidth || fallbackWidth));
  const height = Math.max(1, Math.round(vv?.height || window.innerHeight || fallbackHeight));
  return { width, height };
}

type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  mozFullScreenEnabled?: boolean;
  msFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
  mozCancelFullScreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
};

type FullscreenEl = HTMLElement & {
  webkitRequestFullscreen?: (options?: FullscreenOptions) => Promise<void> | void;
  mozRequestFullScreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
};

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: string) => Promise<void>;
};

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDoc;
  return Boolean(
    doc.fullscreenElement ||
      doc.webkitFullscreenElement ||
      doc.mozFullScreenElement ||
      doc.msFullscreenElement,
  );
}

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDoc;
  const root = document.documentElement as FullscreenEl;
  const hasMethod = Boolean(
    typeof root.requestFullscreen === 'function' ||
      typeof root.webkitRequestFullscreen === 'function' ||
      typeof root.mozRequestFullScreen === 'function' ||
      typeof root.msRequestFullscreen === 'function',
  );
  if (!hasMethod) return false;
  const enabledFlag =
    doc.fullscreenEnabled ??
    doc.webkitFullscreenEnabled ??
    doc.mozFullScreenEnabled ??
    doc.msFullscreenEnabled;
  return enabledFlag !== false;
}

export function subscribeFullscreenChange(callback: (active: boolean) => void): () => void {
  if (typeof document === 'undefined') return () => {};
  const handler = () => callback(isFullscreenActive());
  const events = [
    'fullscreenchange',
    'webkitfullscreenchange',
    'mozfullscreenchange',
    'MSFullscreenChange',
  ];
  for (const evt of events) {
    document.addEventListener(evt, handler);
  }
  return () => {
    for (const evt of events) {
      document.removeEventListener(evt, handler);
    }
  };
}

async function tryRequestOnElement(el: FullscreenEl): Promise<boolean> {
  if (typeof el.requestFullscreen === 'function') {
    try {
      await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      if (isFullscreenActive()) return true;
    } catch {
      // Some mobile browsers/WebViews reject options object; retry without options
    }
    try {
      await el.requestFullscreen();
      if (isFullscreenActive()) return true;
    } catch {
      // continue to vendor-prefixed fallbacks
    }
  }

  if (typeof el.webkitRequestFullscreen === 'function') {
    try {
      await el.webkitRequestFullscreen();
      if (isFullscreenActive()) return true;
    } catch {
      // ignore
    }
  }

  if (typeof el.mozRequestFullScreen === 'function') {
    try {
      await el.mozRequestFullScreen();
      if (isFullscreenActive()) return true;
    } catch {
      // ignore
    }
  }

  if (typeof el.msRequestFullscreen === 'function') {
    try {
      await el.msRequestFullscreen();
      if (isFullscreenActive()) return true;
    } catch {
      // ignore
    }
  }

  return isFullscreenActive();
}

export type FullscreenFailureReason = 'unsupported' | 'blocked' | null;

/**
 * Attempts fullscreen and landscape orientation lock without throwing if the
 * browser/platform/iframe blocks either API (e.g. iOS Safari or preview iframe).
 */
export async function requestLandscapeFullscreen(target?: HTMLElement | null): Promise<{
  fullscreen: boolean;
  locked: boolean;
  reason: FullscreenFailureReason;
}> {
  let fullscreen = isFullscreenActive();
  let locked = false;
  let reason: FullscreenFailureReason = null;

  if (!fullscreen && typeof document !== 'undefined') {
    if (!isFullscreenSupported()) {
      reason = 'unsupported';
    } else {
      const candidates: FullscreenEl[] = [];
      if (target) candidates.push(target as FullscreenEl);
      const docEl = document.documentElement as FullscreenEl;
      if (!candidates.includes(docEl)) candidates.push(docEl);
      const body = document.body as FullscreenEl | null;
      if (body && !candidates.includes(body)) candidates.push(body);

      for (const el of candidates) {
        const ok = await tryRequestOnElement(el);
        if (ok) {
          fullscreen = true;
          break;
        }
      }

      if (!fullscreen) {
        reason = 'blocked';
      }
    }
  }

  if (typeof screen !== 'undefined' && screen.orientation) {
    try {
      const orientation = screen.orientation as LockableOrientation;
      if (typeof orientation.lock === 'function') {
        await orientation.lock('landscape');
        locked = true;
      }
    } catch {
      // Browser denied orientation lock (common on iOS Safari / desktop)
    }
  }

  return { fullscreen, locked, reason };
}

export async function exitFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined' || !isFullscreenActive()) return false;
  const doc = document as FullscreenDoc;
  try {
    if (typeof doc.exitFullscreen === 'function') {
      await doc.exitFullscreen();
    } else if (typeof doc.webkitExitFullscreen === 'function') {
      await doc.webkitExitFullscreen();
    } else if (typeof doc.mozCancelFullScreen === 'function') {
      await doc.mozCancelFullScreen();
    } else if (typeof doc.msExitFullscreen === 'function') {
      await doc.msExitFullscreen();
    }
  } catch {
    // ignore exit failure
  }
  return !isFullscreenActive();
}

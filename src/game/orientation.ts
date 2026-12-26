/**
 * Pure orientation helpers + safe fullscreen/landscape lock request.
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
};

type FullscreenEl = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: string) => Promise<void>;
};

/**
 * Attempts fullscreen and landscape orientation lock without throwing if the
 * browser/platform/iframe blocks either API (e.g. iOS Safari or desktop).
 */
export async function requestLandscapeFullscreen(): Promise<{
  fullscreen: boolean;
  locked: boolean;
}> {
  let fullscreen = false;
  let locked = false;

  if (typeof document !== 'undefined') {
    const doc = document as FullscreenDoc;
    const root = document.documentElement as FullscreenEl;
    try {
      const alreadyFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      if (alreadyFs) {
        fullscreen = true;
      } else if (typeof root.requestFullscreen === 'function') {
        await root.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        fullscreen = true;
      } else if (typeof root.webkitRequestFullscreen === 'function') {
        await root.webkitRequestFullscreen();
        fullscreen = true;
      }
    } catch {
      // Browser denied fullscreen (common in iframes or non-gesture calls)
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

  return { fullscreen, locked };
}

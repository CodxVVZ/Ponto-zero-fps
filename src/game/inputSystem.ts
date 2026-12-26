export interface FrameInput {
  /** Local-space horizontal wish (-1 left, +1 right) */
  moveX: number;
  /** Local-space forward wish (+1 forward, -1 backward) */
  moveForward: number;
  lookDeltaX: number;
  lookDeltaY: number;
  fireHeld: boolean;
  fireJustPressed: boolean;
  jumpJustPressed: boolean;
  reloadJustPressed: boolean;
}

/**
 * Unified input hub combining mobile touch controls (virtual joystick, right-half
 * drag aim, action buttons) with desktop keyboard/mouse fallback.
 */
export class InputSystem {
  private keys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchFireHeld = false;
  private mouseFireHeld = false;

  private pendingLookX = 0;
  private pendingLookY = 0;
  private queuedJump = false;
  private queuedReload = false;
  private queuedFire = false;

  private mouseDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private pointerLocked = false;
  private canvasEl: HTMLElement | null = null;

  public onPauseToggle?: () => void;
  public onMuteToggle?: () => void;
  public onQuickRestart?: () => void;
  public onSwapWeapon?: () => void;
  public onSelectSlot?: (slot: 'primary' | 'secondary') => void;
  public onToggleZoom?: () => void;
  public onPointerLockChange?: (locked: boolean) => void;
  public onFirstInteract?: () => void;
  public isPlayingQuery?: () => boolean;

  private readonly handleKeyDown = (e: KeyboardEvent) => {
    this.onFirstInteract?.();
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (!e.repeat) this.onPauseToggle?.();
      return;
    }
    if (code === 'KeyM' && !e.repeat) {
      this.onMuteToggle?.();
      return;
    }

    if (!this.isPlayingQuery?.()) return;

    if (code === 'Space' && !e.repeat) {
      this.queuedJump = true;
    } else if (code === 'KeyR' && !e.repeat) {
      this.queuedReload = true;
    } else if ((code === 'KeyF' || code === 'KeyJ') && !e.repeat) {
      this.queuedFire = true;
    } else if (code === 'KeyQ' && !e.repeat) {
      this.onSwapWeapon?.();
    } else if (code === 'Digit1' && !e.repeat) {
      this.onSelectSlot?.('primary');
    } else if (code === 'Digit2' && !e.repeat) {
      this.onSelectSlot?.('secondary');
    } else if ((code === 'KeyE' || code === 'KeyZ') && !e.repeat) {
      this.onToggleZoom?.();
    }
    this.keys.add(code);
  };

  private readonly handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private readonly handleBlur = () => {
    this.clearAll();
  };

  private readonly handleVisibility = () => {
    if (document.hidden) this.clearAll();
  };

  private readonly handlePointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.canvasEl && !!this.canvasEl;
    this.onPointerLockChange?.(this.pointerLocked);
  };

  private readonly handleMouseMove = (e: MouseEvent) => {
    if (!this.isPlayingQuery?.()) return;
    if (this.pointerLocked) {
      this.pendingLookX += e.movementX * 0.0024;
      this.pendingLookY += e.movementY * 0.0024;
    } else if (this.mouseDragging) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.pendingLookX += dx * 0.0042;
      this.pendingLookY += dy * 0.0042;
    }
  };

  private readonly handleMouseDown = (e: MouseEvent) => {
    this.onFirstInteract?.();
    if (!this.isPlayingQuery?.()) return;
    if (e.button === 0) {
      this.mouseFireHeld = true;
      this.queuedFire = true;
      this.mouseDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    } else if (e.button === 2) {
      this.onToggleZoom?.();
      this.mouseDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }
  };

  private readonly handleMouseUp = () => {
    this.mouseFireHeld = false;
    this.mouseDragging = false;
  };

  public attach(canvasContainer: HTMLElement): void {
    this.canvasEl = canvasContainer;
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    canvasContainer.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
  }

  public detach(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    this.canvasEl?.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvasEl = null;
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
  }

  public addTouchLook(dxPx: number, dyPx: number, sensitivity: number): void {
    this.pendingLookX += dxPx * sensitivity;
    this.pendingLookY += dyPx * sensitivity;
  }

  public setTouchFire(held: boolean): void {
    if (held && !this.touchFireHeld) {
      this.queuedFire = true;
    }
    this.touchFireHeld = held;
  }

  public triggerJump(): void {
    this.queuedJump = true;
  }

  public triggerReload(): void {
    this.queuedReload = true;
  }

  public clearAll(): void {
    this.keys.clear();
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchFireHeld = false;
    this.mouseFireHeld = false;
    this.mouseDragging = false;
    this.pendingLookX = 0;
    this.pendingLookY = 0;
    this.queuedJump = false;
    this.queuedReload = false;
    this.queuedFire = false;
  }

  public consume(): FrameInput {
    let keyX = 0;
    let keyFwd = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) keyX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) keyX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) keyFwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) keyFwd -= 1;

    const moveX = Math.max(-1, Math.min(1, keyX + this.touchMoveX));
    // Joystick Y up is negative in DOM -> invert for forward
    const moveForward = Math.max(-1, Math.min(1, keyFwd - this.touchMoveY));

    const out: FrameInput = {
      moveX,
      moveForward,
      lookDeltaX: this.pendingLookX,
      lookDeltaY: this.pendingLookY,
      fireHeld: this.touchFireHeld || this.mouseFireHeld || this.keys.has('KeyF') || this.keys.has('KeyJ'),
      fireJustPressed: this.queuedFire,
      jumpJustPressed: this.queuedJump,
      reloadJustPressed: this.queuedReload,
    };

    this.pendingLookX = 0;
    this.pendingLookY = 0;
    this.queuedJump = false;
    this.queuedReload = false;
    this.queuedFire = false;
    return out;
  }
}

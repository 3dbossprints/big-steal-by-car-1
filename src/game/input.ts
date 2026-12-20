import { clamp } from './constants';

export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  private buttons = new Set<number>();
  private buttonsPressed = new Set<number>();
  mouseDX = 0;
  mouseDY = 0;
  wheel = 0;
  locked = false;
  private dragging = false;
  onEscape: (() => void) | null = null;
  onLockLost: (() => void) | null = null;
  onKey: ((code: string) => void) | null = null;
  private canvas: HTMLCanvasElement;
  private handlers: { target: EventTarget; type: string; fn: EventListener }[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.on(window, 'keydown', (e) => this.keyDown(e as KeyboardEvent));
    this.on(window, 'keyup', (e) => this.keyUp(e as KeyboardEvent));
    this.on(window, 'blur', () => {
      this.down.clear();
      this.buttons.clear();
    });
    this.on(window, 'mousemove', (e) => this.mouseMove(e as MouseEvent));
    this.on(canvas, 'mousedown', (e) => {
      const me = e as MouseEvent;
      if (me.button === 0) this.dragging = true;
      if (!this.buttons.has(me.button)) this.buttonsPressed.add(me.button);
      this.buttons.add(me.button);
    });
    this.on(window, 'mouseup', (e) => {
      const me = e as MouseEvent;
      if (me.button === 0) this.dragging = false;
      this.buttons.delete(me.button);
    });
    this.on(canvas, 'contextmenu', (e) => e.preventDefault());
    this.on(canvas, 'wheel', (e) => {
      const we = e as WheelEvent;
      we.preventDefault();
      this.wheel += Math.sign(we.deltaY);
    });
    this.on(document, 'pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === this.canvas;
      if (was && !this.locked) {
        this.dragging = false;
        this.buttons.clear();
        this.onLockLost?.();
      }
    });
  }

  private on(target: EventTarget, type: string, fn: (e: Event) => void) {
    const l = fn as EventListener;
    target.addEventListener(type, l);
    this.handlers.push({ target, type, fn: l });
  }

  private keyDown(e: KeyboardEvent) {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.code === 'Escape') {
      this.onEscape?.();
      return;
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    if (!this.down.has(e.code)) this.pressed.add(e.code);
    this.down.add(e.code);
    this.onKey?.(e.code);
  }

  private keyUp(e: KeyboardEvent) {
    this.down.delete(e.code);
  }

  private mouseMove(e: MouseEvent) {
    if (this.locked || this.dragging) {
      this.mouseDX += e.movementX || 0;
      this.mouseDY += e.movementY || 0;
    }
  }

  isDown(code: string): boolean {
    return this.down.has(code);
  }

  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  mouseDown(button: number): boolean {
    return this.buttons.has(button);
  }

  mouseWasPressed(button: number): boolean {
    return this.buttonsPressed.has(button);
  }

  /** Call at the end of each frame. */
  endFrame() {
    this.pressed.clear();
    this.buttonsPressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
  }

  axis(neg: string[], pos: string[]): number {
    let v = 0;
    for (const k of neg) if (this.down.has(k)) v -= 1;
    for (const k of pos) if (this.down.has(k)) v += 1;
    return clamp(v, -1, 1);
  }

  requestLock() {
    try {
      const p = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (p && typeof p.catch === 'function') p.catch(() => undefined);
    } catch {
      /* pointer lock not available (headless or blocked) */
    }
  }

  exitLock() {
    try {
      if (document.pointerLockElement === this.canvas) document.exitPointerLock?.();
    } catch {
      /* ignore */
    }
  }

  dispose() {
    for (const h of this.handlers) h.target.removeEventListener(h.type, h.fn);
    this.handlers = [];
  }
}

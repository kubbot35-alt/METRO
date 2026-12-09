export interface IPointerLockController {
  exitPointerLock(): void;
  isPointerLocked(): boolean;
}

export function isPointerLocked(): boolean {
  if (typeof document === 'undefined') return false;
  return Boolean(document.pointerLockElement);
}

export function safeExitPointerLock(): void {
  if (typeof document === 'undefined') return;
  if (!document.pointerLockElement || typeof document.exitPointerLock !== 'function') return;
  try {
    const maybePromise = document.exitPointerLock() as unknown as Promise<void> | undefined;
    if (maybePromise && typeof maybePromise.catch === 'function') {
      maybePromise.catch(() => {
        // Ignore browser rejection when pointer lock already released.
      });
    }
  } catch {
    // Ignore synchronous pointer lock release errors in restricted frames.
  }
}

export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (isEditableElement(target)) return true;
  if (typeof document !== 'undefined' && isEditableElement(document.activeElement)) return true;
  return false;
}

function isEditableElement(node: EventTarget | null): boolean {
  if (!node || typeof node !== 'object') return false;
  const el = node as { tagName?: unknown; isContentEditable?: unknown; getAttribute?: (name: string) => string | null };
  if (el.isContentEditable === true) return true;
  if (typeof el.tagName === 'string') {
    const tag = el.tagName.toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  }
  if (typeof el.getAttribute === 'function') {
    const role = el.getAttribute('role');
    if (role === 'textbox' || role === 'searchbox' || role === 'combobox') return true;
  }
  return false;
}

export function isModalOrUiOverlayTarget(
  eventTarget: EventTarget | null,
  canvasElement: HTMLCanvasElement | null,
): boolean {
  if (typeof document !== 'undefined' && document.body?.dataset?.modalOpen === '1') return true;
  if (canvasElement && eventTarget && eventTarget !== canvasElement) return true;
  return false;
}

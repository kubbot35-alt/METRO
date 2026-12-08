export type KeyBindingActionId =
  | 'throttleUp'
  | 'throttleDown'
  | 'serviceBrake'
  | 'emergencyBrake'
  | 'doorLeft'
  | 'doorRight'
  | 'czuwak'
  | 'sander'
  | 'radio'
  | 'camera'
  | 'headlights'
  | 'wipers'
  | 'horn';

export type IKeyBindingsMap = Readonly<Record<KeyBindingActionId, string>>;

export interface IKeyBindingSpec {
  readonly id: KeyBindingActionId;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly category: 'driving' | 'doors_safety' | 'cab';
}

export const KEY_BINDINGS_STORAGE_KEY = 'warsaw_metro_key_bindings_v1';

export const DEFAULT_KEY_BINDINGS: IKeyBindingsMap = {
  throttleUp: 'KeyW',
  throttleDown: 'KeyS',
  serviceBrake: 'Space',
  emergencyBrake: 'KeyB',
  doorLeft: 'KeyQ',
  doorRight: 'KeyE',
  czuwak: 'KeyC',
  sander: 'KeyP',
  radio: 'KeyR',
  camera: 'KeyV',
  headlights: 'KeyL',
  wipers: 'KeyX',
  horn: 'KeyH',
};

export const KEY_BINDING_SPECS: readonly IKeyBindingSpec[] = [
  { id: 'throttleUp', labelPl: 'Nastawnik: Więcej mocy', labelEn: 'Throttle: Power Up', category: 'driving' },
  { id: 'throttleDown', labelPl: 'Nastawnik: Mniej mocy / Hamuj', labelEn: 'Throttle: Power Down', category: 'driving' },
  { id: 'serviceBrake', labelPl: 'Hamulec roboczy', labelEn: 'Service Brake', category: 'driving' },
  { id: 'emergencyBrake', labelPl: 'Hamulec awaryjny (Nagły)', labelEn: 'Emergency Brake', category: 'driving' },
  { id: 'sander', labelPl: 'Piasecznica (przyczepność)', labelEn: 'Sander (Adhesion)', category: 'driving' },
  { id: 'doorLeft', labelPl: 'Drzwi lewe (otwórz/zamknij)', labelEn: 'Left Doors Toggle', category: 'doors_safety' },
  { id: 'doorRight', labelPl: 'Drzwi prawe (otwórz/zamknij)', labelEn: 'Right Doors Toggle', category: 'doors_safety' },
  { id: 'czuwak', labelPl: 'Czuwak CA/SHP / Tryb Pieszy', labelEn: 'CA/SHP Vigilance / Walk', category: 'doors_safety' },
  { id: 'radio', labelPl: 'Radio Dyspozytora', labelEn: 'Dispatcher Radio', category: 'doors_safety' },
  { id: 'camera', labelPl: 'Zmiana kamery', labelEn: 'Cycle Camera View', category: 'cab' },
  { id: 'headlights', labelPl: 'Reflektory czołowe', labelEn: 'Headlights Mode', category: 'cab' },
  { id: 'wipers', labelPl: 'Wycieraczki szyby', labelEn: 'Windshield Wipers', category: 'cab' },
  { id: 'horn', labelPl: 'Klakson Rp1 Baczność', labelEn: 'Rp1 Warning Horn', category: 'cab' },
];

export interface IKeyBindingsService {
  load(): IKeyBindingsMap;
  save(bindings: IKeyBindingsMap): IKeyBindingsMap;
  reset(): IKeyBindingsMap;
}

export function sanitizeKeyBindings(raw: unknown): IKeyBindingsMap {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_KEY_BINDINGS };
  }
  const obj = raw as Record<string, unknown>;
  const next: Record<KeyBindingActionId, string> = { ...DEFAULT_KEY_BINDINGS };
  for (const spec of KEY_BINDING_SPECS) {
    const val = obj[spec.id];
    if (typeof val === 'string' && val.trim().length > 0 && val.length <= 24) {
      next[spec.id] = val.trim();
    }
  }
  return next;
}

export function detectKeyConflict(
  bindings: IKeyBindingsMap,
  targetAction: KeyBindingActionId,
  candidateCode: string,
): KeyBindingActionId | null {
  for (const spec of KEY_BINDING_SPECS) {
    if (spec.id !== targetAction && bindings[spec.id] === candidateCode) {
      return spec.id;
    }
  }
  return null;
}

export function applyKeyRebind(
  bindings: IKeyBindingsMap,
  action: KeyBindingActionId,
  nextCode: string,
): { readonly bindings: IKeyBindingsMap; readonly swappedWith: KeyBindingActionId | null } {
  const conflict = detectKeyConflict(bindings, action, nextCode);
  const prevCode = bindings[action];
  const updated: Record<KeyBindingActionId, string> = { ...bindings, [action]: nextCode };
  if (conflict) {
    updated[conflict] = prevCode;
  }
  return { bindings: updated, swappedWith: conflict };
}

export function formatKeyCodeLabel(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return 'SPACE';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'CTRL';
  return code.toUpperCase();
}

export class KeyBindingsService implements IKeyBindingsService {
  public constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null = resolveStorage()) {}

  public load(): IKeyBindingsMap {
    if (!this.storage) return { ...DEFAULT_KEY_BINDINGS };
    try {
      const raw = this.storage.getItem(KEY_BINDINGS_STORAGE_KEY);
      return raw ? sanitizeKeyBindings(JSON.parse(raw)) : { ...DEFAULT_KEY_BINDINGS };
    } catch {
      return { ...DEFAULT_KEY_BINDINGS };
    }
  }

  public save(bindings: IKeyBindingsMap): IKeyBindingsMap {
    const clean = sanitizeKeyBindings(bindings);
    if (this.storage) {
      try {
        this.storage.setItem(KEY_BINDINGS_STORAGE_KEY, JSON.stringify(clean));
      } catch {
        // ignore storage quota errors
      }
    }
    return clean;
  }

  public reset(): IKeyBindingsMap {
    return this.save(DEFAULT_KEY_BINDINGS);
  }
}

function resolveStorage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

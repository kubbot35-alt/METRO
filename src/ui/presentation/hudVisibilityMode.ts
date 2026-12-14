import type { HudVisibilityMode, LanguageId } from '../../engine/types';

export interface IHudVisibilityOption {
  readonly id: HudVisibilityMode;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly descPl: string;
  readonly descEn: string;
}

export const HUD_VISIBILITY_MODES: readonly IHudVisibilityOption[] = [
  {
    id: 'full',
    labelPl: 'Pełny HUD',
    labelEn: 'Full HUD',
    descPl: 'Wszystkie wskaźniki w narożnikach i pasek stacji u góry.',
    descEn: 'All corner indicators and top station progress bar.',
  },
  {
    id: 'minimal',
    labelPl: 'Minimalny',
    labelEn: 'Minimal',
    descPl: 'Tylko prędkość, limit SOP-2 i odległość do stacji / W4.',
    descEn: 'Only speed, SOP-2 limit, and next station / W4 distance.',
  },
  {
    id: 'clean',
    labelPl: 'Czysta Kabina',
    labelEn: 'Clean Cab',
    descPl: '100% widoku 3D bez nakładek 2D — realizm zegarów w kabinie.',
    descEn: '100% 3D cab view with zero 2D overlays for maximum immersion.',
  },
];

const HUD_CYCLE_ORDER: readonly HudVisibilityMode[] = ['full', 'minimal', 'clean'];

export function cycleHudVisibilityMode(current: HudVisibilityMode): HudVisibilityMode {
  const idx = HUD_CYCLE_ORDER.indexOf(current);
  return HUD_CYCLE_ORDER[(idx + 1) % HUD_CYCLE_ORDER.length];
}

export function getHudModeToastLabel(mode: HudVisibilityMode, lang: LanguageId): string {
  const opt = HUD_VISIBILITY_MODES.find((item) => item.id === mode) ?? HUD_VISIBILITY_MODES[0];
  if (mode === 'clean') {
    return lang === 'en'
      ? `${opt.labelEn} — press [H] or [F1] to restore HUD`
      : `${opt.labelPl} — naciśnij [H] lub [F1], aby przywrócić HUD`;
  }
  return lang === 'en' ? `HUD: ${opt.labelEn} [H / F1]` : `HUD: ${opt.labelPl} [H / F1]`;
}

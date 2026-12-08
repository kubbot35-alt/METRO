import type { TimeOfDayId } from './types';

export interface ISkylightDaylightState {
  readonly isDaylight: boolean;
  readonly beamOpacity: number;
  readonly glassTintHex: number;
  readonly glassEmissiveHex: number;
  readonly glassEmissiveIntensity: number;
}

export const M1_NORTH_SKYLIGHT_PALETTES: Readonly<Record<string, {
  readonly primaryHex: number;
  readonly secondaryHex: number;
  readonly supergraphicBgCss: string;
  readonly supergraphicAccentCss: string;
  readonly ceilingPanelHex: number;
}>> = {
  słodowiec: {
    primaryHex: 0xd97706, secondaryHex: 0xfef3c7,
    supergraphicBgCss: '#78350f', supergraphicAccentCss: '#fbbf24', ceilingPanelHex: 0xd97706,
  },
  'stare bielany': {
    primaryHex: 0xea580c, secondaryHex: 0xffedd5,
    supergraphicBgCss: '#7c2d12', supergraphicAccentCss: '#fb923c', ceilingPanelHex: 0xea580c,
  },
  wawrzyszew: {
    primaryHex: 0xb45309, secondaryHex: 0xfde68a,
    supergraphicBgCss: '#713f12', supergraphicAccentCss: '#f59e0b', ceilingPanelHex: 0xb45309,
  },
  młociny: {
    primaryHex: 0x2563eb, secondaryHex: 0xe0f2fe,
    supergraphicBgCss: '#1e3a8a', supergraphicAccentCss: '#38bdf8', ceilingPanelHex: 0x3b82f6,
  },
};

export const M2_EAST_MODERN_PALETTES: Readonly<Record<string, {
  readonly primaryHex: number;
  readonly secondaryHex: number;
  readonly supergraphicBgCss: string;
  readonly supergraphicTextCss: string;
  readonly supergraphicAccentCss: string;
  readonly ceilingPanelHex: number;
}>> = {
  trocka: {
    primaryHex: 0x3b82f6, secondaryHex: 0x1e3a8a,
    supergraphicBgCss: '#1e3a8a', supergraphicTextCss: '#eff6ff',
    supergraphicAccentCss: '#60a5fa', ceilingPanelHex: 0x1e293b,
  },
  zacisze: {
    primaryHex: 0x10b981, secondaryHex: 0x065f46,
    supergraphicBgCss: '#065f46', supergraphicTextCss: '#ecfdf5',
    supergraphicAccentCss: '#34d399', ceilingPanelHex: 0x1e293b,
  },
  kondratowicza: {
    primaryHex: 0x60a5fa, secondaryHex: 0x1d4ed8,
    supergraphicBgCss: '#1e40af', supergraphicTextCss: '#f0f9ff',
    supergraphicAccentCss: '#93c5fd', ceilingPanelHex: 0x334155,
  },
  bródno: {
    primaryHex: 0xe2e8f0, secondaryHex: 0x475569,
    supergraphicBgCss: '#cbd5e1', supergraphicTextCss: '#0f172a',
    supergraphicAccentCss: '#38bdf8', ceilingPanelHex: 0x334155,
  },
};

export const M2_WEST_KAROLIN_PALETTES: Readonly<Record<string, {
  readonly primaryHex: number;
  readonly secondaryHex: number;
  readonly supergraphicBgCss: string;
  readonly supergraphicTextCss: string;
  readonly supergraphicAccentCss: string;
  readonly ceilingPanelHex: number;
}>> = {
  lazurowa: {
    primaryHex: 0x38bdf8, secondaryHex: 0x0284c7,
    supergraphicBgCss: '#0f172a', supergraphicTextCss: '#f0f9ff',
    supergraphicAccentCss: '#38bdf8', ceilingPanelHex: 0x1e293b,
  },
  chrzanów: {
    primaryHex: 0xf59e0b, secondaryHex: 0xb45309,
    supergraphicBgCss: '#1e293b', supergraphicTextCss: '#fffbeb',
    supergraphicAccentCss: '#fbbf24', ceilingPanelHex: 0x334155,
  },
  karolin: {
    primaryHex: 0x10b981, secondaryHex: 0x047857,
    supergraphicBgCss: '#064e3b', supergraphicTextCss: '#ecfdf5',
    supergraphicAccentCss: '#34d399', ceilingPanelHex: 0x0f172a,
  },
};

export const M3_GOCLAW_FUTURISTIC_PALETTES: Readonly<Record<string, {
  readonly primaryHex: number;
  readonly secondaryHex: number;
  readonly supergraphicBgCss: string;
  readonly supergraphicTextCss: string;
  readonly supergraphicAccentCss: string;
  readonly ceilingPanelHex: number;
}>> = {
  'stadion narodowy': {
    primaryHex: 0x10b981, secondaryHex: 0x059669,
    supergraphicBgCss: '#064e3b', supergraphicTextCss: '#ecfdf5',
    supergraphicAccentCss: '#34d399', ceilingPanelHex: 0x0f172a,
  },
  'dworzec wschodni': {
    primaryHex: 0x14b8a6, secondaryHex: 0x0d9488,
    supergraphicBgCss: '#134e4a', supergraphicTextCss: '#f0fdfa',
    supergraphicAccentCss: '#2dd4bf', ceilingPanelHex: 0x1e293b,
  },
  mińska: {
    primaryHex: 0x06b6d4, secondaryHex: 0x0284c7,
    supergraphicBgCss: '#0f172a', supergraphicTextCss: '#ecfeff',
    supergraphicAccentCss: '#22d3ee', ceilingPanelHex: 0x1e293b,
  },
  'rondo wiatraczna': {
    primaryHex: 0x10b981, secondaryHex: 0x047857,
    supergraphicBgCss: '#065f46', supergraphicTextCss: '#ecfdf5',
    supergraphicAccentCss: '#6ee7b7', ceilingPanelHex: 0x0f172a,
  },
  ostrobramska: {
    primaryHex: 0x2dd4bf, secondaryHex: 0x0f766e,
    supergraphicBgCss: '#115e59', supergraphicTextCss: '#f0fdfa',
    supergraphicAccentCss: '#5eead4', ceilingPanelHex: 0x1e293b,
  },
  'jana nowaka-jeziorańskiego': {
    primaryHex: 0x34d399, secondaryHex: 0x059669,
    supergraphicBgCss: '#064e3b', supergraphicTextCss: '#ecfdf5',
    supergraphicAccentCss: '#a7f3d0', ceilingPanelHex: 0x1e293b,
  },
  gocław: {
    primaryHex: 0x10b981, secondaryHex: 0x065f46,
    supergraphicBgCss: '#022c22', supergraphicTextCss: '#ecfdf5',
    supergraphicAccentCss: '#34d399', ceilingPanelHex: 0x0f172a,
  },
};

export function computeSkylightDaylightState(
  clockSec: number,
  nightServiceActive: boolean,
  timeOfDayId?: TimeOfDayId,
  dynamicTimeActive = false,
): ISkylightDaylightState {
  const normSec = ((clockSec % 86400) + 86400) % 86400;
  const hour = normSec / 3600;
  const isNight = dynamicTimeActive
    ? hour >= 19.6 || hour < 5.6
    : nightServiceActive || timeOfDayId === 'night_service' || timeOfDayId === 'evening' || hour >= 19.2 || hour < 6.0;
  if (isNight) {
    return { isDaylight: false, beamOpacity: 0.02, glassTintHex: 0x0a1428, glassEmissiveHex: 0x1e3a8a, glassEmissiveIntensity: 0.25 };
  }
  const solarDay = Math.max(0, Math.min(1, Math.sin(((hour - 5.6) / 14.0) * Math.PI)));
  const isWarmSun = dynamicTimeActive ? hour < 8.6 || hour >= 16.4 : timeOfDayId === 'rush' || timeOfDayId === 'sunset' || hour < 8.5 || hour >= 16.5;
  return {
    isDaylight: true,
    beamOpacity: Number((0.04 + solarDay * (isWarmSun ? 0.14 : 0.17)).toFixed(3)),
    glassTintHex: isWarmSun ? 0xfef3c7 : 0xe0f2fe,
    glassEmissiveHex: isWarmSun ? 0xfbbf24 : 0xbae6fd,
    glassEmissiveIntensity: Number((0.45 + solarDay * (isWarmSun ? 0.9 : 1.15)).toFixed(2)),
  };
}

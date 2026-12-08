import {
  M1_NORTH_SKYLIGHT_PALETTES,
  M2_EAST_MODERN_PALETTES,
  M2_WEST_KAROLIN_PALETTES,
  M3_GOCLAW_FUTURISTIC_PALETTES,
  computeSkylightDaylightState,
  type ISkylightDaylightState,
} from './stationWave2Palettes';

export { computeSkylightDaylightState, type ISkylightDaylightState };

export type StationSignatureKind =
  | 'standard'
  | 'plac_wilsona'
  | 'centrum'
  | 'stadion_narodowy'
  | 'm2_central'
  | 'm1_north_skylight'
  | 'm2_east_modern'
  | 'm2_west_karolin'
  | 'm3_goclaw_futuristic';

export interface IStationSignatureSpec {
  readonly kind: StationSignatureKind;
  readonly stationName: string;
  readonly hallHeightBoostM: number;
  readonly primaryHex: number;
  readonly secondaryHex: number;
  readonly supergraphicBgCss: string;
  readonly supergraphicTextCss: string;
  readonly supergraphicAccentCss: string;
  readonly ceilingPanelHex: number;
  readonly hasInterchangeM1M2Signs: boolean;
}

export interface IWilsonaDomePalette {
  readonly coreHex: number;
  readonly rimHex: number;
  readonly emissiveIntensity: number;
}

const M2_CENTRAL_PALETTES: Readonly<
  Record<
    string,
    Omit<
      IStationSignatureSpec,
      'kind' | 'stationName' | 'hallHeightBoostM' | 'hasInterchangeM1M2Signs'
    >
  >
> = {
  'rondo onz': {
    primaryHex: 0xe2e8f0,
    secondaryHex: 0x334155,
    supergraphicBgCss: '#cbd5e1',
    supergraphicTextCss: '#0f172a',
    supergraphicAccentCss: '#38bdf8',
    ceilingPanelHex: 0x94a3b8,
  },
  świętokrzyska: {
    primaryHex: 0xfacc15,
    secondaryHex: 0xca8a04,
    supergraphicBgCss: '#eab308',
    supergraphicTextCss: '#1e1b4b',
    supergraphicAccentCss: '#fef08a',
    ceilingPanelHex: 0xfacc15,
  },
  'nowy świat-uniwersytet': {
    primaryHex: 0x8b5cf6,
    secondaryHex: 0x4c1d95,
    supergraphicBgCss: '#6d28d9',
    supergraphicTextCss: '#f5f3ff',
    supergraphicAccentCss: '#f472b6',
    ceilingPanelHex: 0x8b5cf6,
  },
  'centrum nauki kopernik': {
    primaryHex: 0x10b981,
    secondaryHex: 0x065f46,
    supergraphicBgCss: '#059669',
    supergraphicTextCss: '#ecfdf5',
    supergraphicAccentCss: '#38bdf8',
    ceilingPanelHex: 0x34d399,
  },
};

function normalizeStationKey(name: string): string {
  return name.trim().toLowerCase();
}

function resolveSecondarySignatureSpec(
  key: string,
  stationName: string,
  isM2: boolean,
  isM3: boolean,
  isInterchange: boolean,
  fallbackAccentHex: number,
): IStationSignatureSpec {
  const m3Entry = M3_GOCLAW_FUTURISTIC_PALETTES[key];
  if (m3Entry && (isM3 || key !== 'stadion narodowy')) {
    return {
      kind: 'm3_goclaw_futuristic',
      stationName,
      hallHeightBoostM: 1.35,
      ...m3Entry,
      hasInterchangeM1M2Signs: key === 'stadion narodowy',
    };
  }
  const northM1 = M1_NORTH_SKYLIGHT_PALETTES[key];
  if (northM1) {
    return {
      kind: 'm1_north_skylight',
      stationName,
      hallHeightBoostM: 2.1,
      ...northM1,
      supergraphicTextCss: '#f8fafc',
      hasInterchangeM1M2Signs: false,
    };
  }
  const eastM2 = M2_EAST_MODERN_PALETTES[key];
  if (eastM2) {
    return {
      kind: 'm2_east_modern',
      stationName,
      hallHeightBoostM: 0.7,
      ...eastM2,
      hasInterchangeM1M2Signs: false,
    };
  }
  const westM2 = M2_WEST_KAROLIN_PALETTES[key];
  if (westM2) {
    return {
      kind: 'm2_west_karolin',
      stationName,
      hallHeightBoostM: 1.1,
      ...westM2,
      hasInterchangeM1M2Signs: false,
    };
  }
  const m2Entry = M2_CENTRAL_PALETTES[key];
  if (m2Entry && (isM2 || !isInterchange)) {
    return {
      kind: 'm2_central',
      stationName,
      hallHeightBoostM: 0.4,
      ...m2Entry,
      hasInterchangeM1M2Signs: isInterchange,
    };
  }
  return {
    kind: 'standard',
    stationName,
    hallHeightBoostM: 0,
    primaryHex: fallbackAccentHex,
    secondaryHex: 0x334155,
    supergraphicBgCss: '#1e293b',
    supergraphicTextCss: '#f8fafc',
    supergraphicAccentCss: '#38bdf8',
    ceilingPanelHex: fallbackAccentHex,
    hasInterchangeM1M2Signs: isInterchange,
  };
}

export function resolveStationSignatureSpec(
  stationName: string,
  lineId: string,
  fallbackAccentHex = 0x2563eb,
): IStationSignatureSpec {
  const key = normalizeStationKey(stationName);
  const upperLine = lineId.toUpperCase();
  const isM2 = upperLine.includes('M2');
  const isM3 = upperLine === 'M3' || upperLine.includes('M3');
  const isInterchange = key === 'świętokrzyska' || key === 'stadion narodowy';
  if (key === 'plac wilsona') {
    return {
      kind: 'plac_wilsona',
      stationName,
      hallHeightBoostM: 1.4,
      primaryHex: 0xf59e0b,
      secondaryHex: 0x4f46e5,
      supergraphicBgCss: '#1e293b',
      supergraphicTextCss: '#f8fafc',
      supergraphicAccentCss: '#38bdf8',
      ceilingPanelHex: 0x475569,
      hasInterchangeM1M2Signs: false,
    };
  }
  if (key === 'centrum') {
    return {
      kind: 'centrum',
      stationName,
      hallHeightBoostM: 2.3,
      primaryHex: 0x3b82f6,
      secondaryHex: 0x94a3b8,
      supergraphicBgCss: '#1e3a8a',
      supergraphicTextCss: '#f8fafc',
      supergraphicAccentCss: '#60a5fa',
      ceilingPanelHex: 0x3b82f6,
      hasInterchangeM1M2Signs: false,
    };
  }
  if (key === 'stadion narodowy' && !isM3) {
    return {
      kind: 'stadion_narodowy',
      stationName,
      hallHeightBoostM: 1.6,
      primaryHex: 0xdc2626,
      secondaryHex: 0xf8fafc,
      supergraphicBgCss: '#dc2626',
      supergraphicTextCss: '#ffffff',
      supergraphicAccentCss: '#f8fafc',
      ceilingPanelHex: 0xef4444,
      hasInterchangeM1M2Signs: true,
    };
  }
  return resolveSecondarySignatureSpec(key, stationName, isM2, isM3, isInterchange, fallbackAccentHex);
}

function blendHexColor(a: number, b: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * k);
  return (r << 16) | (g << 8) | bl;
}

export function computeWilsonaDomePalette(
  clockSec: number,
  nightServiceActive = false,
): IWilsonaDomePalette {
  const normSec = ((clockSec % 86400) + 86400) % 86400;
  const hour = normSec / 3600;
  if (nightServiceActive) {
    return { coreHex: 0x6366f1, rimHex: 0x38bdf8, emissiveIntensity: 1.45 };
  }
  const nightWeight =
    hour >= 20.0 || hour < 5.5
      ? 1
      : hour >= 17.5
        ? (hour - 17.5) / 2.5
        : hour < 7.5
          ? 1 - (hour - 5.5) / 2.0
          : 0;
  return {
    coreHex: blendHexColor(0xf59e0b, 0x6366f1, nightWeight),
    rimHex: blendHexColor(0xe2e8f0, 0x38bdf8, nightWeight),
    emissiveIntensity: Number((2.1 + nightWeight * 0.28).toFixed(2)),
  };
}

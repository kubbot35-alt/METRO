export type StationSignatureKind =
  | 'standard'
  | 'plac_wilsona'
  | 'centrum'
  | 'stadion_narodowy'
  | 'm2_central';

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
}

export interface IWilsonaDomePalette {
  readonly coreHex: number;
  readonly rimHex: number;
  readonly emissiveIntensity: number;
}

const M2_CENTRAL_PALETTES: Readonly<Record<string, Omit<IStationSignatureSpec, 'kind' | 'stationName' | 'hallHeightBoostM'>>> = {
  'rondo onz': {
    primaryHex: 0xe2e8f0,
    secondaryHex: 0x334155,
    supergraphicBgCss: '#cbd5e1',
    supergraphicTextCss: '#0f172a',
    supergraphicAccentCss: '#38bdf8',
    ceilingPanelHex: 0x94a3b8,
  },
  'świętokrzyska': {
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

export function resolveStationSignatureSpec(
  stationName: string,
  lineId: string,
  fallbackAccentHex = 0x2563eb,
): IStationSignatureSpec {
  const key = normalizeStationKey(stationName);
  const isM2 = lineId.toUpperCase().includes('M2');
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
    };
  }
  if (key === 'stadion narodowy') {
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
    };
  }
  const m2Entry = M2_CENTRAL_PALETTES[key];
  if (m2Entry && (isM2 || key !== 'świętokrzyska')) {
    return {
      kind: 'm2_central',
      stationName,
      hallHeightBoostM: 0.4,
      ...m2Entry,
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
  };
}

export function computeWilsonaDomePalette(
  clockSec: number,
  nightServiceActive = false,
): IWilsonaDomePalette {
  const normSec = ((clockSec % 86400) + 86400) % 86400;
  const hour = normSec / 3600;
  const isEveningOrNight = nightServiceActive || hour >= 19.5 || hour < 6.0;
  if (isEveningOrNight) {
    return {
      coreHex: 0x6366f1,
      rimHex: 0x38bdf8,
      emissiveIntensity: nightServiceActive ? 1.45 : 2.35,
    };
  }
  return {
    coreHex: 0xf59e0b,
    rimHex: 0xe2e8f0,
    emissiveIntensity: 2.1,
  };
}

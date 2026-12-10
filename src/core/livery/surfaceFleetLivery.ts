export type SurfaceVehicleId =
  | 'pesa_120na_swing'
  | 'konstal_105na'
  | 'hyundai_140n_warsolino'
  | 'solaris_urbino_12_electric'
  | 'solaris_urbino_18_diesel'
  | 'ikarus_280';

export type SurfaceLiveryPresetId =
  | 'classic_wtp'
  | 'historic_cream'
  | 'festive_special'
  | 'custom_accent';

export interface ISurfaceVehicleLiveryConfig {
  readonly vehicleId: SurfaceVehicleId;
  readonly fleetNumber: string;
  readonly presetId: SurfaceLiveryPresetId;
  readonly primaryHex: string;
  readonly secondaryHex: string;
}

export interface ISurfaceLiveryPresetMeta {
  readonly id: SurfaceLiveryPresetId;
  readonly namePl: string;
  readonly nameEn: string;
  readonly primaryHex: string;
  readonly secondaryHex: string;
}

export const SURFACE_LIVERY_PRESETS: readonly ISurfaceLiveryPresetMeta[] = [
  {
    id: 'classic_wtp',
    namePl: 'Klasyczne WTP Żółto-Czerwone',
    nameEn: 'Classic WTP Yellow-Red',
    primaryHex: '#f5c71a',
    secondaryHex: '#d61f2c',
  },
  {
    id: 'historic_cream',
    namePl: 'Historyczne Kremowo-Czerwone (PRL)',
    nameEn: 'Historic Cream-Red (PRL)',
    primaryHex: '#fef3c7',
    secondaryHex: '#b91c1c',
  },
  {
    id: 'festive_special',
    namePl: 'Okolicznościowe / Świąteczne WTP',
    nameEn: 'Festive / Special Edition WTP',
    primaryHex: '#38bdf8',
    secondaryHex: '#1e3a8a',
  },
  {
    id: 'custom_accent',
    namePl: 'Własne barwy taborowe',
    nameEn: 'Custom Fleet Accent Colors',
    primaryHex: '#10b981',
    secondaryHex: '#065f46',
  },
];

export const DEFAULT_SURFACE_LIVERIES: Readonly<Record<SurfaceVehicleId, ISurfaceVehicleLiveryConfig>> = {
  pesa_120na_swing: {
    vehicleId: 'pesa_120na_swing',
    fleetNumber: '#3148',
    presetId: 'classic_wtp',
    primaryHex: '#f5c71a',
    secondaryHex: '#d61f2c',
  },
  konstal_105na: {
    vehicleId: 'konstal_105na',
    fleetNumber: '#1252+1251',
    presetId: 'classic_wtp',
    primaryHex: '#f5c71a',
    secondaryHex: '#d61f2c',
  },
  hyundai_140n_warsolino: {
    vehicleId: 'hyundai_140n_warsolino',
    fleetNumber: '#4205',
    presetId: 'classic_wtp',
    primaryHex: '#f5c71a',
    secondaryHex: '#d61f2c',
  },
  solaris_urbino_12_electric: {
    vehicleId: 'solaris_urbino_12_electric',
    fleetNumber: '#5842',
    presetId: 'classic_wtp',
    primaryHex: '#f5c71a',
    secondaryHex: '#d61f2c',
  },
  solaris_urbino_18_diesel: {
    vehicleId: 'solaris_urbino_18_diesel',
    fleetNumber: '#8832',
    presetId: 'classic_wtp',
    primaryHex: '#f5c71a',
    secondaryHex: '#d61f2c',
  },
  ikarus_280: {
    vehicleId: 'ikarus_280',
    fleetNumber: '#5740',
    presetId: 'historic_cream',
    primaryHex: '#fef3c7',
    secondaryHex: '#b91c1c',
  },
};

function isValidHexColor(val: unknown): val is string {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val);
}

export function resolveLiveryPresetColors(
  presetId: SurfaceLiveryPresetId,
  customPrimary?: string,
  customSecondary?: string,
): { readonly primaryHex: string; readonly secondaryHex: string } {
  const found = SURFACE_LIVERY_PRESETS.find((p) => p.id === presetId) ?? SURFACE_LIVERY_PRESETS[0];
  if (presetId === 'custom_accent') {
    return {
      primaryHex: isValidHexColor(customPrimary) ? customPrimary : found.primaryHex,
      secondaryHex: isValidHexColor(customSecondary) ? customSecondary : found.secondaryHex,
    };
  }
  return { primaryHex: found.primaryHex, secondaryHex: found.secondaryHex };
}

export function sanitizeSurfaceFleetNumber(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9+#-]/g, '').slice(0, 12);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function sanitizeSurfaceLiveriesMap(
  raw: unknown,
): Readonly<Record<SurfaceVehicleId, ISurfaceVehicleLiveryConfig>> {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SURFACE_LIVERIES };
  const obj = raw as Record<string, unknown>;
  const keys: readonly SurfaceVehicleId[] = [
    'pesa_120na_swing',
    'konstal_105na',
    'hyundai_140n_warsolino',
    'solaris_urbino_12_electric',
    'solaris_urbino_18_diesel',
    'ikarus_280',
  ];
  const result = { ...DEFAULT_SURFACE_LIVERIES };
  for (const key of keys) {
    const item = obj[key];
    if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const presetId: SurfaceLiveryPresetId =
        rec.presetId === 'historic_cream' ||
        rec.presetId === 'festive_special' ||
        rec.presetId === 'custom_accent'
          ? rec.presetId
          : 'classic_wtp';
      const colors = resolveLiveryPresetColors(
        presetId,
        typeof rec.primaryHex === 'string' ? rec.primaryHex : undefined,
        typeof rec.secondaryHex === 'string' ? rec.secondaryHex : undefined,
      );
      result[key] = {
        vehicleId: key,
        fleetNumber: sanitizeSurfaceFleetNumber(rec.fleetNumber, DEFAULT_SURFACE_LIVERIES[key].fleetNumber),
        presetId,
        primaryHex: colors.primaryHex,
        secondaryHex: colors.secondaryHex,
      };
    }
  }
  return result;
}

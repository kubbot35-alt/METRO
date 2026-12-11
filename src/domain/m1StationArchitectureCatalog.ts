import type { PlatformLayout } from './types';

export type M1ColumnLayoutKind = 'center_row' | 'columnless' | 'side_rows';

export type M1WallPatternKind =
  | 'light_plaster'
  | 'warm_panels'
  | 'green_ceramic'
  | 'geometric_blue'
  | 'terracotta_brick'
  | 'gold_sandstone'
  | 'steel_navy'
  | 'plum_stone'
  | 'crimson_brick'
  | 'arch_concrete'
  | 'brushed_steel'
  | 'silver_slate'
  | 'wood_concrete';

export type M1ArchitectureStyleId =
  | 'kabaty_low_stp'
  | 'natolin_warm'
  | 'imielin_green'
  | 'stoklosy_blue_geo'
  | 'ursynow_terracotta'
  | 'sluzew_gold_sand'
  | 'wilanowska_mezzanine'
  | 'wierzbno_plum_stone'
  | 'raclawicka_brick_red'
  | 'pole_mokotowskie_span'
  | 'politechnika_vault'
  | 'centrum_side_mezzanine'
  | 'swietokrzyska_slats'
  | 'ratusz_led_cassettes'
  | 'gdanski_glass_steel'
  | 'wilsona_elliptical_dome'
  | 'marymont_single_mezzanine'
  | 'slodowiec_wood_acoustic'
  | 'bielany_skylight_coffers'
  | 'wawrzyszew_metal_louvers'
  | 'mlociny_glass_interchange';

export interface IM1StationArchitectureProfile {
  readonly officialCode: string;
  readonly stationName: string;
  readonly platformLayout: PlatformLayout;
  readonly styleId: M1ArchitectureStyleId;
  readonly wallPattern: M1WallPatternKind;
  readonly columnLayout: M1ColumnLayoutKind;
  readonly hallHeightBoostM: number;
  readonly wallBaseHex: number;
  readonly wallSecondaryHex: number;
  readonly accentHex: number;
  readonly columnHex: number;
  readonly ceilingHex: number;
  readonly lightTintHex: number;
  readonly floorTintHex: number;
  readonly suppressDefaultBaffles: boolean;
}

export interface IM1WilsonaDomeCyclePalette {
  readonly coreHex: number;
  readonly rimHex: number;
  readonly emissiveIntensity: number;
}

const M1_PROFILES_LIST: readonly IM1StationArchitectureProfile[] = [
  {
    officialCode: 'A1', stationName: 'Kabaty', platformLayout: 'island', styleId: 'kabaty_low_stp',
    wallPattern: 'light_plaster', columnLayout: 'center_row', hallHeightBoostM: 0,
    wallBaseHex: 0xe2e8f0, wallSecondaryHex: 0xf8fafc, accentHex: 0x94a3b8,
    columnHex: 0xcbd5e1, ceilingHex: 0xe2e8f0, lightTintHex: 0xf8fafc, floorTintHex: 0x94a3b8, suppressDefaultBaffles: true,
  },
  {
    officialCode: 'A2', stationName: 'Natolin', platformLayout: 'island', styleId: 'natolin_warm',
    wallPattern: 'warm_panels', columnLayout: 'center_row', hallHeightBoostM: 0,
    wallBaseHex: 0xfef3c7, wallSecondaryHex: 0xfbbf24, accentHex: 0xea580c,
    columnHex: 0xf59e0b, ceilingHex: 0x785a3c, lightTintHex: 0xfef08a, floorTintHex: 0xa89f91, suppressDefaultBaffles: false,
  },
  {
    officialCode: 'A3', stationName: 'Imielin', platformLayout: 'island', styleId: 'imielin_green',
    wallPattern: 'green_ceramic', columnLayout: 'center_row', hallHeightBoostM: 0,
    wallBaseHex: 0xa7f3d0, wallSecondaryHex: 0x065f46, accentHex: 0x10b981,
    columnHex: 0x047857, ceilingHex: 0x264137, lightTintHex: 0xd1fae5, floorTintHex: 0x8ea39a, suppressDefaultBaffles: false,
  },
  {
    officialCode: 'A4', stationName: 'Stokłosy', platformLayout: 'island', styleId: 'stoklosy_blue_geo',
    wallPattern: 'geometric_blue', columnLayout: 'center_row', hallHeightBoostM: 0.1,
    wallBaseHex: 0x1d4ed8, wallSecondaryHex: 0x172554, accentHex: 0x38bdf8,
    columnHex: 0x1e3a8a, ceilingHex: 0x1e293b, lightTintHex: 0xe0f2fe, floorTintHex: 0x7c8ca3, suppressDefaultBaffles: false,
  },
  {
    officialCode: 'A5', stationName: 'Ursynów', platformLayout: 'island', styleId: 'ursynow_terracotta',
    wallPattern: 'terracotta_brick', columnLayout: 'center_row', hallHeightBoostM: 0,
    wallBaseHex: 0x9a3412, wallSecondaryHex: 0x78350f, accentHex: 0xea580c,
    columnHex: 0xb45309, ceilingHex: 0x452719, lightTintHex: 0xfed7aa, floorTintHex: 0x9c897a, suppressDefaultBaffles: false,
  },
  {
    officialCode: 'A6', stationName: 'Służew', platformLayout: 'island', styleId: 'sluzew_gold_sand',
    wallPattern: 'gold_sandstone', columnLayout: 'center_row', hallHeightBoostM: 0.1,
    wallBaseHex: 0xe7d3a3, wallSecondaryHex: 0xca8a04, accentHex: 0xeab308,
    columnHex: 0xd4a72c, ceilingHex: 0x5c4b2c, lightTintHex: 0xfef9c3, floorTintHex: 0xa69b84, suppressDefaultBaffles: false,
  },
  {
    officialCode: 'A7', stationName: 'Wilanowska', platformLayout: 'island', styleId: 'wilanowska_mezzanine',
    wallPattern: 'steel_navy', columnLayout: 'center_row', hallHeightBoostM: 2.3,
    wallBaseHex: 0x334155, wallSecondaryHex: 0x1e3a8a, accentHex: 0x3b82f6,
    columnHex: 0x94a3b8, ceilingHex: 0x1e293b, lightTintHex: 0xe0f2fe, floorTintHex: 0x838d9b, suppressDefaultBaffles: true,
  },
  {
    officialCode: 'A8', stationName: 'Wierzbno', platformLayout: 'island', styleId: 'wierzbno_plum_stone',
    wallPattern: 'plum_stone', columnLayout: 'center_row', hallHeightBoostM: 0.15,
    wallBaseHex: 0xcbd5e1, wallSecondaryHex: 0x581c87, accentHex: 0x9333ea,
    columnHex: 0x6b21a8, ceilingHex: 0x3b2f4a, lightTintHex: 0xf3e8ff, floorTintHex: 0x9ca3af, suppressDefaultBaffles: false,
  },
  {
    officialCode: 'A9', stationName: 'Racławicka', platformLayout: 'island', styleId: 'raclawicka_brick_red',
    wallPattern: 'crimson_brick', columnLayout: 'center_row', hallHeightBoostM: 0.1,
    wallBaseHex: 0x991b1b, wallSecondaryHex: 0x7f1d1d, accentHex: 0xdc2626,
    columnHex: 0x881337, ceilingHex: 0x3f2326, lightTintHex: 0xfee2e2, floorTintHex: 0xa19a95, suppressDefaultBaffles: false,
  },
  {
    officialCode: 'A10', stationName: 'Pole Mokotowskie', platformLayout: 'island', styleId: 'pole_mokotowskie_span',
    wallPattern: 'silver_slate', columnLayout: 'columnless', hallHeightBoostM: 1.15,
    wallBaseHex: 0xdbeafe, wallSecondaryHex: 0x64748b, accentHex: 0x0284c7,
    columnHex: 0x94a3b8, ceilingHex: 0xcbd5e1, lightTintHex: 0xe0f2fe, floorTintHex: 0x94a3b8, suppressDefaultBaffles: true,
  },
  {
    officialCode: 'A11', stationName: 'Politechnika', platformLayout: 'island', styleId: 'politechnika_vault',
    wallPattern: 'light_plaster', columnLayout: 'columnless', hallHeightBoostM: 2.4,
    wallBaseHex: 0xe2e8f0, wallSecondaryHex: 0x0d9488, accentHex: 0x14b8a6,
    columnHex: 0x94a3b8, ceilingHex: 0xe5e7eb, lightTintHex: 0xecfeff, floorTintHex: 0xa3abb5, suppressDefaultBaffles: true,
  },
  {
    officialCode: 'A13', stationName: 'Centrum', platformLayout: 'side', styleId: 'centrum_side_mezzanine',
    wallPattern: 'brushed_steel', columnLayout: 'side_rows', hallHeightBoostM: 2.3,
    wallBaseHex: 0x475569, wallSecondaryHex: 0x1e293b, accentHex: 0x94a3b8,
    columnHex: 0xcbd5e1, ceilingHex: 0x334155, lightTintHex: 0xf1f5f9, floorTintHex: 0x7c8694, suppressDefaultBaffles: true,
  },
  {
    officialCode: 'A14', stationName: 'Świętokrzyska', platformLayout: 'island', styleId: 'swietokrzyska_slats',
    wallPattern: 'steel_navy', columnLayout: 'center_row', hallHeightBoostM: 0,
    wallBaseHex: 0x94a3b8, wallSecondaryHex: 0x1e3a8a, accentHex: 0x2563eb,
    columnHex: 0xcbd5e1, ceilingHex: 0x64748b, lightTintHex: 0xe0f2fe, floorTintHex: 0x8a939f, suppressDefaultBaffles: true,
  },
  {
    officialCode: 'A15', stationName: 'Ratusz Arsenał', platformLayout: 'island', styleId: 'ratusz_led_cassettes',
    wallPattern: 'steel_navy', columnLayout: 'center_row', hallHeightBoostM: 0.25,
    wallBaseHex: 0x1e3a8a, wallSecondaryHex: 0xcbd5e1, accentHex: 0x60a5fa,
    columnHex: 0xdbeafe, ceilingHex: 0x334155, lightTintHex: 0xdbeafe, floorTintHex: 0x848f9c, suppressDefaultBaffles: true,
  },
  {
    officialCode: 'A17', stationName: 'Dworzec Gdański', platformLayout: 'island', styleId: 'gdanski_glass_steel',
    wallPattern: 'brushed_steel', columnLayout: 'center_row', hallHeightBoostM: 1.9,
    wallBaseHex: 0x334155, wallSecondaryHex: 0x0f172a, accentHex: 0x94a3b8,
    columnHex: 0xe2e8f0, ceilingHex: 0x1e293b, lightTintHex: 0xf1f5f9, floorTintHex: 0x6f7885, suppressDefaultBaffles: true,
  },
  {
    officialCode: 'A18', stationName: 'Plac Wilsona', platformLayout: 'island', styleId: 'wilsona_elliptical_dome',
    wallPattern: 'arch_concrete', columnLayout: 'columnless', hallHeightBoostM: 1.65,
    wallBaseHex: 0x64748b, wallSecondaryHex: 0x334155, accentHex: 0x38bdf8,
    columnHex: 0x94a3b8, ceilingHex: 0x475569, lightTintHex: 0xe0f2fe, floorTintHex: 0x828c98, suppressDefaultBaffles: true,
  },
  {
    officialCode: 'A19', stationName: 'Marymont', platformLayout: 'island', styleId: 'marymont_single_mezzanine',
    wallPattern: 'silver_slate', columnLayout: 'columnless', hallHeightBoostM: 1.75,
    wallBaseHex: 0x94a3b8, wallSecondaryHex: 0x15803d, accentHex: 0x22c55e,
    columnHex: 0xcbd5e1, ceilingHex: 0x9ca3af, lightTintHex: 0xecfdf5, floorTintHex: 0x8c969f, suppressDefaultBaffles: true,
  },
  {
    officialCode: 'A20', stationName: 'Słodowiec', platformLayout: 'island', styleId: 'slodowiec_wood_acoustic',
    wallPattern: 'wood_concrete', columnLayout: 'center_row', hallHeightBoostM: 0.45,
    wallBaseHex: 0x78716c, wallSecondaryHex: 0xb45309, accentHex: 0xd97706,
    columnHex: 0x92400e, ceilingHex: 0x78350f, lightTintHex: 0xfef3c7, floorTintHex: 0x8e867e, suppressDefaultBaffles: true,
  },
  {
    officialCode: 'A21', stationName: 'Stare Bielany', platformLayout: 'island', styleId: 'bielany_skylight_coffers',
    wallPattern: 'arch_concrete', columnLayout: 'columnless', hallHeightBoostM: 0.85,
    wallBaseHex: 0xd6d3d1, wallSecondaryHex: 0x15803d, accentHex: 0x22c55e,
    columnHex: 0xa8a29e, ceilingHex: 0xe7e5e4, lightTintHex: 0xf0fdf4, floorTintHex: 0x9e9a95, suppressDefaultBaffles: true,
  },
  {
    officialCode: 'A22', stationName: 'Wawrzyszew', platformLayout: 'island', styleId: 'wawrzyszew_metal_louvers',
    wallPattern: 'arch_concrete', columnLayout: 'center_row', hallHeightBoostM: 0.55,
    wallBaseHex: 0x94a3b8, wallSecondaryHex: 0x172554, accentHex: 0x1e3a8a,
    columnHex: 0x64748b, ceilingHex: 0x475569, lightTintHex: 0xe2e8f0, floorTintHex: 0x848d98, suppressDefaultBaffles: true,
  },
  {
    officialCode: 'A23', stationName: 'Młociny', platformLayout: 'side', styleId: 'mlociny_glass_interchange',
    wallPattern: 'arch_concrete', columnLayout: 'side_rows', hallHeightBoostM: 2.8,
    wallBaseHex: 0x94a3b8, wallSecondaryHex: 0x1d4ed8, accentHex: 0x2563eb,
    columnHex: 0xcbd5e1, ceilingHex: 0xdbeafe, lightTintHex: 0xf0f9ff, floorTintHex: 0x8e99a6, suppressDefaultBaffles: true,
  },
];

const M1_PROFILES_BY_KEY: ReadonlyMap<string, IM1StationArchitectureProfile> = new Map(
  M1_PROFILES_LIST.map((profile) => [profile.stationName.trim().toLowerCase(), profile]),
);

export const M1_STATION_ARCHITECTURE_PROFILES: readonly IM1StationArchitectureProfile[] = M1_PROFILES_LIST;

export function resolveM1StationArchitecture(stationName: string): IM1StationArchitectureProfile | null {
  return M1_PROFILES_BY_KEY.get(stationName.trim().toLowerCase()) ?? null;
}

function lerpHex(hexA: number, hexB: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(((hexA >> 16) & 255) + (((hexB >> 16) & 255) - ((hexA >> 16) & 255)) * k);
  const g = Math.round(((hexA >> 8) & 255) + (((hexB >> 8) & 255) - ((hexA >> 8) & 255)) * k);
  const b = Math.round((hexA & 255) + ((hexB & 255) - (hexA & 255)) * k);
  return (r << 16) | (g << 8) | b;
}

const WILSONA_CYCLE_CORES = [0x38bdf8, 0x8b5cf6, 0xf59e0b] as const;
const WILSONA_CYCLE_RIMS = [0xbae6fd, 0xd8b4fe, 0xfde68a] as const;

export function computeWilsonaDynamicDomeColor(
  elapsedSec: number,
  nightServiceActive = false,
): IM1WilsonaDomeCyclePalette {
  const periodSec = 18;
  const phase = ((((elapsedSec % periodSec) + periodSec) % periodSec) / periodSec) * WILSONA_CYCLE_CORES.length;
  const idxA = Math.floor(phase) % WILSONA_CYCLE_CORES.length;
  const idxB = (idxA + 1) % WILSONA_CYCLE_CORES.length;
  const frac = phase - Math.floor(phase);
  const smooth = frac * frac * (3 - 2 * frac);
  return {
    coreHex: lerpHex(WILSONA_CYCLE_CORES[idxA], WILSONA_CYCLE_CORES[idxB], smooth),
    rimHex: lerpHex(WILSONA_CYCLE_RIMS[idxA], WILSONA_CYCLE_RIMS[idxB], smooth),
    emissiveIntensity: nightServiceActive ? 0.56 : 0.72,
  };
}

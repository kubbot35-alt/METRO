import type { PlatformLayout } from './types';

export type M2SectionKind = 'west_extension' | 'west_corten' | 'wola_neon' | 'central_fangor' | 'east_modern';

export type M2ColumnStyleKind = 'columnless' | 'edge_slim' | 'v_y_pillars';

export type M2WallMuralMode = 'fangor_blur' | 'wola_neon_mural' | 'corten_mural' | 'modern_east_mural';

export type M2WallPatternKind =
  | 'corten_steel'
  | 'industrial_brick'
  | 'arch_concrete'
  | 'brushed_steel'
  | 'steel_navy'
  | 'green_ceramic'
  | 'light_plaster';

export type M2ArchitectureStyleId =
  | 'karolin_modern_depot'
  | 'chrzanow_amber_louvers'
  | 'lazurowa_azure_ribs'
  | 'bemowo_corten_coffers'
  | 'ulrychow_corten_black'
  | 'janusza_green_neon'
  | 'mlynow_wave_bubbles'
  | 'plocka_circuit_copper'
  | 'daszynskiego_fangor_red'
  | 'onz_fangor_white'
  | 'swietokrzyska_fangor_yellow'
  | 'nowy_swiat_fangor_purple'
  | 'kopernik_fangor_teal'
  | 'stadion_fangor_lime_m3'
  | 'wilenski_fangor_navy'
  | 'szwedzka_brick_industrial'
  | 'targowek_concrete_blue'
  | 'trocka_triangle_led'
  | 'zacisze_green_grid'
  | 'kondratowicza_tall_violet'
  | 'brodno_glass_sidings';

export interface IM2StationArchitectureProfile {
  readonly officialCode: string;
  readonly stationName: string;
  readonly platformLayout: PlatformLayout;
  readonly section: M2SectionKind;
  readonly styleId: M2ArchitectureStyleId;
  readonly muralMode: M2WallMuralMode;
  readonly wallPattern: M2WallPatternKind;
  readonly columnStyle: M2ColumnStyleKind;
  readonly hallHeightBoostM: number;
  readonly wallBaseHex: number;
  readonly wallSecondaryHex: number;
  readonly accentHex: number;
  readonly muralTextHex: number;
  readonly columnHex: number;
  readonly ceilingHex: number;
  readonly lightTintHex: number;
  readonly neonHex: number;
  readonly floorTintHex: number;
}

const M2_PROFILES_LIST: readonly IM2StationArchitectureProfile[] = [
  {
    officialCode: 'C1', stationName: 'Karolin', platformLayout: 'island', section: 'west_extension',
    styleId: 'karolin_modern_depot', muralMode: 'modern_east_mural', wallPattern: 'arch_concrete',
    columnStyle: 'edge_slim', hallHeightBoostM: 1.2, wallBaseHex: 0x334155, wallSecondaryHex: 0x0f172a,
    accentHex: 0x10b981, muralTextHex: 0xf8fafc, columnHex: 0x94a3b8, ceilingHex: 0x1e293b,
    lightTintHex: 0xd1fae5, neonHex: 0x34d399, floorTintHex: 0x86919e,
  },
  {
    officialCode: 'C2', stationName: 'Chrzanów', platformLayout: 'island', section: 'west_extension',
    styleId: 'chrzanow_amber_louvers', muralMode: 'modern_east_mural', wallPattern: 'arch_concrete',
    columnStyle: 'edge_slim', hallHeightBoostM: 0.9, wallBaseHex: 0x475569, wallSecondaryHex: 0x334155,
    accentHex: 0xf59e0b, muralTextHex: 0xfef3c7, columnHex: 0x94a3b8, ceilingHex: 0x262f3f,
    lightTintHex: 0xfef3c7, neonHex: 0xfbbf24, floorTintHex: 0x8e959e,
  },
  {
    officialCode: 'C3', stationName: 'Lazurowa', platformLayout: 'island', section: 'west_extension',
    styleId: 'lazurowa_azure_ribs', muralMode: 'modern_east_mural', wallPattern: 'arch_concrete',
    columnStyle: 'columnless', hallHeightBoostM: 1.1, wallBaseHex: 0x334155, wallSecondaryHex: 0x0c4a6e,
    accentHex: 0x38bdf8, muralTextHex: 0xf0f9ff, columnHex: 0xcbd5e1, ceilingHex: 0x1e293b,
    lightTintHex: 0xe0f2fe, neonHex: 0x38bdf8, floorTintHex: 0x8a97a6,
  },
  {
    officialCode: 'C4', stationName: 'Bemowo', platformLayout: 'island', section: 'west_corten',
    styleId: 'bemowo_corten_coffers', muralMode: 'corten_mural', wallPattern: 'corten_steel',
    columnStyle: 'edge_slim', hallHeightBoostM: 0.95, wallBaseHex: 0x8b3e22, wallSecondaryHex: 0x5c2614,
    accentHex: 0xc2592c, muralTextHex: 0xfde6d8, columnHex: 0x475569, ceilingHex: 0x2b303a,
    lightTintHex: 0xf1f5f9, neonHex: 0xe07a47, floorTintHex: 0x8b9099,
  },
  {
    officialCode: 'C5', stationName: 'Ulrychów', platformLayout: 'island', section: 'west_corten',
    styleId: 'ulrychow_corten_black', muralMode: 'corten_mural', wallPattern: 'corten_steel',
    columnStyle: 'edge_slim', hallHeightBoostM: 1.0, wallBaseHex: 0x944222, wallSecondaryHex: 0x622813,
    accentHex: 0xd96b38, muralTextHex: 0xffedd5, columnHex: 0x1f242d, ceilingHex: 0x111318,
    lightTintHex: 0xf8fafc, neonHex: 0xf8fafc, floorTintHex: 0x858a92,
  },
  {
    officialCode: 'C6', stationName: 'Księcia Janusza', platformLayout: 'island', section: 'wola_neon',
    styleId: 'janusza_green_neon', muralMode: 'wola_neon_mural', wallPattern: 'green_ceramic',
    columnStyle: 'edge_slim', hallHeightBoostM: 0.9, wallBaseHex: 0x14532d, wallSecondaryHex: 0x92400e,
    accentHex: 0x22c55e, muralTextHex: 0xdcfce7, columnHex: 0x166534, ceilingHex: 0x0f291c,
    lightTintHex: 0xbbf7d0, neonHex: 0x4ade80, floorTintHex: 0x7f9387,
  },
  {
    officialCode: 'C7', stationName: 'Młynów', platformLayout: 'island', section: 'wola_neon',
    styleId: 'mlynow_wave_bubbles', muralMode: 'wola_neon_mural', wallPattern: 'steel_navy',
    columnStyle: 'columnless', hallHeightBoostM: 1.05, wallBaseHex: 0x0369a1, wallSecondaryHex: 0x0891b2,
    accentHex: 0x22d3ee, muralTextHex: 0xe0f2fe, columnHex: 0x0e7490, ceilingHex: 0x0c2738,
    lightTintHex: 0xcffafe, neonHex: 0x38bdf8, floorTintHex: 0x8295a2,
  },
  {
    officialCode: 'C8', stationName: 'Płocka', platformLayout: 'island', section: 'wola_neon',
    styleId: 'plocka_circuit_copper', muralMode: 'wola_neon_mural', wallPattern: 'brushed_steel',
    columnStyle: 'edge_slim', hallHeightBoostM: 0.95, wallBaseHex: 0x272a30, wallSecondaryHex: 0x9a3412,
    accentHex: 0xf97316, muralTextHex: 0xfef3c7, columnHex: 0x7c2d12, ceilingHex: 0x181b21,
    lightTintHex: 0xfed7aa, neonHex: 0xf59e0b, floorTintHex: 0x7f8288,
  },
  {
    officialCode: 'C9', stationName: 'Rondo Daszyńskiego', platformLayout: 'island', section: 'central_fangor',
    styleId: 'daszynskiego_fangor_red', muralMode: 'fangor_blur', wallPattern: 'light_plaster',
    columnStyle: 'v_y_pillars', hallHeightBoostM: 1.3, wallBaseHex: 0xb91c1c, wallSecondaryHex: 0xef4444,
    accentHex: 0xef4444, muralTextHex: 0xffffff, columnHex: 0x94a3b8, ceilingHex: 0x3b1316,
    lightTintHex: 0xfecaca, neonHex: 0xf87171, floorTintHex: 0x8d888c,
  },
  {
    officialCode: 'C10', stationName: 'Rondo ONZ', platformLayout: 'island', section: 'central_fangor',
    styleId: 'onz_fangor_white', muralMode: 'fangor_blur', wallPattern: 'light_plaster',
    columnStyle: 'v_y_pillars', hallHeightBoostM: 1.3, wallBaseHex: 0xf1f5f9, wallSecondaryHex: 0xcbd5e1,
    accentHex: 0xe2e8f0, muralTextHex: 0x0f172a, columnHex: 0xdbe2ea, ceilingHex: 0x475569,
    lightTintHex: 0xf8fafc, neonHex: 0xffffff, floorTintHex: 0x9ba3ad,
  },
  {
    officialCode: 'C11', stationName: 'Świętokrzyska', platformLayout: 'island', section: 'central_fangor',
    styleId: 'swietokrzyska_fangor_yellow', muralMode: 'fangor_blur', wallPattern: 'light_plaster',
    columnStyle: 'v_y_pillars', hallHeightBoostM: 1.35, wallBaseHex: 0xeab308, wallSecondaryHex: 0xfde047,
    accentHex: 0xfacc15, muralTextHex: 0x1e293b, columnHex: 0xcbd5e1, ceilingHex: 0x473c14,
    lightTintHex: 0xfef08a, neonHex: 0xfde047, floorTintHex: 0x969182,
  },
  {
    officialCode: 'C12', stationName: 'Nowy Świat-Uniwersytet', platformLayout: 'island', section: 'central_fangor',
    styleId: 'nowy_swiat_fangor_purple', muralMode: 'fangor_blur', wallPattern: 'light_plaster',
    columnStyle: 'v_y_pillars', hallHeightBoostM: 1.35, wallBaseHex: 0x581c87, wallSecondaryHex: 0x9333ea,
    accentHex: 0xa855f7, muralTextHex: 0xfaf5ff, columnHex: 0xa78bfa, ceilingHex: 0x26123a,
    lightTintHex: 0xe9d5ff, neonHex: 0xc084fc, floorTintHex: 0x878196,
  },
  {
    officialCode: 'C13', stationName: 'Centrum Nauki Kopernik', platformLayout: 'island', section: 'central_fangor',
    styleId: 'kopernik_fangor_teal', muralMode: 'fangor_blur', wallPattern: 'light_plaster',
    columnStyle: 'v_y_pillars', hallHeightBoostM: 1.35, wallBaseHex: 0x0f766e, wallSecondaryHex: 0x2dd4bf,
    accentHex: 0x14b8a6, muralTextHex: 0xf0fdfa, columnHex: 0x99f6e4, ceilingHex: 0x0d2e33,
    lightTintHex: 0x99f6e4, neonHex: 0x2dd4bf, floorTintHex: 0x809494,
  },
  {
    officialCode: 'C14', stationName: 'Stadion Narodowy', platformLayout: 'island', section: 'central_fangor',
    styleId: 'stadion_fangor_lime_m3', muralMode: 'fangor_blur', wallPattern: 'light_plaster',
    columnStyle: 'v_y_pillars', hallHeightBoostM: 1.65, wallBaseHex: 0x65a30d, wallSecondaryHex: 0xa3e635,
    accentHex: 0x84cc16, muralTextHex: 0x0f172a, columnHex: 0xd9f99d, ceilingHex: 0x253814,
    lightTintHex: 0xecfccb, neonHex: 0xa3e635, floorTintHex: 0x8d9783,
  },
  {
    officialCode: 'C15', stationName: 'Dworzec Wileński', platformLayout: 'island', section: 'central_fangor',
    styleId: 'wilenski_fangor_navy', muralMode: 'fangor_blur', wallPattern: 'light_plaster',
    columnStyle: 'v_y_pillars', hallHeightBoostM: 1.35, wallBaseHex: 0x1e3a8a, wallSecondaryHex: 0x2563eb,
    accentHex: 0x3b82f6, muralTextHex: 0xeff6ff, columnHex: 0x93c5fd, ceilingHex: 0x111d42,
    lightTintHex: 0xbfdbfe, neonHex: 0x60a5fa, floorTintHex: 0x7e8a9e,
  },
  {
    officialCode: 'C16', stationName: 'Szwedzka', platformLayout: 'island', section: 'east_modern',
    styleId: 'szwedzka_brick_industrial', muralMode: 'modern_east_mural', wallPattern: 'industrial_brick',
    columnStyle: 'edge_slim', hallHeightBoostM: 0.9, wallBaseHex: 0x7c2d12, wallSecondaryHex: 0x1f2937,
    accentHex: 0xf97316, muralTextHex: 0xffedd5, columnHex: 0x374151, ceilingHex: 0x1f242c,
    lightTintHex: 0xfed7aa, neonHex: 0xfb923c, floorTintHex: 0x7c7977,
  },
  {
    officialCode: 'C17', stationName: 'Targówek Mieszkaniowy', platformLayout: 'island', section: 'east_modern',
    styleId: 'targowek_concrete_blue', muralMode: 'modern_east_mural', wallPattern: 'arch_concrete',
    columnStyle: 'columnless', hallHeightBoostM: 1.15, wallBaseHex: 0xcbd5e1, wallSecondaryHex: 0x38bdf8,
    accentHex: 0x0ea5e9, muralTextHex: 0x0f172a, columnHex: 0x94a3b8, ceilingHex: 0xe2e8f0,
    lightTintHex: 0xe0f2fe, neonHex: 0x38bdf8, floorTintHex: 0x9aa3ad,
  },
  {
    officialCode: 'C18', stationName: 'Trocka', platformLayout: 'island', section: 'east_modern',
    styleId: 'trocka_triangle_led', muralMode: 'modern_east_mural', wallPattern: 'arch_concrete',
    columnStyle: 'edge_slim', hallHeightBoostM: 1.05, wallBaseHex: 0x475569, wallSecondaryHex: 0x1e293b,
    accentHex: 0x94a3b8, muralTextHex: 0xf8fafc, columnHex: 0x334155, ceilingHex: 0x1e232b,
    lightTintHex: 0xf8fafc, neonHex: 0xe2e8f0, floorTintHex: 0xb4b8be,
  },
  {
    officialCode: 'C19', stationName: 'Zacisze', platformLayout: 'island', section: 'east_modern',
    styleId: 'zacisze_green_grid', muralMode: 'modern_east_mural', wallPattern: 'light_plaster',
    columnStyle: 'columnless', hallHeightBoostM: 0.95, wallBaseHex: 0xd1fae5, wallSecondaryHex: 0x10b981,
    accentHex: 0x059669, muralTextHex: 0x064e3b, columnHex: 0xa7f3d0, ceilingHex: 0xe2efe8,
    lightTintHex: 0xecfdf5, neonHex: 0x34d399, floorTintHex: 0x9aa8a0,
  },
  {
    officialCode: 'C20', stationName: 'Kondratowicza', platformLayout: 'island', section: 'east_modern',
    styleId: 'kondratowicza_tall_violet', muralMode: 'modern_east_mural', wallPattern: 'brushed_steel',
    columnStyle: 'edge_slim', hallHeightBoostM: 2.15, wallBaseHex: 0xdbe2ea, wallSecondaryHex: 0x6366f1,
    accentHex: 0x818cf8, muralTextHex: 0x1e1b4b, columnHex: 0xcbd5e1, ceilingHex: 0x312e59,
    lightTintHex: 0xe0e7ff, neonHex: 0x818cf8, floorTintHex: 0xa2a9b4,
  },
  {
    officialCode: 'C21', stationName: 'Bródno', platformLayout: 'island', section: 'east_modern',
    styleId: 'brodno_glass_sidings', muralMode: 'modern_east_mural', wallPattern: 'brushed_steel',
    columnStyle: 'columnless', hallHeightBoostM: 1.95, wallBaseHex: 0xe2e8f0, wallSecondaryHex: 0x94a3b8,
    accentHex: 0xcbd5e1, muralTextHex: 0x0f172a, columnHex: 0xf1f5f9, ceilingHex: 0xf1f5f9,
    lightTintHex: 0xf8fafc, neonHex: 0xe0f2fe, floorTintHex: 0xa7aeb8,
  },
];

const M2_PROFILES_BY_KEY: ReadonlyMap<string, IM2StationArchitectureProfile> = new Map(
  M2_PROFILES_LIST.map((profile) => [profile.stationName.trim().toLowerCase(), profile]),
);

export const M2_STATION_ARCHITECTURE_PROFILES: readonly IM2StationArchitectureProfile[] = M2_PROFILES_LIST;

export function resolveM2StationArchitecture(stationName: string): IM2StationArchitectureProfile | null {
  return M2_PROFILES_BY_KEY.get(stationName.trim().toLowerCase()) ?? null;
}

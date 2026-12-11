import type { IStationSpec, MetroLineId, PlatformLayout } from '../types/stationTypes';

export const STATION_SPACING_M = 600;
export const BOARDING_DURATION_SEC = 5.0;
export const STOP_ZONE_HALF_WIDTH_M = 14;
export const PLATFORM_LENGTH_M = 138;
export const ROUTE_END_BUFFER_M = 45;

export interface IStationSeed {
  readonly code?: string;
  readonly name: string;
  readonly platformLayout: PlatformLayout;
  readonly accentHex: number;
  readonly wallBaseHex?: number;
  readonly waitingPassengers: number;
}

export const WARSAW_M1_SEEDS: readonly IStationSeed[] = [
  { code: 'A1', name: 'Kabaty', platformLayout: 'island', accentHex: 0x94a3b8, wallBaseHex: 0xe2e8f0, waitingPassengers: 9 },
  { code: 'A2', name: 'Natolin', platformLayout: 'island', accentHex: 0xea580c, wallBaseHex: 0xfef3c7, waitingPassengers: 11 },
  { code: 'A3', name: 'Imielin', platformLayout: 'island', accentHex: 0x10b981, wallBaseHex: 0xa7f3d0, waitingPassengers: 13 },
  { code: 'A4', name: 'Stokłosy', platformLayout: 'island', accentHex: 0x38bdf8, wallBaseHex: 0x1d4ed8, waitingPassengers: 11 },
  { code: 'A5', name: 'Ursynów', platformLayout: 'island', accentHex: 0xea580c, wallBaseHex: 0x9a3412, waitingPassengers: 14 },
  { code: 'A6', name: 'Służew', platformLayout: 'island', accentHex: 0xeab308, wallBaseHex: 0xe7d3a3, waitingPassengers: 15 },
  { code: 'A7', name: 'Wilanowska', platformLayout: 'island', accentHex: 0x3b82f6, wallBaseHex: 0x334155, waitingPassengers: 19 },
  { code: 'A8', name: 'Wierzbno', platformLayout: 'island', accentHex: 0x9333ea, wallBaseHex: 0xcbd5e1, waitingPassengers: 13 },
  { code: 'A9', name: 'Racławicka', platformLayout: 'island', accentHex: 0xdc2626, wallBaseHex: 0x991b1b, waitingPassengers: 14 },
  { code: 'A10', name: 'Pole Mokotowskie', platformLayout: 'island', accentHex: 0x0284c7, wallBaseHex: 0xdbeafe, waitingPassengers: 17 },
  { code: 'A11', name: 'Politechnika', platformLayout: 'island', accentHex: 0x14b8a6, wallBaseHex: 0xe2e8f0, waitingPassengers: 24 },
  { code: 'A13', name: 'Centrum', platformLayout: 'side', accentHex: 0x94a3b8, wallBaseHex: 0x475569, waitingPassengers: 28 },
  { code: 'A14', name: 'Świętokrzyska', platformLayout: 'island', accentHex: 0x2563eb, wallBaseHex: 0x94a3b8, waitingPassengers: 28 },
  { code: 'A15', name: 'Ratusz Arsenał', platformLayout: 'island', accentHex: 0x60a5fa, wallBaseHex: 0x1e3a8a, waitingPassengers: 20 },
  { code: 'A17', name: 'Dworzec Gdański', platformLayout: 'island', accentHex: 0x94a3b8, wallBaseHex: 0x334155, waitingPassengers: 19 },
  { code: 'A18', name: 'Plac Wilsona', platformLayout: 'island', accentHex: 0x38bdf8, wallBaseHex: 0x64748b, waitingPassengers: 15 },
  { code: 'A19', name: 'Marymont', platformLayout: 'island', accentHex: 0x22c55e, wallBaseHex: 0x94a3b8, waitingPassengers: 13 },
  { code: 'A20', name: 'Słodowiec', platformLayout: 'island', accentHex: 0xd97706, wallBaseHex: 0x78716c, waitingPassengers: 11 },
  { code: 'A21', name: 'Stare Bielany', platformLayout: 'island', accentHex: 0x22c55e, wallBaseHex: 0xd6d3d1, waitingPassengers: 11 },
  { code: 'A22', name: 'Wawrzyszew', platformLayout: 'island', accentHex: 0x1e3a8a, wallBaseHex: 0x94a3b8, waitingPassengers: 10 },
  { code: 'A23', name: 'Młociny', platformLayout: 'side', accentHex: 0x2563eb, wallBaseHex: 0x94a3b8, waitingPassengers: 10 },
];

export const WARSAW_M2_SEEDS: readonly IStationSeed[] = [
  { code: 'C21', name: 'Bródno', platformLayout: 'island', accentHex: 0xcbd5e1, wallBaseHex: 0xe2e8f0, waitingPassengers: 9 },
  { code: 'C20', name: 'Kondratowicza', platformLayout: 'island', accentHex: 0x818cf8, wallBaseHex: 0xdbe2ea, waitingPassengers: 12 },
  { code: 'C19', name: 'Zacisze', platformLayout: 'island', accentHex: 0x059669, wallBaseHex: 0xd1fae5, waitingPassengers: 10 },
  { code: 'C18', name: 'Trocka', platformLayout: 'island', accentHex: 0x94a3b8, wallBaseHex: 0x475569, waitingPassengers: 13 },
  { code: 'C17', name: 'Targówek Mieszkaniowy', platformLayout: 'island', accentHex: 0x0ea5e9, wallBaseHex: 0xcbd5e1, waitingPassengers: 13 },
  { code: 'C16', name: 'Szwedzka', platformLayout: 'island', accentHex: 0xf97316, wallBaseHex: 0x7c2d12, waitingPassengers: 12 },
  { code: 'C15', name: 'Dworzec Wileński', platformLayout: 'island', accentHex: 0x3b82f6, wallBaseHex: 0x1e3a8a, waitingPassengers: 25 },
  { code: 'C14', name: 'Stadion Narodowy', platformLayout: 'island', accentHex: 0x84cc16, wallBaseHex: 0x65a30d, waitingPassengers: 18 },
  { code: 'C13', name: 'Centrum Nauki Kopernik', platformLayout: 'island', accentHex: 0x14b8a6, wallBaseHex: 0x0f766e, waitingPassengers: 15 },
  { code: 'C12', name: 'Nowy Świat-Uniwersytet', platformLayout: 'island', accentHex: 0xa855f7, wallBaseHex: 0x581c87, waitingPassengers: 19 },
  { code: 'C11', name: 'Świętokrzyska', platformLayout: 'island', accentHex: 0xfacc15, wallBaseHex: 0xeab308, waitingPassengers: 28 },
  { code: 'C10', name: 'Rondo ONZ', platformLayout: 'island', accentHex: 0xe2e8f0, wallBaseHex: 0xf1f5f9, waitingPassengers: 20 },
  { code: 'C9', name: 'Rondo Daszyńskiego', platformLayout: 'island', accentHex: 0xef4444, wallBaseHex: 0xb91c1c, waitingPassengers: 25 },
  { code: 'C8', name: 'Płocka', platformLayout: 'island', accentHex: 0xf97316, wallBaseHex: 0x272a30, waitingPassengers: 14 },
  { code: 'C7', name: 'Młynów', platformLayout: 'island', accentHex: 0x22d3ee, wallBaseHex: 0x0369a1, waitingPassengers: 13 },
  { code: 'C6', name: 'Księcia Janusza', platformLayout: 'island', accentHex: 0x22c55e, wallBaseHex: 0x14532d, waitingPassengers: 13 },
  { code: 'C5', name: 'Ulrychów', platformLayout: 'island', accentHex: 0xd96b38, wallBaseHex: 0x944222, waitingPassengers: 11 },
  { code: 'C4', name: 'Bemowo', platformLayout: 'island', accentHex: 0xc2592c, wallBaseHex: 0x8b3e22, waitingPassengers: 13 },
  { code: 'C3', name: 'Lazurowa', platformLayout: 'island', accentHex: 0x38bdf8, wallBaseHex: 0x334155, waitingPassengers: 12 },
  { code: 'C2', name: 'Chrzanów', platformLayout: 'island', accentHex: 0xf59e0b, wallBaseHex: 0x475569, waitingPassengers: 14 },
  { code: 'C1', name: 'Karolin', platformLayout: 'island', accentHex: 0x10b981, wallBaseHex: 0x334155, waitingPassengers: 11 },
];

export const WARSAW_M1_M2_CONNECTOR_SEEDS: readonly IStationSeed[] = [
  ...WARSAW_M1_SEEDS.slice(0, 13),
  ...WARSAW_M2_SEEDS.slice(11),
];

export const WARSAW_M3_SEEDS: readonly IStationSeed[] = [
  { name: 'Stadion Narodowy', platformLayout: 'island', accentHex: 0x10b981, wallBaseHex: 0x064e3b, waitingPassengers: 22 },
  { name: 'Dworzec Wschodni', platformLayout: 'island', accentHex: 0x14b8a6, wallBaseHex: 0x0f172a, waitingPassengers: 26 },
  { name: 'Mińska', platformLayout: 'island', accentHex: 0x06b6d4, wallBaseHex: 0x1e293b, waitingPassengers: 15 },
  { name: 'Rondo Wiatraczna', platformLayout: 'island', accentHex: 0x10b981, wallBaseHex: 0x065f46, waitingPassengers: 24 },
  { name: 'Ostrobramska', platformLayout: 'island', accentHex: 0x2dd4bf, wallBaseHex: 0x134e4a, waitingPassengers: 18 },
  { name: 'Jana Nowaka-Jeziorańskiego', platformLayout: 'island', accentHex: 0x34d399, wallBaseHex: 0x1e293b, waitingPassengers: 16 },
  { name: 'Gocław', platformLayout: 'island', accentHex: 0x10b981, wallBaseHex: 0x022c22, waitingPassengers: 21 },
];

export const WARSAW_M2_M3_CONNECTOR_SEEDS: readonly IStationSeed[] = [
  ...WARSAW_M2_SEEDS.slice(0, 8),
  ...WARSAW_M3_SEEDS.slice(1),
];

export const WARSAW_MUSEUM_NIGHT_SEEDS: readonly IStationSeed[] = [
  WARSAW_M1_SEEDS[0],
  WARSAW_M1_SEEDS[6],
  WARSAW_M1_SEEDS[10],
  WARSAW_M1_SEEDS[11],
  WARSAW_M1_SEEDS[12],
  WARSAW_M2_SEEDS[9],
  WARSAW_M2_SEEDS[8],
  WARSAW_M2_SEEDS[7],
  WARSAW_M3_SEEDS[1],
  WARSAW_M3_SEEDS[3],
  WARSAW_M3_SEEDS[6],
];

export function buildStationsFromSeeds(
  prefix: MetroLineId,
  seeds: readonly IStationSeed[],
): readonly IStationSpec[] {
  return seeds.map((seed, index) => ({
    id: index + 1,
    name: seed.name,
    code: seed.code ?? `${prefix}-${String(index + 1).padStart(2, '0')}`,
    distanceM: (index + 1) * STATION_SPACING_M,
    stopZoneHalfWidthM: STOP_ZONE_HALF_WIDTH_M,
    platformLengthM: PLATFORM_LENGTH_M,
    platformLayout: seed.platformLayout,
    platformSide: seed.platformLayout === 'side' ? 'right' : 'left',
    accentHex: seed.accentHex,
    wallBaseHex: seed.wallBaseHex,
    waitingPassengers: seed.waitingPassengers,
  }));
}

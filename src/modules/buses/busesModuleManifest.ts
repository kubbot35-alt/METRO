import {
  coreAssetRegistry,
  defaultHubSaveManager,
  type ITransportModule,
  type ITransportModuleMetadata,
  type ITransportModuleXpSummary,
} from '../../core';

export const BUSES_MODULE_METADATA: ITransportModuleMetadata = {
  id: 'buses',
  code: 'MZA · WTP',
  titlePl: 'Autobusy MZA / WTP',
  titleEn: 'MZA / WTP Buses',
  subtitlePl:
    '3 grywalne autobusy (Solaris Urbino 12E #5842, przegubowy Urbino 18 #8832 i Ikarus 280.26 #5740 z 5-biegowym manualem), 3 linie (175, 179 oraz Nocna N37 ze Zlotem na Dw. Centralnym), Plac Manewrowy MZA R-1 i Tryb Pasażera.',
  subtitleEn:
    '3 playable buses (Solaris Urbino 12E #5842, articulated Urbino 18 #8832 & Ikarus 280.26 #5740 with 5-speed manual), 3 lines (175, 179 & Night N37 with Dw. Centralny Gathering), MZA R-1 Academy Yard & Passenger Mode.',
  statusLabelPl: 'v2.0 AKTYWNE (3 POJAZDY · 3 LINIE + N37 + R-1)',
  statusLabelEn: 'v2.0 ACTIVE (3 BUSES · 3 LINES + N37 + R-1)',
  status: 'active',
  version: '2.0.0',
  plannedVehicles: [
    'Solaris Urbino 12 Electric (#5842)',
    'Solaris Urbino 18 Diesel (#8832)',
    'Ikarus 280.26 (#5740)',
  ],
  routeSummaryPl: '3 Pojazdy · Linie 175, 179, Nocna N37 (Zlot) · Akademia R-1 · Tryb Pasażera',
  routeSummaryEn: '3 Buses · Lines 175, 179, Night N37 (Zlot) · R-1 Academy · Passenger Mode',
  accentHex: '#38bdf8',
};

export const BUSES_MODULE_MANIFEST: ITransportModule = {
  id: 'buses',
  metadata: BUSES_MODULE_METADATA,
  cleanup(): void {
    coreAssetRegistry.disposeModule('buses');
  },
  readXpSummary(): ITransportModuleXpSummary {
    const profile = defaultHubSaveManager.loadHubProfile();
    return {
      moduleId: 'buses',
      xp: profile.buses.xp,
      distanceKm: profile.buses.totalDistanceKm,
      completedRuns: profile.buses.completedCourses,
      licensesCount: profile.buses.unlockedBuses.length,
    };
  },
};

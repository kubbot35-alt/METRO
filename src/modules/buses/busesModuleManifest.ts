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
    '3 grywalne autobusy (Solaris Urbino 12 Electric #5842, przegubowy Urbino 18 Diesel #8832 oraz kultowy Ikarus 280.26 #5740 z 5-biegowym manualem), 2 trasy (Linia 175 + Linia 179) oraz Zajezdnia R-1 Woronicza.',
  subtitleEn:
    '3 playable buses (Solaris Urbino 12 Electric #5842, articulated Urbino 18 Diesel #8832 & classic Ikarus 280.26 #5740 with 5-speed manual), 2 routes (Line 175 + Line 179) & R-1 Woronicza Depot.',
  statusLabelPl: 'v2.0 AKTYWNE (3 POJAZDY · 2 LINIE + R-1)',
  statusLabelEn: 'v2.0 ACTIVE (3 BUSES · 2 LINES + R-1)',
  status: 'active',
  version: '2.0.0',
  plannedVehicles: [
    'Solaris Urbino 12 Electric (#5842)',
    'Solaris Urbino 18 Diesel (#8832)',
    'Ikarus 280.26 (#5740)',
  ],
  routeSummaryPl: '3 Pojazdy · 2 Linie (Linia 175 + Linia 179) · Zajezdnia R-1 Woronicza',
  routeSummaryEn: '3 Buses · 2 Lines (Line 175 + Line 179) · R-1 Woronicza Depot',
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

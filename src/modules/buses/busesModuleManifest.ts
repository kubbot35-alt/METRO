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
    '2 grywalne autobusy (Solaris Urbino 12 Electric #5842 z ładowarką 450 kW + 18-metrowy przegubowy Solaris Urbino 18 Diesel #8832 z automatem ZF), 2 trasy (Linia 175 Lotnisko ↔ Pl. Piłsudskiego + Linia 179 Ursynów ↔ Kabaty) oraz Zajezdnia R-1 Woronicza.',
  subtitleEn:
    '2 playable buses (Solaris Urbino 12 Electric #5842 with 450 kW charger + 18m articulated Solaris Urbino 18 Diesel #8832 with ZF automatic), 2 routes (Line 175 Airport ↔ Piłsudski Sq. + Line 179 Ursynów ↔ Kabaty) & R-1 Woronicza Depot.',
  statusLabelPl: 'v1.4 AKTYWNE (2 POJAZDY · 2 LINIE + R-1)',
  statusLabelEn: 'v1.4 ACTIVE (2 BUSES · 2 LINES + R-1)',
  status: 'active',
  version: '1.4.0',
  plannedVehicles: ['Solaris Urbino 12 Electric (#5842)', 'Solaris Urbino 18 Diesel (#8832)'],
  routeSummaryPl: '2 Pojazdy · 2 Linie (Linia 175 + Linia 179) · Zajezdnia R-1 Woronicza',
  routeSummaryEn: '2 Buses · 2 Lines (Line 175 + Line 179) · R-1 Woronicza Depot',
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

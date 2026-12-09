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
  subtitlePl: 'Moduł autobusowy w architekturze WTP: Solaris Urbino 12 Electric i przegubowy Solaris Urbino 18.',
  subtitleEn: 'Modular MZA/WTP bus simulator architecture: Solaris Urbino 12 Electric & articulated Solaris Urbino 18.',
  statusLabelPl: 'WKRÓTCE – ETAP 3',
  statusLabelEn: 'COMING SOON – STAGE 3',
  status: 'planned',
  version: '0.2.0-skeleton',
  plannedVehicles: ['Solaris Urbino 12 Electric', 'Solaris Urbino 18 Electric', 'Solaris Urbino 18 CNG'],
  routeSummaryPl: 'Linie 175 · 180 · 523 · Zajezdnia MZA R-1 Woronicza',
  routeSummaryEn: 'Lines 175 · 180 · 523 · MZA R-1 Woronicza Depot',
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

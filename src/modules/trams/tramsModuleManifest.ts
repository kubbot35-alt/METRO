import {
  coreAssetRegistry,
  defaultHubSaveManager,
  type ITransportModule,
  type ITransportModuleMetadata,
  type ITransportModuleXpSummary,
} from '../../core';

export const TRAMS_MODULE_METADATA: ITransportModuleMetadata = {
  id: 'trams',
  code: 'TW · 600V DC',
  titlePl: 'Tramwaje Warszawskie',
  titleEn: 'Warsaw Trams',
  subtitlePl: 'Moduł tramwajowy w architekturze WTP: Konstal 105Na, Pesa Swing 120Na i Hyundai 140N Warsolino.',
  subtitleEn: 'Modular Warsaw Tram simulator architecture: Konstal 105Na, Pesa Swing 120Na & Hyundai 140N Warsolino.',
  statusLabelPl: 'WKRÓTCE – ETAP 2',
  statusLabelEn: 'COMING SOON – STAGE 2',
  status: 'planned',
  version: '0.2.0-skeleton',
  plannedVehicles: ['Konstal 105Na', 'Pesa 120Na Swing', 'Hyundai 140N'],
  routeSummaryPl: 'Linie 9 · 17 · 33 · Zajezdnia R-3 Mokotów / R-5 Annopol',
  routeSummaryEn: 'Lines 9 · 17 · 33 · R-3 Mokotów / R-5 Annopol Depots',
  accentHex: '#d61f2c',
};

export const TRAMS_MODULE_MANIFEST: ITransportModule = {
  id: 'trams',
  metadata: TRAMS_MODULE_METADATA,
  cleanup(): void {
    coreAssetRegistry.disposeModule('trams');
  },
  readXpSummary(): ITransportModuleXpSummary {
    const profile = defaultHubSaveManager.loadHubProfile();
    return {
      moduleId: 'trams',
      xp: profile.trams.xp,
      distanceKm: profile.trams.totalDistanceKm,
      completedRuns: profile.trams.completedCourses,
      licensesCount: profile.trams.unlockedTrams.length,
    };
  },
};

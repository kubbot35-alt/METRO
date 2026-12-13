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
  subtitlePl:
    '3 realistyczne składy 3D (Pesa 120Na „Swing”, Konstal 105Na „Akwarium” i Hyundai 140N „Warsolino”), Zajezdnia R-3 Mokotów (ul. Woronicza) z procedurą wyjazdu oraz Linie 17 i 9.',
  subtitleEn:
    '3 realistic 3D consists (Pesa 120Na "Swing", Konstal 105Na & Hyundai 140N "Warsolino"), R-3 Mokotów Depot (Woronicza St.) with pull-out procedure, and Lines 17 & 9.',
  statusLabelPl: 'v2.1 AKTYWNE · R-3',
  statusLabelEn: 'v2.1 ACTIVE · R-3',
  status: 'active',
  version: '2.1.0',
  plannedVehicles: [
    'Pesa 120Na Swing (#3148)',
    'Konstal 105Na (#1252+1251)',
    'Hyundai 140N Warsolino (#4205)',
  ],
  routeSummaryPl: 'Zajezdnia R-3 Mokotów · 3 Składy 3D · Linie 17 i 9 · Fizyka 600V DC',
  routeSummaryEn: 'R-3 Mokotów Depot · 3 3D Consists · Lines 17 & 9 · 600V DC Physics',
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
      licensesCount: Math.max(1, profile.trams.unlockedTrams.length),
    };
  },
};

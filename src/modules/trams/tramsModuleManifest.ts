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
    '3 grywalne składy (Pesa 120Na „Swing” #3148, Konstal 105Na #1252+1251 i dwukierunkowy Hyundai 140N #4205), Linie 9 i 17, Zajezdnia & Plac Manewrowy R-3 Mokotów oraz Tryb Pasażera z kasownikiem ZTM.',
  subtitleEn:
    '3 playable consists (Pesa 120Na "Swing" #3148, Konstal 105Na #1252+1251 & bidirectional Hyundai 140N #4205), Lines 9 & 17, R-3 Mokotów Depot & Academy Yard, plus Passenger Mode with ZTM validator.',
  statusLabelPl: 'v2.0 AKTYWNE (3 SKŁADY · 2 LINIE + AKADEMIA R-3)',
  statusLabelEn: 'v2.0 ACTIVE (3 CONSISTS · 2 LINES + R-3 ACADEMY)',
  status: 'active',
  version: '2.0.0',
  plannedVehicles: [
    'Pesa 120Na Swing (#3148)',
    'Konstal 105Na (#1252+1251)',
    'Hyundai 140N Warsolino (#4205)',
  ],
  routeSummaryPl: '3 Składy · Linie 9 i 17 · Akademia R-3 Mokotów · Tryb Pasażera',
  routeSummaryEn: '3 Consists · Lines 9 & 17 · R-3 Mokotów Academy · Passenger Mode',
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

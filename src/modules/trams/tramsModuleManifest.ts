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
    '3 grywalne składy (Pesa 120Na „Swing” #3148, dwuwagonowy Konstal 105Na #1252+1251 oraz dwukierunkowy Hyundai 140N „Warsolino” #4205), 2 trasy (Linia 9 + Linia 17) oraz Zajezdnia R-3 Mokotów (Cold & Dark).',
  subtitleEn:
    '3 playable consists (Pesa 120Na "Swing" #3148, 2-car Konstal 105Na #1252+1251 & bidirectional Hyundai 140N "Warsolino" #4205), 2 routes (Line 9 + Line 17) & R-3 Mokotów Depot (Cold & Dark).',
  statusLabelPl: 'v2.0 AKTYWNE (3 SKŁADY · 2 LINIE + R-3)',
  statusLabelEn: 'v2.0 ACTIVE (3 CONSISTS · 2 LINES + R-3)',
  status: 'active',
  version: '2.0.0',
  plannedVehicles: [
    'Pesa 120Na Swing (#3148)',
    'Konstal 105Na (#1252+1251)',
    'Hyundai 140N Warsolino (#4205)',
  ],
  routeSummaryPl: '3 Składy · 2 Linie (Linia 9 + Linia 17) · Zajezdnia R-3 Mokotów',
  routeSummaryEn: '3 Consists · 2 Lines (Line 9 + Line 17) · R-3 Mokotów Depot',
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

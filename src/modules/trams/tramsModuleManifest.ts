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
    '2 grywalne składy (Pesa 120Na „Swing” #3148 + dwuwagonowy Konstal 105Na #1252+1251), 2 trasy (Linia 9 przez Most Poniatowskiego + Linia 17 ze Służewca przez Wołoską do Ronda ONZ) oraz Zajezdnia R-3 Mokotów (Cold & Dark).',
  subtitleEn:
    '2 playable consists (Pesa 120Na "Swing" #3148 + 2-car Konstal 105Na #1252+1251), 2 routes (Line 9 over Poniatowski Bridge + Line 17 from Służewiec via Wołoska to Rondo ONZ) & R-3 Mokotów Depot (Cold & Dark).',
  statusLabelPl: 'v1.4 AKTYWNE (2 SKŁADY · 2 LINIE + R-3)',
  statusLabelEn: 'v1.4 ACTIVE (2 CONSISTS · 2 LINES + R-3)',
  status: 'active',
  version: '1.4.0',
  plannedVehicles: ['Pesa 120Na Swing (#3148)', 'Konstal 105Na (#1252+1251)'],
  routeSummaryPl: '2 Składy · 2 Linie (Linia 9 + Linia 17) · Zajezdnia R-3 Mokotów',
  routeSummaryEn: '2 Consists · 2 Lines (Line 9 + Line 17) · R-3 Mokotów Depot',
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

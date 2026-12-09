import {
  defaultHubSaveManager,
  type ITransportModule,
  type ITransportModuleMetadata,
  type ITransportModuleXpSummary,
} from '../../core';
import { cleanupMetroRuntime } from './metroCleanup';

export const METRO_MODULE_METADATA: ITransportModuleMetadata = {
  id: 'metro',
  code: 'M1 · M2 · M3',
  titlePl: 'Metro Warszawskie',
  titleEn: 'Warsaw Metro',
  subtitlePl: 'Linie M1, pełne M2 (STP Karolin), M3 z drzwiami PSD, 4 pociągi z klikalnymi kabinami 3D, OCC 2.0 i TCMS 2.0.',
  subtitleEn: 'Lines M1, full M2 (STP Karolin), M3 with PSD platform doors, 4 playable trains with clickable 3D cabs, OCC 2.0 & TCMS 2.0.',
  statusLabelPl: 'v1.0 AKTYWNE',
  statusLabelEn: 'v1.0 ACTIVE',
  status: 'active',
  version: '1.0.0',
  plannedVehicles: ['Seria 81', 'Alstom Metropolis 98B', 'Siemens Inspiro', 'Škoda Varsovia'],
  routeSummaryPl: 'M1 Kabaty–Młociny · M2 Karolin–Bródno · M3 Stadion–Gocław · STP',
  routeSummaryEn: 'M1 Kabaty–Młociny · M2 Karolin–Bródno · M3 Stadion–Gocław · Depots',
  accentHex: '#f5c71a',
};

export const METRO_MODULE_MANIFEST: ITransportModule = {
  id: 'metro',
  metadata: METRO_MODULE_METADATA,
  cleanup(): void {
    cleanupMetroRuntime();
  },
  readXpSummary(): ITransportModuleXpSummary {
    const profile = defaultHubSaveManager.loadHubProfile();
    return {
      moduleId: 'metro',
      xp: profile.metro.xp,
      distanceKm: profile.metro.totalDistanceKm,
      completedRuns: profile.metro.completedCourses,
      licensesCount: profile.metro.licensesCount,
    };
  },
};

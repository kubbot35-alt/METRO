import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  CoreAssetRegistry,
  generateDailyMultimodalContracts,
  HUB_PROFILE_STORAGE_KEY,
  HUB_SAVE_VERSION,
  HubSaveManager,
  SharedAudioBus,
} from '../core';
import { WTP_NETWORK_CATALOG } from '../hub/wtpNetworkCatalog';
import {
  ACHIEVEMENTS_STORAGE_KEY,
  DAILY_SHIFT_STORAGE_KEY,
  exportCareerBackupJson,
} from './careerBackupService';
import { DRIVER_PROFILE_STORAGE_KEY } from './driverProfile';
import { SETTINGS_STORAGE_KEY } from './settingsService';
import { BUSES_MODULE_MANIFEST } from '../modules/buses/busesModuleManifest';
import { METRO_MODULE_MANIFEST } from '../modules/metro/metroModuleManifest';
import { TRAMS_MODULE_MANIFEST } from '../modules/trams/tramsModuleManifest';

class MemoryStorage {
  private readonly store = new Map<string, string>();
  public getItem(key: string): string | null { return this.store.get(key) ?? null; }
  public setItem(key: string, value: string): void { this.store.set(key, value); }
  public removeItem(key: string): void { this.store.delete(key); }
}

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...collectTsFiles(full));
    else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) results.push(full);
  }
  return results;
}

test('HubSaveManager migrates legacy Metro v1.0 saves non-destructively to 2.0.0-hub', () => {
  const storage = new MemoryStorage();
  storage.setItem(DRIVER_PROFILE_STORAGE_KEY, JSON.stringify({
    saveVersion: '1.0.0',
    totalDistanceKm: 128.4,
    totalPassengers: 4200,
    completedCourses: 14,
    totalDriveTimeSec: 16400,
    highestGrade: 'S',
    punctualArrivals: 92,
    totalArrivals: 100,
    xp: 2850,
    licensedTrains: ['seria81', 'inspiro', 'varsovia'],
  }));
  storage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify([{ id: 'first_station_stop', unlockedAtIso: '2026-01-01T10:00:00Z' }]));
  storage.setItem(DAILY_SHIFT_STORAGE_KEY, JSON.stringify({ streakDays: 5, lastCompletedDateIso: '2026-12-08' }));
  storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ language: 'en', graphicsQuality: 'high' }));

  const manager = new HubSaveManager(storage);
  const migrated = manager.loadHubProfile();

  assert.equal(migrated.saveVersion, HUB_SAVE_VERSION);
  assert.equal(migrated.migratedFromVersion, '1.0.0');
  assert.equal(migrated.totalXp, 2850);
  assert.equal(migrated.metro.totalDistanceKm, 128.4);
  assert.equal(migrated.metro.licensesCount, 3);
  assert.equal(migrated.metro.achievementsCount, 1);
  assert.equal(migrated.metro.dailyStreakDays, 5);
  assert.ok(storage.getItem(HUB_PROFILE_STORAGE_KEY) !== null);
  assert.ok(storage.getItem(DRIVER_PROFILE_STORAGE_KEY) !== null);

  const afterTrams = manager.recordModuleXp('trams', 400, 12.5, {
    vehicleId: 'konstal_105na',
    coldDarkDepotId: 'r3_mokotow',
    flawless95: true,
  });
  assert.equal(afterTrams.totalXp, 3250);
  assert.equal(afterTrams.trams.xp, 400);
  assert.equal(afterTrams.trams.totalDistanceKm, 12.5);

  const afterBuses = manager.recordModuleXp('buses', 350, 9.2, {
    vehicleId: 'solaris_urbino_18_diesel',
    coldDarkDepotId: 'r1_woronicza',
    flawless95: true,
  });
  // Master Dispatcher unlocked + all 4 Multimodal Badges unlocked + 3/3 daily contracts bonus (+500 XP)
  assert.equal(afterBuses.isMasterDispatcherUnlocked, true);
  assert.equal(afterBuses.multimodalBadges.includes('master_rails_and_asphalt'), true);
  assert.equal(afterBuses.multimodalBadges.includes('prl_classic_and_modern'), true);
  assert.equal(afterBuses.multimodalBadges.includes('flawless_service'), true);
  assert.equal(afterBuses.multimodalBadges.includes('king_of_depots'), true);
  assert.equal(afterBuses.dailyContractsState.bonusClaimed, true);
  assert.equal(afterBuses.dailyContractsState.multimodalStreakDays, 1);
});

test('HubSaveManager persists Surface Livery Studio fleet numbers & presets across JSON export/import', () => {
  const sourceStorage = new MemoryStorage();
  sourceStorage.setItem(DRIVER_PROFILE_STORAGE_KEY, JSON.stringify({ xp: 1500, totalDistanceKm: 42.2, completedCourses: 6, licensedTrains: ['varsovia'] }));
  const sourceMgr = new HubSaveManager(sourceStorage);
  sourceMgr.setDriverName('Jan Kowalski');
  sourceMgr.recordModuleXp('buses', 300, 18.0);
  sourceMgr.updateSurfaceVehicleLivery('konstal_105na', {
    fleetNumber: '#2001+2000',
    presetId: 'historic_cream',
  });
  const v2Json = sourceMgr.exportHubProfileJson();

  const targetStorage = new MemoryStorage();
  const targetMgr = new HubSaveManager(targetStorage);
  const v2Res = targetMgr.importHubProfileJson(v2Json);
  assert.equal(v2Res.ok, true);
  if (v2Res.ok) {
    assert.equal(v2Res.importedFormat, 'hub-v2');
    assert.equal(v2Res.profile.driverName, 'Jan Kowalski');
    assert.equal(v2Res.profile.totalXp, 1800);
    assert.equal(v2Res.profile.buses.xp, 300);
    assert.equal(v2Res.profile.surfaceLiveries.konstal_105na.fleetNumber, '#2001+2000');
    assert.equal(v2Res.profile.surfaceLiveries.konstal_105na.presetId, 'historic_cream');
  }

  const legacyJson = exportCareerBackupJson(sourceStorage);
  const legacyTarget = new HubSaveManager(new MemoryStorage());
  const legacyRes = legacyTarget.importHubProfileJson(legacyJson);
  assert.equal(legacyRes.ok, true);
  if (legacyRes.ok) {
    assert.equal(legacyRes.importedFormat, 'metro-v1');
    assert.equal(legacyRes.profile.metro.xp, 1500);
  }
});

test('Deterministic Europe/Warsaw Daily Mixed Duty generator produces 3 contracts and WTP Network Map covers 7 routes + 4 depots', () => {
  const contracts = generateDailyMultimodalContracts('2026-12-09');
  assert.equal(contracts.length, 3);
  assert.deepEqual(contracts.map((c) => c.moduleId), ['metro', 'trams', 'buses']);

  const routes = WTP_NETWORK_CATALOG.filter((n) => n.kind === 'route');
  const depots = WTP_NETWORK_CATALOG.filter((n) => n.kind === 'depot');
  assert.equal(routes.length, 7);
  assert.equal(depots.length, 4);
  assert.deepEqual(routes.map((r) => r.code), ['M1', 'M2', 'M3', '9', '17', '175', '179']);
});

test('CoreAssetRegistry disposes 100% of resources cleanly across 5 consecutive Metro mount/unmount cycles', () => {
  const registry = new CoreAssetRegistry();
  let disposeCalls = 0;
  for (let cycle = 0; cycle < 5; cycle += 1) {
    registry.register('metro', `geo-${cycle}`, { dispose: () => { disposeCalls += 1; } }, 'geometry');
    registry.register('metro', `mat-${cycle}`, { dispose: () => { disposeCalls += 1; } }, 'material');
    registry.register('metro', `tex-${cycle}`, { dispose: () => { disposeCalls += 1; } }, 'texture');
    registry.register('metro', `rt-${cycle}`, { dispose: () => { disposeCalls += 1; } }, 'renderTarget');
    assert.equal(registry.getStats().trackedCount, 4);

    const disposedNow = registry.disposeModule('metro');
    assert.equal(disposedNow, 4);
    assert.equal(registry.getStats().trackedCount, 0);
  }
  assert.equal(disposeCalls, 20);
  assert.equal(registry.getStats().totalDisposed, 20);
});

test('SharedAudioBus silences and disposes registered audio endpoints without leaks', () => {
  const bus = new SharedAudioBus();
  let silenced = 0;
  let disposed = 0;
  bus.registerActiveEndpoint('metro-audio', {
    silence: () => { silenced += 1; },
    dispose: () => { disposed += 1; },
  });
  assert.equal(bus.getActiveEndpointCount(), 1);
  bus.stopAllAudioAndSpeech();
  assert.equal(bus.getActiveEndpointCount(), 0);
  assert.equal(silenced, 1);
  assert.equal(disposed, 1);
});

test('Trams and Buses modules strictly import zero files from Metro module, and domain layers remain pure TypeScript', () => {
  const tramsDir = path.resolve(process.cwd(), 'src/modules/trams');
  const busesDir = path.resolve(process.cwd(), 'src/modules/buses');
  const files = [...collectTsFiles(tramsDir), ...collectTsFiles(busesDir)];
  assert.ok(files.length >= 14, 'Expected full module directories for trams and buses');

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(/modules\/metro/.test(content), false, `Forbidden Metro import in ${file}`);
    assert.equal(
      /\.\.\/\.\.\/(scene|models|hooks|game|engine)\/|\.\.\/\.\.\/audio\/(?!(?:AudioManager|AnnouncementSystem)\b)/.test(content),
      false,
      `Forbidden direct Metro engine import in ${file}`,
    );
  }

  const pureDomainFiles = [
    ...collectTsFiles(path.join(tramsDir, 'routes')),
    ...collectTsFiles(path.join(tramsDir, 'physics')),
    ...collectTsFiles(path.join(busesDir, 'routes')),
    ...collectTsFiles(path.join(busesDir, 'physics')),
  ];
  for (const file of pureDomainFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(/from ['"]three['"]/.test(content), false, `Forbidden Three.js import in pure domain file ${file}`);
  }
});

test('All three ITransportModule manifests expose valid metadata and cleanup hooks', () => {
  const manifests = [METRO_MODULE_MANIFEST, TRAMS_MODULE_MANIFEST, BUSES_MODULE_MANIFEST];
  assert.deepEqual(manifests.map((m) => m.id), ['metro', 'trams', 'buses']);
  assert.equal(METRO_MODULE_MANIFEST.metadata.status, 'active');
  assert.equal(TRAMS_MODULE_MANIFEST.metadata.status, 'active');
  assert.equal(BUSES_MODULE_MANIFEST.metadata.status, 'active');
  for (const manifest of manifests) {
    assert.doesNotThrow(() => manifest.cleanup());
  }
});

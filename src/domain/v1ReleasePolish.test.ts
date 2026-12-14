import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CURRENT_SAVE_VERSION,
  mergeWithDefaults,
  migrateVersionedSave,
  readSaveVersion,
  stampVersionedSave,
} from './saveSchemaMigration';
import {
  exportCareerBackupJson,
  importCareerBackupJson,
} from '../game/career/careerBackupService';
import { DriverProfileService, EMPTY_DRIVER_PROFILE } from '../game/career/driverProfile';
import {
  DEFAULT_GAME_SETTINGS,
  SETTINGS_STORAGE_KEY,
  SettingsStorageService,
  createAutoDetectedGameSettings,
} from '../game/persistence/settingsService';
import { WtpLiveService } from '../game/services/wtp/wtpLiveService';
import { DEFAULT_EXPOSURE_PERCENT, detectDefaultGraphicsQuality } from './graphicsCalibration';
import { dispatchOneShotKey } from '../input/queuedActionsState';

function createMemoryStorage(): {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  readonly rawMap: Map<string, string>;
} {
  const rawMap = new Map<string, string>();
  return {
    rawMap,
    getItem(key: string): string | null {
      return rawMap.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      rawMap.set(key, value);
    },
  };
}

describe('v1.0 Release Polish — Save Schema Migration & Defaults', () => {
  it('merges partial legacy saves with defaults without losing valid fields', () => {
    const legacy = { xp: 1450, highestGrade: 'A', unknownLegacyFlag: true };
    const merged = mergeWithDefaults(legacy, EMPTY_DRIVER_PROFILE);
    assert.equal(merged.xp, 1450);
    assert.equal(merged.highestGrade, 'A');
    assert.equal(merged.completedCourses, 0);
    assert.equal(merged.totalDistanceKm, 0);
  });

  it('rejects mismatched primitive types during mergeWithDefaults and falls back safely', () => {
    const corrupted = { masterVolume: 'loud', exposurePercent: 'bad', language: 123 };
    const merged = mergeWithDefaults(corrupted, DEFAULT_GAME_SETTINGS);
    assert.equal(merged.masterVolume, DEFAULT_GAME_SETTINGS.masterVolume);
    assert.equal(merged.exposurePercent, DEFAULT_EXPOSURE_PERCENT);
    assert.equal(merged.language, 'pl');
  });

  it('stamps and reads saveVersion 1.0.0 and detects legacy schemaVersion 1', () => {
    const stamped = stampVersionedSave({ xp: 200 });
    assert.equal(stamped.saveVersion, CURRENT_SAVE_VERSION);
    assert.equal(readSaveVersion(stamped), '1.0.0');
    assert.equal(readSaveVersion({ schemaVersion: 1 }), '0.9.0');
    assert.equal(readSaveVersion(null), null);
  });

  it('migrateVersionedSave merges then sanitizes cleanly', () => {
    const result = migrateVersionedSave(
      { count: 7 },
      { count: 0, label: 'default' },
      (raw) => {
        const obj = raw as { count: number; label: string };
        return { count: Math.min(5, obj.count), label: obj.label };
      },
    );
    assert.deepEqual(result, { count: 5, label: 'default' });
  });

  it('SettingsStorageService writes saveVersion 1.0.0 and migrates partial legacy settings', () => {
    const storage = createMemoryStorage();
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ language: 'en', masterVolume: 0.5 }));
    const service = new SettingsStorageService(storage);
    const loaded = service.load();
    assert.equal(loaded.language, 'en');
    assert.equal(loaded.masterVolume, 0.5);
    assert.equal(loaded.exposurePercent, DEFAULT_EXPOSURE_PERCENT);
    assert.equal(loaded.hudMode, 'full');

    service.save(loaded);
    const persisted = JSON.parse(storage.rawMap.get(SETTINGS_STORAGE_KEY) ?? '{}') as Record<string, unknown>;
    assert.equal(persisted.saveVersion, '1.0.0');
  });

  it('DriverProfileService stamps saveVersion 1.0.0 on save', () => {
    const storage = createMemoryStorage();
    const service = new DriverProfileService(storage);
    service.addBonusXp(320);
    const raw = storage.rawMap.get('warsaw_metro_driver_profile_v1') ?? '{}';
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    assert.equal(parsed.saveVersion, '1.0.0');
    assert.equal(parsed.xp, 320);
  });

  it('CareerBackup exports saveVersion 1.0.0 and imports legacy schemaVersion 1 partial saves', () => {
    const storage = createMemoryStorage();
    const exportedJson = exportCareerBackupJson(storage, new Date('2026-12-09T12:00:00Z'));
    const exported = JSON.parse(exportedJson) as Record<string, unknown>;
    assert.equal(exported.saveVersion, '1.0.0');
    assert.equal(exported.schemaVersion, 1);

    const legacyImportJson = JSON.stringify({
      schemaVersion: 1,
      driverProfile: { xp: 900, completedCourses: 4 },
      settings: { language: 'en' },
    });
    const imported = importCareerBackupJson(legacyImportJson, storage);
    assert.equal(imported.ok, true);
    if (imported.ok) {
      assert.equal(imported.payload.saveVersion, '1.0.0');
      assert.equal(imported.summary.xp, 900);
      assert.equal(imported.payload.settings?.exposurePercent, DEFAULT_EXPOSURE_PERCENT);
    }
  });
});

describe('v1.0 Release Polish — Incognito Fallback & Help Key H', () => {
  it('WtpLiveService boots cleanly in incognito with empty storage and no API key', async () => {
    const storage = createMemoryStorage();
    const wtp = new WtpLiveService({ storage, autoPolling: false });
    assert.equal(wtp.getSnapshot().status, 'disabled');
    wtp.updateConfig({ enabled: true });
    const snap = await wtp.syncNow(true);
    assert.equal(snap.status, 'offline_fallback');
    assert.ok(snap.headwaysByLine.M1.headwaySec > 0);
    wtp.dispose();
  });

  it('Auto-detected settings calibrate exposure to 72% and adapt quality to viewport', () => {
    const auto = createAutoDetectedGameSettings();
    assert.equal(auto.exposurePercent, 72);
    assert.equal(detectDefaultGraphicsQuality({ viewportWidth: 1280, hasCoarsePointer: false }), 'high');
    assert.equal(detectDefaultGraphicsQuality({ viewportWidth: 390, hasCoarsePointer: true, deviceMemoryGb: 4 }), 'low');
  });

  it('plain KeyH cycles/hides HUD while Shift+KeyH does not trigger HUD or Help, and ? toggles Help', () => {
    let helpToggled = 0;
    let hudToggled = 0;
    const queued = new Set<Parameters<typeof dispatchOneShotKey>[5] extends Set<infer T> ? T : never>();
    const callbacks = {
      onPauseToggle: () => {},
      onRestartRequested: () => {},
      onStartRequested: () => {},
      onFirstInteraction: () => {},
      onMuteToggle: () => {},
      onHudModeCycle: () => {
        hudToggled += 1;
      },
      onHelpToggle: () => {
        helpToggled += 1;
      },
    };
    dispatchOneShotKey('KeyH', 'h', false, false, false, queued, callbacks);
    assert.equal(hudToggled, 1);
    assert.equal(helpToggled, 0);

    dispatchOneShotKey('KeyH', 'H', true, false, false, queued, callbacks);
    assert.equal(hudToggled, 1);
    assert.equal(helpToggled, 0);

    dispatchOneShotKey('Slash', '?', true, true, false, queued, callbacks);
    assert.equal(helpToggled, 1);
  });
});

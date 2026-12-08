import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeNextDailyStreak, DailyShiftService, formatUtcDateIso, getDailyShiftAssignment } from './dailyShiftSystem';
import { resolvePostProcessingFeatures } from './graphicsCalibration';
import { cycleHudVisibilityMode, getHudModeToastLabel, HUD_VISIBILITY_MODES } from './hudVisibilityMode';
import { LastTachographService } from './lastTachographStorage';
import { MetroSimulationEngine } from './metroSimulation';
import { MetroScoringRules } from './scoringRules';
import { DEFAULT_GAME_SETTINGS, sanitizeGameSettings, SettingsStorageService } from './settingsService';
import { SPECIAL_MODE_CARDS } from './specialModesCatalog';
import { MetroTrainPhysics } from './trainPhysics';
import { getTrainTechnicalSpecs } from './trainSpecsCatalog';

class MemoryStorage {
  private readonly store = new Map<string, string>();
  public getItem(key: string): string | null { return this.store.get(key) ?? null; }
  public setItem(key: string, value: string): void { this.store.set(key, value); }
}

describe('HUD visibility modes & special modes catalog', () => {
  it('cycles HUD modes full -> minimal -> clean -> full and localizes toasts', () => {
    assert.equal(HUD_VISIBILITY_MODES.length, 3);
    assert.equal(cycleHudVisibilityMode('full'), 'minimal');
    assert.equal(cycleHudVisibilityMode('minimal'), 'clean');
    assert.equal(cycleHudVisibilityMode('clean'), 'full');
    assert.match(getHudModeToastLabel('clean', 'pl'), /\[F1\]/);
    assert.match(getHudModeToastLabel('clean', 'en'), /\[F1\]/);
  });

  it('provides all 11 special mode cards and 3 train technical specs', () => {
    assert.equal(SPECIAL_MODE_CARDS.length, 11);
    assert.equal(getTrainTechnicalSpecs('varsovia').maxSpeedKmh, 90);
    assert.equal(getTrainTechnicalSpecs('inspiro').manufacturer, 'Siemens Mobility / Newag');
    assert.equal(getTrainTechnicalSpecs('seria81').massTons, 204);
  });
});

describe('DailyShiftSystem, LastTachographService & Settings overrides', () => {
  it('computes deterministic daily shift assignment and increments streak on consecutive days', () => {
    const day1 = new Date('2026-11-29T10:00:00Z');
    const day2 = new Date('2026-11-30T12:00:00Z');
    const a1 = getDailyShiftAssignment(day1);
    const a1Repeat = getDailyShiftAssignment(day1);
    assert.deepEqual(a1, a1Repeat);
    assert.equal(a1.dateIso, '2026-11-29');
    assert.equal(a1.xpBonusMultiplier, 2.0);

    const s1 = computeNextDailyStreak({ streakDays: 0, lastCompletedDateIso: null }, formatUtcDateIso(day1));
    assert.equal(s1.streakDays, 1);
    const sameDay = computeNextDailyStreak(s1, formatUtcDateIso(day1));
    assert.equal(sameDay.streakDays, 1);
    const s2 = computeNextDailyStreak(s1, formatUtcDateIso(day2));
    assert.equal(s2.streakDays, 2);
    const resetGap = computeNextDailyStreak(s2, '2026-12-03');
    assert.equal(resetGap.streakDays, 1);

    const svc = new DailyShiftService(new MemoryStorage());
    assert.equal(svc.loadStreak().streakDays, 0);
    assert.equal(svc.recordCompletion(day1).streakDays, 1);
    assert.equal(svc.recordCompletion(day2).streakDays, 2);
  });

  it('persists and reloads the latest tachograph snapshot cleanly', () => {
    const storage = new MemoryStorage();
    const tachoSvc = new LastTachographService(storage);
    assert.equal(tachoSvc.load(), null);
    const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
    sim.start();
    for (let i = 0; i < 30; i += 1) {
      sim.step({ throttleUp: true, throttleDown: false, serviceBrake: false, emergencyBrakePressed: false, toggleDoorsPressed: false, cycleCameraPressed: false, hornActive: false }, 0.05);
    }
    const saved = tachoSvc.saveFromSnapshot(sim.getSnapshot());
    assert.ok(saved !== null);
    assert.ok(saved.tachograph.samples.length > 0);
    assert.equal(tachoSvc.load()?.trainName, saved.trainName);
    assert.equal(tachoSvc.clear(), null);
  });

  it('sanitizes hudMode, bloomEnabled, aoEnabled, coldDarkHintsEnabled and resolves post-processing overrides', () => {
    const store = new SettingsStorageService(new MemoryStorage());
    assert.deepEqual(store.load(), DEFAULT_GAME_SETTINGS);
    const updated = sanitizeGameSettings({ hudMode: 'minimal', bloomEnabled: false, aoEnabled: false, coldDarkHintsEnabled: false });
    assert.equal(updated.hudMode, 'minimal');
    assert.equal(updated.bloomEnabled, false);
    assert.equal(updated.aoEnabled, false);
    assert.equal(updated.coldDarkHintsEnabled, false);
    const ultraFlags = resolvePostProcessingFeatures('ultra', false, true, { bloomEnabled: false, aoEnabled: false });
    assert.equal(ultraFlags.enableBloom, false);
    assert.equal(ultraFlags.enableGtao, false);
    assert.equal(ultraFlags.useComposer, true);
  });
});

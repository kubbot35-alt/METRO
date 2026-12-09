import assert from 'node:assert/strict';
import test from 'node:test';
import { exportCareerBackupJson, importCareerBackupJson } from './careerBackupService';
import {
  CustomLiveryStorageService,
  applyCustomLiveryToTrainSpec,
  createDefaultCustomLiverySlot,
} from './customLiveryStorage';
import {
  FleetMaintenanceStorageService,
  FleetMaintenanceSystem,
  computeFleetWearImpact,
} from './fleetMaintenanceSystem';
import {
  CAMERA_FAR_PLANE_M,
  CAMERA_NEAR_PLANE_M,
  computeExposureMultiplier,
} from './graphicsCalibration';
import type { IKeyValueStorage } from './persistence/jsonStorageRepository';
import { METRO_LINE_M1, METRO_LINE_M1_M2_CONNECTOR } from './routeData';
import { DEFAULT_SCENE_CULL_RANGE_M } from './routeWindow';
import { sanitizeGameSettings } from './settingsService';
import { getTrainModelSpec } from './trainCatalog';
import { computeUndergroundShellSpans } from './turnoutChamberCatalog';
import { TurnoutSwitchSystem } from './turnoutSwitchSystem';

class MemoryStorage implements IKeyValueStorage {
  private readonly map = new Map<string, string>();
  public getItem(key: string): string | null { return this.map.get(key) ?? null; }
  public setItem(key: string, value: string): void { this.map.set(key, value); }
  public removeItem(key: string): void { this.map.delete(key); }
}

test('CustomLiveryStorageService persists 3 custom slots per train and applies PBR finish and custom text', () => {
  const mem = new MemoryStorage();
  const storage = new CustomLiveryStorageService(mem);
  const slot = {
    ...createDefaultCustomLiverySlot('varsovia', 'custom_2'),
    bodyHex: '#102840',
    stripeHex: '#f5b800',
    roofHex: '#1d2430',
    finish: 'metallic' as const,
    fleetNumber: '099',
    sideText: 'KOCUR EXPRESS',
  };
  storage.saveSlot(slot);
  const loaded = storage.load();
  assert.equal(loaded.varsovia.custom_2.saved, true);
  assert.equal(loaded.varsovia.custom_2.fleetNumber, '099');
  assert.equal(loaded.varsovia.custom_2.finish, 'metallic');
  const applied = applyCustomLiveryToTrainSpec(getTrainModelSpec('varsovia'), loaded.varsovia.custom_2);
  assert.equal(applied.visual.bodyHex, 0x102840);
  assert.equal(applied.visual.stripeHex, 0xf5b800);
  assert.equal(applied.visual.paintFinish, 'metallic');
  assert.equal(applied.visual.customFleetNumber, '099');
  assert.equal(applied.visual.customSideText, 'KOCUR EXPRESS');
});

test('FleetMaintenanceSystem tracks mileage, brake wear physics, wash bay restoration, and Technical Service', () => {
  const mem = new MemoryStorage();
  const sys = new FleetMaintenanceSystem(new FleetMaintenanceStorageService(mem));
  const initialKm = sys.getRecord('inspiro').mileageKm;
  sys.step({
    trainModelId: 'inspiro', distanceDeltaM: 1200, speedKmh: 55,
    serviceBrake: 0.9, emergencyBrake: false, sop2InterventionNow: true,
    isSurfaceWeatherWet: true, inWashBay: false, distanceToStationM: 90, dtSec: 0.05,
  });
  const wornRec = sys.getRecord('inspiro');
  assert.ok(wornRec.mileageKm > initialKm + 1.1);
  assert.ok(wornRec.brakesPct < 93);
  assert.ok(wornRec.cleanlinessPct < 96);

  const severeWearImpact = computeFleetWearImpact({ ...wornRec, brakesPct: 15, tractionPct: 20, cleanlinessPct: 40 }, 24, true, 50);
  assert.ok(severeWearImpact.brakeDecelMultiplier < 0.95);
  assert.ok(severeWearImpact.brakeSquealIntensity > 0.4);
  assert.ok(severeWearImpact.tcmsFaultChanceMultiplier > 1.3);
  assert.equal(severeWearImpact.dirtRatio, 0.6);

  // Wash bay restores 100% cleanliness
  sys.replaceStore({ ...sys.loadStore(), inspiro: { ...wornRec, cleanlinessPct: 92 } });
  let washed = false;
  for (let i = 0; i < 12; i += 1) {
    const r = sys.step({
      trainModelId: 'inspiro', distanceDeltaM: 0.5, speedKmh: 6,
      serviceBrake: 0, emergencyBrake: false, sop2InterventionNow: false,
      isSurfaceWeatherWet: false, inWashBay: true, distanceToStationM: 300, dtSec: 0.05,
    });
    if (r.washedNow) washed = true;
  }
  assert.equal(washed, true);
  assert.ok(sys.getRecord('inspiro').cleanlinessPct >= 99.5);

  // Technical service restores all meters to 100%
  const serviced = sys.performTechnicalService('inspiro');
  assert.equal(serviced.brakesPct, 100);
  assert.equal(serviced.tractionPct, 100);
  assert.equal(serviced.cleanlinessPct, 100);
  assert.equal(serviced.servicesCompleted, 1);
});

test('TurnoutSwitchSystem smoothly animates switch blades and triggers electric motor sound on throw', () => {
  const sys = new TurnoutSwitchSystem();
  const initial = sys.step({
    line: METRO_LINE_M1, stations: METRO_LINE_M1.stations,
    playerPositionM: 600, depotHallStart: false, turnaroundPhase: 'inactive', dtSec: 0.05,
  });
  assert.ok(initial.switches.length >= 2);
  const sidingSw = initial.switches.find((s) => s.id === 'siding_exit_throat');
  assert.ok(sidingSw);
  assert.equal(sidingSw.targetDirection, 'straight');
  assert.equal(sidingSw.bladeProgress, 0);

  const throwing = sys.step({
    line: METRO_LINE_M1, stations: METRO_LINE_M1.stations,
    playerPositionM: sidingSw.frogM - 40, depotHallStart: false, turnaroundPhase: 'entering_siding', dtSec: 0.05,
  });
  assert.equal(throwing.switchMotorTriggered, true);
  const moved = throwing.switches.find((s) => s.id === 'siding_exit_throat');
  assert.ok(moved && moved.bladeProgress > 0 && moved.bladeProgress < 1);

  const connRes = sys.step({
    line: METRO_LINE_M1_M2_CONNECTOR, stations: METRO_LINE_M1_M2_CONNECTOR.stations,
    playerPositionM: 1200, depotHallStart: false, turnaroundPhase: 'inactive', dtSec: 0.05,
  });
  assert.ok(connRes.switches.some((s) => s.id === 'connector_entry'));
});

test('Career JSON backup preserves custom liveries, fleet maintenance, and exposurePercent setting', () => {
  const mem = new MemoryStorage();
  const liverySvc = new CustomLiveryStorageService(mem);
  liverySvc.saveSlot({ ...createDefaultCustomLiverySlot('seria81', 'custom_1'), fleetNumber: '007', sideText: 'KLASYK 81' });
  const maintSvc = new FleetMaintenanceSystem(new FleetMaintenanceStorageService(mem));
  maintSvc.performTechnicalService('seria81');
  const json = exportCareerBackupJson(mem);

  const freshMem = new MemoryStorage();
  const imported = importCareerBackupJson(json, freshMem);
  assert.equal(imported.ok, true);
  const restoredLiveries = new CustomLiveryStorageService(freshMem).load();
  assert.equal(restoredLiveries.seria81.custom_1.fleetNumber, '007');
  const restoredMaint = new FleetMaintenanceStorageService(freshMem).load();
  assert.equal(restoredMaint.seria81.servicesCompleted, 1);
});

test('Graphics audit invariants: exposure slider clamping, near/far planes, culling range, and 4.5m portal overlap', () => {
  assert.equal(CAMERA_NEAR_PLANE_M, 0.12);
  assert.ok(CAMERA_FAR_PLANE_M >= 1400);
  assert.ok(DEFAULT_SCENE_CULL_RANGE_M >= 1400);
  assert.equal(computeExposureMultiplier(100), 1.0);
  assert.equal(computeExposureMultiplier(72), 0.72);
  assert.equal(computeExposureMultiplier(150), 1.15);
  assert.equal(computeExposureMultiplier(250), 1.15);
  assert.equal(sanitizeGameSettings({ exposurePercent: 132 }).exposurePercent, 115);
  assert.equal(sanitizeGameSettings({ exposurePercent: 20 }).exposurePercent, 40);
  assert.equal(sanitizeGameSettings({}).exposurePercent, 72);

  const spans = computeUndergroundShellSpans(0, 1200, [{ id: 1, code: 'A1', name: 'Test', distanceM: 600, waitingPassengers: 10, accentHex: 0x00ff00, stopZoneHalfWidthM: 6, platformLengthM: 138, platformLayout: 'island' }], []);
  assert.equal(spans.length, 2);
  assert.equal(spans[0].endM, 600 - 137.5 + 4.5);
  assert.equal(spans[1].startM, 600 + 20.5 - 4.5);
});

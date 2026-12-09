import assert from 'node:assert/strict';
import test from 'node:test';
import { AiDeadlockWatchdog } from './aiDeadlockWatchdog';
import { ErrorRecoveryService } from './errorRecoveryStorage';
import { MetroSimulationEngine } from './metroSimulation';
import { canOpenDoorsWithPsd } from './platformScreenDoorsSystem';
import { LINE_M1_STATIONS, METRO_LINE_M1 } from './routeData';
import { MetroScoringRules } from './scoringRules';
import { TrafficDispatcherSystem } from './trafficDispatcherSystem';
import { MetroTrainPhysics } from './trainPhysics';
import { clampWalkLocalPosition } from './walkAroundHelpers';
import { LeadingTrainSystem } from '../engine/systems/leadingTrainSystem';
import { OppositeTrackTrafficSystem } from '../engine/systems/trafficSystem';
import { isEditableKeyboardTarget, isModalOrUiOverlayTarget } from '../input/pointerLockGuard';

test('AiDeadlockWatchdog recovers stalled AI outside player safe zone and ignores dwelling/player trains', () => {
  const wd = new AiDeadlockWatchdog({ recoveryTimeoutSec: 10, minSafeDistanceFromPlayerM: 90 });
  for (let i = 0; i < 25; i += 1) {
    assert.equal(
      wd.step('ai_close', {
        active: true, speedKmh: 0, isDwelling: false, isPlayerControlled: false,
        isManuallyHeld: false, distanceToPlayerM: 45, dtSec: 0.5,
      }),
      false,
    );
    assert.equal(
      wd.step('ai_dwell', {
        active: true, speedKmh: 0, isDwelling: true, isPlayerControlled: false,
        isManuallyHeld: false, distanceToPlayerM: 300, dtSec: 0.5,
      }),
      false,
    );
  }
  let recovered = false;
  for (let i = 0; i < 22; i += 1) {
    if (wd.step('ai_far', {
      active: true, speedKmh: 0, isDwelling: false, isPlayerControlled: false,
      isManuallyHeld: false, distanceToPlayerM: 220, dtSec: 0.5,
    })) {
      recovered = true;
      break;
    }
  }
  assert.equal(recovered, true);
  assert.equal(wd.getStuckDurationSec('ai_far'), 0);
});

test('LeadingTrainSystem and OppositeTrackTrafficSystem recover via deadlock watchdog when stalled far from player', () => {
  const leading = new LeadingTrainSystem(LINE_M1_STATIONS, () => 0.5);
  leading.forcePosition(1500, 0);
  for (let i = 0; i < 36; i += 1) {
    leading.step(0, 0, [], 0.5);
  }
  assert.ok(leading.getState().speedMs > 1, 'Leading AI train should recover speed instead of stalling forever');

  const oncoming = new OppositeTrackTrafficSystem(() => 0.5, LINE_M1_STATIONS);
  oncoming.forceSpawnAhead(0);
  for (let i = 0; i < 10; i += 1) {
    oncoming.step(0, 0.5);
  }
  assert.equal(oncoming.getState().active, true);
});

test('TrafficDispatcherSystem breaks long AI signal deadlock via watchdog while respecting manual holds', () => {
  const disp = new TrafficDispatcherSystem();
  disp.setActive(true, METRO_LINE_M1);
  const firstSignal = disp.getState().signals[0];
  assert.ok(firstSignal);
  disp.toggleSignalAspect(firstSignal.id);
  const startPositions = new Map(disp.getState().trains.map((t) => [t.id, t.positionM]));
  for (let i = 0; i < 400; i += 1) {
    disp.step(0.1);
  }
  const endState = disp.getState();
  const anyMoved = endState.trains.some((t) => Math.abs((startPositions.get(t.id) ?? t.positionM) - t.positionM) > 10);
  assert.equal(anyMoved, true);
});

test('ErrorRecoveryService clears corrupted save keys and keeps safe menu URL clean', () => {
  const map = new Map<string, string>([
    ['warsaw_metro_career_v1', '{broken'],
    ['metro_m1_settings_v1', '{bad'],
    ['metro_warszawa_custom_scenarios_v1', '[]'],
    ['unrelated_key', 'keep'],
  ]);
  const storageLike = {
    get length() { return map.size; },
    key(index: number) { return Array.from(map.keys())[index] ?? null; },
    removeItem(key: string) { map.delete(key); },
  };
  const service = new ErrorRecoveryService();
  const removed = service.clearCorruptedSaveData(storageLike);
  assert.equal(removed, 3);
  assert.equal(map.has('unrelated_key'), true);
  assert.equal(service.buildSafeMenuUrl('http://localhost:3000/?autostart=1&mode=exam#foo'), 'http://localhost:3000/');
});

test('Keyboard & UI pointer guards block shortcuts in editable inputs and block 3D bleed-through on HUD/modals', () => {
  const mkNode = (tagName: string, isContentEditable = false): EventTarget =>
    ({ tagName, isContentEditable } as unknown as EventTarget);
  assert.equal(isEditableKeyboardTarget(mkNode('INPUT')), true);
  assert.equal(isEditableKeyboardTarget(mkNode('TEXTAREA')), true);
  assert.equal(isEditableKeyboardTarget(mkNode('SELECT')), true);
  assert.equal(isEditableKeyboardTarget(mkNode('DIV', true)), true);
  assert.equal(isEditableKeyboardTarget(mkNode('CANVAS')), false);

  const mockCanvas = {} as unknown as HTMLCanvasElement;
  const mockButton = {} as unknown as EventTarget;
  assert.equal(isModalOrUiOverlayTarget(mockButton, mockCanvas), true);
  assert.equal(isModalOrUiOverlayTarget(mockCanvas as unknown as EventTarget, mockCanvas), false);
});

test('MetroSimulationEngine selectCameraPreset(1) cleanly resets Lean-Out [4], MCB [7], Coupler [8], and Railfan [9]', () => {
  const engine = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  engine.start();

  engine.toggleLeanOutMirrorView();
  assert.equal(engine.getSnapshot().cameraMode, 'mirror');

  engine.toggleCabinetView();
  assert.equal(engine.getSnapshot().equipmentCabinet?.cabinetViewActive, true);

  engine.toggleRailfanCamera();
  assert.equal(engine.getSnapshot().cameraMode, 'railfan');
  assert.equal(engine.getSnapshot().equipmentCabinet?.cabinetViewActive, false);

  engine.selectCameraPreset(1);
  const snap = engine.getSnapshot();
  assert.equal(snap.cameraMode, 'cab');
  assert.equal(snap.equipmentCabinet?.cabinetViewActive, false);
  assert.equal(snap.railfanCamera?.active, false);
  assert.equal(snap.rescueTowing.couplerCameraActive, false);
});

test('Walk-around bounds clamping and M3 PSD ±1.0 m W4 checks prevent out-of-bounds falls and soft-locks', () => {
  const tunnelClamped = clampWalkLocalPosition(-99, 500, 'tunnel', 1, false, false);
  assert.ok(tunnelClamped.x >= 1.86 && tunnelClamped.x <= 2.78);
  assert.ok(tunnelClamped.z >= -122 && tunnelClamped.z <= 14);
  assert.equal(tunnelClamped.thirdRailBlocked, true);

  const platformClamped = clampWalkLocalPosition(0.2, 50, 'som_station', 1, false, false);
  assert.ok(platformClamped.x >= 2.05 && platformClamped.x <= 5.95);

  const psdFail = canOpenDoorsWithPsd('M3', 'Gocław', 1.65);
  assert.equal(psdFail.allowed, false);
  const psdOk = canOpenDoorsWithPsd('M3', 'Gocław', -0.75);
  assert.equal(psdOk.allowed, true);
});

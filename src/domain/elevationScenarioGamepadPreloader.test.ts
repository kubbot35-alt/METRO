import test from 'node:test';
import assert from 'node:assert/strict';
import { BrakeThermalSystem } from './brakeThermalSystem';
import { sampleGamepadState } from './gamepadMapping';
import { applyKeyRebind, DEFAULT_KEY_BINDINGS, formatKeyCodeLabel, KeyBindingsService } from './keyBindings';
import { getPreloaderStage, getPreloaderTip, PRELOADER_STAGES } from './preloaderCatalog';
import { METRO_LINE_M2 } from './routeData';
import { ScenarioEventRuntime } from './scenarioStudioRuntime';
import {
  decodeScenarioFromBase64,
  encodeScenarioToBase64,
  exportScenarioToJson,
  importScenarioFromInput,
  ScenarioStudioStorageService,
  STARTER_CUSTOM_SCENARIO,
} from './scenarioStudioStorage';
import { buildCustomScenarioLineSpec } from './scenarioStudioTypes';
import { getLineTrackAlignment } from './trackAlignment';
import { createInitialKinematics, MetroTrainPhysics } from './trainPhysics';

test('M2 Vistula Under-River Dip reaches steep -38 permille descent, trough, and +38 permille climb', () => {
  const alignment = getLineTrackAlignment(METRO_LINE_M2.id, METRO_LINE_M2.stations);
  assert.ok(alignment.vistulaSpan, 'M2 should expose a vistulaSpan between Stadion Narodowy and CNK');
  const span = alignment.vistulaSpan!;

  const descentMid = (span.startM + span.troughStartM) * 0.5;
  const ascentMid = (span.troughEndM + span.endM) * 0.5;
  const troughMid = (span.troughStartM + span.troughEndM) * 0.5;

  const descentSample = alignment.sample(descentMid);
  const ascentSample = alignment.sample(ascentMid);
  const troughSample = alignment.sample(troughMid);

  assert.ok(descentSample.gradePercent <= -3.2, `Expected steep descent <= -3.2%, got ${descentSample.gradePercent}`);
  assert.ok(ascentSample.gradePercent >= 3.2, `Expected steep climb >= +3.2%, got ${ascentSample.gradePercent}`);
  assert.ok(troughSample.y < alignment.sample(span.startM).y - 2.5, 'Trough elevation should dip below river approach');
  assert.equal(alignment.isWithinVistulaDip(troughMid), true);

  const preview = alignment.sampleElevationAhead(span.startM - 40, 500, 21);
  assert.equal(preview.length, 21);
  assert.ok(preview.some((pt) => pt.gradePermille <= -28), '500m elevation preview before Stadion should show -38 permille Vistula dip');
});

test('Mass-coupled gravity accelerates coasting train downhill and BrakeThermalSystem heats/fades accurately', () => {
  const physics = new MetroTrainPhysics();
  let kin = { ...createInitialKinematics(), speedMs: 10, speedKmh: 36 };
  const idleInput = {
    throttleUp: false,
    throttleDown: false,
    serviceBrake: false,
    emergencyBrakePressed: false,
    toggleDoorsPressed: false,
    hornActive: false,
  };
  for (let i = 0; i < 40; i += 1) {
    kin = physics.step(kin, idleInput, false, 0.05, -0.038, 1, 1, 1.18);
  }
  assert.ok(kin.speedKmh > 38, `Expected coasting train on -38 permille downhill to gain speed, got ${kin.speedKmh}`);

  const thermal81 = new BrakeThermalSystem();
  const thermalVarsovia = new BrakeThermalSystem();
  for (let i = 0; i < 240; i += 1) {
    thermal81.step({
      speedMs: 20,
      serviceBrake: 0.9,
      emergencyBrake: false,
      trainModelId: 'seria81',
      effectiveMassKg: 210000,
      maxServiceBrakeForceN: 245000,
      emergencyBrakeForceN: 340000,
      inVistulaDip: true,
      dtSec: 0.05,
    });
    thermalVarsovia.step({
      speedMs: 20,
      serviceBrake: 0.9,
      emergencyBrake: false,
      trainModelId: 'varsovia',
      effectiveMassKg: 210000,
      maxServiceBrakeForceN: 245000,
      emergencyBrakeForceN: 340000,
      inVistulaDip: true,
      dtSec: 0.05,
    });
  }
  assert.ok(
    thermal81.getState().discTempC > thermalVarsovia.getState().discTempC + 25,
    'Seria 81 (less regen) should heat brake discs significantly more than Varsovia',
  );
  assert.ok(thermal81.getState().discTempC >= 240, 'Sustained hard downhill braking should trigger thermal warning');
  assert.ok(thermal81.getState().thermalFadeMultiplier <= 1, 'Thermal fade multiplier must stay within (0, 1]');
});

test('Scenario Studio compiles sliced route with TSR 30, round-trips Base64/JSON, and fires pinned events', () => {
  const compiled = buildCustomScenarioLineSpec(STARTER_CUSTOM_SCENARIO);
  assert.equal(compiled.stations.length, 5);
  assert.ok(compiled.speedZones.some((z) => z.limitKmh === 30), 'Pinned tsr_30 should inject a 30 km/h speed zone');

  const b64 = encodeScenarioToBase64(STARTER_CUSTOM_SCENARIO);
  assert.ok(b64.startsWith('WM2S:'));
  const decoded = decodeScenarioFromBase64(b64);
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(decoded.scenario.name, STARTER_CUSTOM_SCENARIO.name);
    assert.equal(decoded.scenario.pinnedEvents.length, STARTER_CUSTOM_SCENARIO.pinnedEvents.length);
  }

  const fromJson = importScenarioFromInput(exportScenarioToJson(STARTER_CUSTOM_SCENARIO));
  assert.equal(fromJson.ok, true);
  assert.equal(importScenarioFromInput('not-valid-payload!').ok, false);

  const mem = new Map<string, string>();
  const repo = new ScenarioStudioStorageService({
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => { mem.set(k, v); },
  });
  repo.saveScenario(STARTER_CUSTOM_SCENARIO);
  assert.equal(repo.loadAll().length, 1);

  const runtime = new ScenarioEventRuntime();
  runtime.activate(STARTER_CUSTOM_SCENARIO, compiled.stations);
  assert.equal(runtime.step(0).length, 0);
  const fired = runtime.step(compiled.stations[2].distanceM);
  assert.equal(fired.length, 1);
  assert.equal(fired[0].kind, 'substitute_sz');
  assert.equal(runtime.step(compiled.stations[2].distanceM + 50).length, 0, 'Pinned events must fire only once');
});

test('KeyBindingsService swaps conflicts, Gamepad samples right stick & sander, and Preloader catalog validates', () => {
  const res = applyKeyRebind(DEFAULT_KEY_BINDINGS, 'horn', 'KeyQ');
  assert.equal(res.bindings.horn, 'KeyQ');
  assert.equal(res.swappedWith, 'doorLeft');
  assert.equal(res.bindings.doorLeft, 'KeyH');
  assert.equal(formatKeyCodeLabel('Space'), 'SPACE');
  assert.equal(formatKeyCodeLabel('KeyM'), 'M');

  const mem = new Map<string, string>();
  const kbService = new KeyBindingsService({
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => { mem.set(k, v); },
  });
  kbService.save(res.bindings);
  assert.equal(kbService.load().horn, 'KeyQ');
  assert.equal(kbService.reset().horn, 'KeyH');

  const pad = sampleGamepadState(
    {
      id: 'DualSense Wireless Controller',
      connected: true,
      axes: [0, 0, 0.75, -0.5],
      buttons: Array.from({ length: 16 }, (_, idx) => ({ pressed: idx === 10, value: idx === 10 ? 1 : 0 })),
    },
    [],
    false,
  );
  assert.ok(pad.rightStickX > 0.6);
  assert.ok(pad.rightStickY < -0.35);
  assert.equal(pad.sanderActive, true);

  assert.equal(getPreloaderStage(PRELOADER_STAGES.length - 1).progressPercent, 100);
  assert.ok(getPreloaderTip(0, 'pl').body.includes('38‰'));
  assert.ok(getPreloaderTip(0, 'en').body.includes('-38‰'));
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { StationAnnouncementTracker } from './announcementTracker';
import { EquipmentCabinetSystem, MCB_BREAKER_CATALOG } from './equipmentCabinetSystem';
import { MetroSimulationEngine } from './metroSimulation';
import {
  canOpenDoorsWithPsd,
  isStationEquippedWithPsd,
  PlatformScreenDoorsSystem,
  PSD_W4_PRECISION_TOLERANCE_M,
} from './platformScreenDoorsSystem';
import {
  getMetroLineSpec,
  LINE_M3_STATIONS,
  METRO_LINE_M2_M3_CONNECTOR,
  METRO_LINE_M3,
} from './routeData';
import { MetroScoringRules } from './scoringRules';
import { resolveStationSignatureSpec } from './stationSignatureCatalog';
import { MetroTrainPhysics } from './trainPhysics';
import { MetroWeatherSystem } from './weatherSystem';

describe('Future Line M3 (Stadion Narodowy <-> Gocław) & Automatic Glass PSD Doors', () => {
  it('defines Line M3 with 7 authentic stations and m3_goclaw_futuristic 3D signatures', () => {
    assert.equal(METRO_LINE_M3.id, 'M3');
    assert.equal(METRO_LINE_M3.stations.length, 7);
    assert.equal(LINE_M3_STATIONS[0].name, 'Stadion Narodowy');
    assert.equal(LINE_M3_STATIONS[1].name, 'Dworzec Wschodni');
    assert.equal(LINE_M3_STATIONS[3].name, 'Rondo Wiatraczna');
    assert.equal(LINE_M3_STATIONS[6].name, 'Gocław');
    assert.equal(METRO_LINE_M3.destinationLed, 'GOCŁAW');
    assert.equal(METRO_LINE_M3.oppositeDestinationLed, 'STADION NARODOWY');
    assert.equal(getMetroLineSpec('M3').id, 'M3');
    assert.equal(METRO_LINE_M2_M3_CONNECTOR.id, 'M2_M3');

    for (const st of LINE_M3_STATIONS) {
      const sig = resolveStationSignatureSpec(st.name, 'M3');
      assert.ok(sig, `Missing station signature for ${st.name}`);
      assert.equal(sig.kind, 'm3_goclaw_futuristic');
    }
  });

  it('enforces ±1.0 m W4 stopping precision for PSD doors on Line M3 and blocks opening outside tolerance', () => {
    const psd = new PlatformScreenDoorsSystem();
    assert.equal(PSD_W4_PRECISION_TOLERANCE_M, 1.0);
    assert.equal(isStationEquippedWithPsd('M3', 'Gocław'), true);
    assert.equal(isStationEquippedWithPsd('M1', 'Kabaty'), false);

    // Stopped at 1.45 m away from W4 on M3 (outside ±1.0 m tolerance)
    psd.step({
      lineId: 'M3',
      stationName: 'Dworzec Wschodni',
      inStopZone: true,
      distanceToTargetM: 1.45,
      speedKmh: 0,
      trainDoorState: 'closed',
      dtSec: 0.1,
    });
    const blockedCheck = canOpenDoorsWithPsd('M3', 'Dworzec Wschodni', 1.45);
    assert.equal(blockedCheck.allowed, false);
    assert.equal(psd.getState().alignmentFaultActive, true);
    assert.equal(psd.getState().ledColor, 'amber_blink');
    assert.ok(psd.getState().warningTextPl?.includes('Błąd pozycjonowania PSD'));
    assert.ok(psd.getState().warningTextEn?.includes('PSD Alignment Fault'));

    // Pull forward to +0.35 m from W4 (inside ±1.0 m tolerance) and open train doors
    const allowedCheck = canOpenDoorsWithPsd('M3', 'Dworzec Wschodni', 0.35);
    assert.equal(allowedCheck.allowed, true);
    for (let i = 0; i < 15; i += 1) {
      psd.step({
        lineId: 'M3',
        stationName: 'Dworzec Wschodni',
        inStopZone: true,
        distanceToTargetM: 0.35,
        speedKmh: 0,
        trainDoorState: 'open',
        dtSec: 0.1,
      });
    }
    const openState = psd.getState();
    assert.equal(openState.withinW4Window, true);
    assert.equal(openState.alignmentFaultActive, false);
    assert.equal(openState.status, 'open');
    assert.equal(openState.ledColor, 'green');
    assert.ok(openState.openProgress01 > 0.95);
  });

  it('announces M2 transfer at Stadion Narodowy (M3) and PKP train transfer at Dworzec Wschodni in SIP 2.0', () => {
    const tracker = new StationAnnouncementTracker();
    tracker.update(0, 'Stadion Narodowy', 250, 35, 0.1, 'left', 'M3');
    const aStadion = tracker.getCurrent();
    assert.ok(aStadion);
    assert.ok(aStadion.text.includes('Przesiadka na linię M2'));
    assert.ok((aStadion.spokenText ?? '').includes('Transfer to line M2'));

    tracker.update(1, 'Dworzec Wschodni', 250, 35, 0.1, 'left', 'M3');
    const aWschodni = tracker.getCurrent();
    assert.ok(aWschodni);
    assert.ok(aWschodni.text.includes('Przesiadka na pociągi PKP'));
    assert.ok((aWschodni.spokenText ?? '').includes('pociągów dalekobieżnych i podmiejskich PKP'));
  });
});

describe('Interactive 3D Equipment Cabinet (6 Physical MCB Circuit Breakers)', () => {
  it('trips corresponding MCB breaker on TCMS fault and restores subsystem when flipped back ON', () => {
    const cabinet = new EquipmentCabinetSystem();
    assert.equal(MCB_BREAKER_CATALOG.length, 6);
    assert.equal(cabinet.getState().allNominal, true);
    assert.equal(cabinet.isTractionAllowed(), true);
    assert.equal(cabinet.areDoorsAllowed(), true);

    // TCMS inverter overheat fault trips MCB-1 (mcb_traction)
    const trippedId = cabinet.tripBreakerForTcmsFault('inverter_overheat');
    assert.equal(trippedId, 'mcb_traction');
    assert.equal(cabinet.isTractionAllowed(), false);
    assert.equal(cabinet.getState().allNominal, false);
    assert.equal(cabinet.getState().trippedCount, 1);

    // Player flips MCB-1 back ON in cab [7] -> restores traction
    const res = cabinet.toggleBreaker('mcb_traction');
    assert.equal(res.nowOn, true);
    assert.equal(cabinet.isTractionAllowed(), true);
    assert.equal(cabinet.getState().allNominal, true);

    // Manual toggle of MCB-4 (mcb_lighting) turns off saloon lighting
    cabinet.toggleBreaker('mcb_lighting');
    assert.equal(cabinet.isSaloonLightingOn(), false);
    cabinet.toggleBreaker('mcb_lighting');
    assert.equal(cabinet.isSaloonLightingOn(), true);
  });

  it('integrates key [7] cabinet view and MCB breaker toggles in MetroSimulationEngine', () => {
    const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
    sim.setMetroLine('M3');
    sim.start();
    assert.equal(sim.getSnapshot().equipmentCabinet?.cabinetViewActive, false);

    sim.toggleCabinetView();
    assert.equal(sim.getSnapshot().equipmentCabinet?.cabinetViewActive, true);

    // Trip MCB-2 (doors) manually and verify door state
    sim.toggleMcbBreaker('mcb_doors');
    const doorsBreaker = sim.getSnapshot().equipmentCabinet?.breakers.find((b) => b.id === 'mcb_doors');
    assert.equal(doorsBreaker?.on, false);
  });
});

describe('Live Dynamic Weather Engine & Rail Drying Physics (wetness 0.0 -> 1.0)', () => {
  it('evolves weather stages in dynamic mode, triggers lightning & thunder, and dries rails after rain', () => {
    const weather = new MetroWeatherSystem();
    weather.setMode('dynamic');
    assert.equal(weather.getMode(), 'dynamic');
    assert.equal(weather.getState().dynamicStage, 'clear_sky');

    // Advance into gathering_clouds -> thunderstorm (note weather.step clamps dt to 0.05s per call)
    let sawLightning = false;
    let sawThunder = false;
    for (let i = 0; i < 1200; i += 1) {
      const ev = weather.step(true, 120, 1.0, 35, 0, false, false, 0.05);
      if ((weather.getState().lightningFlashIntensity ?? 0) > 0.1) {
        sawLightning = true;
      }
      if (ev.thunderRumbleTriggered) {
        sawThunder = true;
      }
    }

    const stormSnap = weather.getState();
    const stormMu = stormSnap.frictionMu ?? 0.32;
    assert.equal(stormSnap.dynamicStage, 'thunderstorm');
    assert.ok((stormSnap.wetness ?? 0) > 0.65, `Expected high wetness during storm, got ${stormSnap.wetness}`);
    assert.ok(stormMu < 0.22, `Expected reduced frictionMu on wet rails, got ${stormMu}`);
    assert.equal(sawLightning, true);
    assert.equal(sawThunder, true);

    // Advance into clearing/clear_sky stage and verify rail drying (wetness decays and frictionMu recovers)
    for (let i = 0; i < 1100; i += 1) {
      weather.step(true, 120, 1.0, 35, 0, false, false, 0.05);
    }
    const driedSnap = weather.getState();
    const driedMu = driedSnap.frictionMu ?? 0.32;
    assert.ok((driedSnap.wetness ?? 1) < (stormSnap.wetness ?? 0), 'Expected rails and puddles to dry after storm');
    assert.ok(driedMu > stormMu, 'Expected rail adhesion frictionMu to recover as rails dry');
  });
});

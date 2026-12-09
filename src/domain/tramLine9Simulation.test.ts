import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HubSaveManager } from '../core';
import {
  buildTramDriverCardReport,
  computeArticulatedSectionPoses,
  computeFlangeSquealLevel,
  quantizeKonstal105NaNotch,
  TramSimulationEngine,
} from '../modules/trams/physics';
import {
  createInitialTurnoutStates,
  evaluateAllSbSignals,
  isInsideSectionInsulator,
  LINE_17_STOPS,
  LINE_9_SECTION_INSULATORS,
  LINE_9_STOPS,
  LINE_9_TOTAL_DISTANCE_M,
  sampleLine9Spline,
  sampleTramRouteSpline,
  toggleNearestTurnoutAhead,
} from '../modules/trams/routes';

class MemoryStorage {
  private readonly map = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  public removeItem(key: string): void {
    this.map.delete(key);
  }
}

describe('Warsaw Trams Line 9 & Line 17 + Pesa 120Na Swing & Konstal 105Na Simulation (Krok 2 & Krok 4)', () => {
  it('defines 9 authentic WTP stops on Line 9 and 8 stops on Line 17 from PKP Służewiec / R-3 Mokotów to Rondo ONZ', () => {
    assert.equal(LINE_9_STOPS.length, 9);
    assert.equal(LINE_9_STOPS[0].id, 'pl_narutowicza');
    assert.equal(LINE_9_STOPS[5].id, 'most_poniatowskiego');
    assert.equal(LINE_9_STOPS[8].id, 'wiatraczna');
    assert.equal(LINE_9_TOTAL_DISTANCE_M, 3200);

    assert.equal(LINE_17_STOPS.length, 8);
    assert.equal(LINE_17_STOPS[0].id, 'sluzewiec');
    assert.equal(LINE_17_STOPS[1].id, 'r3_mokotow_woronicza');
    assert.equal(LINE_17_STOPS[7].id, 'rondo_onz');

    const loopStart = sampleLine9Spline(60);
    const bridgeMid = sampleLine9Spline(1880);
    const r3Yard = sampleTramRouteSpline(28, '17');

    assert.equal(loopStart.surfaceType, 'loop_turnout');
    assert.equal(bridgeMid.surfaceType, 'bridge_viaduct');
    assert.equal(r3Yard.surfaceType, 'depot_r3_yard');
    assert.ok(bridgeMid.y > loopStart.y + 8.5, 'Poniatowski Bridge must elevate above Vistula escarpment');
  });

  it('computes 5 articulated Pesa 120Na Swing section poses and 2 coupled Konstal 105Na car poses with stronger curve squeal', () => {
    const swingPoses = computeArticulatedSectionPoses(95, 'pesa_120na_swing', '9');
    assert.equal(swingPoses.length, 5);

    const konstalPoses = computeArticulatedSectionPoses(95, 'konstal_105na', '9');
    assert.equal(konstalPoses.length, 2);
    assert.equal(konstalPoses[0].hasBogie, true);
    assert.equal(konstalPoses[1].hasBogie, true);

    const swingSqueal = computeFlangeSquealLevel(22, 0.0008, swingPoses, 'pesa_120na_swing');
    const konstalSqueal = computeFlangeSquealLevel(22, 0.0008, konstalPoses, 'konstal_105na');
    assert.ok(konstalSqueal > swingSqueal, 'Konstal 105Na steel bogies produce stronger flange squeal on curves');
  });

  it('cycles Polish SB white-bar tram signals and switches turnouts remotely', () => {
    const signalsT0 = evaluateAllSbSignals(2, '9');
    const signalsT35 = evaluateAllSbSignals(35, '9');
    assert.equal(signalsT0.length, 5);
    assert.equal(signalsT0[0].aspect, 'go_straight');
    assert.equal(signalsT35[0].aspect, 'stop');

    const initialTurnouts = createInitialTurnoutStates('9');
    const res = toggleNearestTurnoutAhead(100, initialTurnouts);
    assert.equal(res.toggledId, 'sw_narutowicza_exit');
    const toggled = res.updated.find((t) => t.spec.id === 'sw_narutowicza_exit');
    assert.equal(toggled?.currentDirection, 'loop');
  });

  it('simulates Konstal 105Na stepped resistor/contactor traction (-7..+7) and R-3 Mokotów Cold & Dark depot gate pull-out', () => {
    assert.equal(quantizeKonstal105NaNotch(0.5), 4);
    assert.equal(quantizeKonstal105NaNotch(-0.98), -7);

    const engine = new TramSimulationEngine();
    engine.startCourse({
      vehicleId: 'konstal_105na',
      lineId: '17',
      startMode: 'depot_r3_cold_dark',
    });
    const coldSnap = engine.getSnapshot();
    assert.equal(coldSnap.selectedVehicle, 'konstal_105na');
    assert.equal(coldSnap.selectedLine, '17');
    assert.equal(coldSnap.pantographUp, false);
    assert.equal(coldSnap.depotGateOpenRatio, 0);

    // Raise pantograph [P] and step resistor notch to open R-3 Mokotów depot gate
    engine.togglePantograph();
    engine.setControllerNotch(0.65);
    let sawContactorClack = false;
    for (let i = 0; i < 30; i += 1) {
      const s = engine.step(0.05);
      if (s.audioEvents.contactorClackPulse) sawContactorClack = true;
    }
    const pullOutSnap = engine.getSnapshot();
    assert.equal(sawContactorClack, true, 'Stepping 105Na resistor notch triggers contactor clack pulse');
    assert.ok(pullOutSnap.contactorNotchStep >= 4);
    assert.ok(pullOutSnap.depotGateOpenRatio > 0.5, 'R-3 Mokotów depot gate lifts after 600V startup');
    assert.ok(pullOutSnap.speedKmh > 4);
  });

  it('simulates 600V IGBT acceleration, regenerative braking, section insulator trip, and magnetic track brake', () => {
    const engine = new TramSimulationEngine();
    engine.startCourse();
    engine.setControllerNotch(0.85);
    for (let i = 0; i < 40; i += 1) {
      engine.step(0.05);
    }
    const movingSnap = engine.getSnapshot();
    assert.ok(movingSnap.speedKmh > 6, 'Tram accelerates under 600V IGBT power');
    assert.ok(movingSnap.tractionCurrentA > 200);

    engine.setControllerNotch(-0.75);
    for (let i = 0; i < 25; i += 1) {
      engine.step(0.05);
    }
    const regenSnap = engine.getSnapshot();
    assert.ok(regenSnap.ecoRegenKwh > 0, 'Service braking feeds energy back to 600V catenary');

    engine.triggerEmergencyTrackBrake();
    const brakeSnap = engine.step(0.05);
    assert.equal(brakeSnap.trackBrakeActive, true);
    assert.ok(brakeSnap.accelerationMs2 <= -2.8, 'Magnetic track brake delivers > 2.8 m/s² deceleration');

    const insZone = LINE_9_SECTION_INSULATORS[0];
    assert.equal(isInsideSectionInsulator((insZone.startM + insZone.endM) * 0.5, '9'), true);
  });

  it('awards Motorniczy Driver Card grade & persists Trams XP into global WTP HubSaveManager', () => {
    const report = buildTramDriverCardReport({
      stopPrecisionSamplesM: [0.4, 0.6, 0.5],
      punctualStopsCount: 9,
      stopsServedCount: 9,
      sbSignalViolations: 0,
      trackBrakeUses: 0,
      bellWarningsIssued: 3,
      ecoRegenKwh: 1.85,
      distanceKm: 3.2,
    });
    assert.equal(report.grade, 'S');
    assert.ok(report.xpEarned >= 250);

    const storage = new MemoryStorage();
    const saveMgr = new HubSaveManager(storage);
    const updated = saveMgr.recordModuleXp('trams', report.xpEarned, report.distanceKm);
    assert.equal(updated.trams.xp, report.xpEarned);
    assert.equal(updated.trams.unlockedTrams.length, 2);
  });
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeRushHourProfile,
  computeShiftMultiplier,
  createInitialCabinEnvironment,
  HubSaveManager,
  stepCabinEnvironment,
} from '../core';
import type { IKeyValueStorage } from '../game/persistence/jsonStorageRepository';
import { BusSimulationEngine } from '../modules/buses/physics';
import { getBusRouteCatalog } from '../modules/buses/routes';
import { TramSimulationEngine } from '../modules/trams/physics';
import { getTramRouteCatalog } from '../modules/trams/routes';

class MemoryStorage implements IKeyValueStorage {
  private readonly store = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
  public removeItem(key: string): void {
    this.store.delete(key);
  }
}

describe('WTP Hub Step 6: Living Warsaw 2.0 (ZTM Radio, Winter Ice, Comfort & Endless 24h)', () => {
  it('computes authentic Warsaw rush-hour profiles for morning/afternoon peaks, midday and night', () => {
    const morning = computeRushHourProfile(7.5);
    assert.equal(morning.isRushHour, true);
    assert.equal(morning.isNightWindow, false);
    assert.ok(morning.trafficDensityMultiplier > 1.4);
    assert.ok(morning.passengerDemandMultiplier > 1.5);

    const afternoon = computeRushHourProfile(17.0);
    assert.equal(afternoon.isRushHour, true);

    const midday = computeRushHourProfile(13.0);
    assert.equal(midday.isRushHour, false);
    assert.equal(midday.isNightWindow, false);
    assert.equal(midday.trafficDensityMultiplier, 1.0);

    const night = computeRushHourProfile(23.5);
    assert.equal(night.isRushHour, false);
    assert.equal(night.isNightWindow, true);
    assert.ok(night.trafficDensityMultiplier < 0.6);
  });

  it('models winter_ice tram icing arc sparks, reduced braking adhesion with sanding recovery, and bus ABS pulsing', () => {
    const tramClear = new TramSimulationEngine();
    tramClear.startCourse({ weather: 'clear', timeOfDay: 'noon', eventFrequency: 'off' });
    tramClear.setControllerNotch(0.9);
    for (let i = 0; i < 60; i += 1) tramClear.step(0.05);

    const tramIce = new TramSimulationEngine();
    tramIce.startCourse({ weather: 'winter_ice', timeOfDay: 'noon', eventFrequency: 'off' });
    tramIce.setControllerNotch(0.45);
    let sawIceArc = false;
    for (let i = 0; i < 160; i += 1) {
      const snap = tramIce.step(0.05);
      if (snap.audioEvents.arcSparkPulse || snap.arcFlashIntensity > 0) sawIceArc = true;
    }
    assert.equal(sawIceArc, true, 'Winter ice overhead catenary should trigger pantograph arc sparks');

    // Braking distance / deceleration comparison in winter_ice without vs with sanding
    tramIce.setSandingActive(false);
    tramIce.setControllerNotch(-0.85);
    const beforeBrakeIce = tramIce.getSnapshot().speedKmh;
    for (let i = 0; i < 15; i += 1) tramIce.step(0.05);
    const dropWithoutSand = beforeBrakeIce - tramIce.getSnapshot().speedKmh;

    tramIce.setSandingActive(true);
    const beforeBrakeSand = tramIce.getSnapshot().speedKmh;
    for (let i = 0; i < 15; i += 1) tramIce.step(0.05);
    const dropWithSand = beforeBrakeSand - tramIce.getSnapshot().speedKmh;
    assert.ok(dropWithSand > dropWithoutSand, 'Sanding should improve winter_ice braking deceleration');

    // Bus ABS pulsing on winter_ice firm braking
    const bus = new BusSimulationEngine();
    bus.startCourse({ weather: 'winter_ice', timeOfDay: 'noon', eventFrequency: 'off' });
    bus.setThrottleInput(0.95);
    for (let i = 0; i < 260; i += 1) bus.step(0.05);
    assert.ok(bus.getSnapshot().speedKmh > 18);

    bus.setThrottleInput(0);
    bus.setBrakeInput(0.85);
    let sawAbsActive = false;
    let sawAbsPulse = false;
    for (let i = 0; i < 20; i += 1) {
      const s = bus.step(0.05);
      if (s.absActive) sawAbsActive = true;
      if (s.audioEvents.absPulse) sawAbsPulse = true;
    }
    assert.equal(sawAbsActive, true, 'Heavy braking on winter_ice must engage bus ABS');
    assert.equal(sawAbsPulse, true, 'ABS modulation should emit audio pulse events');
  });

  it('tracks cabin HVAC thermal comfort, edge-only windshield frost buildup, and defogger clearance', () => {
    let env = createInitialCabinEnvironment('winter_ice', 'morning', true);
    assert.equal(env.hvacOn, false);
    assert.equal(env.defoggerOn, false);
    const startFog = env.windshieldEdgeFog;

    for (let i = 0; i < 40; i += 1) {
      env = stepCabinEnvironment({
        prev: env,
        weather: 'winter_ice',
        timeOfDay: 'morning',
        doorsOpen: false,
        harshJerkActive: true,
        kneelingBonusApplied: false,
        powerAvailable: true,
        dtSec: 0.25,
      });
    }
    assert.ok(env.windshieldEdgeFog > startFog, 'Edge frost builds when defogger is OFF in winter_ice');
    assert.ok(env.passengerComfortPct < 90, 'Harsh jerks and cold cabin lower passenger comfort');

    env = { ...env, hvacOn: true, defoggerOn: true };
    const fogBeforeDefog = env.windshieldEdgeFog;
    const comfortBeforeRecovery = env.passengerComfortPct;
    for (let i = 0; i < 50; i += 1) {
      env = stepCabinEnvironment({
        prev: env,
        weather: 'winter_ice',
        timeOfDay: 'morning',
        doorsOpen: false,
        harshJerkActive: false,
        kneelingBonusApplied: true,
        powerAvailable: true,
        dtSec: 0.4,
      });
    }
    assert.ok(env.windshieldEdgeFog < fogBeforeDefog, 'Defogger blower rapidly clears edge frost');
    assert.ok(env.cabinTempC > 17, 'Cabin HVAC warms interior in winter');
    assert.ok(env.passengerComfortPct > comfortBeforeRecovery, 'Smooth heated ride restores passenger comfort');
  });

  it('handles emergency vehicle yield, NR patrol dispatch, and jammed tram turnout manual throw', () => {
    // 1. Tram jammed turnout + walk-around iron bar throw + NR patrol
    const tram = new TramSimulationEngine();
    tram.startCourse({ lineId: '9', weather: 'winter_ice', eventFrequency: 'realistic' });
    tram.triggerCityEvent('jammed_turnout');
    assert.equal(tram.getSnapshot().cityEvents.activeKind, 'jammed_turnout');

    // Remote [Z] must be blocked while jammed
    tram.switchNearestTurnout();
    assert.equal(tram.getSnapshot().cityEvents.activeKind, 'jammed_turnout');

    // Step out [C] & manual iron bar throw [E]
    tram.toggleWalkAround();
    assert.equal(tram.getSnapshot().walkAround.active, true);
    const threw = tram.performManualTurnoutThrow();
    assert.equal(threw, true);
    assert.equal(tram.getSnapshot().cityEvents.activeKind, null);
    assert.equal(tram.getSnapshot().cityEvents.manualTurnoutThrows, 1);

    // Blocked track + Radio [R] NR Patrol dispatch & resolution
    tram.toggleWalkAround();
    tram.triggerCityEvent('blocked_track_nr');
    assert.equal(tram.getSnapshot().cityEvents.nrStage, 'idle_needed');
    tram.callNrPatrolViaRadio();
    assert.equal(tram.getSnapshot().cityEvents.nrStage, 'dispatched');
    for (let i = 0; i < 180; i += 1) {
      tram.step(0.05);
    }
    assert.equal(tram.getSnapshot().cityEvents.activeKind, null);
    assert.equal(tram.getSnapshot().cityEvents.nrInterventionsCompleted, 1);

    // 2. Bus emergency vehicle yield bonus
    const bus = new BusSimulationEngine();
    bus.startCourse({ lineId: '175', weather: 'clear', eventFrequency: 'realistic' });
    bus.triggerCityEvent('emergency_vehicle');
    bus.setTurnSignal('right');
    bus.setBrakeInput(0.5);
    for (let i = 0; i < 120; i += 1) {
      bus.step(0.05);
    }
    const busSnap = bus.getSnapshot();
    assert.equal(busSnap.cityEvents.activeKind, null);
    assert.equal(busSnap.cityEvents.emergencyYieldBonuses, 1);
    assert.equal(busSnap.cityEvents.emergencyYieldViolations, 0);
  });

  it('supports 24h endless shift terminal turnbacks, dynamic time/multiplier, Radio shift end, and HubSaveManager persistence', () => {
    // Tram endless shift turnback on terminal stop
    const tram = new TramSimulationEngine();
    tram.startCourse({ lineId: '9', startMode: 'continuous_24h', timeOfDay: 'morning', eventFrequency: 'off' });
    const tramStops = getTramRouteCatalog('9').stops;
    const lastTramStop = tramStops[tramStops.length - 1];

    // Advance tram directly to final loop for turnback verification
    (tram as unknown as { positionM: number; currentStopIndex: number }).positionM = lastTramStop.distanceM;
    (tram as unknown as { currentStopIndex: number }).currentStopIndex = lastTramStop.index;
    tram.toggleDoors();
    for (let i = 0; i < 400; i += 1) {
      tram.step(0.05);
      if (tram.getSnapshot().endlessShift.completedHalfTrips > 0) break;
    }
    const afterTramTurnback = tram.getSnapshot();
    assert.equal(afterTramTurnback.phase, 'playing');
    assert.equal(afterTramTurnback.endlessShift.completedHalfTrips, 1);
    assert.equal(afterTramTurnback.endlessShift.routeDirection, -1);
    assert.equal(afterTramTurnback.endlessShift.shiftMultiplier, computeShiftMultiplier(1));
    assert.ok(afterTramTurnback.endlessShift.layoverRemainingSec > 0);

    tram.finishEndlessShiftViaRadio();
    const tramEnded = tram.getSnapshot();
    assert.equal(tramEnded.phase, 'gameover');
    assert.ok(tramEnded.driverCard !== null);

    // Bus endless shift turnback + Radio end
    const bus = new BusSimulationEngine();
    bus.startCourse({ lineId: '175', startMode: 'continuous_24h', timeOfDay: 'sunset', eventFrequency: 'off' });
    const busStops = getBusRouteCatalog('175').stops;
    const lastBusStop = busStops[busStops.length - 1];

    (bus as unknown as { kinematics: { sM: number }; currentStopIndex: number }).kinematics = {
      ...(bus as unknown as { kinematics: Record<string, unknown> }).kinematics,
      sM: lastBusStop.distanceM,
      speedKmh: 0,
    } as never;
    (bus as unknown as { currentStopIndex: number }).currentStopIndex = lastBusStop.index;
    bus.toggleDoor(1);
    for (let i = 0; i < 420; i += 1) {
      bus.step(0.05);
      if (bus.getSnapshot().endlessShift.completedHalfTrips > 0) break;
    }
    const afterBusTurnback = bus.getSnapshot();
    assert.equal(afterBusTurnback.phase, 'playing');
    assert.equal(afterBusTurnback.endlessShift.completedHalfTrips, 1);
    assert.equal(afterBusTurnback.endlessShift.routeDirection, -1);
    assert.equal(afterBusTurnback.endlessShift.shiftMultiplier, 1.25);

    bus.finishEndlessShiftViaRadio();
    assert.equal(bus.getSnapshot().phase, 'gameover');

    // HubSaveManager persistence for endless records
    const mem = new MemoryStorage();
    const saveMgr = new HubSaveManager(mem);
    saveMgr.recordModuleXp('trams', 420, 6.4, {
      vehicleId: 'pesa_120na_swing',
      endlessHalfTrips: 3,
      endlessMultiplier: 1.75,
    });
    saveMgr.recordModuleXp('buses', 510, 7.2, {
      vehicleId: 'solaris_urbino_12_electric',
      endlessHalfTrips: 4,
      endlessMultiplier: 2.0,
    });
    const reloaded = new HubSaveManager(mem).loadHubProfile();
    assert.equal(reloaded.trams.bestEndlessHalfTrips, 3);
    assert.equal(reloaded.trams.bestEndlessMultiplier, 1.75);
    assert.equal(reloaded.buses.bestEndlessHalfTrips, 4);
    assert.equal(reloaded.buses.bestEndlessMultiplier, 2.0);
  });
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CLOSED_STATION_BONUS_PTS,
  CLOSED_STATION_PASS_LIMIT_KMH,
  EmergencyProceduresSystem,
  PASSENGER_BRAKE_BONUS_PTS,
} from './emergencyProceduresSystem';
import { LINE_M1_STATIONS } from './routeData';

describe('EmergencyProceduresSystem (Warsaw Metro emergency procedures)', () => {
  it('enforces Closed Station 40 km/h non-stop pass-through and awards +120 pts', () => {
    const sys = new EmergencyProceduresSystem(() => 0.1);
    const label = sys.forceTriggerClosedStation(LINE_M1_STATIONS, 2);
    assert.equal(label, LINE_M1_STATIONS[2].name);
    assert.equal(sys.getState().closedStationLimitKmh, CLOSED_STATION_PASS_LIMIT_KMH);

    const st = LINE_M1_STATIONS[2];
    const inZone = sys.step({
      gameMode: 'duty', skipStations: false, stations: LINE_M1_STATIONS, stationIndex: 2,
      positionM: st.distanceM, speedKmh: 36, doorOpen: false, hasOtherFault: false, dtSec: 0.1,
    });
    assert.equal(inZone.closedStationPassedOk, false);

    const cleared = sys.step({
      gameMode: 'duty', skipStations: false, stations: LINE_M1_STATIONS, stationIndex: 2,
      positionM: st.distanceM + 24, speedKmh: 36, doorOpen: false, hasOtherFault: false, dtSec: 0.1,
    });
    assert.equal(cleared.closedStationPassedOk, true);
    assert.equal(cleared.bonusPoints, CLOSED_STATION_BONUS_PTS);
    assert.equal(sys.getState().closedStationIndex, null);
  });

  it('runs Passenger Emergency Brake: PA check -> TCMS reset -> 3s recharge to 5.0 bar', () => {
    const sys = new EmergencyProceduresSystem(() => 0.99);
    assert.equal(sys.forceTriggerPassengerBrake(), true);
    assert.equal(sys.getState().brakePipeBar, 0.6);

    const blockedReset = sys.startPassengerBrakeTcmsReset();
    assert.equal(blockedReset.started, false);
    assert.equal(blockedReset.needsPaCheck, true);

    assert.equal(sys.acknowledgePassengerBrakeViaPa(), true);
    const started = sys.startPassengerBrakeTcmsReset();
    assert.equal(started.started, true);

    for (let i = 0; i < 12; i += 1) {
      sys.step({
        gameMode: 'duty', skipStations: false, stations: LINE_M1_STATIONS, stationIndex: 1,
        positionM: 800, speedKmh: 0, doorOpen: false, hasOtherFault: false, dtSec: 0.25,
      });
    }
    const finalState = sys.getState();
    assert.equal(finalState.passengerBrakeActive, false);
    assert.equal(finalState.brakePipeBar, 5.0);
    assert.equal(finalState.passengerBrakeResolvedCount, 1);
    assert.ok(PASSENGER_BRAKE_BONUS_PTS === 150);
  });
});

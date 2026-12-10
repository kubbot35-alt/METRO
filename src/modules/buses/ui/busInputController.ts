import { isEditableElementTarget, safeExitPointerLock } from '../../../core';
import type { BusSimulationEngine } from '../physics/busSimulationEngine';
import type { BusCabControlId } from '../vehicles';

export function dispatchBusCabControlClick(
  engine: BusSimulationEngine,
  target: BusCabControlId | 'ztm_validator' | 'passenger_stop',
  onTriggerHorn: () => void,
): void {
  if (target === 'ztm_validator') {
    engine.validatePassengerTicket();
    return;
  }
  if (target === 'passenger_stop') {
    engine.pressPassengerStop();
    return;
  }
  switch (target) {
    case 'steering_wheel':
      engine.setSteerInput(0);
      break;
    case 'horn_btn':
      engine.setHornActive(true);
      onTriggerHorn();
      break;
    case 'engine_start_btn':
      engine.toggleEngineAndBattery();
      break;
    case 'gear_d':
      engine.setGear('D');
      break;
    case 'gear_n':
      engine.setGear('N');
      break;
    case 'gear_r':
      engine.setGear('R');
      break;
    case 'door_1':
      engine.toggleDoor(1);
      break;
    case 'door_2':
      engine.toggleDoor(2);
      break;
    case 'door_3':
      engine.toggleDoor(3);
      break;
    case 'door_4':
      engine.toggleDoor(4);
      break;
    case 'door_permit':
      engine.togglePassengerPermit();
      break;
    case 'kneeling_btn':
      engine.toggleKneeling();
      break;
    case 'ramp_btn':
      engine.toggleWheelchairRamp();
      break;
    case 'stop_brake_btn':
      engine.toggleStopBrake();
      break;
    case 'panto_charge_btn':
      engine.toggleRoofPantograph();
      break;
    case 'turn_left':
      engine.setTurnSignal('left');
      break;
    case 'turn_right':
      engine.setTurnSignal('right');
      break;
    case 'hazard_btn':
      engine.setTurnSignal('hazard');
      break;
    case 'wipers_btn':
      engine.toggleWipers();
      break;
    case 'hvac_toggle':
      engine.toggleHvac();
      break;
    case 'defog_toggle':
      engine.toggleDefogger();
      break;
    case 'gear_up':
      engine.shiftIkarusGear(1);
      break;
    case 'gear_down':
      engine.shiftIkarusGear(-1);
      break;
  }
}

export function handleBusKeyDown(
  e: KeyboardEvent,
  engine: BusSimulationEngine,
  callbacks: {
    readonly onToggleDock: () => void;
    readonly onToggleMute: () => void;
    readonly onRepeatAnnouncement?: () => void;
    readonly onTriggerHorn: () => void;
    readonly onTogglePhotoMode?: () => void;
    readonly onToggleHelpModal?: () => void;
    readonly onToggleRadio?: () => void;
    readonly onResetIncidentSensor?: () => boolean;
  },
): void {
  if (isEditableElementTarget(e.target)) return;
  const snap = engine.getSnapshot();
  if (e.key === 'F10') {
    e.preventDefault();
    safeExitPointerLock();
    callbacks.onTogglePhotoMode?.();
    return;
  }
  if (e.key === 'Escape') {
    safeExitPointerLock();
    engine.togglePause();
    return;
  }
  if (snap.phase !== 'playing') return;

  const key = e.key.toLowerCase();
  if (key === 'h') {
    e.preventDefault();
    safeExitPointerLock();
    if (callbacks.onToggleHelpModal) {
      callbacks.onToggleHelpModal();
    } else {
      callbacks.onToggleDock();
    }
    return;
  }
  if (key === 'r' && !e.shiftKey) {
    e.preventDefault();
    if (callbacks.onResetIncidentSensor?.()) {
      return;
    }
    safeExitPointerLock();
    callbacks.onToggleRadio?.();
    return;
  }

  if (snap.passengerMode.enabled) {
    if (key === 'e') {
      e.preventDefault();
      if (snap.passengerMode.phase === 'waiting_at_stop') {
        engine.boardAsPassenger();
      } else {
        engine.validatePassengerTicket();
      }
      return;
    }
    if (e.key === ' ' || key === 'x') {
      e.preventDefault();
      if (snap.passengerMode.phase === 'onboard') {
        engine.pressPassengerStop();
      }
      return;
    }
    if (key === 'v' || key === 'c') {
      if (snap.passengerMode.phase === 'onboard') {
        engine.cyclePassengerSeatView();
      }
      return;
    }
    if (snap.walkAround.active) {
      if (key === 'w') engine.moveWalkAround(0.55, 0, 0, 0);
      else if (key === 's') engine.moveWalkAround(-0.55, 0, 0, 0);
      else if (key === 'a') engine.moveWalkAround(0, -0.45, 0, 0);
      else if (key === 'd') engine.moveWalkAround(0, 0.45, 0, 0);
    }
    return;
  }

  if (snap.walkAround.active) {
    if (key === 'w') engine.moveWalkAround(0.55, 0, 0, 0);
    else if (key === 's') engine.moveWalkAround(-0.55, 0, 0, 0);
    else if (key === 'a') engine.moveWalkAround(0, -0.45, 0, 0);
    else if (key === 'd') engine.moveWalkAround(0, 0.45, 0, 0);
    else if (key === 'c' || key === '1') engine.setCameraMode('cab');
    return;
  }

  if (key === 'w' || e.key === 'ArrowUp') engine.adjustDrivePedal(0.22);
  else if (key === 's' || e.key === 'ArrowDown') engine.adjustDrivePedal(-0.24);
  else if (key === 'a' || e.key === 'ArrowLeft') {
    const cur = Number((snap.steeringWheelDeg / 450).toFixed(2));
    engine.setSteerInput(cur - 0.22);
  } else if ((key === 'd' && !e.shiftKey) || e.key === 'ArrowRight') {
    if (Math.abs(snap.speedKmh) < 1.2 && e.key === 'd') {
      engine.toggleDoor('all');
    } else {
      const cur = Number((snap.steeringWheelDeg / 450).toFixed(2));
      engine.setSteerInput(cur + 0.22);
    }
  } else if (key === 'g') {
    if (!snap.engineRunning || e.shiftKey) {
      engine.toggleEngineAndBattery();
    } else {
      callbacks.onRepeatAnnouncement?.();
    }
  }
  else if (key === 'q') engine.setTurnSignal('left');
  else if (key === 'e') engine.setTurnSignal('right');
  else if (key === 'k') engine.toggleKneeling();
  else if (key === 'u') engine.toggleWheelchairRamp();
  else if (key === 'p') engine.toggleRoofPantograph();
  else if (key === 'r' && e.shiftKey) engine.setGear(snap.gear === 'R' ? 'D' : 'R');
  else if (key === 'n') engine.setGear('N');
  else if (snap.selectedVehicle === 'ikarus_280' && !e.repeat && (e.key === 'Shift' || key === ']')) {
    engine.shiftIkarusGear(1);
  } else if (snap.selectedVehicle === 'ikarus_280' && !e.repeat && (e.key === 'Control' || key === '[')) {
    engine.shiftIkarusGear(-1);
  }
  else if (key === 'l') engine.toggleHeadlights();
  else if (key === 'v') engine.toggleWipers();
  else if (key === 'o') engine.toggleHvac();
  else if (key === 'f') engine.toggleDefogger();
  else if (key === 'b' || e.key === ' ') {
    e.preventDefault();
    if (snap.parkingBrake && e.key === ' ') {
      engine.toggleParkingBrake();
    } else {
      engine.setHornActive(true);
      callbacks.onTriggerHorn();
    }
  } else if (key === 'm') callbacks.onToggleMute();
  else if (key === '1') engine.setCameraMode('cab');
  else if (key === '2') engine.setCameraMode('exterior');
  else if (key === '3') engine.setCameraMode('curb_doors');
  else if (key === '4') engine.setCameraMode('junction_look');
  else if (key === '5') engine.setCameraMode('cinematic');
  else if (key === 'c') engine.setCameraMode('walk');
}

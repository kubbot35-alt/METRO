import type { McbCircuitId } from '../equipmentCabinetSystem';
import { canOpenDoorsWithPsd } from '../platformScreenDoorsSystem';
import type { IStationProgress } from '../types';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';
import { buildStationProgress } from './simulationHelpers';

export interface IDoorPsdMcbValidation {
  readonly allowed: boolean;
  readonly psdAlarmBeep: boolean;
}

export function validatePsdAndMcbDoorOpen(
  state: ISimulationState,
  sys: ISimulationSystems,
  progress: IStationProgress,
): IDoorPsdMcbValidation {
  if (!sys.equipmentCabinet.areDoorsAllowed()) {
    sys.feedback.push(
      'Obwód drzwi odcięty! Załącz bezpiecznik MCB-2 (Sterowanie Drzwi) w Szafie Aparaturowej [7]',
      0,
      'warning',
    );
    return { allowed: false, psdAlarmBeep: false };
  }
  const psdCheck = canOpenDoorsWithPsd(
    state.line.id,
    progress.station.name,
    progress.distanceToTargetM,
  );
  if (!psdCheck.allowed) {
    sys.psd.notifyFailedDoorOpenAttempt();
    const dirPl = psdCheck.offsetM > 0
      ? `podjedź o ${Math.abs(psdCheck.offsetM).toFixed(1)} m`
      : `cofnij o ${Math.abs(psdCheck.offsetM).toFixed(1)} m`;
    sys.feedback.push(
      `Błąd pozycjonowania PSD — ${dirPl} (wymagane ±1.0 m od W4)`,
      0,
      'warning',
    );
    return { allowed: false, psdAlarmBeep: true };
  }
  return { allowed: true, psdAlarmBeep: false };
}

export function validateMcbDoorClose(
  _state: ISimulationState,
  sys: ISimulationSystems,
): boolean {
  if (!sys.equipmentCabinet.areDoorsAllowed()) {
    sys.feedback.push(
      'Obwód drzwi odcięty! Załącz bezpiecznik MCB-2 (Sterowanie Drzwi) w Szafie Aparaturowej [7]',
      0,
      'warning',
    );
    return false;
  }
  return true;
}

export function stepPsdAndEquipmentCabinet(
  state: ISimulationState,
  sys: ISimulationSystems,
  dtSec: number,
  tcmsFaultTriggeredNow: boolean,
): void {
  if (tcmsFaultTriggeredNow) {
    const activeFault = sys.tcms.getState().activeFault;
    const isPhotocellRetry =
      activeFault === 'car3_door_lock' && sys.incidents.getDoorFaultState().phase !== 'none';
    const trippedId = isPhotocellRetry
      ? null
      : sys.equipmentCabinet.tripBreakerForTcmsFault(activeFault);
    if (trippedId) {
      state.pendingMcbBreakerSnap = true;
    }
  }
  const progress = buildStationProgress(state);
  sys.psd.step({
    lineId: state.line.id,
    stationName: progress.station.name,
    inStopZone: progress.inStopZone,
    distanceToTargetM: progress.distanceToTargetM,
    speedKmh: state.kinematics.speedKmh,
    trainDoorState: state.doorState,
    dtSec,
  });
  if (!sys.equipmentCabinet.isHvacOn() && state.doorState === 'closed') {
    sys.comfort.applyBoost(-dtSec * 0.18);
  }
}

export function executeToggleMcbBreaker(
  state: ISimulationState,
  sys: ISimulationSystems,
  id: McbCircuitId,
): boolean {
  const res = sys.equipmentCabinet.toggleBreaker(id);
  state.pendingMcbBreakerSnap = true;
  if (res.nowOn && sys.tcms.getState().activeFault !== 'none') {
    sys.tcms.resolveActiveFault('reset');
  }
  sys.feedback.push(
    sys.equipmentCabinet.getState().lastActionMessagePl,
    0,
    res.nowOn ? 'success' : 'warning',
  );
  return res.nowOn;
}

export function executeToggleCabinetView(
  state: ISimulationState,
  sys: ISimulationSystems,
): boolean {
  if (state.phase !== 'playing') {
    return false;
  }
  const nextActive = sys.equipmentCabinet.toggleCabinetView();
  if (nextActive) {
    sys.rescueTowing.setCouplerCamera(false);
    sys.railfanCamera.deactivate();
    if (state.cameraMode !== 'cab') {
      state.cameraMode = 'cab';
    }
  }
  state.cameraNotice = {
    id: state.cameraNoticeId,
    label: nextActive
      ? 'Szafa Aparaturowa MCB [7] — kliknij bezpiecznik 3D'
      : 'Widok z fotela maszynisty',
    remainingSec: 2.4,
  };
  state.cameraNoticeId += 1;
  return nextActive;
}

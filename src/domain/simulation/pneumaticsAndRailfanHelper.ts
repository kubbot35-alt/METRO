import { computeRailJointGeometryProfile } from '../audio4PhysicsMath';
import { CAMERA_MODE_LABELS } from '../trainCatalog';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';

export interface IPneumaticsRailfanStepOutcome {
  readonly airDryerPurgeNow: boolean;
  readonly brakeReleaseHissNow: boolean;
  readonly springBrakeLockChanged: boolean;
  readonly railJointLoudness: number;
}

export function executeToggleRailfanCamera(state: ISimulationState, sys: ISimulationSystems): boolean {
  if (state.phase !== 'playing') return false;
  sys.equipmentCabinet.setCabinetView(false);
  sys.rescueTowing.setCouplerCamera(false);
  if (state.cameraMode === 'railfan') {
    state.cameraMode = 'cab';
    sys.railfanCamera.deactivate();
  } else {
    state.cameraMode = 'railfan';
    const coupled = sys.rescueTowing.getState(state.kinematics.positionM).coupled;
    sys.railfanCamera.activate({
      trainNoseZ: state.kinematics.positionM,
      travelDirection: 1,
      speedMs: state.kinematics.speedMs,
      stations: state.stations,
      consistLengthM: coupled ? 236 : 118,
    });
  }
  state.cameraNotice = {
    id: state.cameraNoticeId,
    label: CAMERA_MODE_LABELS[state.cameraMode],
    remainingSec: 2.5,
  };
  state.cameraNoticeId += 1;
  return state.cameraMode === 'railfan';
}

export function stepPneumaticsAndRailfan(
  state: ISimulationState,
  sys: ISimulationSystems,
  doorToggled: boolean,
  dt: number,
): IPneumaticsRailfanStepOutcome {
  const highVoltage = !sys.technicalEvents.getPowerOutageState().active && !sys.deadZones.getState().breakerTripped;
  const pneu = sys.pneumatics.step({
    dt,
    modelId: state.trainModel.id,
    serviceBrake: state.kinematics.serviceBrake,
    emergencyBrake: state.kinematics.emergencyBrake,
    doorStateChanged: doorToggled,
    mcbCompressorOn: sys.equipmentCabinet.isCompressorAllowed(),
    highVoltageAvailable: highVoltage,
    speedKmh: state.kinematics.speedKmh,
  });
  if (pneu.springBrakeLockChanged) {
    if (pneu.state.springBrakeLocked) {
      sys.feedback.push('HAMULCE POSTOJOWE SPRĘŻYNOWE ZABLOKOWANE! Ciśnienie < 5.5 bar — załącz MCB-3 (Sprężarka) [7]', 0, 'danger');
    } else {
      sys.feedback.push('Ciśnienie w zbiorniku głównym > 7.0 bar — hamulce sprężynowe zwolnione!', 0, 'success');
    }
  }
  if (state.cameraMode === 'railfan') {
    const coupled = sys.rescueTowing.getState(state.kinematics.positionM).coupled;
    sys.railfanCamera.update({
      trainNoseZ: state.kinematics.positionM,
      travelDirection: 1,
      speedMs: state.kinematics.speedMs,
      stations: state.stations,
      consistLengthM: coupled ? 236 : 118,
    });
  } else if (sys.railfanCamera.getState().active) {
    sys.railfanCamera.deactivate();
  }
  const railProfile = computeRailJointGeometryProfile(state.line.id, state.kinematics.speedKmh, state.kinematics.positionM < 50);
  return {
    airDryerPurgeNow: pneu.airDryerPurgeNow,
    brakeReleaseHissNow: pneu.brakeReleaseHissNow,
    springBrakeLockChanged: pneu.springBrakeLockChanged,
    railJointLoudness: railProfile.jointLoudness,
  };
}

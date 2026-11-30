import { PLATFORM_TOP_Y, type IArticulatedPassengerRig, type IPassengerUnit } from './passengerMeshFactory';

export function isInterchangeHubStation(stationName: string): boolean {
  return stationName.trim().toLowerCase() === 'świętokrzyska';
}

export function computeStationCrowdMultiplier(
  baseMult: number,
  stationName: string,
  surgeStationName?: string,
  surgeMult = 1,
): number {
  let mult = surgeStationName && stationName === surgeStationName ? baseMult * surgeMult : baseMult;
  if (isInterchangeHubStation(stationName)) mult *= 1.35;
  return mult;
}

export function applyWaitingPassengerPose(
  unit: IPassengerUnit,
  walkClock: number,
  isInterchange: boolean,
  setLimbPose: (rig: IArticulatedPassengerRig, swingRad: number) => void,
): void {
  if (!isInterchange || Math.abs(Math.round(unit.phaseOffset)) % 3 !== 0) {
    unit.group.position.set(unit.waitX, PLATFORM_TOP_Y, unit.baseZ);
    unit.group.rotation.y = unit.faceYaw;
    setLimbPose(unit, 0);
    return;
  }
  const targetCenterZ = 58.5;
  const dirZ = unit.baseZ < targetCenterZ ? 1 : -1;
  const cycle = walkClock * 0.85 + unit.phaseOffset;
  const driftZ = Math.sin(cycle) * 2.2 * dirZ;
  const velocitySign = Math.cos(cycle) * dirZ >= 0 ? 0 : Math.PI;
  const stepPhase = walkClock * 7.2 + unit.phaseOffset;
  unit.group.position.set(unit.waitX, PLATFORM_TOP_Y + Math.abs(Math.sin(stepPhase)) * 0.032, unit.baseZ + driftZ);
  unit.group.rotation.y = velocitySign;
  setLimbPose(unit, Math.sin(stepPhase) * 0.34);
}

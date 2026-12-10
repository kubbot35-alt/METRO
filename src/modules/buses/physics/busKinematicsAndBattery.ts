import {
  evaluateBusProjection,
  findActiveChargerZone,
  findActiveDieselStationZone,
  getBusRouteCatalog,
  type BusLineId,
  type BusVehicleId,
  type IkarusGearboxMode,
} from '../routes';
import type {
  BusGear,
  BusWeatherMode,
  IBusDoorsState,
} from './busPhysicsTypes';

export interface IBusKinematicState {
  readonly sM: number;
  readonly lateralOffsetM: number;
  readonly busYawRad: number;
  readonly trailerYawRad: number;
  readonly articulationAngleDeg: number;
  readonly antiJackknifeActive: boolean;
  readonly speedKmh: number;
  readonly accelerationMs2: number;
  readonly absActive: boolean;
  readonly absPulse: boolean;
  readonly curbImpactActive?: boolean;
  readonly curbImpactPulse?: boolean;
  readonly curbSuspensionOffsetM?: number;
  readonly frontWheelAngleRad: number;
  readonly steeringWheelDeg: number;
  readonly wheelRotationRad: number;
  readonly rearAxleCutInM: number;
  readonly zfGear: 1 | 2 | 3 | 4 | 5 | 6;
  readonly zfGearShiftPulse: boolean;
  readonly ikarusGear?: 1 | 2 | 3 | 4 | 5;
  readonly engineRpm: number;
  readonly dieselFuelPct: number;
  readonly coolantTempC: number;
  readonly dieselRefuelingActive: boolean;
  readonly batterySocPct: number;
  readonly powerKw: number;
  readonly ecoRegenKwh: number;
  readonly airPressureBar: number;
  readonly kneelingOffsetM: number;
  readonly fastChargingActive: boolean;
}

export interface IBusKinematicInput {
  readonly prev: IBusKinematicState;
  readonly vehicleId: BusVehicleId;
  readonly lineId: BusLineId;
  readonly engineRunning: boolean;
  readonly throttle: number;
  readonly brake: number;
  readonly steerInput: -1 | 0 | 1 | number;
  readonly retarderStage: 0 | 1 | 2 | 3;
  readonly gear: BusGear;
  readonly ikarusGear?: 1 | 2 | 3 | 4 | 5;
  readonly ikarusGearboxMode?: IkarusGearboxMode;
  readonly parkingBrake: boolean;
  readonly roofPantographUp: boolean;
  readonly kneelingActive: boolean;
  readonly doors: IBusDoorsState;
  readonly weather: BusWeatherMode;
  readonly routeDirection?: 1 | -1;
  readonly passengerLoadMassRatio?: number;
  readonly hvacPowerDrawKw?: number;
  readonly dtSec: number;
}

const SOLARIS_WHEELBASE_M = 5.9;
const TRAILER_HITCH_LENGTH_M = 6.4;
const MAX_FRONT_STEER_RAD = 0.58;
const BATTERY_CAPACITY_KWH = 320;
const CRITICAL_JACKKNIFE_DEG = 44;

function wrapAngleRad(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function resolveZfAutomaticGearAndRpm(
  speedKmh: number,
  throttle: number,
  engineRunning: boolean,
  prevGear: 1 | 2 | 3 | 4 | 5 | 6,
): {
  readonly zfGear: 1 | 2 | 3 | 4 | 5 | 6;
  readonly engineRpm: number;
  readonly shifted: boolean;
} {
  if (!engineRunning) return { zfGear: 1, engineRpm: 0, shifted: false };
  const absV = Math.abs(speedKmh);
  const thresholds: readonly number[] = [0, 11, 22, 34, 46, 58];
  let gear: 1 | 2 | 3 | 4 | 5 | 6 = 1;
  for (let i = thresholds.length - 1; i >= 0; i -= 1) {
    if (absV >= (thresholds[i] ?? 0)) {
      gear = (i + 1) as 1 | 2 | 3 | 4 | 5 | 6;
      break;
    }
  }
  const lowV = thresholds[gear - 1] ?? 0;
  const highV = gear < 6 ? (thresholds[gear] ?? 74) : 74;
  const bandRatio = Math.max(0, Math.min(1, (absV - lowV) / Math.max(4, highV - lowV)));
  const rpm = Math.round(650 + bandRatio * 1050 + throttle * 420);
  return { zfGear: gear, engineRpm: Math.min(2200, rpm), shifted: gear !== prevGear };
}

/**
 * Resolves Ikarus 280 5-speed Csepel/ASH75 manual or semi-automatic gearbox RPM, torque factor, and rev limiter.
 *
 * @param speedKmh - Current bus road speed in km/h.
 * @param throttle - Normalized accelerator input (0..1).
 * @param engineRunning - Whether the Rába-MAN D2156 diesel is running.
 * @param selectedGear - Driver-selected manual gear (`1..5`).
 * @param mode - `'manual'` (player controls shifts) or `'semi_auto'` (auto-assists shifts).
 * @returns Resulting gear, engine RPM (`620..2400`), torque multiplier, and over-rev indicator.
 */
export function resolveIkarusManualTransmission(
  speedKmh: number,
  throttle: number,
  engineRunning: boolean,
  selectedGear: 1 | 2 | 3 | 4 | 5,
  mode: IkarusGearboxMode,
): {
  readonly gear: 1 | 2 | 3 | 4 | 5;
  readonly engineRpm: number;
  readonly torqueMultiplier: number;
  readonly overRevLimited: boolean;
  readonly lugging: boolean;
} {
  if (!engineRunning) {
    return { gear: selectedGear, engineRpm: 0, torqueMultiplier: 0, overRevLimited: false, lugging: false };
  }
  const absV = Math.abs(speedKmh);
  const topSpeeds: readonly number[] = [18, 30, 46, 60, 74];
  let gear = selectedGear;
  if (mode === 'semi_auto') {
    const autoThresholds: readonly number[] = [0, 12, 24, 38, 52];
    for (let i = autoThresholds.length - 1; i >= 0; i -= 1) {
      if (absV >= (autoThresholds[i] ?? 0)) {
        gear = (i + 1) as 1 | 2 | 3 | 4 | 5;
        break;
      }
    }
  }
  const gearTopV = topSpeeds[gear - 1] ?? 18;
  const ratio = absV / gearTopV;
  const rawRpm = Math.round(620 + ratio * 1580 + throttle * 70);
  const engineRpm = Math.max(620, Math.min(2450, rawRpm));
  const lugging = gear >= 2 && absV > 2 && (engineRpm < 950 || ratio < 0.22);
  const overRevLimited = engineRpm >= 2250;
  let torqueMultiplier = 1.0;
  if (overRevLimited) torqueMultiplier = 0.14;
  else if (lugging) torqueMultiplier = 0.56;
  else if (engineRpm >= 1200 && engineRpm <= 1950) torqueMultiplier = 1.12;

  return {
    gear,
    engineRpm,
    torqueMultiplier,
    overRevLimited,
    lugging,
  };
}

export function stepArticulatedTrailerKinematics(
  prevArticulationDeg: number,
  busYawRad: number,
  frontWheelAngleRad: number,
  curvature: number,
  speedMs: number,
  gear: BusGear,
  isArticulated18: boolean,
  dtSec: number,
): {
  readonly articulationAngleDeg: number;
  readonly trailerYawRad: number;
  readonly antiJackknifeActive: boolean;
} {
  if (!isArticulated18) {
    return { articulationAngleDeg: 0, trailerYawRad: busYawRad, antiJackknifeActive: false };
  }
  if (gear === 'R' && speedMs < -0.05) {
    const foldRateDeg =
      (-speedMs / TRAILER_HITCH_LENGTH_M) *
      (frontWheelAngleRad * 95 + Math.sign(prevArticulationDeg || 1) * 14);
    const rawDeg = prevArticulationDeg + foldRateDeg * dtSec;
    const clampedDeg = Math.max(-47, Math.min(47, rawDeg));
    const antiJackknifeActive = Math.abs(clampedDeg) >= CRITICAL_JACKKNIFE_DEG;
    const trailerYawRad = busYawRad - (clampedDeg * Math.PI) / 180;
    return {
      articulationAngleDeg: Number(clampedDeg.toFixed(2)),
      trailerYawRad: Number(trailerYawRad.toFixed(4)),
      antiJackknifeActive,
    };
  }
  const targetBendDeg = Math.max(
    -42,
    Math.min(
      42,
      (frontWheelAngleRad * 54 + curvature * 620) * Math.min(1, Math.abs(speedMs) / 1.8 + 0.25),
    ),
  );
  const alignRate = Math.min(1, dtSec * (1.8 + Math.abs(speedMs) * 0.45));
  const nextDeg = prevArticulationDeg + (targetBendDeg - prevArticulationDeg) * alignRate;
  const trailerYawRad = busYawRad - (nextDeg * Math.PI) / 180;
  return {
    articulationAngleDeg: Number(nextDeg.toFixed(2)),
    trailerYawRad: Number(trailerYawRad.toFixed(4)),
    antiJackknifeActive: false,
  };
}

export function stepSolarisKinematicsAndBattery(
  input: IBusKinematicInput,
): IBusKinematicState {
  const { prev, dtSec, vehicleId, lineId } = input;
  const dir: 1 | -1 = input.routeDirection ?? 1;
  const isIkarus280 = vehicleId === 'ikarus_280';
  const isArticulated = vehicleId === 'solaris_urbino_18_diesel' || isIkarus280;
  const isDiesel = isArticulated;
  const maxRouteM = getBusRouteCatalog(lineId).totalDistanceM;
  const proj = evaluateBusProjection(prev.sM, prev.lateralOffsetM, prev.busYawRad, lineId, dir);

  const anyDoorOpen =
    input.doors.door1Open ||
    input.doors.door2Open ||
    input.doors.door3Open ||
    (isArticulated && input.doors.door4Open) ||
    input.doors.door1Ratio > 0.02 ||
    input.doors.door2Ratio > 0.02 ||
    input.doors.door3Ratio > 0.02 ||
    (isArticulated && input.doors.door4Ratio > 0.02);

  const charger = !isDiesel ? findActiveChargerZone(prev.sM, prev.lateralOffsetM, lineId) : null;
  const fastChargingActive =
    Boolean(charger) &&
    input.roofPantographUp &&
    input.gear === 'N' &&
    input.parkingBrake &&
    Math.abs(prev.speedKmh) < 0.5;

  const dieselZone = isDiesel ? findActiveDieselStationZone(prev.sM, prev.lateralOffsetM) : null;
  const dieselRefuelingActive =
    Boolean(dieselZone) &&
    input.gear === 'N' &&
    input.parkingBrake &&
    Math.abs(prev.speedKmh) < 0.5 &&
    prev.dieselFuelPct < 99.9;

  const speedRatio = Math.min(1, Math.abs(prev.speedKmh) / 65);
  const maxSteerAtSpeed = MAX_FRONT_STEER_RAD * (1 - speedRatio * 0.52);
  let nextSteerRad = prev.frontWheelAngleRad;
  if (Math.abs(input.steerInput) > 0.01) {
    nextSteerRad += input.steerInput * (1.25 - speedRatio * 0.45) * dtSec;
    nextSteerRad = Math.max(-maxSteerAtSpeed, Math.min(maxSteerAtSpeed, nextSteerRad));
  } else {
    nextSteerRad += (0 - nextSteerRad) * Math.min(1, (1.9 + speedRatio * 2.2) * dtSec);
  }
  const steeringWheelDeg = Number(((nextSteerRad / MAX_FRONT_STEER_RAD) * 450).toFixed(1));

  const isCobble = proj.sample.surfaceType === 'royal_route_cobble';
  const adhesion =
    input.weather === 'winter_ice'
      ? isCobble
        ? 0.38
        : 0.46
      : input.weather === 'rain'
        ? isCobble
          ? 0.62
          : 0.74
        : 1.0;

  const jackknifeLock = isArticulated && input.gear === 'R' && prev.antiJackknifeActive;
  const immobilised =
    !input.engineRunning ||
    input.parkingBrake ||
    anyDoorOpen ||
    input.doors.stopBrakeEngaged ||
    input.kneelingActive ||
    fastChargingActive ||
    dieselRefuelingActive ||
    jackknifeLock;

  // Ikarus 280 pre-dates modern ABS
  const absActive =
    !isIkarus280 &&
    !immobilised &&
    input.brake >= 0.45 &&
    Math.abs(prev.speedKmh) > 6 &&
    (input.weather === 'winter_ice' ||
      input.weather === 'rain' ||
      (isCobble && input.weather !== 'clear'));
  const absModWave = absActive ? 0.88 + Math.sin(prev.sM * 5.8 + prev.wheelRotationRad * 4) * 0.12 : 1.0;
  const absPulse = absActive && Math.sin(prev.sM * 5.8 + prev.wheelRotationRad * 4) > 0.72;

  const ikarusTx = isIkarus280
    ? resolveIkarusManualTransmission(
        prev.speedKmh,
        input.throttle,
        input.engineRunning,
        input.ikarusGear ?? 1,
        input.ikarusGearboxMode ?? 'manual',
      )
    : null;

  let accelMs2 = 0;
  const hvacKw = input.hvacPowerDrawKw ?? 0;
  let powerKw = (input.engineRunning ? 8 : 1) + hvacKw;
  const loadMassPenalty = 1 - Math.max(0, Math.min(1, input.passengerLoadMassRatio ?? 0.4)) * 0.12;
  const massFactor = (isIkarus280 ? 0.78 : isArticulated ? 0.84 : 1.0) * loadMassPenalty;

  if (immobilised) {
    accelMs2 = prev.speedKmh > 0.1 ? -3.4 : prev.speedKmh < -0.1 ? 3.4 : 0;
  } else {
    const gearDir = input.gear === 'D' ? 1 : input.gear === 'R' ? -1 : 0;
    const ikarusTorque = ikarusTx && gearDir > 0 ? ikarusTx.torqueMultiplier : 1.0;
    const driveAccel = gearDir * input.throttle * 1.48 * massFactor * adhesion * ikarusTorque;
    const retarderDecel =
      input.throttle < 0.05 && Math.abs(prev.speedKmh) > 3 ? input.retarderStage * (isIkarus280 ? 0.25 : 0.42) : 0;
    const serviceBrakeDecel = input.brake * 2.95 * adhesion * absModWave;
    const totalBrake = retarderDecel + serviceBrakeDecel;
    accelMs2 = driveAccel - (prev.speedKmh >= 0 ? 1 : -1) * totalBrake;
    if (input.throttle > 0.02 && gearDir !== 0) {
      powerKw = 14 + input.throttle * (isArticulated ? 240 : 195) + hvacKw;
    } else if (totalBrake > 0.1 && Math.abs(prev.speedKmh) > 4) {
      powerKw = -Math.min(165, retarderDecel * 68 + serviceBrakeDecel * 35) + hvacKw;
    }
  }

  const gradeDrag = Math.sin(proj.sample.pitchRad * dir) * 9.81;
  const rollingDrag = Math.abs(prev.speedKmh) > 0.1 ? (prev.speedKmh >= 0 ? 1 : -1) * 0.11 : 0;
  const netAccel = immobilised ? accelMs2 : accelMs2 - gradeDrag - rollingDrag;

  const prevMs = prev.speedKmh / 3.6;
  let nextMs = prevMs + netAccel * dtSec;
  if (immobilised && Math.sign(nextMs) !== Math.sign(prevMs)) nextMs = 0;
  if (input.gear === 'D') nextMs = Math.max(0, Math.min(70 / 3.6, nextMs));
  else if (input.gear === 'R') nextMs = Math.max(-15 / 3.6, Math.min(0, nextMs));

  const nextSpeedKmh = Number((nextMs * 3.6).toFixed(2));
  const yawRate = (nextMs / SOLARIS_WHEELBASE_M) * Math.tan(nextSteerRad);
  const rawYaw = prev.busYawRad - yawRate * dtSec;
  const nextSample = evaluateBusProjection(
    prev.sM + dir * nextMs * dtSec,
    prev.lateralOffsetM,
    rawYaw,
    lineId,
    dir,
  ).sample;
  const refYaw = dir === -1 ? nextSample.yawRad + Math.PI : nextSample.yawRad;
  const clampedRelHeading = Math.max(-0.42, Math.min(0.42, wrapAngleRad(rawYaw - refYaw)));
  const nextYawRad = wrapAngleRad(refYaw + clampedRelHeading);

  const nextSM = Math.max(
    10,
    Math.min(maxRouteM - 10, prev.sM + dir * Math.cos(clampedRelHeading) * nextMs * dtSec),
  );
  const minLat = dir === -1 ? -(nextSample.curbRightOffsetM + 0.22) : -nextSample.roadWidthM * 0.45;
  const maxLat = dir === -1 ? nextSample.roadWidthM * 0.45 : nextSample.curbRightOffsetM + 0.18;
  let nextLatM = Math.max(
    minLat,
    Math.min(maxLat, prev.lateralOffsetM - dir * Math.sin(clampedRelHeading) * nextMs * dtSec),
  );

  // Raised +0.14m Curb Impact & Climbing Physics (engaged when crossing past the outer curb face)
  const activeCurbLimit = nextSample.curbRightOffsetM + 0.12;
  const hittingCurb =
    Math.abs(nextSpeedKmh) > 4.2 &&
    ((dir === 1 && nextLatM >= activeCurbLimit) || (dir === -1 && nextLatM <= -activeCurbLimit));
  const curbImpactPulse = hittingCurb && !prev.curbImpactActive;
  let finalSpeedKmh = nextSpeedKmh;
  if (hittingCurb) {
    const curbDampFactor = curbImpactPulse ? 0.9 : Math.max(0.97, 1 - 0.08 * dtSec);
    finalSpeedKmh = Number((nextSpeedKmh * curbDampFactor).toFixed(2));
    nextLatM = dir === 1 ? Math.min(nextLatM, activeCurbLimit + 0.08) : Math.max(nextLatM, -activeCurbLimit - 0.08);
  }
  const targetCurbSusp = hittingCurb ? 0.085 : 0;
  const curbSuspensionOffsetM = Number(
    ((prev.curbSuspensionOffsetM ?? 0) + (targetCurbSusp - (prev.curbSuspensionOffsetM ?? 0)) * Math.min(1, dtSec * 12)).toFixed(3),
  );

  const art = stepArticulatedTrailerKinematics(
    prev.articulationAngleDeg,
    nextYawRad,
    nextSteerRad,
    nextSample.curvature * dir,
    finalSpeedKmh / 3.6,
    input.gear,
    isArticulated,
    dtSec,
  );

  const cutInFactor = isArticulated ? 1.12 : 0.62;
  const rearAxleCutInM = Number(
    (Math.abs(Math.sin(nextSteerRad)) * cutInFactor + Math.abs(art.articulationAngleDeg) * 0.012).toFixed(2),
  );
  const wheelRotationRad = (prev.wheelRotationRad + (finalSpeedKmh / 3.6 / 0.48) * dtSec) % (Math.PI * 2);

  const zf = resolveZfAutomaticGearAndRpm(finalSpeedKmh, input.throttle, input.engineRunning, prev.zfGear);
  const activeGear = isIkarus280 && ikarusTx ? ikarusTx.gear : zf.zfGear;
  const activeRpm = isIkarus280 && ikarusTx ? ikarusTx.engineRpm : zf.engineRpm;

  let nextFuelPct = prev.dieselFuelPct;
  if (dieselRefuelingActive && dieselZone) {
    nextFuelPct = Math.min(100, nextFuelPct + dieselZone.flowRatePctPerSec * dtSec);
  } else if (isDiesel && input.engineRunning) {
    nextFuelPct = Math.max(4, nextFuelPct - (0.004 + input.throttle * 0.024 + hvacKw * 0.00025) * dtSec);
  }
  const targetCoolant = input.engineRunning ? 85 : 38;
  const coolantTempC = Number(
    (prev.coolantTempC + (targetCoolant - prev.coolantTempC) * Math.min(1, dtSec * 0.35)).toFixed(1),
  );

  let nextSoc = prev.batterySocPct;
  let nextRegen = prev.ecoRegenKwh;
  if (fastChargingActive && charger) {
    powerKw = -charger.powerKw;
    const chargedKwh = (charger.powerKw * dtSec) / 3600;
    nextSoc = Math.min(100, nextSoc + (chargedKwh / BATTERY_CAPACITY_KWH) * 100 * 14);
  } else if (!isDiesel) {
    const deltaKwh = (powerKw * dtSec) / 3600;
    nextSoc = Math.max(5, Math.min(100, nextSoc - (deltaKwh / BATTERY_CAPACITY_KWH) * 100));
    if (powerKw < 0) nextRegen += Math.abs(deltaKwh);
  }

  const targetKneelM = !isIkarus280 && input.kneelingActive ? 0.08 : 0;
  const rawKneelM = prev.kneelingOffsetM + (targetKneelM - prev.kneelingOffsetM) * Math.min(1, dtSec * 4.2);
  const kneelingOffsetM = Math.abs(targetKneelM - rawKneelM) < 0.0025 ? targetKneelM : Number(rawKneelM.toFixed(3));
  const airPressureBar = Number(
    Math.max(8.2, Math.min(10.0, prev.airPressureBar + (input.kneelingActive ? -0.18 : 0.14) * dtSec)).toFixed(2),
  );

  return {
    sM: Number(nextSM.toFixed(2)),
    lateralOffsetM: Number(nextLatM.toFixed(2)),
    busYawRad: Number(nextYawRad.toFixed(4)),
    trailerYawRad: art.trailerYawRad,
    articulationAngleDeg: art.articulationAngleDeg,
    antiJackknifeActive: art.antiJackknifeActive,
    speedKmh: finalSpeedKmh,
    accelerationMs2: Number(netAccel.toFixed(2)),
    absActive,
    absPulse,
    curbImpactActive: hittingCurb,
    curbImpactPulse,
    curbSuspensionOffsetM,
    frontWheelAngleRad: Number(nextSteerRad.toFixed(4)),
    steeringWheelDeg,
    wheelRotationRad: Number(wheelRotationRad.toFixed(3)),
    rearAxleCutInM,
    zfGear: zf.zfGear,
    zfGearShiftPulse: vehicleId === 'solaris_urbino_18_diesel' && zf.shifted,
    ikarusGear: Math.min(5, Math.max(1, activeGear)) as 1 | 2 | 3 | 4 | 5,
    engineRpm: activeRpm,
    dieselFuelPct: Number(nextFuelPct.toFixed(2)),
    coolantTempC,
    dieselRefuelingActive,
    batterySocPct: Number(nextSoc.toFixed(3)),
    powerKw: Math.round(powerKw),
    ecoRegenKwh: Number(nextRegen.toFixed(4)),
    airPressureBar,
    kneelingOffsetM,
    fastChargingActive,
  };
}


import { getTramRouteCatalog, R3_MOKOTOW_DEPOT_GATE_M } from '../routes/line17Catalog';
import { isInsideSectionInsulator, sampleTramRouteSpline } from '../routes/line9SplineMath';
import type { TramLineId, TramStartMode, TramVehicleId } from '../routes/tramRouteTypes';
import type { TramWeatherMode } from './tramPhysicsTypes';

export interface ITramElectricalStepInput {
  readonly vehicleId: TramVehicleId;
  readonly lineId: TramLineId;
  readonly startMode: TramStartMode;
  readonly positionM: number;
  readonly speedKmh: number;
  readonly controllerNotch: number;
  readonly prevContactorStep: number;
  readonly depotGateOpenRatio: number;
  readonly trackBrakeActive: boolean;
  readonly sandingActive: boolean;
  readonly pantographUp: boolean;
  readonly pantographHeightM: number;
  readonly wsBreakerTripped: boolean;
  readonly arcFlashIntensity: number;
  readonly ecoEnergyUsedKwh: number;
  readonly ecoRegenKwh: number;
  readonly weather: TramWeatherMode;
  readonly routeDirection?: 1 | -1;
  readonly passengerLoadMassRatio?: number;
  readonly dtSec: number;
}

export interface ITramElectricalStepResult {
  readonly positionM: number;
  readonly speedKmh: number;
  readonly accelerationMs2: number;
  readonly contactorNotchStep: number;
  readonly depotGateOpenRatio: number;
  readonly trackBrakeActive: boolean;
  readonly wheelSlipActive: boolean;
  readonly pantographHeightM: number;
  readonly wsBreakerTripped: boolean;
  readonly arcFlashIntensity: number;
  readonly arcSparkPulse: boolean;
  readonly contactorClackPulse: boolean;
  readonly breakerTripBanner: boolean;
  readonly depotGateBlockedBanner: boolean;
  readonly ecoEnergyUsedKwh: number;
  readonly ecoRegenKwh: number;
}

export function quantizeKonstal105NaNotch(controllerNotch: number): number {
  return Math.max(-7, Math.min(7, Math.round(controllerNotch * 7)));
}

export function stepTramTractionAndElectrical(
  inp: ITramElectricalStepInput,
): ITramElectricalStepResult {
  const catalog = getTramRouteCatalog(inp.lineId);
  const sample = sampleTramRouteSpline(inp.positionM, inp.lineId);
  const inInsulator = isInsideSectionInsulator(inp.positionM, inp.lineId);
  const dir = inp.routeDirection ?? 1;
  const loadMassFactor = 1 - Math.max(0, Math.min(1, inp.passengerLoadMassRatio ?? 0.5)) * 0.12;

  let wsBreakerTripped = inp.wsBreakerTripped;
  let arcFlashIntensity = inp.arcFlashIntensity;
  let arcSparkPulse = false;
  let breakerTripBanner = false;

  if (inInsulator && inp.controllerNotch > 0.12 && !wsBreakerTripped) {
    wsBreakerTripped = true;
    arcFlashIntensity = 1.0;
    arcSparkPulse = true;
    breakerTripBanner = true;
  }

  const targetPantographH = inp.pantographUp ? sample.wireHeightM : 3.68;
  const pantographHeightM =
    inp.pantographHeightM + (targetPantographH - inp.pantographHeightM) * Math.min(1, inp.dtSec * 6);

  // R-3 Mokotów depot gate opens smoothly once pantograph is raised in Cold & Dark mode
  const targetGate = inp.startMode === 'depot_r3_cold_dark' && !inp.pantographUp ? 0 : 1;
  const depotGateOpenRatio = Number(
    (inp.depotGateOpenRatio + (targetGate - inp.depotGateOpenRatio) * Math.min(1, inp.dtSec * 1.8)).toFixed(3),
  );

  // Konstal 105Na stepped resistor/contactor traction (-7..+7 discrete steps) vs Pesa Swing / Hyundai Warsolino SiC
  const is105Na = inp.vehicleId === 'konstal_105na';
  const isWarsolino = inp.vehicleId === 'hyundai_140n_warsolino';
  const contactorNotchStep = is105Na ? Math.round(inp.controllerNotch * 7) : Math.round(inp.controllerNotch * 10);
  const contactorClackPulse = is105Na && contactorNotchStep !== inp.prevContactorStep;
  const effectiveNotch = is105Na ? contactorNotchStep / 7 : inp.controllerNotch;

  const has600v = inp.pantographUp && !wsBreakerTripped && !inInsulator;
  // Street grooved rails have lower dry adhesion (~0.86) than sheltered underground metro tracks
  const streetBaseAdhesion =
    inp.weather === 'winter_ice'
      ? 0.38
      : inp.weather === 'autumn_leaves'
        ? 0.50
        : inp.weather === 'rain'
          ? 0.64
          : 0.86;
  const effectiveAdhesion = Math.min(
    1.0,
    streetBaseAdhesion - (is105Na ? 0.05 : 0) + (inp.sandingActive ? 0.36 : 0),
  );
  const slipThreshold = effectiveAdhesion + 0.04;
  const wheelSlipActive =
    !inp.trackBrakeActive &&
    ((effectiveNotch > 0 && has600v && Math.abs(effectiveNotch) > slipThreshold) ||
      (effectiveNotch < -0.15 && inp.speedKmh > 3 && Math.abs(effectiveNotch) > slipThreshold));

  let accel = 0;
  if (inp.trackBrakeActive) {
    // Electromagnetic rail brake clamps directly onto grooved steel rails independent of wheel adhesion
    accel = is105Na ? -3.45 : isWarsolino ? -3.4 : -3.35;
  } else if (effectiveNotch > 0 && has600v) {
    const eff = wheelSlipActive ? 0.44 : 1.0;
    const driveGain = (is105Na ? 1.48 : isWarsolino ? 1.44 : 1.38) * loadMassFactor;
    accel = effectiveNotch * driveGain * eff;
  } else if (effectiveNotch < 0) {
    const eff = wheelSlipActive ? 0.52 : 1.0;
    const weatherGripPenalty =
      inp.weather === 'winter_ice' && !inp.sandingActive
        ? 0.68
        : inp.weather === 'autumn_leaves' && !inp.sandingActive
          ? 0.8
          : 1.0;
    const brakeGain = (is105Na ? 1.85 : isWarsolino ? 1.72 : 1.65) * loadMassFactor * weatherGripPenalty;
    accel = effectiveNotch * brakeGain * eff;
  }

  const gradeDrag = Math.sin(sample.pitchRad * dir) * 9.81;
  const rollingDrag = inp.speedKmh > 0.1 ? 0.09 + inp.speedKmh * inp.speedKmh * 0.00018 : 0;
  const netAccel = accel - gradeDrag - rollingDrag;

  let nextSpeedMs = Math.max(0, Math.min(72 / 3.6, inp.speedKmh / 3.6 + netAccel * inp.dtSec));
  let nextPosM = Math.max(
    0,
    Math.min(catalog.totalDistanceM, inp.positionM + dir * nextSpeedMs * inp.dtSec),
  );
  let depotGateBlockedBanner = false;

  if (
    inp.startMode === 'depot_r3_cold_dark' &&
    depotGateOpenRatio < 0.75 &&
    inp.positionM < R3_MOKOTOW_DEPOT_GATE_M &&
    nextPosM >= R3_MOKOTOW_DEPOT_GATE_M - 3
  ) {
    nextSpeedMs = 0;
    nextPosM = R3_MOKOTOW_DEPOT_GATE_M - 3;
    depotGateBlockedBanner = true;
  }

  const speedKmh = Number((nextSpeedMs * 3.6).toFixed(2));
  const trackBrakeActive = speedKmh < 0.2 ? false : inp.trackBrakeActive;

  const powerKw = has600v ? effectiveNotch * Math.max(10, speedKmh) * (is105Na ? 9.1 : isWarsolino ? 7.8 : 8.2) : 0;
  let ecoEnergyUsedKwh = inp.ecoEnergyUsedKwh;
  let ecoRegenKwh = inp.ecoRegenKwh;
  if (powerKw > 0) {
    ecoEnergyUsedKwh += (powerKw * inp.dtSec) / 3600;
  } else if (effectiveNotch < -0.05 && speedKmh > 4 && has600v) {
    // Classic 105Na dissipates heat (28%), Swing recovers 68%, Hyundai Warsolino SiC inverter recovers 74%
    const regenEff = is105Na ? 0.28 : isWarsolino ? 0.74 : 0.68;
    ecoRegenKwh += (Math.abs(powerKw) * regenEff * inp.dtSec) / 3600;
  }

  // Iced catenary creates frequent crisp electric sparks in winter_ice, moderate sparks in rain
  if (inp.weather === 'winter_ice' && has600v && speedKmh > 10 && Math.sin(nextPosM * 0.63) > 0.84) {
    arcFlashIntensity = 1.0;
    arcSparkPulse = true;
  } else if (inp.weather === 'rain' && has600v && speedKmh > 18 && Math.sin(nextPosM * 0.37) > 0.96) {
    arcFlashIntensity = 0.85;
    arcSparkPulse = true;
  } else {
    arcFlashIntensity = Math.max(0, arcFlashIntensity - inp.dtSec * 3.8);
  }

  return {
    positionM: nextPosM,
    speedKmh,
    accelerationMs2: Number(netAccel.toFixed(2)),
    contactorNotchStep,
    depotGateOpenRatio,
    trackBrakeActive,
    wheelSlipActive,
    pantographHeightM,
    wsBreakerTripped,
    arcFlashIntensity,
    arcSparkPulse,
    contactorClackPulse,
    breakerTripBanner,
    depotGateBlockedBanner,
    ecoEnergyUsedKwh,
    ecoRegenKwh,
  };
}

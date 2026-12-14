import { getTramRouteCatalog, R3_MOKOTOW_DEPOT_GATE_M } from '../routes/line17Catalog';
import { evaluateSplineArcScale, isInsideSectionInsulator, sampleTramRouteSpline } from '../routes/line9SplineMath';
import type { TramLineId, TramStartMode, TramVehicleId } from '../routes/tramRouteTypes';
import { evaluateTramDriveCurve, type TramBrakeMode } from './tramControllerAndDriveModel';
import type { TramWeatherMode } from './tramPhysicsTypes';

export interface ITramElectricalStepInput {
  readonly vehicleId: TramVehicleId;
  readonly lineId: TramLineId;
  readonly startMode: TramStartMode;
  readonly positionM: number;
  readonly speedKmh: number;
  readonly controllerNotch: number;
  readonly appliedControllerNotch?: number;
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
  readonly appliedControllerNotch: number;
  readonly brakeMode: TramBrakeMode;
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
  const loadMassFactor = 1 - Math.max(0, Math.min(1, inp.passengerLoadMassRatio ?? 0.5)) * 0.1;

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

  const targetGate = inp.startMode === 'depot_r3_cold_dark' && !inp.pantographUp ? 0 : 1;
  const depotGateOpenRatio = Number(
    (inp.depotGateOpenRatio + (targetGate - inp.depotGateOpenRatio) * Math.min(1, inp.dtSec * 1.8)).toFixed(3),
  );

  const is105Na = inp.vehicleId === 'konstal_105na';
  const isWarsolino = inp.vehicleId === 'hyundai_140n_warsolino';
  const contactorNotchStep = is105Na ? Math.round(inp.controllerNotch * 7) : Math.round(inp.controllerNotch * 4);
  const contactorClackPulse = is105Na && contactorNotchStep !== inp.prevContactorStep;
  const targetNotch = is105Na ? contactorNotchStep / 7 : inp.controllerNotch;

  const has600v = inp.pantographUp && !wsBreakerTripped && !inInsulator;
  const drive = evaluateTramDriveCurve({
    vehicleId: inp.vehicleId,
    targetNotch,
    appliedNotch: inp.appliedControllerNotch ?? targetNotch,
    speedKmh: inp.speedKmh,
    has600v,
    trackBrakeActive: inp.trackBrakeActive,
    sandingActive: inp.sandingActive,
    weather: inp.weather,
    loadMassFactor,
    dtSec: inp.dtSec,
  });

  const gradeDrag = Math.sin(sample.pitchRad * dir) * 9.81;
  // Realistic steel-wheel-on-steel-rail rolling & aerodynamic resistance for distinct smooth 0% coasting (Wybieg)
  const rollingDrag = inp.speedKmh > 0.08 ? 0.044 + inp.speedKmh * inp.speedKmh * 0.00011 : 0;
  const netAccel = drive.accelerationMs2 - gradeDrag - rollingDrag;

  let nextSpeedMs = Math.max(0, Math.min(72 / 3.6, inp.speedKmh / 3.6 + netAccel * inp.dtSec));
  const arcScale = evaluateSplineArcScale(inp.positionM, inp.lineId);
  let nextPosM = Math.max(
    0,
    Math.min(catalog.totalDistanceM, inp.positionM + (dir * nextSpeedMs * inp.dtSec) / arcScale),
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
  const trackBrakeActive = inp.trackBrakeActive;

  const powerKw = has600v ? drive.appliedNotch * Math.max(10, speedKmh) * (is105Na ? 9.1 : isWarsolino ? 7.8 : 8.2) : 0;
  let ecoEnergyUsedKwh = inp.ecoEnergyUsedKwh;
  let ecoRegenKwh = inp.ecoRegenKwh;
  if (powerKw > 0) {
    ecoEnergyUsedKwh += (powerKw * inp.dtSec) / 3600;
  } else if (drive.appliedNotch < -0.05 && speedKmh > 1.2 && has600v) {
    const regenEff = is105Na ? 0.28 : isWarsolino ? 0.74 : 0.68;
    ecoRegenKwh += (Math.abs(powerKw) * regenEff * inp.dtSec) / 3600;
  }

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
    appliedControllerNotch: drive.appliedNotch,
    brakeMode: drive.brakeMode,
    contactorNotchStep,
    depotGateOpenRatio,
    trackBrakeActive,
    wheelSlipActive: drive.wheelSlipActive,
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

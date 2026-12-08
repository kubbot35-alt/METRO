import type { IColdDarkState } from './coldDarkSystem';
import type { DoorSide, DoorState, LanguageId } from '../types/stationTypes';
import type { HeadlightMode } from '../types/trainTypes';

export type CabControlId =
  | 'doors_left'
  | 'doors_right'
  | 'lights'
  | 'wipers'
  | 'horn'
  | 'intercom'
  | 'czuwak'
  | 'emergency'
  | 'sander'
  | 'cd_battery'
  | 'cd_third_rail'
  | 'cd_brake_test'
  | 'cd_reverser_sip'
  | 'sun_visor'
  | 'cab_light'
  | 'e_timetable'
  | 'cab_door'
  | 'ws_breaker';

export interface ICabControlSpec {
  readonly id: CabControlId;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly keyHint: string;
  readonly baseHex: number;
  readonly activeHex: number;
}

export interface ICabLampState {
  readonly emissiveHex: number;
  readonly intensity: number;
  readonly active: boolean;
}

export interface ICabHoverTooltip {
  readonly controlId: CabControlId;
  readonly screenX: number;
  readonly screenY: number;
}

/**
 * Segregated telemetry slice required to evaluate 3D cab button lamp emissive states.
 * Structural subtype of ISimulationSnapshot (ISP compliance).
 */
export interface ICabLampTelemetrySlice {
  readonly doorState: DoorState;
  readonly openDoorSide: DoorSide | null;
  readonly doorFault: { readonly phase: string };
  readonly currentStation: { readonly station: { readonly platformSide?: DoorSide } };
  readonly canToggleDoors: boolean;
  readonly kinematics: { readonly emergencyBrake: boolean };
  readonly atpActive: boolean;
  readonly sop2: { readonly status: 'normal' | 'warning' | 'intervention' };
  readonly isOverspeeding: boolean;
  readonly headlightMode: HeadlightMode;
  readonly paIntercom: { readonly activeMessage: unknown | null; readonly cooldownRemainingSec: number };
  readonly weather: {
    readonly sanderActive: boolean;
    readonly wheelSlipActive: boolean;
    readonly wipersOn: boolean;
  };
  readonly coldDark: IColdDarkState;
  readonly czuwak: {
    readonly active: boolean;
    readonly buzzerActive?: boolean;
    readonly tcmsResetRequired?: boolean;
  };
  readonly hornActive: boolean;
  readonly sunVisorDown: boolean;
  readonly cabLightOn: boolean;
  readonly walkAround?: { readonly canEnter: boolean };
  readonly deadZone?: { readonly breakerTripped: boolean; readonly activeZone: unknown | null };
}

export const CAB_CONTROLS_CATALOG: readonly ICabControlSpec[] = [
  { id: 'doors_left', labelPl: 'Drzwi lewe', labelEn: 'Left doors', keyHint: 'Q', baseHex: 0x064e3b, activeHex: 0x22c55e },
  { id: 'doors_right', labelPl: 'Drzwi prawe', labelEn: 'Right doors', keyHint: 'E', baseHex: 0x064e3b, activeHex: 0x22c55e },
  { id: 'czuwak', labelPl: 'Czuwak Aktywny CA/SHP', labelEn: 'Active Vigilance (CA/SHP)', keyHint: 'Spacja / C', baseHex: 0x78350f, activeHex: 0xf59e0b },
  { id: 'emergency', labelPl: 'Hamulec bezpieczeństwa / SOP-2', labelEn: 'Emergency brake / SOP-2', keyHint: 'B', baseHex: 0x7f1d1d, activeHex: 0xef4444 },
  { id: 'lights', labelPl: 'Światła czołowe', labelEn: 'Headlights', keyHint: 'L', baseHex: 0x1e3a5f, activeHex: 0x38bdf8 },
  { id: 'wipers', labelPl: 'Wycieraczki', labelEn: 'Wipers', keyHint: 'X', baseHex: 0x164e63, activeHex: 0x06b6d4 },
  { id: 'horn', labelPl: 'Sygnał dźwiękowy (Klakson)', labelEn: 'Horn', keyHint: 'H', baseHex: 0x713f12, activeHex: 0xfacc15 },
  { id: 'intercom', labelPl: 'Interkom pasażerski (PA)', labelEn: 'Passenger Intercom (PA)', keyHint: 'I', baseHex: 0x134e4a, activeHex: 0x2dd4bf },
  { id: 'sander', labelPl: 'Piasecznica (przyczepność)', labelEn: 'Sander (wheel adhesion)', keyHint: 'P', baseHex: 0x78350f, activeHex: 0xf59e0b },
  { id: 'cd_battery', labelPl: 'Bateria 24V/110V (Cold & Dark)', labelEn: 'Battery 24V/110V (Cold & Dark)', keyHint: '1', baseHex: 0x1e3a5f, activeHex: 0x38bdf8 },
  { id: 'cd_third_rail', labelPl: 'Odbieraki 3. szyny 750V DC', labelEn: '750V Third-Rail Collector', keyHint: '2', baseHex: 0x78350f, activeHex: 0xf59e0b },
  { id: 'cd_brake_test', labelPl: 'Próba hamulca / Postojowy', labelEn: 'Brake Test / Parking Brake', keyHint: '3', baseHex: 0x064e3b, activeHex: 0x22c55e },
  { id: 'cd_reverser_sip', labelPl: 'Nawrotnik (Przód) + SIP', labelEn: 'Reverser (Fwd) + SIP', keyHint: '4', baseHex: 0x312e81, activeHex: 0xa78bfa },
  { id: 'sun_visor', labelPl: 'Roleta przeciwsłoneczna', labelEn: 'Sun Visor Blind', keyHint: 'O', baseHex: 0x1e293b, activeHex: 0xf59e0b },
  { id: 'cab_light', labelPl: 'Lampka kabiny', labelEn: 'Cab Dome Light', keyHint: 'K', baseHex: 0x334155, activeHex: 0xfde047 },
  { id: 'e_timetable', labelPl: 'Tablet E-Rozkład (karta)', labelEn: 'E-Timetable Tablet', keyHint: 'Klik', baseHex: 0x0f172a, activeHex: 0x38bdf8 },
  { id: 'cab_door', labelPl: 'Drzwi kabiny (Wyjdź pieszo)', labelEn: 'Cab Door (Walk-Around FPP)', keyHint: 'C', baseHex: 0x1e293b, activeHex: 0x22c55e },
  { id: 'ws_breaker', labelPl: 'Wyłącznik Szybki (WS 750V)', labelEn: 'High-Speed Breaker (WS 750V)', keyHint: 'Klik / T', baseHex: 0x14532d, activeHex: 0x22c55e },
];

export function getCabControlSpec(id: CabControlId): ICabControlSpec {
  return CAB_CONTROLS_CATALOG.find((item) => item.id === id) ?? CAB_CONTROLS_CATALOG[0];
}

export function formatCabControlLabel(id: CabControlId, language: LanguageId): string {
  const spec = getCabControlSpec(id);
  const name = language === 'en' ? spec.labelEn : spec.labelPl;
  return `${name} [${spec.keyHint}]`;
}

function computeDoorLampState(
  snapshot: ICabLampTelemetrySlice,
  side: DoorSide,
  blinkFast: boolean,
  blinkSlow: boolean,
): ICabLampState {
  const isOpen = snapshot.doorState === 'open' && snapshot.openDoorSide === side;
  const fault = snapshot.doorFault.phase !== 'none';
  if (fault && isOpen) {
    return { emissiveHex: 0xf59e0b, intensity: blinkFast ? 2.1 : 0.35, active: true };
  }
  if (isOpen) {
    return { emissiveHex: 0x22c55e, intensity: blinkSlow ? 2.1 : 0.55, active: true };
  }
  const stationSide = snapshot.currentStation.station.platformSide ?? 'left';
  if (snapshot.canToggleDoors && stationSide === side) {
    return { emissiveHex: 0x10b981, intensity: 0.95, active: true };
  }
  return { emissiveHex: 0x064e3b, intensity: 0.16, active: false };
}

function computeEmergencyLampState(snapshot: ICabLampTelemetrySlice, blinkFast: boolean): ICabLampState {
  const alarm =
    snapshot.kinematics.emergencyBrake || snapshot.atpActive || snapshot.sop2.status === 'intervention';
  if (alarm) {
    return { emissiveHex: 0xef4444, intensity: blinkFast ? 2.4 : 0.45, active: true };
  }
  if (snapshot.sop2.status === 'warning' || snapshot.isOverspeeding) {
    return { emissiveHex: 0xf97316, intensity: blinkFast ? 1.9 : 0.4, active: true };
  }
  return { emissiveHex: 0x7f1d1d, intensity: 0.28, active: false };
}

function computeLightsLampState(snapshot: ICabLampTelemetrySlice): ICabLampState {
  if (snapshot.headlightMode === 'high') {
    return { emissiveHex: 0x38bdf8, intensity: 2.1, active: true };
  }
  if (snapshot.headlightMode === 'low') {
    return { emissiveHex: 0xfbbf24, intensity: 1.35, active: true };
  }
  return { emissiveHex: 0x1e3a5f, intensity: 0.14, active: false };
}

function computeIntercomLampState(snapshot: ICabLampTelemetrySlice, blinkSlow: boolean): ICabLampState {
  if (snapshot.paIntercom.activeMessage !== null) {
    return { emissiveHex: 0x2dd4bf, intensity: blinkSlow ? 2.0 : 0.8, active: true };
  }
  if (snapshot.paIntercom.cooldownRemainingSec > 0.1) {
    return { emissiveHex: 0xd97706, intensity: 0.55, active: false };
  }
  return { emissiveHex: 0x134e4a, intensity: 0.24, active: false };
}

function computeSanderLampState(snapshot: ICabLampTelemetrySlice, blinkFast: boolean): ICabLampState {
  if (snapshot.weather.sanderActive) {
    return { emissiveHex: 0xfacc15, intensity: 2.2, active: true };
  }
  if (snapshot.weather.wheelSlipActive) {
    return { emissiveHex: 0xf97316, intensity: blinkFast ? 2.4 : 0.35, active: true };
  }
  return { emissiveHex: 0x78350f, intensity: 0.18, active: false };
}

function computeColdDarkButtonLamp(
  isDone: boolean,
  isNext: boolean,
  doneHex: number,
  nextHex: number,
  blinkSlow: boolean,
): ICabLampState {
  if (isDone) return { emissiveHex: doneHex, intensity: 1.45, active: true };
  if (isNext) return { emissiveHex: nextHex, intensity: blinkSlow ? 2.3 : 0.45, active: false };
  return { emissiveHex: 0x1e293b, intensity: 0.08, active: false };
}

export function computeCabLampStates(
  snapshot: ICabLampTelemetrySlice,
  elapsedSec: number,
): Record<CabControlId, ICabLampState> {
  const blinkFast = Math.sin(elapsedSec * 12) > 0;
  const blinkSlow = Math.sin(elapsedSec * 5.2) > 0;
  const cd = snapshot.coldDark;
  const darkDesk = cd.enabled && !cd.batteryOn;
  const offLamp: ICabLampState = { emissiveHex: 0x0f172a, intensity: 0.02, active: false };
  return {
    doors_left: darkDesk ? offLamp : computeDoorLampState(snapshot, 'left', blinkFast, blinkSlow),
    doors_right: darkDesk ? offLamp : computeDoorLampState(snapshot, 'right', blinkFast, blinkSlow),
    czuwak: darkDesk
      ? offLamp
      : snapshot.czuwak.tcmsResetRequired
        ? { emissiveHex: 0xef4444, intensity: 2.8, active: true }
        : snapshot.czuwak.buzzerActive
          ? { emissiveHex: 0xef4444, intensity: blinkFast ? 3.0 : 0.35, active: true }
          : snapshot.czuwak.active
            ? { emissiveHex: 0xf59e0b, intensity: blinkSlow ? 2.5 : 0.35, active: true }
            : { emissiveHex: 0x78350f, intensity: 0.16, active: false },
    emergency: darkDesk ? offLamp : computeEmergencyLampState(snapshot, blinkFast),
    lights:
      cd.activeStep === 'lights'
        ? { emissiveHex: 0x38bdf8, intensity: blinkSlow ? 2.4 : 0.4, active: false }
        : darkDesk
          ? offLamp
          : computeLightsLampState(snapshot),
    wipers: darkDesk
      ? offLamp
      : snapshot.weather.wipersOn
        ? { emissiveHex: 0x06b6d4, intensity: 1.65, active: true }
        : { emissiveHex: 0x164e63, intensity: 0.14, active: false },
    horn: darkDesk
      ? offLamp
      : snapshot.hornActive
        ? { emissiveHex: 0xfacc15, intensity: 2.1, active: true }
        : { emissiveHex: 0x713f12, intensity: 0.18, active: false },
    intercom: darkDesk ? offLamp : computeIntercomLampState(snapshot, blinkSlow),
    sander: darkDesk ? offLamp : computeSanderLampState(snapshot, blinkFast),
    cd_battery: computeColdDarkButtonLamp(
      cd.batteryOn && cd.bootComplete,
      cd.activeStep === 'battery',
      0x38bdf8,
      0xf59e0b,
      blinkSlow,
    ),
    cd_third_rail: computeColdDarkButtonLamp(
      cd.thirdRail750vOn,
      cd.activeStep === 'third_rail',
      0x22c55e,
      0xf59e0b,
      blinkSlow,
    ),
    cd_brake_test: computeColdDarkButtonLamp(
      cd.brakeTestDone,
      cd.activeStep === 'brake_test',
      0x22c55e,
      0x38bdf8,
      blinkSlow,
    ),
    cd_reverser_sip: computeColdDarkButtonLamp(
      cd.reverserForward && cd.sipBoardSet,
      cd.activeStep === 'reverser_sip',
      0xa78bfa,
      0x22d3ee,
      blinkSlow,
    ),
    sun_visor: snapshot.sunVisorDown
      ? { emissiveHex: 0xf59e0b, intensity: 1.1, active: true }
      : { emissiveHex: 0x1e293b, intensity: 0.12, active: false },
    cab_light: snapshot.cabLightOn
      ? { emissiveHex: 0xfde047, intensity: 1.85, active: true }
      : { emissiveHex: 0x334155, intensity: 0.15, active: false },
    e_timetable: darkDesk ? offLamp : { emissiveHex: 0x38bdf8, intensity: 1.15, active: true },
    cab_door: snapshot.walkAround?.canEnter
      ? { emissiveHex: 0x22c55e, intensity: 1.15, active: true }
      : { emissiveHex: 0x1e293b, intensity: 0.1, active: false },
    ws_breaker: darkDesk
      ? offLamp
      : snapshot.deadZone?.breakerTripped
        ? { emissiveHex: 0xef4444, intensity: blinkFast ? 2.9 : 0.35, active: true }
        : snapshot.deadZone?.activeZone !== null && snapshot.deadZone?.activeZone !== undefined
          ? { emissiveHex: 0xf59e0b, intensity: blinkSlow ? 1.8 : 0.4, active: false }
          : { emissiveHex: 0x22c55e, intensity: 1.15, active: false },
  };
}

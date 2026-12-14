import type { TrainVisualTheme } from './types';

export interface ICabPbrMaterialProfile {
  readonly theme: TrainVisualTheme;
  readonly deskColorHex: number;
  readonly deskRoughness: number;
  readonly deskMetalness: number;
  readonly panelColorHex: number;
  readonly panelRoughness: number;
  readonly panelMetalness: number;
  readonly metalTrimColorHex: number;
  readonly metalTrimRoughness: number;
  readonly metalTrimMetalness: number;
  readonly bezelColorHex: number;
  readonly bezelRoughness: number;
  readonly bezelMetalness: number;
  readonly bezelClearcoat: number;
  readonly windshieldTintHex: number;
  readonly windshieldClearcoat: number;
  readonly windshieldClearcoatRoughness: number;
  readonly windshieldBaseOpacity: number;
}

export interface ICabSuspensionProfile {
  readonly theme: TrainVisualTheme;
  readonly suspensionType: 'air_spring' | 'coil_spring';
  readonly swayDamping: number;
  readonly bobDamping: number;
  readonly pitchDamping: number;
  readonly rollDamping: number;
  readonly brakeDiveGain: number;
  readonly turnoutRollGain: number;
  readonly verticalStiffness: number;
}

export interface ICabTelemetryPodInput {
  readonly clockSec: number;
  readonly brakePipeBar: number;
  readonly brakeCylinderBar: number;
  readonly wipersOn: boolean;
  readonly highBeamOn: boolean;
  readonly emergencyActive: boolean;
  readonly powered: boolean;
}

export interface ICabTelemetryPodState {
  readonly clockText: string;
  readonly hourAngleRad: number;
  readonly minuteAngleRad: number;
  readonly brakePipeBar: number;
  readonly brakeCylinderBar: number;
  readonly pipeNeedleRad: number;
  readonly cylinderNeedleRad: number;
  readonly wipersOn: boolean;
  readonly highBeamOn: boolean;
  readonly emergencyActive: boolean;
  readonly powered: boolean;
}

const PBR_PROFILES: Readonly<Record<TrainVisualTheme, ICabPbrMaterialProfile>> = {
  modern: {
    theme: 'modern',
    deskColorHex: 0x131822,
    deskRoughness: 0.68,
    deskMetalness: 0.18,
    panelColorHex: 0x1e2531,
    panelRoughness: 0.52,
    panelMetalness: 0.32,
    metalTrimColorHex: 0xaab7c7,
    metalTrimRoughness: 0.22,
    metalTrimMetalness: 0.88,
    bezelColorHex: 0x0a0f17,
    bezelRoughness: 0.24,
    bezelMetalness: 0.62,
    bezelClearcoat: 0.55,
    windshieldTintHex: 0xd8ecff,
    windshieldClearcoat: 1.0,
    windshieldClearcoatRoughness: 0.08,
    windshieldBaseOpacity: 0.068,
  },
  varsovia: {
    theme: 'varsovia',
    deskColorHex: 0x0e131c,
    deskRoughness: 0.66,
    deskMetalness: 0.2,
    panelColorHex: 0x161c27,
    panelRoughness: 0.54,
    panelMetalness: 0.3,
    metalTrimColorHex: 0xd0dae6,
    metalTrimRoughness: 0.2,
    metalTrimMetalness: 0.9,
    bezelColorHex: 0x060a12,
    bezelRoughness: 0.16,
    bezelMetalness: 0.68,
    bezelClearcoat: 0.72,
    windshieldTintHex: 0xe0f2fe,
    windshieldClearcoat: 1.0,
    windshieldClearcoatRoughness: 0.06,
    windshieldBaseOpacity: 0.074,
  },
  retro: {
    theme: 'retro',
    deskColorHex: 0x4b5563,
    deskRoughness: 0.72,
    deskMetalness: 0.3,
    panelColorHex: 0x3b6054,
    panelRoughness: 0.66,
    panelMetalness: 0.28,
    metalTrimColorHex: 0xb4bec9,
    metalTrimRoughness: 0.24,
    metalTrimMetalness: 0.88,
    bezelColorHex: 0x111827,
    bezelRoughness: 0.32,
    bezelMetalness: 0.58,
    bezelClearcoat: 0.38,
    windshieldTintHex: 0xdbe9d8,
    windshieldClearcoat: 0.88,
    windshieldClearcoatRoughness: 0.13,
    windshieldBaseOpacity: 0.072,
  },
  alstom: {
    theme: 'alstom',
    deskColorHex: 0x181f2b,
    deskRoughness: 0.68,
    deskMetalness: 0.2,
    panelColorHex: 0x222b3a,
    panelRoughness: 0.54,
    panelMetalness: 0.32,
    metalTrimColorHex: 0xb8c4d4,
    metalTrimRoughness: 0.22,
    metalTrimMetalness: 0.86,
    bezelColorHex: 0x0c111a,
    bezelRoughness: 0.26,
    bezelMetalness: 0.58,
    bezelClearcoat: 0.48,
    windshieldTintHex: 0xdbeafe,
    windshieldClearcoat: 0.95,
    windshieldClearcoatRoughness: 0.09,
    windshieldBaseOpacity: 0.068,
  },
};

const SUSPENSION_PROFILES: Readonly<Record<TrainVisualTheme, ICabSuspensionProfile>> = {
  modern: {
    theme: 'modern',
    suspensionType: 'air_spring',
    swayDamping: 9.2,
    bobDamping: 12.6,
    pitchDamping: 6.4,
    rollDamping: 6.2,
    brakeDiveGain: 0.92,
    turnoutRollGain: 0.88,
    verticalStiffness: 0.88,
  },
  varsovia: {
    theme: 'varsovia',
    suspensionType: 'air_spring',
    swayDamping: 9.8,
    bobDamping: 13.4,
    pitchDamping: 6.8,
    rollDamping: 6.6,
    brakeDiveGain: 0.88,
    turnoutRollGain: 0.84,
    verticalStiffness: 0.84,
  },
  retro: {
    theme: 'retro',
    suspensionType: 'coil_spring',
    swayDamping: 12.2,
    bobDamping: 16.5,
    pitchDamping: 8.6,
    rollDamping: 8.2,
    brakeDiveGain: 1.18,
    turnoutRollGain: 1.24,
    verticalStiffness: 1.22,
  },
  alstom: {
    theme: 'alstom',
    suspensionType: 'air_spring',
    swayDamping: 10.2,
    bobDamping: 13.8,
    pitchDamping: 7.2,
    rollDamping: 6.9,
    brakeDiveGain: 0.96,
    turnoutRollGain: 0.95,
    verticalStiffness: 0.94,
  },
};

export function computeCabPbrMaterialProfile(theme: TrainVisualTheme): ICabPbrMaterialProfile {
  return PBR_PROFILES[theme] ?? PBR_PROFILES.modern;
}

export function computeCabSuspensionProfile(theme: TrainVisualTheme): ICabSuspensionProfile {
  return SUSPENSION_PROFILES[theme] ?? SUSPENSION_PROFILES.modern;
}

export function computeBrakeReleaseReboundOffset(
  prevBrake: number,
  currBrake: number,
  speedKmh: number,
): number {
  const drop = prevBrake - currBrake;
  if (drop <= 0.14 || speedKmh > 18) return 0;
  const lowSpeedFactor = 1 - Math.min(1, speedKmh / 18) * 0.65;
  return Math.min(0.018, drop * 0.022 * lowSpeedFactor);
}

export function formatCabClockHms(clockSec: number): string {
  const wrapped = ((Math.floor(clockSec) % 86400) + 86400) % 86400;
  const hh = Math.floor(wrapped / 3600);
  const mm = Math.floor((wrapped % 3600) / 60);
  const ss = wrapped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function pressureBarToGaugeRad(bar: number, maxBar = 8): number {
  const norm = Math.max(0, Math.min(1, bar / maxBar));
  return Math.PI * 0.75 - norm * Math.PI * 1.5;
}

export function computeCabTelemetryPodState(input: ICabTelemetryPodInput): ICabTelemetryPodState {
  const wrapped = ((input.clockSec % 86400) + 86400) % 86400;
  const hours = (wrapped / 3600) % 12;
  const minutes = (wrapped % 3600) / 60;
  const pipe = Math.max(0, Math.min(8, input.brakePipeBar));
  const cyl = Math.max(0, Math.min(8, input.brakeCylinderBar));
  return {
    clockText: formatCabClockHms(wrapped),
    hourAngleRad: -(hours / 12) * Math.PI * 2,
    minuteAngleRad: -(minutes / 60) * Math.PI * 2,
    brakePipeBar: pipe,
    brakeCylinderBar: cyl,
    pipeNeedleRad: pressureBarToGaugeRad(pipe, 8),
    cylinderNeedleRad: pressureBarToGaugeRad(cyl, 8),
    wipersOn: input.wipersOn,
    highBeamOn: input.highBeamOn,
    emergencyActive: input.emergencyActive,
    powered: input.powered,
  };
}

import type { OperationalEventsMode } from '../../engine/types';

export interface IOperationalEventScales {
  readonly incidentProbabilityScale: number;
  readonly tcmsFaultChanceScale: number;
  readonly trackworkZoneCountScale: number;
  readonly powerOutageScale: number;
}

const MODE_SCALES: Readonly<Record<OperationalEventsMode, IOperationalEventScales>> = {
  off: {
    incidentProbabilityScale: 0,
    tcmsFaultChanceScale: 0,
    trackworkZoneCountScale: 0,
    powerOutageScale: 0,
  },
  low: {
    incidentProbabilityScale: 0.45,
    tcmsFaultChanceScale: 0.45,
    trackworkZoneCountScale: 0.5,
    powerOutageScale: 0.45,
  },
  realistic: {
    incidentProbabilityScale: 1.0,
    tcmsFaultChanceScale: 1.0,
    trackworkZoneCountScale: 1.0,
    powerOutageScale: 1.0,
  },
  frequent: {
    incidentProbabilityScale: 1.85,
    tcmsFaultChanceScale: 1.85,
    trackworkZoneCountScale: 1.5,
    powerOutageScale: 1.75,
  },
};

export function resolveOperationalEventScales(mode: OperationalEventsMode): IOperationalEventScales {
  return MODE_SCALES[mode] ?? MODE_SCALES.realistic;
}

import { computeSipDirectionHeader, type ISipDirectionHeader } from '../../domain/stationLifeAiSync';
import type { LanguageId, TimeOfDayId } from '../types/stationTypes';

export interface IPlatformSipRow {
  readonly destination: string;
  readonly etaText: string;
  readonly isImminent: boolean;
}

export interface IPlatformSipDisplayData {
  readonly lineBadge: string;
  readonly row1: IPlatformSipRow;
  readonly row2: IPlatformSipRow;
  readonly clockText: string;
  readonly tickerText?: string | null;
  readonly tickerSeverity?: 'info' | 'warning' | 'disruption';
  readonly directionHeader?: ISipDirectionHeader;
}

export interface IPlatformSipCountdownInput {
  readonly lang: LanguageId;
  readonly trackSide: 'player' | 'opposite';
  readonly lineBadge: string;
  readonly destinationLed: string;
  readonly oppositeDestinationLed: string;
  readonly stationIndex: number;
  readonly stationDistanceM: number;
  readonly playerPositionM: number;
  readonly playerSpeedMs: number;
  readonly leadingTrainActive: boolean;
  readonly leadingTrainPositionM: number;
  readonly leadingTrainSpeedMs: number;
  readonly oncomingTrainActive: boolean;
  readonly oncomingTrainPositionM: number;
  readonly oncomingTrainSpeedMs: number;
  readonly timeOfDayId: TimeOfDayId;
  readonly clockSec: number;
  readonly wtpHeadwaySec?: number | null;
  readonly wtpTickerText?: string | null;
  readonly wtpTickerSeverity?: 'info' | 'warning' | 'disruption';
  readonly doorsOpenAtStation?: boolean;
}

export interface IPlatformSipCalculator {
  compute(input: IPlatformSipCountdownInput): IPlatformSipDisplayData;
}

const HEADWAY_MIN_BY_TOD: Readonly<Record<TimeOfDayId, number>> = {
  rush: 3,
  midday: 4,
  sunset: 4,
  evening: 6,
  night_service: 14,
};

function formatClockText(clockSec: number): string {
  const norm = ((Math.floor(clockSec) % 86400) + 86400) % 86400;
  const hh = String(Math.floor(norm / 3600)).padStart(2, '0');
  const mm = String(Math.floor((norm % 3600) / 60)).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatDistanceEta(
  distanceM: number,
  speedMs: number,
  lang: LanguageId,
): { readonly text: string; readonly imminent: boolean } {
  if (Math.abs(distanceM) <= 35) {
    return { text: lang === 'en' ? 'NOW' : 'TERAZ', imminent: true };
  }
  if (distanceM > 35 && distanceM <= 200) {
    return { text: lang === 'en' ? 'ARR' : 'WJAZD', imminent: true };
  }
  const effectiveSpeed = Math.max(9.5, speedMs || 14.5);
  const mins = Math.max(1, Math.min(19, Math.round(distanceM / (effectiveSpeed * 60))));
  return { text: `${mins} min`, imminent: false };
}

function computePlayerTrackRows(
  input: IPlatformSipCountdownInput,
  headwayMin: number,
): { readonly row1: IPlatformSipRow; readonly row2: IPlatformSipRow } {
  const dest = input.destinationLed;
  const playerDist = input.stationDistanceM - input.playerPositionM;
  const leadDist = input.leadingTrainActive ? input.stationDistanceM - input.leadingTrainPositionM : -999;
  const hasLeadAhead = input.leadingTrainActive && leadDist >= -35 && leadDist < playerDist;
  if (hasLeadAhead) {
    const first = formatDistanceEta(leadDist, input.leadingTrainSpeedMs, input.lang);
    const second = formatDistanceEta(playerDist, input.playerSpeedMs, input.lang);
    return {
      row1: { destination: dest, etaText: first.text, isImminent: first.imminent },
      row2: { destination: dest, etaText: second.text, isImminent: second.imminent },
    };
  }
  if (playerDist >= -35) {
    const first = formatDistanceEta(playerDist, input.playerSpeedMs, input.lang);
    const baseMin = first.imminent ? 0 : Math.max(1, parseInt(first.text, 10) || 1);
    return {
      row1: { destination: dest, etaText: first.text, isImminent: first.imminent },
      row2: { destination: dest, etaText: `${baseMin + headwayMin} min`, isImminent: false },
    };
  }
  const offset = ((input.stationIndex + Math.floor(input.clockSec / 60)) % headwayMin) + 1;
  return {
    row1: { destination: dest, etaText: `${offset} min`, isImminent: false },
    row2: { destination: dest, etaText: `${offset + headwayMin} min`, isImminent: false },
  };
}

function computeOppositeTrackRows(
  input: IPlatformSipCountdownInput,
  headwayMin: number,
): { readonly row1: IPlatformSipRow; readonly row2: IPlatformSipRow } {
  const dest = input.oppositeDestinationLed;
  const distToStation = input.oncomingTrainPositionM - input.stationDistanceM;
  if (input.oncomingTrainActive && distToStation >= -35) {
    const first = formatDistanceEta(distToStation, input.oncomingTrainSpeedMs, input.lang);
    const baseMin = first.imminent ? 0 : Math.max(1, parseInt(first.text, 10) || 1);
    return {
      row1: { destination: dest, etaText: first.text, isImminent: first.imminent },
      row2: { destination: dest, etaText: `${baseMin + headwayMin} min`, isImminent: false },
    };
  }
  const cyc = ((input.stationIndex * 2 + Math.floor(input.clockSec / 60)) % headwayMin) + 1;
  return {
    row1: { destination: dest, etaText: `${cyc} min`, isImminent: false },
    row2: { destination: dest, etaText: `${cyc + headwayMin} min`, isImminent: false },
  };
}

export function computePlatformSipCountdown(input: IPlatformSipCountdownInput): IPlatformSipDisplayData {
  const headwayMin =
    input.wtpHeadwaySec != null && Number.isFinite(input.wtpHeadwaySec)
      ? Math.max(2, Math.min(18, Math.round(input.wtpHeadwaySec / 60)))
      : (HEADWAY_MIN_BY_TOD[input.timeOfDayId] ?? 4);
  const rows =
    input.trackSide === 'player'
      ? computePlayerTrackRows(input, headwayMin)
      : computeOppositeTrackRows(input, headwayMin);
  const nearestDist =
    input.trackSide === 'player'
      ? input.stationDistanceM - input.playerPositionM
      : input.oncomingTrainActive
        ? input.oncomingTrainPositionM - input.stationDistanceM
        : 999;
  const nearestSpeed = input.trackSide === 'player' ? input.playerSpeedMs : input.oncomingTrainSpeedMs;
  const directionHeader = computeSipDirectionHeader(
    input.trackSide,
    nearestDist,
    nearestSpeed,
    Boolean(input.doorsOpenAtStation),
    input.lang,
  );
  return {
    lineBadge: input.lineBadge,
    row1: rows.row1,
    row2: rows.row2,
    clockText: formatClockText(input.clockSec),
    tickerText: input.wtpTickerText ?? null,
    tickerSeverity: input.wtpTickerSeverity ?? 'info',
    directionHeader,
  };
}

export class PlatformSipCalculator implements IPlatformSipCalculator {
  public compute(input: IPlatformSipCountdownInput): IPlatformSipDisplayData {
    return computePlatformSipCountdown(input);
  }
}

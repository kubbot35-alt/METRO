import { buildSpeedZonesForStations } from './routeData';
import { RETURN_LEG_FIRST_STATION_M } from './turnaroundSystem';
import type { IMetroLineSpec, IStationSpec, RouteDirection } from './types';

export const FULL_SHIFT_XP_MULTIPLIER = 2.5;
export const FULL_SHIFT_STAGE1_BONUS_PTS = 150;
export const FULL_SHIFT_STAGE2_BONUS_PTS = 250;
export const FULL_SHIFT_STAGE3_BONUS_PTS = 300;
export const FULL_SHIFT_OUTBOUND_MAX_STATIONS = 3;
export const FULL_SHIFT_RETURN_MAX_STATIONS = 2;

export type FullShiftStageId = 1 | 2 | 3;

export interface IFullShiftStageSummary {
  readonly stage: FullShiftStageId;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly completed: boolean;
}

export interface IFullShiftState {
  readonly active: boolean;
  readonly currentStage: FullShiftStageId;
  readonly stageTitlePl: string;
  readonly stageTitleEn: string;
  readonly stageObjectivePl: string;
  readonly stageObjectiveEn: string;
  readonly depotWashCompleted: boolean;
  readonly outboundLegCompleted: boolean;
  readonly turnaroundCompleted: boolean;
  readonly returnLegCompleted: boolean;
  readonly shiftCompleted: boolean;
  readonly totalShiftDistanceKm: number;
  readonly sop2SafetyPercent: number;
  readonly stages: readonly IFullShiftStageSummary[];
}

export function sliceOutboundLineForFullShift(line: IMetroLineSpec): IMetroLineSpec {
  if (line.stations.length <= FULL_SHIFT_OUTBOUND_MAX_STATIONS) {
    return line;
  }
  const slicedStations = line.stations.slice(0, FULL_SHIFT_OUTBOUND_MAX_STATIONS);
  const lastStation = slicedStations[slicedStations.length - 1];
  return {
    ...line,
    destinationLed: lastStation ? lastStation.name.toUpperCase() : line.destinationLed,
    stations: slicedStations,
    speedZones: buildSpeedZonesForStations(slicedStations),
  };
}

export function buildShortReturnLegForFullShift(outboundLine: IMetroLineSpec): {
  readonly spec: IMetroLineSpec;
  readonly nextDirection: RouteDirection;
} {
  const nextDirection: RouteDirection = outboundLine.direction === 'reverse' ? 'normal' : 'reverse';
  const reversed = [...outboundLine.stations].reverse().slice(0, Math.min(FULL_SHIFT_RETURN_MAX_STATIONS, outboundLine.stations.length));
  const originDistM = outboundLine.stations[outboundLine.stations.length - 1]?.distanceM ?? 1800;
  const adjustedStations: IStationSpec[] = reversed.map((st, idx) => {
    const deltaFromTerminus = Math.max(0, originDistM - st.distanceM);
    const distanceM = idx === 0 ? RETURN_LEG_FIRST_STATION_M : RETURN_LEG_FIRST_STATION_M + Math.max(480, deltaFromTerminus);
    return { ...st, distanceM };
  });
  const lastReturn = adjustedStations[adjustedStations.length - 1];
  const firstReturn = adjustedStations[0];
  return {
    nextDirection,
    spec: {
      ...outboundLine,
      direction: nextDirection,
      hasSurfaceStart: false,
      tunnelPortalDistanceM: null,
      destinationLed: lastReturn ? lastReturn.name.toUpperCase() : outboundLine.oppositeDestinationLed,
      oppositeDestinationLed: firstReturn ? firstReturn.name.toUpperCase() : outboundLine.destinationLed,
      stations: adjustedStations,
      speedZones: buildSpeedZonesForStations(adjustedStations),
    },
  };
}

export function computeSop2SafetyPercent(
  sop2Interventions: number,
  overspeedViolations: number,
  redSignalViolations: number,
  czuwakViolations: number,
): number {
  const deduction =
    sop2Interventions * 18 +
    overspeedViolations * 7 +
    redSignalViolations * 25 +
    czuwakViolations * 15;
  return Math.max(0, Math.min(100, 100 - deduction));
}

function getStageText(stage: FullShiftStageId, hasSurfaceDepot: boolean): {
  readonly titlePl: string;
  readonly titleEn: string;
  readonly objectivePl: string;
  readonly objectiveEn: string;
} {
  if (stage === 1) {
    return hasSurfaceDepot
      ? {
          titlePl: 'Etap 1/3: Wyjazd z hali STP Kabaty i myjnia',
          titleEn: 'Stage 1/3: STP Kabaty Hall Exit & Train Wash',
          objectivePl: 'Wyjedź z hali postojowej (≤ 20 km/h), przejedź przez myjnię (≤ 10 km/h) i wjedź na szlak.',
          objectiveEn: 'Exit the stabling hall (≤ 20 km/h), pass through the train wash (≤ 10 km/h), and enter the main track.',
        }
      : {
          titlePl: 'Etap 1/3: Przygotowanie składu i wyjazd na szlak',
          titleEn: 'Stage 1/3: Train Preparation & Track Departure',
          objectivePl: 'Włącz światła, rusz ze stacji początkowej i rozpędź skład w tunelu szlakowym.',
          objectiveEn: 'Turn on headlights, depart the origin station, and enter the main running tunnel.',
        };
  }
  if (stage === 2) {
    return {
      titlePl: 'Etap 2/3: Kurs pasażerski z pasażerami',
      titleEn: 'Stage 2/3: Passenger Service Leg',
      objectivePl: 'Obsłuż wszystkie stacje odcinka zgodnie z rozkładem i reaguj na zdarzenia w tunelu.',
      objectiveEn: 'Serve all stations on the section on schedule and respond to tunnel technical events.',
    };
  }
  return {
    titlePl: 'Etap 3/3: Tor odstawczy, zmiana kabiny i kurs powrotny',
    titleEn: 'Stage 3/3: Turnaround Siding, Cab Switch & Return Trip',
    objectivePl: 'Wjedź na tor odstawczy (≤ 20 km/h), zmień kabinę [T] i ukończ krótki kurs powrotny.',
    objectiveEn: 'Enter turnaround siding (≤ 20 km/h), switch cab [T], and complete the short return leg.',
  };
}

export interface IFullShiftSnapshotInput {
  readonly active: boolean;
  readonly currentStage: FullShiftStageId;
  readonly hasSurfaceDepot: boolean;
  readonly depotWashCompleted: boolean;
  readonly outboundLegCompleted: boolean;
  readonly turnaroundCompleted: boolean;
  readonly returnLegCompleted: boolean;
  readonly totalDistanceM: number;
  readonly sop2Interventions: number;
  readonly overspeedViolations: number;
  readonly redSignalViolations: number;
  readonly czuwakViolations: number;
}

export function buildFullShiftState(input: IFullShiftSnapshotInput): IFullShiftState {
  const copy = getStageText(input.currentStage, input.hasSurfaceDepot);
  const stages: readonly IFullShiftStageSummary[] = [
    {
      stage: 1,
      titlePl: input.hasSurfaceDepot ? '1. Hala STP Kabaty i myjnia' : '1. Wyjazd na szlak',
      titleEn: input.hasSurfaceDepot ? '1. STP Kabaty Hall & Wash' : '1. Mainline Departure',
      completed: input.depotWashCompleted,
    },
    {
      stage: 2,
      titlePl: '2. Kurs pasażerski',
      titleEn: '2. Passenger Service',
      completed: input.outboundLegCompleted,
    },
    {
      stage: 3,
      titlePl: '3. Tor odstawczy i powrót',
      titleEn: '3. Turnaround & Return Leg',
      completed: input.returnLegCompleted,
    },
  ];
  return {
    active: input.active,
    currentStage: input.currentStage,
    stageTitlePl: copy.titlePl,
    stageTitleEn: copy.titleEn,
    stageObjectivePl: copy.objectivePl,
    stageObjectiveEn: copy.objectiveEn,
    depotWashCompleted: input.depotWashCompleted,
    outboundLegCompleted: input.outboundLegCompleted,
    turnaroundCompleted: input.turnaroundCompleted,
    returnLegCompleted: input.returnLegCompleted,
    shiftCompleted: input.returnLegCompleted,
    totalShiftDistanceKm: Number(Math.max(0, input.totalDistanceM / 1000).toFixed(2)),
    sop2SafetyPercent: computeSop2SafetyPercent(
      input.sop2Interventions,
      input.overspeedViolations,
      input.redSignalViolations,
      input.czuwakViolations,
    ),
    stages,
  };
}

import {
  type DispatcherIncidentKind,
  type DispatcherTrackDirection,
  type IDispatcherIncident,
  type IDispatcherSignal,
  type IDispatcherTrain,
} from './trafficDispatcherTypes';
import type { DriverGrade, IStationSpec, TrainModelId } from './types';

export const DISPATCH_TRAIN_MODELS: readonly TrainModelId[] = ['inspiro', 'varsovia', 'seria81'];

export interface IMutableDispatcherTrain {
  id: string;
  code: string;
  modelId: TrainModelId;
  direction: DispatcherTrackDirection;
  positionM: number;
  speedKmh: number;
  heldByDispatcher: boolean;
  stoppedAtSignal: boolean;
  dwellingAtStationCode: string | null;
  dwellRemainingSec: number;
  lastServedStationIdx: number;
  passengersOnBoard: number;
}

export interface IMutableDispatcherSignal {
  id: number;
  code: string;
  direction: DispatcherTrackDirection;
  distanceM: number;
  manualRedOverride: boolean;
}

export function buildInitialDispatcherSignals(stations: readonly IStationSpec[]): IMutableDispatcherSignal[] {
  const list: IMutableDispatcherSignal[] = [];
  const step = Math.max(1, Math.floor(stations.length / 4));
  let id = 1;
  for (let i = 1; i < stations.length; i += step) {
    const dist = Math.round((stations[i - 1].distanceM + stations[i].distanceM) * 0.5);
    list.push({ id, code: `S1-${id}`, direction: 'forward', distanceM: dist, manualRedOverride: false });
    list.push({ id: id + 10, code: `S2-${id}`, direction: 'reverse', distanceM: dist, manualRedOverride: false });
    id += 1;
  }
  return list;
}

export function buildInitialDispatcherTrains(totalDistanceM: number): IMutableDispatcherTrain[] {
  return [
    { id: 'dt_1', code: 'T1-01', modelId: 'inspiro', direction: 'forward', positionM: totalDistanceM * 0.24, speedKmh: 58, heldByDispatcher: false, stoppedAtSignal: false, dwellingAtStationCode: null, dwellRemainingSec: 0, lastServedStationIdx: 0, passengersOnBoard: 145 },
    { id: 'dt_2', code: 'T1-02', modelId: 'varsovia', direction: 'forward', positionM: totalDistanceM * 0.68, speedKmh: 62, heldByDispatcher: false, stoppedAtSignal: false, dwellingAtStationCode: null, dwellRemainingSec: 0, lastServedStationIdx: 0, passengersOnBoard: 190 },
    { id: 'dt_3', code: 'T2-03', modelId: 'varsovia', direction: 'reverse', positionM: totalDistanceM * 0.78, speedKmh: 60, heldByDispatcher: false, stoppedAtSignal: false, dwellingAtStationCode: null, dwellRemainingSec: 0, lastServedStationIdx: 99, passengersOnBoard: 160 },
    { id: 'dt_4', code: 'T2-04', modelId: 'seria81', direction: 'reverse', positionM: totalDistanceM * 0.34, speedKmh: 54, heldByDispatcher: false, stoppedAtSignal: false, dwellingAtStationCode: null, dwellRemainingSec: 0, lastServedStationIdx: 99, passengersOnBoard: 130 },
  ];
}

export function isTrainBlockedOnTrack(
  t: IMutableDispatcherTrain,
  trains: readonly IMutableDispatcherTrain[],
  signals: readonly IMutableDispatcherSignal[],
  totalDistanceM: number,
): boolean {
  const blockedByRed = signals.some(
    (s) => s.direction === t.direction && s.manualRedOverride && Math.abs(s.distanceM - t.positionM) < totalDistanceM * 0.035,
  );
  if (blockedByRed) return true;
  return trains.some((other) => {
    if (other.id === t.id || other.direction !== t.direction) return false;
    const gap = t.direction === 'forward' ? other.positionM - t.positionM : t.positionM - other.positionM;
    return gap > 0 && gap < totalDistanceM * 0.12;
  });
}

export function createDispatcherIncident(
  id: number,
  stations: readonly IStationSpec[],
  signals: IMutableDispatcherSignal[],
): IDispatcherIncident {
  const st = stations[Math.min(stations.length - 1, (id * 3) % Math.max(1, stations.length))];
  const kinds: readonly DispatcherIncidentKind[] = ['sbl_block_lock', 'platform_crowding', 'relay_fault'];
  const kind = kinds[id % kinds.length];
  const sig = signals[id % Math.max(1, signals.length)] ?? null;
  if (sig && kind !== 'platform_crowding') sig.manualRedOverride = true;
  const stName = st?.name ?? 'Centrum';
  const sigCode = sig?.code ?? 'S1-1';
  return {
    id, kind, stationCode: st?.code ?? 'M1-12', stationName: stName, signalId: sig?.id ?? null,
    titlePl: kind === 'sbl_block_lock' ? `Zablokowany odstęp SBL przy stacji ${stName}` : kind === 'relay_fault' ? `Awaria przekaźnika semafora ${sigCode}` : `Zator pasażerski na peronie ${stName}`,
    titleEn: kind === 'sbl_block_lock' ? `Locked SBL block near ${stName}` : kind === 'relay_fault' ? `Semaphore relay fault ${sigCode}` : `Platform crowding at ${stName}`,
    actionLabelPl: 'ZRESETUJ ODSTĘP / USUŃ ALARM (+120 pkt)',
    actionLabelEn: 'RESET BLOCK / CLEAR ALARM (+120 pts)',
  };
}

export function evaluateDispatcherGrade(avgFlow: number, passengersCarried: number): DriverGrade {
  if (avgFlow >= 90 && passengersCarried >= 400) return 'S';
  if (avgFlow >= 80) return 'A';
  if (avgFlow >= 68) return 'B';
  return avgFlow >= 55 ? 'C' : 'D';
}

export function mapTrainsToSnapshot(trains: readonly IMutableDispatcherTrain[], totalDistanceM: number): readonly IDispatcherTrain[] {
  const toProg = (pos: number): number => Math.max(0, Math.min(1, pos / Math.max(1, totalDistanceM)));
  return trains.map((t): IDispatcherTrain => ({
    id: t.id, code: t.code, modelId: t.modelId, direction: t.direction,
    positionM: Math.round(t.positionM), progress01: toProg(t.positionM), speedKmh: Math.round(t.speedKmh),
    heldByDispatcher: t.heldByDispatcher, stoppedAtSignal: t.stoppedAtSignal,
    dwellingAtStationCode: t.dwellingAtStationCode, dwellRemainingSec: Math.ceil(t.dwellRemainingSec),
    passengersOnBoard: t.passengersOnBoard,
  }));
}

export function mapSignalsToSnapshot(signals: readonly IMutableDispatcherSignal[], totalDistanceM: number): readonly IDispatcherSignal[] {
  const toProg = (pos: number): number => Math.max(0, Math.min(1, pos / Math.max(1, totalDistanceM)));
  return signals.map((s): IDispatcherSignal => ({
    id: s.id, code: s.code, direction: s.direction, distanceM: Math.round(s.distanceM),
    progress01: toProg(s.distanceM), aspect: s.manualRedOverride ? 'red' : 'green',
    manualRedOverride: s.manualRedOverride,
  }));
}

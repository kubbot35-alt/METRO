import {
  type DispatcherIncidentKind,
  type DispatcherTrackDirection,
  type IDispatcherIncident,
  type IDispatcherSignal,
  type IDispatcherSwitch,
  type IDispatcherTrain,
  type OccTrackBranch,
} from './trafficDispatcherTypes';
import type { DriverGrade, IStationSpec, TrainModelId } from './types';

export const DISPATCH_TRAIN_MODELS: readonly TrainModelId[] = ['alstom', 'inspiro', 'varsovia', 'seria81'];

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
  delaySec: number;
  branch: OccTrackBranch;
  szAuthorized: boolean;
  divertedToSiding: boolean;
  playerControlled: boolean;
}

export interface IMutableDispatcherSignal {
  id: number;
  code: string;
  direction: DispatcherTrackDirection;
  distanceM: number;
  manualRedOverride: boolean;
  szAuthorized: boolean;
}

export interface IMutableDispatcherSwitch {
  id: string;
  code: string;
  labelPl: string;
  labelEn: string;
  branch: OccTrackBranch;
  progress01: number;
  diverted: boolean;
}

export function buildInitialDispatcherSwitches(): IMutableDispatcherSwitch[] {
  return [
    { id: 'sw_stp', code: 'ZW-STP', labelPl: 'Wyjazd STP Kabaty', labelEn: 'STP Kabaty Exit', branch: 'stp_kabaty', progress01: 0.05, diverted: false },
    { id: 'sw_siding', code: 'ZW-ODST', labelPl: 'Tor odstawczy (Śródmieście)', labelEn: 'Pocket Siding (Center)', branch: 'siding', progress01: 0.44, diverted: false },
    { id: 'sw_conn', code: 'ZW-SWK', labelPl: 'Łącznica Świętokrzyska M1↔M2', labelEn: 'Świętokrzyska Connector M1↔M2', branch: 'connector', progress01: 0.56, diverted: false },
    { id: 'sw_m3', code: 'ZW-STN', labelPl: 'Węzeł Stadion Narodowy M2↔M3', labelEn: 'Stadion Narodowy Junction M2↔M3', branch: 'M3', progress01: 0.68, diverted: false },
  ];
}

export function buildInitialDispatcherSignals(stations: readonly IStationSpec[]): IMutableDispatcherSignal[] {
  const list: IMutableDispatcherSignal[] = [];
  const step = Math.max(1, Math.floor(stations.length / 4));
  let id = 1;
  for (let i = 1; i < stations.length; i += step) {
    const prev = stations[i - 1];
    const curr = stations[i];
    const safeMin = prev.distanceM + 25;
    const safeMax = curr.distanceM - 140;
    const mid = Math.round((prev.distanceM + curr.distanceM) * 0.5);
    const dist = safeMax > safeMin ? Math.max(safeMin, Math.min(safeMax, mid)) : Math.round(prev.distanceM + 20);
    list.push({ id, code: `S1-${id}`, direction: 'forward', distanceM: dist, manualRedOverride: false, szAuthorized: false });
    list.push({ id: id + 10, code: `S2-${id}`, direction: 'reverse', distanceM: dist, manualRedOverride: false, szAuthorized: false });
    id += 1;
  }
  return list;
}

export function buildInitialDispatcherTrains(totalDistanceM: number): IMutableDispatcherTrain[] {
  return [
    { id: 'dt_1', code: 'M1-01', modelId: 'alstom', direction: 'forward', positionM: totalDistanceM * 0.22, speedKmh: 58, heldByDispatcher: false, stoppedAtSignal: false, dwellingAtStationCode: null, dwellRemainingSec: 0, lastServedStationIdx: 0, passengersOnBoard: 215, delaySec: 0, branch: 'M1', szAuthorized: false, divertedToSiding: false, playerControlled: false },
    { id: 'dt_2', code: 'M1-02', modelId: 'varsovia', direction: 'forward', positionM: totalDistanceM * 0.66, speedKmh: 64, heldByDispatcher: false, stoppedAtSignal: false, dwellingAtStationCode: null, dwellRemainingSec: 0, lastServedStationIdx: 0, passengersOnBoard: 268, delaySec: 18, branch: 'M1', szAuthorized: false, divertedToSiding: false, playerControlled: false },
    { id: 'dt_3', code: 'M1-03', modelId: 'inspiro', direction: 'reverse', positionM: totalDistanceM * 0.78, speedKmh: 61, heldByDispatcher: false, stoppedAtSignal: false, dwellingAtStationCode: null, dwellRemainingSec: 0, lastServedStationIdx: 99, passengersOnBoard: 192, delaySec: -8, branch: 'M1', szAuthorized: false, divertedToSiding: false, playerControlled: false },
    { id: 'dt_4', code: 'M1-04', modelId: 'seria81', direction: 'reverse', positionM: totalDistanceM * 0.34, speedKmh: 54, heldByDispatcher: false, stoppedAtSignal: false, dwellingAtStationCode: null, dwellRemainingSec: 0, lastServedStationIdx: 99, passengersOnBoard: 164, delaySec: 42, branch: 'M1', szAuthorized: false, divertedToSiding: false, playerControlled: false },
    { id: 'dt_5', code: 'M2-05', modelId: 'varsovia', direction: 'forward', positionM: totalDistanceM * 0.42, speedKmh: 62, heldByDispatcher: false, stoppedAtSignal: false, dwellingAtStationCode: null, dwellRemainingSec: 0, lastServedStationIdx: 0, passengersOnBoard: 240, delaySec: 6, branch: 'M2', szAuthorized: false, divertedToSiding: false, playerControlled: false },
    { id: 'dt_6', code: 'M2-06', modelId: 'inspiro', direction: 'reverse', positionM: totalDistanceM * 0.71, speedKmh: 59, heldByDispatcher: false, stoppedAtSignal: false, dwellingAtStationCode: null, dwellRemainingSec: 0, lastServedStationIdx: 99, passengersOnBoard: 180, delaySec: 0, branch: 'M2', szAuthorized: false, divertedToSiding: false, playerControlled: false },
    { id: 'dt_7', code: 'M3-07', modelId: 'varsovia', direction: 'forward', positionM: totalDistanceM * 0.28, speedKmh: 63, heldByDispatcher: false, stoppedAtSignal: false, dwellingAtStationCode: null, dwellRemainingSec: 0, lastServedStationIdx: 0, passengersOnBoard: 205, delaySec: 0, branch: 'M3', szAuthorized: false, divertedToSiding: false, playerControlled: false },
    { id: 'dt_8', code: 'M3-08', modelId: 'inspiro', direction: 'reverse', positionM: totalDistanceM * 0.82, speedKmh: 60, heldByDispatcher: false, stoppedAtSignal: false, dwellingAtStationCode: null, dwellRemainingSec: 0, lastServedStationIdx: 99, passengersOnBoard: 175, delaySec: -4, branch: 'M3', szAuthorized: false, divertedToSiding: false, playerControlled: false },
  ];
}

export function isTrainBlockedOnTrack(
  t: IMutableDispatcherTrain,
  trains: readonly IMutableDispatcherTrain[],
  signals: readonly IMutableDispatcherSignal[],
  totalDistanceM: number,
): { readonly blocked: boolean; readonly viaSz: boolean } {
  if (t.branch === 'siding' && t.divertedToSiding) return { blocked: true, viaSz: false };
  const nearRedSig = signals.find(
    (s) => t.branch === 'M1' && s.direction === t.direction && s.manualRedOverride && Math.abs(s.distanceM - t.positionM) < totalDistanceM * 0.035,
  );
  if (nearRedSig) {
    if (nearRedSig.szAuthorized) return { blocked: false, viaSz: true };
    return { blocked: true, viaSz: false };
  }
  const blockedByTrain = trains.some((other) => {
    if (other.id === t.id || other.direction !== t.direction || other.branch !== t.branch) return false;
    const gap = t.direction === 'forward' ? other.positionM - t.positionM : t.positionM - other.positionM;
    return gap > 0 && gap < totalDistanceM * 0.11;
  });
  return { blocked: blockedByTrain, viaSz: false };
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
  if (sig && kind !== 'platform_crowding') {
    sig.manualRedOverride = true;
    sig.szAuthorized = false;
  }
  const stName = st?.name ?? 'Centrum';
  const sigCode = sig?.code ?? 'S1-1';
  return {
    id, kind, stationCode: st?.code ?? 'M1-12', stationName: stName, signalId: sig?.id ?? null,
    titlePl: kind === 'sbl_block_lock' ? `Zablokowany odstęp SBL przy stacji ${stName}` : kind === 'relay_fault' ? `Awaria przekaźnika semafora ${sigCode} (możesz nadać Sz!)` : `Zator pasażerski na peronie ${stName}`,
    titleEn: kind === 'sbl_block_lock' ? `Locked SBL block near ${stName}` : kind === 'relay_fault' ? `Semaphore relay fault ${sigCode} (Sz available!)` : `Platform crowding at ${stName}`,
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
    loadPercent: Math.min(100, Math.round((t.passengersOnBoard / 340) * 100)),
    delaySec: Math.round(t.delaySec),
    branch: t.branch,
    szAuthorized: t.szAuthorized,
    divertedToSiding: t.divertedToSiding,
    playerControlled: t.playerControlled,
  }));
}

export function mapSignalsToSnapshot(signals: readonly IMutableDispatcherSignal[], totalDistanceM: number): readonly IDispatcherSignal[] {
  const toProg = (pos: number): number => Math.max(0, Math.min(1, pos / Math.max(1, totalDistanceM)));
  return signals.map((s): IDispatcherSignal => ({
    id: s.id, code: s.code, direction: s.direction, distanceM: Math.round(s.distanceM),
    progress01: toProg(s.distanceM), aspect: s.manualRedOverride ? 'red' : 'green',
    manualRedOverride: s.manualRedOverride, szAuthorized: s.szAuthorized,
  }));
}

export function mapSwitchesToSnapshot(switches: readonly IMutableDispatcherSwitch[]): readonly IDispatcherSwitch[] {
  return switches.map((sw): IDispatcherSwitch => ({ ...sw }));
}

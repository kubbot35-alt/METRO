import type { ISimulationSnapshot } from '../../engine/core';
import type { DriverGrade, ITachographSnapshot, MetroLineId } from '../../engine/types';
import {
  JsonStorageRepository,
  type IJsonRepository,
  type IKeyValueStorage,
} from '../persistence/jsonStorageRepository';

export const LAST_TACHOGRAPH_STORAGE_KEY = 'warsaw_metro_last_tachograph_v1';

export interface ISavedTachographRecord {
  readonly lineId: MetroLineId;
  readonly lineName: string;
  readonly trainName: string;
  readonly score: number;
  readonly grade: DriverGrade;
  readonly recordedAtIso: string;
  readonly tachograph: ITachographSnapshot;
}

export interface ILastTachographService {
  load(): ISavedTachographRecord | null;
  saveFromSnapshot(snapshot: ISimulationSnapshot, now?: Date): ISavedTachographRecord | null;
  clear(): null;
}

function isValidTachograph(raw: unknown): raw is ITachographSnapshot {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return Array.isArray(obj.samples) && obj.samples.length > 0 && typeof obj.maxSpeedKmh === 'number';
}

function sanitizeSavedTachograph(raw: unknown): ISavedTachographRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.lineId !== 'string' || typeof obj.trainName !== 'string' || !isValidTachograph(obj.tachograph)) {
    return null;
  }
  const grade = obj.grade === 'S' || obj.grade === 'A' || obj.grade === 'B' || obj.grade === 'C' || obj.grade === 'D'
    ? obj.grade
    : 'B';
  return {
    lineId: obj.lineId,
    lineName: typeof obj.lineName === 'string' ? obj.lineName : obj.lineId,
    trainName: obj.trainName,
    score: typeof obj.score === 'number' && Number.isFinite(obj.score) ? Math.round(obj.score) : 0,
    grade,
    recordedAtIso: typeof obj.recordedAtIso === 'string' ? obj.recordedAtIso : new Date(0).toISOString(),
    tachograph: obj.tachograph,
  };
}

export class LastTachographService implements ILastTachographService {
  private readonly repo: IJsonRepository<ISavedTachographRecord | null>;

  public constructor(storage?: IKeyValueStorage | null) {
    this.repo = new JsonStorageRepository<ISavedTachographRecord | null>(
      LAST_TACHOGRAPH_STORAGE_KEY,
      () => null,
      sanitizeSavedTachograph,
      storage,
    );
  }

  public load(): ISavedTachographRecord | null {
    return this.repo.load();
  }

  public saveFromSnapshot(snapshot: ISimulationSnapshot, now: Date = new Date()): ISavedTachographRecord | null {
    if (!snapshot.tachograph || snapshot.tachograph.samples.length === 0) {
      return this.load();
    }
    const record: ISavedTachographRecord = {
      lineId: snapshot.line.badgeCode ?? snapshot.line.id,
      lineName: snapshot.line.name,
      trainName: snapshot.trainModel.name,
      score: Math.round(snapshot.score),
      grade: snapshot.driverGrade,
      recordedAtIso: now.toISOString(),
      tachograph: snapshot.tachograph,
    };
    return this.repo.save(record);
  }

  public clear(): null {
    this.repo.save(null);
    return null;
  }
}

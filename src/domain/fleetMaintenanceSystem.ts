import {
  JsonStorageRepository,
  type IJsonRepository,
  type IKeyValueStorage,
} from './persistence/jsonStorageRepository';
import {
  FLEET_MAINTENANCE_STORAGE_KEY,
  TECHNICAL_SERVICE_XP_COST,
  type FleetMaintenanceStore,
  type IFleetMaintenanceController,
  type IFleetMaintenanceSnapshot,
  type IFleetMaintenanceStepInput,
  type IFleetMaintenanceStepResult,
  type IFleetMaintenanceStorage,
  type IFleetWearImpact,
  type ITrainMaintenanceRecord,
} from './fleetMaintenanceTypes';
import type { TrainModelId } from './types';

const TRAIN_IDS: readonly TrainModelId[] = ['seria81', 'alstom', 'inspiro', 'varsovia'];

function clampPct(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(100, Math.round(value * 10) / 10));
}

function clampKm(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.round(value * 100) / 100);
}

export function createDefaultTrainMaintenanceRecord(trainModelId: TrainModelId): ITrainMaintenanceRecord {
  const initialKm = trainModelId === 'seria81' ? 148.4 : trainModelId === 'alstom' ? 98.6 : trainModelId === 'inspiro' ? 62.5 : 18.2;
  const initialBrakes = trainModelId === 'seria81' ? 84 : trainModelId === 'alstom' ? 90 : trainModelId === 'inspiro' ? 93 : 98;
  const initialTraction = trainModelId === 'seria81' ? 88 : trainModelId === 'alstom' ? 92 : trainModelId === 'inspiro' ? 95 : 99;
  const initialClean = trainModelId === 'seria81' ? 86 : trainModelId === 'alstom' ? 92 : 96;
  const initialWheel = trainModelId === 'seria81' ? 89 : trainModelId === 'alstom' ? 93 : trainModelId === 'inspiro' ? 96 : 99;
  return {
    trainModelId,
    mileageKm: initialKm,
    brakesPct: initialBrakes,
    tractionPct: initialTraction,
    cleanlinessPct: initialClean,
    wheelConditionPct: initialWheel,
    servicesCompleted: 0,
    lastServicedAtKm: initialKm,
  };
}

export function createDefaultFleetMaintenanceStore(): FleetMaintenanceStore {
  return {
    seria81: createDefaultTrainMaintenanceRecord('seria81'),
    alstom: createDefaultTrainMaintenanceRecord('alstom'),
    inspiro: createDefaultTrainMaintenanceRecord('inspiro'),
    varsovia: createDefaultTrainMaintenanceRecord('varsovia'),
  };
}

export function sanitizeFleetMaintenanceStore(raw: unknown): FleetMaintenanceStore {
  const def = createDefaultFleetMaintenanceStore();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  const out = {} as Record<TrainModelId, ITrainMaintenanceRecord>;
  for (const id of TRAIN_IDS) {
    const rec = obj[id] && typeof obj[id] === 'object' ? (obj[id] as Record<string, unknown>) : {};
    const base = def[id];
    out[id] = {
      trainModelId: id,
      mileageKm: clampKm(rec.mileageKm, base.mileageKm),
      brakesPct: clampPct(rec.brakesPct, base.brakesPct),
      tractionPct: clampPct(rec.tractionPct, base.tractionPct),
      cleanlinessPct: clampPct(rec.cleanlinessPct, base.cleanlinessPct),
      wheelConditionPct: clampPct(rec.wheelConditionPct, base.wheelConditionPct ?? 95),
      servicesCompleted: typeof rec.servicesCompleted === 'number' && Number.isFinite(rec.servicesCompleted)
        ? Math.max(0, Math.floor(rec.servicesCompleted))
        : 0,
      lastServicedAtKm: clampKm(rec.lastServicedAtKm, base.lastServicedAtKm),
    };
  }
  return out;
}

export function computeFleetWearImpact(
  record: ITrainMaintenanceRecord,
  speedKmh = 0,
  isBraking = false,
  distanceToStationM = 999,
): IFleetWearImpact {
  const wornBrakeRatio = record.brakesPct < 30 ? (30 - record.brakesPct) / 30 : 0;
  const brakeDecelMultiplier = Number((1.0 - wornBrakeRatio * 0.18).toFixed(3));
  const nearW4Factor = Math.abs(distanceToStationM) <= 130 ? 1.25 : 0.85;
  const squealBase = isBraking && speedKmh > 2 && speedKmh < 42 && record.brakesPct < 35
    ? ((35 - record.brakesPct) / 35) * nearW4Factor
    : 0;
  const tcmsFaultChanceMultiplier = record.tractionPct < 35
    ? Number((1.0 + ((35 - record.tractionPct) / 35) * 1.4).toFixed(2))
    : 1.0;
  return {
    brakeDecelMultiplier,
    brakeSquealIntensity: Math.max(0, Math.min(1, Number(squealBase.toFixed(2)))),
    tcmsFaultChanceMultiplier,
    dirtRatio: Number(((100 - record.cleanlinessPct) / 100).toFixed(3)),
    needsBrakeService: record.brakesPct < 30,
    needsTractionService: record.tractionPct < 35,
    needsWash: record.cleanlinessPct < 65,
    needsWheelLathe: (record.wheelConditionPct ?? 95) < 88,
  };
}

export class FleetMaintenanceStorageService implements IFleetMaintenanceStorage {
  private readonly repo: IJsonRepository<FleetMaintenanceStore>;

  public constructor(storage?: IKeyValueStorage | null) {
    this.repo = new JsonStorageRepository<FleetMaintenanceStore>(
      FLEET_MAINTENANCE_STORAGE_KEY,
      createDefaultFleetMaintenanceStore,
      sanitizeFleetMaintenanceStore,
      storage,
    );
  }

  public load(): FleetMaintenanceStore {
    return this.repo.load();
  }

  public save(store: FleetMaintenanceStore): FleetMaintenanceStore {
    return this.repo.save(store);
  }
}

export class FleetMaintenanceSystem implements IFleetMaintenanceController {
  private store: FleetMaintenanceStore;
  private dirtySec = 0;
  private justWashedTimerSec = 0;
  private wasInWashBay = false;

  public constructor(private readonly storage: IFleetMaintenanceStorage = new FleetMaintenanceStorageService()) {
    this.store = this.storage.load();
  }

  public loadStore(): FleetMaintenanceStore {
    this.store = this.storage.load();
    return this.store;
  }

  public replaceStore(store: FleetMaintenanceStore): FleetMaintenanceStore {
    this.store = this.storage.save(sanitizeFleetMaintenanceStore(store));
    return this.store;
  }

  public getRecord(trainModelId: TrainModelId): ITrainMaintenanceRecord {
    return this.store[trainModelId];
  }

  public getWearImpact(
    trainModelId: TrainModelId, speedKmh = 0, isBraking = false, distanceToStationM = 999,
  ): IFleetWearImpact {
    return computeFleetWearImpact(this.store[trainModelId], speedKmh, isBraking, distanceToStationM);
  }

  public getSnapshot(
    trainModelId: TrainModelId, speedKmh = 0, isBraking = false, distanceToStationM = 999,
  ): IFleetMaintenanceSnapshot {
    return {
      activeTrain: this.store[trainModelId],
      wearImpact: this.getWearImpact(trainModelId, speedKmh, isBraking, distanceToStationM),
      serviceXpCost: TECHNICAL_SERVICE_XP_COST,
      justWashedInDepot: this.justWashedTimerSec > 0,
    };
  }

  public step(input: IFleetMaintenanceStepInput): IFleetMaintenanceStepResult {
    const dt = Math.max(0, Math.min(input.dtSec, 0.05));
    this.justWashedTimerSec = Math.max(0, this.justWashedTimerSec - dt);
    const cur = this.store[input.trainModelId];
    const distKm = Math.max(0, Math.abs(input.distanceDeltaM)) / 1000;
    const harshBrakeWear = (input.emergencyBrake ? 0.65 : input.serviceBrake > 0.65 ? 0.24 : input.serviceBrake * 0.05) * dt * (input.speedKmh > 4 ? 1 : 0);
    const sop2Wear = input.sop2InterventionNow ? 1.8 : 0;
    const tractionWear = distKm * 0.42;
    const grimeWear = input.isSurfaceWeatherWet && input.speedKmh > 2 ? 0.55 * dt : distKm * 0.22;
    let nextClean = Math.max(0, cur.cleanlinessPct - grimeWear);
    let washedNow = false;
    if (input.inWashBay && input.speedKmh >= 1.5 && input.speedKmh <= 8.0 && cur.cleanlinessPct < 99.5) {
      nextClean = Math.min(100, cur.cleanlinessPct + 26 * dt);
      if (nextClean >= 99.5 && !this.wasInWashBay) { washedNow = true; this.justWashedTimerSec = 5.5; }
    }
    this.wasInWashBay = input.inWashBay && nextClean >= 99.5;
    const nextRec: ITrainMaintenanceRecord = {
      ...cur,
      mileageKm: Math.round((cur.mileageKm + distKm) * 1000) / 1000,
      brakesPct: Math.max(0, Math.round((cur.brakesPct - harshBrakeWear - sop2Wear) * 100) / 100),
      tractionPct: Math.max(0, Math.round((cur.tractionPct - tractionWear) * 100) / 100),
      cleanlinessPct: Math.round(nextClean * 100) / 100,
    };
    this.store = { ...this.store, [input.trainModelId]: nextRec };
    this.dirtySec += dt;
    if (washedNow || this.dirtySec >= 4.0) { this.flushSave(); }
    const isBraking = input.serviceBrake > 0.08 || input.emergencyBrake;
    return { washedNow, brakeSquealIntensity: computeFleetWearImpact(nextRec, input.speedKmh, isBraking, input.distanceToStationM).brakeSquealIntensity };
  }

  public performTechnicalService(trainModelId: TrainModelId): ITrainMaintenanceRecord {
    const cur = this.store[trainModelId];
    const serviced: ITrainMaintenanceRecord = {
      ...cur,
      brakesPct: 100,
      tractionPct: 100,
      cleanlinessPct: 100,
      wheelConditionPct: 100,
      servicesCompleted: cur.servicesCompleted + 1,
      lastServicedAtKm: Math.round(cur.mileageKm * 100) / 100,
    };
    this.store = { ...this.store, [trainModelId]: serviced };
    this.storage.save(this.store);
    return serviced;
  }

  public updateWheelCondition(trainModelId: TrainModelId, wheelConditionPct: number): ITrainMaintenanceRecord {
    const cur = this.store[trainModelId];
    const clamped = Math.max(20, Math.min(100, Math.round(wheelConditionPct * 10) / 10));
    if (Math.abs((cur.wheelConditionPct ?? 95) - clamped) < 0.05) return cur;
    const updated: ITrainMaintenanceRecord = { ...cur, wheelConditionPct: clamped };
    this.store = { ...this.store, [trainModelId]: updated };
    return updated;
  }

  public applyCleanlinessBonus(trainModelId: TrainModelId, deltaPct: number): ITrainMaintenanceRecord {
    const cur = this.store[trainModelId];
    const nextClean = Math.max(0, Math.min(100, Math.round((cur.cleanlinessPct + deltaPct) * 100) / 100));
    const updated: ITrainMaintenanceRecord = { ...cur, cleanlinessPct: nextClean };
    this.store = { ...this.store, [trainModelId]: updated };
    return updated;
  }

  public flushSave(): void {
    this.dirtySec = 0;
    this.storage.save(this.store);
  }
}

import type { TrainModelId } from '../types/trainTypes';

export interface ITrainMaintenanceRecord {
  readonly trainModelId: TrainModelId;
  readonly mileageKm: number;
  readonly brakesPct: number;
  readonly tractionPct: number;
  readonly cleanlinessPct: number;
  readonly wheelConditionPct?: number;
  readonly servicesCompleted: number;
  readonly lastServicedAtKm: number;
}

export type FleetMaintenanceStore = Readonly<Record<TrainModelId, ITrainMaintenanceRecord>>;

export interface IFleetWearImpact {
  readonly brakeDecelMultiplier: number;
  readonly brakeSquealIntensity: number;
  readonly tcmsFaultChanceMultiplier: number;
  readonly dirtRatio: number;
  readonly needsBrakeService: boolean;
  readonly needsTractionService: boolean;
  readonly needsWash: boolean;
  readonly needsWheelLathe?: boolean;
}

export interface IFleetMaintenanceSnapshot {
  readonly activeTrain: ITrainMaintenanceRecord;
  readonly wearImpact: IFleetWearImpact;
  readonly serviceXpCost: number;
  readonly justWashedInDepot: boolean;
}

export interface IFleetMaintenanceStepInput {
  readonly trainModelId: TrainModelId;
  readonly distanceDeltaM: number;
  readonly speedKmh: number;
  readonly serviceBrake: number;
  readonly emergencyBrake: boolean;
  readonly sop2InterventionNow: boolean;
  readonly isSurfaceWeatherWet: boolean;
  readonly inWashBay: boolean;
  readonly distanceToStationM: number;
  readonly dtSec: number;
}

export interface IFleetMaintenanceStepResult {
  readonly washedNow: boolean;
  readonly brakeSquealIntensity: number;
}

export interface IFleetMaintenanceStorage {
  load(): FleetMaintenanceStore;
  save(store: FleetMaintenanceStore): FleetMaintenanceStore;
}

export interface IFleetMaintenanceController {
  loadStore(): FleetMaintenanceStore;
  replaceStore(store: FleetMaintenanceStore): FleetMaintenanceStore;
  getRecord(trainModelId: TrainModelId): ITrainMaintenanceRecord;
  getWearImpact(trainModelId: TrainModelId, speedKmh?: number, isBraking?: boolean, distanceToStationM?: number): IFleetWearImpact;
  getSnapshot(trainModelId: TrainModelId, speedKmh?: number, isBraking?: boolean, distanceToStationM?: number): IFleetMaintenanceSnapshot;
  step(input: IFleetMaintenanceStepInput): IFleetMaintenanceStepResult;
  performTechnicalService(trainModelId: TrainModelId): ITrainMaintenanceRecord;
  updateWheelCondition?(trainModelId: TrainModelId, wheelConditionPct: number): ITrainMaintenanceRecord;
  applyCleanlinessBonus?(trainModelId: TrainModelId, deltaPct: number): ITrainMaintenanceRecord;
  flushSave(): void;
}

export const FLEET_MAINTENANCE_STORAGE_KEY = 'warsaw_metro_fleet_maintenance_v1';
export const TECHNICAL_SERVICE_XP_COST = 120;

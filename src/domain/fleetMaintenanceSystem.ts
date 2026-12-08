import {
  JsonStorageRepository,
  type IJsonRepository,
  type IKeyValueStorage,
} from './persistence/jsonStorageRepository';
import {
  FLEET_MAINTENANCE_STORAGE_KEY,
  type FleetMaintenanceStore,
  type IFleetMaintenanceStorage,
} from '../engine/systems/fleetMaintenanceTypes';
import {
  FleetMaintenanceSystem as EngineFleetMaintenanceSystem,
  computeFleetWearImpact,
  createDefaultFleetMaintenanceStore,
  createDefaultTrainMaintenanceRecord,
  sanitizeFleetMaintenanceStore,
} from '../engine/systems/fleetMaintenanceSystem';

export {
  computeFleetWearImpact,
  createDefaultFleetMaintenanceStore,
  createDefaultTrainMaintenanceRecord,
  sanitizeFleetMaintenanceStore,
};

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

export class FleetMaintenanceSystem extends EngineFleetMaintenanceSystem {
  public constructor(storage: IFleetMaintenanceStorage = new FleetMaintenanceStorageService()) {
    super(storage);
  }
}

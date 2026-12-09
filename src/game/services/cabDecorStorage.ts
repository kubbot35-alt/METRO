import {
  DEFAULT_CAB_DECOR_CONFIG,
  sanitizeCabDecorConfig,
  type ICabDecorConfig,
  type ICabDecorStorageService,
  type ICabDecorUnlockStatus,
} from '../../engine/trains/cabDecorTypes';
import type { GameModeId, TrainModelId } from '../../engine/types';
import type { IWeeklyRosterState } from '../career/weeklyRosterTypes';
import {
  JsonStorageRepository,
  type IJsonRepository,
  type IKeyValueStorage,
} from '../persistence/jsonStorageRepository';

export const CAB_DECOR_STORAGE_KEY = 'warsaw_metro_cab_decor_v1';

export type ICabDecorStorage = IKeyValueStorage;

export function computeCabDecorUnlockStatus(
  roster: IWeeklyRosterState,
  licensedTrains: readonly TrainModelId[],
  gameMode: GameModeId,
): ICabDecorUnlockStatus {
  const rosterRewardEarned = roster.weeklyBonusClaimed || roster.completedWeeksCount > 0;
  const isSandbox = gameMode === 'sandbox';
  return {
    coffeeMugUnlocked: true,
    sunglassesNotebookUnlocked: true,
    wtpLanyardUnlocked: isSandbox || rosterRewardEarned,
    miniTrainUnlocked: isSandbox || rosterRewardEarned || licensedTrains.length > 0,
  };
}

export class CabDecorStorageService implements ICabDecorStorageService {
  private readonly repo: IJsonRepository<ICabDecorConfig>;

  public constructor(storage?: ICabDecorStorage | null) {
    this.repo = new JsonStorageRepository<ICabDecorConfig>(
      CAB_DECOR_STORAGE_KEY,
      () => ({ ...DEFAULT_CAB_DECOR_CONFIG }),
      sanitizeCabDecorConfig,
      storage,
    );
  }

  public load(): ICabDecorConfig {
    return this.repo.load();
  }

  public save(config: ICabDecorConfig): ICabDecorConfig {
    return this.repo.save(config);
  }

  public reset(): ICabDecorConfig {
    return this.repo.save(DEFAULT_CAB_DECOR_CONFIG);
  }
}

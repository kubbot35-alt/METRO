import {
  DEFAULT_CAB_DECOR_CONFIG,
  sanitizeCabDecorConfig,
  type ICabDecorConfig,
  type ICabDecorStorageService,
  type ICabDecorUnlockStatus,
} from './cabDecorTypes';
import type { GameModeId, TrainModelId } from './types';
import type { IWeeklyRosterState } from './weeklyRosterTypes';

export const CAB_DECOR_STORAGE_KEY = 'warsaw_metro_cab_decor_v1';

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
  private readonly storage: Storage | null;

  public constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : typeof window !== 'undefined' ? window.localStorage : null;
  }

  public load(): ICabDecorConfig {
    if (!this.storage) return DEFAULT_CAB_DECOR_CONFIG;
    try {
      const raw = this.storage.getItem(CAB_DECOR_STORAGE_KEY);
      if (!raw) return DEFAULT_CAB_DECOR_CONFIG;
      return sanitizeCabDecorConfig(JSON.parse(raw) as unknown);
    } catch {
      return DEFAULT_CAB_DECOR_CONFIG;
    }
  }

  public save(config: ICabDecorConfig): ICabDecorConfig {
    const clean = sanitizeCabDecorConfig(config);
    if (this.storage) {
      try {
        this.storage.setItem(CAB_DECOR_STORAGE_KEY, JSON.stringify(clean));
      } catch {
        // Ignore quota errors in restricted iframe storage
      }
    }
    return clean;
  }

  public reset(): ICabDecorConfig {
    return this.save(DEFAULT_CAB_DECOR_CONFIG);
  }
}

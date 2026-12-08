export type MiniTrainDecorId = 'none' | 'varsovia' | 'seria81';

export interface ICabDecorConfig {
  readonly coffeeMugEnabled: boolean;
  readonly wtpLanyardEnabled: boolean;
  readonly miniTrainModel: MiniTrainDecorId;
  readonly sunglassesNotebookEnabled: boolean;
}

export interface ICabDecorUnlockStatus {
  readonly coffeeMugUnlocked: boolean;
  readonly sunglassesNotebookUnlocked: boolean;
  readonly wtpLanyardUnlocked: boolean;
  readonly miniTrainUnlocked: boolean;
}

export interface ICabDecorStorageService {
  load(): ICabDecorConfig;
  save(config: ICabDecorConfig): ICabDecorConfig;
  reset(): ICabDecorConfig;
}

export const DEFAULT_CAB_DECOR_CONFIG: ICabDecorConfig = {
  coffeeMugEnabled: true,
  wtpLanyardEnabled: false,
  miniTrainModel: 'none',
  sunglassesNotebookEnabled: true,
};

export function sanitizeCabDecorConfig(raw: unknown): ICabDecorConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_CAB_DECOR_CONFIG;
  const obj = raw as Record<string, unknown>;
  const mini =
    obj.miniTrainModel === 'varsovia' || obj.miniTrainModel === 'seria81'
      ? obj.miniTrainModel
      : 'none';
  return {
    coffeeMugEnabled:
      typeof obj.coffeeMugEnabled === 'boolean'
        ? obj.coffeeMugEnabled
        : DEFAULT_CAB_DECOR_CONFIG.coffeeMugEnabled,
    wtpLanyardEnabled:
      typeof obj.wtpLanyardEnabled === 'boolean'
        ? obj.wtpLanyardEnabled
        : DEFAULT_CAB_DECOR_CONFIG.wtpLanyardEnabled,
    miniTrainModel: mini,
    sunglassesNotebookEnabled:
      typeof obj.sunglassesNotebookEnabled === 'boolean'
        ? obj.sunglassesNotebookEnabled
        : DEFAULT_CAB_DECOR_CONFIG.sunglassesNotebookEnabled,
  };
}

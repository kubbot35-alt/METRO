import {
  CUSTOM_LIVERY_SLOT_IDS,
  CUSTOM_LIVERY_STORAGE_KEY,
  type CustomLiverySlotId,
  type CustomLiverySlotMap,
  type CustomLiveryStore,
  type ICustomLiveryConfig,
  type ICustomLiveryStorageService,
} from '../../engine/trains/customLiveryTypes';
import type { ITrainModelSpec, ITrainVisualProfile, TrainModelId } from '../../engine/types';
import {
  JsonStorageRepository,
  type IJsonRepository,
  type IKeyValueStorage,
} from '../persistence/jsonStorageRepository';
import {
  CUSTOM_LIVERY_TRAIN_IDS,
  createDefaultCustomLiverySlot,
  createDefaultCustomLiveryStore,
  parseCssHexToNumber,
  sanitizeHexColor,
  sanitizeLiveryFinish,
  sanitizeLiveryText,
} from './customLiveryDefaults';

export {
  createDefaultCustomLiverySlot,
  createDefaultCustomLiveryStore,
  parseCssHexToNumber,
  sanitizeHexColor,
};

function sanitizeSlot(
  raw: unknown,
  trainModelId: TrainModelId,
  slotId: CustomLiverySlotId,
): ICustomLiveryConfig {
  const def = createDefaultCustomLiverySlot(trainModelId, slotId);
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  return {
    slotId,
    trainModelId,
    label: sanitizeLiveryText(obj.label, 22, def.label) || def.label,
    bodyHex: sanitizeHexColor(obj.bodyHex, def.bodyHex),
    stripeHex: sanitizeHexColor(obj.stripeHex, def.stripeHex),
    roofHex: sanitizeHexColor(obj.roofHex, def.roofHex),
    finish: sanitizeLiveryFinish(obj.finish),
    fleetNumber: sanitizeLiveryText(obj.fleetNumber, 6, def.fleetNumber),
    sideText: sanitizeLiveryText(obj.sideText, 26, def.sideText),
    saved: Boolean(obj.saved),
  };
}

export function sanitizeCustomLiveryStore(raw: unknown): CustomLiveryStore {
  const def = createDefaultCustomLiveryStore();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  const out = {} as Record<TrainModelId, CustomLiverySlotMap>;
  for (const trainId of CUSTOM_LIVERY_TRAIN_IDS) {
    const trainRaw = obj[trainId] && typeof obj[trainId] === 'object'
      ? (obj[trainId] as Record<string, unknown>)
      : {};
    out[trainId] = {
      custom_1: sanitizeSlot(trainRaw.custom_1, trainId, 'custom_1'),
      custom_2: sanitizeSlot(trainRaw.custom_2, trainId, 'custom_2'),
      custom_3: sanitizeSlot(trainRaw.custom_3, trainId, 'custom_3'),
    };
  }
  return out;
}

export function applyCustomLiveryToVisual(
  base: ITrainVisualProfile,
  custom: ICustomLiveryConfig,
): ITrainVisualProfile {
  const bodyHex = parseCssHexToNumber(custom.bodyHex, base.bodyHex);
  const stripeHex = parseCssHexToNumber(custom.stripeHex, base.stripeHex);
  const roofHex = parseCssHexToNumber(custom.roofHex, base.roofHex);
  return {
    ...base,
    bodyHex,
    stripeHex,
    roofHex,
    noseHex: custom.trainModelId === 'seria81' ? bodyHex : base.noseHex,
    cabAccentHex: stripeHex,
    liveryId: custom.slotId,
    paintFinish: custom.finish,
    customFleetNumber: custom.fleetNumber,
    customSideText: custom.sideText,
  };
}

export function applyCustomLiveryToTrainSpec(
  spec: ITrainModelSpec,
  custom: ICustomLiveryConfig,
): ITrainModelSpec {
  return {
    ...spec,
    visual: applyCustomLiveryToVisual(spec.visual, custom),
  };
}

export function getCustomSlotIds(): readonly CustomLiverySlotId[] {
  return CUSTOM_LIVERY_SLOT_IDS;
}

export class CustomLiveryStorageService implements ICustomLiveryStorageService {
  private readonly repo: IJsonRepository<CustomLiveryStore>;

  public constructor(storage?: IKeyValueStorage | null) {
    this.repo = new JsonStorageRepository<CustomLiveryStore>(
      CUSTOM_LIVERY_STORAGE_KEY,
      createDefaultCustomLiveryStore,
      sanitizeCustomLiveryStore,
      storage,
    );
  }

  public load(): CustomLiveryStore {
    return this.repo.load();
  }

  public save(store: CustomLiveryStore): CustomLiveryStore {
    return this.repo.save(store);
  }

  public saveSlot(config: ICustomLiveryConfig): CustomLiveryStore {
    const current = this.load();
    const sanitized = sanitizeSlot({ ...config, saved: true }, config.trainModelId, config.slotId);
    const updated: CustomLiveryStore = {
      ...current,
      [config.trainModelId]: {
        ...current[config.trainModelId],
        [config.slotId]: sanitized,
      },
    };
    return this.repo.save(updated);
  }

  public resetSlot(trainModelId: TrainModelId, slotId: CustomLiverySlotId): CustomLiveryStore {
    const current = this.load();
    const updated: CustomLiveryStore = {
      ...current,
      [trainModelId]: {
        ...current[trainModelId],
        [slotId]: createDefaultCustomLiverySlot(trainModelId, slotId),
      },
    };
    return this.repo.save(updated);
  }
}

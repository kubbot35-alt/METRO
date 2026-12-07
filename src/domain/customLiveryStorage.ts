import {
  JsonStorageRepository,
  type IJsonRepository,
  type IKeyValueStorage,
} from './persistence/jsonStorageRepository';
import {
  CUSTOM_LIVERY_SLOT_IDS,
  CUSTOM_LIVERY_STORAGE_KEY,
  type CustomLiverySlotId,
  type CustomLiverySlotMap,
  type CustomLiveryStore,
  type ICustomLiveryConfig,
  type ICustomLiveryStorageService,
  type LiveryFinishId,
} from './customLiveryTypes';
import type { ITrainModelSpec, ITrainVisualProfile, TrainModelId } from './types';

const TRAIN_IDS: readonly TrainModelId[] = ['seria81', 'alstom', 'inspiro', 'varsovia'];

const DEFAULT_PALETTES: Readonly<Record<TrainModelId, { body: string; stripe: string; roof: string; num: string; text: string }>> = {
  seria81: { body: '#255e99', stripe: '#f2f5f8', roof: '#465464', num: '021', text: 'METRO WARSZAWA' },
  alstom: { body: '#e6eaf0', stripe: '#d61f2c', roof: '#475569', num: '034', text: 'ALSTOM METROPOLIS' },
  inspiro: { body: '#eceff3', stripe: '#cf2027', roof: '#e2a900', num: '054', text: 'WARSZAWSKIE METRO' },
  varsovia: { body: '#f0f3f7', stripe: '#d12026', roof: '#f0b800', num: '077', text: 'VARSOVIA EXPRESS' },
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function parseCssHexToNumber(cssHex: string, fallback: number): number {
  if (!HEX_COLOR_RE.test(cssHex)) return fallback;
  return Number.parseInt(cssHex.slice(1), 16);
}

export function sanitizeHexColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim()) ? value.trim().toLowerCase() : fallback;
}

function sanitizeFinish(value: unknown): LiveryFinishId {
  return value === 'gloss' || value === 'matte' || value === 'metallic' ? value : 'gloss';
}

function sanitizeText(value: unknown, maxLen: number, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[^\p{L}\p{N}\s\-./#]/gu, '').trim().slice(0, maxLen);
  return cleaned;
}

export function createDefaultCustomLiverySlot(
  trainModelId: TrainModelId,
  slotId: CustomLiverySlotId,
): ICustomLiveryConfig {
  const base = DEFAULT_PALETTES[trainModelId];
  const slotNum = slotId === 'custom_1' ? 1 : slotId === 'custom_2' ? 2 : 3;
  return {
    slotId,
    trainModelId,
    label: `Slot ${slotNum}`,
    bodyHex: base.body,
    stripeHex: base.stripe,
    roofHex: base.roof,
    finish: 'gloss',
    fleetNumber: base.num,
    sideText: base.text,
    saved: false,
  };
}

export function createDefaultCustomLiveryStore(): CustomLiveryStore {
  const buildTrainSlots = (id: TrainModelId): CustomLiverySlotMap => ({
    custom_1: createDefaultCustomLiverySlot(id, 'custom_1'),
    custom_2: createDefaultCustomLiverySlot(id, 'custom_2'),
    custom_3: createDefaultCustomLiverySlot(id, 'custom_3'),
  });
  return {
    seria81: buildTrainSlots('seria81'),
    alstom: buildTrainSlots('alstom'),
    inspiro: buildTrainSlots('inspiro'),
    varsovia: buildTrainSlots('varsovia'),
  };
}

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
    label: sanitizeText(obj.label, 22, def.label) || def.label,
    bodyHex: sanitizeHexColor(obj.bodyHex, def.bodyHex),
    stripeHex: sanitizeHexColor(obj.stripeHex, def.stripeHex),
    roofHex: sanitizeHexColor(obj.roofHex, def.roofHex),
    finish: sanitizeFinish(obj.finish),
    fleetNumber: sanitizeText(obj.fleetNumber, 6, def.fleetNumber),
    sideText: sanitizeText(obj.sideText, 26, def.sideText),
    saved: Boolean(obj.saved),
  };
}

export function sanitizeCustomLiveryStore(raw: unknown): CustomLiveryStore {
  const def = createDefaultCustomLiveryStore();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  const out = {} as Record<TrainModelId, CustomLiverySlotMap>;
  for (const trainId of TRAIN_IDS) {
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

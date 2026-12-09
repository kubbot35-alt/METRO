import type { TrainLiveryId, TrainModelId } from '../types/trainTypes';

export type CustomLiverySlotId = 'custom_1' | 'custom_2' | 'custom_3';

export type LiveryFinishId = 'gloss' | 'matte' | 'metallic';

export interface ICustomLiveryConfig {
  readonly slotId: CustomLiverySlotId;
  readonly trainModelId: TrainModelId;
  readonly label: string;
  readonly bodyHex: string;
  readonly stripeHex: string;
  readonly roofHex: string;
  readonly finish: LiveryFinishId;
  readonly fleetNumber: string;
  readonly sideText: string;
  readonly saved: boolean;
}

export type CustomLiverySlotMap = Readonly<Record<CustomLiverySlotId, ICustomLiveryConfig>>;
export type CustomLiveryStore = Readonly<Record<TrainModelId, CustomLiverySlotMap>>;

export interface ICustomLiveryStorageService {
  load(): CustomLiveryStore;
  save(store: CustomLiveryStore): CustomLiveryStore;
  saveSlot(config: ICustomLiveryConfig): CustomLiveryStore;
  resetSlot(trainModelId: TrainModelId, slotId: CustomLiverySlotId): CustomLiveryStore;
}

export const CUSTOM_LIVERY_SLOT_IDS: readonly CustomLiverySlotId[] = [
  'custom_1',
  'custom_2',
  'custom_3',
];

export const CUSTOM_LIVERY_STORAGE_KEY = 'warsaw_metro_custom_liveries_v1';

export function isCustomLiveryId(id: TrainLiveryId | string): id is CustomLiverySlotId {
  return id === 'custom_1' || id === 'custom_2' || id === 'custom_3';
}

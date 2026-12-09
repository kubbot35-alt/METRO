import type {
  CustomLiverySlotId,
  CustomLiverySlotMap,
  CustomLiveryStore,
  ICustomLiveryConfig,
  LiveryFinishId,
} from '../../engine/trains/customLiveryTypes';
import type { TrainModelId } from '../../engine/types';

export const CUSTOM_LIVERY_TRAIN_IDS: readonly TrainModelId[] = ['seria81', 'alstom', 'inspiro', 'varsovia'];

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

export function sanitizeLiveryFinish(value: unknown): LiveryFinishId {
  return value === 'gloss' || value === 'matte' || value === 'metallic' ? value : 'gloss';
}

export function sanitizeLiveryText(value: unknown, maxLen: number, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  return value.replace(/[^\p{L}\p{N}\s\-./#]/gu, '').trim().slice(0, maxLen);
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

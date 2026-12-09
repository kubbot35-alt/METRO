import type { TrainModelId } from '../../engine/types';

export type SoundpackTrainSlotId =
  | 'propulsion_loop'
  | 'horn_rp1'
  | 'door_close_chime'
  | 'door_pneumatics'
  | 'brake_release_hiss';

export type SoundpackGlobalSlotId = 'turnout_clack' | 'pa_gong' | 'tunnel_ambient';

export interface ISoundpackSlotDescriptor {
  readonly id: SoundpackTrainSlotId | SoundpackGlobalSlotId;
  readonly scope: 'train' | 'global';
  readonly labelPl: string;
  readonly labelEn: string;
  readonly hintPl: string;
  readonly hintEn: string;
  readonly loop: boolean;
}

export interface ISoundpackStoredEntry {
  readonly key: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly volume: number;
  readonly updatedAt: number;
  readonly data: ArrayBuffer;
}

export interface ISoundpackEntryMeta {
  readonly key: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly volume: number;
  readonly byteLength: number;
  readonly updatedAt: number;
}

export interface ISoundpackSerializedEntry {
  readonly key: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly volume: number;
  readonly updatedAt: number;
  readonly base64Data: string;
}

export interface ISoundpackExportBundle {
  readonly version: 1;
  readonly exportedAt: string;
  readonly entries: readonly ISoundpackSerializedEntry[];
}

export const SOUNDPACK_TRAIN_SLOTS: readonly ISoundpackSlotDescriptor[] = [
  {
    id: 'propulsion_loop',
    scope: 'train',
    labelPl: 'Napęd / Falownik (pętla ciągła)',
    labelEn: 'Propulsion / Inverter (continuous loop)',
    hintPl: 'Dynamiczny pitch i głośność wg km/h i mocy kW',
    hintEn: 'Dynamic pitch & gain by km/h and kW load',
    loop: true,
  },
  {
    id: 'horn_rp1',
    scope: 'train',
    labelPl: 'Sygnał Rp1 (Trąbka / Gwizdek)',
    labelEn: 'Rp1 Horn / Whistle',
    hintPl: 'Odtwarzany po naciśnięciu H / Spacji',
    hintEn: 'Played on horn activation',
    loop: false,
  },
  {
    id: 'door_close_chime',
    scope: 'train',
    labelPl: 'Dzwonek zamykania drzwi',
    labelEn: 'Door Closing Chime / Buzzer',
    hintPl: 'Sygnał ostrzegawczy przed zamknięciem drzwi',
    hintEn: 'Warning chime before doors close',
    loop: false,
  },
  {
    id: 'door_pneumatics',
    scope: 'train',
    labelPl: 'Pneumatyka drzwi',
    labelEn: 'Door Pneumatics',
    hintPl: 'Syk otwierania i zamykania skrzydeł drzwi',
    hintEn: 'Air hiss on door open/close',
    loop: false,
  },
  {
    id: 'brake_release_hiss',
    scope: 'train',
    labelPl: 'Zwalnianie hamulców (syk)',
    labelEn: 'Brake Release Exhaust Hiss',
    hintPl: 'Zrzut powietrza z cylindrów hamulcowych',
    hintEn: 'Pneumatic brake cylinder exhaust',
    loop: false,
  },
];

export const SOUNDPACK_GLOBAL_SLOTS: readonly ISoundpackSlotDescriptor[] = [
  {
    id: 'turnout_clack',
    scope: 'global',
    labelPl: 'Stukot zwrotnic i łączeń szyn',
    labelEn: 'Turnout & Rail Joint Clack',
    hintPl: 'Rytmiczny stukot wózków po rozjazdach',
    hintEn: 'Rhythmic bogie clatter over joints & turnouts',
    loop: false,
  },
  {
    id: 'pa_gong',
    scope: 'global',
    labelPl: 'Gong zapowiedzi SIP',
    labelEn: 'PA Announcement Chime',
    hintPl: 'Przepuszczany przez filtr głośników stacyjnych DSP',
    hintEn: 'Routed through station PA loudspeaker DSP chain',
    loop: false,
  },
  {
    id: 'tunnel_ambient',
    scope: 'global',
    labelPl: 'Szum tunelu / Ambient stacyjny',
    labelEn: 'Tunnel Rush / Station Ambient',
    hintPl: 'Pętla tła modulowana prędkością w tunelu',
    hintEn: 'Background loop modulated by tunnel speed',
    loop: true,
  },
];

export function makeTrainSlotKey(modelId: TrainModelId, slotId: SoundpackTrainSlotId): string {
  return `train:${modelId}:${slotId}`;
}

export function makeGlobalSlotKey(slotId: SoundpackGlobalSlotId): string {
  return `global:${slotId}`;
}

export function makeStationPaSlotKey(stationName: string): string {
  return `station_pa:${stationName.trim().toLowerCase()}`;
}

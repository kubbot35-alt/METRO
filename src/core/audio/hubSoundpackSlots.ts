import { sharedAudioBus } from './audioBus';

export type HubVehicleSoundpackSlotKey =
  | 'tram:konstal_105na:motor_gearbox_loop'
  | 'tram:konstal_105na:contactor_clack'
  | 'tram:konstal_105na:door_buzzer'
  | 'bus:solaris_urbino_18:diesel_idle_loop'
  | 'bus:solaris_urbino_18:diesel_accel_loop'
  | 'bus:solaris_urbino_18:city_horn';

export interface IHubSoundpackSlotDescriptor {
  readonly key: HubVehicleSoundpackSlotKey;
  readonly module: 'trams' | 'buses';
  readonly vehicleId: 'konstal_105na' | 'solaris_urbino_18';
  readonly labelPl: string;
  readonly labelEn: string;
  readonly hintPl: string;
  readonly hintEn: string;
  readonly loop: boolean;
}

export const HUB_SOUNDPACK_SLOTS: readonly IHubSoundpackSlotDescriptor[] = [
  {
    key: 'tram:konstal_105na:motor_gearbox_loop',
    module: 'trams',
    vehicleId: 'konstal_105na',
    labelPl: 'Konstal 105Na · Silnik prądu stałego i przekładnia',
    labelEn: 'Konstal 105Na · DC Traction Motor & Gearbox Whine',
    hintPl: 'Klasyczne wycie silników i przekładni Stopiątki (fallback: Audio 4.0)',
    hintEn: 'Classic 105Na motor & gearbox whine (fallback: Audio 4.0)',
    loop: true,
  },
  {
    key: 'tram:konstal_105na:contactor_clack',
    module: 'trams',
    vehicleId: 'konstal_105na',
    labelPl: 'Konstal 105Na · Klapanie styczników i rozruchu oporowego',
    labelEn: 'Konstal 105Na · Under-floor Contactor Clack',
    hintPl: 'Odtwarzany przy zmianie pozycji nastawnika jazdy/hamowania',
    hintEn: 'Played on resistor/contactor notch changes',
    loop: false,
  },
  {
    key: 'tram:konstal_105na:door_buzzer',
    module: 'trams',
    vehicleId: 'konstal_105na',
    labelPl: 'Konstal 105Na · Klasyczny brzęczyk i drzwi harmonijkowe',
    labelEn: 'Konstal 105Na · Classic Door Buzzer & Folding Doors',
    hintPl: 'Ostry sygnał przed zamknięciem 4-skrzydłowych drzwi',
    hintEn: 'Sharp buzzer before 4-leaf folding doors close',
    loop: false,
  },
  {
    key: 'bus:solaris_urbino_18:diesel_idle_loop',
    module: 'buses',
    vehicleId: 'solaris_urbino_18',
    labelPl: 'Solaris Urbino 18 · Bieg jałowy Diesla Euro 6',
    labelEn: 'Solaris Urbino 18 · Euro 6 Diesel Idle Rumble',
    hintPl: 'Niskotonowy pomruk silnika wysokoprężnego na postoju',
    hintEn: 'Deep diesel idle rumble at standstill',
    loop: true,
  },
  {
    key: 'bus:solaris_urbino_18:diesel_accel_loop',
    module: 'buses',
    vehicleId: 'solaris_urbino_18',
    labelPl: 'Solaris Urbino 18 · Przyspieszanie Diesla + Turbo + Automat ZF',
    labelEn: 'Solaris Urbino 18 · Diesel Accel + Turbo & 6-Speed ZF Shift',
    hintPl: 'Wkręcanie na obroty ze zmianą biegów 1→6',
    hintEn: 'Engine revving with 6-speed ZF gear shifts',
    loop: true,
  },
  {
    key: 'bus:solaris_urbino_18:city_horn',
    module: 'buses',
    vehicleId: 'solaris_urbino_18',
    labelPl: 'Solaris Urbino 18 · Klakson miejski MZA',
    labelEn: 'Solaris Urbino 18 · MZA City Horn',
    hintPl: 'Odtwarzany po naciśnięciu B / Spacji',
    hintEn: 'Played on horn activation [B / Space]',
    loop: false,
  },
];

const decodedCache = new Map<string, { readonly updatedAt: number; readonly buffer: AudioBuffer }>();

export async function tryPlayHubSoundpackOneShot(
  ctx: AudioContext,
  destination: AudioNode,
  slotKey: HubVehicleSoundpackSlotKey,
): Promise<boolean> {
  try {
    const repo = sharedAudioBus.getSoundpackRepository();
    const entry = await repo.getEntry(slotKey);
    if (!entry || entry.data.byteLength === 0) return false;
    let cached = decodedCache.get(slotKey);
    if (!cached || cached.updatedAt !== entry.updatedAt) {
      const cloned = entry.data.slice(0);
      const buffer = await ctx.decodeAudioData(cloned);
      cached = { updatedAt: entry.updatedAt, buffer };
      decodedCache.set(slotKey, cached);
    }
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = cached.buffer;
    gain.gain.value = Math.max(0, Math.min(2, entry.volume));
    src.connect(gain);
    gain.connect(destination);
    src.start(0);
    return true;
  } catch {
    return false;
  }
}

import { sharedAudioBus } from './audioBus';

export type HubVehicleSoundpackSlotKey =
  | 'tram:konstal_105na:motor_gearbox_loop'
  | 'tram:konstal_105na:contactor_clack'
  | 'tram:konstal_105na:door_buzzer'
  | 'tram:hyundai_140n_warsolino:inverter_loop'
  | 'tram:hyundai_140n_warsolino:door_chime'
  | 'bus:solaris_urbino_18:diesel_idle_loop'
  | 'bus:solaris_urbino_18:diesel_accel_loop'
  | 'bus:solaris_urbino_18:city_horn'
  | 'bus:ikarus_280:raba_engine_loop'
  | 'bus:ikarus_280:raba_axle_whine_loop'
  | 'bus:ikarus_280:folding_door_hiss'
  | 'wtp:passenger:ztm_ticket_validator'
  | 'wtp:passenger:stop_button_click'
  | 'wtp:night:central_gathering_ambient'
  | 'wtp:occ:dispatch_notification';

export interface IHubSoundpackSlotDescriptor {
  readonly key: HubVehicleSoundpackSlotKey;
  readonly module: 'trams' | 'buses';
  readonly vehicleId:
    | 'konstal_105na'
    | 'hyundai_140n_warsolino'
    | 'solaris_urbino_18'
    | 'ikarus_280'
    | 'wtp_shared';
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
  {
    key: 'bus:ikarus_280:raba_engine_loop',
    module: 'buses',
    vehicleId: 'ikarus_280',
    labelPl: 'Ikarus 280 · Silnik Rába-MAN D2156 (5-biegów)',
    labelEn: 'Ikarus 280 · Rába-MAN D2156 Diesel (5-Speed)',
    hintPl: 'Charakterystyczny głęboki warkot podpodłogowego diesla',
    hintEn: 'Signature deep underfloor Rába-MAN diesel rumble',
    loop: true,
  },
  {
    key: 'bus:ikarus_280:raba_axle_whine_loop',
    module: 'buses',
    vehicleId: 'ikarus_280',
    labelPl: 'Ikarus 280 · Wycie mostu napędowego Rába',
    labelEn: 'Ikarus 280 · Rába Rear Axle Planetary Whine',
    hintPl: 'Kultowe wycie mostu przy przyspieszaniu i hamowaniu silnikiem',
    hintEn: 'Iconic rear-axle planetary whine under load and deceleration',
    loop: true,
  },
  {
    key: 'bus:ikarus_280:folding_door_hiss',
    module: 'buses',
    vehicleId: 'ikarus_280',
    labelPl: 'Ikarus 280 · Harmonijkowe drzwi + syk powietrza',
    labelEn: 'Ikarus 280 · Folding Accordion Doors & Air Hiss',
    hintPl: 'Pneumatyczny syk otwierania/zamykania 4 drzwi harmonijkowych',
    hintEn: 'Pneumatic hiss of the 4 folding accordion doors',
    loop: false,
  },
  {
    key: 'tram:hyundai_140n_warsolino:inverter_loop',
    module: 'trams',
    vehicleId: 'hyundai_140n_warsolino',
    labelPl: 'Hyundai 140N Warsolino · Cichy falownik SiC',
    labelEn: 'Hyundai 140N Warsolino · Quiet SiC Inverter',
    hintPl: 'Cichy nowoczesny napęd o gładkim przebiegu na łukach',
    hintEn: 'Smooth modern SiC traction tone with quiet bogies',
    loop: true,
  },
  {
    key: 'tram:hyundai_140n_warsolino:door_chime',
    module: 'trams',
    vehicleId: 'hyundai_140n_warsolino',
    labelPl: 'Hyundai 140N Warsolino · Gong kabiny i drzwi L/P',
    labelEn: 'Hyundai 140N Warsolino · Cab & L/R Door Chime',
    hintPl: 'Dyskretny sygnał odblokowania drzwi lewych/prawych',
    hintEn: 'Crisp chime on left/right side door release',
    loop: false,
  },
  {
    key: 'wtp:passenger:ztm_ticket_validator',
    module: 'buses',
    vehicleId: 'wtp_shared',
    labelPl: 'Tryb Pasażera · Kasownik ZTM („pik-bzzzt”)',
    labelEn: 'Passenger Mode · ZTM Ticket Validator ("pik-bzzzt")',
    hintPl: 'Charakterystyczny dźwięk kasowania biletu ZTM Warszawa',
    hintEn: 'Signature Warsaw ZTM thermal ticket validator beep & stamp',
    loop: false,
  },
  {
    key: 'wtp:passenger:stop_button_click',
    module: 'buses',
    vehicleId: 'wtp_shared',
    labelPl: 'Tryb Pasażera · Przycisk STOP na poręczy',
    labelEn: 'Passenger Mode · Handrail STOP Button Click',
    hintPl: 'Kliknięcie żądania zatrzymania na przystanku NŻ',
    hintEn: 'Tactile click + chime when requesting an On-Demand (NŻ) stop',
    loop: false,
  },
  {
    key: 'wtp:night:central_gathering_ambient',
    module: 'buses',
    vehicleId: 'wtp_shared',
    labelPl: 'Nocna Warszawa · Ambient Zlotu na Dw. Centralnym',
    labelEn: 'Night Warsaw · Central Station Gathering Ambient',
    hintPl: 'Spokojny nocny szum miasta i silników autobusów nocnych na jałowym biegu',
    hintEn: 'Calm nocturnal city air and idling night buses at Central Station',
    loop: true,
  },
  {
    key: 'wtp:occ:dispatch_notification',
    module: 'trams',
    vehicleId: 'wtp_shared',
    labelPl: 'Centrala Ruchu ZTM (OCC) · Sygnał dyspozytorski',
    labelEn: 'ZTM Dispatch Center (OCC) · Notification Ping',
    hintPl: 'Subtelny sygnał potwierdzenia priorytetu SB lub wysłania NR',
    hintEn: 'Subtle ping for SB Green Wave priority or NR dispatch',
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

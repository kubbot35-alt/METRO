import type {
  DoorState,
  FeedbackTone,
  IPaAnnouncementSpec,
  IPaIntercomState,
  ISemaphoreProgress,
  PaAnnouncementId,
  TimeOfDayId,
  WeatherModeId,
} from './types';

export interface IPaTriggerContext {
  readonly doorState: DoorState;
  readonly boardingCompleted: boolean;
  readonly timeOfDayId: TimeOfDayId;
  readonly speedKmh: number;
  readonly nextSignal: ISemaphoreProgress | null;
  readonly weatherMode: WeatherModeId;
  readonly stationIndex: number;
  readonly passengerBrakeActive?: boolean;
}

export interface IPaTriggerResult {
  readonly accepted: boolean;
  readonly announcementId: number;
  readonly spec: IPaAnnouncementSpec;
  readonly comfortBonus: number;
  readonly boardingSpeedupSec: number;
  readonly doorFaultProtectionApplied: boolean;
  readonly effectFeedbackPl: string | null;
  readonly effectTone: FeedbackTone;
}

export interface IPaIntercomController {
  reset(): void;
  step(dtSec: number): void;
  trigger(id: PaAnnouncementId, ctx: IPaTriggerContext): IPaTriggerResult;
  isDoorFaultProtected(stationIndex: number): boolean;
  getState(): IPaIntercomState;
}

export const PA_EMERGENCY_SPEC: IPaAnnouncementSpec = {
  id: 'passenger_ebrake_check',
  shortTitlePl: 'Hamulec pasażerski — sprawdź wagon',
  shortTitleEn: 'Passenger E-Brake — check car',
  textPl: 'Uwaga pasażerowie! Włączono hamulec bezpieczeństwa — proszę o potwierdzenie sytuacji w wagonie.',
  textEn: 'Attention passengers! Emergency brake activated — please confirm the situation in the car.',
  effectHintPl: 'Odblokowuje reset pętli hamulcowej w TCMS [T] (odpowiedź pasażera)',
  effectHintEn: 'Unlocks brake loop reset in TCMS [T] (passenger apology reply)',
  cooldownSec: 3.0,
};

export const PA_ANNOUNCEMENT_SPECS: readonly IPaAnnouncementSpec[] = [
  {
    id: 'stand_clear_doors',
    shortTitlePl: 'Odjazd — odsunąć się od drzwi',
    shortTitleEn: 'Departure — stand clear of doors',
    textPl: 'Proszę odsunąć się od drzwi, pociąg odjeżdża.',
    textEn: 'Please stand clear of the doors, the train is departing.',
    effectHintPl: 'Szczyt: -1,5 s wymiany pasażerów i mniejsza szansa awarii drzwi',
    effectHintEn: 'Rush hour: -1.5 s boarding time & lower door fault risk',
    cooldownSec: 5.0,
  },
  {
    id: 'tunnel_stop_apology',
    shortTitlePl: 'Postój w tunelu (czerwony semafor)',
    shortTitleEn: 'Tunnel stop apology (red signal)',
    textPl: 'Przepraszamy za chwilowy postój w tunelu.',
    textEn: 'We apologize for the brief stop in the tunnel.',
    effectHintPl: 'Postój przed czerwonym semaforem: +5% komfortu pasażerów',
    effectHintEn: 'Stopped at red semaphore: +5% passenger comfort',
    cooldownSec: 6.0,
  },
  {
    id: 'wet_rails_caution',
    shortTitlePl: 'Ostrożność — trudne warunki',
    shortTitleEn: 'Caution — slippery rail conditions',
    textPl: 'Proszę zachować ostrożność, trudne warunki na torach.',
    textEn: 'Please hold on carefully, difficult rail conditions ahead.',
    effectHintPl: 'Tryb Deszcz: +4% bonusu komfortu pasażerów',
    effectHintEn: 'Rain mode: +4% passenger comfort bonus',
    cooldownSec: 6.0,
  },
];

export const PA_TERMINUS_SPEC: IPaAnnouncementSpec = {
  id: 'terminus_exit',
  shortTitlePl: 'Stacja końcowa — opuścić pociąg',
  shortTitleEn: 'Terminus — please leave the train',
  textPl: 'Stacja końcowa, proszę opuścić pociąg.',
  textEn: 'Terminus station, please leave the train.',
  effectHintPl: 'Na stacji końcowej: przyspiesza opuszczanie składu (+3% komfortu)',
  effectHintEn: 'At terminus station: speeds up train exit (+3% comfort)',
  cooldownSec: 5.0,
};

export const PA_NONSTOP_SPEC: IPaAnnouncementSpec = {
  id: 'nonstop_pass',
  shortTitlePl: 'Przejazd bez zatrzymania',
  shortTitleEn: 'Non-stop pass-through',
  textPl: 'Uwaga, przejazd bez zatrzymania.',
  textEn: 'Attention, non-stop pass-through.',
  effectHintPl: 'Stacja wyłączona / przejazd techniczny: +3% komfortu pasażerów',
  effectHintEn: 'Closed station / express pass-through: +3% passenger comfort',
  cooldownSec: 5.0,
};

export function getPaAnnouncementSpec(id: PaAnnouncementId): IPaAnnouncementSpec {
  if (id === 'passenger_ebrake_check') return PA_EMERGENCY_SPEC;
  if (id === 'terminus_exit') return PA_TERMINUS_SPEC;
  if (id === 'nonstop_pass') return PA_NONSTOP_SPEC;
  return PA_ANNOUNCEMENT_SPECS.find((item) => item.id === id) ?? PA_ANNOUNCEMENT_SPECS[0];
}

export function isPaBonusConditionMet(id: PaAnnouncementId, ctx: IPaTriggerContext): boolean {
  if (id === 'stand_clear_doors') return ctx.doorState === 'open';
  if (id === 'passenger_ebrake_check') return Boolean(ctx.passengerBrakeActive);
  if (id === 'tunnel_stop_apology') {
    return (
      ctx.speedKmh <= 2.5 &&
      ctx.nextSignal !== null &&
      ctx.nextSignal.signal.aspect === 'red' &&
      ctx.nextSignal.distanceAheadM >= -5 &&
      ctx.nextSignal.distanceAheadM <= 190
    );
  }
  if (id === 'terminus_exit') return ctx.doorState === 'open';
  if (id === 'nonstop_pass') return ctx.speedKmh >= 15;
  return ctx.weatherMode === 'rain';
}

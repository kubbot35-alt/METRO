import type { IStationSpec, TrainModelId } from './types';

export type StartupModeId = 'quick' | 'cold_dark' | 'platform_handover';

export type CrewHandoverPhase =
  | 'inactive'
  | 'waiting_platform'
  | 'train_arriving'
  | 'driver_exiting'
  | 'logbook_open'
  | 'completed';

export interface ILogbookFaultEntry {
  readonly id: string;
  readonly dateLabel: string;
  readonly carNumber: number;
  readonly notePl: string;
  readonly noteEn: string;
  readonly status: 'monitored' | 'resolved';
}

export interface IElectronicLogbookState {
  readonly fleetNumber: string;
  readonly odometerKm: number;
  readonly lastInspectionLabel: string;
  readonly outgoingDriverName: string;
  readonly handoverReportPl: string;
  readonly handoverReportEn: string;
  readonly entries: readonly ILogbookFaultEntry[];
  readonly signed: boolean;
}

export interface ICrewHandoverSnapshot {
  readonly active: boolean;
  readonly phase: CrewHandoverPhase;
  readonly stationName: string;
  readonly sipCountdownLabelPl: string;
  readonly sipCountdownLabelEn: string;
  readonly incomingTrainOffsetM: number;
  readonly npcExitProgress01: number;
  readonly cabDoorOpen01: number;
  readonly canBoardCab: boolean;
  readonly logbookOpen: boolean;
  readonly logbook: IElectronicLogbookState;
  readonly handoverElapsedSec: number;
  readonly scheduleGraceSec: number;
}

export interface ICrewHandoverStartParams {
  readonly enabled: boolean;
  readonly trainModelId: TrainModelId;
  readonly stationName: string;
}

export interface ICrewHandoverSystem {
  start(params: ICrewHandoverStartParams): void;
  step(dtSec: number): void;
  boardCab(): boolean;
  signLogbook(): boolean;
  openLogbook(): boolean;
  isTractionLocked(): boolean;
  isPlatformWaitCameraActive(): boolean;
  getSnapshot(): ICrewHandoverSnapshot;
  reset(): void;
}

const HANDOVER_STATION_NAME_MATCHERS: readonly string[] = [
  'Centrum',
  'Świętokrzyska',
  'Politechnika',
  'Rondo Daszyńskiego',
  'Stadion Narodowy',
] as const;

const WAIT_BEFORE_APPROACH_SEC = 2.0;
const APPROACH_DURATION_SEC = 5.4;
const INITIAL_APPROACH_OFFSET_M = -112;
const DRIVER_EXIT_DURATION_SEC = 3.2;
const SCHEDULE_GRACE_SEC = 45;

interface ITrainLogbookTemplate {
  readonly fleetNumber: string;
  readonly odometerKm: number;
  readonly lastInspectionLabel: string;
  readonly outgoingDriverName: string;
  readonly handoverReportPl: string;
  readonly handoverReportEn: string;
  readonly entries: readonly ILogbookFaultEntry[];
}

const LOGBOOK_TEMPLATES: Readonly<Record<TrainModelId, ITrainLogbookTemplate>> = {
  inspiro: {
    fleetNumber: '038',
    odometerKm: 642_815,
    lastInspectionLabel: 'PU-2 · STP Kabaty',
    outgoingDriverName: 'M. Kowalczyk',
    handoverReportPl:
      'Skład 038, na 4. wagonie lekko grzeją się klocki, poza tym igła – szerokich torów!',
    handoverReportEn:
      'Consist 038: car 4 brake pads running slightly warm, otherwise spotless — safe tracks!',
    entries: [
      {
        id: 'insp_1',
        dateLabel: '06:14',
        carNumber: 4,
        notePl: 'Podwyższona temp. klocków hamulcowych wózka B (w normie operacyjnej)',
        noteEn: 'Slightly elevated bogie B brake pad temp (within service margin)',
        status: 'monitored',
      },
      {
        id: 'insp_2',
        dateLabel: 'Wczoraj',
        carNumber: 2,
        notePl: 'Kalibracja fotokomórki drzwi prawych nr 2 — zakończona pomyślnie',
        noteEn: 'Right door #2 photocell recalibration — completed OK',
        status: 'resolved',
      },
      {
        id: 'insp_3',
        dateLabel: '2 dni temu',
        carNumber: 1,
        notePl: 'Uzupełnienie piasku w piasecznicy czołowej (100%)',
        noteEn: 'Front sander reservoir topped up (100%)',
        status: 'resolved',
      },
    ],
  },
  varsovia: {
    fleetNumber: '084',
    odometerKm: 218_490,
    lastInspectionLabel: 'PU-1 · STP Karolin',
    outgoingDriverName: 'A. Wiśniewska',
    handoverReportPl:
      'Varsovia 084, rekuperacja oddaje aż miło, uważaj tylko na fotokomórkę 3. wagonu – powodzenia!',
    handoverReportEn:
      'Varsovia 084: regen braking is crisp, just watch car 3 door photocell — have a great shift!',
    entries: [
      {
        id: 'sko_1',
        dateLabel: '07:42',
        carNumber: 3,
        notePl: 'Czuła krawędź bezpieczeństwa drzwi — przy tłoku domykaj spokojnie',
        noteEn: 'Sensitive door edge sensor — allow full clearance in crowds',
        status: 'monitored',
      },
      {
        id: 'sko_2',
        dateLabel: 'Wczoraj',
        carNumber: 6,
        notePl: 'Test sprężarki głównej 9.0 bar — bez zastrzeżeń',
        noteEn: 'Main compressor 9.0 bar test — nominal',
        status: 'resolved',
      },
    ],
  },
  alstom: {
    fleetNumber: '019',
    odometerKm: 1_184_220,
    lastInspectionLabel: 'PU-3 · STP Kabaty',
    outgoingDriverName: 'T. Zieliński',
    handoverReportPl:
      'Metropolis 019, falowniki Alstoma śpiewają wzorowo, na 5. wagonie był chwilowy alarm drzwi – zresetowany.',
    handoverReportEn:
      'Metropolis 019: Alstom inverters singing smoothly, brief door alert on car 5 — reset OK.',
    entries: [
      {
        id: 'als_1',
        dateLabel: '08:05',
        carNumber: 5,
        notePl: 'Chwilowe zacięcie rygla drzwi lewych — test otwierania OK',
        noteEn: 'Brief left door latch hesitation — cycle test passed',
        status: 'monitored',
      },
      {
        id: 'als_2',
        dateLabel: '3 dni temu',
        carNumber: 1,
        notePl: 'Przegląd odbiorników SOP-2 i obwodów WS 750V',
        noteEn: 'SOP-2 pickups and 750V high-speed breaker inspection',
        status: 'resolved',
      },
    ],
  },
  seria81: {
    fleetNumber: '004',
    odometerKm: 1_942_610,
    lastInspectionLabel: 'PU-2 · STP Kabaty',
    outgoingDriverName: 'K. Dąbrowski',
    handoverReportPl:
      'Osiemdziesiątka jedynka 004, ciśnienie w przewodzie trzyma jak dzwon, rozruch miękki – szerokich torów!',
    handoverReportEn:
      'Series 81 consist 004: brake pipe holds rock steady, smooth resistor notches — safe tracks!',
    entries: [
      {
        id: 'm81_1',
        dateLabel: '05:50',
        carNumber: 4,
        notePl: 'Kontrola styczników wału kułakowego RK — smarowanie wykonane',
        noteEn: 'Camshaft controller RK contactors checked and lubricated',
        status: 'resolved',
      },
      {
        id: 'm81_2',
        dateLabel: 'Wczoraj',
        carNumber: 2,
        notePl: 'Delikatny szum zaworu drzwi pneumatycznych — w tolerancji',
        noteEn: 'Light pneumatic door valve hiss — within tolerance',
        status: 'monitored',
      },
    ],
  },
};

export function resolveHandoverStationIndex(stations: readonly IStationSpec[]): number {
  const byNameIndex = stations.findIndex((station) =>
    HANDOVER_STATION_NAME_MATCHERS.some((matcher) => station.name === matcher),
  );
  if (byNameIndex >= 0) {
    return byNameIndex;
  }

  return stations.length > 1 ? 1 : 0;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export class CrewHandoverSystem implements ICrewHandoverSystem {
  private active = false;
  private phase: CrewHandoverPhase = 'inactive';
  private stationName = 'Centrum';
  private phaseElapsedSec = 0;
  private handoverElapsedSec = 0;
  private incomingTrainOffsetM = 0;
  private npcExitProgress01 = 0;
  private cabDoorOpen01 = 0;
  private logbook: IElectronicLogbookState = {
    ...LOGBOOK_TEMPLATES.inspiro,
    signed: false,
  };

  public start(params: ICrewHandoverStartParams): void {
    const template = LOGBOOK_TEMPLATES[params.trainModelId] ?? LOGBOOK_TEMPLATES.inspiro;
    this.stationName = params.stationName;
    this.logbook = {
      ...template,
      signed: false,
    };
    this.phaseElapsedSec = 0;
    this.handoverElapsedSec = 0;

    if (!params.enabled) {
      this.active = false;
      this.phase = 'inactive';
      this.incomingTrainOffsetM = 0;
      this.npcExitProgress01 = 0;
      this.cabDoorOpen01 = 0;
      return;
    }

    this.active = true;
    this.phase = 'waiting_platform';
    this.incomingTrainOffsetM = INITIAL_APPROACH_OFFSET_M;
    this.npcExitProgress01 = 0;
    this.cabDoorOpen01 = 0;
  }

  public step(dtSec: number): void {
    if (!this.active || this.phase === 'inactive' || this.phase === 'completed') {
      return;
    }
    const clampedDt = Math.max(0, Math.min(0.2, dtSec));
    this.handoverElapsedSec += clampedDt;
    this.phaseElapsedSec += clampedDt;

    if (this.phase === 'waiting_platform') {
      if (this.phaseElapsedSec >= WAIT_BEFORE_APPROACH_SEC) {
        this.phase = 'train_arriving';
        this.phaseElapsedSec = 0;
      }
      return;
    }

    if (this.phase === 'train_arriving') {
      const progress01 = clamp01(this.phaseElapsedSec / APPROACH_DURATION_SEC);
      const easedStop01 = 1 - Math.pow(1 - progress01, 2.35);
      this.incomingTrainOffsetM = INITIAL_APPROACH_OFFSET_M * (1 - easedStop01);
      if (progress01 >= 1) {
        this.incomingTrainOffsetM = 0;
        this.phase = 'driver_exiting';
        this.phaseElapsedSec = 0;
      }
      return;
    }

    if (this.phase === 'driver_exiting') {
      this.incomingTrainOffsetM = 0;
      this.cabDoorOpen01 = clamp01(this.phaseElapsedSec / 0.85);
      this.npcExitProgress01 = clamp01((this.phaseElapsedSec - 0.35) / DRIVER_EXIT_DURATION_SEC);
    }
  }

  public boardCab(): boolean {
    if (!this.active) {
      return false;
    }
    if (this.phase === 'driver_exiting' || this.phase === 'train_arriving') {
      this.incomingTrainOffsetM = 0;
      this.cabDoorOpen01 = 1;
      this.npcExitProgress01 = Math.max(this.npcExitProgress01, 0.85);
      this.phase = 'logbook_open';
      this.phaseElapsedSec = 0;
      return true;
    }
    return false;
  }

  public openLogbook(): boolean {
    if (!this.active || this.phase === 'completed') {
      return false;
    }
    if (this.phase === 'driver_exiting') {
      return this.boardCab();
    }
    return this.phase === 'logbook_open';
  }

  public signLogbook(): boolean {
    if (!this.active || this.phase === 'completed') {
      return false;
    }
    this.incomingTrainOffsetM = 0;
    this.cabDoorOpen01 = 0;
    this.logbook = {
      ...this.logbook,
      signed: true,
    };
    this.phase = 'completed';
    this.phaseElapsedSec = 0;
    return true;
  }

  public isTractionLocked(): boolean {
    return this.active && this.phase !== 'completed';
  }

  public isPlatformWaitCameraActive(): boolean {
    return (
      this.active &&
      (this.phase === 'waiting_platform' ||
        this.phase === 'train_arriving' ||
        this.phase === 'driver_exiting')
    );
  }

  public getSnapshot(): ICrewHandoverSnapshot {
    const sipCountdownLabelPl =
      this.phase === 'waiting_platform'
        ? '1 min'
        : this.phase === 'train_arriving'
          ? 'WJAZD'
          : 'NA PERONIE';
    const sipCountdownLabelEn =
      this.phase === 'waiting_platform'
        ? '1 min'
        : this.phase === 'train_arriving'
          ? 'ARRIVING'
          : 'AT PLATFORM';
    const canBoardCab =
      this.active &&
      ((this.phase === 'driver_exiting' && this.npcExitProgress01 >= 0.35) ||
        (this.phase === 'train_arriving' && Math.abs(this.incomingTrainOffsetM) < 8));

    return {
      active: this.active,
      phase: this.phase,
      stationName: this.stationName,
      sipCountdownLabelPl,
      sipCountdownLabelEn,
      incomingTrainOffsetM: this.incomingTrainOffsetM,
      npcExitProgress01: this.npcExitProgress01,
      cabDoorOpen01: this.cabDoorOpen01,
      canBoardCab,
      logbookOpen: this.active && this.phase === 'logbook_open',
      logbook: this.logbook,
      handoverElapsedSec: this.handoverElapsedSec,
      scheduleGraceSec: SCHEDULE_GRACE_SEC,
    };
  }

  public reset(): void {
    this.active = false;
    this.phase = 'inactive';
    this.phaseElapsedSec = 0;
    this.handoverElapsedSec = 0;
    this.incomingTrainOffsetM = 0;
    this.npcExitProgress01 = 0;
    this.cabDoorOpen01 = 0;
    this.logbook = {
      ...LOGBOOK_TEMPLATES.inspiro,
      signed: false,
    };
  }
}

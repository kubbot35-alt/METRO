import type { DoorState, IStationSpec, MetroLineId, TrainModelId } from './types';
import type { PassengerSeatId } from './passengerViewModel';

export type PassengerFreeRoamSubMode =
  | 'onboard_seated'
  | 'onboard_standing'
  | 'platform_roam'
  | 'transfer_corridor';

export interface IPassengerFreeRoamState {
  readonly active: boolean;
  readonly subMode: PassengerFreeRoamSubMode;
  readonly lineId: MetroLineId;
  readonly stationIndex: number;
  readonly stationName: string;
  readonly isSwietokrzyskaHub: boolean;
  readonly targetTransferLineId: 'M1' | 'M2';
  readonly corridorProgress01: number;
  readonly canBoardOrAlight: boolean;
  readonly canSitOrStand: boolean;
  readonly canTransferAtSwietokrzyska: boolean;
  readonly activeSeatId: PassengerSeatId;
  readonly activeCarIndex: number;
  readonly boardedTrainModelId: TrainModelId;
  readonly transfersCompletedCount: number;
  readonly statusTitlePl: string;
  readonly statusTitleEn: string;
  readonly promptPl: string;
  readonly promptEn: string;
}

export interface IPassengerFreeRoamStepInput {
  readonly gameModeActive: boolean;
  readonly lineId: MetroLineId;
  readonly stationIndex: number;
  readonly stations: readonly IStationSpec[];
  readonly distanceToTargetM: number;
  readonly speedKmh: number;
  readonly doorState: DoorState;
  readonly oncomingDoorsOpen: boolean;
  readonly leadingDoorsOpen: boolean;
  readonly seatId: PassengerSeatId;
  readonly carIndex: number;
  readonly trainModelId: TrainModelId;
  readonly dtSec: number;
}

export interface IPassengerTransferOutcome {
  readonly transferred: boolean;
  readonly targetLineId: 'M1' | 'M2';
  readonly targetStationIndex: number;
  readonly feedbackPl: string;
  readonly feedbackEn: string;
}

export function isSwietokrzyskaStationName(name: string): boolean {
  const n = name.toLowerCase();
  return n.includes('świętokrzyska') || n.includes('swietokrzyska');
}

export function resolveSwietokrzyskaStationIndex(stations: readonly IStationSpec[]): number {
  const idx = stations.findIndex((s) => isSwietokrzyskaStationName(s.name));
  return idx >= 0 ? idx : 0;
}

export class PassengerFreeRoamSystem {
  private subMode: PassengerFreeRoamSubMode = 'onboard_seated';
  private lineId: MetroLineId = 'M1';
  private stationIndex = 0;
  private stationName = 'Centrum';
  private isSwietokrzyskaHub = false;
  private corridorProgress01 = 0;
  private canBoardOrAlight = false;
  private activeSeatId: PassengerSeatId = 'window_left';
  private activeCarIndex = 0;
  private boardedTrainModelId: TrainModelId = 'varsovia';
  private transfersCompletedCount = 0;
  private gameModeActive = false;

  public reset(initialSubMode: PassengerFreeRoamSubMode = 'onboard_seated'): void {
    this.subMode = initialSubMode;
    this.corridorProgress01 = 0;
    this.canBoardOrAlight = false;
  }

  public setSubMode(mode: PassengerFreeRoamSubMode): void {
    this.subMode = mode;
    if (mode === 'transfer_corridor') this.corridorProgress01 = 0.5;
    else this.corridorProgress01 = 0;
  }

  public toggleSitByWindow(): { readonly subMode: PassengerFreeRoamSubMode; readonly feedbackPl: string; readonly feedbackEn: string } {
    if (this.subMode === 'onboard_seated') {
      this.subMode = 'onboard_standing';
      return {
        subMode: this.subMode,
        feedbackPl: 'Wstałeś z fotela — podejdź do drzwi lub wysiądź na peron stacji.',
        feedbackEn: 'Stood up from window seat — ready to walk the car or alight onto the platform.',
      };
    }
    this.subMode = 'onboard_seated';
    return {
      subMode: this.subMode,
      feedbackPl: 'Usiadłeś przy oknie [E] — obserwuj ekrany LCD i mijane stacje.',
      feedbackEn: 'Seated by the window [E] — enjoy the live LCD displays and passing stations.',
    };
  }

  public toggleBoardOrAlight(): {
    readonly changed: boolean;
    readonly subMode: PassengerFreeRoamSubMode;
    readonly enterPlatformWalk: boolean;
    readonly feedbackPl: string;
    readonly feedbackEn: string;
  } {
    if (this.subMode === 'platform_roam' || this.subMode === 'transfer_corridor') {
      this.subMode = 'onboard_seated';
      this.corridorProgress01 = 0;
      return {
        changed: true,
        subMode: this.subMode,
        enterPlatformWalk: false,
        feedbackPl: 'Wsiadłeś do pociągu — zajmij miejsce przy oknie [E] lub wybierz wagon (1–6).',
        feedbackEn: 'Boarded the train — take a window seat [E] or switch cars (1–6).',
      };
    }
    if (this.gameModeActive && !this.canBoardOrAlight) {
      return {
        changed: false,
        subMode: this.subMode,
        enterPlatformWalk: false,
        feedbackPl: 'Pociąg jest w ruchu — poczekaj na zatrzymanie przy peronie stacji, aby wysiąść.',
        feedbackEn: 'Train is moving — wait until stopped at a station platform before alighting.',
      };
    }
    this.subMode = 'platform_roam';
    return {
      changed: true,
      subMode: this.subMode,
      enterPlatformWalk: true,
      feedbackPl: this.isSwietokrzyskaHub
        ? 'Wysiadłeś na peron stacji Świętokrzyska — rozglądaj się myszką lub przejdź łącznikiem M1↔M2!'
        : `Wysiadłeś na peron stacji ${this.stationName} — obserwuj tablice SIP na żywo i wsiądź po przesiadce.`,
      feedbackEn: this.isSwietokrzyskaHub
        ? 'Alighted at Świętokrzyska platform — look around or use the M1↔M2 pedestrian transfer corridor!'
        : `Alighted at ${this.stationName} platform — watch live SIP boards and board when ready.`,
    };
  }

  public enterTransferCorridor(): boolean {
    if (!this.isSwietokrzyskaHub) return false;
    this.subMode = 'transfer_corridor';
    this.corridorProgress01 = 0.5;
    return true;
  }

  public completeSwietokrzyskaFootTransfer(
    m1Stations: readonly IStationSpec[],
    m2Stations: readonly IStationSpec[],
  ): IPassengerTransferOutcome {
    const toM2 = this.lineId !== 'M2';
    const targetLineId: 'M1' | 'M2' = toM2 ? 'M2' : 'M1';
    const targetStations = toM2 ? m2Stations : m1Stations;
    const targetStationIndex = resolveSwietokrzyskaStationIndex(targetStations);
    this.lineId = targetLineId;
    this.stationIndex = targetStationIndex;
    this.stationName = 'Świętokrzyska';
    this.isSwietokrzyskaHub = true;
    this.subMode = 'platform_roam';
    this.corridorProgress01 = 1;
    this.transfersCompletedCount += 1;
    return {
      transferred: true,
      targetLineId,
      targetStationIndex,
      feedbackPl: toM2
        ? 'Przesiadka piesza Świętokrzyska M1 → M2 ukończona! Jesteś na głębokim peronie M2 (kierunek tunel pod Wisłą / Bemowo).'
        : 'Przesiadka piesza Świętokrzyska M2 → M1 ukończona! Jesteś na peronie M1 (Młociny ↔ Kabaty).',
      feedbackEn: toM2
        ? 'Świętokrzyska M1 → M2 foot transfer complete! You are now on the deep M2 platform (Vistula tunnel / Bemowo).'
        : 'Świętokrzyska M2 → M1 foot transfer complete! You are now on the M1 platform (Młociny ↔ Kabaty).',
    };
  }

  public step(input: IPassengerFreeRoamStepInput): IPassengerFreeRoamState {
    this.gameModeActive = input.gameModeActive;
    this.lineId = input.lineId;
    this.stationIndex = input.stationIndex;
    const st = input.stations[input.stationIndex] ?? input.stations[0];
    this.stationName = st?.name ?? 'Świętokrzyska';
    this.isSwietokrzyskaHub = isSwietokrzyskaStationName(this.stationName);
    this.activeSeatId = input.seatId;
    this.activeCarIndex = input.carIndex;
    this.boardedTrainModelId = input.trainModelId;
    const nearPlatform = Math.abs(input.distanceToTargetM) <= 55 && input.speedKmh <= 2.5;
    this.canBoardOrAlight =
      this.subMode === 'platform_roam' ||
      this.subMode === 'transfer_corridor' ||
      nearPlatform ||
      input.doorState === 'open' ||
      input.oncomingDoorsOpen ||
      input.leadingDoorsOpen;
    return this.getState();
  }

  public getState(): IPassengerFreeRoamState {
    const targetTransferLineId: 'M1' | 'M2' = this.lineId === 'M2' ? 'M1' : 'M2';
    const onBoard = this.subMode === 'onboard_seated' || this.subMode === 'onboard_standing';
    return {
      active: this.gameModeActive,
      subMode: this.subMode,
      lineId: this.lineId,
      stationIndex: this.stationIndex,
      stationName: this.stationName,
      isSwietokrzyskaHub: this.isSwietokrzyskaHub,
      targetTransferLineId,
      corridorProgress01: this.corridorProgress01,
      canBoardOrAlight: this.canBoardOrAlight,
      canSitOrStand: onBoard,
      canTransferAtSwietokrzyska: this.isSwietokrzyskaHub,
      activeSeatId: this.activeSeatId,
      activeCarIndex: this.activeCarIndex,
      boardedTrainModelId: this.boardedTrainModelId,
      transfersCompletedCount: this.transfersCompletedCount,
      statusTitlePl: this.resolveTitlePl(onBoard, targetTransferLineId),
      statusTitleEn: this.resolveTitleEn(onBoard, targetTransferLineId),
      promptPl: this.resolvePromptPl(onBoard, targetTransferLineId),
      promptEn: this.resolvePromptEn(onBoard, targetTransferLineId),
    };
  }

  private resolveTitlePl(onBoard: boolean, targetLine: 'M1' | 'M2'): string {
    if (this.subMode === 'transfer_corridor') return `Łącznik Pieszy Świętokrzyska (${this.lineId} → ${targetLine})`;
    if (this.subMode === 'platform_roam') return `Spacer FPP po peronie: ${this.stationName} (${this.lineId})`;
    return onBoard && this.subMode === 'onboard_seated'
      ? `Miejsce przy oknie · Wagon #${this.activeCarIndex + 1} (${this.lineId})`
      : `Wnętrze wagonu #${this.activeCarIndex + 1} · Na stojąco (${this.lineId})`;
  }

  private resolveTitleEn(onBoard: boolean, targetLine: 'M1' | 'M2'): string {
    if (this.subMode === 'transfer_corridor') return `Świętokrzyska Pedestrian Connector (${this.lineId} → ${targetLine})`;
    if (this.subMode === 'platform_roam') return `FPP Platform Free-Roam: ${this.stationName} (${this.lineId})`;
    return onBoard && this.subMode === 'onboard_seated'
      ? `Window Seat · Car #${this.activeCarIndex + 1} (${this.lineId})`
      : `Car #${this.activeCarIndex + 1} Interior · Standing (${this.lineId})`;
  }

  private resolvePromptPl(onBoard: boolean, targetLine: 'M1' | 'M2'): string {
    if (this.isSwietokrzyskaHub && !onBoard) {
      return `[WSAD] Spacer po peronie i łączniku · Przejdź na peron ${targetLine} lub wsiądź do nadjeżdżającego pociągu AI`;
    }
    return onBoard
      ? '[E] Usiądź / Wstań z fotela · Wysiądź na peron dowolnej stacji (Free-Roam)'
      : '[WSAD] Spacer FPP po peronie · Obserwuj tablice SIP na żywo i wsiądź do otwartych drzwi składu';
  }

  private resolvePromptEn(onBoard: boolean, targetLine: 'M1' | 'M2'): string {
    if (this.isSwietokrzyskaHub && !onBoard) {
      return `[WSAD] Walk platform & connector · Transfer to Line ${targetLine} or board arriving AI train`;
    }
    return onBoard
      ? '[E] Sit / Stand from seat · Alight onto any station platform (Free-Roam)'
      : '[WSAD] FPP Platform Free-Roam · Watch live SIP boards and board through open train doors';
  }
}

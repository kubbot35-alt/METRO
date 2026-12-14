export type StpPulloutStepId =
  | 'battery_converter'
  | 'brake_and_czuwak'
  | 'reverser_and_ms2'
  | 'tunnel_and_kabaty';

export type StpPulloutActionId =
  | 'battery_converter'
  | 'brake_test'
  | 'czuwak_test'
  | 'reverser_lights'
  | 'request_ms2';

export interface IStpPulloutStepItem {
  readonly id: StpPulloutStepId;
  readonly index: number;
  readonly titlePl: string;
  readonly hintPl: string;
  readonly completed: boolean;
  readonly current: boolean;
}

export interface IStpKabatyPulloutState {
  readonly active: boolean;
  readonly completed: boolean;
  readonly czuwakTested: boolean;
  readonly ms2Cleared: boolean;
  readonly portalEntered: boolean;
  readonly kabatyBerthed: boolean;
  readonly bonusAwarded: boolean;
  readonly currentStep: StpPulloutStepId;
  readonly steps: readonly IStpPulloutStepItem[];
  readonly bannerPl: string;
}

export interface IStpPulloutStepInput {
  readonly dtSec: number;
  readonly batteryOn: boolean;
  readonly bootComplete: boolean;
  readonly thirdRail750vOn: boolean;
  readonly brakeTestDone: boolean;
  readonly reverserForward: boolean;
  readonly sipBoardSet: boolean;
  readonly headlightsOn: boolean;
  readonly czuwakPressedNow: boolean;
  readonly distanceM: number;
  readonly speedKmh: number;
  readonly atStationZero: boolean;
  readonly doorsOpen: boolean;
}

export interface IStpPulloutStepResult {
  readonly state: IStpKabatyPulloutState;
  readonly shouldClearMs2Now: boolean;
  readonly justClearedMs2: boolean;
  readonly justEnteredPortal: boolean;
  readonly justCompletedPullout: boolean;
  readonly awardPoints: number;
}

export interface IStpKabatyPulloutController {
  start(): void;
  stop(): void;
  isActive(): boolean;
  markCzuwakTested(): boolean;
  requestMs2Clearance(readyForExit: boolean): boolean;
  step(input: IStpPulloutStepInput): IStpPulloutStepResult;
  getState(): IStpKabatyPulloutState;
}

const MS2_CLEAR_DELAY_SEC = 0.85;
const PORTAL_ENTRY_M = 295;
const KABATY_BERTH_MIN_M = 485;
const PULLOUT_COMPLETION_BONUS = 250;

function resolveCurrentStep(
  converterReady: boolean,
  brakeAndCzuwakReady: boolean,
  reverserAndMs2Ready: boolean,
): StpPulloutStepId {
  if (!converterReady) return 'battery_converter';
  if (!brakeAndCzuwakReady) return 'brake_and_czuwak';
  if (!reverserAndMs2Ready) return 'reverser_and_ms2';
  return 'tunnel_and_kabaty';
}

function buildSteps(
  converterOk: boolean,
  brakeCzuwakOk: boolean,
  ms2Ok: boolean,
  kabatyOk: boolean,
  current: StpPulloutStepId,
): readonly IStpPulloutStepItem[] {
  return [
    {
      id: 'battery_converter', index: 1,
      titlePl: 'Bateria 24V i przetwornica 750V',
      hintPl: 'Klawisze [1] bateria → [2] odbierak 750V DC',
      completed: converterOk, current: current === 'battery_converter',
    },
    {
      id: 'brake_and_czuwak', index: 2,
      titlePl: 'Test hamulców (5.0 bar) i czuwaka',
      hintPl: 'Klawisz [3] próba hamulca + [C] / [Spacja] czuwak',
      completed: brakeCzuwakOk, current: current === 'brake_and_czuwak',
    },
    {
      id: 'reverser_and_ms2', index: 3,
      titlePl: 'Światła [L], nawrotnik [4] i tarcza Ms2',
      hintPl: 'Włącz [L], [4] i czekaj na podanie Ms2 (≤ 20 km/h)',
      completed: ms2Ok, current: current === 'reverser_and_ms2',
    },
    {
      id: 'tunnel_and_kabaty', index: 4,
      titlePl: 'Tunel wlotowy i peron A1 Kabaty',
      hintPl: 'Wyjedź po zwrotnicach przez tunel na stację A1 (W4)',
      completed: kabatyOk, current: current === 'tunnel_and_kabaty',
    },
  ];
}

function resolveBannerText(
  completed: boolean,
  step: StpPulloutStepId,
  ms2Cleared: boolean,
  portalEntered: boolean,
): string {
  if (completed) return 'Wyjazd z STP Kabaty zakończony — skład podstawiony w peron A1 Kabaty (+250 pkt)!';
  if (step === 'battery_converter') return 'Krok 1/4: Załącz baterię [1] i odbierak 750V [2] w hali elektrowozowni.';
  if (step === 'brake_and_czuwak') return 'Krok 2/4: Wykonaj próbę hamulców [3] oraz test czuwaka [C] / [Spacja].';
  if (step === 'reverser_and_ms2') {
    return ms2Cleared
      ? 'Tarcza Tm1 podaje Ms2! Wyjedź ostrożnie (≤ 20 km/h) przez rozjazdy.'
      : 'Krok 3/4: Włącz reflektory [L] i nawrotnik [4] — tarcza Tm1 wyświetla Ms1.';
  }
  return portalEntered
    ? 'Krok 4/4: Wjazd w tunel M1 — podstaw skład przy wskaźniku W4 na stacji A1 Kabaty.'
    : 'Krok 4/4: Tarcza Tm1: Ms2 (wolna) — prowadź skład do wlotu tunelu A1 Kabaty.';
}

export class StpKabatyPulloutSystem implements IStpKabatyPulloutController {
  private active = false;
  private completed = false;
  private czuwakTested = false;
  private ms2Cleared = false;
  private ms2HoldTimerSec = 0;
  private portalEntered = false;
  private kabatyBerthed = false;
  private bonusAwarded = false;
  private converterReady = false;
  private brakeReady = false;
  private reverserLightsReady = false;

  public start(): void {
    this.active = true;
    this.completed = false;
    this.czuwakTested = false;
    this.ms2Cleared = false;
    this.ms2HoldTimerSec = 0;
    this.portalEntered = false;
    this.kabatyBerthed = false;
    this.bonusAwarded = false;
    this.converterReady = false;
    this.brakeReady = false;
    this.reverserLightsReady = false;
  }

  public stop(): void {
    this.active = false;
  }

  public isActive(): boolean {
    return this.active;
  }

  public markCzuwakTested(): boolean {
    if (!this.active || this.czuwakTested) return false;
    this.czuwakTested = true;
    return true;
  }

  public requestMs2Clearance(readyForExit: boolean): boolean {
    if (!this.active || !readyForExit || this.ms2Cleared) return false;
    this.ms2Cleared = true;
    return true;
  }

  public step(input: IStpPulloutStepInput): IStpPulloutStepResult {
    if (!this.active) {
      return {
        state: this.getState(), shouldClearMs2Now: false,
        justClearedMs2: false, justEnteredPortal: false,
        justCompletedPullout: false, awardPoints: 0,
      };
    }
    if (input.czuwakPressedNow) this.czuwakTested = true;
    this.converterReady = input.batteryOn && input.bootComplete && input.thirdRail750vOn;
    this.brakeReady = input.brakeTestDone && this.czuwakTested;
    this.reverserLightsReady = input.reverserForward && input.sipBoardSet && input.headlightsOn;

    let justClearedMs2 = false;
    if (this.converterReady && this.brakeReady && this.reverserLightsReady && !this.ms2Cleared) {
      this.ms2HoldTimerSec += Math.max(0, input.dtSec);
      if (this.ms2HoldTimerSec >= MS2_CLEAR_DELAY_SEC) {
        this.ms2Cleared = true;
        justClearedMs2 = true;
      }
    }
    const prevPortal = this.portalEntered;
    if (input.distanceM >= PORTAL_ENTRY_M) this.portalEntered = true;
    const justEnteredPortal = !prevPortal && this.portalEntered;

    const berthedNow = this.ms2Cleared
      && input.atStationZero
      && input.distanceM >= KABATY_BERTH_MIN_M
      && input.speedKmh < 1.5
      && (input.doorsOpen || input.speedKmh < 0.35);
    const prevCompleted = this.completed;
    if (berthedNow) {
      this.kabatyBerthed = true;
      this.completed = true;
    }
    const justCompletedPullout = !prevCompleted && this.completed;
    const awardPoints = justCompletedPullout && !this.bonusAwarded ? PULLOUT_COMPLETION_BONUS : 0;
    if (awardPoints > 0) this.bonusAwarded = true;

    return {
      state: this.getState(),
      shouldClearMs2Now: this.ms2Cleared,
      justClearedMs2,
      justEnteredPortal,
      justCompletedPullout,
      awardPoints,
    };
  }

  public getState(): IStpKabatyPulloutState {
    const currentStep = resolveCurrentStep(
      this.converterReady,
      this.brakeReady,
      this.reverserLightsReady && this.ms2Cleared,
    );
    const steps = buildSteps(
      this.converterReady,
      this.brakeReady,
      this.reverserLightsReady && this.ms2Cleared,
      this.kabatyBerthed,
      this.completed ? 'tunnel_and_kabaty' : currentStep,
    );
    return {
      active: this.active,
      completed: this.completed,
      czuwakTested: this.czuwakTested,
      ms2Cleared: this.ms2Cleared,
      portalEntered: this.portalEntered,
      kabatyBerthed: this.kabatyBerthed,
      bonusAwarded: this.bonusAwarded,
      currentStep,
      steps,
      bannerPl: resolveBannerText(this.completed, currentStep, this.ms2Cleared, this.portalEntered),
    };
  }
}

import type { ColdDarkStepId } from '../types/trainTypes';

export const COLD_DARK_BOOT_DURATION_SEC = 2.0;
export const COLD_DARK_XP_BONUS_MULTIPLIER = 1.3;

export interface IColdDarkState {
  readonly enabled: boolean;
  readonly batteryOn: boolean;
  readonly bootProgress: number;
  readonly bootComplete: boolean;
  readonly thirdRail750vOn: boolean;
  readonly lineVoltageV: number;
  readonly hvacActive: boolean;
  readonly brakeTestDone: boolean;
  readonly parkingBrakeReleased: boolean;
  readonly brakePipeBar: number;
  readonly reverserForward: boolean;
  readonly headlightsReady: boolean;
  readonly sipBoardSet: boolean;
  readonly tractionUnlocked: boolean;
  readonly completedWithBonus: boolean;
  readonly activeStep: ColdDarkStepId | 'lights' | 'done';
  readonly xpBonusMultiplier: number;
}

export interface IColdDarkTriggerResult {
  readonly accepted: boolean;
  readonly batteryClick: boolean;
  readonly breakerThump: boolean;
  readonly brakeTestHiss: boolean;
  readonly readyChime: boolean;
  readonly feedbackPl: string;
  readonly feedbackTone: 'neutral' | 'success' | 'warning';
}

export interface IColdDarkController {
  setEnabled(enabled: boolean): void;
  isEnabled(): boolean;
  reset(enabled?: boolean): void;
  triggerStep(step: ColdDarkStepId, headlightsOn: boolean): IColdDarkTriggerResult;
  step(dtSec: number, headlightsOn: boolean, powerOutageActive: boolean): { readonly readyChime: boolean };
  getState(): IColdDarkState;
}

const NOOP_RESULT: IColdDarkTriggerResult = {
  accepted: false,
  batteryClick: false,
  breakerThump: false,
  brakeTestHiss: false,
  readyChime: false,
  feedbackPl: '',
  feedbackTone: 'neutral',
};

function resolveActiveStep(
  s: Omit<IColdDarkState, 'activeStep' | 'xpBonusMultiplier'>,
): IColdDarkState['activeStep'] {
  if (!s.enabled || s.tractionUnlocked) return 'done';
  if (!s.batteryOn || !s.bootComplete) return 'battery';
  if (!s.thirdRail750vOn) return 'third_rail';
  if (!s.brakeTestDone || !s.parkingBrakeReleased) return 'brake_test';
  if (!s.reverserForward || !s.sipBoardSet) return 'reverser_sip';
  if (!s.headlightsReady) return 'lights';
  return 'done';
}

function createPoweredState(
  enabled: boolean,
): Omit<IColdDarkState, 'activeStep' | 'xpBonusMultiplier'> {
  return {
    enabled,
    batteryOn: !enabled,
    bootProgress: enabled ? 0 : 1,
    bootComplete: !enabled,
    thirdRail750vOn: !enabled,
    lineVoltageV: enabled ? 0 : 750,
    hvacActive: !enabled,
    brakeTestDone: !enabled,
    parkingBrakeReleased: !enabled,
    brakePipeBar: enabled ? 0 : 5.0,
    reverserForward: !enabled,
    headlightsReady: !enabled,
    sipBoardSet: !enabled,
    tractionUnlocked: !enabled,
    completedWithBonus: false,
  };
}

export class ColdDarkStartupSystem implements IColdDarkController {
  private s = createPoweredState(false);

  public setEnabled(enabled: boolean): void {
    this.reset(enabled);
  }

  public isEnabled(): boolean {
    return this.s.enabled;
  }

  public reset(enabled?: boolean): void {
    const nextEnabled = enabled ?? this.s.enabled;
    this.s = createPoweredState(nextEnabled);
  }

  public triggerStep(step: ColdDarkStepId, headlightsOn: boolean): IColdDarkTriggerResult {
    if (!this.s.enabled || this.s.tractionUnlocked) return NOOP_RESULT;
    if (step === 'battery') return this.handleBatteryStep();
    if (step === 'third_rail') return this.handleThirdRailStep();
    if (step === 'brake_test') return this.handleBrakeTestStep();
    return this.handleReverserSipStep(headlightsOn);
  }

  public step(
    dtSec: number,
    headlightsOn: boolean,
    powerOutageActive: boolean,
  ): { readonly readyChime: boolean } {
    const dt = Math.max(0, Math.min(dtSec, 0.05));
    if (this.s.enabled && this.s.batteryOn && !this.s.bootComplete) {
      const nextProg = Math.min(1, this.s.bootProgress + dt / COLD_DARK_BOOT_DURATION_SEC);
      this.s = { ...this.s, bootProgress: nextProg, bootComplete: nextProg >= 1 };
    }
    const targetV = this.s.thirdRail750vOn && !powerOutageActive ? 750 : 0;
    const nextV = this.s.lineVoltageV + (targetV - this.s.lineVoltageV) * Math.min(1, dt * 6.5);
    const targetBar = this.s.brakeTestDone ? 5.0 : 0.0;
    const nextBar = this.s.brakePipeBar + (targetBar - this.s.brakePipeBar) * Math.min(1, dt * 3.8);
    const hvacActive = this.s.thirdRail750vOn && !powerOutageActive;
    const lightsOk = !this.s.enabled || headlightsOn;
    const wasUnlocked = this.s.tractionUnlocked;
    const nowUnlocked =
      !this.s.enabled ||
      (this.s.bootComplete &&
        this.s.thirdRail750vOn &&
        this.s.brakeTestDone &&
        this.s.reverserForward &&
        this.s.sipBoardSet &&
        lightsOk);
    this.s = {
      ...this.s,
      lineVoltageV: Math.abs(targetV - nextV) < 1 ? targetV : nextV,
      brakePipeBar: Math.abs(targetBar - nextBar) < 0.02 ? targetBar : nextBar,
      hvacActive,
      headlightsReady: lightsOk,
      tractionUnlocked: nowUnlocked,
      completedWithBonus: this.s.completedWithBonus || (this.s.enabled && nowUnlocked),
    };
    return { readyChime: !wasUnlocked && nowUnlocked && this.s.enabled };
  }

  public getState(): IColdDarkState {
    return {
      ...this.s,
      activeStep: resolveActiveStep(this.s),
      xpBonusMultiplier: this.s.completedWithBonus ? COLD_DARK_XP_BONUS_MULTIPLIER : 1.0,
    };
  }

  private handleBatteryStep(): IColdDarkTriggerResult {
    if (this.s.batteryOn) return NOOP_RESULT;
    this.s = { ...this.s, batteryOn: true, bootProgress: 0.02 };
    return {
      accepted: true,
      batteryClick: true,
      breakerThump: false,
      brakeTestHiss: false,
      readyChime: false,
      feedbackPl: 'Bateria 24V/110V ZAŁĄCZONA — rozruch TCMS i SOP-2 (2 s)...',
      feedbackTone: 'neutral',
    };
  }

  private handleThirdRailStep(): IColdDarkTriggerResult {
    if (!this.s.batteryOn || !this.s.bootComplete) {
      return {
        ...NOOP_RESULT,
        feedbackPl: 'Najpierw załącz baterię [1] i poczekaj na start TCMS!',
        feedbackTone: 'warning',
      };
    }
    if (this.s.thirdRail750vOn) return NOOP_RESULT;
    this.s = { ...this.s, thirdRail750vOn: true, hvacActive: true };
    return {
      accepted: true,
      batteryClick: false,
      breakerThump: true,
      brakeTestHiss: false,
      readyChime: false,
      feedbackPl: 'Odbieraki 3. szyny ZAŁĄCZONE (750V DC) — przetwornice, LED i HVAC aktywne',
      feedbackTone: 'success',
    };
  }

  private handleBrakeTestStep(): IColdDarkTriggerResult {
    if (!this.s.thirdRail750vOn) {
      return {
        ...NOOP_RESULT,
        feedbackPl: 'Brak napięcia 750V! Załącz odbieraki 3. szyny [2].',
        feedbackTone: 'warning',
      };
    }
    if (this.s.brakeTestDone) return NOOP_RESULT;
    this.s = { ...this.s, brakeTestDone: true, parkingBrakeReleased: true };
    return {
      accepted: true,
      batteryClick: false,
      breakerThump: false,
      brakeTestHiss: true,
      readyChime: false,
      feedbackPl: 'Próba hamulca OK (5.0 bar) — hamulec postojowy ZWOLNIONY',
      feedbackTone: 'success',
    };
  }

  private handleReverserSipStep(headlightsOn: boolean): IColdDarkTriggerResult {
    if (!this.s.brakeTestDone) {
      return {
        ...NOOP_RESULT,
        feedbackPl: 'Najpierw wykonaj próbę hamulca i zwolnij postojowy [3].',
        feedbackTone: 'warning',
      };
    }
    if (this.s.reverserForward && this.s.sipBoardSet) return NOOP_RESULT;
    const unlockNow = headlightsOn;
    this.s = {
      ...this.s,
      reverserForward: true,
      sipBoardSet: true,
      headlightsReady: headlightsOn,
      tractionUnlocked: unlockNow,
      completedWithBonus: this.s.completedWithBonus || unlockNow,
    };
    return {
      accepted: true,
      batteryClick: true,
      breakerThump: false,
      brakeTestHiss: false,
      readyChime: unlockNow,
      feedbackPl: unlockNow
        ? 'Skład uruchomiony (Cold & Dark +30% XP) — zadajnik jazdy ODBLOKOWANY!'
        : 'Nawrotnik: PRZÓD · SIP aktywny — włącz reflektory [L], aby odblokować jazdę!',
      feedbackTone: unlockNow ? 'success' : 'neutral',
    };
  }
}

import type { CzuwakPhase, ICzuwakState } from '../types/systemTypes';

export interface ICaShpConfig {
  readonly enabled: boolean;
  readonly minIntervalSec: number;
  readonly maxIntervalSec: number;
  readonly activeSpeedKmh: number;
  readonly lampDurationSec: number;
  readonly buzzerDurationSec: number;
}

export interface ICaShpStepResult {
  readonly alertedNow: boolean;
  readonly buzzerStartedNow: boolean;
  readonly buzzerPulseNow: boolean;
  readonly acknowledgedNow: boolean;
  readonly timedOutNow: boolean;
}

const BUZZER_PULSE_INTERVAL_SEC = 0.45;
const DEFAULT_CONFIG: ICaShpConfig = {
  enabled: true,
  minIntervalSec: 35,
  maxIntervalSec: 45,
  activeSpeedKmh: 15,
  lampDurationSec: 4.0,
  buzzerDurationSec: 3.0,
};

export class CaShpVigilanceController {
  private cfg: ICaShpConfig;
  private phase: CzuwakPhase = 'idle';
  private countdownSec = 35;
  private inactivitySec = 0;
  private remainingSec = 0;
  private buzzerPulseTimer = 0;

  public constructor(private readonly rng: () => number = Math.random, initial?: Partial<ICaShpConfig>) {
    this.cfg = { ...DEFAULT_CONFIG, ...initial };
    this.reset();
  }

  public configure(partial: Partial<ICaShpConfig>): void {
    this.cfg = {
      enabled: partial.enabled ?? this.cfg.enabled,
      minIntervalSec: partial.minIntervalSec ?? this.cfg.minIntervalSec,
      maxIntervalSec: partial.maxIntervalSec ?? this.cfg.maxIntervalSec,
      activeSpeedKmh: partial.activeSpeedKmh ?? this.cfg.activeSpeedKmh,
      lampDurationSec: partial.lampDurationSec ?? this.cfg.lampDurationSec,
      buzzerDurationSec: partial.buzzerDurationSec ?? this.cfg.buzzerDurationSec,
    };
    if (!this.cfg.enabled && this.phase !== 'lockout') {
      this.phase = 'idle';
      this.remainingSec = 0;
    }
    this.countdownSec = this.rollInterval();
  }

  public reset(): void {
    this.phase = 'idle';
    this.inactivitySec = 0;
    this.remainingSec = 0;
    this.buzzerPulseTimer = 0;
    this.countdownSec = this.rollInterval();
  }

  public forceTrigger(windowSec?: number): boolean {
    if (this.phase === 'lamp' || this.phase === 'buzzer') return false;
    const total = Math.max(4, windowSec ?? (this.cfg.lampDurationSec + this.cfg.buzzerDurationSec));
    this.phase = 'lamp';
    this.remainingSec = total;
    this.buzzerPulseTimer = 0;
    return true;
  }

  public clearLockout(): void {
    if (this.phase === 'lockout') {
      this.phase = 'idle';
      this.inactivitySec = 0;
      this.remainingSec = 0;
      this.countdownSec = this.rollInterval();
    }
  }

  public step(speedKmh: number, doorsOpen: boolean, ackPressed: boolean, leverChanged: boolean, dtSec: number): ICaShpStepResult {
    if (!this.cfg.enabled) {
      return { alertedNow: false, buzzerStartedNow: false, buzzerPulseNow: false, acknowledgedNow: false, timedOutNow: false };
    }
    if (this.phase === 'lockout') {
      return { alertedNow: false, buzzerStartedNow: false, buzzerPulseNow: false, acknowledgedNow: false, timedOutNow: false };
    }
    if (this.phase === 'lamp' || this.phase === 'buzzer') {
      return this.stepActiveAlert(ackPressed, dtSec);
    }
    return this.stepIdleCountdown(speedKmh, doorsOpen, leverChanged, dtSec);
  }

  public getState(): ICzuwakState {
    const maxWindowSec = this.cfg.lampDurationSec + this.cfg.buzzerDurationSec;
    return {
      active: this.phase === 'lamp' || this.phase === 'buzzer',
      remainingSec: this.remainingSec,
      maxWindowSec,
      phase: this.phase,
      enabled: this.cfg.enabled,
      buzzerActive: this.phase === 'buzzer',
      tcmsResetRequired: this.phase === 'lockout',
      inactivitySec: Number(this.inactivitySec.toFixed(1)),
      lampDurationSec: this.cfg.lampDurationSec,
      buzzerDurationSec: this.cfg.buzzerDurationSec,
    };
  }

  private stepIdleCountdown(speedKmh: number, doorsOpen: boolean, leverChanged: boolean, dtSec: number): ICaShpStepResult {
    const idle: ICaShpStepResult = { alertedNow: false, buzzerStartedNow: false, buzzerPulseNow: false, acknowledgedNow: false, timedOutNow: false };
    if (leverChanged) {
      this.inactivitySec = 0;
      this.countdownSec = this.rollInterval();
      return idle;
    }
    if (!doorsOpen && speedKmh >= this.cfg.activeSpeedKmh) {
      this.inactivitySec += dtSec;
      this.countdownSec -= dtSec;
      if (this.countdownSec <= 0) {
        this.phase = 'lamp';
        this.remainingSec = this.cfg.lampDurationSec + this.cfg.buzzerDurationSec;
        this.buzzerPulseTimer = 0;
        return { ...idle, alertedNow: true };
      }
    }
    return idle;
  }

  private stepActiveAlert(ackPressed: boolean, dtSec: number): ICaShpStepResult {
    const base: ICaShpStepResult = { alertedNow: false, buzzerStartedNow: false, buzzerPulseNow: false, acknowledgedNow: false, timedOutNow: false };
    if (ackPressed) {
      this.phase = 'idle';
      this.inactivitySec = 0;
      this.remainingSec = 0;
      this.countdownSec = this.rollInterval();
      return { ...base, acknowledgedNow: true };
    }
    const prevPhase = this.phase;
    this.remainingSec = Math.max(0, this.remainingSec - dtSec);
    if (this.remainingSec <= 0) {
      this.phase = 'lockout';
      this.inactivitySec = 0;
      return { ...base, timedOutNow: true };
    }
    const inBuzzerZone = this.remainingSec <= this.cfg.buzzerDurationSec;
    if (inBuzzerZone) this.phase = 'buzzer';
    const buzzerStartedNow = prevPhase === 'lamp' && this.phase === 'buzzer';
    let buzzerPulseNow = buzzerStartedNow;
    if (this.phase === 'buzzer') {
      this.buzzerPulseTimer += dtSec;
      if (this.buzzerPulseTimer >= BUZZER_PULSE_INTERVAL_SEC) {
        this.buzzerPulseTimer -= BUZZER_PULSE_INTERVAL_SEC;
        buzzerPulseNow = true;
      }
    }
    return { ...base, buzzerStartedNow, buzzerPulseNow };
  }

  private rollInterval(): number {
    return this.cfg.minIntervalSec + this.rng() * Math.max(0, this.cfg.maxIntervalSec - this.cfg.minIntervalSec);
  }
}

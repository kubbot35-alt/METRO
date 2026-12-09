export interface IAiWatchdogInput {
  readonly active: boolean;
  readonly speedKmh: number;
  readonly isDwelling: boolean;
  readonly isPlayerControlled: boolean;
  readonly isManuallyHeld: boolean;
  readonly distanceToPlayerM: number;
  readonly dtSec: number;
}

export interface IAiWatchdogConfig {
  readonly stallSpeedThresholdKmh: number;
  readonly recoveryTimeoutSec: number;
  readonly minSafeDistanceFromPlayerM: number;
}

export interface IAiDeadlockWatchdog {
  step(id: string, input: IAiWatchdogInput): boolean;
  clear(id: string): void;
  reset(): void;
  getStuckDurationSec(id: string): number;
}

const DEFAULT_WATCHDOG_CONFIG: IAiWatchdogConfig = {
  stallSpeedThresholdKmh: 0.6,
  recoveryTimeoutSec: 16,
  minSafeDistanceFromPlayerM: 90,
};

export class AiDeadlockWatchdog implements IAiDeadlockWatchdog {
  private readonly config: IAiWatchdogConfig;
  private readonly stuckTimers = new Map<string, number>();

  public constructor(config: Partial<IAiWatchdogConfig> = {}) {
    this.config = { ...DEFAULT_WATCHDOG_CONFIG, ...config };
  }

  public step(id: string, input: IAiWatchdogInput): boolean {
    if (this.shouldResetTimer(input)) {
      this.stuckTimers.delete(id);
      return false;
    }
    const safeDt = Math.max(0, Math.min(input.dtSec, 0.5));
    const nextSec = (this.stuckTimers.get(id) ?? 0) + safeDt;
    if (nextSec >= this.config.recoveryTimeoutSec) {
      this.stuckTimers.delete(id);
      return true;
    }
    this.stuckTimers.set(id, nextSec);
    return false;
  }

  public clear(id: string): void {
    this.stuckTimers.delete(id);
  }

  public reset(): void {
    this.stuckTimers.clear();
  }

  public getStuckDurationSec(id: string): number {
    return this.stuckTimers.get(id) ?? 0;
  }

  private shouldResetTimer(input: IAiWatchdogInput): boolean {
    if (!input.active || input.isDwelling || input.isPlayerControlled || input.isManuallyHeld) {
      return true;
    }
    if (Math.abs(input.speedKmh) >= this.config.stallSpeedThresholdKmh) {
      return true;
    }
    if (input.distanceToPlayerM < this.config.minSafeDistanceFromPlayerM) {
      return true;
    }
    return false;
  }
}

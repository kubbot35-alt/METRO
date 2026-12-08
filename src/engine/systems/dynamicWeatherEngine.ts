import type { DynamicWeatherStageId, WeatherModeId } from '../types/systemTypes';

export interface IDynamicWeatherStepOutput {
  readonly dynamicStage: DynamicWeatherStageId;
  readonly wetness: number;
  readonly rainFactor: number;
  readonly snowFactor: number;
  readonly lightningFlashIntensity: number;
  readonly thunderCountdownSec: number;
  readonly thunderRumbleTriggered: boolean;
}

const STAGE_SEQUENCE: readonly DynamicWeatherStageId[] = [
  'clear_sky',
  'gathering_clouds',
  'thunderstorm',
  'clearing',
];

const STAGE_DURATIONS_SEC: Readonly<Record<DynamicWeatherStageId, number>> = {
  clear_sky: 24,
  gathering_clouds: 20,
  thunderstorm: 38,
  clearing: 26,
  snow_squall: 34,
};

const WETNESS_ACCUMULATION_PER_SEC = 0.095;
const WETNESS_DRYING_PER_SEC = 0.038;

export class DynamicWeatherEngine {
  private stageIdx = 0;
  private stageElapsedSec = 0;
  private wetness = 0;
  private nextLightningSec = 7.5;
  private flashPhaseSec = -1;
  private thunderCountdownSec = 0;

  public reset(mode: WeatherModeId): void {
    this.stageIdx = 0;
    this.stageElapsedSec = 0;
    this.wetness = mode === 'rain' || mode === 'snow' ? 1.0 : 0.0;
    this.nextLightningSec = 7.5;
    this.flashPhaseSec = -1;
    this.thunderCountdownSec = 0;
  }

  public setWetness(val: number): void {
    this.wetness = Math.max(0, Math.min(1, val));
  }

  public getWetness(): number {
    return this.wetness;
  }

  public step(mode: WeatherModeId, dtSec: number): IDynamicWeatherStepOutput {
    if (mode !== 'dynamic') {
      return this.stepStaticMode(mode, dtSec);
    }
    this.advanceStageTimer(dtSec);
    const dynamicStage = STAGE_SEQUENCE[this.stageIdx] ?? 'clear_sky';
    const rainFactor = this.computeDynamicRainFactor(dynamicStage);
    this.updateWetness(rainFactor > 0.12, rainFactor, dtSec);
    const { flashIntensity, thunderTriggered } = this.updateLightningAndThunder(dynamicStage, dtSec);
    return {
      dynamicStage,
      wetness: Number(this.wetness.toFixed(3)),
      rainFactor: Number(rainFactor.toFixed(3)),
      snowFactor: 0,
      lightningFlashIntensity: Number(flashIntensity.toFixed(3)),
      thunderCountdownSec: Number(Math.max(0, this.thunderCountdownSec).toFixed(2)),
      thunderRumbleTriggered: thunderTriggered,
    };
  }

  private stepStaticMode(mode: WeatherModeId, dtSec: number): IDynamicWeatherStepOutput {
    const isPrecip = mode === 'rain' || mode === 'snow';
    this.updateWetness(isPrecip, isPrecip ? 1.0 : 0, dtSec);
    const stage: DynamicWeatherStageId =
      mode === 'rain' ? 'thunderstorm' : mode === 'snow' ? 'snow_squall' : 'clear_sky';
    return {
      dynamicStage: stage,
      wetness: Number(this.wetness.toFixed(3)),
      rainFactor: mode === 'rain' ? 1 : 0,
      snowFactor: mode === 'snow' ? 1 : 0,
      lightningFlashIntensity: 0,
      thunderCountdownSec: 0,
      thunderRumbleTriggered: false,
    };
  }

  private advanceStageTimer(dtSec: number): void {
    this.stageElapsedSec += dtSec;
    const currentStage = STAGE_SEQUENCE[this.stageIdx] ?? 'clear_sky';
    const limit = STAGE_DURATIONS_SEC[currentStage];
    if (this.stageElapsedSec >= limit) {
      this.stageElapsedSec = 0;
      this.stageIdx = (this.stageIdx + 1) % STAGE_SEQUENCE.length;
      if (STAGE_SEQUENCE[this.stageIdx] === 'thunderstorm') {
        this.nextLightningSec = 4.0;
      }
    }
  }

  private computeDynamicRainFactor(stage: DynamicWeatherStageId): number {
    const dur = STAGE_DURATIONS_SEC[stage];
    const progress = Math.max(0, Math.min(1, this.stageElapsedSec / dur));
    if (stage === 'clear_sky') return 0;
    if (stage === 'gathering_clouds') return Math.max(0, (progress - 0.45) * 1.1);
    if (stage === 'thunderstorm') return Math.min(1, 0.65 + Math.sin(progress * Math.PI) * 0.35);
    if (stage === 'clearing') return Math.max(0, 0.45 * (1 - progress * 1.35));
    return 0;
  }

  private updateWetness(isPrecipitating: boolean, intensity: number, dtSec: number): void {
    if (isPrecipitating) {
      const rate = WETNESS_ACCUMULATION_PER_SEC * Math.max(0.35, intensity);
      this.wetness = Math.min(1, this.wetness + dtSec * rate);
    } else {
      this.wetness = Math.max(0, this.wetness - dtSec * WETNESS_DRYING_PER_SEC);
    }
  }

  private updateLightningAndThunder(
    stage: DynamicWeatherStageId,
    dtSec: number,
  ): { flashIntensity: number; thunderTriggered: boolean } {
    let thunderTriggered = false;
    if (this.thunderCountdownSec > 0) {
      this.thunderCountdownSec -= dtSec;
      if (this.thunderCountdownSec <= 0) {
        this.thunderCountdownSec = 0;
        thunderTriggered = true;
      }
    }
    if (stage !== 'thunderstorm') {
      this.flashPhaseSec = -1;
      return { flashIntensity: 0, thunderTriggered };
    }
    this.nextLightningSec -= dtSec;
    if (this.nextLightningSec <= 0) {
      this.flashPhaseSec = 0;
      this.nextLightningSec = 22.0 + ((this.stageElapsedSec * 7.3) % 11.0);
      this.thunderCountdownSec = 1.8 + ((this.stageElapsedSec * 3.1) % 1.9);
    }
    if (this.flashPhaseSec >= 0) {
      this.flashPhaseSec += dtSec;
      const t = this.flashPhaseSec;
      if (t > 0.44) {
        this.flashPhaseSec = -1;
        return { flashIntensity: 0, thunderTriggered };
      }
      const pulse1 = t < 0.14 ? Math.sin((t / 0.14) * Math.PI) : 0;
      const pulse2 = t >= 0.18 && t < 0.38 ? Math.sin(((t - 0.18) / 0.2) * Math.PI) * 0.78 : 0;
      return { flashIntensity: Math.max(pulse1, pulse2), thunderTriggered };
    }
    return { flashIntensity: 0, thunderTriggered };
  }
}

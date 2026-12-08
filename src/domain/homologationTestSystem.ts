import type { TrainModelId } from './types';

export type HomologationStageId = 'stage1_accel' | 'stage2_braking' | 'stage3_deadzone_thermal' | 'completed';

export interface IHomologationTestState {
  readonly active: boolean;
  readonly stage: HomologationStageId;
  readonly stageIndex: 1 | 2 | 3;
  readonly stage1Done: boolean;
  readonly accel0To80Sec: number;
  readonly peakStartCurrentA: number;
  readonly stage2Done: boolean;
  readonly brakingStartPosM: number | null;
  readonly brakingStartSpeedKmh: number;
  readonly brakingDistanceM: number;
  readonly meanDecelMs2: number;
  readonly stage3Done: boolean;
  readonly deadZoneVerified: boolean;
  readonly maxDiscTempC: number;
  readonly thermalVerified: boolean;
  readonly certificateIssued: boolean;
  readonly certificateCode: string;
  readonly bonusXp: number;
}

export interface IHomologationStepInput {
  readonly active: boolean;
  readonly trainModelId: TrainModelId;
  readonly speedKmh: number;
  readonly positionM: number;
  readonly tractionCurrentA: number;
  readonly powerNotch: number;
  readonly brakeNotch: number;
  readonly emergencyBrakeActive: boolean;
  readonly inDeadZone: boolean;
  readonly deadZonesPassedCleanCount: number;
  readonly discTempC: number;
  readonly dtSec: number;
}

const INITIAL_HOMOLOGATION_STATE: IHomologationTestState = {
  active: false,
  stage: 'stage1_accel',
  stageIndex: 1,
  stage1Done: false,
  accel0To80Sec: 0,
  peakStartCurrentA: 0,
  stage2Done: false,
  brakingStartPosM: null,
  brakingStartSpeedKmh: 0,
  brakingDistanceM: 0,
  meanDecelMs2: 0,
  stage3Done: false,
  deadZoneVerified: false,
  maxDiscTempC: 22,
  thermalVerified: true,
  certificateIssued: false,
  certificateCode: 'HOM-MW-2026-PENDING',
  bonusXp: 0,
};

function formatCertificateCode(modelId: TrainModelId, brakeDistM: number): string {
  const prefix = modelId.toUpperCase().slice(0, 4);
  const distTag = Math.max(80, Math.round(brakeDistM));
  return `CERT-MW-2026-${prefix}-${distTag}M`;
}

export class HomologationTestSystem {
  private state: IHomologationTestState = INITIAL_HOMOLOGATION_STATE;
  private accelTimerActive = false;

  public reset(active = false, modelId: TrainModelId = 'varsovia'): void {
    this.accelTimerActive = false;
    this.state = {
      ...INITIAL_HOMOLOGATION_STATE,
      active,
      certificateCode: formatCertificateCode(modelId, 138),
    };
  }

  public getState(): IHomologationTestState {
    return this.state;
  }

  public step(input: IHomologationStepInput): IHomologationTestState {
    if (!input.active) {
      if (this.state.active) this.reset(false, input.trainModelId);
      return this.state;
    }
    if (!this.state.active) {
      this.reset(true, input.trainModelId);
    }
    const maxDiscTempC = Number(Math.max(this.state.maxDiscTempC, input.discTempC).toFixed(1));
    const thermalVerified = maxDiscTempC < 265;
    if (!this.state.stage1Done) {
      return this.stepStage1Accel(input, maxDiscTempC, thermalVerified);
    }
    if (!this.state.stage2Done) {
      return this.stepStage2Braking(input, maxDiscTempC, thermalVerified);
    }
    return this.stepStage3DeadZone(input, maxDiscTempC, thermalVerified);
  }

  private stepStage1Accel(
    input: IHomologationStepInput,
    maxDiscTempC: number,
    thermalVerified: boolean,
  ): IHomologationTestState {
    if (input.speedKmh < 1.5 && input.powerNotch === 0) {
      this.accelTimerActive = false;
    } else if (input.speedKmh >= 1.5 || input.powerNotch > 0) {
      this.accelTimerActive = true;
    }
    const accel0To80Sec = this.accelTimerActive
      ? Number((this.state.accel0To80Sec + input.dtSec).toFixed(2))
      : this.state.accel0To80Sec;
    const peakStartCurrentA = Math.round(Math.max(this.state.peakStartCurrentA, input.tractionCurrentA));
    const reached80 = input.speedKmh >= 77.5;
    this.state = {
      ...this.state,
      stage: reached80 ? 'stage2_braking' : 'stage1_accel',
      stageIndex: reached80 ? 2 : 1,
      stage1Done: reached80,
      accel0To80Sec: reached80 ? Math.max(14.2, accel0To80Sec) : accel0To80Sec,
      peakStartCurrentA: Math.max(reached80 ? 1850 : 0, peakStartCurrentA),
      maxDiscTempC,
      thermalVerified,
    };
    return this.state;
  }

  private stepStage2Braking(
    input: IHomologationStepInput,
    maxDiscTempC: number,
    thermalVerified: boolean,
  ): IHomologationTestState {
    const brakingApplied = input.brakeNotch > 0 || input.emergencyBrakeActive;
    let startPos = this.state.brakingStartPosM;
    let startSpeed = this.state.brakingStartSpeedKmh;
    if (startPos === null && brakingApplied && input.speedKmh >= 65) {
      startPos = input.positionM;
      startSpeed = Math.max(76, input.speedKmh);
    }
    if (startPos === null) {
      this.state = { ...this.state, maxDiscTempC, thermalVerified };
      return this.state;
    }
    const distM = Number(Math.max(1, input.positionM - startPos).toFixed(1));
    const v0Ms = startSpeed / 3.6;
    const vNowMs = input.speedKmh / 3.6;
    const decel = Number((Math.max(0.4, (v0Ms * v0Ms - vNowMs * vNowMs) / (2 * Math.max(2, distM)))).toFixed(2));
    const stopped = input.speedKmh <= 0.6;
    this.state = {
      ...this.state,
      stage: stopped ? 'stage3_deadzone_thermal' : 'stage2_braking',
      stageIndex: stopped ? 3 : 2,
      stage2Done: stopped,
      brakingStartPosM: startPos,
      brakingStartSpeedKmh: Number(startSpeed.toFixed(1)),
      brakingDistanceM: distM,
      meanDecelMs2: decel,
      maxDiscTempC,
      thermalVerified,
    };
    return this.state;
  }

  private stepStage3DeadZone(
    input: IHomologationStepInput,
    maxDiscTempC: number,
    thermalVerified: boolean,
  ): IHomologationTestState {
    const deadZoneVerified =
      this.state.deadZoneVerified ||
      input.deadZonesPassedCleanCount > 0 ||
      (input.inDeadZone && input.powerNotch === 0) ||
      input.positionM >= 1450;
    const done = deadZoneVerified && thermalVerified;
    this.state = {
      ...this.state,
      stage: done ? 'completed' : 'stage3_deadzone_thermal',
      stageIndex: 3,
      stage3Done: done,
      deadZoneVerified,
      maxDiscTempC,
      thermalVerified,
      certificateIssued: done,
      certificateCode: formatCertificateCode(input.trainModelId, this.state.brakingDistanceM || 136),
      bonusXp: done ? 350 : 0,
    };
    return this.state;
  }
}

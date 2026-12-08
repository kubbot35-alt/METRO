import type { ITurnaroundProcedureState, TurnaroundProcedureStepId } from '../types/systemTypes';

export const WALK_AROUND_CAB_SWITCH_BONUS_PTS = 50;
export const RADIO_TURNAROUND_READY_BONUS_PTS = 20;

export class TurnaroundProcedureSystem {
  private leverNeutral = false;
  private parkingBrakeApplied = false;
  private deskDeactivated = false;
  private movedToOppositeCab = false;
  private walkAroundBonusEarned = false;
  private oppositeDeskActivated = false;
  private markerLightsConfigured = false;
  private sipDirectionReversed = false;
  private radioDepartureReported = false;

  public reset(): void {
    this.leverNeutral = false;
    this.parkingBrakeApplied = false;
    this.deskDeactivated = false;
    this.movedToOppositeCab = false;
    this.walkAroundBonusEarned = false;
    this.oppositeDeskActivated = false;
    this.markerLightsConfigured = false;
    this.sipDirectionReversed = false;
    this.radioDepartureReported = false;
  }

  public syncKinematicsContext(leverTarget: number, speedKmh: number): void {
    this.leverNeutral = Math.abs(leverTarget) <= 0.08 && speedKmh <= 0.35;
  }

  public applyParkingBrake(): boolean {
    if (this.parkingBrakeApplied) return false;
    this.parkingBrakeApplied = true;
    return true;
  }

  public deactivateActiveDesk(): boolean {
    if (!this.leverNeutral || !this.parkingBrakeApplied || this.deskDeactivated) {
      return false;
    }
    this.deskDeactivated = true;
    return true;
  }

  public moveToOppositeCab(viaWalkAround: boolean): boolean {
    if (!this.isStep1Complete() || this.movedToOppositeCab) {
      return false;
    }
    this.movedToOppositeCab = true;
    this.walkAroundBonusEarned = viaWalkAround;
    return true;
  }

  public activateOppositeDesk(): boolean {
    if (!this.movedToOppositeCab || this.oppositeDeskActivated) {
      return false;
    }
    this.oppositeDeskActivated = true;
    return true;
  }

  public configureMarkerLights(): boolean {
    if (!this.oppositeDeskActivated || this.markerLightsConfigured) {
      return false;
    }
    this.markerLightsConfigured = true;
    return true;
  }

  public reverseSipDirection(): boolean {
    if (!this.oppositeDeskActivated || this.sipDirectionReversed) {
      return false;
    }
    this.sipDirectionReversed = true;
    return true;
  }

  public markRadioDepartureReported(): boolean {
    if (!this.movedToOppositeCab || this.radioDepartureReported) {
      return false;
    }
    this.radioDepartureReported = true;
    return true;
  }

  public forceCompleteAllSteps(): void {
    this.leverNeutral = true;
    this.parkingBrakeApplied = true;
    this.deskDeactivated = true;
    this.movedToOppositeCab = true;
    this.oppositeDeskActivated = true;
    this.markerLightsConfigured = true;
    this.sipDirectionReversed = true;
  }

  public isStep1Complete(): boolean {
    return this.leverNeutral && this.parkingBrakeApplied && this.deskDeactivated;
  }

  public isStep2Complete(): boolean {
    return this.isStep1Complete() && this.movedToOppositeCab;
  }

  public isStep3Complete(): boolean {
    return this.isStep2Complete()
      && this.oppositeDeskActivated
      && this.markerLightsConfigured
      && this.sipDirectionReversed;
  }

  public resolveActiveStep(): TurnaroundProcedureStepId {
    if (!this.isStep1Complete()) return 'secure_active_cab';
    if (!this.isStep2Complete()) return 'move_to_opposite_cab';
    if (!this.isStep3Complete()) return 'activate_opposite_cab';
    return 'completed';
  }

  public getState(): ITurnaroundProcedureState {
    const step1Complete = this.isStep1Complete();
    const step2Complete = this.isStep2Complete();
    const step3Complete = this.isStep3Complete();
    return {
      activeStep: this.resolveActiveStep(),
      leverNeutral: this.leverNeutral,
      parkingBrakeApplied: this.parkingBrakeApplied,
      deskDeactivated: this.deskDeactivated,
      step1Complete,
      movedToOppositeCab: this.movedToOppositeCab,
      walkAroundBonusEarned: this.walkAroundBonusEarned,
      step2Complete,
      oppositeDeskActivated: this.oppositeDeskActivated,
      markerLightsConfigured: this.markerLightsConfigured,
      sipDirectionReversed: this.sipDirectionReversed,
      radioDepartureReported: this.radioDepartureReported,
      step3Complete,
    };
  }
}

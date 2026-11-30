import {
  getCabRadioActionSpec,
  type CabRadioActionId,
  type CabRadioChannelId,
  type ICabRadioActionSpec,
  type ICabRadioState,
  type ICabRadioTransmission,
} from './cabRadioCatalog';

export interface ICabRadioTransmitResult {
  readonly accepted: boolean;
  readonly spec: ICabRadioActionSpec;
  readonly acknowledgeActiveDispatch: boolean;
  readonly paAnnouncementId: ICabRadioActionSpec['paAnnouncementId'] | null;
  readonly bonusPoints: number;
  readonly feedbackPl: string;
}

export interface ICabRadioController {
  reset(defaultChannel?: CabRadioChannelId): void;
  setChannel(channel: CabRadioChannelId): boolean;
  transmit(actionId: CabRadioActionId, hasActiveDispatch: boolean): ICabRadioTransmitResult;
  step(dtSec: number, waitingAtRedS1: boolean): void;
  getState(): ICabRadioState;
}

const COMFORT_SHIELD_DURATION_SEC = 45;
const TX_DISPLAY_DURATION_SEC = 6.0;

export class CabRadioSystem implements ICabRadioController {
  private activeChannel: CabRadioChannelId = 1;
  private lastTransmission: ICabRadioTransmission | null = null;
  private nextTxId = 1;
  private transmissionCount = 0;
  private departureClearanceGranted = false;
  private washReported = false;
  private depotReturnReported = false;
  private comfortShieldRemainingSec = 0;
  private squelchPulseId = 0;

  public reset(defaultChannel: CabRadioChannelId = 1): void {
    this.activeChannel = defaultChannel;
    this.lastTransmission = null;
    this.transmissionCount = 0;
    this.departureClearanceGranted = false;
    this.washReported = false;
    this.depotReturnReported = false;
    this.comfortShieldRemainingSec = 0;
  }

  public setChannel(channel: CabRadioChannelId): boolean {
    if (this.activeChannel === channel) return false;
    this.activeChannel = channel;
    this.squelchPulseId += 1;
    return true;
  }

  public transmit(actionId: CabRadioActionId, hasActiveDispatch: boolean): ICabRadioTransmitResult {
    const spec = getCabRadioActionSpec(actionId);
    this.activeChannel = spec.channel;
    this.squelchPulseId += 1;
    this.transmissionCount += 1;
    const txId = this.nextTxId;
    this.nextTxId += 1;
    this.lastTransmission = {
      id: txId, channel: spec.channel, actionId: spec.id,
      txPl: spec.txTextPl, txEn: spec.txTextEn,
      replyPl: spec.replyPl, replyEn: spec.replyEn,
      remainingSec: TX_DISPLAY_DURATION_SEC,
    };
    return this.applyActionEffect(spec, hasActiveDispatch);
  }

  public step(dtSec: number, waitingAtRedS1: boolean): void {
    const dt = Math.max(0, dtSec);
    if (this.lastTransmission) {
      const rem = this.lastTransmission.remainingSec - dt;
      this.lastTransmission = rem <= 0 ? null : { ...this.lastTransmission, remainingSec: rem };
    }
    if (this.comfortShieldRemainingSec > 0) {
      const drainRate = waitingAtRedS1 ? 0.5 : 1.0;
      this.comfortShieldRemainingSec = Math.max(0, this.comfortShieldRemainingSec - dt * drainRate);
    }
  }

  public getState(): ICabRadioState {
    return {
      activeChannel: this.activeChannel,
      lastTransmission: this.lastTransmission,
      transmissionCount: this.transmissionCount,
      departureClearanceGranted: this.departureClearanceGranted,
      washReported: this.washReported,
      depotReturnReported: this.depotReturnReported,
      comfortDecayShieldActive: this.comfortShieldRemainingSec > 0,
      comfortDecayShieldRemainingSec: Number(this.comfortShieldRemainingSec.toFixed(1)),
      squelchPulseId: this.squelchPulseId,
    };
  }

  private applyActionEffect(spec: ICabRadioActionSpec, hasActiveDispatch: boolean): ICabRadioTransmitResult {
    let bonusPoints = 0;
    let ackDispatch = false;
    if (spec.id === 'ch1_request_departure' || spec.id === 'ch2_request_departure') {
      if (!this.departureClearanceGranted) bonusPoints = 15;
      this.departureClearanceGranted = true;
    } else if (spec.id === 'ch1_confirm_dispatch' || spec.id === 'ch2_confirm_dispatch') {
      ackDispatch = hasActiveDispatch;
    } else if (spec.id === 'ch3_report_wash') {
      if (!this.washReported) bonusPoints = 15;
      this.washReported = true;
    } else if (spec.id === 'ch3_report_depot_return') {
      if (!this.depotReturnReported) bonusPoints = 15;
      this.depotReturnReported = true;
    } else if (spec.id === 'ch4_pa_technical_stop') {
      this.comfortShieldRemainingSec = COMFORT_SHIELD_DURATION_SEC;
    }
    return {
      accepted: true,
      spec,
      acknowledgeActiveDispatch: ackDispatch,
      paAnnouncementId: spec.paAnnouncementId ?? null,
      bonusPoints,
      feedbackPl: spec.replyPl,
    };
  }
}

import { DOOR_CLOSING_WARNING_SEC } from '../../domain/metroAnimationsMath';
import type { DoorSide } from '../../domain/types';

export interface IDoorCloseSequenceOutput {
  readonly effectiveOpenSide: DoorSide | null;
  readonly warningSide: DoorSide | null;
  readonly warningRemainingSec: number;
  readonly isClosingWarningActive: boolean;
}

export class DoorCloseWarningSequence {
  private lastRequestedSide: DoorSide | null = null;
  private closingSide: DoorSide | null = null;
  private warningRemainingSec = 0;

  public reset(): void {
    this.lastRequestedSide = null;
    this.closingSide = null;
    this.warningRemainingSec = 0;
  }

  public step(
    requestedOpenSide: DoorSide | null,
    speedKmh: number,
    dtSec: number,
  ): IDoorCloseSequenceOutput {
    const dt = Math.max(0, Math.min(dtSec, 0.1));
    if (requestedOpenSide !== null) {
      this.lastRequestedSide = requestedOpenSide;
      this.closingSide = null;
      this.warningRemainingSec = 0;
      return {
        effectiveOpenSide: requestedOpenSide,
        warningSide: null,
        warningRemainingSec: 0,
        isClosingWarningActive: false,
      };
    }

    if (this.lastRequestedSide !== null) {
      this.closingSide = this.lastRequestedSide;
      this.warningRemainingSec = speedKmh > 2.5 ? 0 : DOOR_CLOSING_WARNING_SEC;
      this.lastRequestedSide = null;
    }

    if (this.warningRemainingSec > 0) {
      const rate = speedKmh > 1.5 ? 5.0 : 1.0;
      this.warningRemainingSec = Math.max(0, this.warningRemainingSec - dt * rate);
      if (this.warningRemainingSec > 0) {
        return {
          effectiveOpenSide: this.closingSide,
          warningSide: this.closingSide,
          warningRemainingSec: this.warningRemainingSec,
          isClosingWarningActive: true,
        };
      }
    }

    return {
      effectiveOpenSide: null,
      warningSide: this.closingSide,
      warningRemainingSec: 0,
      isClosingWarningActive: false,
    };
  }
}

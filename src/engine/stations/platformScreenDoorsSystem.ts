import type { DoorState, MetroLineId } from '../types/stationTypes';

export const PSD_W4_PRECISION_TOLERANCE_M = 1.0;
const PSD_DOOR_SPEED_PER_SEC = 1.15;

export type PsdDoorStatus = 'closed' | 'opening' | 'open' | 'closing' | 'alignment_fault';
export type PsdLedColor = 'red' | 'green' | 'amber_blink';

export interface IPsdState {
  readonly equippedOnLine: boolean;
  readonly status: PsdDoorStatus;
  readonly openProgress01: number;
  readonly ledColor: PsdLedColor;
  readonly w4OffsetM: number;
  readonly withinW4Window: boolean;
  readonly alignmentFaultActive: boolean;
  readonly warningTextPl: string | null;
  readonly warningTextEn: string | null;
}

export interface IPsdStepContext {
  readonly lineId: MetroLineId;
  readonly stationName: string;
  readonly inStopZone: boolean;
  readonly distanceToTargetM: number;
  readonly speedKmh: number;
  readonly trainDoorState: DoorState;
  readonly dtSec: number;
}

const M3_PSD_STATION_NAMES = new Set<string>([
  'stadion narodowy',
  'dworzec wschodni',
  'mińska',
  'rondo wiatraczna',
  'ostrobramska',
  'jana nowaka-jeziorańskiego',
  'gocław',
]);

export function isStationEquippedWithPsd(lineId: MetroLineId, stationName?: string): boolean {
  const normLine = lineId.toUpperCase();
  if (normLine === 'M3') return true;
  if ((normLine.includes('M3') || normLine === 'MUSEUM_NIGHT') && stationName) {
    const normStation = stationName.trim().toLowerCase();
    if (normLine === 'MUSEUM_NIGHT' && normStation === 'stadion narodowy') {
      return false;
    }
    return M3_PSD_STATION_NAMES.has(normStation);
  }
  return false;
}

export function canOpenDoorsWithPsd(
  lineId: MetroLineId,
  stationName: string,
  distanceToTargetM: number,
): { readonly allowed: boolean; readonly offsetM: number } {
  const offsetM = Number(distanceToTargetM.toFixed(2));
  if (!isStationEquippedWithPsd(lineId, stationName)) {
    return { allowed: true, offsetM };
  }
  return {
    allowed: Math.abs(distanceToTargetM) <= PSD_W4_PRECISION_TOLERANCE_M,
    offsetM,
  };
}

function formatAlignmentWarning(offsetM: number): { readonly pl: string; readonly en: string } {
  const dirPl = offsetM > 0 ? `podjedź o ${Math.abs(offsetM).toFixed(1)} m` : `cofnij o ${Math.abs(offsetM).toFixed(1)} m`;
  const dirEn = offsetM > 0 ? `pull forward ${Math.abs(offsetM).toFixed(1)} m` : `reverse ${Math.abs(offsetM).toFixed(1)} m`;
  return {
    pl: `Błąd pozycjonowania PSD — ${dirPl} (wymagane ±1.0 m od W4)`,
    en: `PSD Alignment Fault — ${dirEn} (required ±1.0 m of W4)`,
  };
}

export interface IPlatformScreenDoorsSystem {
  reset(lineId?: MetroLineId): void;
  notifyFailedDoorOpenAttempt(): void;
  step(ctx: IPsdStepContext): IPsdState;
  getState(): IPsdState;
}

export class PlatformScreenDoorsSystem implements IPlatformScreenDoorsSystem {
  private openProgress01 = 0;
  private manualAlignmentAttemptFault = false;
  private state: IPsdState = this.buildDefaultState(false);

  public reset(lineId: MetroLineId = 'M1'): void {
    this.openProgress01 = 0;
    this.manualAlignmentAttemptFault = false;
    this.state = this.buildDefaultState(isStationEquippedWithPsd(lineId));
  }

  public notifyFailedDoorOpenAttempt(): void {
    this.manualAlignmentAttemptFault = true;
  }

  public step(ctx: IPsdStepContext): IPsdState {
    const equipped = isStationEquippedWithPsd(ctx.lineId, ctx.stationName);
    if (!equipped) {
      this.openProgress01 = 0;
      this.manualAlignmentAttemptFault = false;
      this.state = this.buildDefaultState(false);
      return this.state;
    }
    const dt = Math.max(0, Math.min(0.1, ctx.dtSec));
    const offsetM = Number(ctx.distanceToTargetM.toFixed(2));
    const withinW4 = ctx.inStopZone && Math.abs(ctx.distanceToTargetM) <= PSD_W4_PRECISION_TOLERANCE_M;
    const stoppedInZone = ctx.inStopZone && ctx.speedKmh <= 0.45;
    if (!ctx.inStopZone || withinW4 || ctx.speedKmh > 2.5) {
      this.manualAlignmentAttemptFault = false;
    }
    const targetOpen = ctx.trainDoorState === 'open' && withinW4 ? 1 : 0;
    if (this.openProgress01 < targetOpen) {
      this.openProgress01 = Math.min(1, this.openProgress01 + dt * PSD_DOOR_SPEED_PER_SEC);
    } else if (this.openProgress01 > targetOpen) {
      this.openProgress01 = Math.max(0, this.openProgress01 - dt * PSD_DOOR_SPEED_PER_SEC);
    }
    const faultActive = (stoppedInZone && !withinW4) || this.manualAlignmentAttemptFault;
    const status = this.resolveStatus(targetOpen, faultActive);
    const ledColor: PsdLedColor =
      status === 'open' ? 'green' : status === 'opening' || status === 'closing' || faultActive ? 'amber_blink' : 'red';
    const warn = faultActive ? formatAlignmentWarning(offsetM) : null;
    this.state = {
      equippedOnLine: true,
      status,
      openProgress01: Number(this.openProgress01.toFixed(3)),
      ledColor,
      w4OffsetM: offsetM,
      withinW4Window: withinW4,
      alignmentFaultActive: faultActive,
      warningTextPl: warn?.pl ?? null,
      warningTextEn: warn?.en ?? null,
    };
    return this.state;
  }

  public getState(): IPsdState {
    return this.state;
  }

  private resolveStatus(targetOpen: number, faultActive: boolean): PsdDoorStatus {
    if (faultActive && this.openProgress01 <= 0.02) return 'alignment_fault';
    if (targetOpen === 1 && this.openProgress01 >= 0.98) return 'open';
    if (targetOpen === 1) return 'opening';
    if (this.openProgress01 > 0.02) return 'closing';
    return 'closed';
  }

  private buildDefaultState(equippedOnLine: boolean): IPsdState {
    return {
      equippedOnLine,
      status: 'closed',
      openProgress01: 0,
      ledColor: 'red',
      w4OffsetM: 0,
      withinW4Window: false,
      alignmentFaultActive: false,
      warningTextPl: null,
      warningTextEn: null,
    };
  }
}

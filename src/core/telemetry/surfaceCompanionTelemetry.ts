import type { TransportModuleId } from '../contracts/transportModule';

export const SURFACE_COMPANION_CHANNEL_NAME = 'metro_warszawa_telemetry';
export const SURFACE_COMPANION_INTERVAL_MS = 125;

export interface ISurfaceStopEntryTelemetry {
  readonly id: string;
  readonly namePl: string;
  readonly nameEn: string;
  readonly distanceM: number;
  readonly isOnDemand?: boolean;
}

export interface ISurfaceTramCompanionTelemetry {
  readonly activeModule: 'trams';
  readonly timestampMs: number;
  readonly lineId: '9' | '17';
  readonly lineNamePl: string;
  readonly lineNameEn: string;
  readonly vehicleId: 'pesa_120na_swing' | 'konstal_105na' | 'hyundai_140n_warsolino';
  readonly vehicleLabel: string;
  readonly fleetNumber: string;
  readonly activeCab?: 'A' | 'B';
  readonly leftDoorsOpen?: boolean;
  readonly rightDoorsOpen?: boolean;
  readonly collisionAssistActive?: boolean;
  readonly speedKmh: number;
  readonly speedLimitKmh: number;
  readonly lineVoltageV: number;
  readonly tractionCurrentA: number;
  readonly pantographUp: boolean;
  readonly wsBreakerTripped: boolean;
  readonly contactorNotchStep: number;
  readonly doorState: string;
  readonly nextStopNamePl: string;
  readonly nextStopNameEn: string;
  readonly distanceToNextStopM: number;
  readonly nextSbSignalAspect: 'stop' | 'go_straight' | 'go_branch' | 'attention';
  readonly nextSbSignalDistM: number;
  readonly turnoutDirection: 'straight' | 'diverging';
  readonly cabinTempC?: number;
  readonly passengerComfortPct?: number;
  readonly defoggerOn?: boolean;
  readonly activeEventLabel?: string | null;
  readonly completedHalfTrips?: number;
  readonly shiftMultiplier?: number;
  readonly academyTrialLabel?: string | null;
  readonly academyScorePct?: number | null;
  readonly occStatusSummary?: string | null;
  readonly stops: readonly ISurfaceStopEntryTelemetry[];
}

export interface ISurfaceBusCompanionTelemetry {
  readonly activeModule: 'buses';
  readonly timestampMs: number;
  readonly lineId: '175' | '179' | 'N37';
  readonly lineNamePl: string;
  readonly lineNameEn: string;
  readonly vehicleId: 'solaris_urbino_12_electric' | 'solaris_urbino_18_diesel' | 'ikarus_280';
  readonly vehicleLabel: string;
  readonly fleetNumber: string;
  readonly engineRpm?: number;
  readonly gearboxMode?: 'manual' | 'semi_auto';
  readonly curbImpactActive?: boolean;
  readonly speedKmh: number;
  readonly speedLimitKmh: number;
  readonly gearLabel: string;
  readonly engineRunning: boolean;
  readonly batterySocPct: number;
  readonly dieselFuelPct: number;
  readonly coolantTempC: number;
  readonly airPressureBar: number;
  readonly articulationAngleDeg: number;
  readonly antiJackknifeActive: boolean;
  readonly kneelingActive: boolean;
  readonly doorsOpen: readonly [boolean, boolean, boolean, boolean];
  readonly onDemandMustStop: boolean;
  readonly inBuspas: boolean;
  readonly distanceToCurbM: number;
  readonly nextStopNamePl: string;
  readonly nextStopNameEn: string;
  readonly distanceToNextStopM: number;
  readonly cabinTempC?: number;
  readonly passengerComfortPct?: number;
  readonly defoggerOn?: boolean;
  readonly absActive?: boolean;
  readonly activeEventLabel?: string | null;
  readonly completedHalfTrips?: number;
  readonly shiftMultiplier?: number;
  readonly nightGatheringCountdownSec?: number | null;
  readonly nightGatheringTargetClock?: string | null;
  readonly nightGatheringPhase?: string | null;
  readonly academyTrialLabel?: string | null;
  readonly academyScorePct?: number | null;
  readonly occStatusSummary?: string | null;
  readonly stops: readonly ISurfaceStopEntryTelemetry[];
}

export type SurfaceCompanionPacket =
  | ISurfaceTramCompanionTelemetry
  | ISurfaceBusCompanionTelemetry;

export class SurfaceCompanionBroadcaster {
  private channel: BroadcastChannel | null = null;
  private lastPublishMs = -9999;

  public constructor(channelName: string = SURFACE_COMPANION_CHANNEL_NAME) {
    if (typeof window !== 'undefined' && typeof window.BroadcastChannel === 'function') {
      try {
        this.channel = new window.BroadcastChannel(channelName);
      } catch {
        this.channel = null;
      }
    }
  }

  public publishIfDue(packet: SurfaceCompanionPacket, nowMs: number): boolean {
    if (!this.channel || nowMs - this.lastPublishMs < SURFACE_COMPANION_INTERVAL_MS) return false;
    this.lastPublishMs = nowMs;
    try {
      this.channel.postMessage({ type: 'surface_telemetry', packet });
      return true;
    } catch {
      return false;
    }
  }

  public subscribe(
    onSurfacePacket: (packet: SurfaceCompanionPacket) => void,
    onModuleDetected?: (mod: TransportModuleId) => void,
  ): () => void {
    if (!this.channel) return () => {};
    const handler = (ev: MessageEvent): void => {
      const data = ev.data as {
        readonly type?: string;
        readonly packet?: SurfaceCompanionPacket;
      } | null;
      if (data?.type === 'surface_telemetry' && data.packet) {
        onModuleDetected?.(data.packet.activeModule);
        onSurfacePacket(data.packet);
      } else if (data?.type === 'telemetry') {
        onModuleDetected?.('metro');
      }
    };
    this.channel.addEventListener('message', handler);
    return () => this.channel?.removeEventListener('message', handler);
  }

  public close(): void {
    try {
      this.channel?.close();
    } catch {
      // Ignore
    }
    this.channel = null;
  }
}

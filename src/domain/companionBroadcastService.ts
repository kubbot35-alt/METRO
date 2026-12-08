import type { CabRadioActionId, CabRadioChannelId } from './cabRadioCatalog';
import type { TcmsCarIsolationKind, TcmsResolutionAction } from './tcmsSystem';
import type { ISimulationSnapshot } from './types';

export const COMPANION_BROADCAST_CHANNEL_NAME = 'metro_warszawa_telemetry';
export const COMPANION_PUBLISH_INTERVAL_MS = 125; // Strict <= 8 Hz outside 3D render loop

export interface ICompanionCarTelemetry {
  readonly carNumber: number;
  readonly isMotorCar: boolean;
  readonly doorStatus: string;
  readonly inverterTempC: number;
  readonly brakeDiscTempC: number;
  readonly brakeCylinderBar: number;
  readonly faultActive: boolean;
  readonly tractionIsolated: boolean;
  readonly doorsIsolated: boolean;
  readonly brakeIsolated: boolean;
}

export interface ICompanionTelemetryPacket {
  readonly timestampMs: number;
  readonly phase: string;
  readonly gameMode: string;
  readonly lineId: string;
  readonly lineName: string;
  readonly trainModelId: string;
  readonly trainModelName: string;
  readonly speedKmh: number;
  readonly speedLimitKmh: number;
  readonly positionM: number;
  readonly gradePermille: number;
  readonly elevationM: number;
  readonly elevationAhead: ReadonlyArray<{ readonly distanceAheadM: number; readonly elevationM: number; readonly gradePermille: number }>;
  readonly currentStationName: string;
  readonly distanceToStationM: number;
  readonly nextSignalCode: string;
  readonly nextSignalAspect: string;
  readonly nextSignalDistM: number | null;
  readonly lineVoltageV: number;
  readonly mainPipePressureBar: number;
  readonly mainReservoirBar?: number;
  readonly brakeCylinderBar?: number;
  readonly compressorActive?: boolean;
  readonly springBrakeLocked?: boolean;
  readonly wsBreakerTripped: boolean;
  readonly wheelConditionPct: number;
  readonly activeFaultTitlePl: string;
  readonly activeFaultTitleEn: string;
  readonly activeTractionCarsCount: number;
  readonly cars: readonly ICompanionCarTelemetry[];
  readonly ecoCoastActive: boolean;
  readonly ecoCoastSavedWh: number;
  readonly scheduleDeviationSec: number;
  readonly scheduleEntries: ReadonlyArray<{
    readonly stationName: string;
    readonly plannedArrivalClockSec: number;
    readonly status: string;
  }>;
  readonly tachographSamples: ReadonlyArray<{
    readonly distanceM: number;
    readonly speedKmh: number;
    readonly speedLimitKmh: number;
  }>;
  readonly aiTrains: ReadonlyArray<{
    readonly label: string;
    readonly positionM: number;
    readonly speedKmh: number;
    readonly modelId: string;
  }>;
  readonly wtpStatus: string;
  readonly wtpHeadwaySec: number;
  readonly wtpAlerts: ReadonlyArray<{ readonly titlePl: string; readonly titleEn: string; readonly severity: string }>;
  readonly radioChannel: CabRadioChannelId;
  readonly intercomRinging: boolean;
  readonly intercomCarNumber: number;
  readonly intercomQuotePl: string;
  readonly intercomQuoteEn: string;
  readonly intercomChoices: ReadonlyArray<{ readonly index: 0 | 1 | 2; readonly labelPl: string; readonly labelEn: string }>;
  readonly evacuationActive: boolean;
  readonly evacuationStep: string;
  readonly evacuationStatusPl: string;
  readonly evacuationStatusEn: string;
  readonly thirdRailDeenergized0V: boolean;
  readonly evacuatedCount: number;
  readonly totalToEvacuate: number;
}

export type CompanionRemoteCommand =
  | { readonly kind: 'toggle_car_isolation'; readonly carNumber: number; readonly isolationKind: TcmsCarIsolationKind }
  | { readonly kind: 'close_ws_breaker' }
  | { readonly kind: 'resolve_tcms_fault'; readonly action: TcmsResolutionAction }
  | { readonly kind: 'set_cab_radio_channel'; readonly channel: CabRadioChannelId }
  | { readonly kind: 'transmit_cab_radio'; readonly actionId: CabRadioActionId }
  | { readonly kind: 'select_intercom_choice'; readonly choiceIndex: 0 | 1 | 2 }
  | { readonly kind: 'toggle_emergency_tunnel_lights' }
  | { readonly kind: 'deploy_evac_ramp' }
  | { readonly kind: 'start_wheel_reprofiling' }
  | { readonly kind: 'open_depot_gates' };

export function buildCompanionTelemetryPacket(snapshot: ISimulationSnapshot, nowMs: number): ICompanionTelemetryPacket {
  const aiTrains: Array<{ readonly label: string; readonly positionM: number; readonly speedKmh: number; readonly modelId: string }> = [];
  if (snapshot.oncomingTrain.active) {
    aiTrains.push({ label: 'AI Przeciwny / Oncoming', positionM: Math.round(snapshot.oncomingTrain.positionM), speedKmh: Math.round(snapshot.oncomingTrain.speedMs * 3.6), modelId: snapshot.oncomingTrain.modelId });
  }
  if (snapshot.leadingTrain.active) {
    aiTrains.push({ label: 'AI Poprzedzający / Leading', positionM: Math.round(snapshot.leadingTrain.positionM), speedKmh: Math.round(snapshot.leadingTrain.speedKmh), modelId: snapshot.leadingTrain.modelId });
  }
  const intercom = snapshot.passengerIntercom;
  const evac = snapshot.tunnelEvacuation;
  return {
    timestampMs: nowMs,
    phase: snapshot.phase,
    gameMode: snapshot.gameMode,
    lineId: snapshot.line.badgeCode ?? snapshot.line.id,
    lineName: snapshot.line.name,
    trainModelId: snapshot.trainModel.id,
    trainModelName: snapshot.trainModel.name,
    speedKmh: Math.round(snapshot.kinematics.speedKmh * 10) / 10,
    speedLimitKmh: Math.round(snapshot.speedLimitKmh),
    positionM: Math.round(snapshot.kinematics.positionM),
    gradePermille: snapshot.trackProfile.gradePermille ?? Math.round(snapshot.trackProfile.gradePercent * 10),
    elevationM: Number((snapshot.trackProfile.elevationM ?? 0).toFixed(1)),
    elevationAhead: (snapshot.trackProfile.elevationAhead ?? []).slice(0, 12).map((s) => ({
      distanceAheadM: Math.round(s.offsetM),
      elevationM: Number(s.elevationM.toFixed(1)),
      gradePermille: Math.round(s.gradePermille),
    })),
    currentStationName: snapshot.currentStation.station.name,
    distanceToStationM: Math.round(snapshot.currentStation.distanceToTargetM),
    nextSignalCode: snapshot.nextSignal ? `S${snapshot.nextSignal.signal.id}` : 'S2',
    nextSignalAspect: snapshot.nextSignal?.signal.aspect ?? 'green',
    nextSignalDistM: snapshot.nextSignal ? Math.round(snapshot.nextSignal.distanceAheadM) : null,
    lineVoltageV: snapshot.tcms.lineVoltageV,
    mainPipePressureBar: snapshot.pneumatics?.brakePipeBar ?? snapshot.tcms.mainPipePressureBar,
    mainReservoirBar: snapshot.pneumatics?.mainReservoirBar ?? 9.2,
    brakeCylinderBar: snapshot.pneumatics?.brakeCylinderBar ?? 0,
    compressorActive: Boolean(snapshot.pneumatics?.compressorActive),
    springBrakeLocked: Boolean(snapshot.pneumatics?.springBrakeLocked),
    wsBreakerTripped: Boolean(snapshot.tcms.wsBreakerTripped),
    wheelConditionPct: snapshot.depotLatheWash?.wheelConditionPct ?? 96,
    activeFaultTitlePl: snapshot.tcms.faultTitlePl,
    activeFaultTitleEn: snapshot.tcms.faultTitleEn,
    activeTractionCarsCount: snapshot.tcms.activeTractionCarsCount,
    cars: snapshot.tcms.cars.map((c) => ({
      carNumber: c.carNumber, isMotorCar: c.isMotorCar, doorStatus: c.doorStatus,
      inverterTempC: c.inverterTempC, brakeDiscTempC: c.brakeDiscTempC, brakeCylinderBar: c.brakeCylinderBar,
      faultActive: c.faultActive, tractionIsolated: c.tractionIsolated, doorsIsolated: c.doorsIsolated, brakeIsolated: c.brakeIsolated,
    })),
    ecoCoastActive: Boolean(snapshot.ecoCoast?.coastRecommended),
    ecoCoastSavedWh: Math.round((snapshot.ecoDriving.regeneratedKwh ?? 0) * 1000),
    scheduleDeviationSec: Math.round(snapshot.schedule.deviationSec),
    scheduleEntries: (snapshot.schedule.entries ?? []).slice(0, 12).map((e) => ({
      stationName: e.stationName, plannedArrivalClockSec: e.plannedArrivalClockSec, status: e.status,
    })),
    tachographSamples: snapshot.tachograph.samples.slice(-40).map((s) => ({
      distanceM: Math.round(s.distanceM), speedKmh: Math.round(s.speedKmh), speedLimitKmh: Math.round(s.speedLimitKmh),
    })),
    aiTrains,
    wtpStatus: snapshot.wtpLive?.status ?? 'offline_fallback',
    wtpHeadwaySec: snapshot.wtpLive?.headwaysByLine.M1.headwaySec ?? 150,
    wtpAlerts: (snapshot.wtpLive?.alerts ?? []).map((a) => ({ titlePl: a.titlePl, titleEn: a.titleEn, severity: a.severity })),
    radioChannel: snapshot.cabRadio?.activeChannel ?? 1,
    intercomRinging: Boolean(intercom?.ringing),
    intercomCarNumber: intercom?.carNumber ?? 4,
    intercomQuotePl: intercom?.callerQuotePl ?? '',
    intercomQuoteEn: intercom?.callerQuoteEn ?? '',
    intercomChoices: (intercom?.choices ?? []).map((ch) => ({ index: ch.index, labelPl: ch.labelPl, labelEn: ch.labelEn })),
    evacuationActive: Boolean(evac?.active),
    evacuationStep: evac?.step ?? 'inactive',
    evacuationStatusPl: evac?.statusMessagePl ?? '',
    evacuationStatusEn: evac?.statusMessageEn ?? '',
    thirdRailDeenergized0V: Boolean(evac?.thirdRailDeenergized0V),
    evacuatedCount: evac?.evacuatedCount ?? 0,
    totalToEvacuate: evac?.totalToEvacuate ?? 48,
  };
}

export class CompanionBroadcastService {
  private channel: BroadcastChannel | null = null;
  private lastPublishMs = -9999;

  public constructor(channelName = COMPANION_BROADCAST_CHANNEL_NAME) {
    if (typeof window !== 'undefined' && typeof window.BroadcastChannel === 'function') {
      try {
        this.channel = new window.BroadcastChannel(channelName);
      } catch {
        this.channel = null;
      }
    }
  }

  public publishIfDue(snapshot: ISimulationSnapshot, nowMs: number): boolean {
    if (!this.channel || nowMs - this.lastPublishMs < COMPANION_PUBLISH_INTERVAL_MS) return false;
    this.lastPublishMs = nowMs;
    try {
      const packet = buildCompanionTelemetryPacket(snapshot, nowMs);
      this.channel.postMessage({ type: 'telemetry', packet });
      return true;
    } catch {
      return false;
    }
  }

  public sendRemoteCommand(command: CompanionRemoteCommand): boolean {
    if (!this.channel) return false;
    try {
      this.channel.postMessage({ type: 'command', command });
      return true;
    } catch {
      return false;
    }
  }

  public onRemoteCommand(handler: (command: CompanionRemoteCommand) => void): () => void {
    if (!this.channel) return () => {};
    const listener = (ev: MessageEvent): void => {
      const data = ev.data as { readonly type?: string; readonly command?: CompanionRemoteCommand } | null;
      if (data && data.type === 'command' && data.command) {
        handler(data.command);
      }
    };
    this.channel.addEventListener('message', listener);
    return () => this.channel?.removeEventListener('message', listener);
  }

  public onTelemetryPacket(handler: (packet: ICompanionTelemetryPacket) => void): () => void {
    if (!this.channel) return () => {};
    const listener = (ev: MessageEvent): void => {
      const data = ev.data as { readonly type?: string; readonly packet?: ICompanionTelemetryPacket } | null;
      if (data && data.type === 'telemetry' && data.packet) {
        handler(data.packet);
      }
    };
    this.channel.addEventListener('message', listener);
    return () => this.channel?.removeEventListener('message', listener);
  }

  public close(): void {
    try {
      this.channel?.close();
    } catch { /* ignore */ }
    this.channel = null;
  }
}

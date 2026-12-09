import type { ISimulationSnapshot } from '../../engine/core';
import {
  buildCompanionTelemetryPacket,
  type CompanionRemoteCommand,
  type ICompanionCarTelemetry,
  type ICompanionTelemetryPacket,
} from './companionTelemetryMapper';

export const COMPANION_BROADCAST_CHANNEL_NAME = 'metro_warszawa_telemetry';
export const COMPANION_PUBLISH_INTERVAL_MS = 125; // Strict <= 8 Hz outside 3D render loop

export {
  buildCompanionTelemetryPacket,
  type CompanionRemoteCommand,
  type ICompanionCarTelemetry,
  type ICompanionTelemetryPacket,
};

export interface ICompanionBroadcastTransport {
  postMessage(payload: unknown): void;
  subscribe(listener: (payload: unknown) => void): () => void;
  close(): void;
}

class BrowserBroadcastChannelTransport implements ICompanionBroadcastTransport {
  private readonly channel: BroadcastChannel;

  public constructor(channel: BroadcastChannel) {
    this.channel = channel;
  }

  public postMessage(payload: unknown): void {
    this.channel.postMessage(payload);
  }

  public subscribe(listener: (payload: unknown) => void): () => void {
    const handler = (ev: MessageEvent): void => {
      listener(ev.data);
    };
    this.channel.addEventListener('message', handler);
    return () => this.channel.removeEventListener('message', handler);
  }

  public close(): void {
    this.channel.close();
  }
}

function createDefaultBroadcastTransport(channelName: string): ICompanionBroadcastTransport | null {
  if (typeof window !== 'undefined' && typeof window.BroadcastChannel === 'function') {
    try {
      return new BrowserBroadcastChannelTransport(new window.BroadcastChannel(channelName));
    } catch {
      return null;
    }
  }
  return null;
}

export class CompanionBroadcastService {
  private transport: ICompanionBroadcastTransport | null;
  private lastPublishMs = -9999;

  public constructor(
    channelNameOrTransport: string | ICompanionBroadcastTransport = COMPANION_BROADCAST_CHANNEL_NAME,
  ) {
    if (typeof channelNameOrTransport === 'string') {
      this.transport = createDefaultBroadcastTransport(channelNameOrTransport);
    } else {
      this.transport = channelNameOrTransport;
    }
  }

  public publishIfDue(snapshot: ISimulationSnapshot, nowMs: number): boolean {
    if (!this.transport || nowMs - this.lastPublishMs < COMPANION_PUBLISH_INTERVAL_MS) return false;
    this.lastPublishMs = nowMs;
    try {
      const packet = buildCompanionTelemetryPacket(snapshot, nowMs);
      this.transport.postMessage({ type: 'telemetry', packet });
      return true;
    } catch {
      return false;
    }
  }

  public sendRemoteCommand(command: CompanionRemoteCommand): boolean {
    if (!this.transport) return false;
    try {
      this.transport.postMessage({ type: 'command', command });
      return true;
    } catch {
      return false;
    }
  }

  public onRemoteCommand(handler: (command: CompanionRemoteCommand) => void): () => void {
    if (!this.transport) return () => {};
    return this.transport.subscribe((raw) => {
      const data = raw as { readonly type?: string; readonly command?: CompanionRemoteCommand } | null;
      if (data && data.type === 'command' && data.command) {
        handler(data.command);
      }
    });
  }

  public onTelemetryPacket(handler: (packet: ICompanionTelemetryPacket) => void): () => void {
    if (!this.transport) return () => {};
    return this.transport.subscribe((raw) => {
      const data = raw as { readonly type?: string; readonly packet?: ICompanionTelemetryPacket } | null;
      if (data && data.type === 'telemetry' && data.packet) {
        handler(data.packet);
      }
    });
  }

  public close(): void {
    try {
      this.transport?.close();
    } catch { /* ignore */ }
    this.transport = null;
  }
}

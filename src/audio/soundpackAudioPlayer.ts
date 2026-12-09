import { defaultSoundpackStorage, type ISoundpackRepository } from '../domain/soundpackStorageService';
import {
  makeGlobalSlotKey,
  makeStationPaSlotKey,
  makeTrainSlotKey,
  type SoundpackGlobalSlotId,
  type SoundpackTrainSlotId,
} from '../domain/soundpackTypes';
import type { ISimulationSnapshot, TrainModelId } from '../domain/types';

interface IDecodedSlotEntry {
  readonly buffer: AudioBuffer;
  readonly volume: number;
  readonly updatedAt: number;
}

interface IActiveLoopHandle {
  readonly key: string;
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
}

export interface ISoundpackAudioPlayer {
  attachContext(ctx: AudioContext): void;
  refreshFromStorage(): Promise<void>;
  hasSlot(key: string): boolean;
  updatePropulsionLoop(snapshot: ISimulationSnapshot, destination: AudioNode, now: number, dopplerRatio: number): boolean;
  updateTunnelAmbientLoop(snapshot: ISimulationSnapshot, destination: AudioNode, now: number): boolean;
  playTrainOneShot(modelId: TrainModelId, slot: SoundpackTrainSlotId, destination: AudioNode | null, playbackRate?: number): boolean;
  playGlobalOneShot(slot: SoundpackGlobalSlotId, destination: AudioNode | null, playbackRate?: number): boolean;
  playStationPa(stationName: string, paDspInput: AudioNode | null): boolean;
  previewSlot(key: string, destination?: AudioNode | null): Promise<boolean>;
  stopPreview(): void;
  silenceLoops(now: number): void;
  dispose(): void;
}

export class SoundpackAudioPlayer implements ISoundpackAudioPlayer {
  private readonly repo: ISoundpackRepository;
  private ctx: AudioContext | null = null;
  private readonly decoded = new Map<string, IDecodedSlotEntry>();
  private propulsionLoop: IActiveLoopHandle | null = null;
  private tunnelLoop: IActiveLoopHandle | null = null;
  private previewSource: AudioBufferSourceNode | null = null;

  public constructor(repo: ISoundpackRepository = defaultSoundpackStorage) {
    this.repo = repo;
  }

  public attachContext(ctx: AudioContext): void {
    this.ctx = ctx;
    void this.refreshFromStorage();
  }

  public async refreshFromStorage(): Promise<void> {
    if (!this.ctx) return;
    try {
      const entries = await this.repo.getAllEntries();
      const liveKeys = new Set<string>();
      for (const entry of entries) {
        liveKeys.add(entry.key);
        const cached = this.decoded.get(entry.key);
        if (cached && cached.updatedAt === entry.updatedAt) {
          this.decoded.set(entry.key, { ...cached, volume: entry.volume });
          continue;
        }
        try {
          const cloned = entry.data.slice(0);
          const buffer = await this.ctx.decodeAudioData(cloned);
          this.decoded.set(entry.key, { buffer, volume: entry.volume, updatedAt: entry.updatedAt });
        } catch {
          this.decoded.delete(entry.key);
        }
      }
      for (const k of Array.from(this.decoded.keys())) {
        if (!liveKeys.has(k)) this.decoded.delete(k);
      }
      if (this.propulsionLoop && !this.decoded.has(this.propulsionLoop.key)) {
        this.stopHandle(this.propulsionLoop);
        this.propulsionLoop = null;
      }
      if (this.tunnelLoop && !this.decoded.has(this.tunnelLoop.key)) {
        this.stopHandle(this.tunnelLoop);
        this.tunnelLoop = null;
      }
    } catch {
      // Safe fallback to built-in Audio 4.0
    }
  }

  public hasSlot(key: string): boolean {
    return this.decoded.has(key);
  }

  public updatePropulsionLoop(
    snapshot: ISimulationSnapshot,
    destination: AudioNode,
    now: number,
    dopplerRatio: number,
  ): boolean {
    const key = makeTrainSlotKey(snapshot.trainModel.id, 'propulsion_loop');
    const slot = this.decoded.get(key);
    if (!slot || !this.ctx) {
      if (this.propulsionLoop) { this.stopHandle(this.propulsionLoop); this.propulsionLoop = null; }
      return false;
    }
    this.propulsionLoop = this.ensureLoop(this.propulsionLoop, key, slot.buffer, destination);
    const has750v = snapshot.coldDark.thirdRail750vOn && !snapshot.powerOutage?.active;
    const speedKmh = snapshot.kinematics.speedKmh;
    const load = Math.max(snapshot.kinematics.throttle, snapshot.kinematics.serviceBrake * 0.65);
    const targetGain = has750v && speedKmh > 0.3 ? Math.min(0.6, (0.1 + load * 0.28) * slot.volume) : 0;
    const rate = Math.max(0.45, Math.min(2.6, (0.55 + speedKmh / 52) * dopplerRatio));
    this.propulsionLoop.source.playbackRate.setTargetAtTime(rate, now, 0.05);
    this.propulsionLoop.gain.gain.setTargetAtTime(targetGain, now, 0.06);
    return true;
  }

  public updateTunnelAmbientLoop(snapshot: ISimulationSnapshot, destination: AudioNode, now: number): boolean {
    const key = makeGlobalSlotKey('tunnel_ambient');
    const slot = this.decoded.get(key);
    if (!slot || !this.ctx) {
      if (this.tunnelLoop) { this.stopHandle(this.tunnelLoop); this.tunnelLoop = null; }
      return false;
    }
    this.tunnelLoop = this.ensureLoop(this.tunnelLoop, key, slot.buffer, destination);
    const speedNorm = Math.min(1.2, snapshot.kinematics.speedKmh / 80);
    const damping = 1 - snapshot.trackProfile.outdoorBlend * 0.65;
    const targetGain = Math.min(0.55, (0.04 + speedNorm * speedNorm * 0.24) * damping * slot.volume);
    this.tunnelLoop.source.playbackRate.setTargetAtTime(0.8 + speedNorm * 0.45, now, 0.08);
    this.tunnelLoop.gain.gain.setTargetAtTime(targetGain, now, 0.08);
    return true;
  }

  public playTrainOneShot(
    modelId: TrainModelId,
    slot: SoundpackTrainSlotId,
    destination: AudioNode | null,
    playbackRate = 1,
  ): boolean {
    return this.playBufferOneShot(makeTrainSlotKey(modelId, slot), destination, playbackRate);
  }

  public playGlobalOneShot(slot: SoundpackGlobalSlotId, destination: AudioNode | null, playbackRate = 1): boolean {
    return this.playBufferOneShot(makeGlobalSlotKey(slot), destination, playbackRate);
  }

  public playStationPa(stationName: string, paDspInput: AudioNode | null): boolean {
    return this.playBufferOneShot(makeStationPaSlotKey(stationName), paDspInput, 1);
  }

  public async previewSlot(key: string, destination?: AudioNode | null): Promise<boolean> {
    if (!this.ctx && typeof window !== 'undefined' && window.AudioContext) {
      this.ctx = new window.AudioContext();
    }
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {});
    if (!this.decoded.has(key)) await this.refreshFromStorage();
    const entry = this.decoded.get(key);
    if (!entry) return false;
    this.stopPreview();
    const src = this.ctx.createBufferSource();
    src.buffer = entry.buffer;
    const g = this.ctx.createGain();
    g.gain.value = Math.min(1.5, 0.65 * entry.volume);
    src.connect(g);
    g.connect(destination ?? this.ctx.destination);
    src.start();
    this.previewSource = src;
    return true;
  }

  public silenceLoops(now: number): void {
    if (this.propulsionLoop) {
      this.propulsionLoop.gain.gain.cancelScheduledValues(now);
      this.propulsionLoop.gain.gain.setTargetAtTime(0, now, 0.04);
    }
    if (this.tunnelLoop) {
      this.tunnelLoop.gain.gain.cancelScheduledValues(now);
      this.tunnelLoop.gain.gain.setTargetAtTime(0, now, 0.04);
    }
  }

  public dispose(): void {
    this.stopPreview();
    if (this.propulsionLoop) { this.stopHandle(this.propulsionLoop); this.propulsionLoop = null; }
    if (this.tunnelLoop) { this.stopHandle(this.tunnelLoop); this.tunnelLoop = null; }
    this.decoded.clear();
    this.ctx = null;
  }

  private playBufferOneShot(key: string, destination: AudioNode | null, playbackRate: number): boolean {
    const entry = this.decoded.get(key);
    if (!entry || !this.ctx || !destination) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = entry.buffer;
    src.playbackRate.value = Math.max(0.5, Math.min(2.0, playbackRate));
    const g = this.ctx.createGain();
    g.gain.value = Math.min(1.6, 0.52 * entry.volume);
    src.connect(g);
    g.connect(destination);
    src.start();
    return true;
  }

  private ensureLoop(
    current: IActiveLoopHandle | null,
    key: string,
    buffer: AudioBuffer,
    destination: AudioNode,
  ): IActiveLoopHandle {
    if (current && current.key === key) return current;
    if (current) this.stopHandle(current);
    const source = this.ctx!.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = this.ctx!.createGain();
    gain.gain.value = 0;
    source.connect(gain);
    gain.connect(destination);
    source.start();
    return { key, source, gain };
  }

  private stopHandle(handle: IActiveLoopHandle): void {
    try { handle.source.stop(); } catch { /* already stopped */ }
    handle.gain.disconnect();
  }

  public stopPreview(): void {
    if (!this.previewSource) return;
    try { this.previewSource.stop(); } catch { /* ignore */ }
    this.previewSource = null;
  }
}

export const sharedSoundpackAudioPlayer = new SoundpackAudioPlayer();

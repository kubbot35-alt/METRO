import { computeAudio4BusGains } from '../domain/audio4PhysicsMath';
import { computeWindowLowpassCutoffHz } from '../domain/spatialAcousticsMath';
import type { CameraMode, IAudioEvents, IGameSettings, ISimulationSnapshot } from '../domain/types';
import {
  buildCabRadioDspChain,
  buildStationPaDspChain,
  createPrebuiltNoiseBuffers,
  type ICabRadioDspChain,
  type IPaLoudspeakerDspChain,
  type IPrebuiltNoiseBuffers,
} from './audio4DspChains';
import { OneShotAudioPlayer, type IAudioMixerBuses, type IOneShotAudioPlayer } from './oneShotAudioPlayer';
import { createContinuousSoundLayers, type IContinuousSoundLayers } from './soundLayers';
import { sharedSoundpackAudioPlayer, type ISoundpackAudioPlayer } from './soundpackAudioPlayer';
import type { IAudioEngine } from './types';

export class MetroAudioEngine implements IAudioEngine {
  private readonly oneShots: IOneShotAudioPlayer;
  private readonly soundpack: ISoundpackAudioPlayer;
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private propulsionGain: GainNode | null = null;
  private trackEnvGain: GainNode | null = null;
  private pneumaticsCabGain: GainNode | null = null;
  private paRadioGain: GainNode | null = null;
  private perspectiveFilter: BiquadFilterNode | null = null;
  private perspectiveGain: GainNode | null = null;
  private buffers: IPrebuiltNoiseBuffers | null = null;
  private paDsp: IPaLoudspeakerDspChain | null = null;
  private radioDsp: ICabRadioDspChain | null = null;
  private layers: IContinuousSoundLayers | null = null;
  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  private muted = false;
  private masterVolume = 0.85;
  private propulsionVolume = 0.9;
  private trackEnvVolume = 0.88;
  private pneumaticsCabVolume = 0.9;
  private paRadioVolume = 0.95;
  private lastCameraMode: CameraMode | null = null;
  private lastWalkAroundActive: boolean | null = null;
  private prevHornActive = false;

  public constructor(
    oneShots: IOneShotAudioPlayer = new OneShotAudioPlayer(),
    soundpack: ISoundpackAudioPlayer = sharedSoundpackAudioPlayer,
  ) {
    this.oneShots = oneShots;
    this.soundpack = soundpack;
  }

  public unlock(): void {
    try {
      if (!this.ctx) this.initializeContext();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore browser autoplay restrictions until next user gesture
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMixerGains();
  }

  public isMuted(): boolean { return this.muted; }

  public setAudioSettings(masterVolume: number, trainVolume: number, voiceVolume: number, alertsVolume = 0.9): void {
    this.masterVolume = Math.max(0, Math.min(1, masterVolume));
    this.propulsionVolume = Math.max(0, Math.min(1, trainVolume));
    this.trackEnvVolume = Math.max(0, Math.min(1, trainVolume));
    this.pneumaticsCabVolume = Math.max(0, Math.min(1, alertsVolume));
    this.paRadioVolume = Math.max(0, Math.min(1, voiceVolume));
    this.syncMixerGains();
  }

  public setAudio4MixerSettings(settings: IGameSettings): void {
    const gains = computeAudio4BusGains(settings);
    this.masterVolume = gains.master;
    this.propulsionVolume = gains.propulsion;
    this.trackEnvVolume = gains.trackEnv;
    this.pneumaticsCabVolume = gains.pneumaticsCab;
    this.paRadioVolume = gains.paRadio;
    this.syncMixerGains();
  }

  public async refreshSoundpack(): Promise<void> {
    await this.soundpack.refreshFromStorage();
  }

  public playStationPaIfCustom(stationName: string): boolean {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return false;
    return this.soundpack.playStationPa(stationName, this.paDsp?.input ?? this.paRadioGain);
  }

  public async previewSoundpackSlot(key: string): Promise<boolean> {
    this.unlock();
    const isPa = key.startsWith('station_pa:') || key === 'global:pa_gong';
    const dest = isPa ? (this.paDsp?.input ?? this.paRadioGain) : this.masterGain;
    return this.soundpack.previewSlot(key, dest);
  }

  public update(snapshot: ISimulationSnapshot, events: IAudioEvents): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (snapshot.phase !== 'playing') { this.silence(); return; }
    const now = this.ctx.currentTime;
    const railfan = snapshot.cameraMode === 'railfan' ? snapshot.railfanCamera : null;
    const doppler = railfan?.active ? railfan.dopplerPitchRatio : 1;
    const extGain = railfan?.active ? Math.max(0.24, railfan.externalGain * 1.28) : 1;
    this.syncCameraPerspectiveFilter(snapshot.cameraMode, Boolean(snapshot.walkAround?.active), extGain, now);
    const customProp = this.propulsionGain
      ? this.soundpack.updatePropulsionLoop(snapshot, this.propulsionGain, now, doppler)
      : false;
    const customTunnel = this.trackEnvGain
      ? this.soundpack.updateTunnelAmbientLoop(snapshot, this.trackEnvGain, now)
      : false;
    this.layers?.update(snapshot, now, doppler, customProp, customTunnel);
    this.updateHorn(snapshot, events.hornActive, doppler, now);
    this.oneShots.triggerAll(snapshot, events, this.getMixerBuses());
  }

  public playAchievementChime(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    this.oneShots.playAchievementChime(this.getMixerBuses());
  }

  public silence(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.layers?.silence(now);
    this.soundpack.silenceLoops(now);
    this.soundpack.stopPreview();
    if (this.radioDsp) {
      this.radioDsp.carrierGain.gain.cancelScheduledValues(now);
      this.radioDsp.carrierGain.gain.setTargetAtTime(0, now, 0.03);
    }
    if (this.hornGain) {
      this.hornGain.gain.cancelScheduledValues(now);
      this.hornGain.gain.setTargetAtTime(0, now, 0.03);
    }
    this.prevHornActive = false;
  }

  public dispose(): void {
    this.layers?.stop();
    this.soundpack.dispose();
    try { this.radioDsp?.carrierSource.stop(); } catch { /* ignore */ }
    try { this.hornOscA?.stop(); this.hornOscB?.stop(); } catch { /* ignore */ }
    void this.ctx?.close();
    this.ctx = null;
  }

  private updateHorn(snapshot: ISimulationSnapshot, hornActive: boolean, doppler: number, now: number): void {
    if (hornActive && !this.prevHornActive) {
      const playedCustom = this.soundpack.playTrainOneShot(snapshot.trainModel.id, 'horn_rp1', this.pneumaticsCabGain, doppler);
      if (playedCustom) {
        this.hornGain?.gain.setTargetAtTime(0, now, 0.02);
        this.prevHornActive = hornActive;
        return;
      }
    }
    this.prevHornActive = hornActive;
    const hasCustomHorn = this.soundpack.hasSlot(`train:${snapshot.trainModel.id}:horn_rp1`);
    this.hornOscA?.frequency.setTargetAtTime(311.13 * doppler, now, 0.03);
    this.hornOscB?.frequency.setTargetAtTime(392.0 * doppler, now, 0.03);
    this.hornGain?.gain.setTargetAtTime(hornActive && !hasCustomHorn ? 0.28 : 0, now, 0.025);
  }

  private getMixerBuses(): IAudioMixerBuses {
    return {
      ctx: this.ctx,
      trainBus: this.propulsionGain ?? this.masterGain,
      trainGain: this.trackEnvGain ?? this.masterGain,
      trackEnvBus: this.trackEnvGain ?? this.masterGain,
      pneumaticsBus: this.pneumaticsCabGain ?? this.masterGain,
      sipBus: this.paRadioGain ?? this.masterGain,
      paDspBus: this.paDsp?.input ?? this.paRadioGain ?? this.masterGain,
      alertsBus: this.pneumaticsCabGain ?? this.masterGain,
      radioDspChain: this.radioDsp,
      pinkNoiseBuffer: this.buffers?.pink ?? null,
      soundpack: this.soundpack,
    };
  }

  private syncMixerGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume * 0.58, now, 0.03);
    this.propulsionGain?.gain.setTargetAtTime(this.propulsionVolume, now, 0.03);
    this.trackEnvGain?.gain.setTargetAtTime(this.trackEnvVolume, now, 0.03);
    this.pneumaticsCabGain?.gain.setTargetAtTime(this.pneumaticsCabVolume, now, 0.03);
    this.paRadioGain?.gain.setTargetAtTime(this.paRadioVolume, now, 0.03);
  }

  private initializeContext(): void {
    if (!window.AudioContext) return;
    this.ctx = new window.AudioContext();
    this.buffers = createPrebuiltNoiseBuffers(this.ctx);
    this.setupMasterBuses(this.ctx);
    this.setupFourChannelBuses(this.ctx);
    this.paDsp = buildStationPaDspChain(this.ctx, this.paRadioGain!, this.buffers.stationReverbIr);
    this.radioDsp = buildCabRadioDspChain(this.ctx, this.paRadioGain!, this.buffers.pink);
    this.layers = createContinuousSoundLayers(
      this.ctx,
      {
        propulsionBus: this.propulsionGain!,
        trackEnvBus: this.trackEnvGain!,
        pneumaticsCabBus: this.pneumaticsCabGain!,
      },
      this.buffers,
    );
    this.setupHornNodes(this.ctx, this.pneumaticsCabGain!);
    this.soundpack.attachContext(this.ctx);
  }

  private setupMasterBuses(ctx: AudioContext): void {
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -10;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 6;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.16;
    this.compressor.connect(ctx.destination);
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.masterVolume * 0.58;
    this.masterGain.connect(this.compressor);
  }

  private setupFourChannelBuses(ctx: AudioContext): void {
    this.perspectiveFilter = ctx.createBiquadFilter();
    this.perspectiveFilter.type = 'lowpass';
    this.perspectiveFilter.frequency.value = 1850;
    this.perspectiveFilter.Q.value = 0.7;
    this.perspectiveGain = ctx.createGain();
    this.perspectiveGain.gain.value = 1;
    this.perspectiveFilter.connect(this.perspectiveGain);
    this.perspectiveGain.connect(this.masterGain!);

    this.propulsionGain = ctx.createGain();
    this.propulsionGain.gain.value = this.propulsionVolume;
    this.propulsionGain.connect(this.perspectiveFilter);

    this.trackEnvGain = ctx.createGain();
    this.trackEnvGain.gain.value = this.trackEnvVolume;
    this.trackEnvGain.connect(this.perspectiveFilter);

    this.pneumaticsCabGain = ctx.createGain();
    this.pneumaticsCabGain.gain.value = this.pneumaticsCabVolume;
    this.pneumaticsCabGain.connect(this.masterGain!);

    this.paRadioGain = ctx.createGain();
    this.paRadioGain.gain.value = this.paRadioVolume;
    this.paRadioGain.connect(this.masterGain!);
  }

  private syncCameraPerspectiveFilter(
    cameraMode: CameraMode,
    walkAroundActive: boolean,
    extGain: number,
    now: number,
  ): void {
    if (!this.perspectiveFilter || !this.perspectiveGain) return;
    this.perspectiveGain.gain.setTargetAtTime(extGain, now, 0.05);
    if (this.lastCameraMode === cameraMode && this.lastWalkAroundActive === walkAroundActive) return;
    this.lastCameraMode = cameraMode;
    this.lastWalkAroundActive = walkAroundActive;
    const cutoffHz = cameraMode === 'railfan' ? 14000 : computeWindowLowpassCutoffHz(cameraMode, walkAroundActive);
    this.perspectiveFilter.frequency.setTargetAtTime(cutoffHz, now, 0.08);
  }

  private setupHornNodes(ctx: AudioContext, destination: AudioNode): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1220;
    filter.Q.value = 2.2;
    this.hornGain = ctx.createGain();
    this.hornGain.gain.value = 0;
    this.hornOscA = ctx.createOscillator();
    this.hornOscB = ctx.createOscillator();
    this.hornOscA.type = 'sawtooth';
    this.hornOscB.type = 'triangle';
    this.hornOscA.frequency.value = 311.13;
    this.hornOscB.frequency.value = 392.0;
    this.hornOscA.connect(filter);
    this.hornOscB.connect(filter);
    filter.connect(this.hornGain);
    this.hornGain.connect(destination);
    this.hornOscA.start();
    this.hornOscB.start();
  }
}

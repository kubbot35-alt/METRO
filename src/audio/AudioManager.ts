/**
 * Isolated Web Audio API synthesizer for WTP Warszawa Simulator Hub (KROK 10A).
 * Pure Web Audio API (no MP3 assets). AudioContext is lazily created/resumed
 * strictly after the first user click or keydown gesture.
 */

export type AudioVehicleProfile = 'siemens_inspiro' | 'bus_n37' | 'tram';

export type DoorAudioAction = 'open' | 'close';

export interface IVehicleAudioCurve {
  readonly primaryFreqHz: number;
  readonly harmonicFreqHz: number;
  readonly filterCutoffHz: number;
  readonly propulsionGain: number;
  readonly noiseFreqHz: number;
  readonly noiseGain: number;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Pure deterministic frequency and gain curve computation for propulsion synth and rolling noise.
 * - `siemens_inspiro`: higher melodic IGBT electric traction sweep.
 * - `bus_n37`: lower, warmer drivetrain frequency profile with subtle idle hum.
 * - `tram`: mid-range 600V DC electric traction profile.
 */
export function computeVehicleAudioParams(
  speedKmh: number,
  profile: AudioVehicleProfile,
  throttleEffort = 0,
): IVehicleAudioCurve {
  const absSpeed = clamp(Math.abs(speedKmh), 0, 100);
  const effort = clamp(Math.abs(throttleEffort), 0, 1);

  if (profile === 'bus_n37') {
    const v = clamp(absSpeed / 70, 0, 1);
    const primaryFreqHz = Number((52 + v * 116 + effort * 14).toFixed(2));
    const harmonicFreqHz = Number((98 + v * 192 + effort * 22).toFixed(2));
    const filterCutoffHz = Number((220 + v * 360 + effort * 80).toFixed(2));
    const propulsionGain = Number((0.022 + Math.pow(v, 0.75) * 0.115 + effort * 0.028).toFixed(4));
    const noiseFreqHz = Number((210 + v * 740).toFixed(2));
    const noiseGain = Number((absSpeed > 0.4 ? Math.pow(v, 1.15) * 0.085 : 0).toFixed(4));
    return {
      primaryFreqHz,
      harmonicFreqHz,
      filterCutoffHz,
      propulsionGain,
      noiseFreqHz,
      noiseGain,
    };
  }

  if (profile === 'tram') {
    const v = clamp(absSpeed / 65, 0, 1);
    const moving = absSpeed > 0.35;
    const primaryFreqHz = Number((112 + v * 378 + effort * 24).toFixed(2));
    const harmonicFreqHz = Number((228 + v * 732 + effort * 42).toFixed(2));
    const filterCutoffHz = Number((420 + v * 1180).toFixed(2));
    const propulsionGain = Number(
      (moving ? 0.036 + Math.pow(v, 0.8) * 0.105 + effort * 0.025 : 0).toFixed(4),
    );
    const noiseFreqHz = Number((280 + v * 980).toFixed(2));
    const noiseGain = Number((moving ? Math.pow(v, 1.1) * 0.082 : 0).toFixed(4));
    return {
      primaryFreqHz,
      harmonicFreqHz,
      filterCutoffHz,
      propulsionGain,
      noiseFreqHz,
      noiseGain,
    };
  }

  // siemens_inspiro: distinct higher melodic IGBT traction sweep
  const v = clamp(absSpeed / 85, 0, 1);
  const moving = absSpeed > 0.3;
  const primaryFreqHz = Number((148 + v * 492 + effort * 32).toFixed(2));
  const harmonicFreqHz = Number((312 + v * 968 + effort * 58).toFixed(2));
  const filterCutoffHz = Number((640 + v * 1860).toFixed(2));
  const propulsionGain = Number(
    (moving ? 0.042 + Math.pow(v, 0.78) * 0.118 + effort * 0.03 : 0).toFixed(4),
  );
  const noiseFreqHz = Number((320 + v * 1160).toFixed(2));
  const noiseGain = Number((moving ? Math.pow(v, 1.1) * 0.092 : 0).toFixed(4));
  return {
    primaryFreqHz,
    harmonicFreqHz,
    filterCutoffHz,
    propulsionGain,
    noiseFreqHz,
    noiseGain,
  };
}

type MuteListener = (muted: boolean) => void;

const MASTER_ACTIVE_GAIN = 0.28;

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private primaryOsc: OscillatorNode | null = null;
  private harmonicOsc: OscillatorNode | null = null;
  private driveFilter: BiquadFilterNode | null = null;
  private propulsionGain: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private activeProfile: AudioVehicleProfile = 'siemens_inspiro';
  private muted = false;
  private gestureListenersAttached = false;
  private pendingDoorTimers: number[] = [];
  private readonly muteListeners = new Set<MuteListener>();

  private compressor: DynamicsCompressorNode | null = null;
  private duckActive = false;
  private visibilityListenerAttached = false;

  private readonly handleUserGesture = (): void => {
    this.unlock();
  };

  public isUnlocked(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setDuckActive(active: boolean): void {
    if (this.duckActive === active) return;
    this.duckActive = active;
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this.muted ? 0 : active ? MASTER_ACTIVE_GAIN * 0.62 : MASTER_ACTIVE_GAIN;
    this.masterGain.gain.setTargetAtTime(target, now, 0.05);
  }

  public subscribeMute(listener: MuteListener): () => void {
    this.muteListeners.add(listener);
    return () => {
      this.muteListeners.delete(listener);
    };
  }

  /**
   * Registers one-time window pointerdown/keydown listeners so AudioContext
   * is only created and resumed on the first genuine user gesture.
   */
  public attachUserGestureUnlock(): void {
    if (this.gestureListenersAttached || typeof window === 'undefined') return;
    this.gestureListenersAttached = true;
    window.addEventListener('pointerdown', this.handleUserGesture, { passive: true });
    window.addEventListener('keydown', this.handleUserGesture, { passive: true });
  }

  private detachUserGestureUnlock(): void {
    if (!this.gestureListenersAttached || typeof window === 'undefined') return;
    this.gestureListenersAttached = false;
    window.removeEventListener('pointerdown', this.handleUserGesture);
    window.removeEventListener('keydown', this.handleUserGesture);
  }

  /**
   * Lazily initializes Web Audio graph on user interaction and resumes AudioContext.
   */
  public unlock(): boolean {
    if (typeof window === 'undefined') return false;
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return false;

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtor();
        this.buildAudioGraph(this.ctx);
      }
      if (!this.visibilityListenerAttached && typeof document !== 'undefined') {
        this.visibilityListenerAttached = true;
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) {
            this.setDuckActive(true);
          } else {
            this.setDuckActive(false);
          }
        });
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // Browser may require another user gesture
        });
      }
      this.detachUserGestureUnlock();
      this.applyMasterMuteGain();
      return true;
    } catch {
      return false;
    }
  }

  public setMuted(muted: boolean): void {
    if (this.muted === muted) return;
    this.muted = muted;
    this.applyMasterMuteGain();
    for (const listener of this.muteListeners) {
      listener(this.muted);
    }
  }

  public toggleMute(): boolean {
    this.unlock();
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Updates continuous propulsion synth and speed-dependent rolling noise smoothly.
   * Never creates AudioContext before user gesture unlock.
   */
  public updateDrive(
    speedKmh: number,
    profile: AudioVehicleProfile,
    throttleEffort = 0,
  ): void {
    if (this.activeProfile !== profile) {
      this.activeProfile = profile;
      this.applyOscillatorWaveforms(profile);
    }
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (!this.primaryOsc || !this.harmonicOsc || !this.driveFilter || !this.propulsionGain) return;
    if (!this.noiseFilter || !this.noiseGain) return;

    const params = computeVehicleAudioParams(speedKmh, profile, throttleEffort);
    const now = this.ctx.currentTime;

    this.primaryOsc.frequency.setTargetAtTime(params.primaryFreqHz, now, 0.06);
    this.harmonicOsc.frequency.setTargetAtTime(params.harmonicFreqHz, now, 0.06);
    this.driveFilter.frequency.setTargetAtTime(params.filterCutoffHz, now, 0.07);
    this.propulsionGain.gain.setTargetAtTime(
      this.muted ? 0 : params.propulsionGain,
      now,
      0.06,
    );

    this.noiseFilter.frequency.setTargetAtTime(params.noiseFreqHz, now, 0.08);
    this.noiseGain.gain.setTargetAtTime(this.muted ? 0 : params.noiseGain, now, 0.08);
  }

  /**
   * Smoothly fades continuous propulsion and rolling noise to silence (e.g. pause/title).
   */
  public silenceDrive(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.propulsionGain?.gain.setTargetAtTime(0, now, 0.04);
    this.noiseGain?.gain.setTargetAtTime(0, now, 0.04);
  }

  /**
   * Short 3-pulse warning beep played immediately before doors close.
   */
  public playDoorClosingWarning(): void {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const beepFreq = this.activeProfile === 'bus_n37' ? 1420 : 1780;

    for (let i = 0; i < 3; i += 1) {
      const start = now + i * 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(beepFreq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.22, start + 0.012);
      gain.gain.setValueAtTime(0.22, start + 0.072);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.095);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.105);
    }
  }

  /**
   * Short filtered white-noise pneumatic hiss for door opening or closing.
   */
  public playDoorPneumaticHiss(action: DoorAudioAction): void {
    if (
      this.muted ||
      !this.ctx ||
      !this.masterGain ||
      !this.noiseBuffer ||
      this.ctx.state !== 'running'
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const durationSec = action === 'open' ? 0.34 : 0.28;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.4, now);
    filter.frequency.setValueAtTime(action === 'open' ? 2500 : 1950, now);
    filter.frequency.exponentialRampToValueAtTime(
      action === 'open' ? 1100 : 820,
      now + durationSec,
    );

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.26, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + durationSec + 0.02);
  }

  /**
   * Full door sound sequence:
   * - `open`: immediate pneumatic air hiss.
   * - `close`: warning beeps followed by pneumatic closing hiss.
   */
  public triggerDoorSequence(action: DoorAudioAction): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (action === 'open') {
      this.playDoorPneumaticHiss('open');
      return;
    }
    this.playDoorClosingWarning();
    if (typeof window !== 'undefined') {
      const timerId = window.setTimeout(() => {
        this.pendingDoorTimers = this.pendingDoorTimers.filter((id) => id !== timerId);
        this.playDoorPneumaticHiss('close');
      }, 390);
      this.pendingDoorTimers.push(timerId);
    }
  }

  private lastHoverTime = 0;

  public playUiHover(): void {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastHoverTime < 0.05) return;
    this.lastHoverTime = now;

    try {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.exponentialRampToValueAtTime(800, now + 0.035);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.045);
      osc.onended = () => {
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
    } catch {
      // Ignore audio scheduling exceptions
    }
  }

  public playUiClick(): void {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    try {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.075);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.085);
      osc.onended = () => {
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
    } catch {
      // Ignore audio scheduling exceptions
    }
  }

  public dispose(): void {
    this.detachUserGestureUnlock();
    if (typeof window !== 'undefined') {
      for (const timerId of this.pendingDoorTimers) {
        window.clearTimeout(timerId);
      }
    }
    this.pendingDoorTimers = [];
    this.silenceDrive();

    try {
      this.primaryOsc?.stop();
      this.harmonicOsc?.stop();
      this.noiseSource?.stop();
    } catch {
      // Already stopped
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {
        // Ignore close error
      });
    }

    this.ctx = null;
    this.compressor?.disconnect();
    this.compressor = null;
    this.masterGain = null;
    this.primaryOsc = null;
    this.harmonicOsc = null;
    this.driveFilter = null;
    this.propulsionGain = null;
    this.noiseSource = null;
    this.noiseFilter = null;
    this.noiseGain = null;
    this.noiseBuffer = null;
  }

  private buildAudioGraph(ctx: AudioContext): void {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-20, ctx.currentTime);
    compressor.knee.setValueAtTime(24, ctx.currentTime);
    compressor.ratio.setValueAtTime(12, ctx.currentTime);
    compressor.attack.setValueAtTime(0.003, ctx.currentTime);
    compressor.release.setValueAtTime(0.25, ctx.currentTime);
    compressor.connect(ctx.destination);
    this.compressor = compressor;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : MASTER_ACTIVE_GAIN;
    masterGain.connect(compressor);
    this.masterGain = masterGain;

    const driveFilter = ctx.createBiquadFilter();
    driveFilter.type = 'lowpass';
    driveFilter.frequency.value = 640;
    driveFilter.Q.value = 1.2;

    const propulsionGain = ctx.createGain();
    propulsionGain.gain.value = 0;
    driveFilter.connect(propulsionGain);
    propulsionGain.connect(masterGain);

    const primaryOsc = ctx.createOscillator();
    primaryOsc.frequency.value = 148;
    const harmonicOsc = ctx.createOscillator();
    harmonicOsc.frequency.value = 312;

    const harmonicTrim = ctx.createGain();
    harmonicTrim.gain.value = 0.42;

    primaryOsc.connect(driveFilter);
    harmonicOsc.connect(harmonicTrim);
    harmonicTrim.connect(driveFilter);

    this.driveFilter = driveFilter;
    this.propulsionGain = propulsionGain;
    this.primaryOsc = primaryOsc;
    this.harmonicOsc = harmonicOsc;
    this.applyOscillatorWaveforms(this.activeProfile);

    primaryOsc.start();
    harmonicOsc.start();

    // Prebuilt 2-second white noise buffer shared for rolling noise and pneumatic door hiss
    const sampleCount = Math.floor(ctx.sampleRate * 2);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      channelData[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = buffer;
    noiseSource.loop = true;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 320;
    noiseFilter.Q.value = 0.9;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0;

    noiseSource.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(masterGain);
    noiseSource.start();

    this.noiseSource = noiseSource;
    this.noiseFilter = noiseFilter;
    this.noiseGain = noiseGain;
  }

  private applyOscillatorWaveforms(profile: AudioVehicleProfile): void {
    if (!this.primaryOsc || !this.harmonicOsc) return;
    if (profile === 'bus_n37') {
      this.primaryOsc.type = 'sawtooth';
      this.harmonicOsc.type = 'triangle';
    } else if (profile === 'tram') {
      this.primaryOsc.type = 'triangle';
      this.harmonicOsc.type = 'sine';
    } else {
      this.primaryOsc.type = 'triangle';
      this.harmonicOsc.type = 'sine';
    }
  }

  private applyMasterMuteGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(
      this.muted ? 0 : MASTER_ACTIVE_GAIN,
      now,
      0.02,
    );
  }
}

export const sharedWebAudioManager = new AudioManager();

import type { WalkSurfaceType } from '../domain/walkAroundTypes';
import { playNoiseBurst, playTone } from './oneShotMechanicalSounds';

export function playFootstepSound(
  ctx: AudioContext | null,
  surface: WalkSurfaceType,
  destination: AudioNode | null,
): void {
  if (!ctx || !destination) return;
  const jitter = 0.92 + Math.random() * 0.16;
  if (surface === 'granite') {
    playNoiseBurst(ctx, 0.052, 2250 * jitter, 0.075, 0, destination);
    playTone(ctx, 165 * jitter, 0.042, 0.085, 'triangle', 0, destination);
    return;
  }
  if (surface === 'car_floor') {
    playNoiseBurst(ctx, 0.045, 780 * jitter, 0.045, 0, destination);
    playTone(ctx, 112 * jitter, 0.048, 0.07, 'sine', 0, destination);
    return;
  }
  playNoiseBurst(ctx, 0.058, 1380 * jitter, 0.068, 0, destination);
  playTone(ctx, 128 * jitter, 0.05, 0.09, 'triangle', 0, destination);
}

export function playRadioChannelClick(ctx: AudioContext | null, destination: AudioNode | null): void {
  if (!ctx || !destination) return;
  playNoiseBurst(ctx, 0.065, 2900, 0.095, 0, destination);
  playTone(ctx, 1860, 0.042, 0.085, 'sine', 0.012, destination);
  playTone(ctx, 1420, 0.038, 0.06, 'triangle', 0.055, destination);
}

export function playInspectionCheckChime(ctx: AudioContext | null, destination: AudioNode | null): void {
  if (!ctx || !destination) return;
  playTone(ctx, 587.33, 0.085, 0.11, 'triangle', 0, destination);
  playTone(ctx, 880, 0.14, 0.13, 'sine', 0.075, destination);
}

export function playMcbBreakerSnap(ctx: AudioContext | null, destination: AudioNode | null): void {
  if (!ctx || !destination) return;
  playNoiseBurst(ctx, 0.028, 3100, 0.16, 0, destination);
  playTone(ctx, 410, 0.032, 0.15, 'square', 0, destination);
  playTone(ctx, 185, 0.045, 0.14, 'triangle', 0.016, destination);
  playNoiseBurst(ctx, 0.022, 1650, 0.11, 0.024, destination);
}

export function playThunderRumble(ctx: AudioContext | null, destination: AudioNode | null): void {
  if (!ctx || !destination) return;
  playNoiseBurst(ctx, 0.35, 220, 0.22, 0.0, destination);
  playTone(ctx, 64, 0.55, 0.18, 'sawtooth', 0.02, destination);
  playNoiseBurst(ctx, 1.35, 135, 0.19, 0.16, destination);
  playTone(ctx, 46, 1.45, 0.16, 'sine', 0.22, destination);
  playNoiseBurst(ctx, 1.1, 95, 0.13, 0.85, destination);
}

export function playPsdAlarmBeep(ctx: AudioContext | null, destination: AudioNode | null): void {
  if (!ctx || !destination) return;
  playTone(ctx, 880, 0.13, 0.16, 'sawtooth', 0, destination);
  playTone(ctx, 620, 0.16, 0.16, 'sawtooth', 0.15, destination);
}

export function playHermeticGateHydraulics(ctx: AudioContext | null, destination: AudioNode | null): void {
  if (!ctx || !destination) return;
  playTone(ctx, 56, 1.4, 0.2, 'sawtooth', 0, destination);
  playNoiseBurst(ctx, 1.25, 310, 0.14, 0.05, destination);
  playTone(ctx, 410, 0.14, 0.11, 'triangle', 0.1, destination);
  playTone(ctx, 410, 0.14, 0.11, 'triangle', 0.52, destination);
}

export function playPneumaticCouplerHiss(ctx: AudioContext | null, destination: AudioNode | null): void {
  if (!ctx || !destination) return;
  playNoiseBurst(ctx, 0.42, 2400, 0.16, 0.04, destination);
  playNoiseBurst(ctx, 0.28, 1650, 0.12, 0.24, destination);
  playTone(ctx, 138, 0.12, 0.14, 'triangle', 0.02, destination);
}

export function playFlashlightClick(ctx: AudioContext | null, destination: AudioNode | null): void {
  if (!ctx || !destination) return;
  playNoiseBurst(ctx, 0.018, 4200, 0.14, 0, destination);
  playTone(ctx, 1180, 0.016, 0.09, 'square', 0, destination);
  playTone(ctx, 640, 0.02, 0.07, 'triangle', 0.014, destination);
}

export function playSomTaskChime(ctx: AudioContext | null, destination: AudioNode | null): void {
  if (!ctx || !destination) return;
  playTone(ctx, 523.25, 0.09, 0.12, 'triangle', 0, destination);
  playTone(ctx, 659.25, 0.09, 0.12, 'triangle', 0.08, destination);
  playTone(ctx, 1046.5, 0.18, 0.13, 'sine', 0.16, destination);
}

export function playWheelFlatThump(
  ctx: AudioContext | null,
  speedKmh: number,
  severity01: number,
  destination: AudioNode | null,
): void {
  if (!ctx || !destination || severity01 <= 0.04) return;
  const speedRatio = Math.max(0.2, Math.min(1, speedKmh / 75));
  const vol = (0.045 + severity01 * 0.095) * (0.45 + speedRatio * 0.55);
  playNoiseBurst(ctx, 0.036, 210 + speedRatio * 140, vol, 0, destination);
  playTone(ctx, 82 + speedRatio * 24, 0.04, vol * 0.9, 'triangle', 0, destination);
}

export function playPassengerIntercomBell(ctx: AudioContext | null, destination: AudioNode | null): void {
  if (!ctx || !destination) return;
  playTone(ctx, 987.77, 0.14, 0.16, 'sine', 0, destination);
  playTone(ctx, 1318.5, 0.18, 0.16, 'triangle', 0.13, destination);
  playTone(ctx, 987.77, 0.14, 0.15, 'sine', 0.34, destination);
  playTone(ctx, 1318.5, 0.22, 0.16, 'triangle', 0.47, destination);
}

export function playDepotGateMotorPulse(ctx: AudioContext | null, destination: AudioNode | null): void {
  if (!ctx || !destination) return;
  playTone(ctx, 118, 0.11, 0.045, 'sawtooth', 0, destination);
  playTone(ctx, 740, 0.055, 0.04, 'square', 0.02, destination);
}

export function playLatheCuttingPulse(ctx: AudioContext | null, destination: AudioNode | null): void {
  if (!ctx || !destination) return;
  playNoiseBurst(ctx, 0.09, 2850, 0.065, 0, destination);
  playTone(ctx, 340, 0.09, 0.05, 'sawtooth', 0, destination);
}

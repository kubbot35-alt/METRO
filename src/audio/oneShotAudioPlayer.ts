import { computePassingAiDopplerParams } from '../domain/spatialAcousticsMath';
import type { IAudioEvents, ISimulationSnapshot } from '../domain/types';
import {
  playAirDryerPurgeHiss,
  playGeometryRailJointClatter,
  playRadioDoubleSquelch,
  playSeria81CamshaftClack,
  playSpringBrakeLockClank,
  type ICabRadioDspChain,
} from './audio4DspChains';
import {
  playColdDarkBatteryClick,
  playColdDarkBrakeTestHiss,
  playColdDarkBreakerThump,
  playColdDarkReadyChime,
} from './hvacAndAcousticsLayer';
import {
  playAtpAlarm,
  playBogieTurnoutClack,
  playContactorClick,
  playDoorCloseBeeps,
  playNoiseBurst,
  playPaChime,
  playPassengerBrakeHiss,
  playPassengerBrakeResolved,
  playRadioRogerBeep,
  playRadioSquelch,
  playSwitchMotorThrow,
  playTone,
  playTurnoutThud,
  playWarsawSipGong,
} from './oneShotMechanicalSounds';
import {
  playPassingAiDopplerAndThump,
  playWsArcTripSound,
  playWsBreakerCloseClunk,
} from './reverbAndDopplerAudio';
import type { ISoundpackAudioPlayer } from './soundpackAudioPlayer';
import {
  playDepotGateMotorPulse,
  playFlashlightClick,
  playFootstepSound,
  playHermeticGateHydraulics,
  playInspectionCheckChime,
  playLatheCuttingPulse,
  playMcbBreakerSnap,
  playPassengerIntercomBell,
  playPneumaticCouplerHiss,
  playPsdAlarmBeep,
  playRadioChannelClick,
  playSomTaskChime,
  playThunderRumble,
  playWheelFlatThump,
} from './walkAndRadioAudio';

export interface IAudioMixerBuses {
  readonly ctx: AudioContext | null;
  readonly trainBus: AudioNode | null;
  readonly trainGain: GainNode | null;
  readonly trackEnvBus: AudioNode | null;
  readonly pneumaticsBus: AudioNode | null;
  readonly sipBus: AudioNode | null;
  readonly paDspBus: AudioNode | null;
  readonly alertsBus: AudioNode | null;
  readonly radioDspChain: ICabRadioDspChain | null;
  readonly pinkNoiseBuffer: AudioBuffer | null;
  readonly soundpack: ISoundpackAudioPlayer | null;
}

export interface IOneShotAudioPlayer {
  triggerAll(snapshot: ISimulationSnapshot, events: IAudioEvents, buses: IAudioMixerBuses): void;
  playAchievementChime(buses: IAudioMixerBuses): void;
}

export class OneShotAudioPlayer implements IOneShotAudioPlayer {
  private gateMotorTickSec = 0;
  private latheTickSec = 0;

  public playAchievementChime(buses: IAudioMixerBuses): void {
    playTone(buses.ctx, 523.25, 0.14, 0.14, 'triangle', 0.0, buses.alertsBus);
    playTone(buses.ctx, 659.25, 0.14, 0.14, 'triangle', 0.11, buses.alertsBus);
    playTone(buses.ctx, 783.99, 0.28, 0.16, 'sine', 0.22, buses.alertsBus);
    playTone(buses.ctx, 1046.5, 0.34, 0.11, 'sine', 0.24, buses.alertsBus);
  }

  public triggerAll(snapshot: ISimulationSnapshot, events: IAudioEvents, buses: IAudioMixerBuses): void {
    this.triggerDoorAndMechanical(snapshot, events, buses);
    this.triggerSafetyAndRadio(events, buses);
    this.triggerWeatherAndAlerts(events, buses);
    this.triggerCabAndPaChimes(events, buses);
    this.triggerEmergencyAndColdDark(events, buses);
  }

  private triggerDoorAndMechanical(snapshot: ISimulationSnapshot, events: IAudioEvents, buses: IAudioMixerBuses): void {
    const { ctx, paDspBus, sipBus, trackEnvBus, pneumaticsBus, trainBus, soundpack } = buses;
    const modelId = snapshot.trainModel.id;
    const s81 = modelId === 'seria81';
    const paOut = paDspBus ?? sipBus;
    const pneuOut = pneumaticsBus ?? trainBus;
    const trackOut = trackEnvBus ?? trainBus;
    if (events.doorToggledTo === 'open') {
      if (!soundpack?.playTrainOneShot(modelId, 'door_pneumatics', pneuOut)) {
        if (s81) { playNoiseBurst(ctx, 0.46, 1780, 0.18, 0.0, pneuOut); playTone(ctx, 74, 0.095, 0.15, 'sine', 0.32, pneuOut); }
        else { playTone(ctx, 587, 0.16, 0.13, 'sine', 0, paOut); playNoiseBurst(ctx, 0.28, 1150, 0.1, 0.02, pneuOut); playTone(ctx, 84, 0.075, 0.09, 'sine', 0.24, pneuOut); }
      }
    } else if (events.doorToggledTo === 'closed') {
      if (!soundpack?.playTrainOneShot(modelId, 'door_close_chime', paOut)) {
        playDoorCloseBeeps(ctx, paOut, pneuOut, modelId);
      }
      if (!soundpack?.playTrainOneShot(modelId, 'door_pneumatics', pneuOut) && s81) {
        playNoiseBurst(ctx, 0.52, 1650, 0.18, 0.18, pneuOut); playTone(ctx, 68, 0.11, 0.16, 'sine', 0.52, pneuOut);
      }
    }
    if (events.brakeStopHiss || events.airReleaseHiss || events.pneumaticBrakeReleaseHiss) {
      if (!soundpack?.playTrainOneShot(modelId, 'brake_release_hiss', pneuOut)) {
        playNoiseBurst(ctx, s81 ? 0.68 : 0.45, s81 ? 1950 : 1550, s81 ? 0.17 : 0.1, 0, pneuOut);
      }
    }
    if (events.compressorAirDryerPurge) playAirDryerPurgeHiss(ctx, pneuOut, buses.pinkNoiseBuffer);
    if (events.springBrakeLockClank) playSpringBrakeLockClank(ctx, pneuOut);
    if (events.seria81CamshaftClack && s81) playSeria81CamshaftClack(ctx, pneuOut);
    else if (events.contactorClick) playContactorClick(ctx, pneuOut);
    if (events.wspValveHiss) { playNoiseBurst(ctx, 0.13, 2550, 0.13, 0, pneuOut); playTone(ctx, 290, 0.055, 0.04, 'triangle', 0.01, pneuOut); }
    if (events.railJointPulse) {
      if (!soundpack?.playGlobalOneShot('turnout_clack', trackOut)) {
        playGeometryRailJointClatter(ctx, snapshot.kinematics.speedKmh, events.railJointLoudness ?? 0.65, trackOut);
      }
    }
    if (events.wheelFlatThumpPulse) playWheelFlatThump(ctx, snapshot.kinematics.speedKmh, snapshot.depotLatheWash?.wheelFlatSeverity01 ?? 0.3, trackOut);
    if (events.depotGateMotorHum) { this.gateMotorTickSec += 0.05; if (this.gateMotorTickSec >= 0.45) { this.gateMotorTickSec = 0; playDepotGateMotorPulse(ctx, trackOut); } }
    if (events.latheCuttingActive) { this.latheTickSec += 0.05; if (this.latheTickSec >= 0.18) { this.latheTickSec = 0; playLatheCuttingPulse(ctx, trackOut); } }
    if (events.turnoutThud && !soundpack?.playGlobalOneShot('turnout_clack', trackOut)) playTurnoutThud(ctx, snapshot.kinematics.speedKmh, trackOut);
    if (events.turnoutBogiePulse) playBogieTurnoutClack(ctx, snapshot.kinematics.speedKmh, events.turnoutBogiePulse === 'front', trackOut);
    if (events.switchMotorThrow) playSwitchMotorThrow(ctx, trackOut);
    if (events.passingTrainWhoosh && ctx && trackOut) {
      const dopplerParams = computePassingAiDopplerParams(snapshot.kinematics.speedKmh, snapshot.oncomingTrain.speedMs, snapshot.trackProfile.outdoorBlend, true);
      playPassingAiDopplerAndThump(ctx, trackOut, dopplerParams);
    }
    if (events.wsBreakerTripArc) playWsArcTripSound(ctx, pneuOut, buses.alertsBus);
    if (events.wsBreakerCloseClunk) playWsBreakerCloseClunk(ctx, pneuOut);
    if (events.mcbBreakerSnap) playMcbBreakerSnap(ctx, pneuOut);
  }

  private triggerSafetyAndRadio(events: IAudioEvents, buses: IAudioMixerBuses): void {
    const { ctx, sipBus, paDspBus, alertsBus, radioDspChain } = buses;
    const radioOut = radioDspChain?.input ?? alertsBus;
    if (events.boardingCompleteChime || events.signalClearedChime) {
      playTone(ctx, 659, 0.14, 0.15, 'triangle', 0, paDspBus ?? sipBus);
      playTone(ctx, 880, 0.22, 0.14, 'triangle', 0.14, paDspBus ?? sipBus);
    }
    if (events.atpTriggered || events.sop2InterventionTriggered) playAtpAlarm(ctx, alertsBus);
    else if (events.sop2WarningBeep) { playTone(ctx, 1180, 0.09, 0.14, 'triangle', 0, alertsBus); playTone(ctx, 1420, 0.08, 0.12, 'triangle', 0.11, alertsBus); }
    else if (events.overspeedWarning || events.emergencyBrakeTriggered) playTone(ctx, 920, 0.14, 0.16, 'square', 0, alertsBus);
    if (events.czuwakAlertTriggered) playTone(ctx, 540, 0.035, 0.05, 'triangle', 0, alertsBus);
    if (events.czuwakBuzzerPulse) { playTone(ctx, 1840, 0.24, 0.24, 'sawtooth', 0, alertsBus); playTone(ctx, 920, 0.24, 0.15, 'square', 0, alertsBus); }
    if (events.czuwakAckChime) playTone(ctx, 760, 0.07, 0.13, 'sine', 0, alertsBus);
    if (events.doorFaultBeep) { playTone(ctx, 340, 0.14, 0.17, 'sawtooth', 0, alertsBus); playTone(ctx, 300, 0.18, 0.17, 'sawtooth', 0.18, alertsBus); }
    if (events.psdAlarmBeep) playPsdAlarmBeep(ctx, alertsBus);
    if (events.radioDispatchTriggered) { playRadioSquelch(ctx, radioOut); playRadioDoubleSquelch(ctx, radioDspChain); }
    if (events.radioAckChime) { playRadioRogerBeep(ctx, radioOut); playRadioDoubleSquelch(ctx, radioDspChain); }
    if (events.passengerIntercomRing) playPassengerIntercomBell(ctx, alertsBus);
  }

  private triggerWeatherAndAlerts(events: IAudioEvents, buses: IAudioMixerBuses): void {
    const { ctx, trackEnvBus, pneumaticsBus, alertsBus } = buses;
    const cabOut = pneumaticsBus ?? trackEnvBus;
    if (events.wiperSweepTick) { playNoiseBurst(ctx, 0.22, 620, 0.048, 0, cabOut); playTone(ctx, 145, 0.045, 0.028, 'sine', 0, cabOut); }
    if (events.thirdRailSparkCrackle) {
      playNoiseBurst(ctx, 0.045, 4200, 0.13, 0, trackEnvBus);
      playNoiseBurst(ctx, 0.06, 2600, 0.09, 0.032, trackEnvBus);
      playTone(ctx, 185, 0.05, 0.065, 'sawtooth', 0, trackEnvBus);
    }
    if (events.thunderRumbleTriggered) playThunderRumble(ctx, trackEnvBus);
    if (events.highBeamDimBonusChime) { playTone(ctx, 740, 0.09, 0.11, 'sine', 0, alertsBus); playTone(ctx, 987.77, 0.16, 0.12, 'sine', 0.085, alertsBus); }
  }

  private triggerCabAndPaChimes(events: IAudioEvents, buses: IAudioMixerBuses): void {
    const { ctx, pneumaticsBus, trackEnvBus, alertsBus, paDspBus, sipBus, radioDspChain, soundpack } = buses;
    const paOut = paDspBus ?? sipBus;
    if (events.nightCrewClearedChime || events.trackworkBhpChime) {
      playTone(ctx, 659.25, 0.1, 0.13, 'triangle', 0, alertsBus);
      playTone(ctx, 880, 0.12, 0.13, 'triangle', 0.09, alertsBus);
      playTone(ctx, 1174.66, 0.2, 0.14, 'sine', 0.18, alertsBus);
    }
    if (events.nightCrewViolationBuzz) { playTone(ctx, 220, 0.18, 0.18, 'sawtooth', 0, alertsBus); playTone(ctx, 185, 0.26, 0.18, 'sawtooth', 0.18, alertsBus); }
    if (events.powerOutageTriggered) { playContactorClick(ctx, pneumaticsBus); playTone(ctx, 260, 0.22, 0.13, 'sawtooth', 0.02, alertsBus); playTone(ctx, 130, 0.35, 0.12, 'sine', 0.12, alertsBus); }
    if (events.powerRestoredClick) { playContactorClick(ctx, pneumaticsBus); playTone(ctx, 520, 0.09, 0.11, 'triangle', 0.05, alertsBus); playTone(ctx, 780, 0.14, 0.12, 'sine', 0.12, alertsBus); }
    if (events.sipGongTriggered && !soundpack?.playGlobalOneShot('pa_gong', paOut)) playWarsawSipGong(ctx, paOut);
    if (events.paAnnouncementTriggered && !soundpack?.playGlobalOneShot('pa_gong', paOut)) playPaChime(ctx, paOut);
    if (events.cabSwitchChime || events.tcmsResolvedChime) {
      playNoiseBurst(ctx, 0.07, 920, 0.09, 0, pneumaticsBus);
      playTone(ctx, 523.25, 0.1, 0.12, 'triangle', 0.05, alertsBus);
      playTone(ctx, 783.99, 0.18, 0.14, 'sine', 0.15, alertsBus);
    }
    if (events.footstepSurface) playFootstepSound(ctx, events.footstepSurface, trackEnvBus);
    if (events.radioSquelchClick) { playRadioChannelClick(ctx, radioDspChain?.input ?? alertsBus); playRadioDoubleSquelch(ctx, radioDspChain); }
    if (events.inspectionCheckChime) playInspectionCheckChime(ctx, alertsBus);
    if (events.flashlightToggleClick) playFlashlightClick(ctx, alertsBus);
    if (events.somTaskChime) playSomTaskChime(ctx, alertsBus);
  }

  private triggerEmergencyAndColdDark(events: IAudioEvents, buses: IAudioMixerBuses): void {
    const { ctx, pneumaticsBus, alertsBus } = buses;
    if (events.tcmsFaultBeep) { playTone(ctx, 980, 0.11, 0.15, 'square', 0, alertsBus); playTone(ctx, 740, 0.15, 0.15, 'square', 0.13, alertsBus); }
    if (events.couplerLatchClank) {
      playContactorClick(ctx, pneumaticsBus);
      playNoiseBurst(ctx, 0.11, 1320, 0.18, 0.02, pneumaticsBus);
      playTone(ctx, 210, 0.14, 0.16, 'triangle', 0.01, pneumaticsBus);
      playTone(ctx, 640, 0.12, 0.14, 'sine', 0.12, alertsBus);
    }
    if (events.pneumaticCouplerHiss) playPneumaticCouplerHiss(ctx, pneumaticsBus);
    if (events.hermeticGateHydraulicsPulse) playHermeticGateHydraulics(ctx, pneumaticsBus);
    if (events.couplerDamageThud) {
      playNoiseBurst(ctx, 0.24, 480, 0.25, 0, pneumaticsBus);
      playTone(ctx, 92, 0.28, 0.22, 'sawtooth', 0, pneumaticsBus);
      playTone(ctx, 280, 0.22, 0.18, 'square', 0.08, alertsBus);
    }
    if (events.coldDarkBatteryClick) playColdDarkBatteryClick(ctx, alertsBus);
    if (events.coldDarkBreakerThump) playColdDarkBreakerThump(ctx, pneumaticsBus, alertsBus);
    if (events.coldDarkBrakeTestHiss) playColdDarkBrakeTestHiss(ctx, pneumaticsBus);
    if (events.coldDarkReadyChime) playColdDarkReadyChime(ctx, alertsBus);
    if (events.passengerBrakeAirHiss) playPassengerBrakeHiss(ctx, pneumaticsBus, alertsBus);
    if (events.passengerBrakeResolvedChime) playPassengerBrakeResolved(ctx, pneumaticsBus, alertsBus);
  }
}

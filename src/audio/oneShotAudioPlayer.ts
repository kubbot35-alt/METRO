import type { IAudioEvents, ISimulationSnapshot } from '../domain/types';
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
  playRailJointTaDam,
  playSwitchMotorThrow,
  playTone,
  playTurnoutThud,
  playWarsawSipGong,
} from './oneShotMechanicalSounds';
import { computePassingAiDopplerParams } from '../domain/spatialAcousticsMath';
import {
  playPassingAiDopplerAndThump,
  playWsArcTripSound,
  playWsBreakerCloseClunk,
} from './reverbAndDopplerAudio';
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
  readonly sipBus: AudioNode | null;
  readonly alertsBus: AudioNode | null;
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
    const { ctx, sipBus, trainBus } = buses;
    const s81 = snapshot.trainModel.id === 'seria81';
    if (events.doorToggledTo === 'open') {
      if (s81) { playNoiseBurst(ctx, 0.46, 1780, 0.17, 0.0, trainBus); playTone(ctx, 74, 0.095, 0.15, 'sine', 0.32, trainBus); }
      else { playTone(ctx, 587, 0.16, 0.14, 'sine', 0, sipBus); playNoiseBurst(ctx, 0.28, 1150, 0.1, 0.02, trainBus); playTone(ctx, 84, 0.075, 0.09, 'sine', 0.24, trainBus); }
    } else if (events.doorToggledTo === 'closed') {
      playDoorCloseBeeps(ctx, sipBus, trainBus, snapshot.trainModel.id);
      if (s81) { playNoiseBurst(ctx, 0.52, 1650, 0.18, 0.18, trainBus); playTone(ctx, 68, 0.11, 0.16, 'sine', 0.52, trainBus); }
    }
    if (events.brakeStopHiss || events.airReleaseHiss) playNoiseBurst(ctx, s81 ? 0.68 : 0.48, s81 ? 1950 : 1550, s81 ? 0.16 : 0.1, 0, trainBus);
    if (events.wspValveHiss) {
      playNoiseBurst(ctx, 0.13, 2550, 0.13, 0, trainBus);
      playTone(ctx, 290, 0.055, 0.04, 'triangle', 0.01, trainBus);
    }
    if (events.contactorClick) playContactorClick(ctx, trainBus);
    if (events.railJointPulse) playRailJointTaDam(ctx, snapshot.kinematics.speedKmh, trainBus);
    if (events.wheelFlatThumpPulse) {
      playWheelFlatThump(ctx, snapshot.kinematics.speedKmh, snapshot.depotLatheWash?.wheelFlatSeverity01 ?? 0.3, trainBus);
    }
    if (events.depotGateMotorHum) {
      this.gateMotorTickSec += 0.05;
      if (this.gateMotorTickSec >= 0.45) {
        this.gateMotorTickSec = 0;
        playDepotGateMotorPulse(ctx, trainBus);
      }
    }
    if (events.latheCuttingActive) {
      this.latheTickSec += 0.05;
      if (this.latheTickSec >= 0.18) {
        this.latheTickSec = 0;
        playLatheCuttingPulse(ctx, trainBus);
      }
    }
    if (events.turnoutThud) playTurnoutThud(ctx, snapshot.kinematics.speedKmh, trainBus);
    if (events.turnoutBogiePulse) playBogieTurnoutClack(ctx, snapshot.kinematics.speedKmh, events.turnoutBogiePulse === 'front', trainBus);
    if (events.switchMotorThrow) playSwitchMotorThrow(ctx, trainBus);
    if (events.passingTrainWhoosh && ctx && trainBus) {
      const dopplerParams = computePassingAiDopplerParams(
        snapshot.kinematics.speedKmh,
        snapshot.oncomingTrain.speedMs,
        snapshot.trackProfile.outdoorBlend,
        true,
      );
      playPassingAiDopplerAndThump(ctx, trainBus, dopplerParams);
    }
    if (events.wsBreakerTripArc) playWsArcTripSound(ctx, trainBus, buses.alertsBus);
    if (events.wsBreakerCloseClunk) playWsBreakerCloseClunk(ctx, trainBus);
    if (events.mcbBreakerSnap) playMcbBreakerSnap(ctx, trainBus);
  }

  private triggerSafetyAndRadio(events: IAudioEvents, buses: IAudioMixerBuses): void {
    const { ctx, sipBus, alertsBus } = buses;
    if (events.boardingCompleteChime || events.signalClearedChime) {
      playTone(ctx, 659, 0.14, 0.15, 'triangle', 0, sipBus);
      playTone(ctx, 880, 0.22, 0.14, 'triangle', 0.14, sipBus);
    }
    if (events.atpTriggered || events.sop2InterventionTriggered) playAtpAlarm(ctx, alertsBus);
    else if (events.sop2WarningBeep) {
      playTone(ctx, 1180, 0.09, 0.14, 'triangle', 0, alertsBus);
      playTone(ctx, 1420, 0.08, 0.12, 'triangle', 0.11, alertsBus);
    } else if (events.overspeedWarning || events.emergencyBrakeTriggered) playTone(ctx, 920, 0.14, 0.16, 'square', 0, alertsBus);
    if (events.czuwakAlertTriggered) playTone(ctx, 540, 0.035, 0.05, 'triangle', 0, alertsBus);
    if (events.czuwakBuzzerPulse) {
      playTone(ctx, 1840, 0.24, 0.24, 'sawtooth', 0, alertsBus);
      playTone(ctx, 920, 0.24, 0.15, 'square', 0, alertsBus);
    }
    if (events.czuwakAckChime) playTone(ctx, 760, 0.07, 0.13, 'sine', 0, alertsBus);
    if (events.doorFaultBeep) { playTone(ctx, 340, 0.14, 0.17, 'sawtooth', 0, alertsBus); playTone(ctx, 300, 0.18, 0.17, 'sawtooth', 0.18, alertsBus); }
    if (events.psdAlarmBeep) playPsdAlarmBeep(ctx, alertsBus);
    if (events.radioDispatchTriggered) playRadioSquelch(ctx, alertsBus);
    if (events.radioAckChime) playRadioRogerBeep(ctx, alertsBus);
    if (events.passengerIntercomRing) playPassengerIntercomBell(ctx, alertsBus);
  }

  private triggerWeatherAndAlerts(events: IAudioEvents, buses: IAudioMixerBuses): void {
    const { ctx, trainBus, trainGain, alertsBus } = buses;
    if (events.wiperSweepTick) { playNoiseBurst(ctx, 0.22, 620, 0.048, 0, trainGain); playTone(ctx, 145, 0.045, 0.028, 'sine', 0, trainGain); }
    if (events.thirdRailSparkCrackle) {
      playNoiseBurst(ctx, 0.045, 4200, 0.13, 0, trainBus);
      playNoiseBurst(ctx, 0.06, 2600, 0.09, 0.032, trainBus);
      playTone(ctx, 185, 0.05, 0.065, 'sawtooth', 0, trainBus);
    }
    if (events.thunderRumbleTriggered) playThunderRumble(ctx, trainGain ?? trainBus);
    if (events.highBeamDimBonusChime) { playTone(ctx, 740, 0.09, 0.11, 'sine', 0, alertsBus); playTone(ctx, 987.77, 0.16, 0.12, 'sine', 0.085, alertsBus); }
  }

  private triggerCabAndPaChimes(events: IAudioEvents, buses: IAudioMixerBuses): void {
    const { ctx, trainBus, trainGain, alertsBus, sipBus } = buses;
    if (events.nightCrewClearedChime || events.trackworkBhpChime) {
      playTone(ctx, 659.25, 0.1, 0.13, 'triangle', 0, alertsBus);
      playTone(ctx, 880, 0.12, 0.13, 'triangle', 0.09, alertsBus);
      playTone(ctx, 1174.66, 0.2, 0.14, 'sine', 0.18, alertsBus);
    }
    if (events.nightCrewViolationBuzz) { playTone(ctx, 220, 0.18, 0.18, 'sawtooth', 0, alertsBus); playTone(ctx, 185, 0.26, 0.18, 'sawtooth', 0.18, alertsBus); }
    if (events.powerOutageTriggered) { playContactorClick(ctx, trainBus); playTone(ctx, 260, 0.22, 0.13, 'sawtooth', 0.02, alertsBus); playTone(ctx, 130, 0.35, 0.12, 'sine', 0.12, alertsBus); }
    if (events.powerRestoredClick) { playContactorClick(ctx, trainBus); playTone(ctx, 520, 0.09, 0.11, 'triangle', 0.05, alertsBus); playTone(ctx, 780, 0.14, 0.12, 'sine', 0.12, alertsBus); }
    if (events.sipGongTriggered) playWarsawSipGong(ctx, sipBus);
    if (events.paAnnouncementTriggered) playPaChime(ctx, sipBus);
    if (events.cabSwitchChime || events.tcmsResolvedChime) {
      playNoiseBurst(ctx, 0.07, 920, 0.09, 0, trainGain);
      playTone(ctx, 523.25, 0.1, 0.12, 'triangle', 0.05, alertsBus);
      playTone(ctx, 783.99, 0.18, 0.14, 'sine', 0.15, alertsBus);
    }
    if (events.footstepSurface) playFootstepSound(ctx, events.footstepSurface, trainGain ?? trainBus);
    if (events.radioSquelchClick) playRadioChannelClick(ctx, alertsBus);
    if (events.inspectionCheckChime) playInspectionCheckChime(ctx, alertsBus);
    if (events.flashlightToggleClick) playFlashlightClick(ctx, alertsBus);
    if (events.somTaskChime) playSomTaskChime(ctx, alertsBus);
  }

  private triggerEmergencyAndColdDark(events: IAudioEvents, buses: IAudioMixerBuses): void {
    const { ctx, trainBus, alertsBus } = buses;
    if (events.tcmsFaultBeep) { playTone(ctx, 980, 0.11, 0.15, 'square', 0, alertsBus); playTone(ctx, 740, 0.15, 0.15, 'square', 0.13, alertsBus); }
    if (events.couplerLatchClank) {
      playContactorClick(ctx, trainBus);
      playNoiseBurst(ctx, 0.11, 1320, 0.18, 0.02, trainBus);
      playTone(ctx, 210, 0.14, 0.16, 'triangle', 0.01, trainBus);
      playTone(ctx, 640, 0.12, 0.14, 'sine', 0.12, alertsBus);
    }
    if (events.pneumaticCouplerHiss) playPneumaticCouplerHiss(ctx, trainBus);
    if (events.hermeticGateHydraulicsPulse) playHermeticGateHydraulics(ctx, trainBus);
    if (events.couplerDamageThud) {
      playNoiseBurst(ctx, 0.24, 480, 0.25, 0, trainBus);
      playTone(ctx, 92, 0.28, 0.22, 'sawtooth', 0, trainBus);
      playTone(ctx, 280, 0.22, 0.18, 'square', 0.08, alertsBus);
    }
    if (events.coldDarkBatteryClick) playColdDarkBatteryClick(ctx, alertsBus);
    if (events.coldDarkBreakerThump) playColdDarkBreakerThump(ctx, trainBus, alertsBus);
    if (events.coldDarkBrakeTestHiss) playColdDarkBrakeTestHiss(ctx, trainBus);
    if (events.coldDarkReadyChime) playColdDarkReadyChime(ctx, alertsBus);
    if (events.passengerBrakeAirHiss) playPassengerBrakeHiss(ctx, trainBus, alertsBus);
    if (events.passengerBrakeResolvedChime) playPassengerBrakeResolved(ctx, trainBus, alertsBus);
  }
}

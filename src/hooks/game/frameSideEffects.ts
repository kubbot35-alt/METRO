import type { IDailyShiftStreakState } from '../../domain/careerBackupService';
import type { IFreeCamDroneState } from '../../domain/freeCamDroneController';
import { localizeAnnouncement, localizeRadioDispatch } from '../../domain/i18nDynamic';
import type { ISavedTachographRecord } from '../../domain/lastTachographStorage';
import type { IReplayPlaybackState } from '../../domain/replayBufferSystem';
import { computeCourseRatingPercent } from '../../domain/weeklyRosterSystem';
import type { IWeeklyRosterState, RosterDayIndex } from '../../domain/weeklyRosterTypes';
import type {
  IAchievementRecord,
  IAchievementToast,
  IAudioEvents,
  ICourseXpReward,
  IDriverProfileStats,
  ILeaderboardEntry,
  ILineGhostRecord,
  IPhotoCameraState,
  ISimulationSnapshot,
  RouteDirection,
} from '../../domain/types';
import type { IGameRuntimeRefs } from './types';

export interface IFrameRunnerCallbacks {
  readonly setFps: (fps: number) => void;
  readonly setSnapshot: (snap: ISimulationSnapshot) => void;
  readonly setPhotoState: (pose: IPhotoCameraState) => void;
  readonly setRouteDirection: (dir: RouteDirection) => void;
  readonly setStartStationIndex: (idx: number) => void;
  readonly setActiveGhostRecord: (rec: ILineGhostRecord | null) => void;
  readonly setDriverProfile: (profile: IDriverProfileStats) => void;
  readonly setLastCourseXpReward: (reward: ICourseXpReward | null) => void;
  readonly setLeaderboard: (entries: readonly ILeaderboardEntry[]) => void;
  readonly setIsNewRecord: (isNew: boolean) => void;
  readonly setUnlockedAchievements: (records: readonly IAchievementRecord[]) => void;
  readonly setAchievementToast: (toast: IAchievementToast | null) => void;
  readonly setDailyShiftState?: (streak: IDailyShiftStreakState) => void;
  readonly setWeeklyRosterState?: (state: IWeeklyRosterState) => void;
  readonly setLastTachographRecord?: (rec: ISavedTachographRecord | null) => void;
  readonly setReplayState?: (state: IReplayPlaybackState) => void;
  readonly setFreeCamState?: (state: IFreeCamDroneState) => void;
  readonly reloadDailyContractsFromStorage?: () => void;
  readonly handlePauseToggle: () => void;
}

const TOAST_DURATION_SEC = 4.0;

export function applyGamepadRumbleEffect(
  refs: IGameRuntimeRefs,
  snap: ISimulationSnapshot,
  audioEvents?: IAudioEvents,
): void {
  const pad = refs.gamepad.current;
  const settings = refs.settingsRef.current;
  const scale = Math.max(0, Math.min(1, (settings.gamepadVibrationIntensity ?? 80) / 100));
  if (!settings.gamepadVibration || scale <= 0.01 || snap.phase !== 'playing' || !pad) {
    return;
  }
  if (audioEvents?.sop2InterventionTriggered || (snap.kinematics.emergencyBrake && snap.kinematics.speedKmh > 4)) {
    pad.triggerRumble(0.92 * scale, 0.55 * scale, 220);
  } else if (audioEvents?.turnoutBogiePulse && snap.kinematics.speedKmh > 6) {
    if (pad.triggerDoublePulse) pad.triggerDoublePulse(0.45 * scale, 0.65 * scale);
    else pad.triggerRumble(0.42 * scale, 0.6 * scale, 120);
  } else if (audioEvents?.passingTrainWhoosh && snap.kinematics.speedKmh > 12) {
    pad.triggerRumble(0.36 * scale, 0.72 * scale, 190);
  } else if (snap.weather.wheelSlipActive) {
    pad.triggerRumble(0.55 * scale, 0.82 * scale, 150);
  } else if (snap.kinematics.serviceBrake > 0.72 && snap.kinematics.speedKmh > 8) {
    pad.triggerRumble(0.52 * scale, 0.28 * scale, 130);
  } else if (snap.trackProfile.turnoutSwayFactor > 0.3 && snap.kinematics.speedKmh > 10) {
    pad.triggerRumble(0.24 * scale, 0.46 * scale, 110);
  }
}

function recordDutyLeaderboardRun(refs: IGameRuntimeRefs, cb: IFrameRunnerCallbacks, snap: ISimulationSnapshot): void {
  if (snap.gameMode !== 'duty' && snap.gameMode !== 'full_shift') {
    return;
  }
  const saved = refs.services.leaderboard.recordRun({
    score: snap.score,
    grade: snap.driverGrade,
    trainModelId: snap.trainModel.id,
    trainName: snap.trainModel.name,
    timeOfDayId: snap.timeOfDay.id,
    timeOfDayLabel: snap.timeOfDay.name,
  });
  cb.setLeaderboard(saved.entries);
  cb.setIsNewRecord(saved.isNewRecord);
}

export function recordGameOverEffects(refs: IGameRuntimeRefs, cb: IFrameRunnerCallbacks, snap: ISimulationSnapshot): void {
  if (snap.phase !== 'gameover' || refs.recordedGameOverRef.current) {
    return;
  }
  refs.recordedGameOverRef.current = true;
  cb.setActiveGhostRecord(refs.services.ghostRecords.recordIfBest(snap).record);
  const dailyBonus = refs.dailyShiftActiveRef.current && snap.gameMode !== 'passenger' && snap.gameMode !== 'trainspotting';
  const careerRes = refs.services.driverProfile.recordCompletedCourse(snap, dailyBonus ? 2 : 1);
  let latestProfile = careerRes.profile;
  const activeDay = refs.activeRosterDayRef.current;
  if (activeDay !== null && snap.gameMode !== 'passenger' && snap.gameMode !== 'trainspotting') {
    const ratingPct = computeCourseRatingPercent(snap.driverGrade, snap.score, snap.penaltiesCount);
    const outcome = refs.services.weeklyRoster.recordDayCompletion(activeDay, ratingPct);
    cb.setWeeklyRosterState?.(outcome.state);
    if (outcome.weeklyBonusAwardedNow && outcome.bonusXp > 0) {
      latestProfile = refs.services.driverProfile.addBonusXp(outcome.bonusXp);
      refs.audio.current?.playAchievementChime();
    }
    (refs.activeRosterDayRef as { current: RosterDayIndex | null }).current = null;
  }
  cb.setDriverProfile(latestProfile);
  cb.setLastCourseXpReward(careerRes.reward);
  if (dailyBonus) cb.setDailyShiftState?.(refs.services.dailyShift.recordCompletion());
  if (snap.gameMode !== 'passenger' && snap.gameMode !== 'trainspotting') {
    const hudMode = refs.settingsRef.current.hudMode ?? 'full';
    const avgStopError = snap.stationsServed > 0 ? snap.totalStopErrorM / snap.stationsServed : 9.9;
    const isM2 = snap.line.id === 'M2' || snap.line.id === 'M1_M2';
    const isM3 = snap.line.id === 'M3';
    const contractDeltas: Partial<Record<import('../../domain/dailyContractsCatalog').DailyContractMetricId, number>> = {
      vistula_regen_kwh: isM2 ? Math.max(0, snap.ecoDriving.regeneratedKwh) : 0,
      m3_psd_precise_stops: isM3 && avgStopError <= 0.45 ? snap.stationsServed : 0,
      seria81_cold_dark_no_hud_stops:
        snap.trainModel.id === 'seria81' && snap.coldDark.enabled && hudMode === 'clean' ? snap.stationsServed : 0,
      dead_zones_clean: snap.deadZone?.cleanPassesCount ?? 0,
      punctual_arrivals: Math.abs(snap.schedule.deviationSec) <= 30 ? snap.stationsServed : 0,
      eco_grade_a_run: snap.ecoDriving.grade === 'A' ? 1 : 0,
      smooth_comfort_stops: snap.comfort.currentPercent >= 92 ? snap.stationsServed : 0,
      wtp_synced_stations: snap.wtpLive?.enabled ? snap.stationsServed : 0,
    };
    const cRes = refs.services.dailyContracts.recordProgress(contractDeltas, 'add');
    if (cRes.xpAwardedNow > 0) {
      latestProfile = refs.services.driverProfile.addBonusXp(cRes.xpAwardedNow);
      cb.setDriverProfile(latestProfile);
      refs.audio.current?.playAchievementChime();
    }
    cb.reloadDailyContractsFromStorage?.();
  }
  cb.setLastTachographRecord?.(refs.services.lastTachograph.saveFromSnapshot(snap));
  if (careerRes.reward.rankedUp) refs.audio.current?.playAchievementChime();
  recordDutyLeaderboardRun(refs, cb, snap);
}

export function processAchievementsAndToastEffects(
  refs: IGameRuntimeRefs,
  cb: IFrameRunnerCallbacks,
  snap: ISimulationSnapshot,
  dt: number,
): void {
  if (snap.phase === 'playing' || snap.phase === 'gameover') {
    const unlocked = refs.services.achievements.evaluateAndUnlock(snap);
    if (unlocked.length > 0) {
      cb.setUnlockedAchievements(refs.services.achievements.getUnlockedRecords());
      refs.toastQueueRef.current.push(...unlocked);
      refs.audio.current?.playAchievementChime();
    }
  }
  stepAchievementToastTimer(refs, cb, dt);
}

function stepAchievementToastTimer(refs: IGameRuntimeRefs, cb: IFrameRunnerCallbacks, dt: number): void {
  const activeToast = refs.activeToastRef.current;
  if (activeToast) {
    const nextRem = activeToast.remainingSec - dt;
    refs.activeToastRef.current = nextRem <= 0 ? null : { ...activeToast, remainingSec: nextRem };
    if (nextRem <= 0) {
      cb.setAchievementToast(null);
    }
  }
  if (!refs.activeToastRef.current && refs.toastQueueRef.current.length > 0) {
    const nextSpec = refs.toastQueueRef.current.shift()!;
    const created: IAchievementToast = { spec: nextSpec, remainingSec: TOAST_DURATION_SEC };
    refs.activeToastRef.current = created;
    cb.setAchievementToast(created);
  }
}

let lastCustomPaAnnouncementId = -1;

export function syncAudioAndSpeechEffects(refs: IGameRuntimeRefs, snap: ISimulationSnapshot, events: IAudioEvents): void {
  const audio = refs.audio.current;
  const speech = refs.speech.current;
  audio?.update(snap, events);
  if (snap.phase !== 'playing' || !audio || !speech) {
    return;
  }
  const s = refs.settingsRef.current;
  if (s.voiceAnnouncerEnabled === false) {
    return;
  }
  const paRadioBusVol = s.masterVolume * (s.paRadioVolume ?? s.voiceVolume);
  const cabTx = snap.cabRadio?.lastTransmission ?? null;
  if (events.radioDispatchTriggered && snap.radio.active) {
    const loc = localizeRadioDispatch(s.language, snap.radio);
    speech.announce(10000 + snap.radio.messageId, loc.spokenText, audio.isMuted(), paRadioBusVol, s.language);
  } else if (cabTx && cabTx.channel !== 4) {
    const spoken = s.language === 'en' ? cabTx.replyEn : cabTx.replyPl;
    speech.announce(20000 + cabTx.id, spoken, audio.isMuted(), paRadioBusVol, s.language);
  } else if (snap.announcement) {
    if (snap.announcement.id !== lastCustomPaAnnouncementId) {
      const stationName = snap.currentStation.station.name;
      if (audio.playStationPaIfCustom?.(stationName)) {
        lastCustomPaAnnouncementId = snap.announcement.id;
        return;
      }
    }
    const loc = localizeAnnouncement(s.language, snap.announcement);
    const spoken = loc?.spokenText ?? snap.announcement.spokenText ?? snap.announcement.text;
    speech.announce(snap.announcement.id, spoken, audio.isMuted(), paRadioBusVol, s.language);
  }
}

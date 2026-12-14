import { getDailyShiftAssignment } from '../../domain/dailyShiftSystem';
import { getLicenseExamSpec } from '../../domain/examCatalog';
import { cycleHudVisibilityMode, getHudModeToastLabel } from '../../domain/hudVisibilityMode';
import { getMetroLineSpec } from '../../domain/routeData';
import type { SpecialModeCardId } from '../../domain/specialModesCatalog';
import type { ICustomScenarioSpec } from '../../domain/scenarioStudioTypes';
import type { StpPulloutActionId } from '../../domain/stpKabatyPulloutScenario';
import type { ExamId, HudVisibilityMode, IGameSettings, MetroLineId, RouteDirection, StoryScenarioId, TrainModelId } from '../../domain/types';
import type { IGameRuntimeRefs } from './types';

export interface IHudAndDailyDeps {
  readonly refs: IGameRuntimeRefs;
  readonly syncNow: () => void;
  readonly updateSettings: (partial: Partial<IGameSettings>) => void;
  readonly setHudToastText: (msg: string | null) => void;
  readonly setDailyShiftActive: (active: boolean) => void;
  readonly applyRouteVariant: (line: ReturnType<typeof getMetroLineSpec>, dir: RouteDirection, idx: number) => void;
  readonly selectTrainModel: (id: TrainModelId) => void;
  readonly startGame: () => void;
  readonly startAcademy: () => void;
  readonly startPassengerAto: () => void;
  readonly openLineBuilder: () => void;
  readonly startStationDutyPatrol?: () => void;
}

function showHudToast(deps: IHudAndDailyDeps, mode: HudVisibilityMode): void {
  const lang = deps.refs.settingsRef.current.language;
  deps.setHudToastText(getHudModeToastLabel(mode, lang));
  if (deps.refs.hudToastTimerRef.current !== null) {
    window.clearTimeout(deps.refs.hudToastTimerRef.current);
  }
  (deps.refs.hudToastTimerRef as { current: number | null }).current = window.setTimeout(() => {
    deps.setHudToastText(null);
  }, 2600);
}

function applyDailyShiftPreset(deps: IHudAndDailyDeps): void {
  const assignment = getDailyShiftAssignment();
  const lineId: MetroLineId = assignment.lineId === 'M2' ? 'M2' : assignment.lineId === 'M1_M2' ? 'M1_M2' : 'M1';
  deps.applyRouteVariant(getMetroLineSpec(lineId), 'normal', lineId === 'M1_M2' ? 11 : 0);
  deps.selectTrainModel(assignment.trainModelId);
  deps.refs.sim.current.setGameMode('duty');
  deps.refs.sim.current.setTimeOfDay(assignment.timeOfDayId);
  deps.refs.sim.current.setWeatherMode?.(assignment.weatherMode);
  deps.refs.dailyShiftActiveRef.current = true;
  deps.setDailyShiftActive(true);
}

function launchChallengeMode(
  deps: IHudAndDailyDeps,
  id:
    | 'rescue_towing'
    | 'rescue_vistula_m2'
    | 'night_service'
    | 'stadium_match'
    | 'homologation_test'
    | 'museum_night'
    | 'depot_shunting'
    | 'tunnel_evacuation',
): void {
  deps.refs.dailyShiftActiveRef.current = false;
  deps.setDailyShiftActive(false);
  if (id === 'stadium_match' || id === 'rescue_vistula_m2') {
    deps.applyRouteVariant(getMetroLineSpec('M2'), 'normal', 0);
  } else if (id === 'museum_night') {
    deps.applyRouteVariant(getMetroLineSpec('MUSEUM_NIGHT'), 'normal', 0);
    deps.selectTrainModel('seria81');
  } else if (id === 'depot_shunting') {
    deps.applyRouteVariant(getMetroLineSpec('M1'), 'normal', 0);
    deps.refs.sim.current.setDepotHallStart?.(true);
  }
  deps.refs.sim.current.setGameMode('challenge');
  deps.refs.sim.current.setChallenge?.(id);
  deps.startGame();
}

function launchLicenseExam(deps: IHudAndDailyDeps, examId: ExamId): void {
  const snap = deps.refs.sim.current.getSnapshot();
  if (snap.gameMode !== 'exam' && snap.gameMode !== 'academy') {
    deps.refs.preAcademyLineRef.current = snap.line;
    deps.refs.preAcademyModeRef.current = snap.gameMode;
  }
  deps.refs.dailyShiftActiveRef.current = false;
  deps.setDailyShiftActive(false);
  const spec = getLicenseExamSpec(examId);
  deps.refs.sim.current.setExam?.(examId);
  deps.refs.sim.current.setGameMode('exam');
  if (spec.forceMinimalHud) deps.updateSettings({ hudMode: 'minimal' });
  deps.startGame();
}

function launchStoryScenario(deps: IHudAndDailyDeps, scenarioId: StoryScenarioId): void {
  deps.refs.dailyShiftActiveRef.current = false;
  deps.setDailyShiftActive(false);
  deps.refs.audio.current?.unlock();
  deps.refs.input.current?.clearHeld();
  deps.refs.sim.current.startStoryScenario?.(scenarioId);
  deps.syncNow();
}

export function createHudAndDailyActions(deps: IHudAndDailyDeps) {
  const setHudMode = (mode: HudVisibilityMode): void => {
    deps.updateSettings({ hudMode: mode });
    if (deps.refs.sim.current.getSnapshot().phase === 'playing') {
      showHudToast(deps, mode);
    }
  };
  return {
    setHudMode,
    cycleHudMode: (): void => {
      if (deps.refs.sim.current.getSnapshot().phase !== 'playing') return;
      const current = deps.refs.settingsRef.current.hudMode ?? 'full';
      setHudMode(cycleHudVisibilityMode(current));
    },
    selectDailyShiftMode: (): void => { applyDailyShiftPreset(deps); deps.syncNow(); },
    startDailyShift: (): void => { applyDailyShiftPreset(deps); deps.startGame(); },
    startQuickDriveVarsoviaM1: (): void => {
      deps.refs.dailyShiftActiveRef.current = false;
      deps.setDailyShiftActive(false);
      deps.applyRouteVariant(getMetroLineSpec('M1'), 'normal', 0);
      deps.selectTrainModel('varsovia');
      deps.refs.sim.current.setGameMode('duty');
      deps.refs.sim.current.setStartupMode?.('quick');
      deps.refs.sim.current.setColdDarkStart?.(false);
      deps.refs.sim.current.setDepotHallStart?.(false);
      deps.startGame();
    },
    startLicenseExam: (examId: ExamId): void => launchLicenseExam(deps, examId),
    startStoryScenario: (scenarioId: StoryScenarioId): void => launchStoryScenario(deps, scenarioId),
    startStpKabatyPullout: (): void => {
      deps.refs.dailyShiftActiveRef.current = false;
      deps.setDailyShiftActive(false);
      deps.refs.audio.current?.unlock();
      deps.refs.input.current?.clearHeld();
      deps.refs.sim.current.startStpKabatyPullout?.();
      deps.syncNow();
    },
    stopStpKabatyPullout: (): void => {
      deps.refs.sim.current.stopStpKabatyPullout?.();
      deps.syncNow();
    },
    triggerStpPulloutAction: (action: StpPulloutActionId): void => {
      deps.refs.audio.current?.unlock();
      deps.refs.sim.current.triggerStpPulloutAction?.(action);
      deps.syncNow();
    },
    startCustomScenario: (spec: ICustomScenarioSpec): void => {
      deps.refs.dailyShiftActiveRef.current = false;
      deps.setDailyShiftActive(false);
      deps.refs.audio.current?.unlock();
      deps.refs.input.current?.clearHeld();
      deps.refs.sim.current.startCustomScenario?.(spec);
      deps.syncNow();
    },
    launchSpecialMode: (id: SpecialModeCardId): void => {
      if (id === 'station_duty') {
        if (deps.startStationDutyPatrol) {
          deps.startStationDutyPatrol();
          return;
        }
        deps.refs.dailyShiftActiveRef.current = false;
        deps.setDailyShiftActive(false);
        deps.refs.sim.current.setGameMode('station_duty');
        deps.startGame();
        return;
      }
      if (
        id === 'museum_night' ||
        id === 'rescue_vistula_m2' ||
        id === 'homologation_test' ||
        id === 'stadium_match' ||
        id === 'rescue_towing' ||
        id === 'night_service' ||
        id === 'depot_shunting' ||
        id === 'tunnel_evacuation'
      ) {
        return launchChallengeMode(deps, id);
      }
      if (id === 'academy') return deps.startAcademy();
      if (id === 'passenger_spotting') {
        return deps.refs.sim.current.getSnapshot().gameMode === 'trainspotting' ? deps.startGame() : deps.startPassengerAto();
      }
      if (id === 'line_builder') return deps.openLineBuilder();
      deps.refs.dailyShiftActiveRef.current = false;
      deps.setDailyShiftActive(false);
      deps.refs.sim.current.setGameMode('dispatcher');
      deps.startGame();
    },
  };
}

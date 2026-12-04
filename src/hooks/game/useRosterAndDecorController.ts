import { useCallback } from 'react';
import type { ICabDecorConfig } from '../../domain/cabDecorTypes';
import type { DynamicTimeRate } from '../../domain/dynamicCycleSystem';
import { getMetroLineSpec } from '../../domain/routeData';
import { WEEKLY_ROSTER_SCHEDULE } from '../../domain/weeklyRosterSystem';
import type { IWeeklyRosterState, RosterDayIndex } from '../../domain/weeklyRosterTypes';
import type { MetroLineId, RouteDirection, TrainModelId } from '../../domain/types';
import type { IGameRuntimeRefs } from './types';

export interface IRosterAndDecorDeps {
  readonly refs: IGameRuntimeRefs;
  readonly syncNow: () => void;
  readonly cabDecor: ICabDecorConfig;
  readonly setCabDecor: (cfg: ICabDecorConfig) => void;
  readonly weeklyRosterState: IWeeklyRosterState;
  readonly setWeeklyRosterState: (state: IWeeklyRosterState) => void;
  readonly dynamicTimeRate: DynamicTimeRate;
  readonly setDynamicTimeRate: (rate: DynamicTimeRate) => void;
  readonly setDailyShiftActive: (active: boolean) => void;
  readonly applyRouteVariant: (line: ReturnType<typeof getMetroLineSpec>, dir: RouteDirection, idx: number) => void;
  readonly selectTrainModel: (modelId: TrainModelId) => void;
  readonly startGame: () => void;
}

export interface IRosterAndDecorController {
  readonly cabDecor: ICabDecorConfig;
  readonly weeklyRosterState: IWeeklyRosterState;
  readonly dynamicTimeRate: DynamicTimeRate;
  setDynamicTimeRate: (rate: DynamicTimeRate) => void;
  updateCabDecor: (patch: Partial<ICabDecorConfig>) => void;
  startRosterDayShift: (dayIndex: RosterDayIndex) => void;
  resetWeeklyRoster: () => void;
  reloadRosterAndDecorFromStorage: () => void;
}

export function useRosterAndDecorController(deps: IRosterAndDecorDeps): IRosterAndDecorController {
  const { refs, syncNow, setCabDecor, setWeeklyRosterState, setDynamicTimeRateState } = {
    ...deps,
    setDynamicTimeRateState: deps.setDynamicTimeRate,
  };

  const setDynamicTimeRate = useCallback((rate: DynamicTimeRate): void => {
    (refs.dynamicTimeRateRef as { current: DynamicTimeRate }).current = rate;
    setDynamicTimeRateState(rate);
    refs.sim.current.setDynamicTimeRate?.(rate);
    syncNow();
  }, [refs, setDynamicTimeRateState, syncNow]);

  const updateCabDecor = useCallback((patch: Partial<ICabDecorConfig>): void => {
    const next = refs.services.cabDecor.save({ ...refs.services.cabDecor.load(), ...patch });
    setCabDecor(next);
    refs.renderer.current?.setCabDecorConfig?.(next);
    refs.renderer.current?.render();
  }, [refs, setCabDecor]);

  const startRosterDayShift = useCallback((dayIndex: RosterDayIndex): void => {
    const spec = WEEKLY_ROSTER_SCHEDULE.find((d) => d.dayIndex === dayIndex) ?? WEEKLY_ROSTER_SCHEDULE[0];
    refs.dailyShiftActiveRef.current = false;
    deps.setDailyShiftActive(false);
    (refs.activeRosterDayRef as { current: RosterDayIndex | null }).current = spec.dayIndex;
    const lineId: MetroLineId = spec.lineId;
    deps.applyRouteVariant(getMetroLineSpec(lineId), 'normal', lineId === 'M1_M2' ? 11 : 0);
    deps.selectTrainModel(spec.trainModelId);
    refs.sim.current.setGameMode(spec.gameMode);
    if (spec.challengeId) refs.sim.current.setChallenge?.(spec.challengeId);
    refs.sim.current.setTimeOfDay(spec.timeOfDayId);
    refs.sim.current.setWeatherMode?.(spec.weatherMode);
    refs.sim.current.setColdDarkStart?.(spec.coldDarkStart);
    refs.sim.current.setDepotHallStart?.(spec.depotHallStart);
    (refs.dynamicTimeRateRef as { current: DynamicTimeRate }).current = spec.dynamicTimeRate;
    setDynamicTimeRateState(spec.dynamicTimeRate);
    refs.sim.current.setDynamicTimeRate?.(spec.dynamicTimeRate);
    deps.startGame();
  }, [deps, refs, setDynamicTimeRateState]);

  const resetWeeklyRoster = useCallback((): void => {
    setWeeklyRosterState(refs.services.weeklyRoster.resetWeek());
  }, [refs, setWeeklyRosterState]);

  const reloadRosterAndDecorFromStorage = useCallback((): void => {
    setWeeklyRosterState(refs.services.weeklyRoster.loadState());
    const loadedDecor = refs.services.cabDecor.load();
    setCabDecor(loadedDecor);
    refs.renderer.current?.setCabDecorConfig?.(loadedDecor);
  }, [refs, setCabDecor, setWeeklyRosterState]);

  return {
    cabDecor: deps.cabDecor,
    weeklyRosterState: deps.weeklyRosterState,
    dynamicTimeRate: deps.dynamicTimeRate,
    setDynamicTimeRate,
    updateCabDecor,
    startRosterDayShift,
    resetWeeklyRoster,
    reloadRosterAndDecorFromStorage,
  };
}

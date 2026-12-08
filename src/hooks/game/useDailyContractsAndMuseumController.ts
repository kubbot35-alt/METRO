import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildDailyContractViewItems,
  type IDailyContractsState,
  type IDailyContractViewItem,
} from '../../domain/dailyContractsSystem';
import { getDailyContractSpec, type DailyContractMetricId } from '../../domain/dailyContractsCatalog';
import {
  clampMuseumOrbit,
  createInitialMuseumState,
  DEFAULT_MUSEUM_ORBIT,
  getMuseumHotspotSpec,
  type IMuseumShowroomState,
  type MuseumHotspotId,
  WARSAW_METRO_TIMELINE,
} from '../../domain/museumXrayCatalog';
import { getMetroLineSpec } from '../../domain/routeData';
import type { IDriverProfileStats, ISimulationSnapshot, MetroLineId, RouteDirection, TrainModelId } from '../../domain/types';
import type { IGameRuntimeRefs } from './types';

export interface IDailyContractsAndMuseumController {
  readonly dailyContractsState: IDailyContractsState;
  readonly dailyContractItems: readonly IDailyContractViewItem[];
  readonly museumState: IMuseumShowroomState;
  readonly somSelectedLineId: MetroLineId;
  readonly somSelectedStationIndex: number;
  enterMuseumMode: () => void;
  exitMuseumMode: () => void;
  toggleMuseumXray: () => void;
  selectMuseumHotspot: (id: MuseumHotspotId | null) => void;
  selectMuseumTimelineEvent: (id: string) => void;
  orbitMuseumByDelta: (yawDelta: number, pitchDelta: number, zoomDelta?: number) => void;
  resetMuseumCamera: () => void;
  selectSomLine: (lineId: MetroLineId) => void;
  selectSomStationIndex: (stationIndex: number) => void;
  startStationDutyPatrol: (lineId?: MetroLineId, stationIndex?: number) => void;
  toggleFlashlight: () => void;
  triggerTunnelInterventionTest: () => void;
  applyDailyContractQuickSetup: (contractId: DailyContractMetricId) => void;
  reloadDailyContractsFromStorage: () => void;
}

export interface IDailyContractsAndMuseumDeps {
  readonly refs: IGameRuntimeRefs;
  readonly snapshot: ISimulationSnapshot;
  readonly syncNow: () => void;
  readonly setDriverProfile: (profile: IDriverProfileStats) => void;
  readonly setDailyShiftActive: (active: boolean) => void;
  readonly applyRouteVariant: (line: ReturnType<typeof getMetroLineSpec>, dir: RouteDirection, idx: number) => void;
  readonly selectTrainModel: (id: TrainModelId) => void;
  readonly startGame: () => void;
}

export function useDailyContractsAndMuseumController(
  deps: IDailyContractsAndMuseumDeps,
): IDailyContractsAndMuseumController {
  const { refs, snapshot, syncNow, setDriverProfile, setDailyShiftActive, applyRouteVariant, selectTrainModel, startGame } = deps;
  const [dailyContractsState, setDailyContractsState] = useState<IDailyContractsState>(() =>
    refs.services.dailyContracts.load(),
  );
  const [museumState, setMuseumState] = useState<IMuseumShowroomState>(() => createInitialMuseumState());
  const [somSelectedLineId, setSomSelectedLineId] = useState<MetroLineId>('M1');
  const [somSelectedStationIndex, setSomSelectedStationIndex] = useState<number>(6);
  const prevSomTasksRef = useRef<number>(0);
  const prevTunnelResolvedRef = useRef<number>(0);
  const prevSomXpRef = useRef<number>(0);

  // Sync museum state to WebGL renderer
  useEffect(() => {
    refs.renderer.current?.setMuseumShowroomState?.(museumState);
    if (refs.renderer.current && snapshot.phase === 'title') {
      refs.renderer.current.update(refs.sim.current.getSnapshot(), 0);
      refs.renderer.current.render();
    }
  }, [museumState, refs, snapshot.phase]);

  // Auto-exit museum when leaving title phase
  useEffect(() => {
    if (snapshot.phase !== 'title' && museumState.active) {
      setMuseumState((prev) => ({ ...prev, active: false, xRayMode: false, selectedHotspotId: null }));
    }
  }, [museumState.active, snapshot.phase]);

  // Keep body walkAround flag synced for SOM Patrol / tunnel walk-around
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const isWalk = snapshot.phase === 'playing' && Boolean(snapshot.walkAround?.active);
    document.body.dataset.walkAround = isWalk ? '1' : '0';
  }, [snapshot.phase, snapshot.walkAround?.active]);

  // Live contract & XP tracking for SOM tasks and tunnel field repairs
  useEffect(() => {
    const somDone = snapshot.stationDuty?.tasksCompletedCount ?? 0;
    const somXp = snapshot.stationDuty?.earnedXp ?? 0;
    const tunnelDone = snapshot.tunnelIntervention?.resolvedCount ?? 0;

    if (somXp > prevSomXpRef.current) {
      const xpDiff = somXp - prevSomXpRef.current;
      prevSomXpRef.current = somXp;
      const updatedProfile = refs.services.driverProfile.addBonusXp(xpDiff);
      setDriverProfile(updatedProfile);
    } else if (somXp < prevSomXpRef.current) {
      prevSomXpRef.current = somXp;
    }

    if (somDone > prevSomTasksRef.current) {
      const diff = somDone - prevSomTasksRef.current;
      prevSomTasksRef.current = somDone;
      const res = refs.services.dailyContracts.recordProgress({ som_patrol_tasks: diff }, 'add');
      setDailyContractsState(res.state);
      if (res.xpAwardedNow > 0) {
        setDriverProfile(refs.services.driverProfile.addBonusXp(res.xpAwardedNow));
        refs.audio.current?.playAchievementChime();
      }
    } else if (somDone < prevSomTasksRef.current) {
      prevSomTasksRef.current = somDone;
    }

    if (tunnelDone > prevTunnelResolvedRef.current) {
      const diff = tunnelDone - prevTunnelResolvedRef.current;
      prevTunnelResolvedRef.current = tunnelDone;
      const res = refs.services.dailyContracts.recordProgress({ tunnel_interventions: diff }, 'add');
      setDailyContractsState(res.state);
      if (res.xpAwardedNow > 0) {
        setDriverProfile(refs.services.driverProfile.addBonusXp(res.xpAwardedNow));
        refs.audio.current?.playAchievementChime();
      }
    } else if (tunnelDone < prevTunnelResolvedRef.current) {
      prevTunnelResolvedRef.current = tunnelDone;
    }
  }, [
    refs,
    setDriverProfile,
    snapshot.stationDuty?.earnedXp,
    snapshot.stationDuty?.tasksCompletedCount,
    snapshot.tunnelIntervention?.resolvedCount,
  ]);

  const enterMuseumMode = useCallback((): void => {
    setMuseumState((prev) => ({ ...prev, active: true }));
  }, []);

  const exitMuseumMode = useCallback((): void => {
    setMuseumState((prev) => ({ ...prev, active: false, xRayMode: false, selectedHotspotId: null }));
  }, []);

  const toggleMuseumXray = useCallback((): void => {
    setMuseumState((prev) => ({ ...prev, active: true, xRayMode: !prev.xRayMode }));
  }, []);

  const selectMuseumHotspot = useCallback((id: MuseumHotspotId | null): void => {
    if (!id) {
      setMuseumState((prev) => ({ ...prev, selectedHotspotId: null }));
      return;
    }
    const spec = getMuseumHotspotSpec(id);
    if (!spec) return;
    const horiz = Math.max(0.5, Math.hypot(spec.cameraOffsetX, spec.cameraOffsetZ));
    const yawRad = Math.atan2(spec.cameraOffsetX, -spec.cameraOffsetZ);
    const pitchRad = Math.atan2(spec.cameraOffsetY, horiz);
    const dist = Math.hypot(spec.cameraOffsetX, spec.cameraOffsetY, spec.cameraOffsetZ);
    const clamped = clampMuseumOrbit(yawRad, pitchRad, Math.min(8.5, Math.max(5.8, dist)));
    setMuseumState((prev) => ({
      ...prev,
      active: true,
      xRayMode: true,
      selectedHotspotId: id,
      orbitYawRad: clamped.yawRad,
      orbitPitchRad: clamped.pitchRad,
      orbitDistanceM: clamped.distanceM,
    }));
  }, []);

  const selectMuseumTimelineEvent = useCallback((id: string): void => {
    const ev = WARSAW_METRO_TIMELINE.find((item) => item.id === id);
    if (!ev) return;
    selectTrainModel(ev.trainModelId);
    setMuseumState((prev) => ({ ...prev, active: true, selectedTimelineId: id }));
  }, [selectTrainModel]);

  const orbitMuseumByDelta = useCallback((yawDelta: number, pitchDelta: number, zoomDelta = 0): void => {
    setMuseumState((prev) => {
      if (!prev.active) return prev;
      const next = clampMuseumOrbit(
        prev.orbitYawRad + yawDelta,
        prev.orbitPitchRad + pitchDelta,
        prev.orbitDistanceM + zoomDelta,
      );
      return {
        ...prev,
        orbitYawRad: next.yawRad,
        orbitPitchRad: next.pitchRad,
        orbitDistanceM: next.distanceM,
      };
    });
  }, []);

  const resetMuseumCamera = useCallback((): void => {
    setMuseumState((prev) => ({
      ...prev,
      selectedHotspotId: null,
      orbitYawRad: DEFAULT_MUSEUM_ORBIT.yawRad,
      orbitPitchRad: DEFAULT_MUSEUM_ORBIT.pitchRad,
      orbitDistanceM: DEFAULT_MUSEUM_ORBIT.distanceM,
    }));
  }, []);

  const selectSomLine = useCallback((lineId: MetroLineId): void => {
    setSomSelectedLineId(lineId);
    const lineSpec = getMetroLineSpec(lineId);
    setSomSelectedStationIndex(Math.min(2, Math.max(0, lineSpec.stations.length - 1)));
  }, []);

  const selectSomStationIndex = useCallback((stationIndex: number): void => {
    setSomSelectedStationIndex(stationIndex);
  }, []);

  const startStationDutyPatrol = useCallback((lineId?: MetroLineId, stationIndex?: number): void => {
    const targetLineId = lineId ?? somSelectedLineId;
    const lineSpec = getMetroLineSpec(targetLineId);
    const idx = Math.max(0, Math.min(lineSpec.stations.length - 1, stationIndex ?? somSelectedStationIndex));
    setSomSelectedLineId(targetLineId);
    setSomSelectedStationIndex(idx);
    refs.dailyShiftActiveRef.current = false;
    setDailyShiftActive(false);
    applyRouteVariant(lineSpec, 'normal', 0);
    refs.sim.current.setGameMode('station_duty');
    refs.sim.current.setStationDutyStation?.(idx);
    startGame();
    if (typeof document !== 'undefined') document.body.dataset.walkAround = '1';
    syncNow();
  }, [applyRouteVariant, refs, setDailyShiftActive, somSelectedLineId, somSelectedStationIndex, startGame, syncNow]);

  const toggleFlashlight = useCallback((): void => {
    refs.audio.current?.unlock();
    if (refs.sim.current.toggleFlashlight) {
      refs.sim.current.toggleFlashlight();
      syncNow();
    }
  }, [refs, syncNow]);

  const triggerTunnelInterventionTest = useCallback((): void => {
    refs.audio.current?.unlock();
    if (refs.sim.current.forceTriggerTunnelIntervention?.()) {
      syncNow();
    }
  }, [refs, syncNow]);

  const applyDailyContractQuickSetup = useCallback((contractId: DailyContractMetricId): void => {
    const spec = getDailyContractSpec(contractId);
    if (spec.recommendStationDuty) {
      startStationDutyPatrol(spec.recommendedLineId ?? 'M1', 2);
      return;
    }
    if (spec.recommendedLineId) {
      applyRouteVariant(getMetroLineSpec(spec.recommendedLineId), 'normal', 0);
    }
    if (spec.recommendedTrainId) {
      selectTrainModel(spec.recommendedTrainId);
    }
    refs.sim.current.setGameMode('duty');
    if (spec.recommendColdDark) {
      refs.sim.current.setColdDarkStart?.(true);
    }
    syncNow();
  }, [applyRouteVariant, refs, selectTrainModel, startStationDutyPatrol, syncNow]);

  const reloadDailyContractsFromStorage = useCallback((): void => {
    setDailyContractsState(refs.services.dailyContracts.load());
  }, [refs]);

  return {
    dailyContractsState,
    dailyContractItems: buildDailyContractViewItems(dailyContractsState),
    museumState,
    somSelectedLineId,
    somSelectedStationIndex,
    enterMuseumMode,
    exitMuseumMode,
    toggleMuseumXray,
    selectMuseumHotspot,
    selectMuseumTimelineEvent,
    orbitMuseumByDelta,
    resetMuseumCamera,
    selectSomLine,
    selectSomStationIndex,
    startStationDutyPatrol,
    toggleFlashlight,
    triggerTunnelInterventionTest,
    applyDailyContractQuickSetup,
    reloadDailyContractsFromStorage,
  };
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  defaultHubSaveManager,
  getAcademyTrialById,
  isEditableElementTarget,
  safeExitPointerLock,
  SettingsStorageService,
  SurfaceCompanionBroadcaster,
  SurfaceControlsHelpModal,
  SurfaceOccPanel,
  SurfacePhotoModeOverlay,
  SurfaceZtmRadioModal,
  useI18n,
  type IOccJumpInTarget,
  type IPassengerTransferOption,
  type ISurfaceVehicleLiveryConfig,
  type SurfaceLicenseId,
} from '../../core';
import { AudioManager } from '../../audio/AudioManager';
import type { IHubModuleLaunchPreset } from '../../hub/hubTypes';
import {
  sharedCareerManager,
  type ICourseFinalizationResult,
} from '../../systems/CareerManager';
import { sharedIncidentManager } from '../../systems/IncidentManager';
import { createTramAudioEngine, type ITramAudioEngine } from './audio';
import {
  TramSimulationEngine,
  type ITramSimulationSnapshot,
  type TramCameraMode,
} from './physics';
import { getTramRouteCatalog } from './routes';
import { createTramSceneRenderer, type ITramSceneRenderer } from './scene';
import type { TramCabControlId } from './vehicles';
import {
  TramDriverCardModal,
  TramPauseModal,
  TramPlayingHud,
  TramTitleOverlay,
} from './ui';

export interface ITramsModuleProps {
  readonly initialQuickDriveLine9?: boolean;
  readonly initialLaunchPreset?: IHubModuleLaunchPreset;
  readonly onLaunchPreset?: (preset: IHubModuleLaunchPreset) => void;
  readonly onReturnToHub: () => void;
}

const CAMERA_CYCLE: readonly TramCameraMode[] = [
  'cab',
  'mirror_left',
  'mirror_right',
  'exterior',
  'pantograph',
  'cinematic',
];

export default function TramsModule({
  initialQuickDriveLine9 = false,
  initialLaunchPreset,
  onLaunchPreset,
  onReturnToHub,
}: ITramsModuleProps) {
  const { lang: language } = useI18n();
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TramSimulationEngine>(new TramSimulationEngine());
  const rendererRef = useRef<ITramSceneRenderer | null>(null);
  const audioRef = useRef<ITramAudioEngine | null>(null);
  const webAudioRef = useRef<AudioManager | null>(null);
  const companionRef = useRef<SurfaceCompanionBroadcaster | null>(null);
  const recordedGameoverRef = useRef<boolean>(false);
  const recordedLicenseRef = useRef<string | null>(null);
  const careerActiveRef = useRef<boolean>(false);
  const careerFinalizedRef = useRef<boolean>(false);
  const prevTramPosRef = useRef<number>(0);
  const prevTramElapsedRef = useRef<number>(0);
  const randomEventsEnabledRef = useRef<boolean>(new SettingsStorageService().load().randomEventsEnabled !== false);

  const [snapshot, setSnapshot] = useState<ITramSimulationSnapshot>(() => {
    const eng = engineRef.current;
    eng.setLine(initialLaunchPreset?.lineId === '9' ? '9' : '17');
    if (
      initialLaunchPreset?.vehicleId === 'konstal_105na' ||
      initialLaunchPreset?.vehicleId === 'pesa_120na_swing' ||
      initialLaunchPreset?.vehicleId === 'hyundai_140n_warsolino'
    ) {
      eng.setVehicle(initialLaunchPreset.vehicleId);
    }
    eng.setStartMode(
      initialLaunchPreset?.startMode === 'loop_quick'
        ? 'loop_quick'
        : 'depot_r3_cold_dark',
    );
    if (initialLaunchPreset?.jumpInWeather) {
      eng.setWeather(initialLaunchPreset.jumpInWeather);
    }
    if (initialLaunchPreset?.jumpInTimeOfDay) {
      eng.setTimeOfDay(initialLaunchPreset.jumpInTimeOfDay);
    }
    if (
      initialQuickDriveLine9 ||
      initialLaunchPreset?.quickDrive ||
      initialLaunchPreset?.academyTrialId ||
      initialLaunchPreset?.passengerMode
    ) {
      eng.startCourse({
        jumpInS: initialLaunchPreset?.jumpInS,
        jumpInSpeedKmh: initialLaunchPreset?.jumpInSpeedKmh,
        academyTrialId: initialLaunchPreset?.academyTrialId as SurfaceLicenseId | undefined,
        passengerMode: initialLaunchPreset?.passengerMode,
      });
    }
    return eng.getSnapshot();
  });
  const [liveries, setLiveries] = useState(() => defaultHubSaveManager.loadHubProfile().surfaceLiveries);
  const [unlockedLicenses, setUnlockedLicenses] = useState<readonly SurfaceLicenseId[]>(
    () => defaultHubSaveManager.loadHubProfile().surfaceLicenses ?? [],
  );
  const [muted, setMuted] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [hudHidden, setHudHidden] = useState<boolean>(false);
  const [photoModeActive, setPhotoModeActive] = useState<boolean>(false);
  const [photoFovDeg, setPhotoFovDeg] = useState<number>(58);
  const [photoRollDeg, setPhotoRollDeg] = useState<number>(0);
  const [photoSolarHour, setPhotoSolarHour] = useState<number>(13);
  const [helpModalOpen, setHelpModalOpen] = useState<boolean>(false);
  const [radioModalOpen, setRadioModalOpen] = useState<boolean>(false);
  const [occModalOpen, setOccModalOpen] = useState<boolean>(false);
  const [careerResult, setCareerResult] = useState<ICourseFinalizationResult | null>(null);

  const activeLivery: ISurfaceVehicleLiveryConfig = liveries[snapshot.selectedVehicle];

  const handleLiveryUpdated = useCallback((nextCfg: ISurfaceVehicleLiveryConfig): void => {
    setLiveries((prev) => ({ ...prev, [nextCfg.vehicleId]: nextCfg }));
  }, []);

  const executeCabControl = useCallback((ctrl: TramCabControlId | 'ztm_validator' | 'passenger_stop'): void => {
    const eng = engineRef.current;
    const audio = audioRef.current;
    if (ctrl === 'ztm_validator') {
      eng.validatePassengerTicket();
      return;
    }
    if (ctrl === 'passenger_stop') {
      eng.pressPassengerStop();
      return;
    }
    if (ctrl === 'tram_bell') {
      eng.setBellActive(true);
      audio?.triggerManualBellTap();
      setTimeout(() => eng.setBellActive(false), 260);
    } else if (ctrl === 'doors_toggle') eng.toggleDoors();
    else if (ctrl === 'doors_left') eng.toggleLeftDoors();
    else if (ctrl === 'doors_right') eng.toggleRightDoors();
    else if (ctrl === 'cab_switch') eng.switchActiveCab();
    else if (ctrl === 'doors_permit') eng.togglePassengerDoorPermit();
    else if (ctrl === 'turn_left') eng.setTurnSignal('left');
    else if (ctrl === 'turn_right') eng.setTurnSignal('right');
    else if (ctrl === 'pantograph_toggle') eng.togglePantograph();
    else if (ctrl === 'sanding_btn') eng.setSandingActive(!eng.getSnapshot().sandingActive);
    else if (ctrl === 'ws_breaker_btn') eng.resetWsBreaker();
    else if (ctrl === 'turnout_switch') eng.switchNearestTurnout();
    else if (ctrl === 'wipers_btn') eng.toggleWipers();
    else if (ctrl === 'hvac_toggle') eng.toggleHvac();
    else if (ctrl === 'defog_toggle') eng.toggleDefogger();
    else if (ctrl === 'battery_btn') eng.toggleBatteryConverter();
    else if (ctrl === 'czuwak_btn') eng.acknowledgeCzuwak();
    else if (ctrl === 'track_brake_mushroom') eng.triggerEmergencyTrackBrake();
    else if (ctrl === 'controller_lever') eng.adjustControllerNotch(0.2);
  }, []);

  useEffect(() => {
    document.body.dataset.state = snapshot.phase;
    if (snapshot.phase === 'gameover' && snapshot.driverCard && !recordedGameoverRef.current) {
      recordedGameoverRef.current = true;
      defaultHubSaveManager.recordModuleXp(
        'trams',
        snapshot.driverCard.xpEarned,
        snapshot.driverCard.distanceKm,
        {
          vehicleId: snapshot.selectedVehicle,
          coldDarkDepotId: snapshot.startMode === 'depot_r3_cold_dark' ? 'r3_mokotow' : undefined,
          flawless95:
            snapshot.driverCard.sbSignalViolations === 0 &&
            snapshot.driverCard.punctualityPct >= 95,
          endlessHalfTrips: snapshot.driverCard.completedHalfTrips,
          endlessMultiplier: snapshot.driverCard.shiftMultiplier,
        },
      );
      if (!careerFinalizedRef.current) {
        careerFinalizedRef.current = true;
        careerActiveRef.current = false;
        setCareerResult(
          sharedCareerManager.finalizeCourse({
            distanceKmOverride: snapshot.driverCard.distanceKm,
            fallbackPunctualityPct: snapshot.driverCard.punctualityPct,
            fallbackAvgStopErrorM: snapshot.driverCard.stopPrecisionAvgM,
          }),
        );
      }
    } else if (snapshot.phase === 'playing') {
      recordedGameoverRef.current = false;
      careerFinalizedRef.current = false;
    }

    if (
      snapshot.academyTrial.active &&
      snapshot.academyTrial.status === 'passed' &&
      snapshot.academyTrial.trialId &&
      recordedLicenseRef.current !== snapshot.academyTrial.trialId
    ) {
      recordedLicenseRef.current = snapshot.academyTrial.trialId;
      const spec = getAcademyTrialById(snapshot.academyTrial.trialId);
      const updated = defaultHubSaveManager.recordSurfaceLicense(
        'trams',
        snapshot.academyTrial.trialId,
        spec?.xpReward ?? 280,
      );
      setUnlockedLicenses(updated.surfaceLicenses ?? []);
    }
  }, [
    snapshot.phase,
    snapshot.driverCard,
    snapshot.selectedVehicle,
    snapshot.startMode,
    snapshot.academyTrial.active,
    snapshot.academyTrial.status,
    snapshot.academyTrial.trialId,
  ]);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return undefined;

    const sceneRenderer = createTramSceneRenderer(host);
    const audioEngine = createTramAudioEngine();
    const webAudio = new AudioManager();
    webAudio.attachUserGestureUnlock();
    const companion = new SurfaceCompanionBroadcaster();
    rendererRef.current = sceneRenderer;
    audioRef.current = audioEngine;
    webAudioRef.current = webAudio;
    companionRef.current = companion;

    const handleResize = (): void => {
      if (!host) return;
      sceneRenderer.resize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    let active = true;
    let lastMs = performance.now();
    let uiSyncBucket = 0;
    let lastSyncedPhase = engineRef.current.getSnapshot().phase;
    let prevDoorsOpen = false;

    const tick = (): void => {
      if (!active) return;
      const nowMs = performance.now();
      const dtSec = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      const snap = engineRef.current.step(dtSec);
      sceneRenderer.renderFrame(snap, nowMs / 1000);
      if (snap.phase === 'playing') {
        if (!careerActiveRef.current || snap.elapsedSec < prevTramElapsedRef.current) {
          careerActiveRef.current = true;
          careerFinalizedRef.current = false;
          randomEventsEnabledRef.current = new SettingsStorageService().load().randomEventsEnabled !== false;
          sharedCareerManager.beginCourse();
          sharedIncidentManager.beginCourse(randomEventsEnabledRef.current, snap.selectedLine);
          prevTramPosRef.current = snap.positionM;
          setCareerResult(null);
        }
        prevTramElapsedRef.current = snap.elapsedSec;
        const deltaM = Math.abs(snap.positionM - prevTramPosRef.current);
        prevTramPosRef.current = snap.positionM;
        const distanceKmDelta = deltaM > 0 && deltaM < 300 ? deltaM / 1000 : 0;
        sharedCareerManager.recordFrame({
          speedKmh: snap.speedKmh,
          speedLimitKmh: snap.splineSample.speedLimitKmh,
          emergencyBraking: snap.trackBrakeActive || snap.controllerNotch <= -0.9,
          distanceKmDelta,
        });

        audioEngine.update(snap, language);
        const doorsOpen =
          snap.doorState !== 'closed' || Boolean(snap.leftDoorsOpen || snap.rightDoorsOpen);
        sharedIncidentManager.update({
          dtSec,
          elapsedSec: snap.elapsedSec,
          distanceKmDelta,
          speedKmh: snap.speedKmh,
          anyDoorOpen: doorsOpen,
          atStopOrStation: Math.abs(snap.distanceToNextStopM) <= 35 || snap.canBoardAtStop,
          stopName: snap.nextStop.namePl,
          lineCode: snap.selectedLine,
          enabled: randomEventsEnabledRef.current,
        });
        if (doorsOpen && Math.abs(snap.distanceToNextStopM) <= 35) {
          sharedCareerManager.recordStopArrival(
            `tram:${snap.selectedLine}:${snap.nextStop.id}:${snap.currentStopIndex}`,
            Math.abs(snap.distanceToNextStopM),
            0,
          );
        }
        if (doorsOpen !== prevDoorsOpen) {
          prevDoorsOpen = doorsOpen;
          webAudio.triggerDoorSequence(doorsOpen ? 'open' : 'close');
        }
        webAudio.updateDrive(snap.speedKmh, 'tram', Math.abs(snap.controllerNotch));
      } else {
        webAudio.silenceDrive();
        if (snap.phase === 'title') {
          careerActiveRef.current = false;
          careerFinalizedRef.current = false;
        }
      }

      const cat = getTramRouteCatalog(snap.selectedLine);
      const liv = defaultHubSaveManager.loadHubProfile().surfaceLiveries[snap.selectedVehicle];
      const rawAspect = snap.nextSbSignal?.aspect ?? 'go_straight';
      const mappedAspect: 'stop' | 'attention' | 'go_straight' | 'go_branch' =
        rawAspect === 'stop'
          ? 'stop'
          : rawAspect === 'attention_blinking'
            ? 'attention'
            : rawAspect === 'go_left' || rawAspect === 'go_right'
              ? 'go_branch'
              : 'go_straight';
      if (snap.phase === 'playing') {
        const trialSpec = snap.academyTrial.trialId ? getAcademyTrialById(snap.academyTrial.trialId) : undefined;
        companion.publishIfDue(
          {
            activeModule: 'trams',
            timestampMs: nowMs,
            lineId: snap.selectedLine,
            lineNamePl:
              snap.selectedLine === '17'
                ? 'Linia 17: Zajezdnia R-3 Mokotów ↔ PKP Służewiec'
                : 'Linia 9: Pl. Narutowicza ↔ Wiatraczna',
            lineNameEn:
              snap.selectedLine === '17'
                ? 'Line 17: R-3 Mokotów Depot ↔ PKP Służewiec'
                : 'Line 9: Narutowicz Sq. ↔ Wiatraczna',
            vehicleId: snap.selectedVehicle,
            vehicleLabel:
              snap.selectedVehicle === 'konstal_105na'
                ? 'Konstal 105Na'
                : snap.selectedVehicle === 'hyundai_140n_warsolino'
                  ? 'Hyundai 140N Warsolino'
                  : 'Pesa 120Na Swing',
            fleetNumber: liv.fleetNumber,
            speedKmh: snap.speedKmh,
            speedLimitKmh: snap.splineSample.speedLimitKmh,
            lineVoltageV: snap.lineVoltageV,
            tractionCurrentA: snap.tractionCurrentA,
            pantographUp: snap.pantographUp,
            wsBreakerTripped: snap.wsBreakerTripped,
            contactorNotchStep: snap.contactorNotchStep,
            doorState: snap.doorState,
            nextStopNamePl: snap.nextStop.namePl,
            nextStopNameEn: snap.nextStop.nameEn,
            distanceToNextStopM: snap.distanceToNextStopM,
            nextSbSignalAspect: mappedAspect,
            nextSbSignalDistM: snap.nextSbSignal
              ? Math.max(0, Math.abs(snap.nextSbSignal.spec.distanceM - snap.positionM))
              : 0,
            turnoutDirection: snap.turnouts[0]?.currentDirection === 'loop' ? 'diverging' : 'straight',
            cabinTempC: snap.cabinEnv.cabinTempC,
            passengerComfortPct: snap.cabinEnv.passengerComfortPct,
            defoggerOn: snap.cabinEnv.defoggerOn,
            activeEventLabel: snap.cityEvents.activeKind,
            completedHalfTrips: snap.endlessShift.completedHalfTrips,
            shiftMultiplier: snap.endlessShift.shiftMultiplier,
            activeCab: snap.activeCab,
            leftDoorsOpen: snap.leftDoorsOpen,
            rightDoorsOpen: snap.rightDoorsOpen,
            collisionAssistActive: snap.collisionAssistWarning,
            academyTrialLabel: trialSpec ? trialSpec.titlePl : null,
            academyScorePct: snap.academyTrial.active ? snap.academyTrial.scorePct : null,
            occStatusSummary: snap.passengerMode.enabled
              ? snap.passengerMode.ticketValidated
                ? 'PASAŻER · BILET SKASOWANY ✓'
                : 'PASAŻER · SKASUJ BILET'
              : null,
            stops: cat.stops.map((s) => ({
              id: s.id,
              namePl: s.namePl,
              nameEn: s.nameEn,
              distanceM: s.distanceM,
            })),
          },
          nowMs,
        );
      }

      uiSyncBucket += 1;
      const phaseChanged = snap.phase !== lastSyncedPhase;
      if (phaseChanged || (snap.phase === 'playing' && uiSyncBucket % 3 === 0)) {
        lastSyncedPhase = snap.phase;
        setSnapshot(snap);
      }
      sceneRenderer.afterDraw(tick);
    };
    sceneRenderer.afterDraw(tick);

    const w = window as unknown as { __advance?: (ms: number) => void };
    w.__advance = (ms: number): void => {
      const steps = Math.max(1, Math.round(ms / 16));
      const stepSec = ms / 1000 / steps;
      let latest = engineRef.current.getSnapshot();
      for (let i = 0; i < steps; i += 1) {
        latest = engineRef.current.step(stepSec);
      }
      sceneRenderer.renderFrame(latest, performance.now() / 1000);
      setSnapshot(latest);
    };

    return () => {
      active = false;
      delete w.__advance;
      window.removeEventListener('resize', handleResize);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      companion.close();
      audioEngine.dispose();
      webAudio.dispose();
      sceneRenderer.dispose();
      rendererRef.current = null;
      audioRef.current = null;
      webAudioRef.current = null;
      companionRef.current = null;
      document.body.dataset.state = 'hub';
    };
  }, [language]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (isEditableElementTarget(e.target)) return;
      const eng = engineRef.current;
      const snap = eng.getSnapshot();

      if (e.key === 'F10') {
        e.preventDefault();
        safeExitPointerLock();
        setPhotoModeActive((prev) => {
          const next = !prev;
          if (!next) {
            setPhotoFovDeg(58);
            setPhotoRollDeg(0);
            rendererRef.current?.setCameraFov(58);
            rendererRef.current?.setCameraRollDeg(0);
            rendererRef.current?.setPhotoSolarHour(null);
          } else {
            const curTod = eng.getSnapshot().timeOfDay;
            const initHour = curTod === 'morning' ? 8.5 : curTod === 'sunset' ? 18.5 : curTod === 'night' ? 22.5 : 13;
            setPhotoSolarHour(initHour);
          }
          return next;
        });
        return;
      }

      if (e.key === 'Escape') {
        safeExitPointerLock();
        setHudHidden(false);
        setPhotoModeActive(false);
        setPhotoFovDeg(58);
        setPhotoRollDeg(0);
        setHelpModalOpen(false);
        setRadioModalOpen(false);
        rendererRef.current?.setCameraFov(58);
        rendererRef.current?.setCameraRollDeg(0);
        rendererRef.current?.setPhotoSolarHour(null);
        if (snap.phase === 'playing' || snap.phase === 'paused') {
          e.preventDefault();
          eng.togglePause();
          setSnapshot(eng.getSnapshot());
        }
        return;
      }
      if (snap.phase !== 'playing') return;

      const code = e.code;
      if (code === 'F1') {
        e.preventDefault();
        safeExitPointerLock();
        setHelpModalOpen((prev) => !prev);
        return;
      }
      if (code === 'KeyR' && !e.shiftKey) {
        e.preventDefault();
        if (sharedIncidentManager.resetSensorFault()) {
          return;
        }
        safeExitPointerLock();
        audioRef.current?.triggerRadioSquelch();
        setRadioModalOpen((prev) => !prev);
        return;
      }
      if (snap.passengerMode.enabled) {
        if (code === 'KeyE') {
          e.preventDefault();
          if (snap.passengerMode.phase === 'waiting_at_stop') eng.boardAsPassenger();
          else eng.validatePassengerTicket();
          setSnapshot(eng.getSnapshot());
          return;
        }
        if (code === 'Space') {
          e.preventDefault();
          if (snap.passengerMode.phase === 'onboard') eng.pressPassengerStop();
          setSnapshot(eng.getSnapshot());
          return;
        }
        if (code === 'KeyV') {
          if (snap.passengerMode.phase === 'onboard') eng.cyclePassengerSeatView();
          setSnapshot(eng.getSnapshot());
          return;
        }
      }
      if (code === 'KeyW' || code === 'ArrowUp') {
        e.preventDefault();
        if (snap.walkAround.active) {
          eng.moveWalkAround(0.8, 0, 0, 0);
        } else if (snap.trackBrakeActive) {
          eng.releaseEmergencyTrackBrake();
        } else {
          eng.stepControllerDetent(1);
        }
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        e.preventDefault();
        if (snap.walkAround.active) eng.moveWalkAround(-0.8, 0, 0, 0);
        else eng.stepControllerDetent(-1);
      } else if (code === 'Space') {
        e.preventDefault();
        eng.triggerEmergencyTrackBrake();
      } else if (code === 'KeyB') {
        e.preventDefault();
        eng.setBellActive(true);
      } else if (code === 'KeyH') {
        e.preventDefault();
        setHudHidden((prev) => !prev);
        return;
      } else if (code === 'KeyU') eng.toggleBatteryConverter();
      else if (code === 'KeyY') eng.acknowledgeCzuwak();
      else if (code === 'KeyT') eng.triggerEmergencyTrackBrake();
      else if (code === 'KeyD') eng.toggleDoors();
      else if (code === 'BracketLeft') eng.toggleLeftDoors();
      else if (code === 'BracketRight') eng.toggleRightDoors();
      else if (code === 'KeyK') eng.switchActiveCab();
      else if (code === 'KeyP') eng.togglePantograph();
      else if (code === 'KeyG') eng.resetWsBreaker();
      else if (code === 'KeyX') eng.setSandingActive(!snap.sandingActive);
      else if (code === 'KeyZ') eng.switchNearestTurnout();
      else if (code === 'KeyQ') eng.setTurnSignal('left');
      else if (code === 'KeyE') {
        if (snap.walkAround.active && snap.cityEvents.activeKind === 'jammed_turnout') {
          eng.performManualTurnoutThrow();
        } else {
          eng.setTurnSignal('right');
        }
      } else if (code === 'KeyV') eng.toggleWipers();
      else if (code === 'KeyO') eng.toggleHvac();
      else if (code === 'KeyF') eng.toggleDefogger();
      else if (code === 'KeyM') {
        setMuted((prev) => {
          const next = !prev;
          audioRef.current?.setMuted(next);
          webAudioRef.current?.unlock();
          webAudioRef.current?.setMuted(next);
          return next;
        });
      } else if (code === 'Digit1') {
        eng.setCameraMode('cab');
        rendererRef.current?.resetCameraLook();
      } else if (code === 'Digit2') eng.setCameraMode('mirror_left');
      else if (code === 'Digit3') eng.setCameraMode('mirror_right');
      else if (code === 'Digit4') eng.setCameraMode('exterior');
      else if (code === 'Digit5') eng.setCameraMode('pantograph');
      else if (code === 'Digit6') eng.setCameraMode('cinematic');
      else if (code === 'KeyC') eng.toggleWalkAround();
      setSnapshot(eng.getSnapshot());
    };

    const onKeyUp = (e: KeyboardEvent): void => {
      if (isEditableElementTarget(e.target)) return;
      if (e.code === 'KeyB') {
        engineRef.current.setBellActive(false);
        setSnapshot(engineRef.current.getSnapshot());
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const dragRef = useRef<{ mode: 'look' | 'lever' | null; lastX: number; lastY: number }>({
    mode: null,
    lastX: 0,
    lastY: 0,
  });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (snapshot.phase !== 'playing') return;
    // Right-mouse button (PPM) always enters smooth free-look without accidentally clicking switches
    if (e.button === 2) {
      e.preventDefault();
      dragRef.current = { mode: 'look', lastX: e.clientX, lastY: e.clientY };
      return;
    }
    const hit = rendererRef.current?.raycastCabControl(e.clientX, e.clientY) ?? null;
    if (hit === 'controller_lever') {
      dragRef.current = { mode: 'lever', lastX: e.clientX, lastY: e.clientY };
      return;
    }
    if (hit) {
      executeCabControl(hit);
      setSnapshot(engineRef.current.getSnapshot());
      return;
    }
    dragRef.current = { mode: 'look', lastX: e.clientX, lastY: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>): void => {
    const st = dragRef.current;
    if (!st.mode) return;
    const dx = e.clientX - st.lastX;
    const dy = e.clientY - st.lastY;
    st.lastX = e.clientX;
    st.lastY = e.clientY;
    if (st.mode === 'lever') {
      engineRef.current.adjustControllerNotch(-dy * 0.008);
      setSnapshot(engineRef.current.getSnapshot());
    } else if (st.mode === 'look') {
      rendererRef.current?.adjustCameraLook(-dx * 0.0042, -dy * 0.0036);
    }
  };

  const handlePointerUp = (): void => {
    dragRef.current.mode = null;
  };

  return (
    <main
      data-testid="trams-module-root"
      className="relative w-full h-full overflow-hidden bg-[#060911] select-none"
    >
      <div
        ref={canvasHostRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onContextMenu={(e) => e.preventDefault()}
        onDoubleClick={() => rendererRef.current?.resetCameraLook()}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {snapshot.phase === 'title' && (
        <TramTitleOverlay
          snapshot={snapshot}
          locale={language}
          liveryConfig={activeLivery}
          unlockedLicenses={unlockedLicenses}
          onLiveryConfigUpdated={handleLiveryUpdated}
          onStartService={() => {
            recordedLicenseRef.current = null;
            engineRef.current.startCourse();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onStartAcademyTrial={(trialId) => {
            recordedLicenseRef.current = null;
            engineRef.current.startCourse({ academyTrialId: trialId });
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onStartPassengerMode={() => {
            recordedLicenseRef.current = null;
            engineRef.current.startCourse({ passengerMode: true });
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onSelectVehicle={(v) => {
            engineRef.current.setVehicle(v);
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onSelectLine={(line) => {
            engineRef.current.setLine(line);
            if (line === '9' && engineRef.current.getSnapshot().startMode === 'depot_r3_cold_dark') {
              engineRef.current.setStartMode('loop_quick');
            }
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onSelectStartMode={(mode) => {
            if (mode === 'depot_r3_cold_dark' && engineRef.current.getSnapshot().selectedLine !== '17') {
              engineRef.current.setLine('17');
            }
            engineRef.current.setStartMode(mode);
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onSelectWeather={(w) => {
            engineRef.current.setWeather(w);
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onSelectTimeOfDay={(tod) => {
            engineRef.current.setTimeOfDay(tod);
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onSelectEventFrequency={(freq) => {
            engineRef.current.setEventFrequency(freq);
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onReturnToHub={onReturnToHub}
        />
      )}

      {snapshot.phase === 'playing' && !photoModeActive && !hudHidden && (
        <TramPlayingHud
          snapshot={snapshot}
          locale={language}
          muted={muted}
          dockCollapsed={dockCollapsed}
          onToggleDock={() => setDockCollapsed((p) => !p)}
          onHideHud={() => setHudHidden(true)}
          onToggleMute={() => {
            setMuted((p) => {
              const next = !p;
              audioRef.current?.setMuted(next);
              webAudioRef.current?.unlock();
              webAudioRef.current?.setMuted(next);
              return next;
            });
          }}
          onCycleCamera={() => {
            const idx = CAMERA_CYCLE.indexOf(snapshot.cameraMode);
            const next = CAMERA_CYCLE[(idx + 1) % CAMERA_CYCLE.length];
            engineRef.current.setCameraMode(next);
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onSetCamera={(m) => {
            engineRef.current.setCameraMode(m);
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onOpenPhotoMode={() => {
            safeExitPointerLock();
            const curTod = engineRef.current.getSnapshot().timeOfDay;
            const initHour = curTod === 'morning' ? 8.5 : curTod === 'sunset' ? 18.5 : curTod === 'night' ? 22.5 : 13;
            setPhotoSolarHour(initHour);
            setPhotoModeActive(true);
          }}
          onOpenHelpModal={() => {
            safeExitPointerLock();
            setHelpModalOpen(true);
          }}
          onPause={() => {
            safeExitPointerLock();
            engineRef.current.togglePause();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onReturnToHub={onReturnToHub}
          onReturnToTitle={() => {
            engineRef.current.returnToTitle();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onSetNotch={(n) => {
            engineRef.current.setControllerNotch(n);
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onBellDown={() => {
            engineRef.current.setBellActive(true);
            audioRef.current?.triggerManualBellTap();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onBellUp={() => {
            engineRef.current.setBellActive(false);
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onToggleDoors={() => {
            engineRef.current.toggleDoors();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onToggleLeftDoors={() => {
            engineRef.current.toggleLeftDoors();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onToggleRightDoors={() => {
            engineRef.current.toggleRightDoors();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onSwitchCab={() => {
            engineRef.current.switchActiveCab();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onTogglePermit={() => {
            engineRef.current.togglePassengerDoorPermit();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onTogglePantograph={() => {
            engineRef.current.togglePantograph();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onToggleBattery={() => {
            engineRef.current.toggleBatteryConverter();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onAcknowledgeCzuwak={() => {
            engineRef.current.acknowledgeCzuwak();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onTestBrake={() => {
            engineRef.current.setControllerNotch(-0.45);
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onResetBreaker={() => {
            engineRef.current.resetWsBreaker();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onToggleSanding={() => {
            engineRef.current.setSandingActive(!snapshot.sandingActive);
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onSwitchTurnout={() => {
            engineRef.current.switchNearestTurnout();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onToggleTurnSignal={(dir) => {
            engineRef.current.setTurnSignal(dir);
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onToggleWipers={() => {
            engineRef.current.toggleWipers();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onToggleHvac={() => {
            engineRef.current.toggleHvac();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onToggleDefogger={() => {
            engineRef.current.toggleDefogger();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onOpenRadio={() => {
            safeExitPointerLock();
            audioRef.current?.triggerRadioSquelch();
            setRadioModalOpen(true);
          }}
          onManualTurnoutThrow={() => {
            engineRef.current.performManualTurnoutThrow();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onTrackBrakeDown={() => {
            engineRef.current.triggerEmergencyTrackBrake();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onTrackBrakeUp={() => undefined}
          onPassengerBoard={() => {
            engineRef.current.boardAsPassenger();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onPassengerValidateTicket={() => {
            engineRef.current.validatePassengerTicket();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onPassengerPressStop={() => {
            engineRef.current.pressPassengerStop();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onPassengerCycleSeat={() => {
            engineRef.current.cyclePassengerSeatView();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onPassengerTransfer={(hub: IPassengerTransferOption) => {
            engineRef.current.alightAsPassenger();
            if (onLaunchPreset) {
              onLaunchPreset({
                moduleId: hub.targetModuleId,
                lineId: hub.targetLineId,
                vehicleId: hub.targetVehicleId,
                quickDrive: true,
                passengerMode: true,
                jumpInTimeOfDay: hub.targetLineId === 'N37' ? 'night' : 'noon',
              });
            }
          }}
        />
      )}

      {radioModalOpen && snapshot.phase === 'playing' && (
        <SurfaceZtmRadioModal
          locale={language}
          mode="trams"
          lineId={snapshot.selectedLine}
          fleetNumber={activeLivery.fleetNumber}
          eventState={snapshot.cityEvents}
          endlessState={snapshot.endlessShift}
          onCallNrPatrol={() => {
            audioRef.current?.triggerRadioSquelch();
            engineRef.current.callNrPatrolViaRadio();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onRequestShiftFinish={() => {
            audioRef.current?.triggerRadioSquelch();
            setRadioModalOpen(false);
            engineRef.current.finishEndlessShiftViaRadio();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onClose={() => setRadioModalOpen(false)}
        />
      )}

      {occModalOpen && (
        <div
          data-testid="tram-occ-modal-overlay"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-6 overflow-y-auto"
        >
          <div className="w-full max-w-6xl">
            <SurfaceOccPanel
              isModal
              onClose={() => setOccModalOpen(false)}
              onJumpIn={(target: IOccJumpInTarget) => {
                setOccModalOpen(false);
                if (onLaunchPreset) {
                  onLaunchPreset({
                    moduleId: target.moduleId,
                    lineId: target.lineId,
                    vehicleId: target.vehicleId,
                    quickDrive: true,
                    jumpInS: target.jumpInS,
                    jumpInSpeedKmh: target.jumpInSpeedKmh,
                    jumpInWeather: target.jumpInWeather,
                    jumpInTimeOfDay: target.jumpInTimeOfDay,
                  });
                } else if (target.moduleId === 'trams') {
                  if (target.lineId === '9' || target.lineId === '17') {
                    engineRef.current.setLine(target.lineId);
                  }
                  if (
                    target.vehicleId === 'pesa_120na_swing' ||
                    target.vehicleId === 'konstal_105na' ||
                    target.vehicleId === 'hyundai_140n_warsolino'
                  ) {
                    engineRef.current.setVehicle(target.vehicleId);
                  }
                  engineRef.current.setWeather(target.jumpInWeather);
                  engineRef.current.setTimeOfDay(target.jumpInTimeOfDay);
                  engineRef.current.startCourse({
                    jumpInS: target.jumpInS,
                    jumpInSpeedKmh: target.jumpInSpeedKmh,
                  });
                  setSnapshot(engineRef.current.getSnapshot());
                }
              }}
            />
          </div>
        </div>
      )}

      {photoModeActive && (
        <SurfacePhotoModeOverlay
          locale={language}
          vehicleLabel={
            snapshot.selectedVehicle === 'konstal_105na'
              ? `Konstal 105Na ${activeLivery.fleetNumber}`
              : snapshot.selectedVehicle === 'hyundai_140n_warsolino'
                ? `Hyundai 140N Warsolino ${activeLivery.fleetNumber}`
                : `Pesa 120Na Swing ${activeLivery.fleetNumber}`
          }
          lineLabel={`Linia ${snapshot.selectedLine}`}
          fovDeg={photoFovDeg}
          onChangeFovDeg={(nextFov) => {
            setPhotoFovDeg(nextFov);
            rendererRef.current?.setCameraFov(nextFov);
          }}
          rollDeg={photoRollDeg}
          onChangeRollDeg={(nextRoll) => {
            setPhotoRollDeg(nextRoll);
            rendererRef.current?.setCameraRollDeg(nextRoll);
          }}
          solarHour={photoSolarHour}
          onChangeSolarHour={(nextHour) => {
            setPhotoSolarHour(nextHour);
            rendererRef.current?.setPhotoSolarHour(nextHour);
          }}
          onCapturePng={() => rendererRef.current?.capturePhotoDataUrl() ?? null}
          onClosePhotoMode={() => {
            setPhotoModeActive(false);
            setPhotoFovDeg(58);
            setPhotoRollDeg(0);
            rendererRef.current?.setCameraFov(58);
            rendererRef.current?.setCameraRollDeg(0);
            rendererRef.current?.setPhotoSolarHour(null);
          }}
        />
      )}

      {helpModalOpen && (
        <SurfaceControlsHelpModal
          locale={language}
          vehicleId={snapshot.selectedVehicle}
          onClose={() => setHelpModalOpen(false)}
        />
      )}

      {snapshot.phase === 'paused' && (
        <TramPauseModal
          locale={language}
          selectedLine={snapshot.selectedLine}
          onResume={() => {
            engineRef.current.togglePause();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onOpenOcc={() => setOccModalOpen(true)}
          onRestart={() => {
            recordedLicenseRef.current = null;
            engineRef.current.startCourse();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onReturnToTitle={() => {
            engineRef.current.returnToTitle();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onReturnToHub={onReturnToHub}
        />
      )}

      {snapshot.phase === 'gameover' && snapshot.driverCard && (
        <TramDriverCardModal
          report={snapshot.driverCard}
          careerResult={careerResult}
          locale={language}
          selectedLine={snapshot.selectedLine}
          onPlayAgain={() => {
            careerFinalizedRef.current = false;
            setCareerResult(null);
            engineRef.current.startCourse();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onReturnToHub={onReturnToHub}
        />
      )}
    </main>
  );
}

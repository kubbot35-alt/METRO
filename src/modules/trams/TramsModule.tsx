import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  defaultHubSaveManager,
  isEditableElementTarget,
  safeExitPointerLock,
  SurfaceCompanionBroadcaster,
  SurfaceControlsHelpModal,
  SurfacePhotoModeOverlay,
  SurfaceZtmRadioModal,
  useI18n,
  type ISurfaceVehicleLiveryConfig,
} from '../../core';
import type { IHubModuleLaunchPreset } from '../../hub/hubTypes';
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
  readonly onReturnToHub: () => void;
}

const CAMERA_CYCLE: readonly TramCameraMode[] = ['cab', 'exterior', 'pantograph', 'mirror'];

export default function TramsModule({
  initialQuickDriveLine9 = false,
  initialLaunchPreset,
  onReturnToHub,
}: ITramsModuleProps) {
  const { lang: language } = useI18n();
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TramSimulationEngine>(new TramSimulationEngine());
  const rendererRef = useRef<ITramSceneRenderer | null>(null);
  const audioRef = useRef<ITramAudioEngine | null>(null);
  const companionRef = useRef<SurfaceCompanionBroadcaster | null>(null);
  const recordedGameoverRef = useRef<boolean>(false);

  const [snapshot, setSnapshot] = useState<ITramSimulationSnapshot>(() => {
    const eng = engineRef.current;
    if (initialLaunchPreset?.lineId === '17' || initialLaunchPreset?.lineId === '9') {
      eng.setLine(initialLaunchPreset.lineId);
    }
    if (
      initialLaunchPreset?.vehicleId === 'konstal_105na' ||
      initialLaunchPreset?.vehicleId === 'pesa_120na_swing' ||
      initialLaunchPreset?.vehicleId === 'hyundai_140n_warsolino'
    ) {
      eng.setVehicle(initialLaunchPreset.vehicleId);
    }
    if (
      initialLaunchPreset?.startMode === 'depot_r3_cold_dark' ||
      initialLaunchPreset?.startMode === 'loop_quick'
    ) {
      eng.setStartMode(initialLaunchPreset.startMode);
    }
    if (initialQuickDriveLine9 || initialLaunchPreset?.quickDrive) {
      eng.startCourse();
    }
    return eng.getSnapshot();
  });
  const [liveries, setLiveries] = useState(() => defaultHubSaveManager.loadHubProfile().surfaceLiveries);
  const [muted, setMuted] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [photoModeActive, setPhotoModeActive] = useState<boolean>(false);
  const [photoFovDeg, setPhotoFovDeg] = useState<number>(58);
  const [helpModalOpen, setHelpModalOpen] = useState<boolean>(false);
  const [radioModalOpen, setRadioModalOpen] = useState<boolean>(false);

  const activeLivery: ISurfaceVehicleLiveryConfig = liveries[snapshot.selectedVehicle];

  const handleLiveryUpdated = useCallback((nextCfg: ISurfaceVehicleLiveryConfig): void => {
    setLiveries((prev) => ({ ...prev, [nextCfg.vehicleId]: nextCfg }));
  }, []);

  const executeCabControl = useCallback((ctrl: TramCabControlId): void => {
    const eng = engineRef.current;
    const audio = audioRef.current;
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
    } else if (snapshot.phase === 'playing') {
      recordedGameoverRef.current = false;
    }
  }, [snapshot.phase, snapshot.driverCard, snapshot.selectedVehicle, snapshot.startMode]);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return undefined;

    const sceneRenderer = createTramSceneRenderer(host);
    const audioEngine = createTramAudioEngine();
    const companion = new SurfaceCompanionBroadcaster();
    rendererRef.current = sceneRenderer;
    audioRef.current = audioEngine;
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

    const tick = (): void => {
      if (!active) return;
      const nowMs = performance.now();
      const dtSec = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      const snap = engineRef.current.step(dtSec);
      sceneRenderer.renderFrame(snap, nowMs / 1000);
      if (snap.phase === 'playing') {
        audioEngine.update(snap, language);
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
        companion.publishIfDue(
          {
            activeModule: 'trams',
            timestampMs: nowMs,
            lineId: snap.selectedLine,
            lineNamePl:
              snap.selectedLine === '17'
                ? 'Linia 17: Służewiec / R-3 ↔ Rondo ONZ'
                : 'Linia 9: Pl. Narutowicza ↔ Wiatraczna',
            lineNameEn:
              snap.selectedLine === '17'
                ? 'Line 17: Służewiec / R-3 ↔ Rondo ONZ'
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
      companion.close();
      audioEngine.dispose();
      sceneRenderer.dispose();
      rendererRef.current = null;
      audioRef.current = null;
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
          if (!next) rendererRef.current?.setCameraFov(58);
          return next;
        });
        return;
      }

      if (e.key === 'Escape') {
        safeExitPointerLock();
        setPhotoModeActive(false);
        setHelpModalOpen(false);
        setRadioModalOpen(false);
        rendererRef.current?.setCameraFov(58);
        if (snap.phase === 'playing' || snap.phase === 'paused') {
          e.preventDefault();
          eng.togglePause();
          setSnapshot(eng.getSnapshot());
        }
        return;
      }
      if (snap.phase !== 'playing') return;

      const code = e.code;
      if (code === 'KeyH') {
        e.preventDefault();
        safeExitPointerLock();
        setHelpModalOpen((prev) => !prev);
        return;
      }
      if (code === 'KeyR') {
        e.preventDefault();
        safeExitPointerLock();
        audioRef.current?.triggerRadioSquelch();
        setRadioModalOpen((prev) => !prev);
        return;
      }
      if (code === 'KeyW' || code === 'ArrowUp') {
        e.preventDefault();
        if (snap.walkAround.active) eng.moveWalkAround(0.8, 0, 0, 0);
        else eng.adjustControllerNotch(0.15);
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        e.preventDefault();
        if (snap.walkAround.active) eng.moveWalkAround(-0.8, 0, 0, 0);
        else eng.adjustControllerNotch(-0.15);
      } else if (code === 'Space' || code === 'KeyB') {
        e.preventDefault();
        eng.setBellActive(true);
      } else if (code === 'KeyD') eng.toggleDoors();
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
          return next;
        });
      } else if (code === 'Digit1') eng.setCameraMode('cab');
      else if (code === 'Digit2') eng.setCameraMode('exterior');
      else if (code === 'Digit3') eng.setCameraMode('pantograph');
      else if (code === 'Digit4') eng.setCameraMode('mirror');
      else if (code === 'KeyC') eng.toggleWalkAround();
      setSnapshot(eng.getSnapshot());
    };

    const onKeyUp = (e: KeyboardEvent): void => {
      if (isEditableElementTarget(e.target)) return;
      if (e.code === 'Space' || e.code === 'KeyB') {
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
      rendererRef.current?.adjustCameraLook(-dx * 0.004, -dy * 0.004);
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
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {snapshot.phase === 'title' && (
        <TramTitleOverlay
          snapshot={snapshot}
          locale={language}
          liveryConfig={activeLivery}
          onLiveryConfigUpdated={handleLiveryUpdated}
          onStartService={() => {
            engineRef.current.startCourse();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onSelectVehicle={(v) => {
            engineRef.current.setVehicle(v);
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onSelectLine={(line) => {
            engineRef.current.setLine(line);
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onSelectStartMode={(mode) => {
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

      {snapshot.phase === 'playing' && !photoModeActive && (
        <TramPlayingHud
          snapshot={snapshot}
          locale={language}
          muted={muted}
          dockCollapsed={dockCollapsed}
          onToggleDock={() => setDockCollapsed((p) => !p)}
          onToggleMute={() => {
            setMuted((p) => {
              const next = !p;
              audioRef.current?.setMuted(next);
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
          onCapturePng={() => rendererRef.current?.capturePhotoDataUrl() ?? null}
          onClosePhotoMode={() => {
            setPhotoModeActive(false);
            setPhotoFovDeg(58);
            rendererRef.current?.setCameraFov(58);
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
          onRestart={() => {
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
          locale={language}
          selectedLine={snapshot.selectedLine}
          onPlayAgain={() => {
            engineRef.current.startCourse();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onReturnToHub={onReturnToHub}
        />
      )}
    </main>
  );
}

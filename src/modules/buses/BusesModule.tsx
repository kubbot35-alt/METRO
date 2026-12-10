import { useCallback, useEffect, useRef, useState } from 'react';
import {
  coreAssetRegistry,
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
import { AnnouncementSystem } from '../../audio/AnnouncementSystem';
import { AudioManager } from '../../audio/AudioManager';
import type { IHubModuleLaunchPreset } from '../../hub/hubTypes';
import {
  sharedCareerManager,
  type ICourseFinalizationResult,
} from '../../systems/CareerManager';
import { sharedIncidentManager } from '../../systems/IncidentManager';
import { createBusAudioEngine, type IBusAudioEngine } from './audio';
import { BusSimulationEngine, type IBusSimulationSnapshot } from './physics';
import { getBusRouteCatalog } from './routes';
import { createBusSceneRenderer, type IBusSceneRenderer } from './scene';
import { BusModals, BusPlayingHud, BusTitleOverlay } from './ui';
import { dispatchBusCabControlClick, handleBusKeyDown } from './ui/busInputController';

export interface IBusesModuleProps {
  readonly initialQuickDriveLine175?: boolean;
  readonly initialLaunchPreset?: IHubModuleLaunchPreset;
  readonly onLaunchPreset?: (preset: IHubModuleLaunchPreset) => void;
  readonly onReturnToHub: () => void;
}

export default function BusesModule({
  initialQuickDriveLine175 = false,
  initialLaunchPreset,
  onLaunchPreset,
  onReturnToHub,
}: IBusesModuleProps) {
  const { lang } = useI18n();
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BusSimulationEngine>(new BusSimulationEngine());
  const rendererRef = useRef<IBusSceneRenderer | null>(null);
  const audioRef = useRef<IBusAudioEngine | null>(null);
  const webAudioRef = useRef<AudioManager | null>(null);
  const announcementRef = useRef<AnnouncementSystem | null>(null);
  const companionRef = useRef<SurfaceCompanionBroadcaster | null>(null);
  const xpRecordedRef = useRef<boolean>(false);
  const recordedLicenseRef = useRef<string | null>(null);
  const careerActiveRef = useRef<boolean>(false);
  const careerFinalizedRef = useRef<boolean>(false);
  const prevBusSRef = useRef<number>(0);
  const prevBusElapsedRef = useRef<number>(0);
  const randomEventsEnabledRef = useRef<boolean>(new SettingsStorageService().load().randomEventsEnabled !== false);

  const [snapshot, setSnapshot] = useState<IBusSimulationSnapshot>(() => {
    const eng = engineRef.current;
    if (
      initialLaunchPreset?.lineId === '179' ||
      initialLaunchPreset?.lineId === '175' ||
      initialLaunchPreset?.lineId === 'N37'
    ) {
      eng.setLine(initialLaunchPreset.lineId);
    }
    if (
      initialLaunchPreset?.vehicleId === 'solaris_urbino_18_diesel' ||
      initialLaunchPreset?.vehicleId === 'solaris_urbino_12_electric' ||
      initialLaunchPreset?.vehicleId === 'ikarus_280'
    ) {
      eng.setVehicle(initialLaunchPreset.vehicleId);
    }
    if (
      initialLaunchPreset?.startMode === 'depot_r1_cold_dark' ||
      initialLaunchPreset?.startMode === 'loop_quick'
    ) {
      eng.setStartMode(initialLaunchPreset.startMode);
    }
    if (initialLaunchPreset?.jumpInWeather) {
      eng.setWeather(initialLaunchPreset.jumpInWeather);
    }
    if (initialLaunchPreset?.jumpInTimeOfDay) {
      eng.setTimeOfDay(initialLaunchPreset.jumpInTimeOfDay);
    }
    if (
      initialQuickDriveLine175 ||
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
  const [dockVisible, setDockVisible] = useState<boolean>(true);
  const [muted, setMuted] = useState<boolean>(false);
  const [photoModeActive, setPhotoModeActive] = useState<boolean>(false);
  const [photoFovDeg, setPhotoFovDeg] = useState<number>(58);
  const [photoRollDeg, setPhotoRollDeg] = useState<number>(0);
  const [photoSolarHour, setPhotoSolarHour] = useState<number>(13);
  const [helpModalOpen, setHelpModalOpen] = useState<boolean>(false);
  const [radioModalOpen, setRadioModalOpen] = useState<boolean>(false);
  const [occModalOpen, setOccModalOpen] = useState<boolean>(false);
  const [careerResult, setCareerResult] = useState<ICourseFinalizationResult | null>(null);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const activeLivery: ISurfaceVehicleLiveryConfig = liveries[snapshot.selectedVehicle];

  const handleLiveryUpdated = useCallback((nextCfg: ISurfaceVehicleLiveryConfig): void => {
    setLiveries((prev) => ({ ...prev, [nextCfg.vehicleId]: nextCfg }));
  }, []);

  const triggerHorn = useCallback((): void => {
    audioRef.current?.triggerManualHorn();
  }, []);

  const toggleMute = useCallback((): void => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      webAudioRef.current?.unlock();
      webAudioRef.current?.setMuted(next);
      announcementRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const repeatAnnouncement = useCallback((): void => {
    const snap = engineRef.current.getSnapshot();
    announcementRef.current?.repeatCurrentAnnouncement({
      mode: 'bus',
      stopName: snap.nextStop.namePl,
    });
  }, []);

  const toggleDock = useCallback((): void => {
    setDockVisible((prev) => !prev);
  }, []);

  const togglePhotoMode = useCallback((): void => {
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
        const curTod = engineRef.current.getSnapshot().timeOfDay;
        const initHour = curTod === 'morning' ? 8.5 : curTod === 'sunset' ? 18.5 : curTod === 'night' ? 22.5 : 13;
        setPhotoSolarHour(initHour);
      }
      return next;
    });
  }, []);

  const toggleHelpModal = useCallback((): void => {
    safeExitPointerLock();
    setHelpModalOpen((prev) => !prev);
  }, []);

  const toggleRadioModal = useCallback((): void => {
    safeExitPointerLock();
    audioRef.current?.triggerRadioSquelch();
    setRadioModalOpen((prev) => !prev);
  }, []);

  useEffect(() => {
    if (snapshot.phase === 'gameover' && snapshot.driverCard && !careerFinalizedRef.current) {
      careerFinalizedRef.current = true;
      careerActiveRef.current = false;
      const evaluated = sharedCareerManager.finalizeCourse({
        distanceKmOverride: snapshot.driverCard.distanceKm,
        fallbackPunctualityPct: snapshot.driverCard.punctualityPct,
        fallbackAvgStopErrorM: snapshot.driverCard.curbPrecisionAvgM,
      });
      setCareerResult(evaluated);
    } else if (snapshot.phase === 'playing') {
      careerFinalizedRef.current = false;
    }
  }, [snapshot.driverCard, snapshot.phase]);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    const engine = engineRef.current;
    const audio = createBusAudioEngine();
    const webAudio = new AudioManager();
    webAudio.attachUserGestureUnlock();
    const announcement = new AnnouncementSystem();
    const companion = new SurfaceCompanionBroadcaster();
    audioRef.current = audio;
    webAudioRef.current = webAudio;
    announcementRef.current = announcement;
    companionRef.current = companion;
    const sceneRenderer = createBusSceneRenderer(host);
    rendererRef.current = sceneRenderer;

    const handleResize = (): void => {
      sceneRenderer.resize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let lastMs = performance.now();
    let uiSyncAccumSec = 0;
    let titleElapsedSec = 0;
    let lastSyncedPhase = engine.getSnapshot().phase;
    let prevAnyDoorOpen = false;
    let pendingDepartureAnnounce = true;

    const tick = (nowMs: number): void => {
      const dtSec = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
      lastMs = nowMs;
      titleElapsedSec += dtSec;
      const snap = engine.step(dtSec);
      if (document.body.dataset.state !== snap.phase) {
        document.body.dataset.state = snap.phase;
      }
      if (snap.phase === 'playing') {
        if (!careerActiveRef.current || snap.elapsedSec < prevBusElapsedRef.current) {
          careerActiveRef.current = true;
          careerFinalizedRef.current = false;
          randomEventsEnabledRef.current = new SettingsStorageService().load().randomEventsEnabled !== false;
          sharedCareerManager.beginCourse();
          sharedIncidentManager.beginCourse(randomEventsEnabledRef.current, snap.selectedLine);
          prevBusSRef.current = snap.sM;
          setCareerResult(null);
        }
        prevBusElapsedRef.current = snap.elapsedSec;
        const deltaM = Math.abs(snap.sM - prevBusSRef.current);
        prevBusSRef.current = snap.sM;
        const distanceKmDelta = deltaM > 0 && deltaM < 300 ? deltaM / 1000 : 0;
        sharedCareerManager.recordFrame({
          speedKmh: snap.speedKmh,
          speedLimitKmh: snap.splineSample.speedLimitKmh,
          emergencyBraking: snap.brakeInput >= 0.9 || snap.absActive,
          distanceKmDelta,
        });

        audio.update(snap, lang);
        announcement.setCurrentTarget({
          mode: 'bus',
          stopName: snap.nextStop.namePl,
        });
        const anyDoorOpen =
          snap.doors.door1Open ||
          snap.doors.door2Open ||
          snap.doors.door3Open ||
          snap.doors.door4Open;
        sharedIncidentManager.update({
          dtSec,
          elapsedSec: snap.elapsedSec,
          distanceKmDelta,
          speedKmh: snap.speedKmh,
          anyDoorOpen,
          atStopOrStation: Math.abs(snap.distanceToNextStopM) <= 35 || snap.canBoardAtStop,
          stopName: snap.nextStop.namePl,
          lineCode: snap.selectedLine,
          enabled: randomEventsEnabledRef.current,
        });
        if (anyDoorOpen && Math.abs(snap.distanceToNextStopM) <= 35) {
          sharedCareerManager.recordStopArrival(
            `bus:${snap.selectedLine}:${snap.nextStop.id}:${snap.currentStopIndex}`,
            Math.abs(snap.projection.distanceToCurbM),
            0,
          );
        }
        if (anyDoorOpen !== prevAnyDoorOpen) {
          prevAnyDoorOpen = anyDoorOpen;
          if (anyDoorOpen) {
            pendingDepartureAnnounce = false;
          } else {
            pendingDepartureAnnounce = true;
          }
          webAudio.triggerDoorSequence(anyDoorOpen ? 'open' : 'close');
        }
        if (pendingDepartureAnnounce && !anyDoorOpen && Math.abs(snap.speedKmh) > 1.8) {
          pendingDepartureAnnounce = false;
          announcement.announceDepartureIfNew(
            {
              mode: 'bus',
              stopName: snap.nextStop.namePl,
            },
            `bus:${snap.selectedLine}:${snap.nextStop.id}`,
          );
        }
        webAudio.updateDrive(snap.speedKmh, 'bus_n37', snap.throttleInput);
      } else {
        webAudio.silenceDrive();
        pendingDepartureAnnounce = true;
        if (snap.phase === 'title') {
          careerActiveRef.current = false;
          careerFinalizedRef.current = false;
        }
      }
      if (snap.phase === 'gameover' && snap.driverCard && !xpRecordedRef.current) {
        xpRecordedRef.current = true;
        defaultHubSaveManager.recordModuleXp('buses', snap.driverCard.xpEarned, snap.driverCard.distanceKm, {
          vehicleId: snap.selectedVehicle,
          coldDarkDepotId: snap.startMode === 'depot_r1_cold_dark' ? 'r1_woronicza' : undefined,
          flawless95:
            snap.driverCard.trafficLightViolations === 0 &&
            snap.driverCard.onDemandMistakes === 0,
          endlessHalfTrips: snap.driverCard.completedHalfTrips,
          endlessMultiplier: snap.driverCard.shiftMultiplier,
        });
      } else if (snap.phase !== 'gameover') {
        xpRecordedRef.current = false;
      }

      if (
        snap.academyTrial.active &&
        snap.academyTrial.status === 'passed' &&
        snap.academyTrial.trialId &&
        recordedLicenseRef.current !== snap.academyTrial.trialId
      ) {
        recordedLicenseRef.current = snap.academyTrial.trialId;
        const spec = getAcademyTrialById(snap.academyTrial.trialId);
        const updatedProfile = defaultHubSaveManager.recordSurfaceLicense(
          'buses',
          snap.academyTrial.trialId,
          spec?.xpReward ?? 260,
        );
        setUnlockedLicenses(updatedProfile.surfaceLicenses ?? []);
      }

      if (snap.phase === 'playing') {
        const cat = getBusRouteCatalog(snap.selectedLine);
        const liv = defaultHubSaveManager.loadHubProfile().surfaceLiveries[snap.selectedVehicle];
        const trialSpec = snap.academyTrial.trialId ? getAcademyTrialById(snap.academyTrial.trialId) : undefined;
        companion.publishIfDue(
          {
            activeModule: 'buses',
            timestampMs: nowMs,
            lineId: snap.selectedLine,
            lineNamePl:
              snap.selectedLine === 'N37'
                ? 'Linia Nocna N37: Os. Kabaty ↔ Dw. Centralny (ZLOT)'
                : snap.selectedLine === '179'
                  ? 'Linia 179: Ursynów Płn. ↔ Os. Kabaty'
                  : 'Linia 175: Lotnisko Chopina ↔ Pl. Piłsudskiego',
            lineNameEn:
              snap.selectedLine === 'N37'
                ? 'Night Line N37: Os. Kabaty ↔ Central Station (ZLOT)'
                : snap.selectedLine === '179'
                  ? 'Line 179: Ursynów N. ↔ Os. Kabaty'
                  : 'Line 175: Chopin Airport ↔ Piłsudski Sq.',
            vehicleId: snap.selectedVehicle,
            vehicleLabel:
              snap.selectedVehicle === 'ikarus_280'
                ? 'Ikarus 280.26'
                : snap.selectedVehicle === 'solaris_urbino_18_diesel'
                  ? 'Solaris Urbino 18 Diesel'
                  : 'Solaris Urbino 12 Electric',
            fleetNumber: liv.fleetNumber,
            speedKmh: snap.speedKmh,
            speedLimitKmh: snap.splineSample.speedLimitKmh,
            gearLabel:
              snap.selectedVehicle === 'ikarus_280' && snap.gear === 'D'
                ? `${snap.ikarusGear ?? 1}B (${snap.engineRpm} RPM)`
                : snap.selectedVehicle === 'solaris_urbino_18_diesel' && snap.gear === 'D'
                  ? `D${snap.zfGear} (${snap.engineRpm} RPM)`
                  : snap.gear,
            engineRpm: snap.engineRpm,
            gearboxMode: snap.selectedVehicle === 'ikarus_280' ? (snap.ikarusGearboxMode ?? 'manual') : undefined,
            curbImpactActive: snap.curbImpactActive,
            engineRunning: snap.engineRunning,
            batterySocPct: snap.batterySocPct,
            dieselFuelPct: snap.dieselFuelPct,
            coolantTempC: snap.coolantTempC,
            airPressureBar: snap.airPressureBar,
            articulationAngleDeg: snap.articulationAngleDeg,
            antiJackknifeActive: snap.antiJackknifeActive,
            kneelingActive: snap.kneelingActive,
            doorsOpen: [
              snap.doors.door1Open,
              snap.doors.door2Open,
              snap.doors.door3Open,
              snap.doors.door4Open,
            ],
            onDemandMustStop: snap.onDemandState.mustStop,
            inBuspas: snap.projection.inBuspas,
            distanceToCurbM: snap.projection.distanceToCurbM,
            nextStopNamePl: snap.nextStop.namePl,
            nextStopNameEn: snap.nextStop.nameEn,
            distanceToNextStopM: snap.distanceToNextStopM,
            cabinTempC: snap.cabinEnv.cabinTempC,
            passengerComfortPct: snap.cabinEnv.passengerComfortPct,
            defoggerOn: snap.cabinEnv.defoggerOn,
            absActive: snap.absActive,
            activeEventLabel: snap.cityEvents.activeKind,
            completedHalfTrips: snap.endlessShift.completedHalfTrips,
            shiftMultiplier: snap.endlessShift.shiftMultiplier,
            nightGatheringCountdownSec:
              snap.selectedLine === 'N37' ? snap.nightGathering.countdownSec : null,
            nightGatheringTargetClock:
              snap.selectedLine === 'N37' ? snap.nightGathering.targetClockLabel : null,
            nightGatheringPhase:
              snap.selectedLine === 'N37' ? snap.nightGathering.phase : null,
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
              isOnDemand: s.isOnDemand,
            })),
          },
          nowMs,
        );
      }

      uiSyncAccumSec += dtSec;
      const phaseChanged = snap.phase !== lastSyncedPhase;
      if (phaseChanged || (snap.phase === 'playing' && uiSyncAccumSec >= 0.08)) {
        uiSyncAccumSec = 0;
        lastSyncedPhase = snap.phase;
        setSnapshot(snap);
      }
      sceneRenderer.renderFrame(snap, snap.phase === 'title' ? titleElapsedSec : snap.elapsedSec);
      sceneRenderer.afterDraw(() => {
        rafId = window.requestAnimationFrame(tick);
      });
    };

    rafId = window.requestAnimationFrame(tick);

    const win = window as unknown as { __advance?: (ms: number) => void };
    win.__advance = (ms: number): void => {
      const steps = Math.max(1, Math.round(ms / 40));
      const stepSec = ms / 1000 / steps;
      let latest = engine.getSnapshot();
      for (let i = 0; i < steps; i += 1) latest = engine.step(stepSec);
      document.body.dataset.state = latest.phase;
      setSnapshot(latest);
      sceneRenderer.renderFrame(latest, latest.elapsedSec);
    };

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      delete win.__advance;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      companion.close();
      audio.dispose();
      webAudio.dispose();
      announcement.cancel();
      webAudioRef.current = null;
      announcementRef.current = null;
      sceneRenderer.dispose();
      coreAssetRegistry.disposeModule('buses');
      document.body.dataset.state = 'hub';
    };
  }, [lang]);

  useEffect(() => {
    const engine = engineRef.current;
    const onKeyDown = (e: KeyboardEvent): void => {
      handleBusKeyDown(e, engine, {
        onToggleDock: toggleDock,
        onToggleMute: toggleMute,
        onRepeatAnnouncement: repeatAnnouncement,
        onTriggerHorn: triggerHorn,
        onTogglePhotoMode: togglePhotoMode,
        onToggleHelpModal: toggleHelpModal,
        onToggleRadio: toggleRadioModal,
        onResetIncidentSensor: () => sharedIncidentManager.resetSensorFault(),
      });
      setSnapshot(engine.getSnapshot());
    };
    const onKeyUp = (e: KeyboardEvent): void => {
      if (isEditableElementTarget(e.target)) return;
      if (e.key.toLowerCase() === 'b' || e.key === ' ') {
        engine.setHornActive(false);
        setSnapshot(engine.getSnapshot());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [repeatAnnouncement, toggleDock, toggleHelpModal, toggleMute, togglePhotoMode, toggleRadioModal, triggerHorn]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    if (snapshot.phase === 'playing' && !photoModeActive) {
      const target = renderer.raycastCabControl(e.clientX, e.clientY);
      if (target) {
        dispatchBusCabControlClick(engineRef.current, target, triggerHorn);
        setSnapshot(engineRef.current.getSnapshot());
        return;
      }
    }
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>): void => {
    const st = dragRef.current;
    if (!st.active) return;
    const dx = e.clientX - st.lastX;
    const dy = e.clientY - st.lastY;
    st.lastX = e.clientX;
    st.lastY = e.clientY;
    rendererRef.current?.adjustCameraLook(-dx * 0.004, -dy * 0.004);
  };

  const handleCanvasPointerUp = (): void => {
    dragRef.current.active = false;
  };

  const engine = engineRef.current;

  return (
    <main
      data-testid="buses-module-root"
      className="relative h-full w-full overflow-hidden bg-[#060911] select-none"
    >
      <div
        ref={canvasHostRef}
        data-testid="buses-canvas-host"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerLeave={handleCanvasPointerUp}
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />

      {snapshot.phase === 'title' && (
        <BusTitleOverlay
          snapshot={snapshot}
          liveryConfig={activeLivery}
          unlockedLicenses={unlockedLicenses}
          onLiveryConfigUpdated={handleLiveryUpdated}
          onSelectVehicle={(v) => {
            engine.setVehicle(v);
            setSnapshot(engine.getSnapshot());
          }}
          onSelectLine={(line) => {
            engine.setLine(line);
            setSnapshot(engine.getSnapshot());
          }}
          onSelectStartMode={(mode) => {
            engine.setStartMode(mode);
            setSnapshot(engine.getSnapshot());
          }}
          onSelectWeather={(w) => {
            engine.setWeather(w);
            setSnapshot(engine.getSnapshot());
          }}
          onSelectTimeOfDay={(tod) => {
            engine.setTimeOfDay(tod);
            setSnapshot(engine.getSnapshot());
          }}
          onSelectEventFrequency={(freq) => {
            engine.setEventFrequency(freq);
            setSnapshot(engine.getSnapshot());
          }}
          onStartShift={() => {
            recordedLicenseRef.current = null;
            engine.startCourse();
            setSnapshot(engine.getSnapshot());
          }}
          onStartAcademyTrial={(trialId) => {
            recordedLicenseRef.current = null;
            engine.startCourse({ academyTrialId: trialId });
            setSnapshot(engine.getSnapshot());
          }}
          onStartPassengerMode={() => {
            recordedLicenseRef.current = null;
            engine.startCourse({ passengerMode: true });
            setSnapshot(engine.getSnapshot());
          }}
          onReturnToHub={onReturnToHub}
        />
      )}

      {snapshot.phase === 'playing' && !photoModeActive && (
        <BusPlayingHud
          snapshot={snapshot}
          engine={engine}
          dockVisible={dockVisible}
          muted={muted}
          onToggleDock={toggleDock}
          onToggleMute={toggleMute}
          onRepeatAnnouncement={repeatAnnouncement}
          onTriggerHorn={triggerHorn}
          onOpenRadio={toggleRadioModal}
          onOpenPhotoMode={togglePhotoMode}
          onOpenHelpModal={toggleHelpModal}
          onPassengerTransfer={(hub: IPassengerTransferOption) => {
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
          onSyncSnapshot={() => setSnapshot(engine.getSnapshot())}
          onReturnToHub={onReturnToHub}
        />
      )}

      {radioModalOpen && snapshot.phase === 'playing' && (
        <SurfaceZtmRadioModal
          locale={lang}
          mode="buses"
          lineId={snapshot.selectedLine}
          fleetNumber={activeLivery.fleetNumber}
          eventState={snapshot.cityEvents}
          endlessState={snapshot.endlessShift}
          onCallNrPatrol={() => {
            audioRef.current?.triggerRadioSquelch();
            engine.callNrPatrolViaRadio();
            setSnapshot(engine.getSnapshot());
          }}
          onRequestShiftFinish={() => {
            audioRef.current?.triggerRadioSquelch();
            setRadioModalOpen(false);
            engine.finishEndlessShiftViaRadio();
            setSnapshot(engine.getSnapshot());
          }}
          onClose={() => setRadioModalOpen(false)}
        />
      )}

      {occModalOpen && (
        <div
          data-testid="bus-occ-modal-overlay"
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
                } else if (target.moduleId === 'buses') {
                  if (target.lineId === '175' || target.lineId === '179' || target.lineId === 'N37') {
                    engine.setLine(target.lineId);
                  }
                  if (
                    target.vehicleId === 'solaris_urbino_12_electric' ||
                    target.vehicleId === 'solaris_urbino_18_diesel' ||
                    target.vehicleId === 'ikarus_280'
                  ) {
                    engine.setVehicle(target.vehicleId);
                  }
                  engine.setWeather(target.jumpInWeather);
                  engine.setTimeOfDay(target.jumpInTimeOfDay);
                  engine.startCourse({
                    jumpInS: target.jumpInS,
                    jumpInSpeedKmh: target.jumpInSpeedKmh,
                  });
                  setSnapshot(engine.getSnapshot());
                }
              }}
            />
          </div>
        </div>
      )}

      {photoModeActive && (
        <SurfacePhotoModeOverlay
          locale={lang}
          vehicleLabel={
            snapshot.selectedVehicle === 'ikarus_280'
              ? `Ikarus 280.26 ${activeLivery.fleetNumber}`
              : snapshot.selectedVehicle === 'solaris_urbino_18_diesel'
                ? `Solaris Urbino 18 Diesel ${activeLivery.fleetNumber}`
                : `Solaris Urbino 12 Electric ${activeLivery.fleetNumber}`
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
          locale={lang}
          vehicleId={snapshot.selectedVehicle}
          onClose={() => setHelpModalOpen(false)}
        />
      )}

      <BusModals
        snapshot={snapshot}
        careerResult={careerResult}
        onResume={() => {
          engine.togglePause();
          setSnapshot(engine.getSnapshot());
        }}
        onOpenOcc={() => setOccModalOpen(true)}
        onRestartCourse={() => {
          recordedLicenseRef.current = null;
          careerFinalizedRef.current = false;
          setCareerResult(null);
          engine.startCourse();
          setSnapshot(engine.getSnapshot());
        }}
        onReturnToTitle={() => {
          careerFinalizedRef.current = false;
          setCareerResult(null);
          engine.returnToTitle();
          setSnapshot(engine.getSnapshot());
        }}
        onReturnToHub={onReturnToHub}
      />
    </main>
  );
}

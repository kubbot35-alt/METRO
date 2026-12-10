import { useCallback, useEffect, useRef, useState } from 'react';
import {
  coreAssetRegistry,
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
import { createBusAudioEngine, type IBusAudioEngine } from './audio';
import { BusSimulationEngine, type IBusSimulationSnapshot } from './physics';
import { getBusRouteCatalog } from './routes';
import { createBusSceneRenderer, type IBusSceneRenderer } from './scene';
import { BusModals, BusPlayingHud, BusTitleOverlay } from './ui';
import { dispatchBusCabControlClick, handleBusKeyDown } from './ui/busInputController';

export interface IBusesModuleProps {
  readonly initialQuickDriveLine175?: boolean;
  readonly initialLaunchPreset?: IHubModuleLaunchPreset;
  readonly onReturnToHub: () => void;
}

export default function BusesModule({
  initialQuickDriveLine175 = false,
  initialLaunchPreset,
  onReturnToHub,
}: IBusesModuleProps) {
  const { lang } = useI18n();
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BusSimulationEngine>(new BusSimulationEngine());
  const rendererRef = useRef<IBusSceneRenderer | null>(null);
  const audioRef = useRef<IBusAudioEngine | null>(null);
  const companionRef = useRef<SurfaceCompanionBroadcaster | null>(null);
  const xpRecordedRef = useRef<boolean>(false);

  const [snapshot, setSnapshot] = useState<IBusSimulationSnapshot>(() => {
    const eng = engineRef.current;
    if (initialLaunchPreset?.lineId === '179' || initialLaunchPreset?.lineId === '175') {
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
    if (initialQuickDriveLine175 || initialLaunchPreset?.quickDrive) {
      eng.startCourse();
    }
    return eng.getSnapshot();
  });
  const [liveries, setLiveries] = useState(() => defaultHubSaveManager.loadHubProfile().surfaceLiveries);
  const [dockVisible, setDockVisible] = useState<boolean>(true);
  const [muted, setMuted] = useState<boolean>(false);
  const [photoModeActive, setPhotoModeActive] = useState<boolean>(false);
  const [photoFovDeg, setPhotoFovDeg] = useState<number>(58);
  const [helpModalOpen, setHelpModalOpen] = useState<boolean>(false);
  const [radioModalOpen, setRadioModalOpen] = useState<boolean>(false);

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
      return next;
    });
  }, []);

  const toggleDock = useCallback((): void => {
    setDockVisible((prev) => !prev);
  }, []);

  const togglePhotoMode = useCallback((): void => {
    safeExitPointerLock();
    setPhotoModeActive((prev) => {
      const next = !prev;
      if (!next) rendererRef.current?.setCameraFov(58);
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
    const host = canvasHostRef.current;
    if (!host) return;
    const engine = engineRef.current;
    const audio = createBusAudioEngine();
    const companion = new SurfaceCompanionBroadcaster();
    audioRef.current = audio;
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

    const tick = (nowMs: number): void => {
      const dtSec = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
      lastMs = nowMs;
      titleElapsedSec += dtSec;
      const snap = engine.step(dtSec);
      if (document.body.dataset.state !== snap.phase) {
        document.body.dataset.state = snap.phase;
      }
      if (snap.phase === 'playing') {
        audio.update(snap, lang);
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

      if (snap.phase === 'playing') {
        const cat = getBusRouteCatalog(snap.selectedLine);
        const liv = defaultHubSaveManager.loadHubProfile().surfaceLiveries[snap.selectedVehicle];
        companion.publishIfDue(
          {
            activeModule: 'buses',
            timestampMs: nowMs,
            lineId: snap.selectedLine,
            lineNamePl:
              snap.selectedLine === '179'
                ? 'Linia 179: Ursynów Płn. ↔ Os. Kabaty'
                : 'Linia 175: Lotnisko Chopina ↔ Pl. Piłsudskiego',
            lineNameEn:
              snap.selectedLine === '179'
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
      companion.close();
      audio.dispose();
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
        onTriggerHorn: triggerHorn,
        onTogglePhotoMode: togglePhotoMode,
        onToggleHelpModal: toggleHelpModal,
        onToggleRadio: toggleRadioModal,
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
  }, [toggleDock, toggleHelpModal, toggleMute, togglePhotoMode, toggleRadioModal, triggerHorn]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const target = renderer.raycastCabControl(e.clientX, e.clientY);
    if (target) {
      dispatchBusCabControlClick(engineRef.current, target, triggerHorn);
      setSnapshot(engineRef.current.getSnapshot());
    }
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
        className="h-full w-full"
      />

      {snapshot.phase === 'title' && (
        <BusTitleOverlay
          snapshot={snapshot}
          liveryConfig={activeLivery}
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
            engine.startCourse();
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
          onTriggerHorn={triggerHorn}
          onOpenRadio={toggleRadioModal}
          onOpenPhotoMode={togglePhotoMode}
          onOpenHelpModal={toggleHelpModal}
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
          locale={lang}
          vehicleId={snapshot.selectedVehicle}
          onClose={() => setHelpModalOpen(false)}
        />
      )}

      <BusModals
        snapshot={snapshot}
        onResume={() => {
          engine.togglePause();
          setSnapshot(engine.getSnapshot());
        }}
        onRestartCourse={() => {
          engine.startCourse();
          setSnapshot(engine.getSnapshot());
        }}
        onReturnToTitle={() => {
          engine.returnToTitle();
          setSnapshot(engine.getSnapshot());
        }}
        onReturnToHub={onReturnToHub}
      />
    </main>
  );
}

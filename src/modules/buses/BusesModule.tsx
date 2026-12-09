import { useCallback, useEffect, useRef, useState } from 'react';
import { coreAssetRegistry, defaultHubSaveManager, useI18n } from '../../core';
import { createBusAudioEngine, type IBusAudioEngine } from './audio';
import { BusSimulationEngine, type IBusSimulationSnapshot } from './physics';
import { createBusSceneRenderer, type IBusSceneRenderer } from './scene';
import { BusModals, BusPlayingHud, BusTitleOverlay } from './ui';
import { dispatchBusCabControlClick, handleBusKeyDown } from './ui/busInputController';

export interface IBusesModuleProps {
  readonly initialQuickDriveLine175?: boolean;
  readonly onReturnToHub: () => void;
}

export default function BusesModule({
  initialQuickDriveLine175 = false,
  onReturnToHub,
}: IBusesModuleProps) {
  const { lang } = useI18n();
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BusSimulationEngine>(new BusSimulationEngine());
  const rendererRef = useRef<IBusSceneRenderer | null>(null);
  const audioRef = useRef<IBusAudioEngine | null>(null);
  const xpRecordedRef = useRef<boolean>(false);

  const [snapshot, setSnapshot] = useState<IBusSimulationSnapshot>(() => {
    const eng = engineRef.current;
    if (initialQuickDriveLine175) eng.startCourse();
    return eng.getSnapshot();
  });
  const [dockVisible, setDockVisible] = useState<boolean>(true);
  const [muted, setMuted] = useState<boolean>(false);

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

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    const engine = engineRef.current;
    const audio = createBusAudioEngine();
    audioRef.current = audio;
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

    const tick = (nowMs: number): void => {
      const dtSec = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
      lastMs = nowMs;
      titleElapsedSec += dtSec;
      const snap = engine.step(dtSec);
      document.body.dataset.state = snap.phase;
      audio.update(snap, lang);
      if (snap.phase === 'gameover' && snap.driverCard && !xpRecordedRef.current) {
        xpRecordedRef.current = true;
        defaultHubSaveManager.recordModuleXp('buses', snap.driverCard.xpEarned, snap.driverCard.distanceKm);
      } else if (snap.phase !== 'gameover') {
        xpRecordedRef.current = false;
      }
      uiSyncAccumSec += dtSec;
      if (uiSyncAccumSec >= 0.08) {
        uiSyncAccumSec = 0;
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
      audio.dispose();
      sceneRenderer.dispose();
      coreAssetRegistry.disposeModule('buses');
    };
  }, [lang]);

  useEffect(() => {
    const engine = engineRef.current;
    const onKeyDown = (e: KeyboardEvent): void => {
      handleBusKeyDown(e, engine, {
        onToggleDock: toggleDock,
        onToggleMute: toggleMute,
        onTriggerHorn: triggerHorn,
      });
      setSnapshot(engine.getSnapshot());
    };
    const onKeyUp = (e: KeyboardEvent): void => {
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
  }, [toggleDock, toggleMute, triggerHorn]);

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
          onStartShift={() => {
            engine.startCourse();
            setSnapshot(engine.getSnapshot());
          }}
          onReturnToHub={onReturnToHub}
        />
      )}

      {snapshot.phase === 'playing' && (
        <BusPlayingHud
          snapshot={snapshot}
          engine={engine}
          dockVisible={dockVisible}
          muted={muted}
          onToggleDock={toggleDock}
          onToggleMute={toggleMute}
          onTriggerHorn={triggerHorn}
          onReturnToHub={onReturnToHub}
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

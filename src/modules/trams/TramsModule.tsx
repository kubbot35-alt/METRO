import React, { useCallback, useEffect, useRef, useState } from 'react';
import { defaultHubSaveManager, useI18n } from '../../core';
import { createTramAudioEngine, type ITramAudioEngine } from './audio';
import {
  TramSimulationEngine,
  type ITramSimulationSnapshot,
  type TramCameraMode,
} from './physics';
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
  readonly onReturnToHub: () => void;
}

const CAMERA_CYCLE: readonly TramCameraMode[] = ['cab', 'exterior', 'pantograph', 'mirror'];

export default function TramsModule({
  initialQuickDriveLine9 = false,
  onReturnToHub,
}: ITramsModuleProps) {
  const { lang: language } = useI18n();
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TramSimulationEngine>(new TramSimulationEngine());
  const rendererRef = useRef<ITramSceneRenderer | null>(null);
  const audioRef = useRef<ITramAudioEngine | null>(null);
  const recordedGameoverRef = useRef<boolean>(false);

  const [snapshot, setSnapshot] = useState<ITramSimulationSnapshot>(() => {
    const eng = engineRef.current;
    if (initialQuickDriveLine9) {
      eng.startCourse();
    }
    return eng.getSnapshot();
  });
  const [muted, setMuted] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);

  const executeCabControl = useCallback((ctrl: TramCabControlId): void => {
    const eng = engineRef.current;
    const audio = audioRef.current;
    if (ctrl === 'tram_bell') {
      eng.setBellActive(true);
      audio?.triggerManualBellTap();
      setTimeout(() => eng.setBellActive(false), 260);
    } else if (ctrl === 'doors_toggle') eng.toggleDoors();
    else if (ctrl === 'doors_permit') eng.togglePassengerDoorPermit();
    else if (ctrl === 'turn_left') eng.setTurnSignal('left');
    else if (ctrl === 'turn_right') eng.setTurnSignal('right');
    else if (ctrl === 'pantograph_toggle') eng.togglePantograph();
    else if (ctrl === 'sanding_btn') eng.setSandingActive(!eng.getSnapshot().sandingActive);
    else if (ctrl === 'ws_breaker_btn') eng.resetWsBreaker();
    else if (ctrl === 'turnout_switch') eng.switchNearestTurnout();
    else if (ctrl === 'wipers_btn') eng.toggleWipers();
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
      );
    } else if (snapshot.phase === 'playing') {
      recordedGameoverRef.current = false;
    }
  }, [snapshot.phase, snapshot.driverCard]);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return undefined;

    const sceneRenderer = createTramSceneRenderer(host);
    const audioEngine = createTramAudioEngine();
    rendererRef.current = sceneRenderer;
    audioRef.current = audioEngine;

    const handleResize = (): void => {
      if (!host) return;
      sceneRenderer.resize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    let active = true;
    let lastMs = performance.now();
    let uiSyncBucket = 0;

    const tick = (): void => {
      if (!active) return;
      const nowMs = performance.now();
      const dtSec = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      const snap = engineRef.current.step(dtSec);
      sceneRenderer.renderFrame(snap, nowMs / 1000);
      audioEngine.update(snap, language);

      uiSyncBucket += 1;
      if (uiSyncBucket % 3 === 0 || snap.phase !== snapshot.phase) {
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
      audioEngine.dispose();
      sceneRenderer.dispose();
      rendererRef.current = null;
      audioRef.current = null;
      document.body.dataset.state = 'hub';
    };
  }, [language]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      const eng = engineRef.current;
      const snap = eng.getSnapshot();
      if (e.key === 'Escape') {
        if (snap.phase === 'playing' || snap.phase === 'paused') {
          e.preventDefault();
          eng.togglePause();
          setSnapshot(eng.getSnapshot());
        }
        return;
      }
      if (snap.phase !== 'playing') return;

      const code = e.code;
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
      else if (code === 'KeyP') eng.togglePantograph();
      else if (code === 'KeyG') eng.resetWsBreaker();
      else if (code === 'KeyX') eng.setSandingActive(!snap.sandingActive);
      else if (code === 'KeyZ') eng.switchNearestTurnout();
      else if (code === 'KeyQ') eng.setTurnSignal('left');
      else if (code === 'KeyE') eng.setTurnSignal('right');
      else if (code === 'KeyV') eng.toggleWipers();
      else if (code === 'KeyH') setDockCollapsed((prev) => !prev);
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
          onReturnToHub={onReturnToHub}
        />
      )}

      {snapshot.phase === 'playing' && (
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
          onPause={() => {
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
          onTrackBrakeDown={() => {
            engineRef.current.triggerEmergencyTrackBrake();
            setSnapshot(engineRef.current.getSnapshot());
          }}
          onTrackBrakeUp={() => undefined}
        />
      )}

      {snapshot.phase === 'paused' && (
        <TramPauseModal
          locale={language}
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

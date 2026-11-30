import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MetroSimulationEngine } from './metroSimulation';
import { MetroScoringRules } from './scoringRules';
import { MetroTrainPhysics } from './trainPhysics';
import { applyReplayFrameToSnapshot, REPLAY_WINDOW_SEC, ReplayBufferSystem } from './replayBufferSystem';

function createIdleInput() {
  return { throttleUp: false, throttleDown: false, serviceBrake: false, emergencyBrakePressed: false, toggleDoorsPressed: false, hornActive: false };
}

describe('ReplayBufferSystem (30s circular Instant Replay)', () => {
  it('maintains a rolling 30-second buffer and interpolates playback at 0.25x / 0.5x / 1x', () => {
    const engine = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
    engine.setGameMode('sandbox');
    engine.start();
    const replay = new ReplayBufferSystem();
    for (let i = 0; i < 720; i += 1) {
      engine.step({ ...createIdleInput(), throttleUp: true }, 0.05);
      replay.record(engine.getSnapshot());
    }
    const started = replay.startReplay();
    assert.equal(started, true);
    const st = replay.getState();
    assert.ok(st.durationSec <= REPLAY_WINDOW_SEC + 0.2);
    assert.ok(st.durationSec >= 29.5);
    replay.setSpeedMultiplier(0.25);
    const frameAtHalf = replay.seekProgress(0.5);
    assert.ok(frameAtHalf !== null && frameAtHalf.positionM > 0);
    const prevCursor = replay.getState().cursorSec;
    replay.stepPlayback(2.0);
    assert.ok(Math.abs(replay.getState().cursorSec - (prevCursor + 0.5)) < 0.05);
  });

  it('overlays replay frame onto base snapshot cleanly without mutating live score', () => {
    const engine = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
    engine.start();
    const replay = new ReplayBufferSystem();
    for (let i = 0; i < 20; i += 1) {
      engine.step({ ...createIdleInput(), throttleUp: true }, 0.1);
      replay.record(engine.getSnapshot());
    }
    replay.startReplay();
    const f0 = replay.seekProgress(0);
    const base = engine.getSnapshot();
    assert.ok(f0 !== null);
    const overlay = applyReplayFrameToSnapshot(base, f0, 'cinematic');
    assert.equal(overlay.cameraMode, 'cinematic');
    assert.equal(overlay.score, base.score);
    assert.ok(overlay.kinematics.positionM < base.kinematics.positionM);
  });
});

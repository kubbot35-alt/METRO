import { resolveActiveWtpGameplayEffect } from '../wtp/wtpParsers';
import { INACTIVE_WTP_GAMEPLAY_EFFECT, type IWtpLiveSnapshot } from '../wtp/wtpTypes';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';
import { isNightServiceActive } from './simulationHelpers';

export function resolveWtpLineKey(lineId: string): 'M1' | 'M2' | 'M3' {
  if (lineId === 'M2') return 'M2';
  if (lineId === 'M3') return 'M3';
  return 'M1';
}

export function buildEnrichedWtpSnapshot(
  state: ISimulationState,
  sys: ISimulationSystems,
  rawSnapshot: IWtpLiveSnapshot | null,
): IWtpLiveSnapshot | undefined {
  if (!rawSnapshot) return undefined;
  if (!rawSnapshot.enabled) {
    return {
      ...rawSnapshot,
      activeGameplayEffect: INACTIVE_WTP_GAMEPLAY_EFFECT,
    };
  }
  const activeGameplayEffect = resolveActiveWtpGameplayEffect({
    alerts: rawSnapshot.alerts,
    lineId: state.line.id,
    stations: state.stations,
    gameMode: state.gameMode,
    storyScenarioActive: sys.storyScenario.getState().active,
    applyAlertsToGameplay: rawSnapshot.applyAlertsToGameplay,
  });
  return {
    ...rawSnapshot,
    activeGameplayEffect,
  };
}

export function applyWtpTrafficCalibration(
  state: ISimulationState,
  sys: ISimulationSystems,
): void {
  const snap = state.wtpLiveSnapshot;
  if (!snap || !snap.enabled) return;
  if (state.gameMode === 'academy' || state.gameMode === 'exam' || isNightServiceActive(state)) return;

  const lineKey = resolveWtpLineKey(state.line.id);
  const hw = snap.headwaysByLine[lineKey];
  if (!hw) return;

  const effect = resolveActiveWtpGameplayEffect({
    alerts: snap.alerts,
    lineId: state.line.id,
    stations: state.stations,
    gameMode: state.gameMode,
    storyScenarioActive: sys.storyScenario.getState().active,
    applyAlertsToGameplay: snap.applyAlertsToGameplay,
  });
  const mult = effect.active ? effect.aiHeadwayMultiplier : 1.0;
  const minSec = Math.max(12, Math.round(hw.trafficSpawnMinSec * mult));
  const maxSec = Math.max(minSec + 8, Math.round(hw.trafficSpawnMaxSec * mult));
  sys.traffic.setSpawnIntervalRange?.(minSec, maxSec);

  if (state.gameMode === 'duty' || state.gameMode === 'full_shift') {
    const tightPeak = hw.headwaySec <= 200;
    if (tightPeak) {
      sys.leadingTrain.setEnabled(true);
    }
  }
}

export function applyWtpLiveSnapshotToSimulation(
  state: ISimulationState,
  sys: ISimulationSystems,
  nextSnapshot: IWtpLiveSnapshot,
): void {
  const enriched = buildEnrichedWtpSnapshot(state, sys, nextSnapshot) ?? nextSnapshot;
  state.wtpLiveSnapshot = enriched;
  applyWtpTrafficCalibration(state, sys);

  if (!enriched.enabled || state.phase !== 'playing') return;
  if (state.gameMode === 'academy' || state.gameMode === 'exam') return;

  const lineKey = resolveWtpLineKey(state.line.id);
  const relevantAlert = enriched.alerts.find(
    (a) => (a.severity === 'warning' || a.severity === 'disruption') && a.lineIds.includes(lineKey),
  );
  if (!relevantAlert || relevantAlert.id === state.lastWtpAlertRadioId) return;

  state.lastWtpAlertRadioId = relevantAlert.id;
  state.pendingWtpRadioSquelch = true;
  sys.feedback.push(
    `Radio WTP [${lineKey}]: ${relevantAlert.titlePl}`,
    0,
    relevantAlert.severity === 'disruption' ? 'warning' : 'neutral',
  );
}

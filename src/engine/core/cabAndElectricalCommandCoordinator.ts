import type { McbCircuitId } from '../../domain/equipmentCabinetSystem';
import { executeToggleMcbBreaker } from '../../domain/simulation/psdAndMcbHelper';
import type { TunnelInterventionKind } from '../../domain/tunnelInterventionSystem';
import type { TcmsFaultKind, TcmsResolutionAction } from '../trains/tcms/tcmsTypes';
import type { ISimulationState, ISimulationSystems } from './runtimeContracts';

export interface ICabAndElectricalCommandCoordinator {
  resolveTcmsFault(state: ISimulationState, sys: ISimulationSystems, action: TcmsResolutionAction): boolean;
  forceTriggerTcmsFault(state: ISimulationState, sys: ISimulationSystems, kind?: TcmsFaultKind): boolean;
  toggleMcbBreaker(state: ISimulationState, sys: ISimulationSystems, id: McbCircuitId): boolean;
  closeWsBreaker(state: ISimulationState, sys: ISimulationSystems): boolean;
  toggleNightGrinder(sys: ISimulationSystems): boolean;
  toggleLeanOutMirrorView(state: ISimulationState, sys?: ISimulationSystems): boolean;
  selectCameraPreset(state: ISimulationState, sys: ISimulationSystems, digit: 1 | 2 | 3 | 4 | 5 | 6): boolean;
  forceTriggerPowerOutage(sys: ISimulationSystems, durationSec?: number): boolean;
  forceTriggerTunnelIntervention(sys: ISimulationSystems, kind?: TunnelInterventionKind): boolean;
}

export class CabAndElectricalCommandCoordinator implements ICabAndElectricalCommandCoordinator {
  public resolveTcmsFault(
    state: ISimulationState,
    sys: ISimulationSystems,
    action: TcmsResolutionAction,
  ): boolean {
    const res = sys.tcms.resolveActiveFault(action);
    if (!res.resolved) return false;
    for (const b of sys.equipmentCabinet.getState().breakers) {
      if (b.trippedByFault && !b.on) {
        sys.equipmentCabinet.setBreaker(b.id, true, false);
        state.pendingMcbBreakerSnap = true;
      }
    }
    if (res.clearedDoorFault) {
      sys.incidents.clearDoorFault?.();
      state.doorFaultsResolvedCount += 1;
    }
    if (res.clearedCaShpLockout) {
      sys.incidents.clearCzuwakLockout?.();
      state.kinematics = { ...state.kinematics, emergencyBrake: false };
    }
    state.score += res.bonusPoints;
    state.pendingTcmsResolvedChime = true;
    sys.feedback.push(res.messagePl, res.bonusPoints, 'success');
    return true;
  }

  public forceTriggerTcmsFault(
    state: ISimulationState,
    sys: ISimulationSystems,
    kind?: TcmsFaultKind,
  ): boolean {
    const ok = sys.tcms.forceTriggerFault(kind);
    if (ok) {
      const activeFault = sys.tcms.getState().activeFault;
      const tripped = sys.equipmentCabinet.tripBreakerForTcmsFault(activeFault);
      if (tripped) state.pendingMcbBreakerSnap = true;
      if (sys.tcms.getState().faultTitlePl) {
        sys.feedback.push(sys.tcms.getState().faultTitlePl, 0, 'warning');
      }
    }
    return ok;
  }

  public toggleMcbBreaker(
    state: ISimulationState,
    sys: ISimulationSystems,
    id: McbCircuitId,
  ): boolean {
    const wasTrippedByFault =
      sys.equipmentCabinet.getState().breakers.find((b) => b.id === id)?.trippedByFault ?? false;
    const nowOn = executeToggleMcbBreaker(state, sys, id);
    if (nowOn && wasTrippedByFault && sys.tcms.getState().activeFault !== 'none') {
      this.resolveTcmsFault(state, sys, sys.tcms.getState().recommendedAction);
    }
    return nowOn;
  }

  public closeWsBreaker(state: ISimulationState, sys: ISimulationSystems): boolean {
    const res = sys.deadZones.closeBreaker(state.leverTarget, state.kinematics.throttle);
    if (res.closed) {
      state.pendingWsBreakerCloseClunk = true;
      sys.feedback.push('Wyłącznik Szybki (WS) ZAŁĄCZONY — napięcie 750V DC przywrócone!', 0, 'success');
      return true;
    }
    if (res.reason === 'lever_not_zero') {
      sys.feedback.push('Ustaw nastawnik w pozycji neutralnej (0) przed załączeniem WS!', 0, 'warning');
    } else if (res.reason === 'in_dead_zone') {
      sys.feedback.push('Pociąg nadal w strefie martwej — wyjedź z izolatora sekcyjnego przed załączeniem WS!', 0, 'warning');
    }
    return false;
  }

  public toggleNightGrinder(sys: ISimulationSystems): boolean {
    const enabled = sys.nightInspection.toggleGrinder?.() ?? false;
    if (sys.nightInspection.getState().active) {
      sys.feedback.push(
        enabled
          ? 'Szlifierka torowa WŁĄCZONA [G] — utrzymuj 5–30 km/h w strefie szlifowania'
          : 'Szlifierka torowa WYŁĄCZONA [G]',
        0,
        enabled ? 'success' : 'neutral',
      );
    }
    return enabled;
  }

  public toggleLeanOutMirrorView(state: ISimulationState, sys?: ISimulationSystems): boolean {
    if (state.phase !== 'playing') return false;
    sys?.equipmentCabinet.setCabinetView(false);
    sys?.rescueTowing.setCouplerCamera?.(false);
    sys?.railfanCamera.deactivate();
    state.cameraMode = state.cameraMode === 'mirror' ? 'cab' : 'mirror';
    state.cameraNotice = {
      id: state.cameraNoticeId,
      label: state.cameraMode === 'mirror' ? 'Wychylenie z okna / Lusterko [4]' : 'Kabina maszynisty [1]',
      remainingSec: 2.2,
    };
    state.cameraNoticeId += 1;
    return state.cameraMode === 'mirror';
  }

  public selectCameraPreset(
    state: ISimulationState,
    sys: ISimulationSystems,
    digit: 1 | 2 | 3 | 4 | 5 | 6,
  ): boolean {
    if (state.phase !== 'playing') return false;
    sys.equipmentCabinet.setCabinetView(false);
    sys.rescueTowing.setCouplerCamera?.(false);
    sys.railfanCamera.deactivate();
    if (digit === 4) {
      return this.toggleLeanOutMirrorView(state, sys);
    }
    const modeMap: Record<1 | 2 | 3 | 5 | 6, { readonly mode: ISimulationState['cameraMode']; readonly label: string }> = {
      1: { mode: 'cab', label: 'Kabina maszynisty [1]' },
      2: { mode: 'exterior', label: 'Kamera zewnętrzna [2]' },
      3: { mode: 'bogie', label: 'Kamera wózka [3]' },
      5: { mode: 'interior', label: 'Wnętrze wagonu [5]' },
      6: { mode: 'station', label: 'Kamera stacyjna [6]' },
    };
    const preset = modeMap[digit];
    state.cameraMode = preset.mode;
    state.cameraNotice = {
      id: state.cameraNoticeId,
      label: preset.label,
      remainingSec: 2.0,
    };
    state.cameraNoticeId += 1;
    return true;
  }

  public forceTriggerPowerOutage(sys: ISimulationSystems, durationSec?: number): boolean {
    const ok = sys.technicalEvents.forceTriggerPowerOutage(durationSec);
    if (ok) {
      sys.feedback.push('ZANIK NAPIĘCIA 750V w 3. szynie! Oświetlenie awaryjne — jazda z rozpędu', 0, 'warning');
    }
    return ok;
  }

  public forceTriggerTunnelIntervention(sys: ISimulationSystems, kind?: TunnelInterventionKind): boolean {
    const ok = sys.tunnelIntervention.forceTrigger(kind);
    if (ok) {
      const st = sys.tunnelIntervention.getState();
      sys.feedback.push(
        `AWARIA W TUNELU: ${st.titlePl} — zatrzymaj skład (0 km/h), zgłoś [R] i wyjdź [C] z latarką [F]!`,
        0,
        'warning',
      );
    }
    return ok;
  }
}

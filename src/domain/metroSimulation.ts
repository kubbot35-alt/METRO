import { ACADEMY_LINE_SPEC, type IAcademyController } from './academySystem';
import type { IAnnouncementTracker } from './announcementTracker';
import { canEnableAtoForMode, type IAtoController } from './atoSystem';
import type { IPassengerComfortController } from './comfortSystem';
import type { IEcoDrivingController } from './ecoDrivingSystem';
import type { IFeedbackTracker } from './feedbackTracker';
import { sliceOutboundLineForFullShift } from './fullShiftSystem';
import type { IIncidentController } from './incidentSystem';
import type { ILightingAndSparksController } from './lightingAndSparksSystem';
import type { INightInspectionController } from './nightInspectionSystem';
import type { IPaIntercomController } from './paIntercomSystem';
import type { PassengerSeatId } from './passengerViewModel';
import type { IRadioController } from './radioSystem';
import { LINE_M1_SPEED_ZONES, LINE_M1_STATIONS, getMetroLineSpec } from './routeData';
import type { IScheduleController } from './scheduleSystem';
import type { ISignalController } from './signalSystem';
import type { CabRadioActionId, CabRadioChannelId } from './cabRadioCatalog';
import { applyColdDarkOnSessionStart, applyColdDarkStartConfig, executeColdDarkStepTrigger } from './simulation/coldDarkStepHelper';
import { executeResetPassengerBrake, executeTriggerClosedStation, executeTriggerPassengerBrake } from './simulation/emergencyStepHelper';
import { applyExamPresetToState } from './simulation/examStepHelper';
import { executeOccJumpIn, executeReturnToOcc } from './simulation/occJumpInHelper';
import { applyStoryScenarioPresetToState } from './simulation/storyScenarioStepHelper';
import { applyCustomScenarioPresetToState } from './simulation/customScenarioStepHelper';
import { executeCoupleRescueTrain } from './simulation/rescueAndDispatcherStepHelper';
import { applyCustomLiveryToState, performFleetTechnicalService, resolveTrainSpecWithLiveryAndWear } from './simulation/fleetAndTurnoutStepHelper';
import { adjustCruiseTargetKmh, setCruiseTargetKmh } from './simulation/cruiseEcoHomologationHelper';
import { executeToggleCabinetView, executeToggleMcbBreaker } from './simulation/psdAndMcbHelper';
import {
  applyCrewHandoverOnSessionStart,
  applyLiveWarsawClockConfig,
  applyStartupModeConfig,
  executeBoardHandoverCab,
  executeSignHandoverLogbook,
  executeToggleCouplerCamera,
  executeToggleTcmsCarIsolation,
  executeTriggerHermeticGateTest,
} from './simulation/handoverAndGatesHelper';
import { createEngineRuntimeContext, type IEngineRuntimeContext, type IMetroSimulationCollaborators } from './simulation/simulationContextFactory';
import { resetRunMetrics, resetSubsystemControllers, resolveInitialTrainPositionM } from './simulation/simulationState';
import { buildNextSignalProgress, buildStationProgress } from './simulation/simulationHelpers';
import { applyWtpLiveSnapshotToSimulation } from './simulation/wtpStepHelper';
import { executeSetCabRadioChannel, executeToggleFlashlight, executeToggleWalkAround, executeTransmitCabRadio, executeWalkAroundInteract } from './simulation/walkAroundAndRadioStepHelper';
import { startStationDutySession } from './simulation/stationDutyStepHelper';
import {
  executeCompleteSwietokrzyskaFootTransfer,
  executeDeployTunnelEvacuationRamp,
  executeRequestOpenDepotGates,
  executeSelectPassengerIntercomChoice,
  executeStartTunnelEvacuationCrisis,
  executeStartWheelReprofiling,
  executeToggleEmergencyTunnelLights,
  executeTriggerPassengerIntercomCall,
} from './simulation/depotEvacPassengerStepHelper';
import { executeToggleRailfanCamera } from './simulation/pneumaticsAndRailfanHelper';
import type { IWalkAroundMoveInput, WalkInteractableId } from './walkAroundTypes';
import type { ITachographRecorder } from './tachographSystem';
import type { TcmsFaultKind } from './tcmsSystem';
import type { DispatcherTimeScale, DispatcherTrackDirection } from './trafficDispatcherTypes';
import type { ITrafficController } from './trafficSystem';
import { isCustomLiveryId, type ICustomLiveryConfig } from './customLiveryTypes';
import type { FleetMaintenanceStore } from './fleetMaintenanceTypes';
import type { ITurnaroundController } from './turnaroundSystem';
import type {
  ChallengeId, ColdDarkStepId, ExamId, GameModeId, HeadlightMode, IAudioEvents, IControlInput, IMetroLineSpec,
  IMetroSimulation, IScoringEvaluator, ISimulationSnapshot, ISpeedLimitZone, IStationSpec,
  ITrainPhysicsModel, MetroLineId, OperationalEventsMode, PaAnnouncementId, TimeOfDayId, TrainLiveryId, TrainModelId, WeatherModeId,
} from './types';
import type { IWeatherController } from './weatherSystem';

export class MetroSimulationEngine implements IMetroSimulation {
  private readonly ctx: IEngineRuntimeContext;

  public constructor(
    physics: ITrainPhysicsModel, scoring: IScoringEvaluator,
    stations: readonly IStationSpec[] = LINE_M1_STATIONS, speedZones: readonly ISpeedLimitZone[] = LINE_M1_SPEED_ZONES,
    feedback?: IFeedbackTracker, signals?: ISignalController, announcements?: IAnnouncementTracker,
    schedule?: IScheduleController, incidents?: IIncidentController, traffic?: ITrafficController,
    radio?: IRadioController, weather?: IWeatherController, academy?: IAcademyController,
    tachograph?: ITachographRecorder, ato?: IAtoController, lighting?: ILightingAndSparksController,
    nightInspection?: INightInspectionController, comfort?: IPassengerComfortController,
    paIntercom?: IPaIntercomController, turnaround?: ITurnaroundController,
    ecoDriving?: IEcoDrivingController, collaborators?: IMetroSimulationCollaborators,
  ) {
    this.ctx = createEngineRuntimeContext(
      physics, scoring, stations, speedZones,
      { feedback, signals, announcements, schedule, incidents, traffic, radio, weather, academy, tachograph, ato, lighting, nightInspection, comfort, paIntercom, turnaround, ecoDriving },
      collaborators,
    );
  }

  public setMetroLine(lineId: MetroLineId): void { this.setMetroLineSpec(getMetroLineSpec(lineId)); }

  public setMetroLineSpec(nextLine: IMetroLineSpec): void {
    this.ctx.state.fullShiftBaseLine = nextLine;
    const effective = this.ctx.state.gameMode === 'full_shift' ? sliceOutboundLineForFullShift(nextLine) : nextLine;
    this.ctx.modeRules.applyLineSpec(this.ctx.state, this.ctx.sys, effective);
    this.ctx.modeRules.applyActiveModeOverrides(this.ctx.state, this.ctx.sys);
  }

  public setGameMode(mode: GameModeId): void {
    const prevMode = this.ctx.state.gameMode;
    this.ctx.state.gameMode = mode; this.ctx.state.sop2SandboxOverride = false;
    if (!canEnableAtoForMode(mode)) { this.ctx.state.atoEnabled = false; this.ctx.state.atoStatus = 'off'; }
    else if (mode === 'passenger') { this.ctx.state.atoEnabled = true; this.ctx.state.cameraMode = 'interior'; this.ctx.sys.ato.reset(); }
    if (mode === 'trainspotting') { this.ctx.state.cameraMode = 'station'; this.ctx.state.atoEnabled = false; }
    if (mode === 'academy' && this.ctx.state.line.id !== ACADEMY_LINE_SPEC.id) { this.setMetroLineSpec(ACADEMY_LINE_SPEC); return; }
    if (mode === 'exam') {
      applyExamPresetToState(this.ctx.state, this.ctx.sys, this.ctx.state.examId, (l) => this.ctx.modeRules.applyLineSpec(this.ctx.state, this.ctx.sys, l));
      this.ctx.modeRules.applyActiveModeOverrides(this.ctx.state, this.ctx.sys);
      return;
    }
    if (mode === 'full_shift') {
      const base = this.ctx.state.fullShiftBaseLine ?? this.ctx.state.line;
      this.ctx.state.fullShiftBaseLine = base;
      if (base.hasSurfaceStart) this.ctx.state.depotHallStart = true;
      this.ctx.modeRules.applyLineSpec(this.ctx.state, this.ctx.sys, sliceOutboundLineForFullShift(base));
    } else if (prevMode === 'full_shift' && this.ctx.state.fullShiftBaseLine) {
      this.ctx.modeRules.applyLineSpec(this.ctx.state, this.ctx.sys, this.ctx.state.fullShiftBaseLine);
    }
    this.ctx.modeRules.applyActiveModeOverrides(this.ctx.state, this.ctx.sys);
  }

  public setExam(examId: ExamId): void {
    this.ctx.state.examId = examId;
    if (this.ctx.state.gameMode !== 'exam') return;
    applyExamPresetToState(this.ctx.state, this.ctx.sys, examId, (l) => this.ctx.modeRules.applyLineSpec(this.ctx.state, this.ctx.sys, l));
    this.ctx.modeRules.applyActiveModeOverrides(this.ctx.state, this.ctx.sys);
  }
  public setCaShpEnabled(enabled: boolean): void { this.ctx.state.caShpSettingEnabled = enabled; this.ctx.sys.incidents.setCaShpEnabled?.(this.ctx.state.gameMode === 'exam' ? true : enabled); }

  public toggleAto(): boolean { return this.ctx.commands.toggleAto(this.ctx.state, this.ctx.sys); }
  public adjustCruiseTargetKmh(deltaKmh: number): number { return adjustCruiseTargetKmh(this.ctx.state, this.ctx.sys, deltaKmh); }
  public setCruiseTargetKmh(targetKmh: number): number { return setCruiseTargetKmh(this.ctx.state, this.ctx.sys, targetKmh); }
  public cycleHeadlightMode(): HeadlightMode { return this.ctx.commands.cycleHeadlightMode(this.ctx.state, this.ctx.sys); }
  public toggleCabLight(): boolean { const n = this.ctx.sys.lighting.toggleCabLight(); this.ctx.sys.feedback.push(n ? 'Lampka kabiny: WŁ.' : 'Lampka kabiny: WYŁ.', 0, 'neutral'); return n; }
  public toggleSunVisor(): boolean { const n = this.ctx.sys.lighting.toggleSunVisor?.() ?? false; this.ctx.sys.feedback.push(n ? 'Roleta przeciwsłoneczna: OPUSZCZONA [O]' : 'Roleta przeciwsłoneczna: PODNIESIONA [O]', 0, 'neutral'); return n; }
  public setSop2InterventionEnabled(enabled: boolean): void { this.ctx.state.sop2SettingEnabled = enabled; this.ctx.state.sop2SandboxOverride = this.ctx.state.gameMode === 'sandbox'; this.ctx.sys.sop2.setInterventionEnabled(enabled); }
  public setOperationalEventsMode(mode: OperationalEventsMode): void { this.ctx.state.operationalEventsMode = mode; this.ctx.modeRules.applyActiveModeOverrides(this.ctx.state, this.ctx.sys); }
  public triggerPaAnnouncement(id: PaAnnouncementId) { return this.ctx.commands.triggerPaAnnouncement(this.ctx.state, this.ctx.sys, id); }
  public enterTurnaroundSiding(): boolean { return this.ctx.commands.enterTurnaroundSiding(this.ctx.state, this.ctx.sys); }
  public enterDirectTerminusTurnaround(): boolean { return this.ctx.commands.enterDirectTerminusTurnaround(this.ctx.state, this.ctx.sys); }
  public enterTechnicalSidingFinish(): boolean { return this.ctx.commands.enterTechnicalSidingFinish(this.ctx.state, this.ctx.sys); }
  public performTurnaroundStepAction(action: import('./types').TurnaroundProcedureActionId): boolean { return this.ctx.commands.performTurnaroundProcedureAction(this.ctx.state, this.ctx.sys, action); }
  public advanceTurnaroundProcedure(): boolean { return this.ctx.commands.advanceTurnaroundProcedure(this.ctx.state, this.ctx.sys); }
  public beginCabSwitch(): boolean { return this.ctx.commands.beginCabSwitch(this.ctx.state, this.ctx.sys); }
  public completeCabSwitch(reversedLine: IMetroLineSpec): boolean { return this.ctx.commands.completeCabSwitch(this.ctx.state, this.ctx.sys, this.ctx.modeRules, reversedLine); }
  public confirmLiveDispatchOrder(): boolean { return this.ctx.commands.confirmLiveDispatchOrder(this.ctx.state, this.ctx.sys); }
  public enterShortTurnSiding(): boolean { return this.ctx.commands.enterShortTurnSiding(this.ctx.state, this.ctx.sys); }
  public forceTriggerLiveDispatchOrder(kind: import('./types').LiveDispatchOrderKind): boolean {
    const progress = buildStationProgress(this.ctx.state);
    return this.ctx.sys.liveDispatcher.forceTriggerOrder(kind, progress.stationIndex, progress.station.name, buildNextSignalProgress(this.ctx.state, this.ctx.sys));
  }
  public setChallenge(challengeId: ChallengeId): void { this.ctx.state.challengeId = challengeId; if (this.ctx.state.gameMode === 'challenge') this.ctx.modeRules.applyActiveModeOverrides(this.ctx.state, this.ctx.sys); }
  public setWeatherMode(mode: WeatherModeId): void { this.ctx.sys.weather.setMode(mode); }
  public triggerSandboxOncomingTrain(): void { this.ctx.commands.triggerSandboxOncomingTrain(this.ctx.state, this.ctx.sys); }
  public cycleSandboxNextSignal(): void { this.ctx.commands.cycleSandboxNextSignal(this.ctx.state, this.ctx.sys); }
  public setTrainModel(modelId: TrainModelId): void { this.ctx.commands.applyTrainModel(this.ctx.state, this.ctx.sys, modelId); this.ctx.state.trainModel = resolveTrainSpecWithLiveryAndWear(modelId, this.ctx.state, this.ctx.sys); }
  public setTrainLivery(liveryId: TrainLiveryId): void { this.ctx.state.selectedLiveryId = liveryId; if (!isCustomLiveryId(liveryId)) this.ctx.state.customLiveryConfig = null; this.ctx.state.trainModel = resolveTrainSpecWithLiveryAndWear(this.ctx.state.trainModel.id, this.ctx.state, this.ctx.sys); }
  public setCustomLiveryConfig(config: ICustomLiveryConfig | null): void { applyCustomLiveryToState(this.ctx.state, this.ctx.sys, config); }
  public performFleetService(trainModelId?: TrainModelId) {
    const rec = performFleetTechnicalService(this.ctx.state, this.ctx.sys, trainModelId);
    if (!trainModelId || trainModelId === this.ctx.state.trainModel.id) {
      this.ctx.sys.depotLatheWash.reset(100);
    }
    return rec;
  }
  public getFleetMaintenanceStore(): FleetMaintenanceStore { return this.ctx.sys.fleetMaintenance.loadStore(); }
  public replaceFleetMaintenanceStore(store: FleetMaintenanceStore): FleetMaintenanceStore { const next = this.ctx.sys.fleetMaintenance.replaceStore(store); this.ctx.state.trainModel = resolveTrainSpecWithLiveryAndWear(this.ctx.state.trainModel.id, this.ctx.state, this.ctx.sys); return next; }
  public setTimeOfDay(timeOfDayId: TimeOfDayId): void { this.ctx.commands.applyTimeOfDay(this.ctx.state, this.ctx.sys, this.ctx.modeRules, timeOfDayId); }
  public setDynamicTimeRate(rate: import('./dynamicCycleSystem').DynamicTimeRate): void { this.ctx.state.dynamicTimeRate = rate; }
  public setDepotHallStart(enabled: boolean): void { this.ctx.commands.setDepotHallStart(this.ctx.state, enabled); }
  public setPassengerSeat(seatId: PassengerSeatId): void { this.ctx.commands.setPassengerSeat(this.ctx.state, seatId); }
  public setPassengerCarIndex(carIndex: number): void { this.ctx.commands.setPassengerCarIndex(this.ctx.state, carIndex); }
  public setTrainspottingSpotIndex(spotIndex: number): void { this.ctx.commands.setTrainspottingSpotIndex(this.ctx.state, this.ctx.sys, spotIndex); }
  public stepTrainspottingWalk(deltaM: number): void { this.ctx.commands.stepTrainspottingWalk(this.ctx.state, deltaM); }

  public forceTriggerPowerOutage(durationSec?: number): boolean {
    const ok = this.ctx.sys.technicalEvents.forceTriggerPowerOutage(durationSec);
    if (ok) this.ctx.sys.feedback.push('ZANIK NAPIĘCIA 750V w 3. szynie! Oświetlenie awaryjne — jazda z rozpędu', 0, 'warning');
    return ok;
  }
  public resolveTcmsFault(action: 'reset' | 'isolate'): boolean {
    const res = this.ctx.sys.tcms.resolveActiveFault(action);
    if (!res.resolved) return false;
    for (const b of this.ctx.sys.equipmentCabinet.getState().breakers) {
      if (b.trippedByFault && !b.on) {
        this.ctx.sys.equipmentCabinet.setBreaker(b.id, true, false);
        this.ctx.state.pendingMcbBreakerSnap = true;
      }
    }
    if (res.clearedDoorFault) { this.ctx.sys.incidents.clearDoorFault?.(); this.ctx.state.doorFaultsResolvedCount += 1; }
    if (res.clearedCaShpLockout) { this.ctx.sys.incidents.clearCzuwakLockout?.(); this.ctx.state.kinematics = { ...this.ctx.state.kinematics, emergencyBrake: false }; }
    this.ctx.state.score += res.bonusPoints; this.ctx.state.pendingTcmsResolvedChime = true;
    this.ctx.sys.feedback.push(res.messagePl, res.bonusPoints, 'success');
    return true;
  }
  public forceTriggerTcmsFault(kind?: TcmsFaultKind): boolean {
    const ok = this.ctx.sys.tcms.forceTriggerFault(kind);
    if (ok) {
      const activeFault = this.ctx.sys.tcms.getState().activeFault;
      const tripped = this.ctx.sys.equipmentCabinet.tripBreakerForTcmsFault(activeFault);
      if (tripped) this.ctx.state.pendingMcbBreakerSnap = true;
      if (this.ctx.sys.tcms.getState().faultTitlePl) {
        this.ctx.sys.feedback.push(this.ctx.sys.tcms.getState().faultTitlePl, 0, 'warning');
      }
    }
    return ok;
  }
  public toggleMcbBreaker(id: import('./equipmentCabinetSystem').McbCircuitId): boolean {
    const wasTrippedByFault = this.ctx.sys.equipmentCabinet.getState().breakers.find((b) => b.id === id)?.trippedByFault ?? false;
    const nowOn = executeToggleMcbBreaker(this.ctx.state, this.ctx.sys, id);
    if (nowOn && wasTrippedByFault && this.ctx.sys.tcms.getState().activeFault !== 'none') {
      this.resolveTcmsFault(this.ctx.sys.tcms.getState().recommendedAction);
    }
    return nowOn;
  }
  public toggleCabinetView(): boolean {
    return executeToggleCabinetView(this.ctx.state, this.ctx.sys);
  }
  public setStartupMode(mode: import('./crewHandoverSystem').StartupModeId): void {
    applyStartupModeConfig(this.ctx.state, this.ctx.sys, mode);
    this.ctx.modeRules.applyActiveModeOverrides(this.ctx.state, this.ctx.sys);
  }
  public setLiveWarsawClock(enabled: boolean): void {
    applyLiveWarsawClockConfig(this.ctx.state, this.ctx.sys, enabled);
    if (!enabled) {
      this.ctx.modeRules.applyActiveModeOverrides(this.ctx.state, this.ctx.sys);
    }
  }
  public boardHandoverCab(): boolean {
    return executeBoardHandoverCab(this.ctx.state, this.ctx.sys);
  }
  public signHandoverLogbook(): boolean {
    return executeSignHandoverLogbook(this.ctx.state, this.ctx.sys);
  }
  public toggleTcmsCarIsolation(carNumber: number, kind: import('./tcmsSystem').TcmsCarIsolationKind): boolean {
    return executeToggleTcmsCarIsolation(this.ctx.state, this.ctx.sys, carNumber, kind);
  }
  public toggleCouplerCamera(): boolean {
    return executeToggleCouplerCamera(this.ctx.state, this.ctx.sys);
  }
  public toggleRailfanCamera(): boolean {
    return executeToggleRailfanCamera(this.ctx.state, this.ctx.sys);
  }
  public triggerHermeticGateTest(): boolean {
    return executeTriggerHermeticGateTest(this.ctx.state, this.ctx.sys);
  }
  public coupleRescueTrain(): boolean { return executeCoupleRescueTrain(this.ctx.state, this.ctx.sys); }
  public dispatchTrafficTrain(direction: DispatcherTrackDirection, modelId?: TrainModelId): boolean { return this.ctx.sys.trafficDispatcher.dispatchTrain(direction, modelId); }
  public dispatchReserveFromStp(modelId?: TrainModelId): boolean { return this.ctx.sys.trafficDispatcher.dispatchReserveFromStp(modelId); }
  public toggleDispatcherSignal(signalId: number): boolean { return this.ctx.sys.trafficDispatcher.toggleSignalAspect(signalId); }
  public authorizeDispatcherSignalSz(signalId: number): boolean { return this.ctx.sys.trafficDispatcher.authorizeSignalSz(signalId); }
  public toggleDispatcherSwitch(switchId: string): boolean { return this.ctx.sys.trafficDispatcher.toggleSwitch(switchId); }
  public toggleDispatcherTrainHold(trainId: string): boolean { return this.ctx.sys.trafficDispatcher.toggleTrainHold(trainId); }
  public divertDispatcherTrainToSiding(trainId: string): boolean { return this.ctx.sys.trafficDispatcher.divertTrainToSiding(trainId); }
  public routeDispatcherTrainViaConnector(trainId: string): boolean { return this.ctx.sys.trafficDispatcher.routeTrainViaConnector(trainId); }
  public jumpInDispatcherTrain(trainId: string): boolean { return executeOccJumpIn(this.ctx.state, this.ctx.sys, this.ctx.modeRules, trainId); }
  public returnToOccDispatcher(): boolean { return executeReturnToOcc(this.ctx.state, this.ctx.sys, this.ctx.modeRules); }
  public startStoryScenario(scenarioId: import('./types').StoryScenarioId): void {
    applyStoryScenarioPresetToState(this.ctx.state, this.ctx.sys, scenarioId, (l) => this.ctx.modeRules.applyLineSpec(this.ctx.state, this.ctx.sys, l));
    this.ctx.modeRules.applyActiveModeOverrides(this.ctx.state, this.ctx.sys);
    this.start();
  }
  public clearStoryScenario(): void { this.ctx.state.activeStoryScenarioId = null; this.ctx.sys.storyScenario.deactivate(); }
  public startCustomScenario(spec: import('./scenarioStudioTypes').ICustomScenarioSpec): void {
    applyCustomScenarioPresetToState(this.ctx.state, this.ctx.sys, spec, (l) => this.ctx.modeRules.applyLineSpec(this.ctx.state, this.ctx.sys, l));
    this.ctx.modeRules.applyActiveModeOverrides(this.ctx.state, this.ctx.sys);
    this.start();
  }
  public clearCustomScenario(): void { this.ctx.sys.customScenario.deactivate(); }
  public resolveDispatcherIncident(): boolean { return this.ctx.sys.trafficDispatcher.resolveActiveIncident(); }
  public setDispatcherTimeScale(scale: DispatcherTimeScale): void { this.ctx.sys.trafficDispatcher.setTimeScale(scale); }
  public finishDispatcherShift(): void { this.ctx.sys.trafficDispatcher.finishShiftNow(); const d = this.ctx.sys.trafficDispatcher.getState(); this.ctx.state.score = d.score; this.ctx.state.passengersCarried = d.passengersCarried; this.ctx.state.phase = 'gameover'; }
  public setColdDarkStart(enabled: boolean): void {
    this.ctx.state.startupMode = enabled ? 'cold_dark' : 'quick';
    applyColdDarkStartConfig(this.ctx.state, this.ctx.sys, enabled);
  }
  public triggerColdDarkStep(step: ColdDarkStepId): boolean { return executeColdDarkStepTrigger(this.ctx.state, this.ctx.sys, step); }
  public resetPassengerEmergencyBrake() { return executeResetPassengerBrake(this.ctx.state, this.ctx.sys); }
  public forceTriggerClosedStation(stationIndex?: number): string | null { return executeTriggerClosedStation(this.ctx.state, this.ctx.sys, stationIndex); }
  public forceTriggerPassengerBrake(): boolean { return executeTriggerPassengerBrake(this.ctx.state, this.ctx.sys); }
  public toggleWalkAround(): boolean { return executeToggleWalkAround(this.ctx.state, this.ctx.sys); }
  public exitWalkAround(): boolean { return this.ctx.sys.walkAround.exit(); }
  public setWalkAroundMove(move: IWalkAroundMoveInput): void { this.ctx.state.walkAroundMoveInput = move; }
  public setWalkAroundLook(yawRad: number, pitchRad: number): void { this.ctx.sys.walkAround.setLookAngles(yawRad, pitchRad); }
  public interactWalkAround(explicitTarget?: WalkInteractableId) { return executeWalkAroundInteract(this.ctx.state, this.ctx.sys, this.ctx.commands, explicitTarget); }
  public setCabRadioChannel(channel: CabRadioChannelId): boolean { return executeSetCabRadioChannel(this.ctx.state, this.ctx.sys, channel); }
  public transmitCabRadio(actionId: CabRadioActionId): boolean { return executeTransmitCabRadio(this.ctx.state, this.ctx.sys, this.ctx.commands, actionId); }
  public toggleNightGrinder(): boolean {
    const enabled = this.ctx.sys.nightInspection.toggleGrinder?.() ?? false;
    if (this.ctx.sys.nightInspection.getState().active) {
      this.ctx.sys.feedback.push(
        enabled ? 'Szlifierka torowa WŁĄCZONA [G] — utrzymuj 5–30 km/h w strefie szlifowania' : 'Szlifierka torowa WYŁĄCZONA [G]',
        0,
        enabled ? 'success' : 'neutral',
      );
    }
    return enabled;
  }
  public closeWsBreaker(): boolean {
    const s = this.ctx.state;
    const res = this.ctx.sys.deadZones.closeBreaker(s.leverTarget, s.kinematics.throttle);
    if (res.closed) {
      s.pendingWsBreakerCloseClunk = true;
      this.ctx.sys.feedback.push('Wyłącznik Szybki (WS) ZAŁĄCZONY — napięcie 750V DC przywrócone!', 0, 'success');
      return true;
    }
    if (res.reason === 'lever_not_zero') {
      this.ctx.sys.feedback.push('Ustaw nastawnik w pozycji neutralnej (0) przed załączeniem WS!', 0, 'warning');
    } else if (res.reason === 'in_dead_zone') {
      this.ctx.sys.feedback.push('Pociąg nadal w strefie martwej — wyjedź z izolatora sekcyjnego przed załączeniem WS!', 0, 'warning');
    }
    return false;
  }
  public toggleLeanOutMirrorView(): boolean {
    const s = this.ctx.state;
    if (s.phase !== 'playing') return false;
    s.cameraMode = s.cameraMode === 'mirror' ? 'cab' : 'mirror';
    s.cameraNotice = {
      id: s.cameraNoticeId,
      label: s.cameraMode === 'mirror' ? 'Wychylenie z okna / Lusterko [4]' : 'Kabina maszynisty',
      remainingSec: 2.2,
    };
    s.cameraNoticeId += 1;
    return s.cameraMode === 'mirror';
  }
  public forceTriggerPhotocellBlockage(carNumber?: number): number {
    return this.ctx.sys.incidents.forceTriggerPhotocellBlockage?.(carNumber) ?? 3;
  }
  public setWtpLiveSnapshot(snapshot: import('./wtp/wtpTypes').IWtpLiveSnapshot): void {
    applyWtpLiveSnapshotToSimulation(this.ctx.state, this.ctx.sys, snapshot);
  }
  public toggleFlashlight(): boolean {
    return executeToggleFlashlight(this.ctx.state, this.ctx.sys);
  }
  public forceTriggerTunnelIntervention(kind?: import('./tunnelInterventionSystem').TunnelInterventionKind): boolean {
    const ok = this.ctx.sys.tunnelIntervention.forceTrigger(kind);
    if (ok) {
      const st = this.ctx.sys.tunnelIntervention.getState();
      this.ctx.sys.feedback.push(`AWARIA W TUNELU: ${st.titlePl} — zatrzymaj skład (0 km/h), zgłoś [R] i wyjdź [C] z latarką [F]!`, 0, 'warning');
    }
    return ok;
  }
  public setStationDutyStation(stationIndex: number): void {
    const clamped = Math.max(0, Math.min(this.ctx.state.stations.length - 1, Math.floor(stationIndex)));
    this.ctx.state.stationDutyStationIndex = clamped;
    if (this.ctx.state.gameMode === 'station_duty' && this.ctx.state.phase === 'playing') {
      startStationDutySession(this.ctx.state, this.ctx.sys);
    }
  }
  public startWheelReprofiling(): boolean {
    return executeStartWheelReprofiling(this.ctx.state, this.ctx.sys);
  }
  public requestOpenDepotGates(): boolean {
    return executeRequestOpenDepotGates(this.ctx.state, this.ctx.sys);
  }
  public triggerPassengerIntercomCall(
    topic?: import('./passengerIntercomAndEvacuationSystem').IntercomCallTopicId,
    carNumber?: number,
  ): boolean {
    return executeTriggerPassengerIntercomCall(this.ctx.state, this.ctx.sys, topic, carNumber);
  }
  public selectPassengerIntercomChoice(choiceIndex: 0 | 1 | 2): boolean {
    return executeSelectPassengerIntercomChoice(this.ctx.state, this.ctx.sys, choiceIndex);
  }
  public startTunnelEvacuationCrisis(): boolean {
    return executeStartTunnelEvacuationCrisis(this.ctx.state, this.ctx.sys);
  }
  public toggleEmergencyTunnelLights(): boolean {
    return executeToggleEmergencyTunnelLights(this.ctx.state, this.ctx.sys);
  }
  public deployTunnelEvacuationRamp(): boolean {
    return executeDeployTunnelEvacuationRamp(this.ctx.state, this.ctx.sys);
  }
  public togglePassengerSitByWindow(): boolean {
    const res = this.ctx.sys.passengerFreeRoam.toggleSitByWindow();
    this.ctx.sys.feedback.push(res.feedbackPl, 0, 'neutral');
    return res.subMode === 'onboard_seated';
  }
  public togglePassengerBoardOrAlight(): boolean {
    const res = this.ctx.sys.passengerFreeRoam.toggleBoardOrAlight();
    this.ctx.sys.feedback.push(res.feedbackPl, 0, res.changed ? 'success' : 'warning');
    return res.changed;
  }
  public completeSwietokrzyskaFootTransfer(): boolean {
    return executeCompleteSwietokrzyskaFootTransfer(this.ctx.state, this.ctx.sys, (l) =>
      this.ctx.modeRules.applyLineSpec(this.ctx.state, this.ctx.sys, l),
    );
  }

  public start(): void {
    const s = this.ctx.state;
    if (s.phase === 'gameover') this.reset();
    if (s.gameMode === 'exam') applyExamPresetToState(s, this.ctx.sys, s.examId, (l) => this.ctx.modeRules.applyLineSpec(s, this.ctx.sys, l));
    if (s.gameMode === 'full_shift') {
      const base = s.fullShiftBaseLine ?? s.line;
      s.fullShiftBaseLine = base;
      if (base.hasSurfaceStart) s.depotHallStart = true;
      this.ctx.modeRules.applyLineSpec(s, this.ctx.sys, sliceOutboundLineForFullShift(base));
    }
    if (s.gameMode === 'challenge' && s.challengeId === 'depot_shunting') {
      if (!s.line.hasSurfaceStart) {
        this.ctx.modeRules.applyLineSpec(s, this.ctx.sys, getMetroLineSpec('M1'));
      }
      s.depotHallStart = true;
      this.ctx.modeRules.applyLineSpec(s, this.ctx.sys, s.line);
      this.ctx.sys.depotLatheWash.reset(62);
      this.ctx.sys.fleetMaintenance.updateWheelCondition?.(s.trainModel.id, 62);
    }
    if (s.gameMode === 'academy') { this.ctx.sys.lighting.setHeadlightMode('off'); this.ctx.sys.academy.reset(); }
    if (s.gameMode === 'passenger') {
      s.cameraMode = 'interior';
      s.atoEnabled = true;
      this.ctx.sys.ato.reset();
      this.ctx.sys.passengerFreeRoam.reset('onboard_seated');
    } else if (s.gameMode === 'trainspotting') {
      s.cameraMode = 'station';
      s.atoEnabled = false;
      this.ctx.commands.setTrainspottingSpotIndex(s, this.ctx.sys, s.trainspottingSpotIndex);
    } else if (!canEnableAtoForMode(s.gameMode)) {
      s.atoEnabled = false;
      s.atoStatus = 'off';
    }
    applyColdDarkOnSessionStart(s, this.ctx.sys);
    if (s.gameMode !== 'trainspotting' && s.phase === 'title') s.kinematics = { ...s.kinematics, positionM: resolveInitialTrainPositionM(s) };
    if (s.liveWarsawClock) applyLiveWarsawClockConfig(s, this.ctx.sys, true);
    s.challengeOutcome = null;
    this.ctx.modeRules.applyActiveModeOverrides(s, this.ctx.sys);
    applyCrewHandoverOnSessionStart(s, this.ctx.sys);
    if (s.gameMode === 'challenge' && s.challengeId === 'rescue_vistula_m2') {
      const stadion = s.stations.find((st) => st.name.includes('Stadion Narodowy'));
      if (stadion) {
        s.kinematics = { ...s.kinematics, positionM: Math.max(0, stadion.distanceM - 40) };
        this.ctx.sys.rescueTowing.configure(true, s.stations, s.kinematics.positionM, 'vistula_m2');
      }
    }
    if (s.gameMode === 'challenge' && s.challengeId === 'tunnel_evacuation') {
      const firstDist = s.stations[0]?.distanceM ?? 550;
      s.kinematics = { ...s.kinematics, positionM: Math.max(120, firstDist - 220), speedMs: 0, speedKmh: 0 };
      this.ctx.sys.intercomEvac.startTunnelEvacuationCrisis();
    }
    if (s.gameMode === 'station_duty') {
      startStationDutySession(s, this.ctx.sys);
    }
    s.phase = 'playing';
  }
  public pause(): void { if (this.ctx.state.phase === 'playing') this.ctx.state.phase = 'paused'; }
  public resume(): void { if (this.ctx.state.phase === 'paused') this.ctx.state.phase = 'playing'; }
  public reset(): void {
    if (this.ctx.state.gameMode === 'full_shift' && this.ctx.state.fullShiftBaseLine) {
      this.ctx.modeRules.applyLineSpec(this.ctx.state, this.ctx.sys, sliceOutboundLineForFullShift(this.ctx.state.fullShiftBaseLine));
    } else if (this.ctx.state.gameMode === 'exam') {
      applyExamPresetToState(this.ctx.state, this.ctx.sys, this.ctx.state.examId, (l) => this.ctx.modeRules.applyLineSpec(this.ctx.state, this.ctx.sys, l));
    }
    resetRunMetrics(this.ctx.state); resetSubsystemControllers(this.ctx.state, this.ctx.sys); this.ctx.modeRules.applyActiveModeOverrides(this.ctx.state, this.ctx.sys);
  }
  public step(input: IControlInput, dtSec: number): IAudioEvents { return this.ctx.pipeline.step(this.ctx.state, this.ctx.sys, input, dtSec); }
  public getSnapshot(): ISimulationSnapshot { return this.ctx.snapshotAssembler.assemble(this.ctx.state, this.ctx.sys); }
}

import type { IAcademyController } from '../../domain/academySystem';
import type { IAnnouncementTracker } from '../../domain/announcementTracker';
import type { CabRadioActionId, CabRadioChannelId } from '../../domain/cabRadioCatalog';
import type { IPassengerComfortController } from '../../domain/comfortSystem';
import type { StartupModeId } from '../../domain/crewHandoverSystem';
import { isCustomLiveryId, type ICustomLiveryConfig } from '../../domain/customLiveryTypes';
import type { IEcoDrivingController } from '../../domain/ecoDrivingSystem';
import type { McbCircuitId } from '../../domain/equipmentCabinetSystem';
import type { IFeedbackTracker } from '../../domain/feedbackTracker';
import type { IIncidentController } from '../../domain/incidentSystem';
import type { INightInspectionController } from '../../domain/nightInspectionSystem';
import type { IPaIntercomController } from '../../domain/paIntercomSystem';
import type { IntercomCallTopicId } from '../../domain/passengerIntercomAndEvacuationSystem';
import type { PassengerSeatId } from '../../domain/passengerViewModel';
import type { IRadioController } from '../../domain/radioSystem';
import type { ICustomScenarioSpec } from '../../domain/scenarioStudioTypes';
import type { IScheduleController } from '../../domain/scheduleSystem';
import {
  applyColdDarkStartConfig,
  executeColdDarkStepTrigger,
} from '../../domain/simulation/coldDarkStepHelper';
import {
  adjustCruiseTargetKmh,
  setCruiseTargetKmh,
} from '../../domain/simulation/cruiseEcoHomologationHelper';
import {
  executeCompleteSwietokrzyskaFootTransfer,
  executeSwietokrzyskaHubLineTransfer,
  executeDeployTunnelEvacuationRamp,
  executeRequestOpenDepotGates,
  executeSelectPassengerIntercomChoice,
  executeStartTunnelEvacuationCrisis,
  executeStartWheelReprofiling,
  executeToggleEmergencyTunnelLights,
  executeTriggerPassengerIntercomCall,
} from '../../domain/simulation/depotEvacPassengerStepHelper';
import {
  executeResetPassengerBrake,
  executeTriggerClosedStation,
  executeTriggerPassengerBrake,
} from '../../domain/simulation/emergencyStepHelper';
import {
  applyCustomLiveryToState,
  performFleetTechnicalService,
  resolveTrainSpecWithLiveryAndWear,
} from '../../domain/simulation/fleetAndTurnoutStepHelper';
import {
  applyLiveWarsawClockConfig,
  applyStartupModeConfig,
  executeBoardHandoverCab,
  executeSignHandoverLogbook,
  executeToggleCouplerCamera,
  executeToggleTcmsCarIsolation,
  executeTriggerHermeticGateTest,
} from '../../domain/simulation/handoverAndGatesHelper';
import { executeOccJumpIn, executeReturnToOcc } from '../../domain/simulation/occJumpInHelper';
import { executeToggleRailfanCamera } from '../../domain/simulation/pneumaticsAndRailfanHelper';
import { executeToggleCabinetView } from '../../domain/simulation/psdAndMcbHelper';
import { executeCoupleRescueTrain } from '../../domain/simulation/rescueAndDispatcherStepHelper';
import { startStationDutySession } from '../../domain/simulation/stationDutyStepHelper';
import {
  buildWalkAroundContext,
  executeSetCabRadioChannel,
  executeToggleFlashlight,
  executeToggleWalkAround,
  executeTransmitCabRadio,
  executeWalkAroundInteract,
} from '../../domain/simulation/walkAroundAndRadioStepHelper';
import { applyWtpLiveSnapshotToSimulation } from '../../domain/simulation/wtpStepHelper';
import {
  startStpKabatyPulloutSession,
  triggerStpPulloutActionCommand,
} from '../../domain/simulation/stpPulloutStepHelper';
import type { StpPulloutActionId } from '../../domain/stpKabatyPulloutScenario';
import type { ITachographRecorder } from '../../domain/tachographSystem';
import type { DispatcherTimeScale, DispatcherTrackDirection } from '../../domain/trafficDispatcherTypes';
import type { TunnelInterventionKind } from '../../domain/tunnelInterventionSystem';
import type {
  ChallengeId,
  ColdDarkStepId,
  ExamId,
  GameModeId,
  HeadlightMode,
  IControlInput,
  IMetroLineSpec,
  ISpeedLimitZone,
  IStationSpec,
  ITrainPhysicsModel,
  LiveDispatchOrderKind,
  MetroLineId,
  OperationalEventsMode,
  PaAnnouncementId,
  StoryScenarioId,
  TimeOfDayId,
  TrainLiveryId,
  TrainModelId,
  TurnaroundProcedureActionId,
  WeatherModeId,
} from '../../domain/types';
import type { IWalkAroundMoveInput, WalkInteractableId } from '../../domain/walkAroundTypes';
import type { IWtpLiveSnapshot } from '../../domain/wtp/wtpTypes';
import { LINE_M1_SPEED_ZONES, LINE_M1_STATIONS, getMetroLineSpec } from '../stations';
import type { IAtoController } from '../systems/atoContracts';
import type { DynamicTimeRate } from '../systems/dynamicCycleSystem';
import type { FleetMaintenanceStore } from '../systems/fleetMaintenanceTypes';
import type { ILightingAndSparksController } from '../systems/lightingAndSparksSystem';
import type { ISignalController } from '../systems/signalSystem';
import type { ITrafficController } from '../systems/trafficContracts';
import type { ITurnaroundController } from '../systems/turnaroundSystem';
import type { IWeatherController } from '../systems/weatherSystem';
import type {
  TcmsCarIsolationKind,
  TcmsFaultKind,
  TcmsResolutionAction,
} from '../trains/tcms/tcmsTypes';
import type { IMetroSimulation } from './simulationApiSlices';
import {
  createEngineRuntimeContext,
  type IEngineRuntimeContext,
  type IMetroSimulationCollaborators,
} from './simulationContextFactory';
import { buildNextSignalProgress, buildStationProgress } from './simulationHelpers';
import { resetRunMetrics, resetSubsystemControllers } from './simulationState';
import type { IAudioEvents, IScoringEvaluator, ISimulationSnapshot } from './snapshotSlices';

export class MetroSimulationEngine implements IMetroSimulation {
  private readonly ctx: IEngineRuntimeContext;

  public constructor(
    physics: ITrainPhysicsModel,
    scoring: IScoringEvaluator,
    stations: readonly IStationSpec[] = LINE_M1_STATIONS,
    speedZones: readonly ISpeedLimitZone[] = LINE_M1_SPEED_ZONES,
    feedback?: IFeedbackTracker,
    signals?: ISignalController,
    announcements?: IAnnouncementTracker,
    schedule?: IScheduleController,
    incidents?: IIncidentController,
    traffic?: ITrafficController,
    radio?: IRadioController,
    weather?: IWeatherController,
    academy?: IAcademyController,
    tachograph?: ITachographRecorder,
    ato?: IAtoController,
    lighting?: ILightingAndSparksController,
    nightInspection?: INightInspectionController,
    comfort?: IPassengerComfortController,
    paIntercom?: IPaIntercomController,
    turnaround?: ITurnaroundController,
    ecoDriving?: IEcoDrivingController,
    collaborators?: IMetroSimulationCollaborators,
  ) {
    this.ctx = createEngineRuntimeContext(
      physics,
      scoring,
      stations,
      speedZones,
      {
        feedback,
        signals,
        announcements,
        schedule,
        incidents,
        traffic,
        radio,
        weather,
        academy,
        tachograph,
        ato,
        lighting,
        nightInspection,
        comfort,
        paIntercom,
        turnaround,
        ecoDriving,
      },
      collaborators,
    );
  }

  public setMetroLine(lineId: MetroLineId): void {
    this.setMetroLineSpec(getMetroLineSpec(lineId));
  }

  public setMetroLineSpec(nextLine: IMetroLineSpec): void {
    this.ctx.lifecycle.setMetroLineSpec(this.ctx.state, this.ctx.sys, this.ctx.modeRules, nextLine);
  }

  public setGameMode(mode: GameModeId): void {
    this.ctx.lifecycle.setGameMode(this.ctx.state, this.ctx.sys, this.ctx.modeRules, mode);
  }

  public setExam(examId: ExamId): void {
    this.ctx.lifecycle.setExam(this.ctx.state, this.ctx.sys, this.ctx.modeRules, examId);
  }

  public setCaShpEnabled(enabled: boolean): void {
    this.ctx.state.caShpSettingEnabled = enabled;
    this.ctx.sys.incidents.setCaShpEnabled?.(this.ctx.state.gameMode === 'exam' ? true : enabled);
  }

  public toggleAto(): boolean {
    return this.ctx.commands.toggleAto(this.ctx.state, this.ctx.sys);
  }

  public adjustCruiseTargetKmh(deltaKmh: number): number {
    return adjustCruiseTargetKmh(this.ctx.state, this.ctx.sys, deltaKmh);
  }

  public setCruiseTargetKmh(targetKmh: number): number {
    return setCruiseTargetKmh(this.ctx.state, this.ctx.sys, targetKmh);
  }

  public cycleHeadlightMode(): HeadlightMode {
    return this.ctx.commands.cycleHeadlightMode(this.ctx.state, this.ctx.sys);
  }

  public toggleCabLight(): boolean {
    const n = this.ctx.sys.lighting.toggleCabLight();
    this.ctx.sys.feedback.push(n ? 'Lampka kabiny: WŁ.' : 'Lampka kabiny: WYŁ.', 0, 'neutral');
    return n;
  }

  public toggleSunVisor(): boolean {
    const n = this.ctx.sys.lighting.toggleSunVisor?.() ?? false;
    this.ctx.sys.feedback.push(
      n ? 'Roleta przeciwsłoneczna: OPUSZCZONA [O]' : 'Roleta przeciwsłoneczna: PODNIESIONA [O]',
      0,
      'neutral',
    );
    return n;
  }

  public setSop2InterventionEnabled(enabled: boolean): void {
    this.ctx.state.sop2SettingEnabled = enabled;
    this.ctx.state.sop2SandboxOverride = this.ctx.state.gameMode === 'sandbox';
    this.ctx.sys.sop2.setInterventionEnabled(enabled);
  }

  public setOperationalEventsMode(mode: OperationalEventsMode): void {
    this.ctx.state.operationalEventsMode = mode;
    this.ctx.modeRules.applyActiveModeOverrides(this.ctx.state, this.ctx.sys);
  }

  public triggerPaAnnouncement(id: PaAnnouncementId) {
    return this.ctx.commands.triggerPaAnnouncement(this.ctx.state, this.ctx.sys, id);
  }

  public enterTurnaroundSiding(): boolean {
    return this.ctx.commands.enterTurnaroundSiding(this.ctx.state, this.ctx.sys);
  }

  public enterDirectTerminusTurnaround(): boolean {
    return this.ctx.commands.enterDirectTerminusTurnaround(this.ctx.state, this.ctx.sys);
  }

  public enterTechnicalSidingFinish(): boolean {
    return this.ctx.commands.enterTechnicalSidingFinish(this.ctx.state, this.ctx.sys);
  }

  public performTurnaroundStepAction(action: TurnaroundProcedureActionId): boolean {
    return this.ctx.commands.performTurnaroundProcedureAction(this.ctx.state, this.ctx.sys, action);
  }

  public advanceTurnaroundProcedure(): boolean {
    return this.ctx.commands.advanceTurnaroundProcedure(this.ctx.state, this.ctx.sys);
  }

  public beginCabSwitch(): boolean {
    return this.ctx.commands.beginCabSwitch(this.ctx.state, this.ctx.sys);
  }

  public completeCabSwitch(reversedLine: IMetroLineSpec): boolean {
    return this.ctx.commands.completeCabSwitch(this.ctx.state, this.ctx.sys, this.ctx.modeRules, reversedLine);
  }

  public confirmLiveDispatchOrder(): boolean {
    return this.ctx.commands.confirmLiveDispatchOrder(this.ctx.state, this.ctx.sys);
  }

  public enterShortTurnSiding(): boolean {
    return this.ctx.commands.enterShortTurnSiding(this.ctx.state, this.ctx.sys);
  }

  public forceTriggerLiveDispatchOrder(kind: LiveDispatchOrderKind): boolean {
    const progress = buildStationProgress(this.ctx.state);
    return this.ctx.sys.liveDispatcher.forceTriggerOrder(
      kind,
      progress.stationIndex,
      progress.station.name,
      buildNextSignalProgress(this.ctx.state, this.ctx.sys),
    );
  }

  public setChallenge(challengeId: ChallengeId): void {
    this.ctx.state.challengeId = challengeId;
    if (this.ctx.state.gameMode === 'challenge') {
      this.ctx.modeRules.applyActiveModeOverrides(this.ctx.state, this.ctx.sys);
    }
  }

  public setWeatherMode(mode: WeatherModeId): void {
    this.ctx.sys.weather.setMode(mode);
  }

  public triggerSandboxOncomingTrain(): void {
    this.ctx.commands.triggerSandboxOncomingTrain(this.ctx.state, this.ctx.sys);
  }

  public cycleSandboxNextSignal(): void {
    this.ctx.commands.cycleSandboxNextSignal(this.ctx.state, this.ctx.sys);
  }

  public setTrainModel(modelId: TrainModelId): void {
    this.ctx.commands.applyTrainModel(this.ctx.state, this.ctx.sys, modelId);
    this.ctx.state.trainModel = resolveTrainSpecWithLiveryAndWear(modelId, this.ctx.state, this.ctx.sys);
  }

  public setTrainLivery(liveryId: TrainLiveryId): void {
    this.ctx.state.selectedLiveryId = liveryId;
    if (!isCustomLiveryId(liveryId)) this.ctx.state.customLiveryConfig = null;
    this.ctx.state.trainModel = resolveTrainSpecWithLiveryAndWear(
      this.ctx.state.trainModel.id,
      this.ctx.state,
      this.ctx.sys,
    );
  }

  public setCustomLiveryConfig(config: ICustomLiveryConfig | null): void {
    applyCustomLiveryToState(this.ctx.state, this.ctx.sys, config);
  }

  public performFleetService(trainModelId?: TrainModelId) {
    const rec = performFleetTechnicalService(this.ctx.state, this.ctx.sys, trainModelId);
    if (!trainModelId || trainModelId === this.ctx.state.trainModel.id) {
      this.ctx.sys.depotLatheWash.reset(100, this.ctx.state.line.hasSurfaceStart);
    }
    return rec;
  }

  public getFleetMaintenanceStore(): FleetMaintenanceStore {
    return this.ctx.sys.fleetMaintenance.loadStore();
  }

  public replaceFleetMaintenanceStore(store: FleetMaintenanceStore): FleetMaintenanceStore {
    const next = this.ctx.sys.fleetMaintenance.replaceStore(store);
    this.ctx.state.trainModel = resolveTrainSpecWithLiveryAndWear(
      this.ctx.state.trainModel.id,
      this.ctx.state,
      this.ctx.sys,
    );
    return next;
  }

  public setTimeOfDay(timeOfDayId: TimeOfDayId): void {
    this.ctx.commands.applyTimeOfDay(this.ctx.state, this.ctx.sys, this.ctx.modeRules, timeOfDayId);
  }

  public setDynamicTimeRate(rate: DynamicTimeRate): void {
    this.ctx.state.dynamicTimeRate = rate;
  }

  public setDepotHallStart(enabled: boolean): void {
    this.ctx.commands.setDepotHallStart(this.ctx.state, enabled);
  }

  public setPassengerSeat(seatId: PassengerSeatId): void {
    this.ctx.commands.setPassengerSeat(this.ctx.state, seatId);
  }

  public setPassengerCarIndex(carIndex: number): void {
    this.ctx.commands.setPassengerCarIndex(this.ctx.state, carIndex);
  }

  public setTrainspottingSpotIndex(spotIndex: number): void {
    this.ctx.commands.setTrainspottingSpotIndex(this.ctx.state, this.ctx.sys, spotIndex);
  }

  public stepTrainspottingWalk(deltaM: number): void {
    this.ctx.commands.stepTrainspottingWalk(this.ctx.state, deltaM);
  }

  public forceTriggerPowerOutage(durationSec?: number): boolean {
    return this.ctx.cabAndElectrical.forceTriggerPowerOutage(this.ctx.sys, durationSec);
  }

  public resolveTcmsFault(action: TcmsResolutionAction): boolean {
    return this.ctx.cabAndElectrical.resolveTcmsFault(this.ctx.state, this.ctx.sys, action);
  }

  public forceTriggerTcmsFault(kind?: TcmsFaultKind): boolean {
    return this.ctx.cabAndElectrical.forceTriggerTcmsFault(this.ctx.state, this.ctx.sys, kind);
  }

  public toggleMcbBreaker(id: McbCircuitId): boolean {
    return this.ctx.cabAndElectrical.toggleMcbBreaker(this.ctx.state, this.ctx.sys, id);
  }

  public toggleCabinetView(): boolean {
    return executeToggleCabinetView(this.ctx.state, this.ctx.sys);
  }

  public setStartupMode(mode: StartupModeId): void {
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

  public toggleTcmsCarIsolation(carNumber: number, kind: TcmsCarIsolationKind): boolean {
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

  public coupleRescueTrain(): boolean {
    return executeCoupleRescueTrain(this.ctx.state, this.ctx.sys);
  }

  public dispatchTrafficTrain(direction: DispatcherTrackDirection, modelId?: TrainModelId): boolean {
    return this.ctx.sys.trafficDispatcher.dispatchTrain(direction, modelId);
  }

  public dispatchReserveFromStp(modelId?: TrainModelId): boolean {
    return this.ctx.sys.trafficDispatcher.dispatchReserveFromStp(modelId);
  }

  public toggleDispatcherSignal(signalId: number): boolean {
    return this.ctx.sys.trafficDispatcher.toggleSignalAspect(signalId);
  }

  public authorizeDispatcherSignalSz(signalId: number): boolean {
    return this.ctx.sys.trafficDispatcher.authorizeSignalSz(signalId);
  }

  public toggleDispatcherSwitch(switchId: string): boolean {
    return this.ctx.sys.trafficDispatcher.toggleSwitch(switchId);
  }

  public toggleDispatcherTrainHold(trainId: string): boolean {
    return this.ctx.sys.trafficDispatcher.toggleTrainHold(trainId);
  }

  public divertDispatcherTrainToSiding(trainId: string): boolean {
    return this.ctx.sys.trafficDispatcher.divertTrainToSiding(trainId);
  }

  public routeDispatcherTrainViaConnector(trainId: string): boolean {
    return this.ctx.sys.trafficDispatcher.routeTrainViaConnector(trainId);
  }

  public jumpInDispatcherTrain(trainId: string): boolean {
    return executeOccJumpIn(this.ctx.state, this.ctx.sys, this.ctx.modeRules, trainId);
  }

  public returnToOccDispatcher(): boolean {
    return executeReturnToOcc(this.ctx.state, this.ctx.sys, this.ctx.modeRules);
  }

  public startStoryScenario(scenarioId: StoryScenarioId): void {
    this.ctx.lifecycle.startStoryScenario(
      this.ctx.state,
      this.ctx.sys,
      this.ctx.modeRules,
      this.ctx.commands,
      scenarioId,
    );
  }

  public clearStoryScenario(): void {
    this.ctx.state.activeStoryScenarioId = null;
    this.ctx.sys.storyScenario.deactivate();
  }

  public startCustomScenario(spec: ICustomScenarioSpec): void {
    this.ctx.lifecycle.startCustomScenario(
      this.ctx.state,
      this.ctx.sys,
      this.ctx.modeRules,
      this.ctx.commands,
      spec,
    );
  }

  public clearCustomScenario(): void {
    this.ctx.sys.customScenario.deactivate();
  }

  public resolveDispatcherIncident(): boolean {
    return this.ctx.sys.trafficDispatcher.resolveActiveIncident();
  }

  public setDispatcherTimeScale(scale: DispatcherTimeScale): void {
    this.ctx.sys.trafficDispatcher.setTimeScale(scale);
  }

  public finishDispatcherShift(): void {
    this.ctx.sys.trafficDispatcher.finishShiftNow();
    const d = this.ctx.sys.trafficDispatcher.getState();
    this.ctx.state.score = d.score;
    this.ctx.state.passengersCarried = d.passengersCarried;
    this.ctx.state.phase = 'gameover';
  }

  public setColdDarkStart(enabled: boolean): void {
    this.ctx.state.startupMode = enabled ? 'cold_dark' : 'quick';
    applyColdDarkStartConfig(this.ctx.state, this.ctx.sys, enabled);
  }

  public triggerColdDarkStep(step: ColdDarkStepId): boolean {
    return executeColdDarkStepTrigger(this.ctx.state, this.ctx.sys, step);
  }

  public resetPassengerEmergencyBrake() {
    return executeResetPassengerBrake(this.ctx.state, this.ctx.sys);
  }

  public forceTriggerClosedStation(stationIndex?: number): string | null {
    return executeTriggerClosedStation(this.ctx.state, this.ctx.sys, stationIndex);
  }

  public forceTriggerPassengerBrake(): boolean {
    return executeTriggerPassengerBrake(this.ctx.state, this.ctx.sys);
  }

  public toggleWalkAround(): boolean {
    return executeToggleWalkAround(this.ctx.state, this.ctx.sys);
  }

  public exitWalkAround(): boolean {
    return this.ctx.sys.walkAround.exit();
  }

  public setWalkAroundMove(move: IWalkAroundMoveInput): void {
    this.ctx.state.walkAroundMoveInput = move;
  }

  public setWalkAroundLook(yawRad: number, pitchRad: number): void {
    this.ctx.sys.walkAround.setLookAngles(yawRad, pitchRad);
  }

  public interactWalkAround(explicitTarget?: WalkInteractableId) {
    return executeWalkAroundInteract(this.ctx.state, this.ctx.sys, this.ctx.commands, explicitTarget);
  }

  public grantWalkAroundFareTicket(ticketLabelPl?: string): void {
    this.ctx.sys.walkAround.grantFareTicket?.();
    this.ctx.state.pendingInspectionChime = true;
    const label = ticketLabelPl ? `Bilet WTP aktywny: ${ticketLabelPl} — bramki ZTM otwarte` : 'Bilet WTP aktywny — bramki ZTM otwarte';
    this.ctx.sys.feedback.push(label, 0, 'success');
  }

  public setCabRadioChannel(channel: CabRadioChannelId): boolean {
    return executeSetCabRadioChannel(this.ctx.state, this.ctx.sys, channel);
  }

  public transmitCabRadio(actionId: CabRadioActionId): boolean {
    return executeTransmitCabRadio(this.ctx.state, this.ctx.sys, this.ctx.commands, actionId);
  }

  public toggleNightGrinder(): boolean {
    return this.ctx.cabAndElectrical.toggleNightGrinder(this.ctx.sys);
  }

  public closeWsBreaker(): boolean {
    return this.ctx.cabAndElectrical.closeWsBreaker(this.ctx.state, this.ctx.sys);
  }

  public toggleLeanOutMirrorView(): boolean {
    return this.ctx.cabAndElectrical.toggleLeanOutMirrorView(this.ctx.state, this.ctx.sys);
  }

  public selectCameraPreset(digit: 1 | 2 | 3 | 4 | 5 | 6): boolean {
    return this.ctx.cabAndElectrical.selectCameraPreset(this.ctx.state, this.ctx.sys, digit);
  }

  public forceTriggerPhotocellBlockage(carNumber?: number): number {
    return this.ctx.sys.incidents.forceTriggerPhotocellBlockage?.(carNumber) ?? 3;
  }

  public setWtpLiveSnapshot(snapshot: IWtpLiveSnapshot): void {
    applyWtpLiveSnapshotToSimulation(this.ctx.state, this.ctx.sys, snapshot);
  }

  public toggleFlashlight(): boolean {
    return executeToggleFlashlight(this.ctx.state, this.ctx.sys);
  }

  public forceTriggerTunnelIntervention(kind?: TunnelInterventionKind): boolean {
    return this.ctx.cabAndElectrical.forceTriggerTunnelIntervention(this.ctx.sys, kind);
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

  public triggerPassengerIntercomCall(topic?: IntercomCallTopicId, carNumber?: number): boolean {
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
    if (res.changed) {
      if (res.enterPlatformWalk) {
        this.ctx.sys.walkAround.enter(buildWalkAroundContext(this.ctx.state, this.ctx.sys));
      } else {
        this.ctx.sys.walkAround.exit();
      }
    }
    this.ctx.sys.feedback.push(res.feedbackPl, 0, res.changed ? 'success' : 'warning');
    return res.changed;
  }

  public completeSwietokrzyskaFootTransfer(): boolean {
    return executeCompleteSwietokrzyskaFootTransfer(this.ctx.state, this.ctx.sys, (l) =>
      this.ctx.modeRules.applyLineSpec(this.ctx.state, this.ctx.sys, l),
    );
  }

  public transferAtSwietokrzyskaHub(): boolean {
    return executeSwietokrzyskaHubLineTransfer(this.ctx.state, this.ctx.sys, (l) =>
      this.ctx.modeRules.applyLineSpec(this.ctx.state, this.ctx.sys, l),
    );
  }

  public startStpKabatyPullout(): void {
    startStpKabatyPulloutSession(
      this.ctx.state,
      this.ctx.sys,
      this.ctx.modeRules,
      resetRunMetrics,
      resetSubsystemControllers,
    );
  }

  public stopStpKabatyPullout(): void {
    this.ctx.sys.stpPullout.stop();
  }

  public triggerStpPulloutAction(action: StpPulloutActionId): boolean {
    return triggerStpPulloutActionCommand(this.ctx.state, this.ctx.sys, action);
  }

  public start(): void {
    this.ctx.lifecycle.start(this.ctx.state, this.ctx.sys, this.ctx.modeRules, this.ctx.commands);
  }

  public pause(): void {
    if (this.ctx.state.phase === 'playing') this.ctx.state.phase = 'paused';
  }

  public resume(): void {
    if (this.ctx.state.phase === 'paused') this.ctx.state.phase = 'playing';
  }

  public reset(): void {
    this.ctx.lifecycle.reset(this.ctx.state, this.ctx.sys, this.ctx.modeRules);
  }

  public step(input: IControlInput, dtSec: number): IAudioEvents {
    return this.ctx.pipeline.step(this.ctx.state, this.ctx.sys, input, dtSec);
  }

  public getSnapshot(): ISimulationSnapshot {
    return this.ctx.snapshotAssembler.assemble(this.ctx.state, this.ctx.sys);
  }
}

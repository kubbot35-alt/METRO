import type { IDepotZoneState } from '../../domain/depotHallSystem';
import type { IFullShiftState } from '../../domain/fullShiftSystem';
import type { IPowerOutageState } from '../../domain/tunnelTechnicalEvents';
import type { IMetroGameController } from '../../hooks/useMetroGame';
import { useI18n } from '../../i18n/LanguageContext';
import { AcademyGuidePanel } from '../AcademyGuidePanel';
import { CabDashboardHud } from '../CabDashboardHud';
import { CabRadioPanel } from '../CabRadioPanel';
import { CctvPreviewOverlay } from '../CctvPreviewOverlay';
import { ColdDarkChecklistHud } from '../ColdDarkChecklistHud';
import { CabControlTooltip } from '../hud/CabControlTooltip';
import { CrewHandoverAndLogbookOverlay } from '../hud/CrewHandoverAndLogbookOverlay';
import { DeadZoneAndPhotocellBanner } from '../hud/DeadZoneAndPhotocellBanner';
import { DepotShuntingAndLatheBanner } from '../hud/DepotShuntingAndLatheBanner';
import { ExamHudTracker } from '../hud/ExamHudTracker';
import { HermeticGateHudBanner } from '../hud/HermeticGateHudBanner';
import { MinimalHudOverlay } from '../hud/MinimalHudOverlay';
import { NightServiceWorkBanner } from '../hud/NightServiceWorkBanner';
import { PassengerHudOverlay } from '../hud/PassengerHudOverlay';
import { PassengerIntercomAndEvacOverlay } from '../hud/PassengerIntercomAndEvacOverlay';
import { PsdAndEquipmentCabinetHudBar } from '../hud/PsdAndEquipmentCabinetHudBar';
import { RescueTowingHudBanner } from '../hud/RescueTowingHudBanner';
import { StationDutyHudOverlay } from '../hud/StationDutyHudOverlay';
import { StoryScenarioHudTracker } from '../hud/StoryScenarioHudTracker';
import { TrainspottingHudOverlay } from '../hud/TrainspottingHudOverlay';
import { WalkAroundHudOverlay } from '../hud/WalkAroundHudOverlay';
import { EmergencyProcedureBanner } from '../EmergencyProcedureBanner';
import { FreeCamHudPill } from '../FreeCamHudPill';
import { LiveDispatchMapOverlay } from '../LiveDispatchMapOverlay';
import { MobileTouchControls } from '../MobileTouchControls';
import { PaIntercomPanel } from '../PaIntercomPanel';
import { ReplayPlayerBar } from '../ReplayPlayerBar';
import { TcmsOverlayPanel } from '../TcmsOverlayPanel';
import { TopHudBar } from '../TopHudBar';
import { TrafficDispatcherOverlay } from '../TrafficDispatcherOverlay';
import { TurnaroundOverlay } from '../TurnaroundOverlay';

function ReturnToOccButton({ active, trainCode, onReturnToOcc }: { readonly active?: boolean; readonly trainCode?: string | null; readonly onReturnToOcc: () => void }) {
  const { tr } = useI18n();
  if (!active) return null;
  return (
    <button
      type="button"
      data-testid="return-to-occ-btn"
      onClick={onReturnToOcc}
      className="fixed top-[66px] left-3 z-30 pointer-events-auto px-3.5 py-1.5 rounded-md border-2 border-[#f5c71a] bg-[#161209]/95 hover:bg-[#f5c71a] text-[#f5c71a] hover:text-slate-950 font-display font-bold text-xs shadow-2xl cursor-pointer transition-colors"
    >
      {tr(`← Powrót do OCC (${trainCode ?? '3D'})`, `← Return to OCC (${trainCode ?? '3D'})`)}
    </button>
  );
}

function HudModeToastPill({ text }: { readonly text: string | null }) {
  if (!text) return null;
  return (
    <div role="status" data-testid="hud-mode-toast" className="fixed top-14 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 py-1.5 rounded-full metro-glass-hud border-[#f5c71a]/75 text-[#f5c71a] text-xs font-mono-tabular font-bold shadow-2xl">
      {text}
    </div>
  );
}

function DepotZoneBanner({ depotZone, depotId }: { readonly depotZone: IDepotZoneState; readonly depotId?: string }) {
  const { tr } = useI18n();
  if (!depotZone.inHall && !depotZone.inTurnout && !depotZone.inWashZone) return null;
  const stpName = depotId === 'stp_karolin' ? 'STP KAROLIN' : 'STP KABATY';
  const label = depotZone.inWashZone
    ? (depotZone.washSprayActive ? tr('MYJNIA AKTYWNA (≤ 10 km/h)', 'TRAIN WASH ACTIVE (≤ 10 km/h)') : tr('STREFA MYJNI · ZWOLNIJ DO 10 km/h', 'WASH ZONE · SLOW TO 10 km/h'))
    : depotZone.inTurnout ? tr(`ROZJAZD ${stpName} · LIMIT 20 km/h`, `${stpName} TURNOUT · LIMIT 20 km/h`) : tr(`HALA ${stpName} · WYJAZD MAX 20 km/h`, `${stpName} HALL · MAX 20 km/h`);
  const style = depotZone.washSprayActive ? 'border-sky-400 bg-sky-950/90 text-sky-100' : 'border-amber-400/80 bg-[#1a1409]/92 text-amber-100';
  return <div data-testid="depot-zone-banner" className={`fixed top-[66px] left-1/2 -translate-x-1/2 z-20 pointer-events-none px-3 py-1 rounded border text-[11px] font-mono-tabular font-bold shadow-lg ${style}`}>{label}</div>;
}

function PowerOutageBanner({ powerOutage }: { readonly powerOutage: IPowerOutageState }) {
  const { tr } = useI18n();
  if (!powerOutage.active) return null;
  return (
    <div data-testid="power-outage-banner" className="fixed top-[98px] left-1/2 -translate-x-1/2 z-20 pointer-events-none px-3.5 py-1 rounded border-2 border-rose-400 bg-rose-950/95 text-rose-100 text-[11px] font-mono-tabular font-bold shadow-lg">
      {tr(`ZANIK 750V (0V) · JAZDA Z ROZPĘDU (${powerOutage.remainingSec.toFixed(1)} s)`, `750V OUTAGE (0V) · COASTING (${powerOutage.remainingSec.toFixed(1)} s)`)}
    </div>
  );
}

function FullShiftStageBanner({ fullShift }: { readonly fullShift: IFullShiftState }) {
  const { tr } = useI18n();
  if (!fullShift.active) return null;
  return (
    <div data-testid="full-shift-stage-banner" className="fixed top-[66px] left-3 z-20 pointer-events-none px-2.5 py-1 rounded border border-amber-400/75 bg-[#161209]/92 text-amber-100 text-[10px] font-mono-tabular shadow-md flex items-center gap-2">
      <span className="font-bold text-amber-300">{tr('PEŁNA SŁUŻBA', 'FULL SHIFT')}</span>
      <span className="text-slate-100 font-bold">{tr(fullShift.stageTitlePl, fullShift.stageTitleEn)}</span>
    </div>
  );
}

function TunnelInterventionCabBanner({
  game,
}: {
  readonly game: IMetroGameController;
}) {
  const { tr } = useI18n();
  const ti = game.snapshot.tunnelIntervention;
  if (!ti?.active || game.snapshot.walkAround?.active) return null;
  return (
    <div
      data-testid="tunnel-intervention-cab-banner"
      className="fixed top-[102px] left-1/2 -translate-x-1/2 z-20 pointer-events-auto rounded-lg border-2 border-amber-400 bg-[#181207]/96 px-3 py-2 shadow-2xl flex flex-wrap items-center gap-2 text-xs max-w-[92vw]"
    >
      <span className="font-mono-tabular font-bold text-amber-300">
        {tr('AWARIA W TUNELU:', 'TUNNEL FAULT:')}
      </span>
      <span className="font-display font-bold text-slate-100">{tr(ti.titlePl, ti.titleEn)}</span>
      <button
        type="button"
        onClick={game.toggleCabRadio}
        className="px-2 py-0.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-[10.5px] font-mono-tabular font-bold cursor-pointer"
      >
        {ti.dispatchReported ? tr('✓ OCC powiadomione', '✓ OCC notified') : tr('[R] Radio OCC', '[R] OCC Radio')}
      </button>
      <button
        type="button"
        onClick={game.toggleWalkAround}
        className="px-2 py-0.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10.5px] font-mono-tabular font-bold cursor-pointer"
      >
        {tr('[C] Kładka ewakuacyjna', '[C] Evacuation Walkway')}
      </button>
    </div>
  );
}

function ActiveOverlaysAndControls({ game }: { readonly game: IMetroGameController }) {
  const { snapshot } = game;
  return (
    <>
      {game.cctvPreviewOpen && <CctvPreviewOverlay snapshot={snapshot} channel={game.cctvChannel} graphicsQuality={game.settings.graphicsQuality} liveMirrorsEnabled={game.settings.liveMirrorsEnabled} onSelectChannel={game.selectCctvChannel} onCanvasRef={game.registerCctvCanvas} onClose={game.closeCctvPreview} />}
      {snapshot.gameMode === 'academy' && snapshot.academy && snapshot.phase === 'playing' && <AcademyGuidePanel academy={snapshot.academy} gamepadConnected={game.gamepadStatus.connected} />}
      {game.touchControlsActive && snapshot.phase === 'playing' && snapshot.gameMode !== 'passenger' && <MobileTouchControls snapshot={snapshot} onLeverChange={game.setManualLeverAxis} onToggleDoorsLeft={game.toggleDoorsLeft} onToggleDoorsRight={game.toggleDoorsRight} onAcknowledgeCzuwak={game.acknowledgeCzuwak} onAcknowledgeRadio={game.acknowledgeRadio} onEmergencyBrake={game.triggerEmergencyBrake} onCycleCamera={game.cycleCamera} onToggleHeadlights={game.toggleHeadlights} onToggleCabLight={game.toggleCabLight} onToggleAto={game.toggleAto} onHornChange={game.setHornActive} onSanderChange={game.setSanderActive} />}
      {game.dispatchMapOpen && snapshot.phase === 'playing' && <LiveDispatchMapOverlay snapshot={snapshot} onClose={game.closeDispatchMap} />}
      {game.tcmsPanelOpen && snapshot.phase === 'playing' && (
        <TcmsOverlayPanel
          snapshot={snapshot}
          onResolveFault={game.resolveTcmsFault}
          onToggleCarIsolation={game.toggleTcmsCarIsolation}
          onResetPassengerBrake={game.resetPassengerEmergencyBrake}
          onToggleNightGrinder={game.toggleNightGrinder}
          onCloseWsBreaker={game.closeWsBreaker}
          onSimulateFault={game.simulateTcmsFault}
          onClose={game.closeTcmsPanel}
        />
      )}
      {game.paPanelOpen && snapshot.phase === 'playing' && <PaIntercomPanel snapshot={snapshot} onTriggerAnnouncement={game.triggerPaAnnouncement} onClose={game.closePaPanel} />}
      {game.cabRadioOpen && snapshot.phase === 'playing' && <CabRadioPanel snapshot={snapshot} onSelectChannel={game.selectCabRadioChannel} onTransmit={game.transmitCabRadio} onClose={game.closeCabRadio} />}
    </>
  );
}

function FullDriveHud({ game }: { readonly game: IMetroGameController }) {
  const { snapshot } = game;
  const isPassenger = snapshot.gameMode === 'passenger';
  const showColdHints = game.settings.coldDarkHintsEnabled !== false && !isPassenger && snapshot.phase === 'playing';
  return (
    <>
      <TopHudBar snapshot={snapshot} ghostDelta={game.ghostDelta} muted={game.muted} hudMode={game.hudMode} cctvPreviewOpen={game.cctvPreviewOpen} dispatchMapOpen={game.dispatchMapOpen} tcmsPanelOpen={game.tcmsPanelOpen} cabRadioOpen={game.cabRadioOpen} onCycleHudMode={game.cycleHudMode} onToggleMute={game.toggleMute} onToggleCctvPreview={game.toggleCctvPreview} onToggleDispatchMap={game.toggleDispatchMap} onToggleTcmsPanel={game.toggleTcmsPanel} onToggleCabRadio={game.toggleCabRadio} onToggleWalkAround={game.toggleWalkAround} onCycleCamera={game.cycleCamera} onToggleHelp={game.toggleHelp} onPause={game.pauseGame} onRestart={game.restartGame} onAcknowledgeRadio={game.acknowledgeRadio} onConfirmLiveDispatch={game.confirmLiveDispatchOrder} onEnterShortTurnSiding={game.enterShortTurnSiding} onSandboxSpawnTrain={game.triggerSandboxOncomingTrain} onSandboxCycleSignal={game.cycleSandboxNextSignal} />
      <ReturnToOccButton active={snapshot.occJumpInActive} trainCode={snapshot.occJumpInTrainCode} onReturnToOcc={game.returnToOccDispatcher} />
      {snapshot.storyScenario && <StoryScenarioHudTracker scenario={snapshot.storyScenario} />}
      <FullShiftStageBanner fullShift={snapshot.fullShift} />
      <DepotZoneBanner depotZone={snapshot.depotZone} depotId={snapshot.line.depotId} />
      <DepotShuntingAndLatheBanner
        snapshot={snapshot}
        onRequestOpenGates={game.requestOpenDepotGates}
        onStartWheelReprofiling={game.startWheelReprofiling}
        onToggleWipers={game.toggleWipers}
      />
      <PassengerIntercomAndEvacOverlay
        snapshot={snapshot}
        onSelectIntercomChoice={game.selectPassengerIntercomChoice}
        onToggleEmergencyLights={game.toggleEmergencyTunnelLights}
        onTransmitRadio={game.transmitCabRadio}
        onDeployEvacuationRamp={game.deployTunnelEvacuationRamp}
        onToggleWalkAround={game.toggleWalkAround}
      />
      <PowerOutageBanner powerOutage={snapshot.powerOutage} />
      <TunnelInterventionCabBanner game={game} />
      <DeadZoneAndPhotocellBanner snapshot={snapshot} onCloseWsBreaker={game.closeWsBreaker} onOpenCabRadio={game.toggleCabRadio} />
      <PsdAndEquipmentCabinetHudBar snapshot={snapshot} onToggleCabinetView={game.toggleCabinetView} onToggleMcbBreaker={game.toggleMcbBreaker} />
      <EmergencyProcedureBanner emergency={snapshot.emergencyProcedure} />
      <ExamHudTracker snapshot={snapshot} onAcknowledgeCzuwak={game.acknowledgeCzuwak} onOpenTcms={game.toggleTcmsPanel} />
      <RescueTowingHudBanner
        rescue={snapshot.rescueTowing}
        speedKmh={snapshot.kinematics.speedKmh}
        onCoupleConsist={game.coupleRescueTrain}
        onToggleCouplerCamera={game.toggleCouplerCamera}
      />
      <NightServiceWorkBanner nightInspection={snapshot.nightInspection} speedKmh={snapshot.kinematics.speedKmh} onToggleGrinder={game.toggleNightGrinder} />
      <HermeticGateHudBanner
        hermeticGates={snapshot.hermeticGates}
        isNightService={snapshot.timeOfDay.id === 'night_service'}
        onTriggerGateTest={game.triggerHermeticGateTest}
      />
      {snapshot.museumNightActive && (
        <div
          data-testid="museum-night-hud-badge"
          className="fixed top-[66px] left-3 z-20 pointer-events-none px-2.5 py-1 rounded border border-[#f5c71a]/80 bg-[#171208]/94 text-[#f5c71a] text-[10.5px] font-mono-tabular font-bold shadow-lg"
        >
          NOC MUZEÓW · SERIA 81 · M1 → M2 → M3
        </div>
      )}
      <div className="fixed top-[66px] right-3 z-20 pointer-events-auto flex items-center gap-1.5">
        <button
          type="button"
          data-testid="hud-open-companion-preview-btn"
          onClick={game.openCompanionPreview}
          className="px-2.5 py-1 rounded border border-cyan-400/70 bg-[#07131e]/92 hover:bg-cyan-500/25 text-cyan-200 text-[10.5px] font-mono-tabular font-bold cursor-pointer shadow-md"
        >
          ⧉ Companion HUD
        </button>
      </div>
      {showColdHints && <ColdDarkChecklistHud coldDark={snapshot.coldDark} onTriggerStep={game.triggerColdDarkStep} onToggleHeadlights={game.toggleHeadlights} />}
      <ActiveOverlaysAndControls game={game} />
      <CrewHandoverAndLogbookOverlay
        handover={snapshot.crewHandover}
        trainModelName={snapshot.trainModel.name}
        onBoardCab={game.boardHandoverCab}
        onSignLogbook={game.signHandoverLogbook}
      />
      <TurnaroundOverlay turnaround={snapshot.turnaround} speedKmh={snapshot.kinematics.speedKmh} onSwitchCab={game.triggerCabSwitch} onPerformStepAction={game.performTurnaroundStepAction} onToggleWalkAround={game.toggleWalkAround} />
      {snapshot.cameraMode === 'cab' && !game.freeCamState.active && <CabControlTooltip tooltip={game.cabHoverTooltip} />}
      {isPassenger ? (
        <PassengerHudOverlay
          view={snapshot.passengerView}
          freeRoam={snapshot.passengerFreeRoam}
          currentStationName={snapshot.currentStation.station.name}
          onSelectSeat={game.setPassengerSeat}
          onSelectCar={game.setPassengerCarIndex}
          onEnterPhotoMode={game.enterPhotoMode}
          onToggleSitByWindow={game.togglePassengerSitByWindow}
          onToggleBoardOrAlight={game.togglePassengerBoardOrAlight}
          onCompleteSwietokrzyskaTransfer={game.completeSwietokrzyskaFootTransfer}
        />
      ) : !(snapshot.crewHandover?.active && snapshot.crewHandover.phase !== 'completed') && <CabDashboardHud snapshot={snapshot} compactTouchMode={game.touchControlsActive} paPanelOpen={game.paPanelOpen} onTogglePaPanel={game.togglePaPanel} onToggleDoorsLeft={game.toggleDoorsLeft} onToggleDoorsRight={game.toggleDoorsRight} onToggleHeadlights={game.toggleHeadlights} onToggleCabLight={game.toggleCabLight} onToggleWipers={game.toggleWipers} onToggleAto={game.toggleAto} onAdjustCruiseTarget={game.adjustCruiseTargetKmh} onAcknowledgeCzuwak={game.acknowledgeCzuwak} onAcknowledgeRadio={game.acknowledgeRadio} onCycleCamera={game.cycleCamera} onEmergencyBrake={game.triggerEmergencyBrake} onHornChange={game.setHornActive} onSanderChange={game.setSanderActive} onLeverChange={game.setManualLeverAxis} />}
    </>
  );
}

function MinimalDriveHud({ game }: { readonly game: IMetroGameController }) {
  const { snapshot } = game;
  return (
    <>
      <MinimalHudOverlay snapshot={snapshot} onCycleHudMode={game.cycleHudMode} onPause={game.pauseGame} />
      <ReturnToOccButton active={snapshot.occJumpInActive} trainCode={snapshot.occJumpInTrainCode} onReturnToOcc={game.returnToOccDispatcher} />
      {snapshot.storyScenario && <StoryScenarioHudTracker scenario={snapshot.storyScenario} />}
      <EmergencyProcedureBanner emergency={snapshot.emergencyProcedure} />
      <ExamHudTracker snapshot={snapshot} onAcknowledgeCzuwak={game.acknowledgeCzuwak} onOpenTcms={game.toggleTcmsPanel} />
      <RescueTowingHudBanner
        rescue={snapshot.rescueTowing}
        speedKmh={snapshot.kinematics.speedKmh}
        onCoupleConsist={game.coupleRescueTrain}
        onToggleCouplerCamera={game.toggleCouplerCamera}
      />
      <CrewHandoverAndLogbookOverlay
        handover={snapshot.crewHandover}
        trainModelName={snapshot.trainModel.name}
        onBoardCab={game.boardHandoverCab}
        onSignLogbook={game.signHandoverLogbook}
      />
      <TurnaroundOverlay turnaround={snapshot.turnaround} speedKmh={snapshot.kinematics.speedKmh} onSwitchCab={game.triggerCabSwitch} onPerformStepAction={game.performTurnaroundStepAction} onToggleWalkAround={game.toggleWalkAround} />
      {game.touchControlsActive && snapshot.phase === 'playing' && snapshot.gameMode !== 'passenger' && (
        <MobileTouchControls snapshot={snapshot} onLeverChange={game.setManualLeverAxis} onToggleDoorsLeft={game.toggleDoorsLeft} onToggleDoorsRight={game.toggleDoorsRight} onAcknowledgeCzuwak={game.acknowledgeCzuwak} onAcknowledgeRadio={game.acknowledgeRadio} onEmergencyBrake={game.triggerEmergencyBrake} onCycleCamera={game.cycleCamera} onToggleHeadlights={game.toggleHeadlights} onToggleCabLight={game.toggleCabLight} onToggleAto={game.toggleAto} onHornChange={game.setHornActive} onSanderChange={game.setSanderActive} />
      )}
    </>
  );
}

export function PlayingHudLayer({ game }: { readonly game: IMetroGameController }) {
  const { snapshot } = game;
  if (snapshot.phase === 'title' || game.photoModeActive) return null;
  if (game.replayState.active) {
    return (
      <>
        {game.freeCamState.active && <FreeCamHudPill boostActive={game.freeCamState.boostActive} onExit={game.exitFreeCam} />}
        <ReplayPlayerBar state={game.replayState} freeCamActive={game.freeCamState.active} onTogglePlay={game.toggleReplayPlay} onSetSpeed={game.setReplaySpeed} onSeek={game.seekReplayProgress} onSetCamera={game.setReplayCameraPreset} onToggleDrone={game.toggleFreeCam} onExit={game.exitReplay} />
      </>
    );
  }
  if (snapshot.gameMode === 'dispatcher') {
    return (
      <TrafficDispatcherOverlay
        snapshot={snapshot}
        onDispatchTrain={game.dispatchTrafficTrain}
        onDispatchReserveStp={game.dispatchReserveFromStp}
        onToggleSignal={game.toggleDispatcherSignal}
        onAuthorizeSignalSz={game.authorizeDispatcherSignalSz}
        onToggleSwitch={game.toggleDispatcherSwitch}
        onToggleTrainHold={game.toggleDispatcherTrainHold}
        onDivertTrainToSiding={game.divertDispatcherTrainToSiding}
        onRouteTrainViaConnector={game.routeDispatcherTrainViaConnector}
        onJumpInTrain={game.jumpInDispatcherTrain}
        onResolveIncident={game.resolveDispatcherIncident}
        onSetTimeScale={game.setDispatcherTimeScale}
        onFinishShift={game.finishDispatcherShift}
        onReturnToTitle={game.returnToTitle}
      />
    );
  }
  if (snapshot.gameMode === 'trainspotting') return <TrainspottingHudOverlay snapshot={snapshot} muted={game.muted} onSelectSpot={game.selectTrainspottingSpot} onWalkStep={game.stepTrainspottingWalk} onEnterPhotoMode={game.enterPhotoMode} onToggleMute={game.toggleMute} onReturnToTitle={game.returnToTitle} />;
  if (snapshot.gameMode === 'station_duty' && !game.freeCamState.active) {
    return (
      <>
        <StationDutyHudOverlay
          snapshot={snapshot}
          onInteract={game.interactWalkAround}
          onToggleFlashlight={game.toggleFlashlight}
          onToggleRadio={game.toggleCabRadio}
          onReturnToTitle={game.returnToTitle}
        />
        {game.cabRadioOpen && snapshot.phase === 'playing' && <CabRadioPanel snapshot={snapshot} onSelectChannel={game.selectCabRadioChannel} onTransmit={game.transmitCabRadio} onClose={game.closeCabRadio} />}
      </>
    );
  }
  if (snapshot.walkAround?.active && !game.freeCamState.active) {
    return (
      <>
        <WalkAroundHudOverlay snapshot={snapshot} onExitWalkAround={game.exitWalkAround} onInteract={game.interactWalkAround} onToggleFlashlight={game.toggleFlashlight} onToggleRadio={game.toggleCabRadio} />
        {game.cabRadioOpen && snapshot.phase === 'playing' && <CabRadioPanel snapshot={snapshot} onSelectChannel={game.selectCabRadioChannel} onTransmit={game.transmitCabRadio} onClose={game.closeCabRadio} />}
      </>
    );
  }
  return (
    <>
      {game.freeCamState.active && <FreeCamHudPill boostActive={game.freeCamState.boostActive} belowTopHud={game.hudMode === 'full'} onExit={game.exitFreeCam} />}
      <HudModeToastPill text={game.hudToastText} />
      {game.hudMode === 'minimal' ? <MinimalDriveHud game={game} /> : game.hudMode === 'full' ? <FullDriveHud game={game} /> : null}
    </>
  );
}

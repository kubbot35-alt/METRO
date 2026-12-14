import { sharedAnnouncementSystem } from '../../audio/AnnouncementSystem';
import { AcademyGuidePanel } from '../../components/AcademyGuidePanel';
import { CabDashboardHud } from '../../components/CabDashboardHud';
import { CabRadioPanel } from '../../components/CabRadioPanel';
import { CctvPreviewOverlay } from '../../components/CctvPreviewOverlay';
import { ColdDarkChecklistHud } from '../../components/ColdDarkChecklistHud';
import { EmergencyProcedureBanner } from '../../components/EmergencyProcedureBanner';
import { CabControlTooltip } from '../../components/hud/CabControlTooltip';
import { CrewHandoverAndLogbookOverlay } from '../../components/hud/CrewHandoverAndLogbookOverlay';
import { DeadZoneAndPhotocellBanner } from '../../components/hud/DeadZoneAndPhotocellBanner';
import { DepotShuntingAndLatheBanner } from '../../components/hud/DepotShuntingAndLatheBanner';
import { ExamHudTracker } from '../../components/hud/ExamHudTracker';
import { HermeticGateHudBanner } from '../../components/hud/HermeticGateHudBanner';
import { IncidentAlertBanner } from '../../components/hud/IncidentAlertBanner';
import { MinimalHudOverlay } from '../../components/hud/MinimalHudOverlay';
import { NightServiceWorkBanner } from '../../components/hud/NightServiceWorkBanner';
import { PassengerHudOverlay } from '../../components/hud/PassengerHudOverlay';
import { PassengerIntercomAndEvacOverlay } from '../../components/hud/PassengerIntercomAndEvacOverlay';
import { PsdAndEquipmentCabinetHudBar } from '../../components/hud/PsdAndEquipmentCabinetHudBar';
import { RescueTowingHudBanner } from '../../components/hud/RescueTowingHudBanner';
import { StoryScenarioHudTracker } from '../../components/hud/StoryScenarioHudTracker';
import { StpKabatyPulloutChecklistHud } from '../../components/hud/StpKabatyPulloutChecklistHud';
import { SwietokrzyskaTransferOverlay } from '../../components/hud/SwietokrzyskaTransferOverlay';
import { LiveDispatchMapOverlay } from '../../components/LiveDispatchMapOverlay';
import { PaIntercomPanel } from '../../components/PaIntercomPanel';
import { TcmsOverlayPanel } from '../../components/TcmsOverlayPanel';
import { TopHudBar } from '../../components/TopHudBar';
import { TurnaroundOverlay } from '../../components/TurnaroundOverlay';
import type { IMetroGameController } from '../hooks/useMetroGame';
import {
  DepotZoneBanner,
  FullShiftStageBanner,
  PowerOutageBanner,
  ReturnToOccButton,
  TunnelInterventionCabBanner,
} from './HudStatusBanners';

export function ActiveOverlaysAndControls({ game }: { readonly game: IMetroGameController }) {
  const { snapshot } = game;
  return (
    <>
      {game.cctvPreviewOpen && <CctvPreviewOverlay snapshot={snapshot} channel={game.cctvChannel} graphicsQuality={game.settings.graphicsQuality} liveMirrorsEnabled={game.settings.liveMirrorsEnabled} onSelectChannel={game.selectCctvChannel} onCanvasRef={game.registerCctvCanvas} onClose={game.closeCctvPreview} />}
      {snapshot.gameMode === 'academy' && snapshot.academy && snapshot.phase === 'playing' && <AcademyGuidePanel academy={snapshot.academy} gamepadConnected={game.gamepadStatus.connected} />}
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

export function FullDriveHud({ game }: { readonly game: IMetroGameController }) {
  const { snapshot } = game;
  const isPassenger = snapshot.gameMode === 'passenger';
  const showColdHints = game.settings.coldDarkHintsEnabled !== false && !isPassenger && snapshot.phase === 'playing';
  return (
    <>
      <TopHudBar snapshot={snapshot} ghostDelta={game.ghostDelta} muted={game.muted} hudMode={game.hudMode} cctvPreviewOpen={game.cctvPreviewOpen} dispatchMapOpen={game.dispatchMapOpen} tcmsPanelOpen={game.tcmsPanelOpen} cabRadioOpen={game.cabRadioOpen} onCycleHudMode={game.cycleHudMode} onToggleMute={game.toggleMute} onToggleCctvPreview={game.toggleCctvPreview} onToggleDispatchMap={game.toggleDispatchMap} onToggleTcmsPanel={game.toggleTcmsPanel} onToggleCabRadio={game.toggleCabRadio} onToggleWalkAround={game.toggleWalkAround} onCycleCamera={game.cycleCamera} onToggleHelp={game.toggleHelp} onPause={game.pauseGame} onRestart={game.restartGame} onAcknowledgeRadio={game.acknowledgeRadio} onConfirmLiveDispatch={game.confirmLiveDispatchOrder} onEnterShortTurnSiding={game.enterShortTurnSiding} onSandboxSpawnTrain={game.triggerSandboxOncomingTrain} onSandboxCycleSignal={game.cycleSandboxNextSignal} />
      <ReturnToOccButton active={snapshot.occJumpInActive} trainCode={snapshot.occJumpInTrainCode} onReturnToOcc={game.returnToOccDispatcher} />
      {snapshot.storyScenario && <StoryScenarioHudTracker scenario={snapshot.storyScenario} />}
      <FullShiftStageBanner fullShift={snapshot.fullShift} />
      {!snapshot.stpPullout?.active && (
        <DepotZoneBanner depotZone={snapshot.depotZone} depotId={snapshot.line.depotId} />
      )}
      <DepotShuntingAndLatheBanner snapshot={snapshot} onRequestOpenGates={game.requestOpenDepotGates} onStartWheelReprofiling={game.startWheelReprofiling} onToggleWipers={game.toggleWipers} />
      <PassengerIntercomAndEvacOverlay snapshot={snapshot} onSelectIntercomChoice={game.selectPassengerIntercomChoice} onToggleEmergencyLights={game.toggleEmergencyTunnelLights} onTransmitRadio={game.transmitCabRadio} onDeployEvacuationRamp={game.deployTunnelEvacuationRamp} onToggleWalkAround={game.toggleWalkAround} />
      <PowerOutageBanner powerOutage={snapshot.powerOutage} />
      <TunnelInterventionCabBanner game={game} />
      <DeadZoneAndPhotocellBanner snapshot={snapshot} onCloseWsBreaker={game.closeWsBreaker} onOpenCabRadio={game.toggleCabRadio} />
      <PsdAndEquipmentCabinetHudBar snapshot={snapshot} onToggleCabinetView={game.toggleCabinetView} onToggleMcbBreaker={game.toggleMcbBreaker} />
      {!game.dispatchMapOpen && !game.swietokrzyskaWalkthrough.active && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3 w-full max-w-xl flex justify-center ${
            !snapshot.stpPullout?.active &&
            (snapshot.depotZone.inHall ||
              snapshot.depotZone.inTurnout ||
              snapshot.depotZone.inWashZone ||
              snapshot.challenge?.id === 'depot_shunting' ||
              (snapshot.kinematics.positionM <= 12 && snapshot.trackProfile.outdoorBlend > 0.25))
              ? 'top-[236px]'
              : 'top-[108px]'
          }`}
        >
          <IncidentAlertBanner />
        </div>
      )}
      <EmergencyProcedureBanner emergency={snapshot.emergencyProcedure} />
      <ExamHudTracker snapshot={snapshot} onAcknowledgeCzuwak={game.acknowledgeCzuwak} onOpenTcms={game.toggleTcmsPanel} />
      <RescueTowingHudBanner rescue={snapshot.rescueTowing} speedKmh={snapshot.kinematics.speedKmh} onCoupleConsist={game.coupleRescueTrain} onToggleCouplerCamera={game.toggleCouplerCamera} />
      <NightServiceWorkBanner nightInspection={snapshot.nightInspection} speedKmh={snapshot.kinematics.speedKmh} onToggleGrinder={game.toggleNightGrinder} />
      <HermeticGateHudBanner hermeticGates={snapshot.hermeticGates} isNightService={snapshot.timeOfDay.id === 'night_service'} onTriggerGateTest={game.triggerHermeticGateTest} />
      {snapshot.museumNightActive && (
        <div data-testid="museum-night-hud-badge" className="fixed top-[66px] left-3 z-20 pointer-events-none px-2.5 py-1 rounded border border-[#f5c71a]/80 bg-[#171208]/94 text-[#f5c71a] text-[10.5px] font-mono-tabular font-bold shadow-lg">
          NOC MUZEÓW · SERIA 81 · M1 → M2 → M3
        </div>
      )}
      <div className="fixed top-[66px] right-3 z-20 pointer-events-auto flex items-center gap-1.5">
        <button
          type="button"
          data-testid="metro-repeat-announcement-btn"
          title="Powtórz zapowiedź stacji [G]"
          onClick={() =>
            sharedAnnouncementSystem.repeatCurrentAnnouncement({
              mode: 'metro',
              stopName: snapshot.currentStation.station.name,
            })
          }
          className="px-2.5 py-1 rounded border border-amber-400/70 bg-[#171208]/92 hover:bg-amber-500/25 text-amber-200 text-[10.5px] font-mono-tabular font-bold cursor-pointer shadow-md"
        >
          📢 Zapowiedź [G]
        </button>
        <button type="button" data-testid="hud-open-companion-preview-btn" onClick={game.openCompanionPreview} className="px-2.5 py-1 rounded border border-cyan-400/70 bg-[#07131e]/92 hover:bg-cyan-500/25 text-cyan-200 text-[10.5px] font-mono-tabular font-bold cursor-pointer shadow-md">
          ⧉ Companion HUD
        </button>
      </div>
      {showColdHints && !game.swietokrzyskaWalkthrough.active && !snapshot.stpPullout?.active && <ColdDarkChecklistHud coldDark={snapshot.coldDark} onTriggerStep={game.triggerColdDarkStep} onToggleHeadlights={game.toggleHeadlights} />}
      {snapshot.stpPullout?.active && snapshot.phase === 'playing' && (
        <StpKabatyPulloutChecklistHud
          pullout={snapshot.stpPullout}
          coldDark={snapshot.coldDark}
          headlightsOn={snapshot.headlightsOn}
          nextSignalCode={snapshot.nextSignal?.signal.code ?? null}
          onAction={game.triggerStpPulloutAction}
          onDismiss={game.stopStpKabatyPullout}
        />
      )}
      <ActiveOverlaysAndControls game={game} />
      <CrewHandoverAndLogbookOverlay handover={snapshot.crewHandover} trainModelName={snapshot.trainModel.name} onBoardCab={game.boardHandoverCab} onSignLogbook={game.signHandoverLogbook} />
      {!game.swietokrzyskaWalkthrough.active && <TurnaroundOverlay turnaround={snapshot.turnaround} speedKmh={snapshot.kinematics.speedKmh} onSwitchCab={game.triggerCabSwitch} onPerformStepAction={game.performTurnaroundStepAction} onToggleWalkAround={game.toggleWalkAround} />}
      <SwietokrzyskaTransferOverlay snapshot={snapshot} walkthrough={game.swietokrzyskaWalkthrough} onStartTransfer={game.startSwietokrzyskaTransfer} />
      {snapshot.cameraMode === 'cab' && !game.freeCamState.active && !game.swietokrzyskaWalkthrough.active && <CabControlTooltip tooltip={game.cabHoverTooltip} />}
      {isPassenger ? (
        <PassengerHudOverlay view={snapshot.passengerView} freeRoam={snapshot.passengerFreeRoam} currentStationName={snapshot.currentStation.station.name} onSelectSeat={game.setPassengerSeat} onSelectCar={game.setPassengerCarIndex} onEnterPhotoMode={game.enterPhotoMode} onToggleSitByWindow={game.togglePassengerSitByWindow} onToggleBoardOrAlight={game.togglePassengerBoardOrAlight} onCompleteSwietokrzyskaTransfer={game.startSwietokrzyskaTransfer} />
      ) : !(snapshot.crewHandover?.active && snapshot.crewHandover.phase !== 'completed') && !game.swietokrzyskaWalkthrough.active && <CabDashboardHud snapshot={snapshot} paPanelOpen={game.paPanelOpen} onTogglePaPanel={game.togglePaPanel} onToggleDoorsLeft={game.toggleDoorsLeft} onToggleDoorsRight={game.toggleDoorsRight} onToggleHeadlights={game.toggleHeadlights} onToggleCabLight={game.toggleCabLight} onToggleWipers={game.toggleWipers} onToggleAto={game.toggleAto} onAdjustCruiseTarget={game.adjustCruiseTargetKmh} onAcknowledgeCzuwak={game.acknowledgeCzuwak} onAcknowledgeRadio={game.acknowledgeRadio} onCycleCamera={game.cycleCamera} onEmergencyBrake={game.triggerEmergencyBrake} onHornChange={game.setHornActive} onSanderChange={game.setSanderActive} onLeverChange={game.setManualLeverAxis} />}
    </>
  );
}

export function MinimalDriveHud({ game }: { readonly game: IMetroGameController }) {
  const { snapshot } = game;
  return (
    <>
      <MinimalHudOverlay snapshot={snapshot} onCycleHudMode={game.cycleHudMode} onPause={game.pauseGame} />
      <ReturnToOccButton active={snapshot.occJumpInActive} trainCode={snapshot.occJumpInTrainCode} onReturnToOcc={game.returnToOccDispatcher} />
      {!game.swietokrzyskaWalkthrough.active && (
        <div className="fixed top-[56px] left-1/2 -translate-x-1/2 z-20 pointer-events-none px-3 w-full max-w-xl flex justify-center">
          <IncidentAlertBanner />
        </div>
      )}
      {snapshot.storyScenario && <StoryScenarioHudTracker scenario={snapshot.storyScenario} />}
      <EmergencyProcedureBanner emergency={snapshot.emergencyProcedure} />
      <ExamHudTracker snapshot={snapshot} onAcknowledgeCzuwak={game.acknowledgeCzuwak} onOpenTcms={game.toggleTcmsPanel} />
      <RescueTowingHudBanner rescue={snapshot.rescueTowing} speedKmh={snapshot.kinematics.speedKmh} onCoupleConsist={game.coupleRescueTrain} onToggleCouplerCamera={game.toggleCouplerCamera} />
      <CrewHandoverAndLogbookOverlay handover={snapshot.crewHandover} trainModelName={snapshot.trainModel.name} onBoardCab={game.boardHandoverCab} onSignLogbook={game.signHandoverLogbook} />
      <TurnaroundOverlay turnaround={snapshot.turnaround} speedKmh={snapshot.kinematics.speedKmh} onSwitchCab={game.triggerCabSwitch} onPerformStepAction={game.performTurnaroundStepAction} onToggleWalkAround={game.toggleWalkAround} />
      <SwietokrzyskaTransferOverlay snapshot={snapshot} walkthrough={game.swietokrzyskaWalkthrough} onStartTransfer={game.startSwietokrzyskaTransfer} />
    </>
  );
}

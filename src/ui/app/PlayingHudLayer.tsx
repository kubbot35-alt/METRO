import { CabRadioPanel } from '../../components/CabRadioPanel';
import { FreeCamHudPill } from '../../components/FreeCamHudPill';
import { StationDutyHudOverlay } from '../../components/hud/StationDutyHudOverlay';
import { TrainspottingHudOverlay } from '../../components/hud/TrainspottingHudOverlay';
import { WalkAroundHudOverlay } from '../../components/hud/WalkAroundHudOverlay';
import { ReplayPlayerBar } from '../../components/ReplayPlayerBar';
import { TrafficDispatcherOverlay } from '../../components/TrafficDispatcherOverlay';
import type { IMetroGameController } from '../hooks/useMetroGame';
import { FullDriveHud, MinimalDriveHud } from './DriveHudModes';
import { HudModeToastPill } from './HudStatusBanners';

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
  if (snapshot.gameMode === 'trainspotting') {
    return <TrainspottingHudOverlay snapshot={snapshot} muted={game.muted} onSelectSpot={game.selectTrainspottingSpot} onWalkStep={game.stepTrainspottingWalk} onEnterPhotoMode={game.enterPhotoMode} onToggleMute={game.toggleMute} onReturnToTitle={game.returnToTitle} />;
  }
  if (snapshot.gameMode === 'station_duty' && !game.freeCamState.active) {
    return (
      <>
        <StationDutyHudOverlay snapshot={snapshot} onInteract={game.interactWalkAround} onToggleFlashlight={game.toggleFlashlight} onToggleRadio={game.toggleCabRadio} onReturnToTitle={game.returnToTitle} />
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

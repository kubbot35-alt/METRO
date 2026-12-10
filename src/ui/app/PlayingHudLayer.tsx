import { useEffect, useRef } from 'react';
import { sharedAnnouncementSystem } from '../../audio/AnnouncementSystem';
import { sharedWebAudioManager } from '../../audio/AudioManager';
import { CabRadioPanel } from '../../components/CabRadioPanel';
import { FreeCamHudPill } from '../../components/FreeCamHudPill';
import { StationDutyHudOverlay } from '../../components/hud/StationDutyHudOverlay';
import { TicketMachineModal } from '../../components/hud/TicketMachineModal';
import { TrainspottingHudOverlay } from '../../components/hud/TrainspottingHudOverlay';
import { WalkAroundHudOverlay } from '../../components/hud/WalkAroundHudOverlay';
import { ReplayPlayerBar } from '../../components/ReplayPlayerBar';
import { TrafficDispatcherOverlay } from '../../components/TrafficDispatcherOverlay';
import { isEditableElementTarget } from '../../core';
import { sharedCareerManager } from '../../systems/CareerManager';
import { sharedIncidentManager } from '../../systems/IncidentManager';
import type { IMetroGameController } from '../hooks/useMetroGame';
import { FullDriveHud, MinimalDriveHud } from './DriveHudModes';
import { HudModeToastPill } from './HudStatusBanners';

export function PlayingHudLayer({ game }: { readonly game: IMetroGameController }) {
  const { snapshot } = game;
  const prevDoorStateRef = useRef(snapshot.doorState);
  const pendingDepartureAnnounceRef = useRef<boolean>(false);
  const careerActiveRef = useRef<boolean>(false);
  const prevCareerPosMRef = useRef<number>(snapshot.kinematics.positionM);
  const prevCareerElapsedRef = useRef<number>(snapshot.elapsedTimeSec);
  const prevIncidentElapsedRef = useRef<number>(snapshot.elapsedTimeSec);

  useEffect(() => {
    sharedWebAudioManager.attachUserGestureUnlock();
    return () => {
      sharedWebAudioManager.silenceDrive();
      sharedAnnouncementSystem.cancel();
    };
  }, []);

  useEffect(() => {
    sharedWebAudioManager.setMuted(game.muted);
    sharedAnnouncementSystem.setMuted(game.muted);
  }, [game.muted]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (isEditableElementTarget(e.target)) return;
      if (snapshot.phase !== 'playing') return;
      if (e.code === 'KeyR' && !e.shiftKey && !e.repeat && sharedIncidentManager.hasPendingSensorReset()) {
        e.preventDefault();
        e.stopPropagation();
        sharedIncidentManager.resetSensorFault();
        return;
      }
      if (e.code === 'KeyG') {
        sharedAnnouncementSystem.repeatCurrentAnnouncement({
          mode: 'metro',
          stopName: snapshot.currentStation.station.name,
        });
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [snapshot.currentStation.station.name, snapshot.phase]);

  const randomEventsEnabled = game.settings.randomEventsEnabled !== false;

  useEffect(() => {
    if (snapshot.phase !== 'playing') {
      sharedWebAudioManager.silenceDrive();
      pendingDepartureAnnounceRef.current = false;
      if (snapshot.phase === 'title') {
        careerActiveRef.current = false;
      }
      return;
    }
    if (!careerActiveRef.current || snapshot.elapsedTimeSec < prevCareerElapsedRef.current) {
      careerActiveRef.current = true;
      sharedCareerManager.beginCourse();
      sharedIncidentManager.beginCourse(randomEventsEnabled, snapshot.line.id);
      prevCareerPosMRef.current = snapshot.kinematics.positionM;
      prevIncidentElapsedRef.current = snapshot.elapsedTimeSec;
    }
    const incDtSec = Math.max(0, Math.min(0.25, snapshot.elapsedTimeSec - prevIncidentElapsedRef.current));
    prevIncidentElapsedRef.current = snapshot.elapsedTimeSec;
    prevCareerElapsedRef.current = snapshot.elapsedTimeSec;
    const deltaM = Math.abs(snapshot.kinematics.positionM - prevCareerPosMRef.current);
    prevCareerPosMRef.current = snapshot.kinematics.positionM;
    const distanceKmDelta = deltaM > 0 && deltaM < 300 ? deltaM / 1000 : 0;
    sharedCareerManager.recordFrame({
      speedKmh: snapshot.kinematics.speedKmh,
      speedLimitKmh: snapshot.speedLimitKmh,
      emergencyBraking: snapshot.kinematics.emergencyBrake,
      distanceKmDelta,
    });
    sharedIncidentManager.update({
      dtSec: incDtSec,
      elapsedSec: snapshot.elapsedTimeSec,
      distanceKmDelta,
      speedKmh: snapshot.kinematics.speedKmh,
      anyDoorOpen: snapshot.doorState === 'open',
      atStopOrStation:
        snapshot.currentStation.inStopZone ||
        Math.abs(snapshot.currentStation.distanceToTargetM) <= 30,
      stopName: snapshot.currentStation.station.name,
      lineCode: snapshot.line.id,
      enabled: randomEventsEnabled,
    });
    if (
      snapshot.doorState === 'open' &&
      (snapshot.currentStation.inStopZone || Math.abs(snapshot.currentStation.distanceToTargetM) <= 30)
    ) {
      sharedCareerManager.recordStopArrival(
        `metro:${snapshot.line.id}:${snapshot.currentStation.station.id}`,
        Math.abs(snapshot.currentStation.distanceToTargetM),
        snapshot.schedule.deviationSec,
      );
    }

    const stationName = snapshot.currentStation.station.name;
    sharedAnnouncementSystem.setCurrentTarget({
      mode: 'metro',
      stopName: stationName,
    });
    const prevDoor = prevDoorStateRef.current;
    if (snapshot.doorState !== prevDoor) {
      prevDoorStateRef.current = snapshot.doorState;
      if (snapshot.doorState === 'open') {
        pendingDepartureAnnounceRef.current = false;
        sharedWebAudioManager.triggerDoorSequence('open');
      } else {
        pendingDepartureAnnounceRef.current = true;
        sharedWebAudioManager.triggerDoorSequence('close');
      }
    }
    if (
      pendingDepartureAnnounceRef.current &&
      snapshot.doorState === 'closed' &&
      Math.abs(snapshot.kinematics.speedKmh) > 1.2
    ) {
      pendingDepartureAnnounceRef.current = false;
      sharedAnnouncementSystem.announceDepartureIfNew(
        {
          mode: 'metro',
          stopName: stationName,
        },
        `metro:${snapshot.line.id}:${snapshot.currentStation.station.id}`,
      );
    }
    sharedWebAudioManager.updateDrive(
      snapshot.kinematics.speedKmh,
      'siemens_inspiro',
      Math.abs(snapshot.leverTarget),
    );
  }, [
    randomEventsEnabled,
    snapshot.currentStation.distanceToTargetM,
    snapshot.currentStation.inStopZone,
    snapshot.currentStation.station.id,
    snapshot.currentStation.station.name,
    snapshot.doorState,
    snapshot.elapsedTimeSec,
    snapshot.kinematics.emergencyBrake,
    snapshot.kinematics.positionM,
    snapshot.kinematics.speedKmh,
    snapshot.leverTarget,
    snapshot.line.id,
    snapshot.phase,
    snapshot.schedule.deviationSec,
    snapshot.speedLimitKmh,
  ]);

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
  const nearestStationName = snapshot.stationDuty?.active
    ? snapshot.stationDuty.stationName
    : snapshot.stations.reduce(
        (best, st) => (Math.abs(st.distanceM - snapshot.kinematics.positionM) < Math.abs(best.distanceM - snapshot.kinematics.positionM) ? st : best),
        snapshot.currentStation.station,
      ).name;
  const ticketModal = game.ticketMachineOpen && snapshot.phase === 'playing' ? (
    <TicketMachineModal
      stationName={nearestStationName}
      activeTicket={game.activeMetroTicket}
      onPurchase={game.purchaseMetroTicket}
      onClose={game.closeTicketMachine}
    />
  ) : null;
  if (snapshot.gameMode === 'station_duty' && !game.freeCamState.active) {
    return (
      <>
        <StationDutyHudOverlay snapshot={snapshot} onInteract={game.interactWalkAround} onToggleFlashlight={game.toggleFlashlight} onToggleRadio={game.toggleCabRadio} onReturnToTitle={game.returnToTitle} />
        {game.cabRadioOpen && snapshot.phase === 'playing' && <CabRadioPanel snapshot={snapshot} onSelectChannel={game.selectCabRadioChannel} onTransmit={game.transmitCabRadio} onClose={game.closeCabRadio} />}
        {ticketModal}
      </>
    );
  }
  if (snapshot.walkAround?.active && !game.freeCamState.active) {
    return (
      <>
        <WalkAroundHudOverlay snapshot={snapshot} onExitWalkAround={game.exitWalkAround} onInteract={game.interactWalkAround} onToggleFlashlight={game.toggleFlashlight} onToggleRadio={game.toggleCabRadio} />
        {game.cabRadioOpen && snapshot.phase === 'playing' && <CabRadioPanel snapshot={snapshot} onSelectChannel={game.selectCabRadioChannel} onTransmit={game.transmitCabRadio} onClose={game.closeCabRadio} />}
        {ticketModal}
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

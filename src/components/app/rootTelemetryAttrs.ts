import { getRankForXp } from '../../domain/driverProfile';
import { formatClockTime, formatDeviationTime } from '../../domain/scheduleSystem';
import { getStationPlatformLayout, getStationPlatformSide } from '../../domain/trackGeometry';
import type { IMetroGameController } from '../../hooks/useMetroGame';

function buildCoreDriveAttrs(game: IMetroGameController): Record<string, string | number> {
  const s = game.snapshot;
  return {
    'data-phase': s.phase, 'data-mode': s.gameMode, 'data-ato': s.atoEnabled ? '1' : '0', 'data-ato-status': s.atoStatus,
    'data-lang': game.settings.language, 'data-speed': Math.round(s.kinematics.speedKmh), 'data-position': Math.round(s.kinematics.positionM),
    'data-score': Math.round(s.score), 'data-doors': s.doorState, 'data-door-side': s.openDoorSide ?? 'none',
    'data-station': s.currentStation.station.code, 'data-platform-side': getStationPlatformSide(s.currentStation.station),
    'data-platform-layout': getStationPlatformLayout(s.currentStation.station), 'data-signal': s.nextSignal?.signal.aspect ?? 'none',
    'data-atp': s.atpActive ? '1' : '0', 'data-headlights': s.headlightMode, 'data-cab-light': s.cabLightOn ? 'on' : 'off',
    'data-sun-visor': s.sunVisorDown ? '1' : '0',
  };
}

function buildGameplayStatusAttrs(game: IMetroGameController): Record<string, string | number> {
  const s = game.snapshot;
  const ghostDelta = game.ghostDelta?.hasSplitComparison
    ? `${game.ghostDelta.scoreDelta}:${game.ghostDelta.timeDeltaSec}`
    : game.ghostDelta ? `target:${game.ghostDelta.ghostBestScore}` : 'none';
  return {
    'data-dim-prompt': s.lightingEffects.dimHighBeamPromptActive ? '1' : '0', 'data-spark-id': s.lightingEffects.sparkEventId,
    'data-night-service': s.nightInspection.active ? '1' : '0',
    'data-night-crews': `${s.nightInspection.passedCount}/${s.nightInspection.totalCount}`,
    'data-passengers': s.passengersCarried, 'data-lever': s.leverTarget.toFixed(2),
    'data-announcement': s.announcement?.text ?? '', 'data-clock': formatClockTime(s.schedule.currentClockSec),
    'data-delay': formatDeviationTime(s.schedule.deviationSec), 'data-czuwak': s.czuwak.active ? '1' : '0',
    'data-door-fault': s.doorFault.phase, 'data-grade': s.driverGrade, 'data-ghost-delta': ghostDelta,
  };
}

function buildRouteAndTrainAttrs(game: IMetroGameController): Record<string, string | number> {
  const s = game.snapshot;
  return {
    'data-train': s.trainModel.id, 'data-livery': s.trainModel.visual.liveryId ?? 'default',
    'data-eco-grade': s.ecoDriving.grade, 'data-eco-kwh': s.ecoDriving.netEnergyKwh.toFixed(2),
    'data-line': s.line.id, 'data-direction': s.line.direction ?? 'normal', 'data-start-station': s.line.startStationIndex ?? 0,
    'data-total-stations': s.totalStations, 'data-time-of-day': s.timeOfDay.id, 'data-camera': s.cameraMode,
    'data-oncoming': s.oncomingTrain.active ? '1' : '0', 'data-oncoming-mode': s.oncomingTrain.mode,
    'data-grade-pct': s.trackProfile.gradePercent.toFixed(1), 'data-elevation-m': s.trackProfile.elevationM.toFixed(1),
    'data-outdoor': s.trackProfile.outdoorBlend.toFixed(2), 'data-challenge': s.challenge?.id ?? 'none',
    'data-radio-active': s.radio.active ? '1' : '0', 'data-radio-ack': s.radio.acknowledgedCount,
  };
}

function buildSystemAndUiAttrs(game: IMetroGameController): Record<string, string | number> {
  const s = game.snapshot;
  return {
    'data-weather': s.weather.mode, 'data-wipers': s.weather.wipersOn ? 'on' : 'off',
    'data-wet-rails': s.weather.wetRailsActive ? '1' : '0', 'data-wheel-slip': s.weather.wheelSlipActive ? '1' : '0',
    'data-wheel-slip-kind': s.weather.wheelSlipKind, 'data-sander': s.weather.sanderActive ? '1' : '0',
    'data-adhesion': s.weather.adhesionCoeff.toFixed(2),
    'data-fov': game.settings.cabFovDeg, 'data-quality': game.settings.graphicsQuality,
    'data-rank': getRankForXp(game.driverProfile.xp).id, 'data-xp': game.driverProfile.xp,
    'data-custom-lines': game.customLines.length, 'data-photo-mode': game.photoModeActive ? '1' : '0',
    'data-photo-filter': game.photoState.filter, 'data-photo-fov': game.photoState.fovDeg, 'data-photo-tilt': game.photoState.rollDeg,
    'data-academy-step': s.academy?.currentStep ?? 0, 'data-academy-done': s.academy?.completed ? '1' : '0',
    'data-gamepad': game.gamepadStatus.connected ? '1' : '0', 'data-touch-controls': game.touchControlsActive ? '1' : '0',
    'data-live-mirrors': game.settings.liveMirrorsEnabled ? '1' : '0', 'data-cctv-open': game.cctvPreviewOpen ? '1' : '0',
    'data-cctv-channel': game.cctvChannel, 'data-comfort': s.comfort.currentPercent, 'data-gforce': s.comfort.totalG.toFixed(2),
    'data-pa-open': game.paPanelOpen ? '1' : '0', 'data-pa-used': s.paIntercom.announcementsUsedCount,
    'data-turnaround': s.turnaround.phase, 'data-legs': s.turnaround.legsCompleted,
    'data-sop2-limit': s.sop2.currentLimitKmh, 'data-sop2-target': s.sop2.targetLimitKmh ?? 'none',
    'data-sop2-status': s.sop2.status, 'data-sop2-intervention': s.sop2.interventionActive ? '1' : '0',
    'data-sop2-enabled': s.sop2.interventionEnabled ? '1' : '0',
    'data-waiting-pax': s.effectiveWaitingPassengers, 'data-boarding-pct': Math.round(s.boardingProgress * 100),
    'data-leading-ai-active': s.leadingTrain.active ? '1' : '0',
    'data-leading-ai-dist': s.leadingTrain.distanceAheadM !== null ? Math.round(s.leadingTrain.distanceAheadM) : 'none',
    'data-leading-ai-blocks': s.leadingTrain.blocksAhead ?? 'none',
    'data-dispatch-map-open': game.dispatchMapOpen ? '1' : '0',
    'data-tcms-open': game.tcmsPanelOpen ? '1' : '0',
    'data-tcms-fault': s.tcms.activeFault,
    'data-tcms-resolved': s.tcms.resolvedFaultsCount,
    'data-cab-shake': game.settings.cabShakeEnabled ? '1' : '0',
    'data-rescue-phase': s.rescueTowing.phase,
    'data-rescue-dist': Math.round(s.rescueTowing.distanceToCouplerM),
    'data-rescue-coupled': s.rescueTowing.coupled ? '1' : '0',
    'data-dispatcher-flow': s.trafficDispatcher.flowPercent,
    'data-dispatcher-trains': s.trafficDispatcher.trains.length,
    'data-hud-mode': game.hudMode,
  };
}

function buildColdDarkAttrs(game: IMetroGameController): Record<string, string | number> {
  const cd = game.snapshot.coldDark;
  const em = game.snapshot.emergencyProcedure;
  return {
    'data-cold-dark': cd.enabled ? '1' : '0',
    'data-cold-dark-step': cd.activeStep,
    'data-cold-dark-unlocked': cd.tractionUnlocked ? '1' : '0',
    'data-cold-dark-voltage': Math.round(cd.lineVoltageV),
    'data-cold-dark-bar': cd.brakePipeBar.toFixed(1),
    'data-replay': game.replayState.active ? '1' : '0',
    'data-freecam': game.freeCamState.active ? '1' : '0',
    'data-closed-station': em.closedStationIndex ?? 'none',
    'data-pax-ebrake': em.passengerBrakeActive ? '1' : '0',
    'data-pipe-bar': em.brakePipeBar.toFixed(1),
    'data-load-pct': Math.round(game.snapshot.passengerLoad.occupancyPercent),
    'data-mass-tonnes': Math.round(game.snapshot.passengerLoad.massTonnes),
    'data-heavy-load': game.snapshot.passengerLoad.heavyLoadActive ? '1' : '0',
    'data-signal-code': game.snapshot.nextSignal?.signal.code ?? 'none',
    'data-signal-designation': game.snapshot.nextSignal?.signal.designation ?? 'none',
    'data-czuwak-phase': game.snapshot.czuwak.phase ?? 'idle',
    'data-ca-shp-enabled': game.snapshot.czuwak.enabled === false ? '0' : '1',
    'data-ca-shp-lockout': game.snapshot.czuwak.tcmsResetRequired ? '1' : '0',
    'data-exam-id': game.snapshot.exam?.examId ?? 'none',
    'data-exam-score': game.snapshot.exam?.liveScore ?? 0,
    'data-s1-aborted': game.snapshot.s1Aborted ? '1' : '0',
    'data-walk-around': game.snapshot.walkAround?.active ? '1' : '0',
    'data-walk-loc': game.snapshot.walkAround?.location ?? 'none',
    'data-walk-inspected': `${game.snapshot.walkAround?.inspectedCount ?? 0}/${game.snapshot.walkAround?.totalCheckpoints ?? 3}`,
    'data-walk-xp-bonus': game.snapshot.walkAround?.inspectionXpBonusPct ?? 0,
    'data-cab-radio-open': game.cabRadioOpen ? '1' : '0',
    'data-cab-radio-ch': game.snapshot.cabRadio?.activeChannel ?? 1,
    'data-cab-radio-tx': game.snapshot.cabRadio?.transmissionCount ?? 0,
    'data-exposure-pct': game.settings.exposurePercent ?? 100,
    'data-livery-studio': game.liveryStudioOpen ? '1' : '0',
    'data-fleet-km': (game.snapshot.fleetMaintenance?.activeTrain.mileageKm ?? 0).toFixed(1),
    'data-fleet-brakes': Math.round(game.snapshot.fleetMaintenance?.activeTrain.brakesPct ?? 100),
    'data-time-rate': game.snapshot.dynamicCycle?.timeRate ?? game.dynamicTimeRate,
    'data-trailing-ai': game.snapshot.trailingTraffic?.trains.length ?? 0,
    'data-trailing-queued': game.snapshot.trailingTraffic?.queuedCount ?? 0,
    'data-cab-decor': [
      game.cabDecor.coffeeMugEnabled ? 'mug' : '',
      game.cabDecor.wtpLanyardEnabled ? 'lanyard' : '',
      game.cabDecor.miniTrainModel !== 'none' ? game.cabDecor.miniTrainModel : '',
      game.cabDecor.sunglassesNotebookEnabled ? 'notes' : '',
    ].filter(Boolean).join(',') || 'none',
    'data-roster-done': game.weeklyRosterState.days.filter((d) => d.completed).length,
    'data-startup-mode': game.snapshot.startupMode ?? 'quick',
    'data-handover-phase': game.snapshot.crewHandover?.phase ?? 'inactive',
    'data-live-warsaw-clock': game.snapshot.liveWarsawClock ? '1' : '0',
    'data-tcms-active-traction-cars': game.snapshot.tcms.activeTractionCarsCount,
    'data-tcms-isolated-doors': game.snapshot.tcms.isolatedDoorCars.join(',') || 'none',
    'data-tcms-isolated-brakes': game.snapshot.tcms.isolatedBrakeCars.join(',') || 'none',
    'data-rescue-coupler-cam': game.snapshot.rescueTowing.couplerCameraActive ? '1' : '0',
    'data-hermetic-gate-testing': game.snapshot.hermeticGates?.activeGateId ?? 'none',
    'data-museum-night': game.snapshot.museumNightActive ? '1' : '0',
    'data-wtp-enabled': game.wtpSnapshot.enabled ? '1' : '0',
    'data-wtp-status': game.wtpSnapshot.status,
    'data-wtp-headway-sec': game.wtpSnapshot.headwaysByLine[game.snapshot.line.id === 'M2' ? 'M2' : game.snapshot.line.id === 'M3' ? 'M3' : 'M1']?.headwaySec ?? 0,
    'data-wtp-alerts-count': game.wtpSnapshot.alerts.length,
    'data-wtp-effect-active': game.snapshot.wtpLive?.activeGameplayEffect.active ? '1' : '0',
    'data-flashlight-on': game.snapshot.walkAround?.flashlightOn ? '1' : '0',
    'data-tunnel-walk': game.snapshot.walkAround?.active && game.snapshot.walkAround.location === 'tunnel' ? '1' : '0',
    'data-tunnel-intervention': game.snapshot.tunnelIntervention?.active ? (game.snapshot.tunnelIntervention.kind ?? 'active') : 'none',
    'data-museum-active': game.museumState.active ? '1' : '0',
    'data-museum-xray': game.museumState.xRayMode ? '1' : '0',
    'data-som-active': game.snapshot.stationDuty?.active ? '1' : '0',
    'data-som-tasks': game.snapshot.stationDuty?.tasksCompletedCount ?? 0,
    'data-daily-streak': game.dailyContractsState.streakDays,
    'data-railfan-active': game.snapshot.railfanCamera?.active ? '1' : '0',
    'data-reservoir-bar': (game.snapshot.pneumatics?.mainReservoirBar ?? 9.2).toFixed(1),
    'data-brake-cyl-bar': (game.snapshot.pneumatics?.brakeCylinderBar ?? 0).toFixed(1),
    'data-spring-brake-locked': game.snapshot.pneumatics?.springBrakeLocked ? '1' : '0',
    'data-soundpack-studio': game.soundpackStudioOpen ? '1' : '0',
  };
}

export function buildRootTelemetryAttributes(game: IMetroGameController): Record<string, string | number> {
  return {
    ...buildCoreDriveAttrs(game),
    ...buildGameplayStatusAttrs(game),
    ...buildRouteAndTrainAttrs(game),
    ...buildSystemAndUiAttrs(game),
    ...buildColdDarkAttrs(game),
  };
}

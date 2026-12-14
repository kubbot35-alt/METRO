import { useEffect, useRef } from 'react';
import { AaaPreloaderOverlay } from '../../components/AaaPreloaderOverlay';
import { CompanionDashboardApp } from '../../components/companion/CompanionDashboardApp';
import { FpsCounterBadge } from '../../components/FpsCounterBadge';
import { PortraitHintBanner } from '../../components/PortraitHintBanner';
import { TitleOverlay } from '../../components/TitleOverlay';
import { defaultHubSaveManager, LanguageProvider, type LanguageId } from '../../core';
import { ModalsAndToastsLayer, PlayingHudLayer, buildRootTelemetryAttributes } from '../../ui/app';
import { useMetroGame, type IMetroGameController } from '../../ui/hooks';
import { buildPhotoCssFilter } from '../../ui/presentation';
import { cleanupMetroRuntime } from './metroCleanup';

export interface IMetroModuleProps {
  readonly initialQuickDriveM1?: boolean;
  readonly onReturnToHub?: () => void;
  readonly onLanguageSync?: (language: LanguageId) => void;
  readonly onHubProfileSync?: () => void;
}

function MetroTitleScreenLayer({
  game,
  onReturnToHub,
}: {
  readonly game: IMetroGameController;
  readonly onReturnToHub?: () => void;
}) {
  const { snapshot } = game;
  if (snapshot.phase !== 'title') return null;
  return (
    <TitleOverlay
      activeLine={snapshot.line} baseLineSpec={game.baseLineSpec} routeDirection={game.routeDirection} startStationIndex={game.startStationIndex}
      depotHallStart={snapshot.depotZone.depotHallStartEnabled} trainspottingSpotIndex={snapshot.trainspotting.spotIndex}
      customLines={game.customLines} driverProfile={game.driverProfile} gamepadStatus={game.gamepadStatus} settings={game.settings}
      selectedModelId={snapshot.trainModel.id} selectedLiveryId={game.selectedLiveryId} selectedTimeOfDayId={snapshot.timeOfDay.id}
      selectedWeatherMode={snapshot.weather.mode} selectedGameMode={snapshot.gameMode} selectedChallengeId={snapshot.challenge?.id ?? 'inverter_fault'}
      coldDarkStart={snapshot.coldDark.enabled} startupMode={snapshot.startupMode ?? (snapshot.coldDark.enabled ? 'cold_dark' : 'quick')}
      liveWarsawClock={Boolean(snapshot.liveWarsawClock)} liveWarsawClockLabel={snapshot.liveWarsawClockSpec?.clockLabel ?? null}
      leaderboard={game.leaderboard}
      achievementCatalog={game.achievementCatalog} unlockedAchievements={game.unlockedAchievements}
      dailyShiftAssignment={game.dailyShiftAssignment} dailyShiftState={game.dailyShiftState} dailyShiftActive={game.dailyShiftActive}
      lastTachographRecord={game.lastTachographRecord} customLiveries={game.customLiveries}
      fleetMaintenanceStore={snapshot.fleetMaintenance ? { ...game.fleetMaintenanceStore, [snapshot.fleetMaintenance.activeTrain.trainModelId]: snapshot.fleetMaintenance.activeTrain } : game.fleetMaintenanceStore}
      liveryStudioOpen={game.liveryStudioOpen}
      dynamicTimeRate={game.dynamicTimeRate} weeklyRosterState={game.weeklyRosterState} cabDecor={game.cabDecor}
      onSelectLine={game.selectMetroLine} onSelectRouteDirection={game.selectRouteDirection} onSelectStartStation={game.selectStartStation}
      onToggleDepotHallStart={game.setDepotHallStart} onSelectTrainspottingSpot={game.selectTrainspottingSpot}
      onOpenLineBuilder={() => game.openLineBuilder()} onEditCustomLine={(draft) => game.openLineBuilder(draft)} onDeleteCustomLine={game.deleteCustomLine}
      onSelectModel={game.selectTrainModel} onSelectLivery={game.selectTrainLivery}
      onOpenLiveryStudio={game.openLiveryStudio} onPerformFleetService={game.performFleetTechnicalService}
      onSelectTimeOfDay={game.selectTimeOfDay}
      onSelectWeatherMode={game.selectWeatherMode} onSelectGameMode={game.selectGameMode} onSelectChallenge={game.selectChallenge}
      onSelectDailyShift={game.selectDailyShiftMode} onStartDailyShift={game.startDailyShift} onStartLicenseExam={game.startLicenseExam} onStartStoryScenario={game.startStoryScenario} onStartCustomScenario={game.startCustomScenario} onLaunchSpecialMode={game.launchSpecialMode}
      onToggleColdDarkStart={game.setColdDarkStart} onSelectStartupMode={game.setStartupMode}
      onToggleLiveWarsawClock={game.setLiveWarsawClock} onResetCareer={game.resetDriverProfile}
      onExportCareerSave={game.exportCareerSave} onImportCareerSave={game.importCareerSave}
      onUpdateSettings={game.updateSettings} onResetSettings={game.resetSettings} onSetLanguage={game.setLanguage}
      onSetDynamicTimeRate={game.setDynamicTimeRate} onUpdateCabDecor={game.updateCabDecor}
      onStartRosterDayShift={game.startRosterDayShift} onResetWeeklyRoster={game.resetWeeklyRoster}
      wtpConfig={game.wtpConfig} wtpSnapshot={game.wtpSnapshot} wtpTesting={game.wtpTesting}
      onUpdateWtpConfig={game.updateWtpConfig} onToggleWtpLive={game.toggleWtpLiveEnabled} onTestWtpConnection={game.testWtpConnection}
      museumState={game.museumState}
      onEnterMuseumMode={game.enterMuseumMode}
      onExitMuseumMode={game.exitMuseumMode}
      onToggleMuseumXray={game.toggleMuseumXray}
      onSelectMuseumHotspot={game.selectMuseumHotspot}
      onSelectMuseumTimelineEvent={game.selectMuseumTimelineEvent}
      onResetMuseumCamera={game.resetMuseumCamera}
      dailyContractsState={game.dailyContractsState}
      dailyContractItems={game.dailyContractItems}
      onApplyDailyContractQuickSetup={game.applyDailyContractQuickSetup}
      somSelectedLineId={game.somSelectedLineId}
      somSelectedStationIndex={game.somSelectedStationIndex}
      onSelectSomLine={game.selectSomLine}
      onSelectSomStationIndex={game.selectSomStationIndex}
      onStartStationDutyPatrol={game.startStationDutyPatrol}
      onOpenSoundpackStudio={game.openSoundpackStudio}
      onStartQuickDriveVarsoviaM1={game.startQuickDriveVarsoviaM1}
      onStartStpKabatyPullout={game.startStpKabatyPullout}
      onStartAcademy={game.startAcademy}
      onReturnToHub={onReturnToHub}
      onToggleHelp={game.toggleHelp} onStart={game.startGame}
    />
  );
}

export default function MetroModule({
  initialQuickDriveM1 = false,
  onReturnToHub,
  onLanguageSync,
  onHubProfileSync,
}: IMetroModuleProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const quickStartedRef = useRef<boolean>(false);
  const game = useMetroGame(mountRef);

  useEffect(() => {
    onLanguageSync?.(game.settings.language);
  }, [game.settings.language, onLanguageSync]);

  useEffect(() => {
    if (!initialQuickDriveM1 || quickStartedRef.current) return;
    if (game.preloaderVisible) return;
    quickStartedRef.current = true;
    game.startQuickDriveVarsoviaM1();
  }, [game, initialQuickDriveM1]);

  useEffect(() => {
    return () => {
      cleanupMetroRuntime();
      defaultHubSaveManager.syncFromActiveStorage();
      onHubProfileSync?.();
    };
  }, [onHubProfileSync]);

  const handleReturnToHub = onReturnToHub
    ? (): void => {
        defaultHubSaveManager.syncFromActiveStorage();
        onHubProfileSync?.();
        onReturnToHub();
      }
    : undefined;

  const canvasStyle = game.photoModeActive
    ? { filter: buildPhotoCssFilter(game.photoState.filter, game.photoState.exposureEv ?? 0) }
    : undefined;

  return (
    <LanguageProvider language={game.settings.language} onSetLanguage={game.setLanguage}>
      <main className="relative w-full h-full overflow-hidden bg-[#06080d]" data-testid="metro-simulator-root" {...buildRootTelemetryAttributes(game)}>
        <div ref={mountRef} data-testid="three-canvas-mount" className="absolute inset-0 w-full h-full" style={canvasStyle} />
        {game.settings.showFps && !game.photoModeActive && <FpsCounterBadge fps={game.fps} quality={game.settings.graphicsQuality} />}
        <MetroTitleScreenLayer game={game} onReturnToHub={handleReturnToHub} />
        {game.showPortraitHint && game.snapshot.phase !== 'title' && !game.photoModeActive && <PortraitHintBanner onDismiss={game.dismissPortraitHint} />}
        <PlayingHudLayer game={game} />
        <ModalsAndToastsLayer game={game} />
        {game.companionPreviewOpen && (
          <CompanionDashboardApp
            fallbackSnapshot={game.snapshot}
            initialLanguage={game.settings.language}
            isModalPreview
            onCloseModal={game.closeCompanionPreview}
          />
        )}
        <AaaPreloaderOverlay visible={game.preloaderVisible} stageIndex={game.preloaderStage} language={game.settings.language} />
      </main>
    </LanguageProvider>
  );
}

import { useRef } from 'react';
import { ModalsAndToastsLayer } from './components/app/ModalsAndToastsLayer';
import { PlayingHudLayer } from './components/app/PlayingHudLayer';
import { buildRootTelemetryAttributes } from './components/app/rootTelemetryAttrs';
import { FpsCounterBadge } from './components/FpsCounterBadge';
import { PortraitHintBanner } from './components/PortraitHintBanner';
import { TitleOverlay } from './components/TitleOverlay';
import { AaaPreloaderOverlay } from './components/AaaPreloaderOverlay';
import { CompanionDashboardApp } from './components/companion/CompanionDashboardApp';
import { buildPhotoCssFilter } from './domain/photoMode';
import { useMetroGame, type IMetroGameController } from './hooks/useMetroGame';
import { LanguageProvider } from './i18n/LanguageContext';

function TitleScreenLayer({ game }: { readonly game: IMetroGameController }) {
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
      onToggleHelp={game.toggleHelp} onStart={game.startGame}
    />
  );
}

function MainSimulatorApp() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const game = useMetroGame(mountRef);
  const canvasStyle = game.photoModeActive
    ? { filter: buildPhotoCssFilter(game.photoState.filter, game.photoState.exposureEv ?? 0) }
    : undefined;
  return (
    <LanguageProvider language={game.settings.language} onSetLanguage={game.setLanguage}>
      <main className="relative w-full h-full overflow-hidden bg-[#06080d]" data-testid="metro-simulator-root" {...buildRootTelemetryAttributes(game)}>
        <div ref={mountRef} data-testid="three-canvas-mount" className="absolute inset-0 w-full h-full" style={canvasStyle} />
        {game.settings.showFps && !game.photoModeActive && <FpsCounterBadge fps={game.fps} quality={game.settings.graphicsQuality} />}
        <TitleScreenLayer game={game} />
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

export default function App() {
  const isCompanionUrl =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('mode') === 'companion';
  if (isCompanionUrl) {
    return <CompanionDashboardApp />;
  }
  return <MainSimulatorApp />;
}

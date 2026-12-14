import { useState, type ReactNode } from 'react';
import { getRankProgress } from '../domain/driverProfile';
import { defaultErrorRecoveryService } from '../domain/errorRecoveryStorage';
import { MuseumShowroomOverlay } from './title/MuseumShowroomOverlay';
import { TitleCareerTab, type CareerSubTabId } from './title/TitleCareerTab';
import { TitleDepotTab } from './title/TitleDepotTab';
import { TitleNavSidebar } from './title/TitleNavSidebar';
import { TitlePlayTab } from './title/TitlePlayTab';
import { TitleSettingsTab } from './title/TitleSettingsTab';
import { TitleSpecialModesTab } from './title/TitleSpecialModesTab';
import type { ITitleOverlayProps, MainMenuTabId } from './title/titleTypes';

function renderSecondaryTab(
  activeTab: Exclude<MainMenuTabId, 'play'>,
  props: ITitleOverlayProps,
  careerSubTab: CareerSubTabId,
  onSelectCareerSubTab: (tab: CareerSubTabId) => void,
): ReactNode {
  if (activeTab === 'special') {
    return (
      <TitleSpecialModesTab
        activeLine={props.activeLine} driverProfile={props.driverProfile} selectedGameMode={props.selectedGameMode}
        selectedChallengeId={props.selectedChallengeId} trainspottingSpotIndex={props.trainspottingSpotIndex}
        somSelectedLineId={props.somSelectedLineId} somSelectedStationIndex={props.somSelectedStationIndex}
        onSelectSomLine={props.onSelectSomLine} onSelectSomStationIndex={props.onSelectSomStationIndex}
        onStartStationDutyPatrol={props.onStartStationDutyPatrol}
        onStartLicenseExam={props.onStartLicenseExam} onStartStoryScenario={props.onStartStoryScenario}
        onStartStpKabatyPullout={props.onStartStpKabatyPullout}
        onStartCustomScenario={props.onStartCustomScenario}
        onLaunchSpecialMode={props.onLaunchSpecialMode}
        onSelectGameMode={props.onSelectGameMode} onSelectChallenge={props.onSelectChallenge}
        onSelectTrainspottingSpot={props.onSelectTrainspottingSpot} onStart={props.onStart}
      />
    );
  }
  if (activeTab === 'depot') {
    const rankProgress = getRankProgress(props.driverProfile.xp);
    const activeDepotId = props.activeLine.depotId ?? (props.activeLine.id === 'M2' ? 'stp_karolin' : 'stp_kabaty');
    return (
      <TitleDepotTab
        selectedModelId={props.selectedModelId} selectedLiveryId={props.selectedLiveryId}
        currentRankId={rankProgress.currentRank.id} driverXp={props.driverProfile.xp}
        licensedTrains={props.driverProfile.licensedTrains ?? []}
        selectedGameMode={props.selectedGameMode} customLiveries={props.customLiveries}
        maintenanceRecord={props.fleetMaintenanceStore[props.selectedModelId]}
        cabDecor={props.cabDecor} weeklyRosterState={props.weeklyRosterState}
        activeDepotId={activeDepotId}
        onSelectDepotPreview={(depotId) => props.onSelectLine(depotId === 'stp_karolin' ? 'M2' : 'M1')}
        onSelectModel={props.onSelectModel} onSelectLivery={props.onSelectLivery}
        onOpenLiveryStudio={props.onOpenLiveryStudio}
        onPerformFleetService={() => props.onPerformFleetService(props.selectedModelId)}
        onUpdateCabDecor={props.onUpdateCabDecor}
        onEnterMuseumMode={props.onEnterMuseumMode}
        onOpenSoundpackStudio={props.onOpenSoundpackStudio}
      />
    );
  }
  if (activeTab === 'career') {
    return (
      <TitleCareerTab
        activeSubTab={careerSubTab}
        onSelectSubTab={onSelectCareerSubTab}
        driverProfile={props.driverProfile} dailyShiftState={props.dailyShiftState}
        dailyContractsState={props.dailyContractsState}
        dailyContractItems={props.dailyContractItems}
        onApplyDailyContractQuickSetup={props.onApplyDailyContractQuickSetup}
        weeklyRosterState={props.weeklyRosterState}
        achievementCatalog={props.achievementCatalog} unlockedAchievements={props.unlockedAchievements}
        leaderboard={props.leaderboard} lastTachographRecord={props.lastTachographRecord}
        onStartRosterDay={props.onStartRosterDayShift} onResetWeeklyRoster={props.onResetWeeklyRoster}
        onExportCareerSave={props.onExportCareerSave} onImportCareerSave={props.onImportCareerSave}
        onResetCareer={props.onResetCareer}
      />
    );
  }
  return (
    <TitleSettingsTab
      settings={props.settings}
      gamepadStatus={props.gamepadStatus}
      onUpdateSettings={props.onUpdateSettings}
      onResetSettings={props.onResetSettings}
      onOpenSoundpackStudio={props.onOpenSoundpackStudio}
      wtpConfig={props.wtpConfig}
      wtpSnapshot={props.wtpSnapshot}
      wtpTesting={props.wtpTesting}
      onUpdateWtpConfig={props.onUpdateWtpConfig}
      onTestWtpConnection={props.onTestWtpConnection}
      onExportCareerSave={props.onExportCareerSave}
      onImportCareerSave={props.onImportCareerSave}
      onResetProfileAndCache={() => {
        const removed = defaultErrorRecoveryService.clearCorruptedSaveData();
        props.onResetCareer();
        props.onResetSettings();
        return removed;
      }}
    />
  );
}

export function TitleOverlay(props: ITitleOverlayProps) {
  const [activeTab, setActiveTab] = useState<MainMenuTabId>('play');
  const [careerSubTab, setCareerSubTab] = useState<CareerSubTabId>('overview');

  if (props.liveryStudioOpen) return null;
  if (props.museumState.active) {
    return (
      <MuseumShowroomOverlay
        museumState={props.museumState}
        selectedModelId={props.selectedModelId}
        onSelectModel={props.onSelectModel}
        onToggleXray={props.onToggleMuseumXray}
        onSelectHotspot={props.onSelectMuseumHotspot}
        onSelectTimelineEvent={props.onSelectMuseumTimelineEvent}
        onResetCamera={props.onResetMuseumCamera}
        onExitMuseum={props.onExitMuseumMode}
      />
    );
  }

  const openCareerContracts = (): void => {
    setCareerSubTab('contracts');
    setActiveTab('career');
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none bg-gradient-to-r from-[#05080f]/82 via-[#05080f]/35 to-transparent p-3 sm:p-5 flex flex-col lg:flex-row gap-3 lg:gap-5 overflow-hidden">
      <div className="pointer-events-auto lg:h-full flex flex-col shrink-0">
        <TitleNavSidebar activeTab={activeTab} driverProfile={props.driverProfile} gamepadStatus={props.gamepadStatus} onSelectTab={setActiveTab} onToggleHelp={props.onToggleHelp} onReturnToHub={props.onReturnToHub} />
      </div>
      <div className="flex-1 min-w-0 min-h-0 overflow-y-auto metro-scroll pb-20 lg:pb-3 flex items-start justify-start">
        <div className="pointer-events-auto w-full py-0.5">
          {activeTab === 'play' ? (
            <TitlePlayTab {...props} onOpenCareerContracts={openCareerContracts} />
          ) : (
            renderSecondaryTab(activeTab, props, careerSubTab, setCareerSubTab)
          )}
        </div>
      </div>
    </div>
  );
}

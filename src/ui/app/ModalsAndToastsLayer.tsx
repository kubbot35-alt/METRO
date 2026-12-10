import { useEffect, useRef, useState } from 'react';
import { AchievementToast } from '../../components/AchievementToast';
import { AchievementsModal } from '../../components/AchievementsModal';
import { ControlsHelpModal } from '../../components/ControlsHelpModal';
import { CourseSummaryModal } from '../../components/CourseSummaryModal';
import { CustomLineBuilderModal } from '../../components/CustomLineBuilderModal';
import { DriverProfileModal } from '../../components/DriverProfileModal';
import { GamepadToast } from '../../components/GamepadToast';
import { SoundpackStudioModal } from '../../components/modals/SoundpackStudioModal';
import { PhotoModeOverlay } from '../../components/PhotoModeOverlay';
import { SettingsModal } from '../../components/SettingsModal';
import { StatusModal } from '../../components/StatusModal';
import { LiveryStudioModal } from '../../components/title/LiveryStudioModal';
import { defaultErrorRecoveryService } from '../../domain/errorRecoveryStorage';
import {
  sharedCareerManager,
  type ICourseFinalizationResult,
} from '../../systems/CareerManager';
import type { IMetroGameController } from '../hooks/useMetroGame';

function GamePhaseModals({ game }: { readonly game: IMetroGameController }) {
  const { snapshot } = game;
  const finalizedCareerRef = useRef<boolean>(false);
  const [careerResult, setCareerResult] = useState<ICourseFinalizationResult | null>(null);

  useEffect(() => {
    if (snapshot.phase === 'gameover' && !finalizedCareerRef.current) {
      finalizedCareerRef.current = true;
      const fallbackPunctualityPct = snapshot.driverReportCard
        ? snapshot.driverReportCard.punctualityScorePercent
        : Math.max(
            0,
            Math.min(
              100,
              Math.round(100 - Math.max(0, Math.abs(snapshot.schedule.averageDeviationSec) - 15) * 1.4),
            ),
          );
      const fallbackAvgStopErrorM =
        snapshot.stationsServed > 0
          ? snapshot.totalStopErrorM / snapshot.stationsServed
          : undefined;
      const result = sharedCareerManager.finalizeCourse({
        distanceKmOverride:
          snapshot.driverReportCard?.distanceKm ??
          Number((snapshot.kinematics.positionM / 1000).toFixed(2)),
        fallbackPunctualityPct,
        fallbackAvgStopErrorM,
        extraOverspeedCount: snapshot.overspeedViolations,
      });
      setCareerResult(result);
    } else if (snapshot.phase !== 'gameover') {
      finalizedCareerRef.current = false;
      setCareerResult(null);
    }
  }, [
    snapshot.driverReportCard,
    snapshot.kinematics.positionM,
    snapshot.overspeedViolations,
    snapshot.phase,
    snapshot.schedule.averageDeviationSec,
    snapshot.stationsServed,
    snapshot.totalStopErrorM,
  ]);
  return (
    <>
      {game.photoModeActive && (
        <PhotoModeOverlay
          state={game.photoState}
          capturing={game.photoCapturing}
          savedNotice={game.photoSavedNotice}
          trainName={snapshot.trainModel.name}
          onFocalLengthChange={game.setPhotoFocalLength}
          onTiltChange={game.setPhotoTilt}
          onExposureEvChange={game.setPhotoExposureEv}
          onShowWatermarkChange={game.setPhotoShowWatermark}
          onFilterChange={game.setPhotoFilter}
          onResetCamera={game.resetPhotoCamera}
          onCapturePng={game.capturePhotoPng}
          onClose={game.exitPhotoMode}
        />
      )}
      {snapshot.phase === 'paused' && !game.photoModeActive && !game.replayState.active && !game.helpOpen && !game.settingsOpen && (
        <StatusModal snapshot={snapshot} replayAvailable={game.replayState.frameCount >= 2} exposurePercent={game.settings.exposurePercent ?? 100} onUpdateExposure={(exposurePercent) => game.updateSettings({ exposurePercent })} onResume={game.resumeGame} onRestart={game.restartGame} onOpenReplay={game.toggleReplay} onOpenPhotoMode={game.enterPhotoMode} onOpenSettings={game.openSettings} onOpenHelp={game.toggleHelp} onTitle={game.returnToTitle} />
      )}
      {snapshot.phase === 'gameover' && (
        <CourseSummaryModal snapshot={snapshot} isNewRecord={game.isNewRecord} xpReward={game.lastCourseXpReward} driverProfile={game.driverProfile} careerResult={careerResult} onEnterTurnaroundSiding={game.enterTurnaroundSiding} onEnterDirectTerminusTurnaround={game.enterDirectTerminusTurnaround} onEnterTechnicalSidingFinish={game.enterTechnicalSidingFinish} onRestart={game.restartGame} onTitle={game.returnToTitle} />
      )}
    </>
  );
}

export function ModalsAndToastsLayer({ game }: { readonly game: IMetroGameController }) {
  return (
    <>
      <GamePhaseModals game={game} />
      {game.liveryStudioOpen && game.snapshot.phase === 'title' && (
        <LiveryStudioModal
          open={game.liveryStudioOpen}
          trainModelId={game.snapshot.trainModel.id}
          trainName={game.snapshot.trainModel.name}
          editingSlotId={game.editingLiverySlot}
          store={game.customLiveries}
          onSelectSlot={game.selectEditingLiverySlot}
          onUpdateSlot={game.updateCustomLiverySlot}
          onResetSlot={game.resetCustomLiverySlot}
          onClose={game.closeLiveryStudio}
        />
      )}
      {game.achievementsOpen && <AchievementsModal catalog={game.achievementCatalog} unlockedRecords={game.unlockedAchievements} onClose={game.closeAchievements} />}
      {game.profileOpen && <DriverProfileModal profile={game.driverProfile} onReset={game.resetDriverProfile} onExportSave={game.exportCareerSave} onImportSave={game.importCareerSave} onClose={game.closeProfile} />}
      {game.lineBuilderDraft && <CustomLineBuilderModal initialDraft={game.lineBuilderDraft} isEditing={game.lineBuilderEditing} onSave={game.saveCustomLine} onClose={game.closeLineBuilder} />}
      {game.helpOpen && <ControlsHelpModal keyBindings={game.settings.keyBindings} onClose={game.closeHelp} />}
      {game.settingsOpen && (
        <SettingsModal
          settings={game.settings}
          gamepadStatus={game.gamepadStatus}
          onUpdate={game.updateSettings}
          onReset={game.resetSettings}
          onOpenSoundpackStudio={game.openSoundpackStudio}
          onClose={game.closeSettings}
          wtpConfig={game.wtpConfig}
          wtpSnapshot={game.wtpSnapshot}
          wtpTesting={game.wtpTesting}
          onUpdateWtpConfig={game.updateWtpConfig}
          onTestWtpConnection={game.testWtpConnection}
          onExportCareerSave={game.exportCareerSave}
          onImportCareerSave={game.importCareerSave}
          onResetProfileAndCache={() => {
            const removed = defaultErrorRecoveryService.clearCorruptedSaveData();
            sharedCareerManager.resetCareer();
            game.resetDriverProfile();
            game.resetSettings();
            return removed;
          }}
        />
      )}
      {game.soundpackStudioOpen && (
        <SoundpackStudioModal
          initialModelId={game.snapshot.trainModel.id}
          onSoundpackChanged={game.refreshSoundpackAudio}
          onPreviewSlot={game.previewSoundpackSlot}
          onClose={game.closeSoundpackStudio}
        />
      )}
      {!game.photoModeActive && <AchievementToast toast={game.achievementToast} />}
      <GamepadToast toast={game.gamepadToast} />
    </>
  );
}

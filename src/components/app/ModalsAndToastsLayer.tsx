import type { IMetroGameController } from '../../hooks/useMetroGame';
import { AchievementToast } from '../AchievementToast';
import { AchievementsModal } from '../AchievementsModal';
import { ControlsHelpModal } from '../ControlsHelpModal';
import { CourseSummaryModal } from '../CourseSummaryModal';
import { CustomLineBuilderModal } from '../CustomLineBuilderModal';
import { DriverProfileModal } from '../DriverProfileModal';
import { GamepadToast } from '../GamepadToast';
import { PhotoModeOverlay } from '../PhotoModeOverlay';
import { SettingsModal } from '../SettingsModal';
import { StatusModal } from '../StatusModal';
import { LiveryStudioModal } from '../title/LiveryStudioModal';
import { SoundpackStudioModal } from '../modals/SoundpackStudioModal';

function GamePhaseModals({ game }: { readonly game: IMetroGameController }) {
  const { snapshot } = game;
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
        <CourseSummaryModal snapshot={snapshot} isNewRecord={game.isNewRecord} xpReward={game.lastCourseXpReward} driverProfile={game.driverProfile} onEnterTurnaroundSiding={game.enterTurnaroundSiding} onEnterDirectTerminusTurnaround={game.enterDirectTerminusTurnaround} onEnterTechnicalSidingFinish={game.enterTechnicalSidingFinish} onRestart={game.restartGame} onTitle={game.returnToTitle} />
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
      {game.helpOpen && <ControlsHelpModal onClose={game.closeHelp} />}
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

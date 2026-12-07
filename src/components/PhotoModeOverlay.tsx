import type { IPhotoCameraState, PhotoFilterId } from '../domain/types';
import { useI18n } from '../i18n/LanguageContext';
import {
  PhotoFilterBackdrop,
  PhotoFilterGrid,
  PhotoPanelActions,
  PhotoPanelHeader,
  PhotoRangeSliders,
} from './hud/PhotoModeEffects';

interface IPhotoModeOverlayProps {
  readonly state: IPhotoCameraState;
  readonly capturing: boolean;
  readonly savedNotice: boolean;
  readonly trainName: string;
  readonly onFocalLengthChange: (focalMm: number) => void;
  readonly onTiltChange: (rollDeg: number) => void;
  readonly onExposureEvChange: (ev: number) => void;
  readonly onShowWatermarkChange: (show: boolean) => void;
  readonly onFilterChange: (filter: PhotoFilterId) => void;
  readonly onResetCamera: () => void;
  readonly onCapturePng: () => void;
  readonly onClose: () => void;
}

export function PhotoModeOverlay(props: IPhotoModeOverlayProps) {
  const { tr } = useI18n();
  const { state, capturing } = props;
  const showWatermark = state.showWatermark !== false;
  return (
    <div className="fixed inset-0 z-30 pointer-events-none select-none">
      <PhotoFilterBackdrop filter={state.filter} showWatermark={showWatermark} capturing={capturing} />
      {!capturing && (
        <aside data-testid="photo-mode-panel" aria-label={tr('Panel Trybu Foto DSLR 2.0', 'Photo Mode DSLR 2.0 Panel')} className="pointer-events-auto fixed bottom-4 right-4 w-[328px] bg-[#0a0f18]/95 border border-cyan-500/45 rounded-lg p-3.5 shadow-2xl text-slate-100 flex flex-col gap-2.5">
          <PhotoPanelHeader trainName={props.trainName} onClose={props.onClose} />
          <PhotoRangeSliders
            state={state}
            onFocalLengthChange={props.onFocalLengthChange}
            onTiltChange={props.onTiltChange}
            onExposureEvChange={props.onExposureEvChange}
          />
          <PhotoFilterGrid activeFilter={state.filter} onFilterChange={props.onFilterChange} />
          <PhotoPanelActions
            showWatermark={showWatermark}
            savedNotice={props.savedNotice}
            onToggleWatermark={props.onShowWatermarkChange}
            onCapturePng={props.onCapturePng}
            onResetCamera={props.onResetCamera}
          />
        </aside>
      )}
    </div>
  );
}

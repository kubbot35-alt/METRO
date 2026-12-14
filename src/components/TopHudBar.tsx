import type { HudVisibilityMode, IGhostDeltaSnapshot, ISimulationSnapshot, TrainVisualTheme } from '../domain/types';
import { TopHudActionButtons } from './hud/TopHudActionButtons';
import { TopHudCenterAlerts } from './hud/TopHudCenterAlerts';
import { TopHudLeftTelemetry } from './hud/TopHudLeftTelemetry';

interface ITopHudBarProps {
  readonly snapshot: ISimulationSnapshot;
  readonly ghostDelta: IGhostDeltaSnapshot | null;
  readonly muted: boolean;
  readonly hudMode: HudVisibilityMode;
  readonly cctvPreviewOpen: boolean;
  readonly dispatchMapOpen: boolean;
  readonly tcmsPanelOpen: boolean;
  readonly cabRadioOpen: boolean;
  readonly onCycleHudMode: () => void;
  readonly onToggleMute: () => void;
  readonly onToggleCctvPreview: () => void;
  readonly onToggleDispatchMap: () => void;
  readonly onToggleTcmsPanel: () => void;
  readonly onToggleCabRadio: () => void;
  readonly onToggleWalkAround: () => void;
  readonly onCycleCamera: () => void;
  readonly onToggleHelp: () => void;
  readonly onPause: () => void;
  readonly onRestart: () => void;
  readonly onSandboxSpawnTrain: () => void;
  readonly onSandboxCycleSignal: () => void;
  readonly onAcknowledgeRadio: () => void;
  readonly onConfirmLiveDispatch?: () => void;
  readonly onEnterShortTurnSiding?: () => void;
}

function getThemeBarClasses(theme: TrainVisualTheme): string {
  if (theme === 'retro') return 'metro-glass-hud border-[#4c6b5f]';
  return theme === 'varsovia' ? 'metro-glass-hud border-cyan-500/45' : 'metro-glass-hud border-slate-700/75';
}

export function TopHudBar(props: ITopHudBarProps) {
  const barClasses = getThemeBarClasses(props.snapshot.trainModel.visual.theme);
  return (
    <div className="fixed top-0 inset-x-0 z-10 pointer-events-none px-2 sm:px-4 pt-2 flex flex-wrap 2xl:flex-nowrap items-start justify-between gap-2 sm:gap-3">
      <TopHudLeftTelemetry
        snapshot={props.snapshot} ghostDelta={props.ghostDelta} barClasses={barClasses}
        onSandboxSpawnTrain={props.onSandboxSpawnTrain} onSandboxCycleSignal={props.onSandboxCycleSignal}
      />
      <TopHudCenterAlerts
        snapshot={props.snapshot}
        onAcknowledgeRadio={props.onAcknowledgeRadio}
        onConfirmLiveDispatch={props.onConfirmLiveDispatch}
        onEnterShortTurnSiding={props.onEnterShortTurnSiding}
      />
      <TopHudActionButtons
        muted={props.muted} hudMode={props.hudMode} cctvPreviewOpen={props.cctvPreviewOpen}
        dispatchMapOpen={props.dispatchMapOpen} tcmsPanelOpen={props.tcmsPanelOpen}
        tcmsFaultActive={props.snapshot.tcms.activeFault !== 'none'}
        cabRadioOpen={props.cabRadioOpen} canWalkAround={Boolean(props.snapshot.walkAround?.canEnter)}
        onCycleHudMode={props.onCycleHudMode} onToggleMute={props.onToggleMute}
        onToggleCctvPreview={props.onToggleCctvPreview} onToggleDispatchMap={props.onToggleDispatchMap}
        onToggleTcmsPanel={props.onToggleTcmsPanel} onToggleCabRadio={props.onToggleCabRadio}
        onToggleWalkAround={props.onToggleWalkAround} onCycleCamera={props.onCycleCamera}
        onToggleHelp={props.onToggleHelp} onPause={props.onPause} onRestart={props.onRestart}
      />
    </div>
  );
}

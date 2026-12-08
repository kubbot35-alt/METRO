import type { ISimulationSnapshot, TrainVisualTheme } from '../domain/types';
import { CompactTouchDashboard } from './hud/CompactTouchDashboard';
import { DesktopSplitDashboard } from './hud/DesktopSplitDashboard';

interface ICabDashboardHudProps {
  readonly snapshot: ISimulationSnapshot;
  readonly compactTouchMode?: boolean;
  readonly paPanelOpen?: boolean;
  readonly onTogglePaPanel?: () => void;
  readonly onToggleDoorsLeft: () => void;
  readonly onToggleDoorsRight: () => void;
  readonly onToggleHeadlights: () => void;
  readonly onToggleCabLight: () => void;
  readonly onToggleWipers: () => void;
  readonly onToggleAto: () => void;
  readonly onAdjustCruiseTarget?: (deltaKmh: number) => void;
  readonly onAcknowledgeCzuwak: () => void;
  readonly onAcknowledgeRadio: () => void;
  readonly onCycleCamera: () => void;
  readonly onEmergencyBrake: () => void;
  readonly onHornChange: (active: boolean) => void;
  readonly onSanderChange?: (active: boolean) => void;
  readonly onLeverChange: (axis: number | null) => void;
}

function getThemeClusterBorder(theme: TrainVisualTheme): string {
  if (theme === 'retro') return 'border-[#4c6b5f]';
  return theme === 'varsovia' ? 'border-cyan-500/45' : 'border-slate-700/80';
}

export function CabDashboardHud(props: ICabDashboardHudProps) {
  const { snapshot, compactTouchMode = false, paPanelOpen = false } = props;
  const theme = snapshot.trainModel.visual.theme;
  const clusterBorder = getThemeClusterBorder(theme);
  const panelClasses = `metro-glass-hud ${clusterBorder}`;
  const dividerClass = theme === 'retro' ? 'border-[#2f453d]' : 'border-slate-800';
  if (compactTouchMode) {
    return <CompactTouchDashboard snapshot={snapshot} panelClasses={panelClasses} dividerClass={dividerClass} paPanelOpen={paPanelOpen} onTogglePaPanel={props.onTogglePaPanel} />;
  }
  return <DesktopSplitDashboard {...props} theme={theme} clusterBorder={clusterBorder} dividerClass={dividerClass} paPanelOpen={paPanelOpen} />;
}

import type { ISimulationSnapshot, TrainVisualTheme } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';
import { ScheduleIndicator } from '../ScheduleIndicator';
import { SignalIndicator } from '../SignalIndicator';
import { Sop2Indicator } from '../Sop2Indicator';
import { SpeedometerGauge } from '../SpeedometerGauge';
import { DashboardControllerSection } from './DashboardControllerSection';
import { DashboardDoorsSection } from './DashboardDoorsSection';
import { DashboardStationSection } from './DashboardStationSection';
import { ElevationProfileWidget } from './ElevationProfileWidget';

export interface IDesktopSplitDashboardProps {
  readonly snapshot: ISimulationSnapshot;
  readonly theme: TrainVisualTheme;
  readonly clusterBorder: string;
  readonly dividerClass: string;
  readonly paPanelOpen: boolean;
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

export function DesktopSplitDashboard(props: IDesktopSplitDashboardProps) {
  const { tr } = useI18n();
  const { snapshot, theme, clusterBorder, dividerClass, paPanelOpen } = props;
  const academyHighlight = snapshot.academy && !snapshot.academy.completed ? snapshot.academy.highlightTarget : null;
  return (
    <div className="fixed bottom-0 inset-x-0 z-10 pointer-events-none px-2 pb-2 flex flex-wrap xl:flex-nowrap items-end justify-between gap-2">
      <div className="flex flex-col items-start gap-1.5 max-w-full min-w-0">
        <div className="pointer-events-auto shadow-2xl">
          <ElevationProfileWidget trackProfile={snapshot.trackProfile} />
        </div>
        <section aria-label={tr('Wskaźniki jazdy', 'Driving instruments')} data-theme={theme} className={`pointer-events-auto metro-glass-hud ${clusterBorder} rounded-xl px-2 py-1.5 shadow-2xl flex flex-wrap sm:flex-nowrap items-center gap-2 max-w-full min-w-0`}>
          <SpeedometerGauge speedKmh={snapshot.kinematics.speedKmh} limitKmh={snapshot.speedLimitKmh} isOverspeeding={snapshot.isOverspeeding} gradePercent={snapshot.trackProfile.gradePercent} inCurveLimitZone={snapshot.trackProfile.inCurveLimitZone} theme={theme} />
          <Sop2Indicator sop2={snapshot.sop2} />
          <SignalIndicator nextSignal={snapshot.nextSignal} atpActive={snapshot.atpActive} highlighted={academyHighlight === 'signal'} />
          <ScheduleIndicator
            schedule={snapshot.schedule}
            stationName={snapshot.currentStation.station.name}
            lineId={snapshot.line.id}
            wtpLive={snapshot.wtpLive}
          />
        </section>
      </div>
      <section aria-label={tr('Pulpit stacyjny i sterowanie', 'Station & controls console')} data-theme={theme} className={`pointer-events-auto metro-glass-hud ${clusterBorder} rounded-xl px-1.5 py-1.5 shadow-2xl flex flex-wrap lg:flex-nowrap items-center gap-1.5 max-w-full min-w-0`}>
        <DashboardStationSection snapshot={snapshot} dividerClass={dividerClass} />
        <DashboardDoorsSection snapshot={snapshot} dividerClass={dividerClass} academyHighlight={academyHighlight} onToggleDoorsLeft={props.onToggleDoorsLeft} onToggleDoorsRight={props.onToggleDoorsRight} />
        <DashboardControllerSection snapshot={snapshot} dividerClass={dividerClass} paPanelOpen={paPanelOpen} academyHighlight={academyHighlight} onTogglePaPanel={props.onTogglePaPanel} onToggleCabLight={props.onToggleCabLight} onToggleWipers={props.onToggleWipers} onToggleHeadlights={props.onToggleHeadlights} onToggleAto={props.onToggleAto} onAdjustCruiseTarget={props.onAdjustCruiseTarget} onAcknowledgeCzuwak={props.onAcknowledgeCzuwak} onAcknowledgeRadio={props.onAcknowledgeRadio} onCycleCamera={props.onCycleCamera} onEmergencyBrake={props.onEmergencyBrake} onHornChange={props.onHornChange} onSanderChange={props.onSanderChange} onLeverChange={props.onLeverChange} />
      </section>
    </div>
  );
}

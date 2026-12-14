import { canEnableAtoForTrainAndMode } from '../../domain/atoSystem';
import { trainSupportsRegeneration } from '../../domain/ecoDrivingSystem';
import type { ISimulationSnapshot } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';
import { CzuwakIndicator } from '../CzuwakIndicator';
import { EcoDrivingWidget } from '../EcoDrivingWidget';
import { MasterControllerSlider } from '../MasterControllerSlider';
import { RadioDispatchModule } from '../RadioDispatchModule';

const HIGHLIGHT_RING = 'ring-2 ring-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.85)] animate-pulse';

interface IControllerTopBarProps {
  readonly snapshot: ISimulationSnapshot;
  readonly paPanelOpen: boolean;
  readonly onToggleCabLight: () => void;
  readonly onTogglePaPanel?: () => void;
  readonly onSanderChange?: (active: boolean) => void;
}

interface IWipersHeadlightsAtoProps {
  readonly snapshot: ISimulationSnapshot;
  readonly academyHighlight: string | null;
  readonly onToggleWipers: () => void;
  readonly onToggleHeadlights: () => void;
  readonly onToggleAto: () => void;
}

interface IDashboardControllerSectionProps {
  readonly snapshot: ISimulationSnapshot;
  readonly dividerClass: string;
  readonly paPanelOpen: boolean;
  readonly academyHighlight: string | null;
  readonly onTogglePaPanel?: () => void;
  readonly onToggleCabLight: () => void;
  readonly onToggleWipers: () => void;
  readonly onToggleHeadlights: () => void;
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

function getPowerDisplay(kinematics: ISimulationSnapshot['kinematics'], tr: (p: string, e: string) => string): { cls: string; label: string } {
  const brakePct = kinematics.emergencyBrake ? 100 : Math.round(kinematics.serviceBrake * 100);
  const cls = kinematics.emergencyBrake ? 'text-red-400 font-bold' : brakePct > 0 ? 'text-amber-400 font-bold' : 'text-emerald-400 font-bold';
  const label = kinematics.emergencyBrake ? tr('AWARYJNY', 'EMERGENCY') : brakePct > 0 ? `${tr('HAM', 'BRK')} -${brakePct}%` : `${tr('MOC', 'PWR')} +${Math.round(kinematics.throttle * 100)}%`;
  return { cls, label };
}

function ControllerTopBar({ snapshot, paPanelOpen, onToggleCabLight, onTogglePaPanel, onSanderChange }: IControllerTopBarProps) {
  const { tr } = useI18n();
  const power = getPowerDisplay(snapshot.kinematics, tr);
  const cabCls = snapshot.cabLightOn ? 'bg-slate-800/95 border-amber-400/80 text-amber-200 hover:bg-slate-800' : 'bg-slate-900/90 border-slate-700/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200';
  const paCls = paPanelOpen || snapshot.paIntercom.activeMessage ? 'bg-slate-800/95 border-cyan-400/85 text-cyan-200 hover:bg-slate-800' : 'bg-slate-900/90 border-slate-700/80 text-slate-300 hover:bg-slate-800 hover:border-cyan-500/60';
  const sanderOn = snapshot.weather.sanderActive;
  const slipOn = snapshot.weather.wheelSlipActive;
  const wspOn = Boolean(snapshot.weather.wspActive);
  const sandPct = Math.round(snapshot.weather.sandLevelPercent ?? 100);
  const sandEmpty = Boolean(snapshot.weather.sandEmpty);
  const sandCls = sanderOn
    ? 'bg-slate-800/95 border-amber-400 text-amber-200 font-bold'
    : slipOn
      ? 'bg-amber-950/85 border-amber-400 text-amber-200 font-bold animate-pulse'
      : sandEmpty
        ? 'bg-rose-950/90 border-rose-500/80 text-rose-200'
        : 'bg-slate-900/90 border-slate-700/80 text-slate-300 hover:bg-slate-800';
  const sandLabel = wspOn
    ? `WSP [P] ${sandPct}%`
    : slipOn
      ? tr(`ŚLIZG [P] ${sandPct}%`, `SLIP [P] ${sandPct}%`)
      : sandEmpty
        ? tr('P: 0%', 'S: 0%')
        : `[P] ${sandPct}%`;
  return (
    <div className="flex items-center justify-between text-[10px] font-mono-tabular gap-1">
      <div className="flex items-center gap-1 min-w-0">
        <span className="text-slate-400 uppercase hidden 2xl:inline">{tr('Nastawnik', 'Controller')}</span>
        <button type="button" data-testid="cab-light-toggle" aria-pressed={snapshot.cabLightOn} title={tr('Lampka sufitowa w kabinie [K]', 'Cab ceiling light [K]')} onClick={(e) => { e.currentTarget.blur(); onToggleCabLight(); }} className={`px-1 py-0.5 rounded text-[9px] font-mono-tabular font-semibold whitespace-nowrap cursor-pointer flex items-center gap-1 border ${cabCls}`}>
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${snapshot.cabLightOn ? 'bg-amber-300' : 'bg-slate-600'}`} aria-hidden="true" /><span>{tr('Kab. [K]', 'Cab [K]')}</span>
        </button>
        {onTogglePaPanel && (
          <button type="button" data-testid="pa-intercom-toggle" aria-pressed={paPanelOpen} title={tr('Interkom PA — komunikaty dla pasażerów [I]', 'PA Intercom — passenger announcements [I]')} onClick={(e) => { e.currentTarget.blur(); onTogglePaPanel(); }} className={`px-1 py-0.5 rounded text-[9px] font-mono-tabular font-bold whitespace-nowrap cursor-pointer flex items-center gap-1 border ${paCls}`}>
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${snapshot.paIntercom.activeMessage ? 'bg-cyan-300 animate-pulse' : paPanelOpen ? 'bg-cyan-300' : 'bg-slate-600'}`} aria-hidden="true" /><span>PA [I]</span>
          </button>
        )}
        <button
          type="button" data-testid="sander-btn" aria-pressed={sanderOn}
          title={tr(`Piasecznica [P] — zapas piasku: ${sandPct}% · Przyczepność μ=${(snapshot.weather.frictionMu ?? 0.32).toFixed(2)}`, `Sander [P] — sand reserve: ${sandPct}% · Adhesion μ=${(snapshot.weather.frictionMu ?? 0.32).toFixed(2)}`)}
          onPointerDown={() => onSanderChange?.(true)} onPointerUp={() => onSanderChange?.(false)}
          onPointerLeave={() => onSanderChange?.(false)} onPointerCancel={() => onSanderChange?.(false)}
          onClick={(e) => e.currentTarget.blur()}
          className={`px-1 py-0.5 rounded text-[9px] font-mono-tabular whitespace-nowrap cursor-pointer flex items-center gap-1 border ${sandCls}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${sanderOn || slipOn ? 'bg-slate-950' : sandEmpty ? 'bg-rose-400' : 'bg-amber-400'}`} aria-hidden="true" />
          <span>{sandLabel}</span>
        </button>
        {snapshot.ecoCoast?.coastRecommended && (
          <span data-testid="eco-coast-advisor-badge" className="px-1 py-0.5 rounded bg-emerald-500/25 border border-emerald-400 text-emerald-200 text-[8.5px] font-bold animate-pulse whitespace-nowrap">
            {tr('● WYBIEG', '● COAST')}
          </span>
        )}
      </div>
      <span className={`${power.cls} whitespace-nowrap shrink-0`}>{power.label}</span>
    </div>
  );
}

function getControlButtonStyles(snapshot: ISimulationSnapshot, atoAllowed: boolean): { wipers: string; hl: string; ato: string } {
  const weatherAlert = snapshot.weather.rainIntensity > 0.1 || snapshot.weather.snowIntensity > 0.1 || snapshot.weather.frostIntensity > 0.15;
  const wipers = snapshot.weather.wipersOn ? 'bg-slate-800/95 border-sky-400/85 text-sky-200 hover:bg-slate-800' : weatherAlert ? 'bg-slate-900 border-amber-400/70 text-amber-200 hover:bg-slate-800' : 'bg-slate-900/90 border-slate-700/80 text-slate-400 hover:bg-slate-800';
  const hl = snapshot.headlightMode === 'high' ? 'bg-slate-800/95 border-sky-400/85 text-sky-200 hover:bg-slate-800' : snapshot.headlightMode === 'low' ? 'bg-slate-800/95 border-amber-400/75 text-amber-200 hover:bg-slate-800' : 'bg-slate-900/90 border-slate-700/80 text-slate-400 hover:bg-slate-800';
  const ato = snapshot.atoEnabled ? 'bg-emerald-950/85 border-emerald-400/90 text-emerald-200' : atoAllowed ? 'bg-slate-900/90 hover:bg-slate-800 border-emerald-500/45 text-emerald-300' : 'bg-slate-900/90 border-slate-700/80 text-slate-500 hover:text-slate-300';
  return { wipers, hl, ato };
}

function WipersHeadlightsAtoButtons({ snapshot, academyHighlight, onToggleWipers, onToggleHeadlights, onToggleAto }: IWipersHeadlightsAtoProps) {
  const { tr } = useI18n();
  const atoAllowed = canEnableAtoForTrainAndMode(snapshot.gameMode, snapshot.trainModel.id) && snapshot.doorState === 'closed';
  const cls = getControlButtonStyles(snapshot, atoAllowed);
  const hlLabel = snapshot.headlightMode === 'high' ? tr('Dług. [L]', 'High [L]') : snapshot.headlightMode === 'low' ? tr('Krót. [L]', 'Low [L]') : tr('Św. [L]', 'Lgt [L]');
  const hlDot = snapshot.headlightMode === 'high' ? 'bg-sky-300' : snapshot.headlightMode === 'low' ? 'bg-amber-300' : 'bg-slate-600';
  return (
    <>
      <button type="button" data-testid="wipers-toggle" aria-pressed={snapshot.weather.wipersOn} onClick={(e) => { e.currentTarget.blur(); onToggleWipers(); }} className={`px-1 py-1 rounded text-[9px] font-mono-tabular font-semibold whitespace-nowrap cursor-pointer flex items-center justify-center gap-1 border ${cls.wipers}`}>
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${snapshot.weather.wipersOn ? 'bg-sky-300' : 'bg-slate-600'}`} aria-hidden="true" /><span>{tr('Wyc. [X]', 'Wip [X]')}</span>
      </button>
      <button type="button" data-testid="headlights-toggle" data-academy-highlight={academyHighlight === 'headlights' ? '1' : '0'} aria-pressed={snapshot.headlightsOn} title={tr('Przełącz reflektory: Wył. / Krótkie / Długie [L]', 'Cycle headlights: Off / Low / High [L]')} onClick={(e) => { e.currentTarget.blur(); onToggleHeadlights(); }} className={`px-1 py-1 rounded text-[9px] font-mono-tabular font-semibold whitespace-nowrap cursor-pointer flex items-center justify-center gap-1 border ${cls.hl} ${academyHighlight === 'headlights' ? HIGHLIGHT_RING : ''}`}>
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${hlDot}`} aria-hidden="true" /><span>{hlLabel}</span>
      </button>
      <button type="button" data-testid="ato-toggle-btn" aria-pressed={snapshot.atoEnabled} title={atoAllowed ? tr('Nadzorowany Autopilot ATO [A] (Varsovia / Inspiro po zamknięciu drzwi)', 'Supervised ATO Autopilot [A] (Varsovia / Inspiro after doors closed)') : tr('Zamknij drzwi i wybierz Varsovię/Inspiro (lub Sandbox), aby włączyć ATO [A]', 'Close doors and select Varsovia/Inspiro (or Sandbox) to enable ATO [A]')} onClick={(e) => { e.currentTarget.blur(); onToggleAto(); }} className={`px-1 py-1 rounded text-[9px] font-mono-tabular font-bold whitespace-nowrap cursor-pointer flex items-center justify-center gap-1 border ${cls.ato}`}>
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${snapshot.atoEnabled ? 'bg-emerald-300 animate-pulse' : 'bg-slate-600'}`} aria-hidden="true" /><span>ATO [A]</span>
      </button>
    </>
  );
}

function CruiseSelectorRow({ snapshot, onAdjustCruiseTarget }: { readonly snapshot: ISimulationSnapshot; readonly onAdjustCruiseTarget?: (deltaKmh: number) => void }) {
  const { tr } = useI18n();
  const cc = snapshot.cruiseControl;
  if (!cc || !cc.supported || !onAdjustCruiseTarget) return null;
  const active = cc.targetKmh > 0;
  return (
    <div data-testid="cruise-vset-bar" className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-800 text-[9.5px] font-mono-tabular">
      <span className={active ? 'text-sky-300 font-bold' : 'text-slate-400'}>
        V-SET: {active ? `${cc.targetKmh} km/h` : tr('WYŁ.', 'OFF')}
      </span>
      <div className="flex items-center gap-1">
        <button type="button" data-testid="cruise-down-btn" title={tr('Zmniejsz V-SET o 5 km/h [[]', 'Decrease V-SET by 5 km/h [[]')} onClick={(e) => { e.currentTarget.blur(); onAdjustCruiseTarget(-5); }} className="px-1.5 py-0.2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold cursor-pointer">
          [-5]
        </button>
        <button type="button" data-testid="cruise-up-btn" title={tr('Zwiększ V-SET o 5 km/h []]', 'Increase V-SET by 5 km/h []]')} onClick={(e) => { e.currentTarget.blur(); onAdjustCruiseTarget(5); }} className="px-1.5 py-0.2 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/60 text-sky-200 font-bold cursor-pointer">
          [+5]
        </button>
      </div>
    </div>
  );
}

function ControllerActionGrid(props: IDashboardControllerSectionProps) {
  const { tr } = useI18n();
  const { snapshot, academyHighlight } = props;
  return (
    <div className="grid grid-cols-4 gap-1">
      <CzuwakIndicator czuwak={snapshot.czuwak} highlighted={academyHighlight === 'czuwak'} onAcknowledge={props.onAcknowledgeCzuwak} />
      <RadioDispatchModule radio={snapshot.radio} highlighted={academyHighlight === 'radio'} onAcknowledge={props.onAcknowledgeRadio} />
      <WipersHeadlightsAtoButtons snapshot={snapshot} academyHighlight={academyHighlight} onToggleWipers={props.onToggleWipers} onToggleHeadlights={props.onToggleHeadlights} onToggleAto={props.onToggleAto} />
      <button type="button" data-testid="hud-camera-btn" onClick={(e) => { e.currentTarget.blur(); props.onCycleCamera(); }} className="px-1 py-1 rounded text-[9px] font-mono-tabular font-semibold whitespace-nowrap cursor-pointer bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80">{tr('Kam. [V]', 'Cam [V]')}</button>
      <button type="button" data-testid="horn-btn" data-academy-highlight={academyHighlight === 'horn' ? '1' : '0'} onPointerDown={() => props.onHornChange(true)} onPointerUp={() => props.onHornChange(false)} onPointerLeave={() => props.onHornChange(false)} onPointerCancel={() => props.onHornChange(false)} onClick={(e) => e.currentTarget.blur()} className={`px-1 py-1 rounded text-[9px] font-mono-tabular font-semibold whitespace-nowrap cursor-pointer border ${snapshot.hornActive ? 'bg-amber-950/90 border-amber-400 text-amber-200' : 'bg-slate-900/90 hover:bg-slate-800 border-slate-700/80 text-slate-300'} ${academyHighlight === 'horn' ? HIGHLIGHT_RING : ''}`}>{tr('Klak. [N]', 'Horn [N]')}</button>
      <button type="button" onClick={(e) => { e.currentTarget.blur(); props.onEmergencyBrake(); }} className={`px-1 py-1 rounded text-[9px] font-mono-tabular font-semibold whitespace-nowrap cursor-pointer border ${snapshot.kinematics.emergencyBrake ? 'bg-rose-950/95 border-rose-400 text-rose-100' : 'bg-slate-900/90 hover:bg-rose-950/70 border-rose-500/40 text-rose-300'}`}>{tr('STOP [B]', 'E-Brk [B]')}</button>
    </div>
  );
}

export function DashboardControllerSection(props: IDashboardControllerSectionProps) {
  const { snapshot } = props;
  const throttlePct = Math.round(snapshot.kinematics.throttle * 100);
  const brakePct = snapshot.kinematics.emergencyBrake ? 100 : Math.round(snapshot.kinematics.serviceBrake * 100);
  return (
    <div className={`border-l ${props.dividerClass} pl-2 flex items-center gap-1.5 min-w-0`}>
      <MasterControllerSlider leverTarget={snapshot.leverTarget} emergencyBrake={snapshot.kinematics.emergencyBrake} theme={snapshot.trainModel.visual.theme} highlighted={props.academyHighlight === 'throttle'} onLeverChange={props.onLeverChange} />
      <div className="flex-1 flex flex-col gap-1 min-w-0 w-[248px]">
        <ControllerTopBar snapshot={snapshot} paPanelOpen={props.paPanelOpen} onToggleCabLight={props.onToggleCabLight} onTogglePaPanel={props.onTogglePaPanel} onSanderChange={props.onSanderChange} />
        <div className="grid grid-cols-2 gap-1 h-2 bg-slate-900 rounded p-0.5 border border-slate-800">
          <div className="w-full h-full bg-slate-800 rounded-l overflow-hidden flex justify-end"><div className={`h-full origin-right ${snapshot.kinematics.emergencyBrake ? 'bg-red-500' : 'bg-amber-500'}`} style={{ width: `${brakePct}%` }} /></div>
          <div className="w-full h-full bg-slate-800 rounded-r overflow-hidden"><div className="h-full bg-emerald-400" style={{ width: `${throttlePct}%` }} /></div>
        </div>
        <CruiseSelectorRow snapshot={snapshot} onAdjustCruiseTarget={props.onAdjustCruiseTarget} />
        <EcoDrivingWidget eco={snapshot.ecoDriving} supportsRegen={trainSupportsRegeneration(snapshot.trainModel.id)} />
        <ControllerActionGrid {...props} />
      </div>
    </div>
  );
}

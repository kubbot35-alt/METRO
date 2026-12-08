import type { DynamicTimeRate } from '../../domain/dynamicCycleSystem';
import { getLocalizedTimeOfDay } from '../../domain/i18nCatalog';
import { TIME_OF_DAY_CATALOG } from '../../domain/timeOfDayCatalog';
import type { GameModeId, ITimeOfDaySpec, TimeOfDayId, WeatherModeId } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';
import { ColdDarkStartToggle } from './ColdDarkStartToggle';

interface IPlayConditionsProps {
  readonly selectedTimeOfDayId: TimeOfDayId;
  readonly selectedWeatherMode: WeatherModeId;
  readonly selectedGameMode: GameModeId;
  readonly coldDarkStart: boolean;
  readonly dynamicTimeRate: DynamicTimeRate;
  readonly onSelectTimeOfDay: (id: TimeOfDayId) => void;
  readonly onSelectWeatherMode: (mode: WeatherModeId) => void;
  readonly onToggleColdDarkStart: (enabled: boolean) => void;
  readonly onSetDynamicTimeRate: (rate: DynamicTimeRate) => void;
}

const TIME_RATE_OPTIONS: ReadonlyArray<{ readonly rate: DynamicTimeRate; readonly pl: string; readonly en: string }> = [
  { rate: 0, pl: 'Statyczny', en: 'Static' },
  { rate: 1, pl: 'Dynamiczny 1×', en: 'Dynamic 1×' },
  { rate: 10, pl: 'Dynamiczny 10×', en: 'Dynamic 10×' },
  { rate: 30, pl: 'Dynamiczny 30×', en: 'Dynamic 30×' },
];

const WEATHER_OPTIONS: ReadonlyArray<{ readonly id: WeatherModeId; readonly pl: string; readonly en: string; readonly subPl: string; readonly subEn: string }> = [
  { id: 'clear', pl: 'Bez opadów', en: 'Clear', subPl: 'SUCHO', subEn: 'DRY' },
  { id: 'rain', pl: 'Deszcz', en: 'Rain', subPl: 'MOKRO', subEn: 'WET' },
  { id: 'snow', pl: 'Śnieg', en: 'Snow', subPl: 'ZIMA', subEn: 'ICE' },
  { id: 'dynamic', pl: 'Dynamiczna (Zmienna w locie)', en: 'Dynamic (Live Evolving)', subPl: 'BURZA', subEn: 'LIVE' },
];

function TodPillButton({ spec, selected, onSelect }: { readonly spec: ITimeOfDaySpec; readonly selected: boolean; readonly onSelect: () => void }) {
  const { lang } = useI18n();
  const loc = getLocalizedTimeOfDay(lang, spec.id, spec);
  const cls = selected
    ? 'border-[#f5c71a] bg-[#f5c71a]/15 text-slate-50 shadow'
    : 'border-slate-700/80 bg-slate-900/75 text-slate-300 hover:border-slate-500';
  return (
    <button type="button" data-testid={`select-tod-${spec.id}`} aria-pressed={selected} onClick={(e) => { e.currentTarget.blur(); onSelect(); }} className={`rounded-lg border px-2 py-1.5 text-left transition-colors cursor-pointer flex flex-col items-start gap-1 ${cls}`}>
      <span className={`text-[9.5px] font-mono-tabular font-bold px-1 py-0.5 rounded ${selected ? 'bg-[#f5c71a] text-slate-950' : 'bg-slate-800 text-slate-400'}`}>
        {spec.clockLabel}
      </span>
      <span className="font-display text-[11px] font-bold leading-tight">{loc.name}</span>
    </button>
  );
}

function WeatherPillButton({ opt, selected, onSelect }: { readonly opt: (typeof WEATHER_OPTIONS)[number]; readonly selected: boolean; readonly onSelect: () => void }) {
  const { tr } = useI18n();
  const cls = selected
    ? 'border-cyan-400 bg-cyan-500/15 text-slate-50 shadow'
    : 'border-slate-700/80 bg-slate-900/75 text-slate-300 hover:border-slate-500';
  return (
    <button type="button" data-testid={`select-weather-${opt.id}`} aria-pressed={selected} onClick={(e) => { e.currentTarget.blur(); onSelect(); }} className={`rounded-lg border px-2.5 py-1.5 text-left transition-colors cursor-pointer flex items-center justify-between gap-1.5 ${cls}`}>
      <span className="font-display text-xs font-bold truncate">{tr(opt.pl, opt.en)}</span>
      <span className={`text-[9.5px] font-mono-tabular font-bold px-1.5 py-0.5 rounded shrink-0 ${selected ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-400'}`}>
        {tr(opt.subPl, opt.subEn)}
      </span>
    </button>
  );
}

export function TitlePlayConditionsRow(props: IPlayConditionsProps) {
  const { tr } = useI18n();
  return (
    <div className="space-y-2">
      <p className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-slate-400">
        {tr('3. Warunki na STP Kabaty / Karolin i rozruch', '3. STP Kabaty / Karolin Weather, Sky & Startup')}
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
        {TIME_OF_DAY_CATALOG.map((tod) => (
          <TodPillButton key={tod.id} spec={tod} selected={tod.id === props.selectedTimeOfDayId} onSelect={() => props.onSelectTimeOfDay(tod.id)} />
        ))}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {WEATHER_OPTIONS.map((opt) => (
          <WeatherPillButton key={opt.id} opt={opt} selected={opt.id === props.selectedWeatherMode} onSelect={() => props.onSelectWeatherMode(opt.id)} />
        ))}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" data-testid="dynamic-time-rate-selector">
        {TIME_RATE_OPTIONS.map((opt) => {
          const active = props.dynamicTimeRate === opt.rate;
          return (
            <button
              key={opt.rate}
              type="button"
              data-testid={`select-time-rate-${opt.rate}`}
              aria-pressed={active}
              onClick={(e) => { e.currentTarget.blur(); props.onSetDynamicTimeRate(opt.rate); }}
              className={`rounded-lg border px-2 py-1 text-[10.5px] font-mono-tabular font-bold transition-colors cursor-pointer ${
                active ? 'border-amber-400 bg-amber-400/18 text-amber-200' : 'border-slate-700/80 bg-slate-900/75 text-slate-300 hover:border-slate-500'
              }`}
            >
              {tr(opt.pl, opt.en)}
            </button>
          );
        })}
      </div>
      <ColdDarkStartToggle selectedGameMode={props.selectedGameMode} coldDarkStart={props.coldDarkStart} onToggleColdDarkStart={props.onToggleColdDarkStart} />
    </div>
  );
}

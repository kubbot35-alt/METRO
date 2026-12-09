import type { StartupModeId } from '../../domain/crewHandoverSystem';
import type { DynamicTimeRate } from '../../domain/dynamicCycleSystem';
import { getLocalizedTimeOfDay } from '../../domain/i18nCatalog';
import { TIME_OF_DAY_CATALOG } from '../../domain/timeOfDayCatalog';
import type { GameModeId, ITimeOfDaySpec, TimeOfDayId, WeatherModeId } from '../../domain/types';
import type { IWtpLiveSnapshot } from '../../domain/wtp/wtpTypes';
import { useI18n } from '../../i18n/LanguageContext';
import { ColdDarkStartToggle } from './ColdDarkStartToggle';

interface IPlayConditionsProps {
  readonly selectedTimeOfDayId: TimeOfDayId;
  readonly selectedWeatherMode: WeatherModeId;
  readonly selectedGameMode: GameModeId;
  readonly coldDarkStart: boolean;
  readonly startupMode: StartupModeId;
  readonly liveWarsawClock: boolean;
  readonly liveWarsawClockLabel: string | null;
  readonly dynamicTimeRate: DynamicTimeRate;
  readonly wtpSnapshot?: IWtpLiveSnapshot;
  readonly onToggleWtpLive?: () => void;
  readonly onSelectTimeOfDay: (id: TimeOfDayId) => void;
  readonly onSelectWeatherMode: (mode: WeatherModeId) => void;
  readonly onToggleColdDarkStart: (enabled: boolean) => void;
  readonly onSelectStartupMode: (mode: StartupModeId) => void;
  readonly onToggleLiveWarsawClock: (enabled: boolean) => void;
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-slate-400">
          {tr('3. Warunki na STP Kabaty / Karolin i rozruch', '3. STP Kabaty / Karolin Weather, Sky & Startup')}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          {props.wtpSnapshot && props.onToggleWtpLive && (
            <button
              type="button"
              data-testid="toggle-wtp-live-quick"
              aria-pressed={props.wtpSnapshot.enabled}
              onClick={(e) => {
                e.currentTarget.blur();
                props.onToggleWtpLive?.();
              }}
              className={`px-2.5 py-1 rounded-md border text-[10.5px] font-mono-tabular font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                props.wtpSnapshot.enabled
                  ? props.wtpSnapshot.status === 'online'
                    ? 'border-emerald-400 bg-emerald-950/85 text-emerald-200 shadow'
                    : props.wtpSnapshot.status === 'hybrid_cache'
                      ? 'border-amber-400 bg-amber-950/85 text-amber-200 shadow'
                      : 'border-sky-400 bg-sky-950/85 text-sky-200 shadow'
                  : 'border-slate-700 bg-slate-900/85 text-slate-300 hover:border-sky-400/60'
              }`}
            >
              <span>{tr('Synchronizacja WTP', 'WTP Live Sync')}</span>
              <span
                className={`px-1.5 py-0.2 rounded text-[9.5px] ${
                  !props.wtpSnapshot.enabled
                    ? 'bg-slate-800 text-slate-400'
                    : props.wtpSnapshot.status === 'online'
                      ? 'bg-emerald-400 text-slate-950'
                      : props.wtpSnapshot.status === 'hybrid_cache'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-sky-400 text-slate-950'
                }`}
              >
                {!props.wtpSnapshot.enabled
                  ? tr('WYŁ.', 'OFF')
                  : props.wtpSnapshot.status === 'online'
                    ? tr('NA ŻYWO', 'LIVE')
                    : props.wtpSnapshot.status === 'hybrid_cache'
                      ? tr('PAMIĘĆ', 'CACHE')
                      : 'MODEL'}
              </span>
            </button>
          )}
          <button
            type="button"
            data-testid="toggle-live-warsaw-clock"
            aria-pressed={props.liveWarsawClock}
            onClick={(e) => {
              e.currentTarget.blur();
              props.onToggleLiveWarsawClock(!props.liveWarsawClock);
            }}
            className={`px-2.5 py-1 rounded-md border text-[10.5px] font-mono-tabular font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
              props.liveWarsawClock
                ? 'border-emerald-400 bg-emerald-950/85 text-emerald-200 shadow'
                : 'border-slate-700 bg-slate-900/85 text-slate-300 hover:border-emerald-400/60'
            }`}
          >
            <span>{tr('Czas Rzeczywisty (Warszawa)', 'Live Warsaw Clock (Real Time)')}</span>
            <span className={`px-1.5 py-0.2 rounded text-[9.5px] ${props.liveWarsawClock ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-400'}`}>
              {props.liveWarsawClock ? (props.liveWarsawClockLabel ?? tr('NA ŻYWO', 'LIVE')) : tr('WYŁ.', 'OFF')}
            </span>
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
        {TIME_OF_DAY_CATALOG.map((tod) => (
          <TodPillButton
            key={tod.id}
            spec={tod}
            selected={!props.liveWarsawClock && tod.id === props.selectedTimeOfDayId}
            onSelect={() => {
              if (props.liveWarsawClock) props.onToggleLiveWarsawClock(false);
              props.onSelectTimeOfDay(tod.id);
            }}
          />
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
      <ColdDarkStartToggle
        selectedGameMode={props.selectedGameMode}
        coldDarkStart={props.coldDarkStart}
        startupMode={props.startupMode}
        onToggleColdDarkStart={props.onToggleColdDarkStart}
        onSelectStartupMode={props.onSelectStartupMode}
      />
    </div>
  );
}

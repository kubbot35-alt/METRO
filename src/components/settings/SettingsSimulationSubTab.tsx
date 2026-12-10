import { HUD_VISIBILITY_MODES } from '../../domain/hudVisibilityMode';
import type { IGameSettings, OperationalEventsMode } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';
import { ToggleSwitchButton } from '../shared/ModalUiPrimitives';
import { SettingsDataBackupSection, type ISettingsDataBackupProps } from './SettingsDataBackupSection';
import { WtpLiveSettingsSection, type IWtpSettingsProps } from './WtpLiveSettingsSection';

interface IProps extends IWtpSettingsProps, ISettingsDataBackupProps {
  readonly settings: IGameSettings;
  readonly onUpdate: (partial: Partial<IGameSettings>) => void;
}

const OPERATIONAL_EVENT_OPTIONS: readonly {
  readonly id: OperationalEventsMode;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly descPl: string;
  readonly descEn: string;
}[] = [
  { id: 'off', labelPl: 'Wyłączone', labelEn: 'Off', descPl: 'Brak losowych robót i usterek TCMS', descEn: 'No random TSR zones or TCMS faults' },
  { id: 'low', labelPl: 'Rzadkie', labelEn: 'Low', descPl: 'Pojedyncze ograniczenia i incydenty', descEn: 'Occasional TSR zones and incidents' },
  { id: 'realistic', labelPl: 'Realistyczne', labelEn: 'Realistic', descPl: 'Zbalansowany rytm służby Metra', descEn: 'Balanced Warsaw Metro operations' },
  { id: 'frequent', labelPl: 'Częste', labelEn: 'Frequent', descPl: 'Więcej ograniczeń TSR i usterek TCMS', descEn: 'More TSR work zones and TCMS faults' },
];

function SimulationToggleRow({ label, desc, checked, testId, onToggle }: {
  readonly label: string;
  readonly desc: string;
  readonly checked: boolean;
  readonly testId: string;
  readonly onToggle: () => void;
}) {
  const { tr } = useI18n();
  return (
    <div className="flex items-center justify-between gap-3 pt-2.5 first:pt-0 border-t first:border-t-0 border-slate-800/80">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-100">{label}</p>
        <p className="text-[11px] text-slate-400 leading-snug">{desc}</p>
      </div>
      <ToggleSwitchButton checked={checked} ariaLabel={label} testId={testId} onLabel={tr('WŁ.', 'ON')} offLabel={tr('WYŁ.', 'OFF')} onToggle={onToggle} />
    </div>
  );
}

export function SettingsSimulationSubTab({
  settings,
  onUpdate,
  wtpConfig,
  wtpSnapshot,
  wtpTesting,
  onUpdateWtpConfig,
  onTestWtpConnection,
  onExportCareerSave,
  onImportCareerSave,
  onResetProfileAndCache,
}: IProps) {
  const { lang, tr } = useI18n();
  const coldDarkHints = settings.coldDarkHintsEnabled !== false;
  const caShpEnabled = settings.caShpEnabled !== false;
  const randomEventsEnabled = settings.randomEventsEnabled !== false;
  const activeHud = settings.hudMode ?? 'full';
  const activeEventsMode: OperationalEventsMode = settings.operationalEventsMode ?? 'realistic';
  return (
    <div className="space-y-3" data-testid="settings-subpanel-simulation">
      <WtpLiveSettingsSection
        wtpConfig={wtpConfig}
        wtpSnapshot={wtpSnapshot}
        wtpTesting={wtpTesting}
        onUpdateWtpConfig={onUpdateWtpConfig}
        onTestWtpConnection={onTestWtpConnection}
      />
      <section className="rounded-lg border border-slate-800 bg-[#0a0f18]/85 p-3.5 space-y-2.5">
        <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#f5c71a] font-bold">{tr('Fizyka i systemy bezpieczeństwa', 'Physics & Safety Systems')}</h3>
        <SimulationToggleRow label={tr('Zdarzenia losowe', 'Random Incidents')} desc={tr('Rzadkie zdarzenia służbowe podczas kursu (max 1–2/kurs: zablokowane drzwi, limit OCC 30 km/h, błąd czujnika TCMS)', 'Rare duty incidents during a course (max 1–2/run: blocked doors, OCC 30 km/h zone, TCMS sensor fault)')} checked={randomEventsEnabled} testId="toggle-random-events" onToggle={() => onUpdate({ randomEventsEnabled: !randomEventsEnabled })} />
        <SimulationToggleRow label={tr('Interwencja SOP-2 (ATP)', 'SOP-2 Intervention (ATP)')} desc={tr('Automatyczne hamowanie awaryjne przy przekroczeniu limitu o >7 km/h przez 2,5 s', 'Automatic emergency braking when exceeding speed limit by >7 km/h for 2.5 s')} checked={settings.sop2InterventionEnabled} testId="toggle-sop2-intervention" onToggle={() => onUpdate({ sop2InterventionEnabled: !settings.sop2InterventionEnabled })} />
        <SimulationToggleRow label={tr('Czuwak Aktywny CA/SHP (Wł./Wył.)', 'Active Vigilance CA/SHP (On/Off)')} desc={tr('Cykliczne potwierdzanie czujności [Spacja]/[C] pow. 15 km/h (lampka 4 s → buczer 3 s → hamowanie i blokada TCMS)', 'Periodic vigilance acknowledgement [Space]/[C] above 15 km/h (4s lamp → 3s buzzer → E-brake & TCMS lockout)')} checked={caShpEnabled} testId="toggle-ca-shp" onToggle={() => onUpdate({ caShpEnabled: !caShpEnabled })} />
        <SimulationToggleRow label={tr('Drgania i zawieszenie kabiny', 'Cab Suspension Shake & Tilt')} desc={tr('Przechył na łukach, kołysanie pow. 60 km/h, wstrząsy na rozjazdach i nurkowanie', 'Curve leaning, >60 km/h sway, turnout jolts, and braking pitch dive')} checked={settings.cabShakeEnabled} testId="toggle-cab-shake" onToggle={() => onUpdate({ cabShakeEnabled: !settings.cabShakeEnabled })} />
        <SimulationToggleRow label={tr('Podpowiedzi rozruchu Cold & Dark', 'Cold & Dark Startup Checklist')} desc={tr('Panel kroków rozruchu [1]-[4] w rogu ekranu podczas zimnego startu z hali STP', 'Step-by-step [1]-[4] startup guide widget during cold & dark starts')} checked={coldDarkHints} testId="toggle-cold-dark-hints" onToggle={() => onUpdate({ coldDarkHintsEnabled: !coldDarkHints })} />
      </section>
      <section className="rounded-lg border border-slate-800 bg-[#0a0f18]/85 p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#f5c71a] font-bold">{tr('Wydarzenia eksploatacyjne (TSR / TCMS)', 'Operational Events (TSR / TCMS)')}</h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {OPERATIONAL_EVENT_OPTIONS.map((opt) => {
            const selected = activeEventsMode === opt.id;
            return (
              <button key={opt.id} type="button" data-testid={`select-operational-events-${opt.id}`} aria-pressed={selected} onClick={() => onUpdate({ operationalEventsMode: opt.id })} className={`text-left rounded-md border px-2.5 py-2 cursor-pointer transition-colors ${selected ? 'border-[#f5c71a] bg-[#f5c71a]/12 text-[#f5c71a]' : 'border-slate-700/70 bg-slate-900/70 hover:border-slate-500 text-slate-300'}`}>
                <div className="font-display text-xs font-bold">{lang === 'en' ? opt.labelEn : opt.labelPl}</div>
                <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{lang === 'en' ? opt.descEn : opt.descPl}</p>
              </button>
            );
          })}
        </div>
      </section>
      <section className="rounded-lg border border-slate-800 bg-[#0a0f18]/85 p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#f5c71a] font-bold">{tr('Domyślna pogoda i opady', 'Default Weather & Precipitation')}</h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(
            [
              ['clear', tr('Pogodnie', 'Clear')],
              ['rain', tr('Deszcz', 'Rain')],
              ['fog', tr('Mgła', 'Fog')],
              ['dynamic', tr('Dynamiczna', 'Dynamic')],
            ] as const
          ).map(([id, label]) => {
            const selected = (settings.defaultWeatherMode ?? 'clear') === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`select-weather-${id}`}
                aria-pressed={selected}
                onClick={() => onUpdate({ defaultWeatherMode: id })}
                className={`text-left rounded-md border px-2.5 py-2 cursor-pointer transition-colors ${
                  selected
                    ? 'border-[#f5c71a] bg-[#f5c71a]/12 text-[#f5c71a]'
                    : 'border-slate-700/70 bg-slate-900/70 hover:border-slate-500 text-slate-300'
                }`}
              >
                <div className="font-display text-xs font-bold">{label}</div>
              </button>
            );
          })}
        </div>
      </section>
      <section className="rounded-lg border border-slate-800 bg-[#0a0f18]/85 p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#f5c71a] font-bold">{tr('Domyślny widok HUD [F1]', 'Default HUD Visibility [F1]')}</h3>
          <span className="text-[10px] font-mono-tabular text-slate-400">[F1]</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {HUD_VISIBILITY_MODES.map((opt) => {
            const selected = activeHud === opt.id;
            return (
              <button key={opt.id} type="button" data-testid={`select-hud-default-${opt.id}`} aria-pressed={selected} onClick={() => onUpdate({ hudMode: opt.id })} className={`text-left rounded-md border px-2.5 py-2 cursor-pointer transition-colors ${selected ? 'border-[#f5c71a] bg-[#f5c71a]/12 text-[#f5c71a]' : 'border-slate-700/70 bg-slate-900/70 hover:border-slate-500 text-slate-300'}`}>
                <div className="font-display text-xs font-bold">{lang === 'en' ? opt.labelEn : opt.labelPl}</div>
                <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{lang === 'en' ? opt.descEn : opt.descPl}</p>
              </button>
            );
          })}
        </div>
      </section>
      <SettingsDataBackupSection
        onExportCareerSave={onExportCareerSave}
        onImportCareerSave={onImportCareerSave}
        onResetProfileAndCache={onResetProfileAndCache}
      />
    </div>
  );
}

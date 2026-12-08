import type { IGameSettings, LanguageId } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';
import { ToggleSwitchButton, VolumeSliderRow } from '../shared/ModalUiPrimitives';

interface ISettingsLanguageSectionProps {
  readonly language: LanguageId;
  readonly onSelectLanguage: (lang: LanguageId) => void;
}

interface ISettingsAudioSectionProps {
  readonly settings: IGameSettings;
  readonly onUpdate: (partial: Partial<IGameSettings>) => void;
  readonly onOpenSoundpackStudio?: () => void;
}

const LANGUAGE_OPTIONS = [
  { id: 'pl', label: 'Polski (PL)' },
  { id: 'en', label: 'English (EN)' },
] as const;

export function SettingsLanguageSection({ language, onSelectLanguage }: ISettingsLanguageSectionProps) {
  const { tr } = useI18n();
  return (
    <section className="rounded-md border border-slate-800 bg-[#0a0d13] p-3.5 space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-mono-tabular uppercase tracking-[0.16em] text-amber-300 font-bold">{tr('Język interfejsu i zapowiedzi', 'Interface & Announcer Language')}</h3>
          <p className="text-[11px] text-slate-400 mt-0.5">{tr('Zmienia wszystkie napisy oraz język lektora stacji (nazwy stacji pozostają warszawskie)', 'Switches all UI text and Web Speech announcements (Polish station names are preserved)')}</p>
        </div>
        <div className="flex items-center gap-1 shrink-0" role="group" aria-label={tr('Język interfejsu', 'Interface language')}>
          {LANGUAGE_OPTIONS.map((opt) => (
            <button key={opt.id} type="button" data-testid={`settings-lang-${opt.id}`} aria-pressed={language === opt.id} onClick={() => onSelectLanguage(opt.id as LanguageId)} className={`px-3 py-1.5 rounded-md border text-xs font-mono-tabular font-bold cursor-pointer transition-colors ${language === opt.id ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-slate-200'}`}>
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function SettingsAudioSection({ settings, onUpdate, onOpenSoundpackStudio }: ISettingsAudioSectionProps) {
  const { tr } = useI18n();
  const voiceEnabled = settings.voiceAnnouncerEnabled !== false;
  const propVol = settings.propulsionVolume ?? settings.trainVolume;
  const trackVol = settings.trackEnvVolume ?? settings.trainVolume;
  const pneuVol = settings.pneumaticsCabVolume ?? settings.alertsVolume ?? 0.9;
  const paVol = settings.paRadioVolume ?? settings.voiceVolume;
  return (
    <section className="rounded-md border border-slate-800 bg-[#0a0d13] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-mono-tabular uppercase tracking-[0.16em] text-amber-300 font-bold">{tr('1. Silnik Audio 4.0 · Mikser 4-szynowy (DSP)', '1. Audio 4.0 Engine · 4-Bus DSP Mixer')}</h3>
        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/50 text-[9.5px] font-mono-tabular text-emerald-200">{tr('Master Limiter · PA/Radio DSP', 'Master Limiter · PA/Radio DSP')}</span>
      </div>
      <VolumeSliderRow id="setting-master-vol" testId="slider-master-volume" label={tr('Głośność główna (Master)', 'Master Volume')} value={settings.masterVolume} onChange={(v) => onUpdate({ masterVolume: v })} />
      <VolumeSliderRow id="setting-propulsion-vol" testId="slider-propulsion-volume" label={tr('Napęd (Falownik ONIX/IGBT · Silniki DC · Kułakowy)', 'Propulsion (ONIX/IGBT Inverter · DC Motors · Camshaft)')} value={propVol} onChange={(v) => onUpdate({ propulsionVolume: v, trainVolume: v })} />
      <VolumeSliderRow id="setting-track-env-vol" testId="slider-track-env-volume" label={tr('Tor i Otoczenie (Stukot 2.1 m, Tunel v², Zwrotnice, Deszcz)', 'Track & Environment (2.1m Bogie Clatter, Tunnel v², Rain)')} value={trackVol} onChange={(v) => onUpdate({ trackEnvVolume: v })} />
      <VolumeSliderRow id="setting-pneumatics-cab-vol" testId="slider-pneumatics-cab-volume" label={tr('Pneumatyka i Kabina (Sprężarka, Osuszacz, Hamulce, Czuwak)', 'Pneumatics & Cab (Compressor, Air Dryer, Brakes, Alerts)')} value={pneuVol} onChange={(v) => onUpdate({ pneumaticsCabVolume: v, alertsVolume: v })} />
      <VolumeSliderRow id="setting-pa-radio-vol" testId="slider-pa-radio-volume" label={tr('Zapowiedzi PA i Radio (Głośniki Stacyjne DSP + Lektor)', 'PA Announcements & Radio (Station PA DSP + Voice)')} value={paVol} onChange={(v) => onUpdate({ paRadioVolume: v, voiceVolume: v })} />
      {onOpenSoundpackStudio && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/90">
          <div>
            <p className="text-xs font-bold text-[#f5c71a]">{tr('Real Soundpack Studio (Własne nagrania MP3 / WAV / OGG)', 'Real Soundpack Studio (Custom MP3 / WAV / OGG)')}</p>
            <p className="text-[11px] text-slate-400">{tr('Wgrywaj autentyczne dźwięki taboru, zwrotnic i zapowiedzi stacji zapisywane na stałe w IndexedDB.', 'Load authentic rolling stock, turnout & station PA recordings permanently stored in IndexedDB.')}</p>
          </div>
          <button type="button" data-testid="open-soundpack-studio-settings-btn" onClick={onOpenSoundpackStudio} className="px-3 py-1.5 rounded-md bg-[#f5c71a] hover:bg-amber-300 text-slate-950 font-display font-bold text-xs cursor-pointer shadow shrink-0">
            {tr('OTWÓRZ SOUNDPACK STUDIO', 'OPEN SOUNDPACK STUDIO')}
          </button>
        </div>
      )}
      <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800/90">
        <div>
          <p className="text-xs font-medium text-slate-200">{tr('Głosowe zapowiedzi (Lektor Wł./Wył.)', 'Voice Announcements (TTS Announcer On/Off)')}</p>
          <p className="text-[11px] text-slate-400">{tr('Lektor SIP (Web Speech API) po gongu — automatycznie zastępowany przez własne nagranie stacji w Soundpack Studio', 'SIP voice announcer after chime — automatically overridden by custom station recordings in Soundpack Studio')}</p>
        </div>
        <ToggleSwitchButton checked={voiceEnabled} ariaLabel={tr('Głosowe zapowiedzi (Lektor Wł./Wył.)', 'Voice Announcements (TTS Announcer On/Off)')} testId="toggle-voice-announcer" onLabel={tr('WŁ.', 'ON')} offLabel={tr('WYŁ.', 'OFF')} onToggle={() => onUpdate({ voiceAnnouncerEnabled: !voiceEnabled })} />
      </div>
    </section>
  );
}

export function SettingsSafetySection({ settings, onUpdate }: ISettingsAudioSectionProps) {
  const { tr } = useI18n();
  return (
    <section className="rounded-md border border-slate-800 bg-[#0a0d13] p-3.5 space-y-2.5">
      <h3 className="text-xs font-mono-tabular uppercase tracking-[0.16em] text-amber-300 font-bold">{tr('4. System bezpieczeństwa SOP-2 (ATP)', '4. SOP-2 Safety System (ATP)')}</h3>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-200">{tr('Interwencja SOP-2 (Wł./Wył.)', 'SOP-2 Intervention (On/Off)')}</p>
          <p className="text-[11px] text-slate-400">{tr('Automatyczne hamowanie awaryjne po przekroczeniu limitu o >7 km/h przez 2,5 s (domyślnie WŁ. w Trybie Służbowym, WYŁ. w Sandboxie)', 'Automatic emergency braking when exceeding limit by >7 km/h for 2.5 s (ON by default in Duty Mode, OFF in Sandbox)')}</p>
        </div>
        <ToggleSwitchButton checked={settings.sop2InterventionEnabled} ariaLabel={tr('Interwencja SOP-2', 'SOP-2 Intervention')} testId="toggle-sop2-intervention" onLabel={tr('WŁ.', 'ON')} offLabel={tr('WYŁ.', 'OFF')} onToggle={() => onUpdate({ sop2InterventionEnabled: !settings.sop2InterventionEnabled })} />
      </div>
    </section>
  );
}

import { useMemo, useState } from 'react';
import { getMetroLineSpec } from '../../domain/routeData';
import {
  createDefaultDraftScenario,
  encodeScenarioToBase64,
  exportScenarioToJson,
  importScenarioFromInput,
  ScenarioStudioStorageService,
} from '../../domain/scenarioStudioStorage';
import type {
  ICustomScenarioSpec,
  ScenarioPassengerLoadPreset,
  ScenarioStartupMode,
  ScenarioTrafficDensity,
} from '../../domain/scenarioStudioTypes';
import type { MetroLineId, TimeOfDayId, TrainModelId, WeatherModeId } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';
import { ScenarioEventPinList } from './ScenarioEventPinList';

interface IScenarioStudioModalProps {
  readonly onClose: () => void;
  readonly onLaunchScenario: (spec: ICustomScenarioSpec) => void;
}

const storageService = new ScenarioStudioStorageService();

export function ScenarioStudioModal({ onClose, onLaunchScenario }: IScenarioStudioModalProps) {
  const { lang, tr } = useI18n();
  const [savedList, setSavedList] = useState<readonly ICustomScenarioSpec[]>(() => storageService.loadAll());
  const [draft, setDraft] = useState<ICustomScenarioSpec>(() => savedList[0] ?? createDefaultDraftScenario());
  const [shareText, setShareText] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const baseLine = useMemo(() => getMetroLineSpec(draft.lineId), [draft.lineId]);
  const slicedStations = useMemo(() => {
    const start = Math.max(0, Math.min(baseLine.stations.length - 2, draft.startStationIndex));
    const end = Math.max(start + 1, Math.min(baseLine.stations.length - 1, draft.endStationIndex));
    return baseLine.stations.slice(start, end + 1);
  }, [baseLine.stations, draft.endStationIndex, draft.startStationIndex]);

  const updateLine = (lineId: MetroLineId): void => {
    const nextLine = getMetroLineSpec(lineId);
    const defaultStart = lineId === 'M2' ? 6 : 0;
    const defaultEnd = Math.min(nextLine.stations.length - 1, defaultStart + 4);
    setDraft((prev) => ({
      ...prev,
      lineId,
      startStationIndex: defaultStart,
      endStationIndex: defaultEnd,
      pinnedEvents: [],
    }));
  };

  const handleSave = (): void => {
    const clean: ICustomScenarioSpec = { ...draft, name: draft.name.trim() || tr('Własny scenariusz', 'Custom Scenario') };
    setSavedList(storageService.saveScenario(clean));
    setDraft(clean);
    setStatusMsg(tr('Zapisano scenariusz w pamięci przeglądarki.', 'Scenario saved to browser storage.'));
  };

  const handleDelete = (id: string): void => {
    const next = storageService.deleteScenario(id);
    setSavedList(next);
    setStatusMsg(tr('Usunięto scenariusz.', 'Scenario deleted.'));
  };

  const handleExportBase64 = (): void => {
    const code = encodeScenarioToBase64(draft);
    setShareText(code);
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setStatusMsg(tr('Wygenerowano kod Base64 (WM2S:...) i skopiowano do schowka.', 'Generated Base64 share code (WM2S:...) and copied to clipboard.'));
  };

  const handleExportJson = (): void => {
    setShareText(exportScenarioToJson(draft));
    setStatusMsg(tr('Wyeksportowano scenariusz do formatu JSON.', 'Exported scenario to JSON format.'));
  };

  const handleImport = (): void => {
    const res = importScenarioFromInput(shareText);
    if (!res.ok) {
      setStatusMsg(lang === 'en' ? res.errorEn : res.errorPl);
      return;
    }
    const next = storageService.saveScenario(res.scenario);
    setSavedList(next);
    setDraft(res.scenario);
    setStatusMsg(tr(`Zaimportowano scenariusz: ${res.scenario.name}`, `Imported scenario: ${res.scenario.name}`));
  };

  return (
    <div
      data-testid="scenario-studio-modal"
      className="fixed inset-0 z-50 bg-[#04070d]/92 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-5xl rounded-xl border border-slate-700/90 bg-[#0b101b] text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <header className="px-4 py-3 border-b border-slate-800 bg-[#080c15] flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-[#f5c71a] font-bold">
              {tr('STUDIO SCENARIUSZY I AWARII', 'SCENARIO & FAILURE STUDIO')}
            </p>
            <h2 className="font-display text-lg font-bold text-white">
              {tr('Kreator Własnych Misji Metra Warszawskiego', 'Warsaw Metro Custom Mission Editor')}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDraft(createDefaultDraftScenario())}
              className="px-2.5 py-1.5 rounded border border-slate-700 bg-slate-900 hover:border-slate-500 text-xs font-semibold cursor-pointer"
            >
              + {tr('Nowy', 'New')}
            </button>
            <button
              type="button"
              data-testid="close-scenario-studio-btn"
              onClick={onClose}
              className="px-3 py-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-bold cursor-pointer"
            >
              ✕ {tr('Zamknij', 'Close')}
            </button>
          </div>
        </header>

        <div className="p-4 overflow-y-auto metro-scroll grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[10px] font-mono-tabular uppercase text-slate-400">{tr('Nazwa scenariusza', 'Scenario Name')}</span>
                <input
                  type="text"
                  data-testid="scenario-name-input"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-mono-tabular uppercase text-slate-400">{tr('Linia', 'Line')}</span>
                <select
                  data-testid="scenario-line-select"
                  value={draft.lineId}
                  onChange={(e) => updateLine(e.target.value as MetroLineId)}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="M1">M1 (Kabaty — Młociny)</option>
                  <option value="M2">M2 (Bródno — Wisła — Karolin)</option>
                  <option value="M3">M3 (Stadion Narodowy — Gocław · PSD)</option>
                  <option value="M1_M2">M1 ↔ M2 ({tr('Łącznica techniczna', 'Connector')})</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <label className="block space-y-1">
                <span className="text-[10px] font-mono-tabular uppercase text-slate-400">{tr('Stacja startowa', 'Start Station')}</span>
                <select
                  value={draft.startStationIndex}
                  onChange={(e) => {
                    const s = Number(e.target.value);
                    setDraft({ ...draft, startStationIndex: s, endStationIndex: Math.max(s + 1, draft.endStationIndex) });
                  }}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                >
                  {baseLine.stations.slice(0, -1).map((st, idx) => (
                    <option key={st.code} value={idx}>{idx + 1}. {st.name}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-mono-tabular uppercase text-slate-400">{tr('Stacja końcowa', 'End Station')}</span>
                <select
                  value={draft.endStationIndex}
                  onChange={(e) => setDraft({ ...draft, endStationIndex: Number(e.target.value) })}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                >
                  {baseLine.stations.map((st, idx) => (
                    idx > draft.startStationIndex ? <option key={st.code} value={idx}>{idx + 1}. {st.name}</option> : null
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-mono-tabular uppercase text-slate-400">{tr('Tabor (4 składy)', 'Train Model')}</span>
                <select
                  value={draft.trainModelId}
                  onChange={(e) => setDraft({ ...draft, trainModelId: e.target.value as TrainModelId })}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                >
                  <option value="varsovia">Škoda Varsovia</option>
                  <option value="inspiro">Siemens Inspiro</option>
                  <option value="alstom">Alstom Metropolis 98B</option>
                  <option value="seria81">Seria 81 (81-717)</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-mono-tabular uppercase text-slate-400">{tr('Rozruch', 'Startup')}</span>
                <select
                  value={draft.startupMode}
                  onChange={(e) => setDraft({ ...draft, startupMode: e.target.value as ScenarioStartupMode })}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                >
                  <option value="quick">{tr('Gotowy skład', 'Quick Start')}</option>
                  <option value="cold_dark">Cold &amp; Dark</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <label className="block space-y-1">
                <span className="text-[10px] font-mono-tabular uppercase text-slate-400">{tr('Pora dnia', 'Time of Day')}</span>
                <select
                  value={draft.timeOfDayId}
                  onChange={(e) => setDraft({ ...draft, timeOfDayId: e.target.value as TimeOfDayId })}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                >
                  <option value="rush">{tr('Szczyt poranny', 'Morning Rush')}</option>
                  <option value="midday">{tr('Południe', 'Midday')}</option>
                  <option value="sunset">{tr('Zachód słońca', 'Sunset')}</option>
                  <option value="evening">{tr('Wieczór', 'Evening')}</option>
                  <option value="night_service">{tr('Nocny serwis', 'Night Service')}</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-mono-tabular uppercase text-slate-400">{tr('Pogoda', 'Weather')}</span>
                <select
                  value={draft.weatherMode}
                  onChange={(e) => setDraft({ ...draft, weatherMode: e.target.value as WeatherModeId })}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                >
                  <option value="clear">{tr('Pogodnie', 'Clear')}</option>
                  <option value="rain">{tr('Deszcz', 'Rain')}</option>
                  <option value="snow">{tr('Śnieg / Mróz', 'Snow / Frost')}</option>
                  <option value="dynamic">{tr('Dynamiczna (Burza / Wysychanie)', 'Dynamic (Storm / Drying)')}</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-mono-tabular uppercase text-slate-400">{tr('Ruch AI', 'AI Traffic')}</span>
                <select
                  value={draft.trafficDensity}
                  onChange={(e) => setDraft({ ...draft, trafficDensity: e.target.value as ScenarioTrafficDensity })}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                >
                  <option value="low">{tr('Mały', 'Low')}</option>
                  <option value="normal">{tr('Normalny', 'Normal')}</option>
                  <option value="high">{tr('Szczytowy', 'High')}</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-mono-tabular uppercase text-slate-400">{tr('Pasażerowie', 'Passengers')}</span>
                <select
                  value={draft.passengerLoad}
                  onChange={(e) => setDraft({ ...draft, passengerLoad: e.target.value as ScenarioPassengerLoadPreset })}
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                >
                  <option value="light">{tr('Lekki (poza szczytem)', 'Light')}</option>
                  <option value="normal">{tr('Średni', 'Normal')}</option>
                  <option value="rush">{tr('Pełny (+masa)', 'Crush Load')}</option>
                </select>
              </label>
            </div>

            <ScenarioEventPinList
              stations={slicedStations}
              pinnedEvents={draft.pinnedEvents}
              onAddEvent={(ev) => setDraft((prev) => ({ ...prev, pinnedEvents: [...prev.pinnedEvents, ev] }))}
              onRemoveEvent={(id) => setDraft((prev) => ({ ...prev, pinnedEvents: prev.pinnedEvents.filter((e) => e.id !== id) }))}
            />

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                data-testid="scenario-launch-btn"
                onClick={() => onLaunchScenario(draft)}
                className="px-4 py-2 rounded-lg bg-[#d61f2c] hover:bg-rose-500 text-white text-xs font-display font-bold cursor-pointer"
              >
                ▶ {tr('Uruchom scenariusz w 3D', 'Launch Scenario in 3D')}
              </button>
              <button
                type="button"
                data-testid="scenario-save-btn"
                onClick={handleSave}
                className="px-3.5 py-2 rounded-lg bg-[#f5c71a] hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
              >
                {tr('Zapisz misję', 'Save Mission')}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <section className="rounded-lg border border-slate-800 bg-[#080d16] p-3 space-y-2">
              <h4 className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-sky-300 font-bold">
                {tr('Zapisane scenariusze', 'Saved Scenarios')} ({savedList.length})
              </h4>
              <div className="space-y-1.5 max-h-40 overflow-y-auto metro-scroll pr-1">
                {savedList.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded border px-2.5 py-2 flex items-center justify-between gap-2 text-xs ${
                      item.id === draft.id ? 'border-[#f5c71a]/80 bg-[#f5c71a]/10' : 'border-slate-800 bg-slate-900/75'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setDraft(item)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <span className="block font-bold text-slate-100 truncate">{item.name}</span>
                      <span className="block text-[10px] font-mono-tabular text-slate-400">
                        {item.lineId} · {item.trainModelId.toUpperCase()} · {item.pinnedEvents.length} {tr('zdarz.', 'ev.')}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onLaunchScenario(item)}
                      className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold cursor-pointer"
                    >
                      ▶
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="px-1.5 py-1 rounded border border-slate-700 hover:border-rose-500 text-slate-400 hover:text-rose-300 text-[10px] cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-lg border border-slate-800 bg-[#080d16] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-emerald-300 font-bold">
                  {tr('Eksport / Import (Base64 & JSON)', 'Export / Import (Base64 & JSON)')}
                </h4>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  data-testid="scenario-export-b64-btn"
                  onClick={handleExportBase64}
                  className="px-2.5 py-1 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-[11px] font-mono-tabular font-bold cursor-pointer"
                >
                  {tr('Kod Base64', 'Base64 Code')}
                </button>
                <button
                  type="button"
                  data-testid="scenario-export-json-btn"
                  onClick={handleExportJson}
                  className="px-2.5 py-1 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono-tabular font-bold cursor-pointer"
                >
                  JSON
                </button>
                <button
                  type="button"
                  data-testid="scenario-import-btn"
                  onClick={handleImport}
                  className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                >
                  {tr('Importuj', 'Import')}
                </button>
              </div>
              <textarea
                data-testid="scenario-share-textarea"
                rows={4}
                value={shareText}
                onChange={(e) => setShareText(e.target.value)}
                placeholder={tr('Wklej kod WM2S:... lub JSON scenariusza i kliknij Importuj...', 'Paste WM2S:... share code or JSON and click Import...')}
                className="w-full rounded border border-slate-700 bg-slate-950 p-2 text-[11px] font-mono-tabular text-slate-200 resize-none"
              />
              {statusMsg && (
                <p data-testid="scenario-studio-status" className="text-[11px] text-amber-300 font-medium">
                  {statusMsg}
                </p>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

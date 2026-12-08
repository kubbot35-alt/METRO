import {
  getMuseumHotspotSpec,
  MUSEUM_XRAY_HOTSPOTS,
  WARSAW_METRO_TIMELINE,
  type IMuseumShowroomState,
  type MuseumHotspotId,
} from '../../domain/museumXrayCatalog';
import { TRAIN_CATALOG } from '../../domain/trainCatalog';
import type { TrainModelId } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface IMuseumShowroomOverlayProps {
  readonly museumState: IMuseumShowroomState;
  readonly selectedModelId: TrainModelId;
  readonly onSelectModel: (modelId: TrainModelId) => void;
  readonly onToggleXray: () => void;
  readonly onSelectHotspot: (id: MuseumHotspotId | null) => void;
  readonly onSelectTimelineEvent: (id: string) => void;
  readonly onResetCamera: () => void;
  readonly onExitMuseum: () => void;
}

export function MuseumShowroomOverlay({
  museumState,
  selectedModelId,
  onSelectModel,
  onToggleXray,
  onSelectHotspot,
  onSelectTimelineEvent,
  onResetCamera,
  onExitMuseum,
}: IMuseumShowroomOverlayProps) {
  const { lang, tr } = useI18n();
  const activeHotspot = getMuseumHotspotSpec(museumState.selectedHotspotId);
  const activeTrain = TRAIN_CATALOG.find((t) => t.id === selectedModelId) ?? TRAIN_CATALOG[0];

  return (
    <div
      data-testid="museum-showroom-overlay"
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-4"
    >
      {/* Top Showroom Bar — unobstructed 3D train showcase */}
      <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/90 bg-[#070d17]/92 px-3 py-2 shadow-2xl">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="pr-2 border-r border-slate-700/80">
            <span className="block text-[9.5px] font-mono-tabular uppercase tracking-[0.18em] text-cyan-300 font-bold">
              {tr('HALA MUZEALNA 3D · STP KABATY', '3D MUSEUM HALL · STP KABATY')}
            </span>
            <h2 className="font-display text-sm sm:text-base font-bold text-slate-50 leading-tight">
              {tr('Przekrój Techniczny i Historia Metra', 'Technical Cutaway & Metro History')}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1" role="group" aria-label={tr('Wybór składu', 'Select Train')}>
            {TRAIN_CATALOG.map((spec) => {
              const selected = spec.id === selectedModelId;
              return (
                <button
                  key={spec.id}
                  type="button"
                  data-testid={`museum-train-${spec.id}`}
                  aria-pressed={selected}
                  onClick={() => onSelectModel(spec.id)}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-display font-bold transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#f5c71a] bg-[#f5c71a] text-slate-950'
                      : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  {spec.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="museum-xray-toggle"
            aria-pressed={museumState.xRayMode}
            onClick={onToggleXray}
            className={`px-3 py-1.5 rounded-md border text-[11px] font-mono-tabular font-bold uppercase tracking-wide transition-colors cursor-pointer ${
              museumState.xRayMode
                ? 'border-cyan-300 bg-cyan-500 text-slate-950 shadow-lg'
                : 'border-cyan-500/75 bg-cyan-950/75 text-cyan-200 hover:bg-cyan-900/90'
            }`}
          >
            {museumState.xRayMode
              ? tr('TRYB RENTGENA (X-RAY): AKTYWNY', 'X-RAY CUTAWAY MODE: ON')
              : tr('TRYB RENTGENA (X-RAY / PRZEKRÓJ)', 'X-RAY / CUTAWAY MODE')}
          </button>

          <button
            type="button"
            data-testid="museum-reset-cam-btn"
            onClick={onResetCamera}
            className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-900/90 hover:border-slate-500 text-[11px] font-mono-tabular font-bold text-slate-200 cursor-pointer"
          >
            {tr('Reset kamery', 'Reset View')}
          </button>

          <button
            type="button"
            data-testid="museum-exit-btn"
            onClick={onExitMuseum}
            className="px-3 py-1.5 rounded-md border border-amber-400/80 bg-[#1c1507]/95 hover:bg-amber-400 hover:text-slate-950 text-[11px] font-display font-bold text-amber-200 cursor-pointer transition-colors"
          >
            {tr('← Powrót do Zajezdni', '← Back to Depot')}
          </button>
        </div>
      </header>

      {/* Middle layer: Right-side Technical Info Card when a hotspot is active */}
      <div className="flex-1 flex items-center justify-end py-2 min-h-0">
        {activeHotspot ? (
          <aside
            data-testid="museum-hotspot-card"
            className="pointer-events-auto w-[340px] max-w-[92vw] max-h-full overflow-y-auto metro-scroll rounded-xl border-2 border-cyan-400/75 bg-[#070e1a]/95 p-3.5 shadow-2xl space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span
                  className="inline-block px-2 py-0.5 rounded text-[9.5px] font-mono-tabular font-bold uppercase text-slate-950"
                  style={{ backgroundColor: activeHotspot.accentHex }}
                >
                  {activeTrain.name} · X-RAY
                </span>
                <h3 className="font-display text-base font-bold text-slate-50 mt-1.5 leading-snug">
                  {tr(activeHotspot.titlePl, activeHotspot.titleEn)}
                </h3>
                <p className="text-[11px] text-cyan-200/90">
                  {tr(activeHotspot.subtitlePl, activeHotspot.subtitleEn)}
                </p>
              </div>
              <button
                type="button"
                data-testid="museum-hotspot-close-btn"
                onClick={() => onSelectHotspot(null)}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-mono-tabular text-slate-200 cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            <div className="rounded-lg border border-cyan-500/40 bg-cyan-950/35 px-2.5 py-2">
              <span className="block text-[9.5px] font-mono-tabular uppercase tracking-wider text-cyan-300 font-bold">
                {tr(`Parametry dla: ${activeTrain.name}`, `Specs for: ${activeTrain.name}`)}
              </span>
              <span className="block text-xs font-mono-tabular font-semibold text-white mt-0.5 leading-snug">
                {lang === 'en'
                  ? activeHotspot.metricsByTrain[selectedModelId].en
                  : activeHotspot.metricsByTrain[selectedModelId].pl}
              </span>
            </div>

            <div className="space-y-1.5 text-xs leading-relaxed">
              <div>
                <span className="text-[10px] font-mono-tabular uppercase text-slate-400 font-bold">
                  {tr('Zasada działania', 'Working Principle')}
                </span>
                <p className="text-slate-200 mt-0.5">{tr(activeHotspot.principlePl, activeHotspot.principleEn)}</p>
              </div>
              <div>
                <span className="text-[10px] font-mono-tabular uppercase text-amber-300 font-bold">
                  {tr('Ciekawostka Metra Warszawskiego', 'Warsaw Metro Engineering Note')}
                </span>
                <p className="text-slate-300 mt-0.5">{tr(activeHotspot.triviaPl, activeHotspot.triviaEn)}</p>
              </div>
              <div>
                <span className="text-[10px] font-mono-tabular uppercase text-emerald-300 font-bold">
                  {tr('Rola w symulatorze', 'Role in Simulator')}
                </span>
                <p className="text-slate-300 mt-0.5">{tr(activeHotspot.simRolePl, activeHotspot.simRoleEn)}</p>
              </div>
            </div>
          </aside>
        ) : (
          <div className="pointer-events-none hidden md:block px-3 py-1.5 rounded-lg border border-slate-700/75 bg-[#070d17]/82 text-[10.5px] font-mono-tabular text-slate-300">
            {museumState.xRayMode
              ? tr('Kliknij podzespół 3D lub wybierz punkt poniżej · Przeciągnij: obrót · Kółko: zoom', 'Click a 3D hotspot or select below · Drag: orbit · Scroll: zoom')
              : tr('Przeciągnij myszką: obrót 360° · Kółko: zbliżenie · Włącz Rentgen, aby zajrzeć do wnętrza', 'Drag mouse: 360° orbit · Scroll: zoom · Enable X-Ray to inspect internals')}
          </div>
        )}
      </div>

      {/* Bottom Showroom Dock: 6 X-Ray Hotspots + Warsaw Metro Timeline (1995–2026+) */}
      <footer className="pointer-events-auto rounded-xl border border-slate-700/90 bg-[#070d17]/94 p-2.5 shadow-2xl space-y-2">
        <div className="flex flex-wrap items-center gap-1.5" data-testid="museum-hotspots-bar">
          <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-cyan-300 font-bold mr-1">
            {tr('Podzespoły 3D:', '3D Hotspots:')}
          </span>
          {MUSEUM_XRAY_HOTSPOTS.map((hs) => {
            const selected = museumState.selectedHotspotId === hs.id;
            return (
              <button
                key={hs.id}
                type="button"
                data-testid={`museum-hotspot-btn-${hs.id}`}
                aria-pressed={selected}
                onClick={() => onSelectHotspot(selected ? null : hs.id)}
                className={`px-2 py-1 rounded-md border text-[10.5px] font-mono-tabular font-bold transition-colors cursor-pointer ${
                  selected
                    ? 'border-[#f5c71a] bg-[#f5c71a] text-slate-950'
                    : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-cyan-400'
                }`}
              >
                {tr(hs.titlePl, hs.titleEn)}
              </button>
            );
          })}
        </div>

        <div className="border-t border-slate-800 pt-2">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-[#f5c71a] font-bold">
              {tr('Oś Czasu Metra Warszawskiego (1995 – 2026+)', 'Warsaw Metro Timeline (1995 – 2026+)')}
            </span>
            <span className="text-[10px] font-mono-tabular text-slate-400">
              {tr('Kliknij kamień milowy, aby zmienić skład', 'Click a milestone to showcase train')}
            </span>
          </div>
          <div data-testid="museum-timeline-strip" className="flex items-stretch gap-2 overflow-x-auto pb-1 metro-scroll">
            {WARSAW_METRO_TIMELINE.map((ev) => {
              const active = museumState.selectedTimelineId === ev.id;
              return (
                <button
                  key={ev.id}
                  type="button"
                  data-testid={`museum-timeline-${ev.id}`}
                  aria-pressed={active}
                  onClick={() => onSelectTimelineEvent(ev.id)}
                  className={`min-w-[185px] max-w-[215px] shrink-0 text-left rounded-lg border px-2.5 py-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#f5c71a] bg-[#f5c71a]/15 text-white'
                      : 'border-slate-700/80 bg-slate-900/80 hover:border-slate-500 text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-mono-tabular text-xs font-bold text-[#f5c71a]">{ev.year}</span>
                    <span
                      className="px-1.5 py-0.5 rounded text-[9px] font-mono-tabular font-bold text-white"
                      style={{ backgroundColor: ev.accentHex }}
                    >
                      {ev.lineBadge}
                    </span>
                  </div>
                  <span className="block font-display text-[11px] font-bold truncate mt-0.5">
                    {tr(ev.titlePl, ev.titleEn)}
                  </span>
                  <span className="block text-[9.5px] text-slate-400 line-clamp-2 leading-tight mt-0.5">
                    {tr(ev.summaryPl, ev.summaryEn)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </footer>
    </div>
  );
}

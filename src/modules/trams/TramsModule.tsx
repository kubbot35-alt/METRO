import { useEffect } from 'react';
import { coreAssetRegistry, useI18n } from '../../core';
import { DEFAULT_TRAM_PHYSICS_PROFILE } from './physics';
import { PLANNED_TRAM_ROUTES } from './routes';
import { DEFAULT_TRAM_SCENE_DESCRIPTOR } from './scene';
import { TRAMS_MODULE_METADATA } from './tramsModuleManifest';
import { TRAM_STAGE2_ARCHITECTURE_LAYERS } from './ui';
import { PLANNED_TRAM_VEHICLES } from './vehicles';

export interface ITramsModuleProps {
  readonly onReturnToHub: () => void;
}

export default function TramsModule({ onReturnToHub }: ITramsModuleProps) {
  const { tr } = useI18n();

  useEffect(() => {
    document.body.dataset.state = 'trams-preview';
    return () => {
      coreAssetRegistry.disposeModule('trams');
      document.body.dataset.state = 'hub';
    };
  }, []);

  return (
    <main
      data-testid="trams-module-root"
      className="h-full w-full overflow-y-auto metro-scroll bg-[#060911] text-slate-100"
    >
      <div className="mx-auto max-w-5xl px-5 py-6 sm:px-8 sm:py-10 space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="space-y-1">
            <p className="text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-[#f5c71a] font-bold">
              WTP WARSZAWA · {TRAMS_MODULE_METADATA.code} · {tr(TRAMS_MODULE_METADATA.statusLabelPl, TRAMS_MODULE_METADATA.statusLabelEn)}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
              {tr('Tramwaje Warszawskie — Moduł w budowie (gotowy na Krok 2)', 'Warsaw Trams — Module in Construction (Ready for Stage 2)')}
            </h1>
            <p className="text-sm text-slate-400">
              {tr(
                'Odizolowany moduł lazy-loaded połączony wyłącznie ze wspólnym rdzeniem WTP (src/core/). Zero zależności od silnika Metra.',
                'Isolated lazy-loaded module wired exclusively to the shared WTP core (src/core/). Zero Metro engine dependencies.',
              )}
            </p>
          </div>
          <button
            type="button"
            data-testid="trams-return-hub-btn"
            onClick={onReturnToHub}
            className="px-4 py-2.5 rounded-lg bg-[#f5c71a] hover:bg-amber-300 text-slate-950 font-display font-bold text-xs sm:text-sm uppercase tracking-wide whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {tr('← Wróć do Hubu WTP Warszawa', '← Return to WTP Warsaw Hub')}
          </button>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PLANNED_TRAM_VEHICLES.map((tram) => (
            <article key={tram.id} className="rounded-xl border border-slate-800 bg-[#0c111d] p-4 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-base font-bold text-slate-100">{tram.name}</h2>
                <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0">{tram.era}</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{tr(tram.tractionPl, tram.tractionEn)}</p>
              <p className="text-[11px] font-mono-tabular text-slate-400 pt-1 border-t border-slate-800/80">
                {tram.lengthM.toFixed(1)} m · {tram.lowFloorPercent}% {tr('niskiej podłogi', 'low-floor')}
              </p>
            </article>
          ))}
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-800 bg-[#0c111d] p-5 space-y-3">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#f5c71a]">
              {tr('Planowane linie tramwajowe WTP', 'Planned WTP Tram Corridors')}
            </h2>
            <div className="divide-y divide-slate-800/80">
              {PLANNED_TRAM_ROUTES.map((route) => (
                <div key={route.lineNumber} className="py-2.5 flex items-baseline justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-mono-tabular font-bold text-[#d61f2c] mr-2">T{route.lineNumber}</span>
                    <span className="text-xs text-slate-200">{tr(route.corridorPl, route.corridorEn)}</span>
                  </div>
                  <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0">
                    {route.lengthKm} km · {route.stopsCount} {tr('przyst.', 'stops')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0c111d] p-5 space-y-3">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-200">
              {tr('Gotowa struktura modułu (Krok 2)', 'Ready Module Structure (Stage 2)')}
            </h2>
            <div className="divide-y divide-slate-800/80">
              {TRAM_STAGE2_ARCHITECTURE_LAYERS.map((item) => (
                <div key={item.layer} className="py-2 flex items-baseline justify-between gap-3 text-xs">
                  <span className="font-mono-tabular font-bold text-amber-300 shrink-0">{item.layer}</span>
                  <span className="text-slate-300 text-right">{tr(item.descPl, item.descEn)}</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] font-mono-tabular text-slate-400 pt-2 border-t border-slate-800/80">
              {DEFAULT_TRAM_SCENE_DESCRIPTOR.catenaryVoltageV}V DC · {DEFAULT_TRAM_SCENE_DESCRIPTOR.trackGaugeMm} mm · Vmax {DEFAULT_TRAM_PHYSICS_PROFILE.maxServiceSpeedKmh} km/h
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

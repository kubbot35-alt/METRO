import type { ICabDecorConfig } from '../../domain/cabDecorTypes';
import { CUSTOM_LIVERY_SLOT_IDS, type CustomLiverySlotId, type CustomLiveryStore } from '../../domain/customLiveryTypes';
import type { ITrainMaintenanceRecord } from '../../domain/fleetMaintenanceTypes';
import { getLocalizedTrain } from '../../domain/i18nCatalog';
import { TRAIN_CATALOG } from '../../domain/trainCatalog';
import {
  getLiveriesForTrain,
  getRequiredRankTitle,
  isLiverySelectable,
  isLiveryUnlockedByRank,
} from '../../domain/trainLiveryCatalog';
import { getTrainTechnicalSpecs } from '../../domain/trainSpecsCatalog';
import type { DepotId, DriverRankId, GameModeId, ITrainLiverySpec, TrainLiveryId, TrainModelId } from '../../domain/types';
import type { IWeeklyRosterState } from '../../domain/weeklyRosterTypes';
import { useI18n } from '../../i18n/LanguageContext';
import { CabDecorPanel } from './CabDecorPanel';
import { FleetMaintenanceCard } from './FleetMaintenanceCard';

interface ITitleDepotTabProps {
  readonly selectedModelId: TrainModelId;
  readonly selectedLiveryId: TrainLiveryId;
  readonly currentRankId: DriverRankId;
  readonly driverXp: number;
  readonly licensedTrains: readonly TrainModelId[];
  readonly selectedGameMode: GameModeId;
  readonly customLiveries: CustomLiveryStore;
  readonly maintenanceRecord: ITrainMaintenanceRecord;
  readonly cabDecor: ICabDecorConfig;
  readonly weeklyRosterState: IWeeklyRosterState;
  readonly activeDepotId?: DepotId;
  readonly onSelectDepotPreview?: (depotId: DepotId) => void;
  readonly onSelectModel: (modelId: TrainModelId) => void;
  readonly onSelectLivery: (liveryId: TrainLiveryId) => void;
  readonly onOpenLiveryStudio: (slotId?: CustomLiverySlotId) => void;
  readonly onPerformFleetService: () => void;
  readonly onUpdateCabDecor: (patch: Partial<ICabDecorConfig>) => void;
  readonly onEnterMuseumMode?: () => void;
  readonly onOpenSoundpackStudio?: () => void;
}

function DepotSpecTile({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <div className="rounded-md bg-slate-900/75 border border-slate-800 px-2.5 py-1.5">
      <span className="block text-[9.5px] font-mono-tabular uppercase text-slate-400">{label}</span>
      <span className="block text-xs font-mono-tabular font-semibold text-slate-100 mt-0.5 leading-snug">{value}</span>
    </div>
  );
}

function LiveryRowButton({ livery, selectedModelId, selectedLiveryId, currentRankId, licensedTrains, selectedGameMode, onSelectLivery }: {
  readonly livery: ITrainLiverySpec;
  readonly selectedModelId: TrainModelId;
  readonly selectedLiveryId: TrainLiveryId;
  readonly currentRankId: DriverRankId;
  readonly licensedTrains: readonly TrainModelId[];
  readonly selectedGameMode: GameModeId;
  readonly onSelectLivery: (id: TrainLiveryId) => void;
}) {
  const { lang, tr } = useI18n();
  const unlocked = isLiveryUnlockedByRank(livery.id, currentRankId, licensedTrains);
  const selectable = isLiverySelectable(livery.id, selectedModelId, currentRankId, selectedGameMode, licensedTrains);
  const active = selectedLiveryId === livery.id;
  const reqTitle = getRequiredRankTitle(livery.requiredRankId, lang);
  const lockLabel = livery.requiredLicenseTrain ? tr('Wymagana Licencja', 'License Required') : `${tr('Ranga', 'Rank')}: ${reqTitle}`;
  const badge = active ? tr('AKTYWNE', 'ACTIVE') : unlocked ? tr('GOTOWE', 'READY') : selectedGameMode === 'sandbox' ? tr('WOLNA JAZDA', 'SANDBOX') : lockLabel;
  return (
    <button type="button" data-testid={`select-livery-${livery.id}`} data-unlocked={unlocked ? '1' : '0'} aria-pressed={active} disabled={!selectable} onClick={() => selectable && onSelectLivery(livery.id)} className={`w-full rounded-lg border px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors ${active ? 'border-[#f5c71a] bg-[#f5c71a]/14 text-white' : selectable ? 'border-slate-700/80 bg-slate-900/70 hover:border-slate-500 text-slate-200 cursor-pointer' : 'border-slate-800/70 bg-slate-950/50 text-slate-500 cursor-not-allowed'}`}>
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="flex items-center -space-x-1 shrink-0">{livery.swatchColors.map((hex, i) => <span key={i} className="w-3.5 h-3.5 rounded-full border border-slate-950" style={{ backgroundColor: hex }} />)}</span>
        <div className="min-w-0">
          <span className="block font-display text-xs font-bold truncate">{lang === 'en' ? livery.nameEn : livery.name}</span>
          <span className="block text-[10px] text-slate-400 truncate">{lang === 'en' ? livery.subtitleEn : livery.subtitle}</span>
        </div>
      </div>
      <span className={`text-[9.5px] font-mono-tabular font-bold px-1.5 py-0.5 rounded shrink-0 ${active ? 'bg-[#f5c71a] text-slate-950' : livery.requiredLicenseTrain && unlocked ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>{badge}</span>
    </button>
  );
}

function CustomLiverySlotsRow({ selectedModelId, customLiveries, selectedLiveryId, onSelectLivery, onOpenLiveryStudio }: {
  readonly selectedModelId: TrainModelId;
  readonly customLiveries: CustomLiveryStore;
  readonly selectedLiveryId: TrainLiveryId;
  readonly onSelectLivery: (id: TrainLiveryId) => void;
  readonly onOpenLiveryStudio: (slotId?: CustomLiverySlotId) => void;
}) {
  const { tr } = useI18n();
  const trainSlots = customLiveries[selectedModelId];
  return (
    <div className="space-y-1.5 pt-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-cyan-300 font-bold">{tr('Własne projekty 3D', 'Custom 3D Slots')}</span>
        <button type="button" data-testid="open-livery-studio-btn" onClick={() => onOpenLiveryStudio()} className="px-2.5 py-1 rounded-md bg-[#f5c71a] hover:bg-amber-300 text-slate-950 font-display font-bold text-[10.5px] cursor-pointer shadow">
          {tr('KREATOR MALOWANIA 3D', '3D LIVERY STUDIO')}
        </button>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {CUSTOM_LIVERY_SLOT_IDS.map((slotId, idx) => {
          const cfg = trainSlots[slotId];
          const active = selectedLiveryId === slotId;
          return (
            <button key={slotId} type="button" data-testid={`select-livery-${slotId}`} aria-pressed={active} onClick={() => onSelectLivery(slotId)} className={`rounded-lg border px-2 py-1.5 text-left transition-colors cursor-pointer ${active ? 'border-[#f5c71a] bg-[#f5c71a]/15 text-white' : 'border-slate-700/80 bg-slate-900/70 hover:border-slate-500 text-slate-300'}`}>
              <div className="flex items-center justify-between gap-1">
                <span className="text-[9.5px] font-mono-tabular font-bold">#{cfg.fleetNumber}</span>
                <span className="flex -space-x-1">
                  <span className="w-2.5 h-2.5 rounded-full border border-slate-950" style={{ backgroundColor: cfg.bodyHex }} />
                  <span className="w-2.5 h-2.5 rounded-full border border-slate-950" style={{ backgroundColor: cfg.stripeHex }} />
                </span>
              </div>
              <span className="block text-[9px] text-slate-400 truncate mt-0.5">{tr(`Slot ${idx + 1}`, `Slot ${idx + 1}`)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function TitleDepotTab({
  selectedModelId, selectedLiveryId, currentRankId, driverXp, licensedTrains, selectedGameMode,
  customLiveries, maintenanceRecord, cabDecor, weeklyRosterState, activeDepotId = 'stp_kabaty',
  onSelectDepotPreview, onSelectModel, onSelectLivery,
  onOpenLiveryStudio, onPerformFleetService, onUpdateCabDecor, onEnterMuseumMode, onOpenSoundpackStudio,
}: ITitleDepotTabProps) {
  const { lang, tr } = useI18n();
  const activeTrain = TRAIN_CATALOG.find((t) => t.id === selectedModelId) ?? TRAIN_CATALOG[0];
  const locTrain = getLocalizedTrain(lang, activeTrain.id, activeTrain);
  const specs = getTrainTechnicalSpecs(selectedModelId);
  const isKarolin = activeDepotId === 'stp_karolin';
  return (
    <section data-testid="title-depot-tab" className="w-full md:w-[416px] metro-glass-panel rounded-xl p-4 space-y-3 shadow-2xl">
      <div>
        <p className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-[#f5c71a] font-bold">
          {isKarolin
            ? tr('Hala STP Karolin (M2 · PV) · Podgląd 3D', 'STP Karolin Hall (M2 · PV) · Live 3D View')
            : tr('Hala STP Kabaty (M1) · Podgląd 3D', 'STP Kabaty Hall (M1) · Live 3D View')}
        </p>
        <div className="flex items-center justify-between gap-2 mt-0.5">
          <h2 className="font-display text-xl font-bold text-slate-50">{tr('Zajezdnia i Tabor', 'Depot & Rolling Stock')}</h2>
          {onSelectDepotPreview && (
            <div data-testid="depot-hall-switcher" className="flex items-center rounded-md border border-slate-700 bg-slate-950/90 p-0.5">
              <button
                type="button"
                data-testid="select-depot-stp_kabaty"
                aria-pressed={!isKarolin}
                onClick={() => onSelectDepotPreview('stp_kabaty')}
                className={`px-2 py-0.5 rounded text-[9.5px] font-mono-tabular font-bold cursor-pointer ${!isKarolin ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'}`}
              >
                STP Kabaty (M1)
              </button>
              <button
                type="button"
                data-testid="select-depot-stp_karolin"
                aria-pressed={isKarolin}
                onClick={() => onSelectDepotPreview('stp_karolin')}
                className={`px-2 py-0.5 rounded text-[9.5px] font-mono-tabular font-bold cursor-pointer ${isKarolin ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-white'}`}
              >
                STP Karolin (M2)
              </button>
            </div>
          )}
        </div>
        {(onEnterMuseumMode || onOpenSoundpackStudio) && (
          <div className="grid grid-cols-2 gap-1.5 mt-2.5">
            {onEnterMuseumMode && (
              <button
                type="button"
                data-testid="depot-open-museum-btn"
                onClick={onEnterMuseumMode}
                className="px-2.5 py-1.5 rounded-lg border border-cyan-400/75 bg-cyan-950/60 hover:bg-cyan-500 hover:text-slate-950 text-cyan-200 text-[11px] font-display font-bold text-center transition-colors cursor-pointer"
              >
                {tr('Muzeum i Przekrój 3D', 'Museum & 3D X-Ray')}
              </button>
            )}
            {onOpenSoundpackStudio && (
              <button
                type="button"
                data-testid="depot-open-soundpack-btn"
                onClick={onOpenSoundpackStudio}
                className="px-2.5 py-1.5 rounded-lg border border-[#f5c71a] bg-[#f5c71a]/15 hover:bg-[#f5c71a] hover:text-slate-950 text-[#f5c71a] text-[11px] font-display font-bold text-center transition-colors cursor-pointer"
              >
                {tr('STUDIO DŹWIĘKÓW', 'SOUNDPACK STUDIO')}
              </button>
            )}
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 gap-1.5">
        {TRAIN_CATALOG.map((spec) => {
          const selected = spec.id === selectedModelId;
          const loc = getLocalizedTrain(lang, spec.id, spec);
          return (
            <button key={spec.id} type="button" data-testid={`select-train-${spec.id}`} aria-pressed={selected} onClick={() => onSelectModel(spec.id)} className={`rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${selected ? 'border-[#f5c71a] bg-[#f5c71a]/14 text-white' : 'border-slate-700/80 bg-slate-900/70 hover:border-slate-500 text-slate-200'}`}>
              <div className="min-w-0">
                <span className="font-display text-sm font-bold block truncate">{spec.name}</span>
                <span className="text-[10.5px] text-slate-400 block truncate">{loc.subtitle}</span>
              </div>
              <span className={`text-[9.5px] font-mono-tabular font-bold px-2 py-0.5 rounded shrink-0 ${selected ? 'bg-[#f5c71a] text-slate-950' : 'bg-slate-800 text-slate-400'}`}>{selected ? tr('WYBRANY', 'ACTIVE') : spec.massLabel}</span>
            </button>
          );
        })}
      </div>
      <FleetMaintenanceCard record={maintenanceRecord} driverXp={driverXp} selectedGameMode={selectedGameMode} onPerformService={onPerformFleetService} />
      <div className="rounded-lg border border-slate-800 bg-[#070b12]/80 p-3 space-y-2">
        <p className="text-xs text-slate-300 leading-snug">{locTrain.description}</p>
        <div className="grid grid-cols-2 gap-1.5">
          <DepotSpecTile label={tr('Prędkość maks.', 'Max Speed')} value={`${specs.maxSpeedKmh} km/h`} />
          <DepotSpecTile label={tr('Skład / Długość', 'Consist / Length')} value={`${specs.lengthMeters} m`} />
          <DepotSpecTile label={tr('Układ wagonów', 'Formation')} value={tr(specs.carsLabelPl, specs.carsLabelEn)} />
          <DepotSpecTile label={tr('Napęd i masa', 'Drive & Mass')} value={`${specs.massTons} t · ${specs.manufacturer.split(' ')[0]}`} />
        </div>
        <p className="text-[10.5px] font-mono-tabular text-sky-300">{tr(specs.propulsionPl, specs.propulsionEn)}</p>
      </div>
      <div className="space-y-1.5" data-testid="train-livery-selector">
        <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-wider">
          <span className="text-[#f5c71a] font-bold">{tr('Malowanie składu', 'Train Livery')}</span>
          {selectedGameMode === 'sandbox' && <span className="text-cyan-300">{tr('Wolna jazda: odblokowane', 'Sandbox: preview all')}</span>}
        </div>
        <div className="space-y-1.5">
          {getLiveriesForTrain(selectedModelId).map((liv) => (
            <LiveryRowButton key={liv.id} livery={liv} selectedModelId={selectedModelId} selectedLiveryId={selectedLiveryId} currentRankId={currentRankId} licensedTrains={licensedTrains} selectedGameMode={selectedGameMode} onSelectLivery={onSelectLivery} />
          ))}
        </div>
        <CustomLiverySlotsRow selectedModelId={selectedModelId} customLiveries={customLiveries} selectedLiveryId={selectedLiveryId} onSelectLivery={onSelectLivery} onOpenLiveryStudio={onOpenLiveryStudio} />
      </div>
      <CabDecorPanel config={cabDecor} rosterState={weeklyRosterState} licensedTrains={licensedTrains} gameMode={selectedGameMode} onUpdate={onUpdateCabDecor} />
    </section>
  );
}

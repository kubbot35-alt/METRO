import { useCallback, useState } from 'react';
import {
  CUSTOM_LIVERY_SLOT_IDS,
  isCustomLiveryId,
  type CustomLiverySlotId,
  type CustomLiveryStore,
  type ICustomLiveryConfig,
} from '../../domain/customLiveryTypes';
import { FleetMaintenanceStorageService } from '../../domain/fleetMaintenanceSystem';
import { TECHNICAL_SERVICE_XP_COST, type FleetMaintenanceStore } from '../../domain/fleetMaintenanceTypes';
import type { SelectedLiveryMap } from '../../domain/trainLiveryCatalog';
import type { IDriverProfileStats, TrainModelId } from '../../domain/types';
import type { IGameRuntimeRefs } from './types';

export interface ILiveryAndMaintenanceDeps {
  readonly refs: IGameRuntimeRefs;
  readonly syncNow: () => void;
  readonly setSelectedLiveries: (map: SelectedLiveryMap) => void;
  readonly setDriverProfile: (profile: IDriverProfileStats) => void;
  readonly setHudToastText: (text: string | null) => void;
}

export interface ILiveryAndMaintenanceController {
  readonly customLiveries: CustomLiveryStore;
  readonly liveryStudioOpen: boolean;
  readonly editingLiverySlot: CustomLiverySlotId;
  readonly fleetMaintenanceStore: FleetMaintenanceStore;
  openLiveryStudio: (slotId?: CustomLiverySlotId) => void;
  closeLiveryStudio: () => void;
  selectEditingLiverySlot: (slotId: CustomLiverySlotId) => void;
  updateCustomLiverySlot: (slotId: CustomLiverySlotId, patch: Partial<ICustomLiveryConfig>) => void;
  resetCustomLiverySlot: (slotId: CustomLiverySlotId) => void;
  performFleetTechnicalService: (modelId?: TrainModelId) => boolean;
  reloadFleetAndLiveriesFromStorage: () => void;
}

const ALL_TRAINS: readonly TrainModelId[] = ['seria81', 'alstom', 'inspiro', 'varsovia'];

function showTemporaryToast(refs: IGameRuntimeRefs, setHudToastText: (t: string | null) => void, text: string): void {
  setHudToastText(text);
  if (refs.hudToastTimerRef.current !== null) window.clearTimeout(refs.hudToastTimerRef.current);
  (refs.hudToastTimerRef as { current: number | null }).current = window.setTimeout(() => setHudToastText(null), 3200);
}

function applySlotLiveToTrain(deps: ILiveryAndMaintenanceDeps, cfg: ICustomLiveryConfig): void {
  const { refs } = deps;
  const updatedMap = refs.services.liveries.saveForTrain(cfg.trainModelId, cfg.slotId);
  refs.selectedLiveriesRef.current = updatedMap;
  deps.setSelectedLiveries(updatedMap);
  refs.sim.current.setCustomLiveryConfig?.(cfg);
  deps.syncNow();
}

export function useLiveryAndMaintenanceController(deps: ILiveryAndMaintenanceDeps): ILiveryAndMaintenanceController {
  const { refs, syncNow, setDriverProfile, setHudToastText } = deps;
  const [customLiveries, setCustomLiveries] = useState<CustomLiveryStore>(() => refs.services.customLiveries.load());
  const [liveryStudioOpen, setLiveryStudioOpen] = useState<boolean>(false);
  const [editingLiverySlot, setEditingLiverySlot] = useState<CustomLiverySlotId>('custom_1');
  const [fleetMaintenanceStore, setFleetMaintenanceStore] = useState<FleetMaintenanceStore>(
    () => refs.sim.current.getFleetMaintenanceStore?.() ?? new FleetMaintenanceStorageService().load(),
  );

  const openLiveryStudio = useCallback((slotId?: CustomLiverySlotId): void => {
    const snap = refs.sim.current.getSnapshot();
    const latest = refs.services.customLiveries.load();
    setCustomLiveries(latest);
    const activeLiv = snap.trainModel.visual.liveryId ?? 'default';
    const chosen: CustomLiverySlotId = slotId ?? (isCustomLiveryId(activeLiv) ? activeLiv : 'custom_1');
    setEditingLiverySlot(chosen);
    setLiveryStudioOpen(true);
    applySlotLiveToTrain(deps, latest[snap.trainModel.id][chosen]);
  }, [deps, refs]);

  const closeLiveryStudio = useCallback((): void => setLiveryStudioOpen(false), []);

  const selectEditingLiverySlot = useCallback((slotId: CustomLiverySlotId): void => {
    const trainId = refs.sim.current.getSnapshot().trainModel.id;
    const latest = refs.services.customLiveries.load();
    setCustomLiveries(latest);
    setEditingLiverySlot(slotId);
    applySlotLiveToTrain(deps, latest[trainId][slotId]);
  }, [deps, refs]);

  const updateCustomLiverySlot = useCallback((slotId: CustomLiverySlotId, patch: Partial<ICustomLiveryConfig>): void => {
    const trainId = refs.sim.current.getSnapshot().trainModel.id;
    const latest = refs.services.customLiveries.load();
    const nextCfg: ICustomLiveryConfig = { ...latest[trainId][slotId], ...patch, trainModelId: trainId, slotId };
    const nextStore = refs.services.customLiveries.saveSlot(nextCfg);
    setCustomLiveries(nextStore);
    applySlotLiveToTrain(deps, nextStore[trainId][slotId]);
  }, [deps, refs]);

  const resetCustomLiverySlot = useCallback((slotId: CustomLiverySlotId): void => {
    const trainId = refs.sim.current.getSnapshot().trainModel.id;
    const nextStore = refs.services.customLiveries.resetSlot(trainId, slotId);
    setCustomLiveries(nextStore);
    applySlotLiveToTrain(deps, nextStore[trainId][slotId]);
  }, [deps, refs]);

  const performFleetTechnicalService = useCallback((modelId?: TrainModelId): boolean => {
    const snap = refs.sim.current.getSnapshot();
    const target = modelId ?? snap.trainModel.id;
    const isFree = snap.gameMode === 'sandbox';
    const isEn = refs.settingsRef.current.language === 'en';
    if (!isFree) {
      const updatedProfile = refs.services.driverProfile.spendXp(TECHNICAL_SERVICE_XP_COST);
      if (!updatedProfile) {
        showTemporaryToast(refs, setHudToastText, isEn ? `Need ${TECHNICAL_SERVICE_XP_COST} XP for Technical Service` : `Wymagane ${TECHNICAL_SERVICE_XP_COST} XP na Przegląd Techniczny`);
        return false;
      }
      setDriverProfile(updatedProfile);
    }
    refs.sim.current.performFleetService?.(target);
    const updatedStore = refs.sim.current.getFleetMaintenanceStore?.();
    if (updatedStore) setFleetMaintenanceStore(updatedStore);
    refs.audio.current?.playAchievementChime();
    showTemporaryToast(refs, setHudToastText, isEn ? 'Technical Service completed — Brakes, Traction & Cleanliness 100%!' : 'Przegląd Techniczny wykonany — Hamulce, Napęd i Czystość 100%!');
    syncNow();
    return true;
  }, [refs, setDriverProfile, setHudToastText, syncNow]);

  const reloadFleetAndLiveriesFromStorage = useCallback((): void => {
    const loadedLiveries = refs.services.customLiveries.load();
    setCustomLiveries(loadedLiveries);
    for (const trainId of ALL_TRAINS) {
      for (const slot of CUSTOM_LIVERY_SLOT_IDS) {
        refs.sim.current.setCustomLiveryConfig?.(loadedLiveries[trainId][slot]);
      }
    }
    const loadedMaint = new FleetMaintenanceStorageService().load();
    refs.sim.current.replaceFleetMaintenanceStore?.(loadedMaint);
    setFleetMaintenanceStore(loadedMaint);
    syncNow();
  }, [refs, syncNow]);

  return {
    customLiveries, liveryStudioOpen, editingLiverySlot, fleetMaintenanceStore,
    openLiveryStudio, closeLiveryStudio, selectEditingLiverySlot,
    updateCustomLiverySlot, resetCustomLiverySlot, performFleetTechnicalService,
    reloadFleetAndLiveriesFromStorage,
  };
}

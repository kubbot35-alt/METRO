import * as THREE from 'three';
import type { TrackAlignment } from '../domain/trackAlignment';
import type { DepotId, TimeOfDayId, WeatherModeId } from '../domain/types';
import { createDepotMaterials } from './depot/depotMaterials';
import { addConcreteTunnelPortal, addDescentRetainingWalls, addTreesAndHorizonBlocks } from './depot/depotPortalAndFloraBuilder';
import { createDepotPuddlesAndMist } from './depot/depotPuddlesAndMist';
import { createDepotSkyController } from './depot/depotSkyController';
import { addDepotHangarAndGantry, addFloodlightMasts } from './depot/depotStructuresBuilder';
import { addStablingHallAndParkedFleet } from './depot/depotHallBuilder';
import { addAutomaticTrainWash } from './depot/depotWashBuilder';
import { addDepotGatesAndWheelLathe } from './depot/depotGatesAndLatheBuilder';
import { addOutdoorTerrainAndEmbankment, addStablingSidingsAndTrains } from './depot/depotYardBuilder';
import { addDepotControlTower, type IDepotControlTowerRig } from './depot/depotControlTowerBuilder';
import { addDepotYardExpansion } from './depot/depotYardExpansionBuilder';
import type { IDepotLatheAndWashState } from '../domain/depotLatheAndWashSystem';

export interface ISurfaceDepotRig {
  sync(
    outdoorBlend: number,
    timeOfDayId: TimeOfDayId,
    weatherMode: WeatherModeId,
    cameraPos: THREE.Vector3,
    dynamicClockSec?: number,
    wetness?: number,
    lightningFlashIntensity?: number,
  ): void;
  updateWash?(
    dtSec: number,
    washSprayActive: boolean,
    depotVisible: boolean,
    latheWashState?: IDepotLatheAndWashState,
  ): void;
  setDepotId?(depotId: DepotId): void;
  getDepotId?(): DepotId;
  setMuseumOpenBay?(open: boolean): void;
  dispose(): void;
}

export function buildSurfaceDepot(scene: THREE.Scene, alignment: TrackAlignment, maxAnisotropy: number): ISurfaceDepotRig {
  const disposables: Array<{ dispose(): void }> = [];
  const root = new THREE.Group();
  const initialDepotId: DepotId = alignment.lineId === 'M2' ? 'stp_karolin' : 'stp_kabaty';
  root.name = initialDepotId === 'stp_karolin' ? 'SurfaceDepotStpKarolin' : 'SurfaceDepotStpKabaty';
  scene.add(root);
  const sky = createDepotSkyController(root, disposables);
  const sharedMats = createDepotMaterials(maxAnisotropy, disposables);
  const hallVariant = addStablingHallAndParkedFleet(root, maxAnisotropy, disposables, initialDepotId, sharedMats.hangarSign);
  let washRig: ReturnType<typeof addAutomaticTrainWash> | null = null;
  let gatesLatheRig: ReturnType<typeof addDepotGatesAndWheelLathe> | null = null;
  let controlTowerRig: IDepotControlTowerRig | null = null;
  let effects: ReturnType<typeof createDepotPuddlesAndMist> | null = null;
  if (alignment.hasSurfaceStart) {
    addOutdoorTerrainAndEmbankment(root, alignment, sharedMats, disposables);
    addStablingSidingsAndTrains(root, sharedMats, disposables);
    addDepotYardExpansion(root, sharedMats, disposables);
    controlTowerRig = addDepotControlTower(root, maxAnisotropy, initialDepotId, disposables);
    washRig = addAutomaticTrainWash(root, maxAnisotropy, disposables);
    gatesLatheRig = addDepotGatesAndWheelLathe(root, maxAnisotropy, disposables);
    addDepotHangarAndGantry(root, sharedMats, disposables);
    addFloodlightMasts(root, sharedMats, disposables);
    addTreesAndHorizonBlocks(root, sharedMats, disposables);
    addDescentRetainingWalls(root, alignment, sharedMats, disposables);
    addConcreteTunnelPortal(root, alignment, sharedMats, disposables);
    effects = createDepotPuddlesAndMist(root, alignment, disposables);
  }
  let elapsedSec = 0;

  return {
    sync: (outdoorBlend, timeOfDayId, weatherMode, cameraPos, dynamicClockSec, wetness, lightningFlashIntensity) => {
      root.visible = outdoorBlend > 0.015;
      sky.sync(outdoorBlend, timeOfDayId, weatherMode, cameraPos, sharedMats, dynamicClockSec, wetness, lightningFlashIntensity);
      if (outdoorBlend > 0.015) effects?.sync(timeOfDayId, weatherMode, elapsedSec, wetness);
    },
    updateWash: (dtSec, washSprayActive, depotVisible, latheWashState) => {
      elapsedSec += dtSec;
      washRig?.update(dtSec, washSprayActive, depotVisible, latheWashState);
      gatesLatheRig?.sync(latheWashState, dtSec, depotVisible);
    },
    setDepotId: (depotId) => {
      hallVariant.setDepotId(depotId);
      controlTowerRig?.setDepotId(depotId);
    },
    getDepotId: () => hallVariant.getDepotId(),
    setMuseumOpenBay: (open) => hallVariant.setMuseumOpenBay?.(open),
    dispose: () => { scene.remove(root); disposables.forEach((d) => d.dispose()); },
  };
}

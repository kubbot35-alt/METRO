import * as THREE from 'three';
import { ACTIVE_SCENE_CULL_RANGE_M, isWithinCullingRange } from '../domain/routeVariant';
import { resolveStationSignatureSpec } from '../domain/stationSignatureCatalog';
import type { TrackAlignment } from '../domain/trackAlignment';
import { getStationPlatformLayout } from '../domain/trackGeometry';
import type { IMetroLineSpec, ISimulationSnapshot, IStationSpec, LanguageId, TimeOfDayId } from '../domain/types';
import type { IAdTexturePool } from './adTexturePool';
import { createGranitePlatformPbrSet, createPlatformClockTexture, createStationSignTexture, createStationWallPbrSet, createStopMarkerTexture, createTactileSafetyStripPbrSet, resolveStationWallFinish } from './proceduralTextures';
import { addStationAdvertisements, createStationAdsContext } from './stationAdsBuilder';
import { addPlatformFurniture, type IStationSipMaterialPair } from './stationFurnitureBuilder';
import { buildStationHallShell } from './stationHallBuilder';
import { applyStationNightLighting, createSharedStationMaterials, type ISharedStationMats } from './stationMaterials';
import { addSignatureStationArchitecture, type IWilsonaDomeController } from './stationSignatureBuilder';
import { buildStationClosedAlertGroup, createClosedAlertMaterials, updateClosedStationAlertVisuals, type IClosedAlertMaterials } from './stationClosedAlertBuilder';
import { isStationEquippedWithPsd } from '../domain/platformScreenDoorsSystem';
import { addStationMicroDetails, createStationMicroDetailMaterials, type IStationMicroDetailMaterials } from './station/stationMicroDetailsBuilder';
import { buildStationMezzanineHalls } from './station/stationMezzanineBuilder';
import { createStationSipPair, LiveSipBoardUpdater, type ILiveSipBoardUpdater, type IStationSipPair } from './station/liveSipBoardUpdater';
import { buildPlatformScreenDoors3d, type IPsd3dController } from './station/platformScreenDoorsBuilder';
import { buildStationTransferBoard3d, type IHubTransferBoardController } from './station/stationTransferBoardBuilder';
import { buildSwietokrzyskaTransferCorridor3D } from './station/swietokrzyskaTransferCorridorBuilder';
import { updateEscalatorAnimators, type IEscalatorAnimator } from './stationEscalatorBuilder';
import { createExitSignTexture } from './textures/exitSignTexture';
import { LivePlatformClockDisplay, type ILivePlatformClock } from './textures/platformClockDisplay';
import type { ISceneResources } from './types';

export interface IMetroStationsRig extends ISceneResources {
  setNightServiceMode(active: boolean, dtSec: number): void;
  setClosedStationAlert?(closedStationIndex: number | null, dtSec: number): void;
  updateClock(clockSec: number, timeOfDayId?: TimeOfDayId, dynamicTimeActive?: boolean): void;
  updateSipBoards?(snapshot: ISimulationSnapshot, lang: LanguageId, dtSec?: number, doorWarningRemainingSec?: number): void;
  updateEscalators?(dtSec: number): void;
  updateCulling(playerPosM: number, cullRangeM?: number): number;
  getVisibleTicketMachineMeshes?(): readonly THREE.Object3D[];
}

interface IStationEntry {
  readonly distanceM: number;
  readonly group: THREE.Group;
  readonly escalators: readonly IEscalatorAnimator[];
  readonly psdCtrl: IPsd3dController | null;
  readonly transferBoardCtrl: IHubTransferBoardController | null;
  visible: boolean;
}
type LineHeaderSpec = Pick<IMetroLineSpec, 'id' | 'badgeCode' | 'destinationLed' | 'oppositeDestinationLed' | 'cssColor'>;

export function buildMetroStations(
  scene: THREE.Scene, alignment: TrackAlignment, stations: readonly IStationSpec[],
  maxAnisotropy: number, lineSpec?: LineHeaderSpec, adPool?: IAdTexturePool,
): IMetroStationsRig {
  const disposables: Array<{ dispose(): void }> = [];
  const root = new THREE.Group();
  root.name = 'MetroStationsGroup';
  scene.add(root);
  const lineBadge = lineSpec?.badgeCode ?? lineSpec?.id ?? 'M1';
  const destLed = lineSpec?.destinationLed ?? 'MŁOCINY';
  const oppDestLed = lineSpec?.oppositeDestinationLed ?? (lineBadge === 'M2' ? 'BEMOWO' : lineBadge === 'M3' ? 'STADION NARODOWY' : 'KABATY');
  const lineCss = lineSpec?.cssColor ?? '#2563eb';
  const liveClock = new LivePlatformClockDisplay(maxAnisotropy);
  const sharedMats = initSharedAssets(lineBadge, destLed, oppDestLed, lineCss, maxAnisotropy, liveClock, disposables);
  const microMats = createStationMicroDetailMaterials(maxAnisotropy, disposables);
  const adsCtx = createStationAdsContext();
  disposables.push(...adsCtx.resources.geometries, ...adsCtx.resources.materials);
  const alertMats = createClosedAlertMaterials(disposables);
  const built = buildStationEntries(root, stations, alignment, lineSpec?.id ?? lineBadge, lineBadge, destLed, oppDestLed, lineCss, sharedMats, microMats, alertMats, maxAnisotropy, disposables, adPool, adsCtx.ctx);
  const sipUpdater = new LiveSipBoardUpdater(built.sipPairs, lineBadge, destLed, oppDestLed);
  return new MetroStationsRig(scene, root, disposables, sharedMats, alertMats, liveClock, sipUpdater, built.stationEntries, built.nightGroups, built.closedGroups, built.accentGlowMats, built.signMats, built.domeControllers);
}

function buildStationEntries(
  root: THREE.Group, stations: readonly IStationSpec[], alignment: TrackAlignment, lineId: string, lineBadge: string, destLed: string, oppDestLed: string, lineCss: string,
  sharedMats: ISharedStationMats, microMats: IStationMicroDetailMaterials, alertMats: IClosedAlertMaterials, maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>, adPool: IAdTexturePool | undefined, adsCtx: ReturnType<typeof createStationAdsContext>['ctx'],
) {
  const stationEntries: IStationEntry[] = [];
  const nightGroups: THREE.Group[] = [];
  const closedGroups: THREE.Group[] = [];
  const accentGlowMats: THREE.MeshStandardMaterial[] = [];
  const signMats: THREE.MeshStandardMaterial[] = [];
  const domeControllers: IWilsonaDomeController[] = [];
  const sipPairs: IStationSipPair[] = [];
  stations.forEach((station, idx) => {
    const sipPair = createStationSipPair(station, idx, lineBadge, destLed, oppDestLed, lineCss, maxAnisotropy, disposables);
    sipPairs.push(sipPair);
    const built = createSingleStation(station, alignment, lineId, lineBadge, sharedMats, microMats, sipPair, maxAnisotropy, disposables);
    if (adPool) addStationAdvertisements(built.group, station, idx, adPool, adsCtx);
    closedGroups.push(buildStationClosedAlertGroup(built.group, station, alertMats, disposables));
    root.add(built.group);
    stationEntries.push({ distanceM: station.distanceM, group: built.group, escalators: built.escalators, psdCtrl: built.psdCtrl, transferBoardCtrl: built.transferBoardCtrl, visible: true });
    nightGroups.push(built.nightGroup);
    accentGlowMats.push(built.accentGlowMat);
    signMats.push(built.signMat);
    if (built.domeCtrl) domeControllers.push(built.domeCtrl);
  });
  return { stationEntries, nightGroups, closedGroups, accentGlowMats, signMats, domeControllers, sipPairs };
}

function initSharedAssets(
  lineBadge: string, destLed: string, oppDestLed: string, lineCss: string,
  maxAnisotropy: number, liveClock: ILivePlatformClock, disposables: Array<{ dispose(): void }>,
): ISharedStationMats {
  const platformPbr = createGranitePlatformPbrSet(maxAnisotropy);
  const tactilePbr = createTactileSafetyStripPbrSet(maxAnisotropy);
  const stopTex = createStopMarkerTexture(maxAnisotropy);
  const clockTexPlayer = createPlatformClockTexture(lineBadge, destLed, lineCss, maxAnisotropy);
  const clockTexOpp = createPlatformClockTexture(lineBadge, oppDestLed, lineCss, maxAnisotropy);
  const exitSignTex = createExitSignTexture(maxAnisotropy);
  const sharedMats = createSharedStationMaterials(platformPbr, tactilePbr, stopTex, clockTexPlayer, clockTexOpp, liveClock.texture, exitSignTex);
  disposables.push(platformPbr, tactilePbr, stopTex, clockTexPlayer, clockTexOpp, exitSignTex, liveClock, ...Object.values(sharedMats));
  return sharedMats;
}

class MetroStationsRig implements IMetroStationsRig {
  private nightClock = 0;
  private alertClock = 0;
  private lastNightActive = false;
  private lastClockSec = 8 * 3600;
  private lastTimeOfDayId?: TimeOfDayId;
  private lastDynamicActive = false;
  private visibleIndices: number[] = [];

  public constructor(
    private readonly scene: THREE.Scene, private readonly root: THREE.Group,
    private readonly disposables: Array<{ dispose(): void }>, private readonly sharedMats: ISharedStationMats,
    private readonly alertMats: IClosedAlertMaterials, private readonly liveClock: ILivePlatformClock,
    private readonly sipUpdater: ILiveSipBoardUpdater,
    private readonly stationEntries: readonly IStationEntry[], private readonly nightGroups: readonly THREE.Group[],
    private readonly closedGroups: readonly THREE.Group[], private readonly accentGlowMats: readonly THREE.MeshStandardMaterial[],
    private readonly signMats: readonly THREE.MeshStandardMaterial[], private readonly domeControllers: readonly IWilsonaDomeController[],
  ) {}

  public setNightServiceMode(active: boolean, dtSec: number): void {
    if (active !== this.lastNightActive) {
      this.lastNightActive = active;
      this.sipUpdater.setNightMode(active);
      this.stationEntries.forEach((e) => e.transferBoardCtrl?.setNightMode(active));
      applyStationNightLighting(active, this.sharedMats, this.accentGlowMats, this.signMats, this.nightGroups);
      this.domeControllers.forEach((d) => d.updateTimeOfDay(this.lastClockSec, active, this.lastTimeOfDayId, this.lastDynamicActive));
    }
    if (active) {
      this.nightClock += Math.max(0, Math.min(dtSec, 0.1));
      const pulse = Math.sin(this.nightClock * 8.5) > -0.1 ? 1 : 0.15;
      this.sharedMats.yellowBeacon.emissiveIntensity = 0.25 + pulse * 0.6;
      this.sharedMats.yellowBeaconHalo.opacity = 0.08 + pulse * 0.22;
    }
  }

  public setClosedStationAlert(closedStationIndex: number | null, dtSec: number): void {
    this.alertClock += Math.max(0, Math.min(dtSec, 0.1));
    updateClosedStationAlertVisuals(this.closedGroups, this.alertMats, closedStationIndex, this.alertClock);
  }

  public updateClock(clockSec: number, timeOfDayId?: TimeOfDayId, dynamicTimeActive = false): void {
    this.lastClockSec = clockSec;
    this.lastDynamicActive = dynamicTimeActive;
    if (timeOfDayId) this.lastTimeOfDayId = timeOfDayId;
    this.liveClock.update(clockSec);
    this.domeControllers.forEach((d) => d.updateTimeOfDay(clockSec, this.lastNightActive, this.lastTimeOfDayId, dynamicTimeActive));
  }

  public updateSipBoards(
    snapshot: ISimulationSnapshot,
    lang: LanguageId,
    dtSec = 0.016,
    doorWarningRemainingSec = 0,
  ): void {
    this.sipUpdater.update(snapshot, lang, this.visibleIndices);
    for (let i = 0; i < this.visibleIndices.length; i += 1) {
      const idx = this.visibleIndices[i];
      const entry = this.stationEntries[idx];
      if (entry.psdCtrl) {
        const isCurrent = idx === snapshot.currentStation.stationIndex;
        entry.psdCtrl.update(
          isCurrent ? snapshot.psd : undefined,
          snapshot.elapsedTimeSec,
          dtSec,
          isCurrent ? doorWarningRemainingSec : 0,
        );
      }
      entry.transferBoardCtrl?.update(snapshot.wtpLive);
    }
  }

  public updateEscalators(dtSec: number): void {
    for (let i = 0; i < this.visibleIndices.length; i += 1) {
      updateEscalatorAnimators(this.stationEntries[this.visibleIndices[i]].escalators, dtSec);
    }
  }

  public updateCulling(playerPosM: number, cullRangeM = ACTIVE_SCENE_CULL_RANGE_M): number {
    return updateStationCulling(this.stationEntries, this.visibleIndices, playerPosM, cullRangeM);
  }

  public getVisibleTicketMachineMeshes(): readonly THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    for (let i = 0; i < this.visibleIndices.length; i += 1) {
      this.stationEntries[this.visibleIndices[i]].group.traverse((child) => {
        if (child.userData.walkInteractableId === 'ticket_machine') out.push(child);
      });
    }
    return out;
  }

  public dispose(): void { this.scene.remove(this.root); this.disposables.forEach((d) => d.dispose()); }
}

function updateStationCulling(
  stationEntries: readonly IStationEntry[], visibleIndices: number[], playerPosM: number, cullRangeM: number,
): number {
  visibleIndices.length = 0;
  for (let i = 0; i < stationEntries.length; i += 1) {
    const entry = stationEntries[i];
    const nextVis = isWithinCullingRange(entry.distanceM, playerPosM, cullRangeM);
    if (entry.visible !== nextVis) { entry.visible = nextVis; entry.group.visible = nextVis; }
    if (nextVis) visibleIndices.push(i);
  }
  return visibleIndices.length;
}

function createSingleStation(
  station: IStationSpec, alignment: TrackAlignment, lineId: string, lineBadge: string,
  mats: ISharedStationMats, microMats: IStationMicroDetailMaterials, sipPair: IStationSipMaterialPair, maxAnisotropy: number, disposables: Array<{ dispose(): void }>,
) {
  const group = new THREE.Group();
  const frame = alignment.sample(station.distanceM);
  group.position.set(frame.x, frame.y, frame.z);
  group.rotation.set(0, frame.yaw, 0);
  const localStation: IStationSpec = { ...station, distanceM: 0 };
  const layout = getStationPlatformLayout(station);
  const sigSpec = resolveStationSignatureSpec(station.name, lineBadge, station.accentHex);
  const finish = resolveStationWallFinish(station.name, lineBadge);
  const wallPbr = createStationWallPbrSet(station.accentHex, maxAnisotropy, station.wallBaseHex, finish);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallPbr.map, bumpMap: wallPbr.bumpMap, bumpScale: 0.022, roughnessMap: wallPbr.roughnessMap,
    roughness: finish === 'brushed_steel' ? 0.34 : finish === 'ceramic_tile' ? 0.28 : 0.52,
    metalness: finish === 'brushed_steel' ? 0.78 : finish === 'ceramic_tile' ? 0.14 : 0.24,
  });
  const signTex = createStationSignTexture(station.name, station.code, station.accentHex, maxAnisotropy, lineBadge);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.48, roughness: 0.36 });
  const accentGlowMat = new THREE.MeshStandardMaterial({ color: station.accentHex, emissive: station.accentHex, emissiveIntensity: 0.52, roughness: 0.32 });
  disposables.push(wallPbr, wallMat, signTex, signMat, accentGlowMat);
  const [platformCenterZ, hallLength] = [58.5, station.platformLengthM + 10];
  const nightGroup = buildStationHallShell(group, localStation, layout, platformCenterZ, hallLength, wallMat, accentGlowMat, signMat, mats, disposables, sigSpec.hallHeightBoostM);
  const domeCtrl = addSignatureStationArchitecture(group, localStation, layout, platformCenterZ, hallLength, sigSpec, maxAnisotropy, disposables);
  const psdCtrl = isStationEquippedWithPsd(lineId, station.name)
    ? buildPlatformScreenDoors3d(group, layout, platformCenterZ, station.platformLengthM, disposables)
    : null;
  const escalators: IEscalatorAnimator[] = [];
  addPlatformFurniture(group, localStation, layout, platformCenterZ, mats, disposables, sipPair, escalators);
  addStationMicroDetails(group, layout, platformCenterZ, microMats, disposables);
  buildStationMezzanineHalls(
    group,
    layout,
    { hallMats: mats, wallMat, exitSignMat: mats.exitSign, microMats, heightBonusM: sigSpec.hallHeightBoostM },
    disposables,
  );
  const transferBoardCtrl = buildStationTransferBoard3d(group, localStation, layout, platformCenterZ, maxAnisotropy, disposables);
  if (station.name.includes('Świętokrzyska')) {
    const corridor = buildSwietokrzyskaTransferCorridor3D();
    corridor.position.z = -platformCenterZ;
    group.add(corridor);
  }
  return { group, nightGroup, accentGlowMat, signMat, domeCtrl, psdCtrl, transferBoardCtrl, escalators };
}

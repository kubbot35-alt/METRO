import * as THREE from 'three';
import { ACTIVE_SCENE_CULL_RANGE_M, isWithinCullingRange } from '../domain/routeVariant';
import {
  resolveM1StationArchitecture,
  type IM1StationArchitectureProfile,
} from '../domain/m1StationArchitectureCatalog';
import {
  resolveM2StationArchitecture,
  type IM2StationArchitectureProfile,
} from '../domain/m2StationArchitectureCatalog';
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
import { buildM1StationArchitecture } from './station/m1StationArchitectureBuilder';
import { buildM2StationArchitecture } from './station/m2StationArchitectureBuilder';
import {
  SWIETOKRZYSKA_M1_DESCENT_HALF_W,
  SWIETOKRZYSKA_M1_DESCENT_Z_END,
  SWIETOKRZYSKA_M1_DESCENT_Z_START,
} from '../domain/swietokrzyskaTransferHub';
import { buildSwietokrzyskaInterchangeSigns } from './station/stationWave2Architecture';
import {
  buildSwietokrzyskaTransferCorridor3D,
  type ISwietokrzyskaTransferCorridorAnimator,
} from './station/swietokrzyskaTransferCorridorBuilder';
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
  readonly transferCorridorCtrl: ISwietokrzyskaTransferCorridorAnimator | null;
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
    stationEntries.push({
      distanceM: station.distanceM,
      group: built.group,
      escalators: built.escalators,
      psdCtrl: built.psdCtrl,
      transferBoardCtrl: built.transferBoardCtrl,
      transferCorridorCtrl: built.transferCorridorCtrl,
      visible: true,
    });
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
  private transferClockSec = 0;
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
    for (let i = 0; i < this.domeControllers.length; i += 1) {
      this.domeControllers[i].updateAnimation?.(snapshot.elapsedTimeSec, this.lastNightActive);
    }
  }

  public updateEscalators(dtSec: number): void {
    const safeDt = Math.max(0, Math.min(dtSec, 0.05));
    this.transferClockSec += safeDt;
    for (let i = 0; i < this.visibleIndices.length; i += 1) {
      const entry = this.stationEntries[this.visibleIndices[i]];
      updateEscalatorAnimators(entry.escalators, safeDt);
      entry.transferCorridorCtrl?.update(safeDt, this.transferClockSec);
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

type StationArchOverride = Pick<
  IM1StationArchitectureProfile | IM2StationArchitectureProfile,
  'ceilingHex' | 'columnHex' | 'lightTintHex'
>;

function createStationMaterialOverrides(
  mats: ISharedStationMats,
  profile: StationArchOverride | null,
  disposables: Array<{ dispose(): void }>,
): ISharedStationMats {
  if (!profile) return mats;
  const ceiling = mats.ceiling.clone();
  ceiling.color.setHex(profile.ceilingHex);
  const column = mats.column.clone();
  column.color.setHex(profile.columnHex);
  const lightStrip = mats.lightStrip.clone();
  lightStrip.color.setHex(profile.lightTintHex);
  lightStrip.emissive.setHex(profile.lightTintHex);
  disposables.push(ceiling, column, lightStrip);
  return { ...mats, ceiling, column, lightStrip };
}

function resolveLineStationProfiles(
  station: IStationSpec,
  lineId: string,
  lineBadge: string,
): { m1Profile: IM1StationArchitectureProfile | null; m2Profile: IM2StationArchitectureProfile | null } {
  const code = station.code.toUpperCase();
  const isExplicitM2 = code.startsWith('C') || lineBadge === 'M2' || lineId === 'M2';
  const isExplicitM1 = code.startsWith('A') || lineBadge === 'M1' || lineId === 'M1';
  const isHybridRoute = lineId === 'M1_M2_CONNECTOR' || lineId === 'M2_M3_CONNECTOR' || lineId === 'MUSEUM_NIGHT';
  if (code.startsWith('A')) return { m1Profile: resolveM1StationArchitecture(station.name), m2Profile: null };
  if (code.startsWith('C')) return { m1Profile: null, m2Profile: resolveM2StationArchitecture(station.name) };
  if (isExplicitM2 && !isExplicitM1) return { m1Profile: null, m2Profile: resolveM2StationArchitecture(station.name) };
  if (isExplicitM1 && !isExplicitM2) return { m1Profile: resolveM1StationArchitecture(station.name), m2Profile: null };
  if (isHybridRoute) {
    const m1 = resolveM1StationArchitecture(station.name);
    return m1 ? { m1Profile: m1, m2Profile: null } : { m1Profile: null, m2Profile: resolveM2StationArchitecture(station.name) };
  }
  return { m1Profile: null, m2Profile: null };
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
  const { m1Profile, m2Profile } = resolveLineStationProfiles(station, lineId, lineBadge);
  const activeProfile = m1Profile ?? m2Profile;
  const sigSpec = resolveStationSignatureSpec(station.name, lineBadge, station.accentHex);
  const finish = resolveStationWallFinish(station.name, lineBadge);
  const wallPbr = createStationWallPbrSet(
    activeProfile?.accentHex ?? station.accentHex,
    maxAnisotropy,
    activeProfile?.wallBaseHex ?? station.wallBaseHex,
    finish,
    activeProfile ? { secondaryHex: activeProfile.wallSecondaryHex, pattern: activeProfile.wallPattern } : undefined,
  );
  const activePattern = activeProfile?.wallPattern;
  const isCortenWall = activePattern === 'corten_steel';
  const isMetallicWall = activePattern ? (activePattern === 'brushed_steel' || activePattern === 'steel_navy') : finish === 'brushed_steel';
  const isCeramicWall = activePattern ? (activePattern === 'green_ceramic' || activePattern === 'geometric_blue') : finish === 'ceramic_tile';
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallPbr.map, bumpMap: wallPbr.bumpMap, bumpScale: isCortenWall ? 0.036 : 0.024, roughnessMap: wallPbr.roughnessMap,
    roughness: isCortenWall ? 0.62 : isMetallicWall ? 0.32 : isCeramicWall ? 0.26 : 0.54,
    metalness: isCortenWall ? 0.54 : isMetallicWall ? 0.76 : isCeramicWall ? 0.14 : 0.2,
  });
  const signCode = activeProfile?.officialCode ?? station.code;
  const signLineBadge = m2Profile ? 'M2' : m1Profile ? 'M1' : lineBadge;
  const signTex = createStationSignTexture(station.name, signCode, activeProfile?.accentHex ?? station.accentHex, maxAnisotropy, signLineBadge);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.48, roughness: 0.36 });
  const accentGlowMat = new THREE.MeshStandardMaterial({ color: activeProfile?.accentHex ?? station.accentHex, emissive: activeProfile?.accentHex ?? station.accentHex, emissiveIntensity: 0.52, roughness: 0.32 });
  disposables.push(wallPbr, wallMat, signTex, signMat, accentGlowMat);

  const stationMats = createStationMaterialOverrides(mats, activeProfile, disposables);
  const heightBonusM = activeProfile ? activeProfile.hallHeightBoostM : sigSpec.hallHeightBoostM;
  const [platformCenterZ, hallLength] = [58.5, station.platformLengthM + 10];
  const isSwietokrzyska = station.name.includes('Świętokrzyska');
  const isSwietokrzyskaM1 = isSwietokrzyska && m2Profile === null;
  const islandCutout = isSwietokrzyskaM1 && layout === 'island'
    ? {
        zStart: SWIETOKRZYSKA_M1_DESCENT_Z_START,
        zEnd: SWIETOKRZYSKA_M1_DESCENT_Z_END,
        halfWidth: SWIETOKRZYSKA_M1_DESCENT_HALF_W,
      }
    : undefined;
  const nightGroup = buildStationHallShell(group, localStation, layout, platformCenterZ, hallLength, wallMat, accentGlowMat, signMat, stationMats, disposables, heightBonusM, islandCutout);
  const skipGenericSig =
    (m1Profile !== null && (sigSpec.kind === 'plac_wilsona' || sigSpec.kind === 'm1_north_skylight')) ||
    m2Profile !== null;
  if (skipGenericSig && sigSpec.hasInterchangeM1M2Signs) {
    buildSwietokrzyskaInterchangeSigns(group, layout, platformCenterZ, maxAnisotropy, disposables);
  }
  const sigDomeCtrl = skipGenericSig
    ? null
    : addSignatureStationArchitecture(group, localStation, layout, platformCenterZ, hallLength, sigSpec, maxAnisotropy, disposables);
  const m1DomeCtrl = m1Profile
    ? buildM1StationArchitecture(group, localStation, layout, platformCenterZ, hallLength, m1Profile, disposables)
    : null;
  if (m2Profile) {
    buildM2StationArchitecture(group, localStation, layout, platformCenterZ, hallLength, m2Profile, maxAnisotropy, disposables);
  }
  const domeCtrl = m1DomeCtrl ?? sigDomeCtrl;
  const psdCtrl = isStationEquippedWithPsd(lineId, station.name)
    ? buildPlatformScreenDoors3d(group, layout, platformCenterZ, station.platformLengthM, disposables)
    : null;
  const escalators: IEscalatorAnimator[] = [];
  addPlatformFurniture(group, localStation, layout, platformCenterZ, stationMats, disposables, sipPair, escalators, {
    omitCentralColumns: m1Profile?.columnLayout === 'columnless' || m2Profile !== null,
    suppressDefaultBaffles: Boolean(m1Profile?.suppressDefaultBaffles) || m2Profile !== null,
    southCutoutMinZ: isSwietokrzyskaM1 ? SWIETOKRZYSKA_M1_DESCENT_Z_START - 1.0 : undefined,
  });
  addStationMicroDetails(group, layout, platformCenterZ, microMats, disposables, isSwietokrzyskaM1 ? SWIETOKRZYSKA_M1_DESCENT_Z_START - 1.0 : undefined);
  buildStationMezzanineHalls(
    group,
    layout,
    { hallMats: stationMats, wallMat, exitSignMat: mats.exitSign, microMats, heightBonusM },
    disposables,
  );
  const transferBoardCtrl = buildStationTransferBoard3d(group, localStation, layout, platformCenterZ, maxAnisotropy, disposables);
  let transferCorridorCtrl: ISwietokrzyskaTransferCorridorAnimator | null = null;
  if (isSwietokrzyska) {
    const builtCorridor = buildSwietokrzyskaTransferCorridor3D({
      variant: m2Profile !== null ? 'M2' : 'M1',
      maxAnisotropy,
      disposables,
    });
    group.add(builtCorridor.group);
    transferCorridorCtrl = builtCorridor.animator;
  }
  return { group, nightGroup, accentGlowMat, signMat, domeCtrl, psdCtrl, transferBoardCtrl, transferCorridorCtrl, escalators };
}

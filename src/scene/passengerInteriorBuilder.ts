import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { getDoohSlideIndex, METRO_AD_CAMPAIGNS } from '../domain/metroAdsCatalog';
import { formatClockTime } from '../domain/scheduleSystem';
import type { ISimulationSnapshot, LanguageId, TrainVisualTheme } from '../domain/types';
import type { IAdTexturePool } from './adTexturePool';
import { buildHomologationBallastProps } from './interior/homologationBallastBuilder';
import { buildInteriorAdFrames, createOverheadLedDisplay, type IOverheadLedDisplay } from './interior/interiorDisplaysAndAds';
import { InteriorLcdRouteDisplay } from './interior/interiorLcdRoutePainter';
import { applyInteriorThemePalette, createInteriorMaterials, INTERIOR_CEIL_Y, INTERIOR_HALF_W } from './interior/interiorMaterials';
import { buildDoorwayWalkers, buildSeatedPassengers, buildStandingPassengers, syncDoorwayWalkers } from './interior/interiorPassengers';
import { animateInteriorDoors, buildSaloonLights, buildSeatsAndHandrails, buildShellAndWindows, buildSlidingDoors } from './interior/interiorShellBuilder';

export interface IPassengerInteriorRig {
  readonly group: THREE.Group;
  update(snapshot: ISimulationSnapshot, dtSec: number, lang?: LanguageId): void;
  dispose(): void;
}

function mountInteriorRouteLcdScreens(root: THREE.Group, tex: THREE.CanvasTexture, disposables: Array<{ dispose(): void }>): void {
  const frameGeo = new RoundedBoxGeometry(0.92, 0.3, 0.07, 3, 0.018);
  const faceGeo = new THREE.PlaneGeometry(0.86, 0.26);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.65 });
  const faceMat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.26 });
  disposables.push(frameGeo, faceGeo, frameMat, faceMat);
  for (const z of [5.4, 13.0]) {
    const housing = new THREE.Mesh(frameGeo, frameMat);
    housing.position.set(0, INTERIOR_CEIL_Y - 0.26, z);
    const front = new THREE.Mesh(faceGeo, faceMat);
    front.position.set(0, INTERIOR_CEIL_Y - 0.26, z + 0.038);
    const back = new THREE.Mesh(faceGeo, faceMat);
    back.position.set(0, INTERIOR_CEIL_Y - 0.26, z - 0.038);
    back.rotation.y = Math.PI;
    root.add(housing, front, back);
  }
}

class PassengerInteriorRig implements IPassengerInteriorRig {
  public readonly group = new THREE.Group();
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly mats = createInteriorMaterials(this.disposables);
  private readonly led: IOverheadLedDisplay;
  private readonly lcdRoute: InteriorLcdRouteDisplay;
  private readonly leftDoors: ReturnType<typeof buildSlidingDoors>;
  private readonly rightDoors: ReturnType<typeof buildSlidingDoors>;
  private readonly treeHandrails: THREE.Group;
  private readonly interiorLights: readonly THREE.PointLight[];
  private readonly seatedPassengers: readonly THREE.Object3D[];
  private readonly standingPax: ReturnType<typeof buildStandingPassengers>;
  private readonly walkers: ReturnType<typeof buildDoorwayWalkers>;
  private readonly homologationBallast: THREE.Group;
  private appliedTheme: TrainVisualTheme | null = null;
  private leftDoorOpen = 0;
  private rightDoorOpen = 0;
  private walkClock = 0;
  private lastLedKey = '';
  private lastFanMode = false;

  public constructor(private readonly scene: THREE.Scene, maxAnisotropy: number, adPool?: IAdTexturePool) {
    this.group.name = 'PassengerInteriorCar1';
    this.group.rotation.order = 'YXZ';
    this.group.visible = false;
    this.scene.add(this.group);
    this.led = createOverheadLedDisplay(this.group, maxAnisotropy, this.disposables);
    this.lcdRoute = new InteriorLcdRouteDisplay(maxAnisotropy);
    this.disposables.push(this.lcdRoute);
    mountInteriorRouteLcdScreens(this.group, this.lcdRoute.texture, this.disposables);
    buildShellAndWindows(this.group, this.mats, this.disposables);
    if (adPool) buildInteriorAdFrames(this.group, adPool, this.disposables);
    this.leftDoors = buildSlidingDoors(this.group, -INTERIOR_HALF_W + 0.05, this.mats, this.disposables);
    this.rightDoors = buildSlidingDoors(this.group, INTERIOR_HALF_W - 0.05, this.mats, this.disposables);
    this.treeHandrails = buildSeatsAndHandrails(this.group, this.mats, this.disposables);
    this.interiorLights = buildSaloonLights(this.group);
    this.seatedPassengers = buildSeatedPassengers(this.group, this.disposables);
    this.standingPax = buildStandingPassengers(this.group, this.disposables);
    this.walkers = buildDoorwayWalkers(this.group, this.disposables);
    this.homologationBallast = buildHomologationBallastProps(this.group);
  }

  public update(snapshot: ISimulationSnapshot, dtSec: number, lang: LanguageId = 'pl'): void {
    this.walkClock += dtSec;
    const theme = snapshot.trainModel.visual.theme;
    this.syncThemeAndDoors(snapshot, theme, dtSec);
    const isHomologation = snapshot.challenge?.id === 'homologation_test' || Boolean(snapshot.homologationTest?.active);
    this.homologationBallast.visible = isHomologation;
    const isTechnical = snapshot.challenge?.skipStations === true || isHomologation;
    this.syncInteriorPassengers(snapshot, isTechnical);
    syncDoorwayWalkers(this.walkers, snapshot, this.walkClock, isTechnical);
    this.lastLedKey = syncOverheadDisplay(this.led, snapshot, lang, isTechnical, theme, this.lastLedKey);
    this.lcdRoute.update(snapshot, lang);
  }

  public dispose(): void { this.scene.remove(this.group); this.led.dispose(); this.disposables.forEach((d) => d.dispose()); }

  private syncInteriorPassengers(snapshot: ISimulationSnapshot, isTechnical: boolean): void {
    const ratio = isTechnical ? 0 : snapshot.passengerLoad.occupancyPercent / 100;
    const visibleSeated = Math.min(this.seatedPassengers.length, Math.round(this.seatedPassengers.length * Math.min(1, ratio * 1.35)));
    this.seatedPassengers.forEach((p, idx) => { p.visible = idx < visibleSeated; });
    const standRatio = ratio > 0.18 ? (ratio - 0.18) / 0.82 : 0;
    const visibleStand = Math.min(this.standingPax.riders.length, Math.round(this.standingPax.riders.length * standRatio));
    const fanMode = snapshot.passengerLoad.matchFanRatio >= 0.4;
    if (fanMode !== this.lastFanMode) {
      this.lastFanMode = fanMode;
      const mats = fanMode ? this.standingPax.fanMats : this.standingPax.regularMats;
      this.standingPax.riders.forEach((r) => { r.torso.material = mats[r.baseMatIdx % mats.length]; });
    }
    this.standingPax.riders.forEach((r, idx) => {
      r.group.visible = idx < visibleStand;
      r.group.rotation.x = snapshot.passengerLoad.standingSwayRad;
      r.group.rotation.z = snapshot.passengerLoad.lateralSwayRad;
    });
  }

  private syncThemeAndDoors(snapshot: ISimulationSnapshot, theme: TrainVisualTheme, dtSec: number): void {
    const emergencyDim = snapshot.powerOutage?.emergencyLightingActive === true;
    const saloonBreakerOff = snapshot.equipmentCabinet
      ? snapshot.equipmentCabinet.breakers.find((b) => b.id === 'mcb_lighting')?.on === false
      : false;
    if (this.appliedTheme !== theme) {
      this.appliedTheme = theme;
      applyInteriorThemePalette(this.mats, this.interiorLights, theme);
      this.treeHandrails.visible = theme === 'modern';
      this.led.setWidescreenMode(theme === 'varsovia' || theme === 'modern');
    }
    this.mats.ceilingLamp.emissiveIntensity = saloonBreakerOff ? 0.03 : emergencyDim ? 0.22 : 0.58;
    this.interiorLights.forEach((light) => {
      light.intensity = saloonBreakerOff ? 0.06 : emergencyDim ? 0.4 : 1.2;
    });
    const step = Math.min(1, dtSec * 3.8);
    this.leftDoorOpen += ((snapshot.openDoorSide === 'left' ? 1 : 0) - this.leftDoorOpen) * step;
    this.rightDoorOpen += ((snapshot.openDoorSide === 'right' ? 1 : 0) - this.rightDoorOpen) * step;
    animateInteriorDoors(this.leftDoors, this.leftDoorOpen, theme === 'retro');
    animateInteriorDoors(this.rightDoors, this.rightDoorOpen, theme === 'retro');
  }
}

export function buildPassengerInteriorRig(scene: THREE.Scene, maxAnisotropy: number, adPool?: IAdTexturePool): IPassengerInteriorRig {
  return new PassengerInteriorRig(scene, maxAnisotropy, adPool);
}

function formatLedStatus(snapshot: ISimulationSnapshot, lang: LanguageId, isTechnical: boolean): string {
  const isEn = lang === 'en';
  if (isTechnical) return isEn ? 'TECHNICAL RUN' : 'PRZEJAZD TECHNICZNY';
  const stationName = snapshot.currentStation.station.name.toUpperCase();
  return snapshot.doorState === 'open' ? `${isEn ? 'STATION' : 'STACJA'}: ${stationName}` : `${isEn ? 'NEXT' : 'NASTĘPNA'}: ${stationName}`;
}

function syncOverheadDisplay(
  led: IOverheadLedDisplay, snapshot: ISimulationSnapshot, lang: LanguageId, isTechnical: boolean, theme: TrainVisualTheme, lastLedKey: string,
): string {
  const clockStr = formatClockTime(snapshot.schedule.currentClockSec).slice(0, 5);
  const statusText = formatLedStatus(snapshot, lang, isTechnical);
  const adIdx = getDoohSlideIndex(snapshot.elapsedTimeSec, 1, METRO_AD_CAMPAIGNS.length);
  const ad = METRO_AD_CAMPAIGNS[adIdx];
  const adTicker = lang === 'en' ? `${ad.titleEn} • ${ad.taglineEn}` : `${ad.titlePl} • ${ad.taglinePl}`;
  const lineBadge = snapshot.line.badgeCode ?? snapshot.line.id;
  const ledKey = `${theme}|${lineBadge}|${snapshot.line.cssColor}|${statusText}|${clockStr}|${adIdx}|${lang}`;
  if (ledKey !== lastLedKey) led.redraw(lineBadge, snapshot.line.cssColor, statusText, clockStr, theme !== 'retro', adTicker, ad.accentHex);
  return ledKey;
}

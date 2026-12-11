import * as THREE from 'three';
import { computeLensGlareIntensity } from '../domain/graphicsCalibration';
import { stepSemaphoreLensIntensity } from '../domain/metroAnimationsMath';
import { ACTIVE_SCENE_CULL_RANGE_M, isWithinCullingRange } from '../domain/routeVariant';
import type { TrackAlignment } from '../domain/trackAlignment';
import type { ISemaphoreState, WarsawSignalCode } from '../domain/types';
import {
  DWARF_LENS_Y, MAIN_LENS_Y, SEMAPHORE_OFF_INTENSITY, SEMAPHORE_ON_INTENSITY,
  createSemaphoreAssets, createSemaphoreLensMaterial, getWarsawHaloHex, type ISemaphoreSharedAssets,
} from './semaphoreAssets';
import { createDesignationPlateTexture } from './textures/semaphorePlateTextures';

const _targetHaloColor = new THREE.Color();

export interface ISemaphoreRig {
  sync(signals: readonly ISemaphoreState[], playerPosM?: number, dtSec?: number): void;
  dispose(): void;
}

interface ISemaphoreVisual {
  readonly id: number;
  readonly distanceM: number;
  readonly isDwarf: boolean;
  readonly group: THREE.Group;
  readonly greenMat: THREE.MeshStandardMaterial;
  readonly redMat: THREE.MeshStandardMaterial;
  readonly amberMat: THREE.MeshStandardMaterial;
  readonly whiteSzMat?: THREE.MeshStandardMaterial;
  readonly whiteTopMat?: THREE.MeshStandardMaterial;
  readonly whiteBotMat?: THREE.MeshStandardMaterial;
  readonly stripMesh?: THREE.Mesh;
  readonly haloSprite: THREE.Sprite;
  readonly haloMat: THREE.SpriteMaterial;
  targetRed: number;
  targetGreen: number;
  targetAmber: number;
  targetWhiteSz: number;
  targetWhiteTop: number;
  targetWhiteBot: number;
  targetHaloY: number;
  targetHaloHex: number;
  lastCode: WarsawSignalCode | null;
  visible: boolean;
}

function resolveCodeFallback(sig: ISemaphoreState): WarsawSignalCode {
  if (sig.code) return sig.code;
  return sig.aspect === 'red' ? 'S1' : sig.aspect === 'yellow' ? 'S5' : 'S2';
}

export function buildTunnelSemaphores(scene: THREE.Scene, alignment: TrackAlignment, initialSignals: readonly ISemaphoreState[]): ISemaphoreRig {
  const root = new THREE.Group();
  root.name = 'TunnelSemaphoresGroup';
  scene.add(root);
  const assets = createSemaphoreAssets();
  const visuals = initialSignals.map((sig) => createSingleSemaphore(root, alignment, sig, assets));
  const clockState = { elapsedSec: 0 };
  const rig: ISemaphoreRig = {
    sync: (signals, playerPosM, dtSec = 0.016) => syncSemaphoreVisuals(visuals, signals, playerPosM, dtSec, clockState, assets),
    dispose: () => { scene.remove(root); assets.disposables.forEach((d) => d.dispose()); },
  };
  rig.sync(initialSignals, 0, 1.0);
  return rig;
}

function createSingleSemaphore(root: THREE.Group, alignment: TrackAlignment, sig: ISemaphoreState, assets: ISemaphoreSharedAssets): ISemaphoreVisual {
  const group = new THREE.Group();
  const isDwarf = sig.kind === 'dwarf_shunt';
  const lateralX = isDwarf ? 1.88 : sig.kind === 'mast' ? 2.02 : 2.16;
  const pt = alignment.toWorldPoint(sig.distanceM, lateralX, 0, false);
  group.position.set(pt.x, pt.y, pt.z);
  group.rotation.set(0, alignment.sample(sig.distanceM).yaw, 0);
  const plateTex = createDesignationPlateTexture(sig.designation ?? `S${sig.id * 2}`, isDwarf);
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.45, metalness: 0.1 });
  assets.disposables.push(plateTex, plateMat);
  return isDwarf ? buildDwarfVisual(root, group, sig, assets, plateMat) : buildMainVisual(root, group, sig, assets, plateMat);
}

function addLensesWithVisors(
  group: THREE.Group, assets: ISemaphoreSharedAssets, isDwarf: boolean,
  specs: readonly { readonly y: number; readonly mat: THREE.MeshStandardMaterial }[],
): void {
  const lensGeo = isDwarf ? assets.geos.dwarfLensGeo : assets.geos.lensGeo;
  const visorGeo = isDwarf ? assets.geos.dwarfVisorGeo : assets.geos.visorGeo;
  for (const { y, mat } of specs) {
    const lens = new THREE.Mesh(lensGeo, mat);
    lens.position.set(0, y, isDwarf ? 0.17 : 0.18);
    const visor = new THREE.Mesh(visorGeo, assets.mats.headMat);
    visor.rotation.x = Math.PI / 2;
    visor.position.set(0, y + (isDwarf ? 0.015 : 0.02), isDwarf ? 0.24 : 0.28);
    group.add(lens, visor);
  }
}

function buildDwarfVisual(
  root: THREE.Group, group: THREE.Group, sig: ISemaphoreState, assets: ISemaphoreSharedAssets, plateMat: THREE.MeshStandardMaterial,
): ISemaphoreVisual {
  const base = new THREE.Mesh(assets.geos.baseGeo, assets.mats.postMat);
  base.position.y = 0.07;
  const body = new THREE.Mesh(assets.geos.dwarfBodyGeo, assets.mats.headMat);
  body.position.set(0, 0.56, 0);
  const whiteTopMat = createSemaphoreLensMaterial(0xf8fafc);
  const whiteBotMat = createSemaphoreLensMaterial(0xf8fafc);
  const redMat = createSemaphoreLensMaterial(0x2563eb);
  const greenMat = createSemaphoreLensMaterial(0x10f59d);
  const amberMat = createSemaphoreLensMaterial(0xffb020);
  const haloMat = new THREE.SpriteMaterial({ map: assets.mats.glowTex, color: 0xf8fafc, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  assets.disposables.push(whiteTopMat, whiteBotMat, redMat, greenMat, amberMat, haloMat);
  addLensesWithVisors(group, assets, true, [{ y: DWARF_LENS_Y.upper, mat: whiteTopMat }, { y: DWARF_LENS_Y.lower, mat: whiteBotMat }]);
  const plate = new THREE.Mesh(assets.geos.plateGeo, plateMat);
  plate.scale.set(0.68, 0.68, 1);
  plate.position.set(0, 0.2, 0.175);
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.position.set(0, DWARF_LENS_Y.upper, 0.28);
  group.add(base, body, plate, haloSprite);
  root.add(group);
  return {
    id: sig.id, distanceM: sig.distanceM, isDwarf: true, group, greenMat, redMat, amberMat,
    whiteTopMat, whiteBotMat, haloSprite, haloMat,
    targetRed: SEMAPHORE_OFF_INTENSITY, targetGreen: SEMAPHORE_OFF_INTENSITY, targetAmber: SEMAPHORE_OFF_INTENSITY,
    targetWhiteSz: SEMAPHORE_OFF_INTENSITY, targetWhiteTop: SEMAPHORE_ON_INTENSITY, targetWhiteBot: SEMAPHORE_OFF_INTENSITY,
    targetHaloY: DWARF_LENS_Y.upper, targetHaloHex: 0x3b82f6, lastCode: null, visible: true,
  };
}

function attachMainStructure(group: THREE.Group, sig: ISemaphoreState, assets: ISemaphoreSharedAssets, plateMat: THREE.MeshStandardMaterial): THREE.Mesh {
  const isMast = sig.kind === 'mast';
  if (isMast) {
    const base = new THREE.Mesh(assets.geos.baseGeo, assets.mats.postMat);
    base.position.y = 0.07;
    const post = new THREE.Mesh(assets.geos.postGeo, assets.mats.postMat);
    post.position.y = 1.56;
    const mastStripe = new THREE.Mesh(assets.geos.mastStripeGeo, assets.mats.mastStripeMat);
    mastStripe.position.set(0, 1.15, 0);
    group.add(base, post, mastStripe);
  } else {
    const upperBracket = new THREE.Mesh(assets.geos.tunnelBracketGeo, assets.mats.postMat);
    upperBracket.position.set(0.39, 3.3, -0.1);
    const lowerBracket = new THREE.Mesh(assets.geos.tunnelBracketGeo, assets.mats.postMat);
    lowerBracket.position.set(0.39, 2.58, -0.1);
    const flange = new THREE.Mesh(assets.geos.wallFlangeGeo, assets.mats.postMat);
    flange.position.set(0.74, 2.94, -0.1);
    group.add(upperBracket, lowerBracket, flange);
  }
  const head = new THREE.Mesh(assets.geos.headGeo, assets.mats.headMat);
  head.position.set(0, 2.94, 0);
  const hood = new THREE.Mesh(assets.geos.topHoodGeo, assets.mats.headMat);
  hood.position.set(0, 3.72, 0.08);
  const plate = new THREE.Mesh(assets.geos.plateGeo, plateMat);
  plate.position.set(0, isMast ? 1.88 : 2.02, 0.175);
  const stripBox = new THREE.Mesh(assets.geos.stripBoxGeo, assets.mats.headMat);
  stripBox.position.set(0, isMast ? 2.02 : 1.72, 0.04);
  const stripMesh = new THREE.Mesh(assets.geos.stripFaceGeo, assets.mats.strip40Mat);
  stripMesh.position.set(0, isMast ? 2.02 : 1.72, 0.16);
  stripBox.visible = false;
  stripMesh.visible = false;
  stripMesh.userData.box = stripBox;
  group.add(head, hood, plate, stripBox, stripMesh);
  return stripMesh;
}

const MAIN_SZ_LENS_Y = 2.26;

function buildMainVisual(
  root: THREE.Group, group: THREE.Group, sig: ISemaphoreState, assets: ISemaphoreSharedAssets, plateMat: THREE.MeshStandardMaterial,
): ISemaphoreVisual {
  const stripMesh = attachMainStructure(group, sig, assets, plateMat);
  const greenMat = createSemaphoreLensMaterial(0x10f59d);
  const redMat = createSemaphoreLensMaterial(0xff3b3b);
  const amberMat = createSemaphoreLensMaterial(0xffb020);
  const whiteSzMat = createSemaphoreLensMaterial(0xf8fafc);
  const haloMat = new THREE.SpriteMaterial({ map: assets.mats.glowTex, color: 0x10f59d, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  assets.disposables.push(greenMat, redMat, amberMat, whiteSzMat, haloMat);
  addLensesWithVisors(group, assets, false, [
    { y: MAIN_LENS_Y.greenTop, mat: greenMat }, { y: MAIN_LENS_Y.redMid, mat: redMat }, { y: MAIN_LENS_Y.amberLower, mat: amberMat },
  ]);
  const szLens = new THREE.Mesh(assets.geos.dwarfLensGeo, whiteSzMat);
  szLens.position.set(0, MAIN_SZ_LENS_Y, 0.18);
  const szVisor = new THREE.Mesh(assets.geos.dwarfVisorGeo, assets.mats.headMat);
  szVisor.rotation.x = Math.PI / 2;
  szVisor.position.set(0, MAIN_SZ_LENS_Y + 0.015, 0.245);
  group.add(szLens, szVisor);
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.position.set(0, MAIN_LENS_Y.greenTop, 0.32);
  group.add(haloSprite);
  root.add(group);
  return {
    id: sig.id, distanceM: sig.distanceM, isDwarf: false, group, greenMat, redMat, amberMat,
    whiteSzMat, stripMesh, haloSprite, haloMat,
    targetRed: SEMAPHORE_OFF_INTENSITY, targetGreen: SEMAPHORE_ON_INTENSITY, targetAmber: SEMAPHORE_OFF_INTENSITY,
    targetWhiteSz: SEMAPHORE_OFF_INTENSITY, targetWhiteTop: SEMAPHORE_OFF_INTENSITY, targetWhiteBot: SEMAPHORE_OFF_INTENSITY,
    targetHaloY: MAIN_LENS_Y.greenTop, targetHaloHex: 0x10f59d, lastCode: null, visible: true,
  };
}

function setCodeTargets(vis: ISemaphoreVisual, code: WarsawSignalCode, assets: ISemaphoreSharedAssets, immediate: boolean): void {
  if (vis.isDwarf && vis.whiteTopMat && vis.whiteBotMat) {
    const ms2 = code === 'Ms2';
    vis.whiteTopMat.emissive.setHex(ms2 ? 0xf8fafc : 0x2563eb);
    vis.targetWhiteTop = SEMAPHORE_ON_INTENSITY;
    vis.targetWhiteBot = ms2 ? SEMAPHORE_ON_INTENSITY : SEMAPHORE_OFF_INTENSITY;
    vis.targetHaloHex = ms2 ? 0xf8fafc : 0x3b82f6;
    if (immediate) {
      vis.whiteTopMat.emissiveIntensity = vis.targetWhiteTop;
      vis.whiteBotMat.emissiveIntensity = vis.targetWhiteBot;
      vis.haloMat.color.setHex(vis.targetHaloHex);
    }
    return;
  }
  vis.targetRed = code === 'S1' || code === 'Sz' ? SEMAPHORE_ON_INTENSITY : SEMAPHORE_OFF_INTENSITY;
  vis.targetGreen = code === 'S2' || code === 'S10' || code === 'S13' ? SEMAPHORE_ON_INTENSITY : SEMAPHORE_OFF_INTENSITY;
  vis.targetAmber = code === 'S5' || code === 'S10' || code === 'S13' ? SEMAPHORE_ON_INTENSITY : SEMAPHORE_OFF_INTENSITY;
  vis.targetWhiteSz = code === 'Sz' ? SEMAPHORE_ON_INTENSITY : SEMAPHORE_OFF_INTENSITY;
  if (vis.stripMesh) {
    const show = code === 'S10' || code === 'S13';
    vis.stripMesh.visible = show;
    const box = vis.stripMesh.userData.box as THREE.Mesh | undefined;
    if (box) box.visible = show;
    if (show) vis.stripMesh.material = code === 'S13' ? assets.mats.strip20Mat : assets.mats.strip40Mat;
  }
  vis.targetHaloY = code === 'Sz' ? MAIN_SZ_LENS_Y : code === 'S1' ? MAIN_LENS_Y.redMid : code === 'S5' ? MAIN_LENS_Y.amberLower : MAIN_LENS_Y.greenTop;
  vis.targetHaloHex = getWarsawHaloHex(code);
  if (immediate) {
    vis.redMat.emissiveIntensity = vis.targetRed;
    vis.greenMat.emissiveIntensity = vis.targetGreen;
    vis.amberMat.emissiveIntensity = vis.targetAmber;
    if (vis.whiteSzMat) vis.whiteSzMat.emissiveIntensity = vis.targetWhiteSz;
    vis.haloSprite.position.y = vis.targetHaloY;
    vis.haloMat.color.setHex(vis.targetHaloHex);
  }
}

function stepVisualLights(vis: ISemaphoreVisual, dtSec: number, szPulseOn: boolean): void {
  if (vis.isDwarf && vis.whiteTopMat && vis.whiteBotMat) {
    vis.whiteTopMat.emissiveIntensity = stepSemaphoreLensIntensity(vis.whiteTopMat.emissiveIntensity, vis.targetWhiteTop, dtSec);
    vis.whiteBotMat.emissiveIntensity = stepSemaphoreLensIntensity(vis.whiteBotMat.emissiveIntensity, vis.targetWhiteBot, dtSec);
  } else {
    vis.redMat.emissiveIntensity = stepSemaphoreLensIntensity(vis.redMat.emissiveIntensity, vis.targetRed, dtSec);
    vis.greenMat.emissiveIntensity = stepSemaphoreLensIntensity(vis.greenMat.emissiveIntensity, vis.targetGreen, dtSec);
    vis.amberMat.emissiveIntensity = stepSemaphoreLensIntensity(vis.amberMat.emissiveIntensity, vis.targetAmber, dtSec);
    if (vis.whiteSzMat) {
      const szGoal = vis.lastCode === 'Sz' ? (szPulseOn ? SEMAPHORE_ON_INTENSITY : SEMAPHORE_OFF_INTENSITY) : vis.targetWhiteSz;
      vis.whiteSzMat.emissiveIntensity = stepSemaphoreLensIntensity(vis.whiteSzMat.emissiveIntensity, szGoal, dtSec);
    }
  }
  const colorAlpha = 1 - Math.exp(-11 * Math.max(0.001, Math.min(dtSec, 0.1)));
  _targetHaloColor.setHex(vis.targetHaloHex);
  vis.haloMat.color.lerp(_targetHaloColor, colorAlpha);
  vis.haloSprite.position.y = THREE.MathUtils.damp(vis.haloSprite.position.y, vis.targetHaloY, 12, dtSec);
}

function syncSemaphoreVisuals(
  visuals: readonly ISemaphoreVisual[],
  signals: readonly ISemaphoreState[],
  playerPosM: number | undefined,
  dtSec: number,
  clockState: { elapsedSec: number },
  assets: ISemaphoreSharedAssets,
): void {
  const safeDt = Math.max(0.001, Math.min(dtSec, 0.1));
  clockState.elapsedSec += safeDt;
  const szPulseOn = Math.sin(clockState.elapsedSec * 8.0) > 0;
  for (let i = 0; i < visuals.length; i += 1) {
    const vis = visuals[i];
    if (playerPosM !== undefined && !updateVisualVisibility(vis, playerPosM)) continue;
    const sig = signals[i];
    if (sig) {
      const code = resolveCodeFallback(sig);
      if (vis.lastCode !== code) {
        const isFirstInit = vis.lastCode === null;
        vis.lastCode = code;
        setCodeTargets(vis, code, assets, isFirstInit);
      }
      stepVisualLights(vis, safeDt, szPulseOn);
    }
    if (playerPosM !== undefined) {
      const distAhead = vis.distanceM - playerPosM;
      const glare = computeLensGlareIntensity(Math.max(0, distAhead), 0, distAhead > 1.5);
      const szPulseOpacity = !vis.isDwarf && vis.lastCode === 'Sz' ? (szPulseOn ? 1.0 : 0.25) : 1.0;
      vis.haloMat.opacity = glare.opacity * (vis.isDwarf ? 0.72 : 0.92) * szPulseOpacity;
      const s = vis.isDwarf ? 0.75 : 1.0;
      vis.haloSprite.scale.set(glare.scaleM * 1.15 * s, glare.scaleM * 0.85 * s, 1);
    }
  }
}

function updateVisualVisibility(vis: ISemaphoreVisual, playerPosM: number): boolean {
  const nextVis = isWithinCullingRange(vis.distanceM, playerPosM, ACTIVE_SCENE_CULL_RANGE_M);
  if (vis.visible !== nextVis) { vis.visible = nextVis; vis.group.visible = nextVis; }
  return nextVis;
}

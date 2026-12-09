import * as THREE from 'three';
import { computeLensGlareIntensity } from '../domain/graphicsCalibration';
import { ACTIVE_SCENE_CULL_RANGE_M, isWithinCullingRange } from '../domain/routeVariant';
import type { TrackAlignment } from '../domain/trackAlignment';
import type { ISemaphoreState, WarsawSignalCode } from '../domain/types';
import {
  DWARF_LENS_Y, MAIN_LENS_Y, SEMAPHORE_OFF_INTENSITY, SEMAPHORE_ON_INTENSITY,
  createSemaphoreAssets, createSemaphoreLensMaterial, getWarsawHaloHex, type ISemaphoreSharedAssets,
} from './semaphoreAssets';
import { createDesignationPlateTexture } from './textures/semaphorePlateTextures';

export interface ISemaphoreRig {
  sync(signals: readonly ISemaphoreState[], playerPosM?: number): void;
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
  const rig: ISemaphoreRig = {
    sync: (signals, playerPosM) => syncSemaphoreVisuals(visuals, signals, playerPosM, assets),
    dispose: () => { scene.remove(root); assets.disposables.forEach((d) => d.dispose()); },
  };
  rig.sync(initialSignals, 0);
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
  return { id: sig.id, distanceM: sig.distanceM, isDwarf: true, group, greenMat, redMat, amberMat, whiteTopMat, whiteBotMat, haloSprite, haloMat, lastCode: null, visible: true };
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
  return { id: sig.id, distanceM: sig.distanceM, isDwarf: false, group, greenMat, redMat, amberMat, whiteSzMat, stripMesh, haloSprite, haloMat, lastCode: null, visible: true };
}

function applyCodeVisuals(vis: ISemaphoreVisual, code: WarsawSignalCode, assets: ISemaphoreSharedAssets): void {
  if (vis.isDwarf && vis.whiteTopMat && vis.whiteBotMat) {
    const ms2 = code === 'Ms2';
    vis.whiteTopMat.emissive.setHex(ms2 ? 0xf8fafc : 0x2563eb);
    vis.whiteTopMat.emissiveIntensity = SEMAPHORE_ON_INTENSITY;
    vis.whiteBotMat.emissiveIntensity = ms2 ? SEMAPHORE_ON_INTENSITY : SEMAPHORE_OFF_INTENSITY;
    vis.haloMat.color.setHex(ms2 ? 0xf8fafc : 0x3b82f6);
    return;
  }
  vis.redMat.emissiveIntensity = code === 'S1' || code === 'Sz' ? SEMAPHORE_ON_INTENSITY : SEMAPHORE_OFF_INTENSITY;
  vis.greenMat.emissiveIntensity = code === 'S2' || code === 'S10' || code === 'S13' ? SEMAPHORE_ON_INTENSITY : SEMAPHORE_OFF_INTENSITY;
  vis.amberMat.emissiveIntensity = code === 'S5' || code === 'S10' || code === 'S13' ? SEMAPHORE_ON_INTENSITY : SEMAPHORE_OFF_INTENSITY;
  if (vis.whiteSzMat) vis.whiteSzMat.emissiveIntensity = code === 'Sz' ? SEMAPHORE_ON_INTENSITY : SEMAPHORE_OFF_INTENSITY;
  if (vis.stripMesh) {
    const show = code === 'S10' || code === 'S13';
    vis.stripMesh.visible = show;
    const box = vis.stripMesh.userData.box as THREE.Mesh | undefined;
    if (box) box.visible = show;
    if (show) vis.stripMesh.material = code === 'S13' ? assets.mats.strip20Mat : assets.mats.strip40Mat;
  }
  vis.haloSprite.position.y = code === 'Sz' ? MAIN_SZ_LENS_Y : code === 'S1' ? MAIN_LENS_Y.redMid : code === 'S5' ? MAIN_LENS_Y.amberLower : MAIN_LENS_Y.greenTop;
  vis.haloMat.color.setHex(getWarsawHaloHex(code));
}

function syncSemaphoreVisuals(visuals: readonly ISemaphoreVisual[], signals: readonly ISemaphoreState[], playerPosM: number | undefined, assets: ISemaphoreSharedAssets): void {
  const szPulseOn = Math.sin(performance.now() * 0.008) > 0;
  for (let i = 0; i < visuals.length; i += 1) {
    const vis = visuals[i];
    if (playerPosM !== undefined && !updateVisualVisibility(vis, playerPosM)) continue;
    const sig = signals[i];
    if (sig) {
      const code = resolveCodeFallback(sig);
      if (vis.lastCode !== code) { vis.lastCode = code; applyCodeVisuals(vis, code, assets); }
      if (!vis.isDwarf && code === 'Sz' && vis.whiteSzMat) {
        vis.whiteSzMat.emissiveIntensity = szPulseOn ? SEMAPHORE_ON_INTENSITY : SEMAPHORE_OFF_INTENSITY;
      }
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

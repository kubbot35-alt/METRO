import * as THREE from 'three';
import type { IPbrTextureSet } from './proceduralTextures';
import type { IStationFurnitureMaterials } from './stationFurnitureBuilder';
import type { IHallMaterials } from './stationHallBuilder';

export interface ISharedStationMats extends IHallMaterials, IStationFurnitureMaterials {}

export function createSharedStationMaterials(
  platformPbr: IPbrTextureSet,
  tactilePbr: IPbrTextureSet,
  stopTex: THREE.CanvasTexture,
  clockTexPlayer: THREE.CanvasTexture,
  clockTexOpp: THREE.CanvasTexture,
  liveClockTex: THREE.CanvasTexture,
  exitSignTex: THREE.CanvasTexture,
): ISharedStationMats {
  return {
    ...createStructureAndLightingMaterials(platformPbr, stopTex),
    ...createFurnitureAndClockMaterials(tactilePbr, clockTexPlayer, clockTexOpp, liveClockTex, exitSignTex),
  };
}

function createStructureAndLightingMaterials(platformPbr: IPbrTextureSet, stopTex: THREE.CanvasTexture) {
  return {
    platform: new THREE.MeshPhysicalMaterial({
      map: platformPbr.map,
      normalMap: platformPbr.normalMap ?? null,
      normalScale: new THREE.Vector2(0.48, 0.48),
      roughnessMap: platformPbr.roughnessMap,
      roughness: 0.64,
      metalness: 0.06,
      clearcoat: 0.08,
      clearcoatRoughness: 0.56,
      envMapIntensity: 0.28,
    }),
    ceiling: new THREE.MeshStandardMaterial({
      color: 0x475569,
      emissive: 0x1e293b,
      emissiveIntensity: 0.16,
      roughness: 0.68,
      metalness: 0.26,
      side: THREE.DoubleSide,
    }),
    column: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.82 }),
    portalConcrete: new THREE.MeshStandardMaterial({ color: 0x26303d, roughness: 0.84, metalness: 0.12, side: THREE.DoubleSide }),
    lightStrip: new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe2e8f0, emissiveIntensity: 0.46, roughness: 0.22 }),
    emergencyLamp: new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.48, roughness: 0.25 }),
    yellowBeacon: new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.52, roughness: 0.22 }),
    yellowBeaconHalo: new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    stopStrip: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x94a3b8, emissiveIntensity: 0.1, roughness: 0.72, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    stopBoard: new THREE.MeshStandardMaterial({ map: stopTex, emissiveMap: stopTex, emissive: 0xffffff, emissiveIntensity: 0.44, roughness: 0.28, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
  };
}

function createFurnitureAndClockMaterials(
  tactilePbr: IPbrTextureSet,
  clockTexPlayer: THREE.CanvasTexture,
  clockTexOpp: THREE.CanvasTexture,
  liveClockTex: THREE.CanvasTexture,
  exitSignTex: THREE.CanvasTexture,
) {
  return {
    benchWood: new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7, metalness: 0.06 }),
    benchMetal: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.28, metalness: 0.82 }),
    safetyYellow: new THREE.MeshStandardMaterial({
      map: tactilePbr.map,
      normalMap: tactilePbr.normalMap ?? null,
      normalScale: new THREE.Vector2(1.1, 1.1),
      bumpMap: tactilePbr.normalMap ? null : tactilePbr.bumpMap,
      bumpScale: 0.032,
      roughnessMap: tactilePbr.roughnessMap,
      emissive: 0xca8a04,
      emissiveIntensity: 0.12,
      roughness: 0.68,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    binBody: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.72 }),
    binRim: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.88 }),
    clockFrame: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.34, metalness: 0.68 }),
    clockScreenPlayer: new THREE.MeshStandardMaterial({ map: clockTexPlayer, emissiveMap: clockTexPlayer, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    clockScreenOpposite: new THREE.MeshStandardMaterial({ map: clockTexOpp, emissiveMap: clockTexOpp, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    liveDigitalClock: new THREE.MeshStandardMaterial({ map: liveClockTex, emissiveMap: liveClockTex, emissive: 0xffffff, emissiveIntensity: 0.52, roughness: 0.28, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    escalatorMetal: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.28, metalness: 0.84 }),
    escalatorStep: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.64 }),
    escalatorGlass: new THREE.MeshPhysicalMaterial({ color: 0x93c5fd, roughness: 0.1, metalness: 0.08, clearcoat: 0.2, clearcoatRoughness: 0.12, envMapIntensity: 0.25, transparent: true, opacity: 0.24 }),
    handrailBlack: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.46, metalness: 0.18 }),
    exitGlow: new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.52, roughness: 0.25 }),
    exitSign: new THREE.MeshStandardMaterial({ map: exitSignTex, emissiveMap: exitSignTex, emissive: 0xffffff, emissiveIntensity: 0.48, roughness: 0.28, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
  };
}

export function applyStationNightLighting(
  active: boolean, sharedMats: ISharedStationMats, accentGlowMats: readonly THREE.MeshStandardMaterial[],
  signMats: readonly THREE.MeshStandardMaterial[], nightGroups: readonly THREE.Group[],
): void {
  sharedMats.ceiling.emissiveIntensity = active ? 0.02 : 0.16;
  sharedMats.lightStrip.color.setHex(active ? 0x1e293b : 0xf8fafc);
  sharedMats.lightStrip.emissive.setHex(active ? 0x0f172a : 0xe2e8f0);
  sharedMats.lightStrip.emissiveIntensity = active ? 0.04 : 0.46;
  sharedMats.clockScreenPlayer.emissiveIntensity = active ? 0.12 : 0.45;
  sharedMats.clockScreenOpposite.emissiveIntensity = active ? 0.12 : 0.45;
  sharedMats.liveDigitalClock.emissiveIntensity = active ? 0.35 : 0.52;
  sharedMats.stopStrip.emissiveIntensity = active ? 0.04 : 0.1;
  sharedMats.stopBoard.emissiveIntensity = active ? 0.32 : 0.44;
  sharedMats.exitSign.emissiveIntensity = active ? 0.32 : 0.48;
  accentGlowMats.forEach((m) => { m.emissiveIntensity = active ? 0.12 : 0.52; });
  signMats.forEach((m) => { m.emissiveIntensity = active ? 0.18 : 0.45; });
  nightGroups.forEach((ng) => { ng.visible = active; });
}

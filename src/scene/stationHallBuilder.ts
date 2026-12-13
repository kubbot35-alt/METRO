import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { IStationSpec, PlatformLayout } from '../domain/types';
import {
  addIslandPlatformAndPortals,
  addSidePlatformsAndPortals,
  buildNightServiceFixtures,
  ISLAND_HALL_LEFT_WALL_X,
  ISLAND_HALL_RIGHT_WALL_X,
  ISLAND_PLATFORM_CENTER_X,
  ISLAND_PLATFORM_WIDTH,
  SIDE_HALL_LEFT_WALL_X,
  SIDE_HALL_RIGHT_WALL_X,
  SIDE_LEFT_PLATFORM_CENTER_X,
  SIDE_PLATFORM_WIDTH,
  SIDE_RIGHT_PLATFORM_CENTER_X,
  type IHallMaterials,
  type IIslandPlatformCutout,
} from './stationHallPortals';

export {
  ISLAND_HALL_LEFT_WALL_X,
  ISLAND_HALL_RIGHT_WALL_X,
  ISLAND_PLATFORM_CENTER_X,
  ISLAND_PLATFORM_WIDTH,
  SIDE_HALL_LEFT_WALL_X,
  SIDE_HALL_RIGHT_WALL_X,
  SIDE_LEFT_PLATFORM_CENTER_X,
  SIDE_PLATFORM_WIDTH,
  SIDE_RIGHT_PLATFORM_CENTER_X,
  type IHallMaterials,
  type IIslandPlatformCutout,
};

export function buildStationHallShell(
  group: THREE.Group,
  station: IStationSpec,
  layout: PlatformLayout,
  centerZ: number,
  hallLength: number,
  wallMat: THREE.MeshStandardMaterial,
  accentGlowMat: THREE.MeshStandardMaterial,
  signMat: THREE.MeshStandardMaterial,
  mats: IHallMaterials,
  disposables: Array<{ dispose(): void }>,
  ceilingElevationBonusM = 0,
  islandCutout?: IIslandPlatformCutout,
): THREE.Group {
  const leftWallX = layout === 'island' ? ISLAND_HALL_LEFT_WALL_X : SIDE_HALL_LEFT_WALL_X;
  const rightWallX = layout === 'island' ? ISLAND_HALL_RIGHT_WALL_X : SIDE_HALL_RIGHT_WALL_X;
  wallMat.side = THREE.DoubleSide;
  addHallWallsAndLights(group, layout, leftWallX, rightWallX, centerZ, hallLength, wallMat, accentGlowMat, mats, disposables, ceilingElevationBonusM);
  if (layout === 'island') addIslandPlatformAndPortals(group, station, centerZ, hallLength, mats, disposables, ceilingElevationBonusM, islandCutout);
  else addSidePlatformsAndPortals(group, station, centerZ, hallLength, mats, disposables, ceilingElevationBonusM);
  addStopZoneVisuals(group, station, layout, mats, disposables);
  addStationWallSigns(group, station, leftWallX, rightWallX, layout, signMat, disposables);
  const nightGroup = buildNightServiceFixtures(layout, centerZ, mats, disposables);
  nightGroup.visible = false;
  group.add(nightGroup);
  return nightGroup;
}

function addHallWallsAndLights(
  group: THREE.Group, layout: PlatformLayout, leftWallX: number, rightWallX: number, centerZ: number, hallLength: number,
  wallMat: THREE.MeshStandardMaterial, accentGlowMat: THREE.MeshStandardMaterial, mats: IHallMaterials, disposables: Array<{ dispose(): void }>,
  heightBonusM = 0,
): void {
  const fullWidth = rightWallX - leftWallX + 0.8;
  const midX = (leftWallX + rightWallX) * 0.5;
  const lowCeilY = 5.58 + heightBonusM;
  const highCeilY = 9.35 + heightBonusM;
  const wallH = highCeilY + 0.25;
  const centralHalfZ = 41.0;
  const atriumSpanLen = hallLength * 0.5 - centralHalfZ + 0.6;
  const wallGeo = new THREE.BoxGeometry(0.42, wallH, hallLength + 1.2);
  const centralCeilGeo = new THREE.BoxGeometry(fullWidth, 0.42, centralHalfZ * 2);
  const atriumCeilGeo = new THREE.BoxGeometry(fullWidth, 0.42, atriumSpanLen);
  const fasciaH = highCeilY - lowCeilY + 0.2;
  const fasciaGeo = new THREE.BoxGeometry(fullWidth, fasciaH, 0.38);
  const glowBandGeo = new THREE.BoxGeometry(0.08, 0.16, hallLength - 4);
  disposables.push(wallGeo, centralCeilGeo, atriumCeilGeo, fasciaGeo, glowBandGeo);
  const leftWall = new THREE.Mesh(wallGeo, wallMat); leftWall.position.set(leftWallX, wallH * 0.5, centerZ);
  const rightWall = new THREE.Mesh(wallGeo, wallMat); rightWall.position.set(rightWallX, wallH * 0.5, centerZ);
  const centralCeiling = new THREE.Mesh(centralCeilGeo, mats.ceiling); centralCeiling.position.set(midX, lowCeilY, centerZ);
  const northAtriumCeil = new THREE.Mesh(atriumCeilGeo, mats.ceiling);
  northAtriumCeil.position.set(midX, highCeilY, centerZ - centralHalfZ - atriumSpanLen * 0.5 + 0.2);
  const southAtriumCeil = new THREE.Mesh(atriumCeilGeo, mats.ceiling);
  southAtriumCeil.position.set(midX, highCeilY, centerZ + centralHalfZ + atriumSpanLen * 0.5 - 0.2);
  const fasciaY = lowCeilY + fasciaH * 0.5;
  const northFascia = new THREE.Mesh(fasciaGeo, wallMat); northFascia.position.set(midX, fasciaY, centerZ - centralHalfZ);
  const southFascia = new THREE.Mesh(fasciaGeo, wallMat); southFascia.position.set(midX, fasciaY, centerZ + centralHalfZ);
  const leftGlow = new THREE.Mesh(glowBandGeo, accentGlowMat); leftGlow.position.set(leftWallX + 0.25, 4.1, centerZ);
  const rightGlow = new THREE.Mesh(glowBandGeo, accentGlowMat); rightGlow.position.set(rightWallX - 0.25, 4.1, centerZ);
  group.add(leftWall, rightWall, centralCeiling, northAtriumCeil, southAtriumCeil, northFascia, southFascia, leftGlow, rightGlow);
  addHallCeilingLightStrips(group, layout, centerZ, centralHalfZ * 2 - 2, atriumSpanLen - 4, mats.lightStrip, disposables, heightBonusM);
}

function addHallCeilingLightStrips(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, centralLen: number, atriumLen: number,
  lightStripMat: THREE.MeshStandardMaterial, disposables: Array<{ dispose(): void }>, heightBonusM = 0,
): void {
  const stripGeo = new THREE.BoxGeometry(0.48, 0.1, centralLen);
  const highStripGeo = new THREE.BoxGeometry(0.48, 0.1, Math.max(8, atriumLen));
  disposables.push(stripGeo, highStripGeo);
  const xs = layout === 'island' ? [-9.8, -4.9, 0.0] : [-8.4, -2.2, 4.0];
  xs.forEach((lx) => {
    const strip = new THREE.Mesh(stripGeo, lightStripMat);
    strip.position.set(lx, 5.32 + heightBonusM, centerZ);
    const northHigh = new THREE.Mesh(highStripGeo, lightStripMat);
    northHigh.position.set(lx, 9.1 + heightBonusM, centerZ - 57.5);
    const southHigh = new THREE.Mesh(highStripGeo, lightStripMat);
    southHigh.position.set(lx, 9.1 + heightBonusM, centerZ + 57.5);
    group.add(strip, northHigh, southHigh);
  });
}

function addStopZoneVisuals(
  group: THREE.Group,
  station: IStationSpec,
  layout: PlatformLayout,
  mats: IHallMaterials,
  disposables: Array<{ dispose(): void }>,
): void {
  const sideSign = layout === 'island' ? -1 : 1;
  const stopStripGeo = new THREE.BoxGeometry(0.32, 0.014, 1.6);
  const stopStrip = new THREE.Mesh(stopStripGeo, mats.stopStrip);
  stopStrip.position.set(sideSign * 1.98, 1.092, -station.distanceM);
  const trackBeaconGeo = new THREE.BoxGeometry(1.4, 0.022, 0.42);
  const trackBeacon = new THREE.Mesh(trackBeaconGeo, mats.stopStrip);
  trackBeacon.position.set(0, 0.085, -station.distanceM);
  group.add(stopStrip, trackBeacon);
  disposables.push(stopStripGeo, trackBeaconGeo);
  addW4StoppingMarkerBoard(group, sideSign * 2.05, -station.distanceM, mats, disposables);
}

function addW4StoppingMarkerBoard(
  group: THREE.Group,
  xPos: number,
  zPos: number,
  mats: IHallMaterials,
  disposables: Array<{ dispose(): void }>,
): void {
  const postGeo = new THREE.CylinderGeometry(0.055, 0.06, 2.55, 12);
  const frameGeo = new RoundedBoxGeometry(0.96, 1.2, 0.12, 2, 0.025);
  const faceGeo = new THREE.PlaneGeometry(0.88, 1.12);
  const hoodGeo = new RoundedBoxGeometry(0.92, 0.06, 0.22, 2, 0.015);
  const post = new THREE.Mesh(postGeo, mats.column);
  post.position.set(xPos, 2.32, zPos);
  const frame = new THREE.Mesh(frameGeo, mats.portalConcrete);
  frame.position.set(xPos, 3.02, zPos);
  const frontFace = new THREE.Mesh(faceGeo, mats.stopBoard);
  frontFace.position.set(xPos, 3.02, zPos + 0.082);
  const hoodLamp = new THREE.Mesh(hoodGeo, mats.lightStrip);
  hoodLamp.position.set(xPos, 3.65, zPos + 0.06);
  group.add(post, frame, frontFace, hoodLamp);
  disposables.push(postGeo, frameGeo, faceGeo, hoodGeo);
}

function addStationWallSigns(
  group: THREE.Group,
  station: IStationSpec,
  leftWallX: number,
  rightWallX: number,
  layout: PlatformLayout,
  signMat: THREE.MeshStandardMaterial,
  disposables: Array<{ dispose(): void }>,
): void {
  const signGeo = new RoundedBoxGeometry(4.2, 1.0, 0.14, 2, 0.025);
  disposables.push(signGeo);
  [0, 30, 60, 90, 118].forEach((offset) => {
    const rightSign = new THREE.Mesh(signGeo, signMat);
    rightSign.position.set(rightWallX - 0.28, 3.25, -station.distanceM + offset);
    rightSign.rotation.y = -Math.PI / 2;
    const leftSign = new THREE.Mesh(signGeo, signMat);
    leftSign.position.set(leftWallX + 0.28, 3.25, -station.distanceM + offset);
    leftSign.rotation.y = Math.PI / 2;
    group.add(rightSign, leftSign);
  });
  [24, 92].forEach((zOff) => {
    const overheadSign = new THREE.Mesh(signGeo, signMat);
    overheadSign.position.set(layout === 'island' ? -2.8 : 2.8, 4.45, -station.distanceM + zOff);
    group.add(overheadSign);
  });
}

import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { computeCityRhythmForClockSec, resolveDynamicSkyAtmosphere } from '../../domain/dynamicCycleSystem';
import { computeSunDirectionVector, isNightOrEveningTime, resolveSkyAtmospherePreset } from '../../domain/skyAtmosphereCatalog';
import type { TimeOfDayId, WeatherModeId } from '../../domain/types';
import type { IDepotMaterials } from './depotMaterials';

export interface IDepotSkyController {
  sync(outdoorBlend: number, timeOfDayId: TimeOfDayId, weatherMode: WeatherModeId, cameraPos: THREE.Vector3, mats: IDepotMaterials, dynamicClockSec?: number): void;
}

function buildSkyDome(root: THREE.Group, disposables: Array<{ dispose(): void }>): Sky {
  const sky = new Sky();
  sky.name = 'PhysicalPreethamSkyDome';
  sky.scale.setScalar(1800);
  sky.frustumCulled = false;
  sky.renderOrder = -2;
  root.add(sky);
  disposables.push(sky.geometry, sky.material);
  return sky;
}

function buildStarfield(root: THREE.Group, disposables: Array<{ dispose(): void }>): THREE.Points {
  const count = 180;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const r = 680;
    positions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    positions[i * 3 + 1] = Math.cos(phi) * r + 24;
    positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xe2ecff, size: 2.6, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const stars = new THREE.Points(starGeo, starMat);
  stars.name = 'DepotNightStars';
  stars.frustumCulled = false;
  root.add(stars);
  disposables.push(starGeo, starMat);
  return stars;
}

function applySkyUniforms(sky: Sky, timeOfDayId: TimeOfDayId, weatherMode: WeatherModeId, dynamicClockSec?: number): number {
  const preset = dynamicClockSec !== undefined
    ? resolveDynamicSkyAtmosphere(dynamicClockSec, weatherMode)
    : resolveSkyAtmospherePreset(timeOfDayId, weatherMode);
  const uniforms = sky.material.uniforms;
  uniforms.turbidity.value = preset.turbidity;
  uniforms.rayleigh.value = preset.rayleigh;
  uniforms.mieCoefficient.value = preset.mieCoefficient;
  uniforms.mieDirectionalG.value = preset.mieDirectionalG;
  if (uniforms.cloudCoverage) uniforms.cloudCoverage.value = preset.cloudCoverage;
  if (uniforms.cloudDensity) uniforms.cloudDensity.value = preset.cloudDensity;
  if (uniforms.showSunDisc) uniforms.showSunDisc.value = preset.showSunDisc ? 1 : 0;
  const dir = computeSunDirectionVector(preset.sunElevationDeg, preset.sunAzimuthDeg);
  (uniforms.sunPosition.value as THREE.Vector3).set(dir.x, dir.y, dir.z);
  return preset.starOpacity;
}

function applyDepotSurfaceMood(mats: IDepotMaterials, timeOfDayId: TimeOfDayId, weatherMode: WeatherModeId, dynamicClockSec?: number): void {
  const rhythm = dynamicClockSec !== undefined ? computeCityRhythmForClockSec(dynamicClockSec) : null;
  const effectiveTod = rhythm ? rhythm.derivedTimeOfDayId : timeOfDayId;
  const dark = rhythm ? rhythm.isNight : isNightOrEveningTime(effectiveTod);
  const isSunset = effectiveTod === 'sunset';
  mats.hangarWindow.emissiveIntensity = Math.min(0.58, rhythm ? 0.2 + (1 - rhythm.daylightFactor01) * 0.38 : dark ? 0.58 : isSunset ? 0.45 : weatherMode === 'clear' ? 0.24 : 0.38);
  mats.mastLamp.emissiveIntensity = Math.min(0.6, rhythm ? Math.min(0.6, rhythm.halogenFloodlightIntensity * 0.28) : dark ? 0.58 : isSunset ? 0.45 : weatherMode === 'clear' ? 0.12 : 0.32);
  mats.grass.color.setHex(weatherMode === 'snow' ? 0xe6eff8 : dark ? 0x162417 : isSunset ? 0x3b4828 : 0x36522e);
  mats.grass.roughness = weatherMode === 'snow' ? 0.78 : weatherMode === 'rain' ? 0.56 : 0.94;
  mats.concrete.color.setHex(weatherMode === 'snow' ? 0xcfdbe6 : weatherMode === 'rain' ? 0x5d6773 : 0x8d959e);
  mats.concrete.roughness = weatherMode === 'rain' ? 0.36 : weatherMode === 'snow' ? 0.68 : 0.86;
  mats.concrete.envMapIntensity = weatherMode === 'rain' ? 0.65 : 0.32;
  mats.hangarRoof.color.setHex(weatherMode === 'snow' ? 0xdbe7f3 : 0x4b5563);
  mats.portalArch.color.setHex(weatherMode === 'snow' ? 0xb7c4d0 : weatherMode === 'rain' ? 0x5c646d : 0x767d85);
  mats.foliage.color.setHex(weatherMode === 'snow' ? 0xc8d8e6 : dark ? 0x182e1e : isSunset ? 0x3a4d2c : 0x2f5a33);
}

export function createDepotSkyController(root: THREE.Group, disposables: Array<{ dispose(): void }>): IDepotSkyController {
  const sky = buildSkyDome(root, disposables);
  const stars = buildStarfield(root, disposables);
  let lastKey = '';
  return {
    sync(outdoorBlend, timeOfDayId, weatherMode, cameraPos, mats, dynamicClockSec): void {
      const visible = outdoorBlend > 0.015;
      root.visible = visible;
      if (!visible) return;
      sky.position.set(cameraPos.x, cameraPos.y, cameraPos.z);
      stars.position.set(cameraPos.x, cameraPos.y, cameraPos.z);
      const bucket = dynamicClockSec !== undefined ? Math.floor(dynamicClockSec / 90) : -1;
      const key = `${timeOfDayId}:${weatherMode}:${bucket}`;
      if (key !== lastKey) {
        lastKey = key;
        const starOpacity = applySkyUniforms(sky, timeOfDayId, weatherMode, dynamicClockSec);
        stars.visible = starOpacity > 0.02;
        (stars.material as THREE.PointsMaterial).opacity = starOpacity;
        applyDepotSurfaceMood(mats, timeOfDayId, weatherMode, dynamicClockSec);
      }
    },
  };
}

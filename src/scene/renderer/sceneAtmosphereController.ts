import * as THREE from 'three';
import { computeAdaptedExposure, computeExposureMultiplier, computeTunnelFogDensity } from '../../domain/graphicsCalibration';
import { resolveDynamicSkyAtmosphere } from '../../domain/dynamicCycleSystem';
import { computeSunDirectionVector, isNightOrEveningTime, resolveSkyAtmospherePreset } from '../../domain/skyAtmosphereCatalog';
import { getStationPlatformLayout } from '../../domain/trackGeometry';
import { computeTangentHeadlightPose } from '../../domain/tunnelNextGenOptics';
import type { ISimulationSnapshot, IStationSpec, SignalAspect, TimeOfDayId, WeatherModeId } from '../../domain/types';
import type { ICabMotionController } from '../cabMotionController';
import type { ISceneRendererContext } from './rendererContext';

const _bgColor = new THREE.Color();
const _tunnelBg = new THREE.Color(0x05070c);
const _outdoorFogColor = new THREE.Color();
const _hemiTunnelSky = new THREE.Color(0x6c88ab);
const _hemiOutdoorSky = new THREE.Color();
const _hemiTunnelGround = new THREE.Color(0x1e1812);
const _hemiOutdoorGround = new THREE.Color();
const _targetSignalColor = new THREE.Color();

export interface ISceneAtmosphereController {
  applyAtmosphere(
    ctx: ISceneRendererContext,
    outdoorBlend: number,
    timeOfDayId: TimeOfDayId,
    weatherMode: WeatherModeId,
    tunnelAmbientIntensity: number,
    tunnelFogDensity: number,
    dtSec?: number,
    highBeamOn?: boolean,
    sunVisorDown?: boolean,
    dynamicClockSec?: number,
  ): void;
  syncTimeOfDayLighting(ctx: ISceneRendererContext, snapshot: ISimulationSnapshot): void;
  updateStationLights(ctx: ISceneRendererContext, station: IStationSpec): void;
  updateSemaphoreVisuals(ctx: ISceneRendererContext, snapshot: ISimulationSnapshot, dtSec?: number): void;
  updateHeadlightPose(ctx: ISceneRendererContext, snapshot: ISimulationSnapshot, motionState: ReturnType<ICabMotionController['step']>): void;
}

function getAspectHex(aspect: SignalAspect): number {
  return aspect === 'red' ? 0xef4444 : aspect === 'yellow' ? 0xf59e0b : 0x10b981;
}

export class SceneAtmosphereController implements ISceneAtmosphereController {
  private readonly baseStationIntensity = new WeakMap<THREE.PointLight, number>();

  public applyAtmosphere(
    ctx: ISceneRendererContext,
    outdoorBlend: number,
    timeOfDayId: TimeOfDayId,
    weatherMode: WeatherModeId,
    tunnelAmbientIntensity: number,
    tunnelFogDensity: number,
    dtSec = 0,
    highBeamOn = false,
    sunVisorDown = false,
    dynamicClockSec?: number,
  ): void {
    if (!ctx.scene || !ctx.hemiLight || !ctx.sunLight) return;
    const b = Math.max(0, Math.min(1, outdoorBlend));
    const preset = dynamicClockSec !== undefined
      ? resolveDynamicSkyAtmosphere(dynamicClockSec, weatherMode)
      : resolveSkyAtmospherePreset(timeOfDayId, weatherMode);
    _outdoorFogColor.setHex(preset.outdoorFogHex);
    _bgColor.copy(_tunnelBg).lerp(_outdoorFogColor, b);
    if (ctx.scene.background instanceof THREE.Color) ctx.scene.background.copy(_bgColor);
    if (ctx.scene.fog instanceof THREE.FogExp2) {
      ctx.scene.fog.color.copy(_bgColor);
      const tunnelFog = computeTunnelFogDensity(tunnelFogDensity, ctx.settings.graphicsQuality, highBeamOn);
      ctx.scene.fog.density = THREE.MathUtils.lerp(tunnelFog, preset.outdoorFogDensity, b);
    }
    if (ctx.renderer) {
      ctx.currentExposure = computeAdaptedExposure(ctx.currentExposure, b, timeOfDayId, weatherMode, dtSec);
      const visorDim = sunVisorDown ? THREE.MathUtils.lerp(1, 0.82, b) : 1;
      const userMult = computeExposureMultiplier(ctx.settings.exposurePercent);
      ctx.renderer.toneMappingExposure = ctx.currentExposure * visorDim * userMult;
    }
    this.applyStationLightAttenuation(ctx, b);
    this.applyHemiAndSunLights(ctx, b, timeOfDayId, Math.min(0.13, Math.max(0.042, tunnelAmbientIntensity)), preset);
  }

  public syncTimeOfDayLighting(ctx: ISceneRendererContext, snapshot: ISimulationSnapshot): void {
    if (ctx.appliedTimeOfDayId === snapshot.timeOfDay.id) return;
    ctx.appliedTimeOfDayId = snapshot.timeOfDay.id;
    const tod = snapshot.timeOfDay;
    if (ctx.stationLightA) {
      this.baseStationIntensity.set(ctx.stationLightA, tod.stationLightIntensityA);
      ctx.stationLightA.color.setHex(tod.stationLightColorHex);
    }
    if (ctx.stationLightB) {
      this.baseStationIntensity.set(ctx.stationLightB, tod.stationLightIntensityB);
      ctx.stationLightB.color.setHex(tod.stationLightColorHex);
    }
    this.applyStationLightAttenuation(ctx, snapshot.trackProfile.outdoorBlend);
  }

  private applyStationLightAttenuation(ctx: ISceneRendererContext, outdoorBlend: number): void {
    const undergroundWeight = 1 - THREE.MathUtils.smoothstep(outdoorBlend, 0.35, 0.85);
    if (ctx.stationLightA) {
      const baseA = this.baseStationIntensity.get(ctx.stationLightA) ?? 24;
      ctx.stationLightA.intensity = baseA * 0.72 * undergroundWeight;
    }
    if (ctx.stationLightB) {
      const baseB = this.baseStationIntensity.get(ctx.stationLightB) ?? 16;
      ctx.stationLightB.intensity = baseB * 0.72 * undergroundWeight;
    }
  }

  public updateStationLights(ctx: ISceneRendererContext, station: IStationSpec): void {
    if (!ctx.stationLightA || !ctx.stationLightB) return;
    const centerX = getStationPlatformLayout(station) === 'island' ? -4.4 : -1.6;
    const posA = ctx.alignment.toWorldPoint(station.distanceM - 48, centerX, 4.5, false);
    const posB = ctx.alignment.toWorldPoint(station.distanceM - 8, centerX, 4.2, false);
    ctx.stationLightA.position.set(posA.x, posA.y, posA.z);
    ctx.stationLightB.position.set(posB.x, posB.y, posB.z);
  }

  public updateSemaphoreVisuals(ctx: ISceneRendererContext, snapshot: ISimulationSnapshot, dtSec = 0.016): void {
    const safeDt = Math.max(0.001, Math.min(dtSec, 0.1));
    ctx.semaphoreRig?.sync(snapshot.signals, snapshot.kinematics.positionM, safeDt);
    if (!ctx.signalLight) return;
    const next = snapshot.nextSignal;
    if (!next) {
      ctx.signalLight.intensity = THREE.MathUtils.damp(ctx.signalLight.intensity, 0, 12, safeDt);
      return;
    }
    ctx.signalLight.intensity = THREE.MathUtils.damp(ctx.signalLight.intensity, 5.5, 12, safeDt);
    _targetSignalColor.setHex(getAspectHex(next.signal.aspect));
    ctx.signalLight.color.lerp(_targetSignalColor, 1 - Math.exp(-11 * safeDt));
    const sigPt = ctx.alignment.toWorldPoint(next.signal.distanceM - 0.7, 2.15, 2.85, false);
    ctx.signalLight.position.set(sigPt.x, sigPt.y, sigPt.z);
  }

  public updateHeadlightPose(
    ctx: ISceneRendererContext,
    snapshot: ISimulationSnapshot,
    motionState: ReturnType<ICabMotionController['step']>,
  ): void {
    if (!ctx.headlight || !ctx.headlightTarget) return;
    const posM = snapshot.kinematics.positionM;
    const frame = ctx.alignment.sample(posM);
    const nose = ctx.alignment.toWorldPoint(posM + 1.48, 0, 1.52, false);
    const pose = computeTangentHeadlightPose({
      noseWorldX: nose.x,
      noseWorldY: nose.y,
      noseWorldZ: nose.z,
      yawRad: frame.yaw,
      pitchRad: frame.pitch,
      highBeam: snapshot.headlightMode === 'high',
      outdoorBlend: snapshot.trackProfile.outdoorBlend,
      baseIntensity: motionState.headlightIntensity,
    });
    ctx.headlight.intensity = pose.intensity;
    ctx.headlight.distance = pose.distanceM;
    ctx.headlight.decay = pose.decay;
    ctx.headlight.angle = pose.angleRad;
    ctx.headlight.penumbra = pose.penumbra;
    ctx.headlight.position.set(pose.posX, pose.posY, pose.posZ);
    ctx.headlightTarget.position.set(pose.targetX, pose.targetY, pose.targetZ);
    ctx.headlightTarget.updateMatrixWorld();
  }

  private applyHemiAndSunLights(
    ctx: ISceneRendererContext,
    b: number,
    timeOfDayId: TimeOfDayId,
    tunnelAmbient: number,
    preset: ReturnType<typeof resolveSkyAtmospherePreset>,
  ): void {
    if (!ctx.scene || !ctx.hemiLight || !ctx.sunLight) return;
    _hemiOutdoorSky.setHex(preset.hemiSkyHex);
    _hemiOutdoorGround.setHex(preset.hemiGroundHex);
    ctx.hemiLight.color.copy(_hemiTunnelSky).lerp(_hemiOutdoorSky, b);
    ctx.hemiLight.groundColor.copy(_hemiTunnelGround).lerp(_hemiOutdoorGround, b);
    ctx.hemiLight.intensity = THREE.MathUtils.lerp(tunnelAmbient, preset.hemiIntensity, b);
    ctx.sunLight.intensity = preset.sunIntensity * b;
    ctx.sunLight.color.setHex(preset.sunColorHex);
    const dir = computeSunDirectionVector(Math.max(8, preset.sunElevationDeg), preset.sunAzimuthDeg);
    const anchorX = ctx.camera ? ctx.camera.position.x : 0;
    const anchorY = ctx.camera ? ctx.camera.position.y : 0;
    const anchorZ = ctx.camera ? ctx.camera.position.z : -60;
    ctx.sunLight.position.set(anchorX + dir.x * 85, anchorY + dir.y * 85, anchorZ + dir.z * 85);
    ctx.sunLight.target.position.set(anchorX, anchorY - 2, anchorZ);
    ctx.sunLight.target.updateMatrixWorld();
    if (!ctx.enableIbl) {
      ctx.scene.environment = null;
      ctx.scene.environmentIntensity = 0;
      return;
    }
    if (ctx.scene.environment !== ctx.envTexture) ctx.scene.environment = ctx.envTexture;
    const baseEnv = timeOfDayId === 'night_service' ? 0.12 : isNightOrEveningTime(timeOfDayId) ? 0.2 : 0.28;
    ctx.scene.environmentIntensity = THREE.MathUtils.lerp(baseEnv, preset.envIntensity, b);
  }
}

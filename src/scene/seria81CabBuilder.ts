import * as THREE from 'three';
import { computeCabPbrMaterialProfile } from '../domain/cabNextGenProfile';
import { computeWiperPendulumAngle } from '../domain/metroAnimationsMath';
import type { ISimulationSnapshot } from '../domain/types';
import { addSeria81CabWingMirrors, type ICabMirrorHardware } from './cabMirrorAttachments';
import {
  addDualRetroWipers,
  addHeavyMetalController,
  addPneumaticBrakeValve,
  addRetroConsoleAndGauges,
  addSplitWindshieldFrame,
  addToggleSwitchBanks,
  type IRetroLamps,
} from './seria81CabAssembly';
import { createSeria81SteelPbrSet } from './seria81PbrTextures';
import {
  createAnalogManometerDialTexture,
  createAnalogSpeedometerDialTexture,
  normalizedValueToNeedleZ,
} from './seria81Textures';
import { attachSeria81Sop2Display, type IRetroSop2Display } from './seria81Sop2Module';
import { BaseCabInterior, type ICabInterior } from './shared/baseCabInterior';
import { attachInteractiveCabButtons, SERIA81_BUTTON_LAYOUT } from './shared/cabInteractiveButtons';
import { createGlowMaterial } from './shared/canvasTextureFactory';

export class Seria81CabInterior extends BaseCabInterior {
  public readonly leverPivot: THREE.Group;
  public readonly wiperPivot: THREE.Group;
  public readonly mirrorHardware: ICabMirrorHardware;
  private readonly wiperLeftPivot: THREE.Group;
  private readonly speedNeedle: THREE.Group;
  private readonly pressureNeedle: THREE.Group;
  private readonly cylinderNeedle: THREE.Group;
  private readonly brakeValvePivot: THREE.Group;
  private readonly lamps: IRetroLamps;
  private readonly sop2Display: IRetroSop2Display;
  private gaugeGlow: THREE.PointLight | null = null;
  private smoothedSpeed = 0;
  private smoothedPressureBar = 5.2;
  private smoothedCylinderBar = 0;

  public constructor(maxAnisotropy: number) {
    super('Seria81RetroCabInterior', { parkRad: 1.26, sweepRad: -0.84 });
    this.lamps = createRetroLampMaterials();
    const mats = this.createCabMaterials(maxAnisotropy);
    addSplitWindshieldFrame(this.group, mats.cabGreenMat, mats.gasketMat, mats.steelTrimMat, this.disposables);
    const gauges = addRetroConsoleAndGauges(
      this.group, mats.cabGreenMat, mats.deskGreyMat, mats.steelTrimMat,
      mats.speedDialTex, mats.pressDialTex, this.lamps, this.disposables,
    );
    this.speedNeedle = gauges.speedNeedle;
    this.pressureNeedle = gauges.pressureNeedle;
    this.cylinderNeedle = gauges.cylinderNeedle;
    addToggleSwitchBanks(this.group, mats.deskGreyMat, mats.steelTrimMat, this.disposables);
    this.leverPivot = addHeavyMetalController(this.group, mats.deskGreyMat, mats.steelTrimMat, this.disposables);
    this.brakeValvePivot = addPneumaticBrakeValve(this.group, mats.deskGreyMat, mats.steelTrimMat, this.disposables);
    const wipers = addDualRetroWipers(this.group, mats.gasketMat, this.disposables);
    this.wiperLeftPivot = wipers.pivotL;
    this.wiperPivot = wipers.pivotR;
    this.mirrorHardware = addSeria81CabWingMirrors(this.group, mats.steelTrimMat, mats.gasketMat, this.disposables);
    this.sop2Display = attachSeria81Sop2Display(this.group, mats.deskGreyMat, mats.steelTrimMat, maxAnisotropy, this.disposables);
    this.interactiveButtons = attachInteractiveCabButtons(this.group, SERIA81_BUTTON_LAYOUT, this.disposables);
    this.addWarmGaugeLighting();
  }

  protected updateCabDetails(snapshot: ISimulationSnapshot, dtSec: number): void {
    const safeDt = Math.max(dtSec, 0.016);
    const powered = !snapshot.coldDark.enabled || snapshot.coldDark.batteryOn;
    const scale = powered ? 1 : 0.03;
    if (this.gaugeGlow) this.gaugeGlow.intensity = powered ? 0.28 : 0;
    this.smoothedSpeed = THREE.MathUtils.damp(this.smoothedSpeed, snapshot.kinematics.speedKmh, 9, safeDt);
    this.speedNeedle.rotation.z = normalizedValueToNeedleZ(this.smoothedSpeed / 100);
    this.updatePneumaticGaugesAndValve(snapshot, safeDt);
    this.applyCabDoorIndicatorLamp(this.lamps.doorMat, snapshot, 1.1, 0.03, scale);
    const flashAlarm = snapshot.emergencyProcedure?.passengerBrakeActive ? (Math.sin(snapshot.elapsedTimeSec * 10) > 0 ? 1.6 : 0.15) : 1.2;
    this.lamps.warnMat.emissiveIntensity = (this.isWarningActive(snapshot) ? flashAlarm : 0.03) * scale;
    this.lamps.headlightMat.emissiveIntensity = (snapshot.headlightsOn ? 0.95 : 0.03) * scale;
    const cz = snapshot.czuwak;
    const czFlash = cz.tcmsResetRequired ? 1.6 : cz.buzzerActive ? (Math.sin(snapshot.elapsedTimeSec * 14) > 0 ? 1.8 : 0.2) : cz.active ? (Math.sin(snapshot.elapsedTimeSec * 6) > 0 ? 1.4 : 0.15) : 0.03;
    this.lamps.czuwakMat.emissive.setHex(cz.buzzerActive || cz.tcmsResetRequired ? 0xef4444 : 0xf97316);
    this.lamps.czuwakMat.emissiveIntensity = czFlash * scale;
    this.wiperLeftPivot.rotation.z = computeWiperPendulumAngle(this.smoothedWiperPhase01, -1.26, 0.84);
    this.sop2Display.update(snapshot.sop2, snapshot.coldDark);
  }

  private updatePneumaticGaugesAndValve(snapshot: ISimulationSnapshot, safeDt: number): void {
    const paxBrake = snapshot.emergencyProcedure?.passengerBrakeActive === true;
    const pneu = snapshot.pneumatics;
    const coldBar = snapshot.coldDark.enabled && !snapshot.coldDark.brakeTestDone
      ? snapshot.coldDark.brakePipeBar
      : (pneu?.brakePipeBar ?? (5.0 - snapshot.kinematics.serviceBrake * 1.65));
    const targetBar = paxBrake ? snapshot.emergencyProcedure.brakePipeBar : coldBar;
    this.smoothedPressureBar = THREE.MathUtils.damp(this.smoothedPressureBar, targetBar, 6, safeDt);
    this.pressureNeedle.rotation.z = normalizedValueToNeedleZ(this.smoothedPressureBar / 8);
    const brakeLoad = pneu
      ? pneu.brakeCylinderBar
      : (snapshot.kinematics.emergencyBrake || paxBrake ? 3.8 : Math.max(0, snapshot.kinematics.serviceBrake) * 3.4);
    this.smoothedCylinderBar = THREE.MathUtils.damp(this.smoothedCylinderBar, brakeLoad, 7, safeDt);
    this.cylinderNeedle.rotation.z = normalizedValueToNeedleZ(this.smoothedCylinderBar / 8);
    const valveYaw = snapshot.kinematics.emergencyBrake || paxBrake ? -0.68 : -0.45 * snapshot.kinematics.serviceBrake;
    this.brakeValvePivot.rotation.y = THREE.MathUtils.damp(this.brakeValvePivot.rotation.y, valveYaw, 10, safeDt);
  }

  private createCabMaterials(maxAnisotropy: number): {
    cabGreenMat: THREE.MeshStandardMaterial;
    deskGreyMat: THREE.MeshStandardMaterial;
    steelTrimMat: THREE.MeshStandardMaterial;
    gasketMat: THREE.MeshStandardMaterial;
    speedDialTex: THREE.CanvasTexture;
    pressDialTex: THREE.CanvasTexture;
  } {
    const pbr = computeCabPbrMaterialProfile('retro');
    const steelPbr = createSeria81SteelPbrSet(maxAnisotropy);
    const cabGreenMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: steelPbr.cabGreenMap, bumpMap: steelPbr.bumpMap, bumpScale: 0.0085, roughnessMap: steelPbr.roughnessMap, roughness: pbr.panelRoughness, metalness: pbr.panelMetalness });
    const deskGreyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: steelPbr.deskGreyMap, bumpMap: steelPbr.bumpMap, bumpScale: 0.0095, roughnessMap: steelPbr.roughnessMap, roughness: pbr.deskRoughness, metalness: pbr.deskMetalness });
    const steelTrimMat = new THREE.MeshStandardMaterial({ color: pbr.metalTrimColorHex, roughness: pbr.metalTrimRoughness, metalness: pbr.metalTrimMetalness });
    const gasketMat = new THREE.MeshStandardMaterial({ color: 0x0a0d10, roughness: 0.9, metalness: 0.08 });
    const speedDialTex = createAnalogSpeedometerDialTexture(maxAnisotropy);
    const pressDialTex = createAnalogManometerDialTexture(maxAnisotropy);
    this.registerDisposables(
      steelPbr, cabGreenMat, deskGreyMat, steelTrimMat, gasketMat, speedDialTex, pressDialTex,
      this.lamps.doorMat, this.lamps.warnMat, this.lamps.headlightMat, this.lamps.czuwakMat,
    );
    return { cabGreenMat, deskGreyMat, steelTrimMat, gasketMat, speedDialTex, pressDialTex };
  }

  private addWarmGaugeLighting(): void {
    const gaugeGlow = new THREE.PointLight(0xffdca8, 0.28, 1.35, 2.0);
    gaugeGlow.position.set(0, -0.18, -0.66);
    this.gaugeGlow = gaugeGlow;
    this.group.add(gaugeGlow);
  }
}

function createRetroLampMaterials(): IRetroLamps {
  return {
    doorMat: createGlowMaterial(0x064e3b, 0x10b981, 0.03, 0.25),
    warnMat: createGlowMaterial(0x450a0a, 0xef4444, 0.03, 0.25),
    headlightMat: createGlowMaterial(0x713f12, 0xfde047, 0.95, 0.25),
    czuwakMat: createGlowMaterial(0x431407, 0xf97316, 0.03, 0.25),
  };
}

export function buildSeria81CabInterior(maxAnisotropy: number): ICabInterior {
  return new Seria81CabInterior(maxAnisotropy);
}

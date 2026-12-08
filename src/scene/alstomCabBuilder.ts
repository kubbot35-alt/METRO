import * as THREE from 'three';
import type { ISimulationSnapshot } from '../domain/types';
import {
  addAlstomDeskAndInstruments,
  addAlstomMasterLever,
  addAlstomWindshieldFrame,
  type IAlstomCabLamps,
} from './alstomCabAssembly';
import { createAlstomCabScreens, type IAlstomCabScreens } from './alstomTextures';
import type { ICabMirrorHardware } from './cabMirrorAttachments';
import { createAnalogManometerDialTexture, normalizedValueToNeedleZ } from './seria81Textures';
import { BaseCabInterior, type ICabInterior } from './shared/baseCabInterior';
import { addSingleCabWiper } from './shared/cabDeskHelpers';
import { attachInteractiveCabButtons, INSPIRO_BUTTON_LAYOUT } from './shared/cabInteractiveButtons';
import { createGlowMaterial } from './shared/canvasTextureFactory';

export class AlstomCabInterior extends BaseCabInterior {
  public readonly leverPivot: THREE.Group;
  public readonly wiperPivot: THREE.Group;
  public readonly mirrorHardware: ICabMirrorHardware;
  private readonly screens: IAlstomCabScreens;
  private readonly lamps: IAlstomCabLamps;
  private readonly pressureNeedle: THREE.Group;
  private screenGlow: THREE.PointLight | null = null;
  private smoothedPressureBar = 5.2;

  public constructor(maxAnisotropy: number) {
    super('AlstomMetropolis98BCabInterior', { parkRad: 1.32, sweepRad: -1.04 });
    this.screens = createAlstomCabScreens(maxAnisotropy);
    this.lamps = createAlstomLamps();
    const mats = this.createCabMaterials(maxAnisotropy);
    const desk = addAlstomDeskAndInstruments(
      this.group, mats.lightGreyMat, mats.darkGreyMat, mats.bezelMat, mats.chromeMat,
      this.screens.speedoTexture, this.screens.tcmsTexture, this.screens.mirrorMonitorTexture,
      mats.manometerDialTex, this.lamps, this.disposables,
    );
    this.pressureNeedle = desk.pressureNeedle;
    this.mirrorHardware = addAlstomWindshieldFrame(
      this.group, mats.lightGreyMat, mats.darkGreyMat, mats.chromeMat, this.disposables, desk.deskCctvBinding,
    );
    this.leverPivot = addAlstomMasterLever(this.group, mats.darkGreyMat, mats.chromeMat, this.disposables);
    this.wiperPivot = addSingleCabWiper(this.group, {
      name: 'AlstomWindshieldWiperPivot',
      x: 0.24, y: -0.22, z: -1.0, parkRad: 1.32,
      armWidth: 0.017, armLength: 0.55, bladeWidth: 0.023, bladeLength: 0.44, armColor: 0x0f172a,
    }, this.disposables);
    this.interactiveButtons = attachInteractiveCabButtons(this.group, INSPIRO_BUTTON_LAYOUT, this.disposables);
    const glow = new THREE.PointLight(0x7dd3fc, 0.24, 1.3, 2.0);
    glow.position.set(0, -0.2, -0.66);
    this.screenGlow = glow;
    this.group.add(glow);
  }

  protected updateCabDetails(snapshot: ISimulationSnapshot, dtSec: number): void {
    const safeDt = Math.max(dtSec, 0.016);
    this.screens.update(snapshot, dtSec);
    const powered = !snapshot.coldDark.enabled || snapshot.coldDark.batteryOn;
    const scale = powered ? 1 : 0.04;
    if (this.screenGlow) this.screenGlow.intensity = powered ? (snapshot.coldDark.bootComplete ? 0.24 : 0.12) : 0;
    const paxBrake = snapshot.emergencyProcedure?.passengerBrakeActive === true;
    const targetBar = paxBrake
      ? snapshot.emergencyProcedure.brakePipeBar
      : (snapshot.pneumatics?.brakePipeBar ?? (snapshot.kinematics.emergencyBrake ? 0.4 : 5.0 - snapshot.kinematics.serviceBrake * 1.65));
    this.smoothedPressureBar = THREE.MathUtils.damp(this.smoothedPressureBar, targetBar, 6.5, safeDt);
    this.pressureNeedle.rotation.z = normalizedValueToNeedleZ(this.smoothedPressureBar / 8);

    this.lamps.doorMat.emissiveIntensity = (snapshot.doorState === 'open' ? 1.15 : 0.2) * scale;
    this.lamps.headlightMat.emissiveIntensity = (snapshot.headlightsOn ? 1.05 : 0.12) * scale;
    const wsTripped = snapshot.deadZone?.breakerTripped === true;
    this.lamps.wsMat.emissive.setHex(wsTripped ? 0xef4444 : 0x22c55e);
    this.lamps.wsMat.emissiveIntensity = (wsTripped ? (Math.sin(snapshot.elapsedTimeSec * 12) > 0 ? 1.7 : 0.25) : 0.72) * scale;
    const cz = snapshot.czuwak;
    const czFlash = cz.tcmsResetRequired ? 1.6 : cz.buzzerActive ? (Math.sin(snapshot.elapsedTimeSec * 14) > 0 ? 1.8 : 0.2) : cz.active ? (Math.sin(snapshot.elapsedTimeSec * 6) > 0 ? 1.35 : 0.2) : 0.12;
    this.lamps.czuwakMat.emissive.setHex(cz.buzzerActive || cz.tcmsResetRequired ? 0xef4444 : 0xf59e0b);
    this.lamps.czuwakMat.emissiveIntensity = czFlash * scale;
    this.lamps.warnMat.emissiveIntensity = (this.isWarningActive(snapshot) ? 1.3 : 0.14) * scale;
  }

  private createCabMaterials(maxAnisotropy: number) {
    const lightGreyMat = new THREE.MeshStandardMaterial({ color: 0x9aa5b4, roughness: 0.62, metalness: 0.18 });
    const darkGreyMat = new THREE.MeshStandardMaterial({ color: 0x2b3340, roughness: 0.68, metalness: 0.26 });
    const bezelMat = new THREE.MeshStandardMaterial({ color: 0x0d131d, roughness: 0.36, metalness: 0.48 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ef, roughness: 0.2, metalness: 0.88 });
    const manometerDialTex = createAnalogManometerDialTexture(maxAnisotropy);
    this.registerDisposables(
      this.screens, lightGreyMat, darkGreyMat, bezelMat, chromeMat, manometerDialTex,
      this.lamps.doorMat, this.lamps.warnMat, this.lamps.headlightMat, this.lamps.czuwakMat, this.lamps.wsMat,
    );
    return { lightGreyMat, darkGreyMat, bezelMat, chromeMat, manometerDialTex };
  }
}

function createAlstomLamps(): IAlstomCabLamps {
  return {
    doorMat: createGlowMaterial(0x059669, 0x10b981, 0.2),
    warnMat: createGlowMaterial(0x991b1b, 0xef4444, 0.14),
    headlightMat: createGlowMaterial(0x0284c7, 0x38bdf8, 1.0),
    czuwakMat: createGlowMaterial(0xd97706, 0xf59e0b, 0.12),
    wsMat: createGlowMaterial(0x15803d, 0x22c55e, 0.72),
  };
}

export function buildAlstomCabInterior(maxAnisotropy: number): ICabInterior {
  return new AlstomCabInterior(maxAnisotropy);
}

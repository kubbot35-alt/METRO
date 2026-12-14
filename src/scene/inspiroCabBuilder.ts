import * as THREE from 'three';
import { computeCabPbrMaterialProfile } from '../domain/cabNextGenProfile';
import type { ISimulationSnapshot } from '../domain/types';
import type { ICabMirrorHardware } from './cabMirrorAttachments';
import {
  addInspiroDesk,
  addInspiroMasterLever,
  addInspiroWindshieldFrame,
  type IInspiroButtonLamps,
} from './inspiroCabAssembly';
import { createInspiroCabScreens, type IInspiroCabScreens } from './inspiroTextures';
import { BaseCabInterior, type ICabInterior } from './shared/baseCabInterior';
import { addSingleCabWiper } from './shared/cabDeskHelpers';
import { attachInteractiveCabButtons, INSPIRO_BUTTON_LAYOUT } from './shared/cabInteractiveButtons';
import { createGlowMaterial } from './shared/canvasTextureFactory';

export class InspiroCabInterior extends BaseCabInterior {
  public readonly leverPivot: THREE.Group;
  public readonly wiperPivot: THREE.Group;
  public readonly mirrorHardware: ICabMirrorHardware;
  private readonly screens: IInspiroCabScreens;
  private readonly lamps: IInspiroButtonLamps;
  private screenGlow: THREE.PointLight | null = null;

  public constructor(maxAnisotropy: number) {
    super('SiemensInspiroCabInterior', { parkRad: 1.34, sweepRad: -1.08 });
    this.screens = createInspiroCabScreens(maxAnisotropy);
    this.lamps = createButtonLamps();
    const mats = this.createCabMaterials();
    const deskCctvBinding = addInspiroDesk(
      this.group, mats.deskTopMat, mats.darkPanelMat, mats.bezelMat,
      this.screens.leftLcdTexture, this.screens.rightLcdTexture, this.screens.mirrorMonitorTexture,
      this.lamps, this.disposables,
    );
    this.mirrorHardware = addInspiroWindshieldFrame(
      this.group, mats.darkPanelMat, mats.aluminumMat, mats.bezelMat, this.disposables, deskCctvBinding,
    );
    this.leverPivot = addInspiroMasterLever(this.group, mats.darkPanelMat, mats.aluminumMat, this.disposables);
    this.wiperPivot = addSingleCabWiper(this.group, {
      name: 'InspiroWindshieldWiperPivot',
      x: 0.28, y: -0.22, z: -1.0, parkRad: 1.34,
      armWidth: 0.018, armLength: 0.56, bladeWidth: 0.024, bladeLength: 0.44, armColor: 0x0c1017,
    }, this.disposables);
    this.interactiveButtons = attachInteractiveCabButtons(this.group, INSPIRO_BUTTON_LAYOUT, this.disposables);
    this.addAmbientLight();
  }

  protected updateCabDetails(snapshot: ISimulationSnapshot, dtSec: number): void {
    this.screens.update(snapshot, dtSec);
    const powered = !snapshot.coldDark.enabled || snapshot.coldDark.batteryOn;
    const scale = powered ? 1 : 0.04;
    if (this.screenGlow) this.screenGlow.intensity = powered ? (snapshot.coldDark.bootComplete ? 0.26 : 0.14) : 0;
    const paxFlash = snapshot.emergencyProcedure?.passengerBrakeActive ? (Math.sin(snapshot.elapsedTimeSec * 10) > 0 ? 1.6 : 0.15) : 1.2;
    this.applyCabDoorIndicatorLamp(this.lamps.doorMat, snapshot, 1.1, 0.25, scale);
    this.lamps.warnMat.emissiveIntensity = (this.isWarningActive(snapshot) ? paxFlash : 0.15) * scale;
    this.lamps.headlightMat.emissiveIntensity = (snapshot.headlightsOn ? 1.0 : 0.1) * scale;
    const cz = snapshot.czuwak;
    const czFlash = cz.tcmsResetRequired ? 1.6 : cz.buzzerActive ? (Math.sin(snapshot.elapsedTimeSec * 14) > 0 ? 1.8 : 0.2) : cz.active ? (Math.sin(snapshot.elapsedTimeSec * 6) > 0 ? 1.4 : 0.2) : 0.12;
    this.lamps.czuwakMat.emissive.setHex(cz.buzzerActive || cz.tcmsResetRequired ? 0xef4444 : 0xf59e0b);
    this.lamps.czuwakMat.emissiveIntensity = czFlash * scale;
  }

  private createCabMaterials(): {
    darkPanelMat: THREE.MeshStandardMaterial;
    deskTopMat: THREE.MeshStandardMaterial;
    aluminumMat: THREE.MeshStandardMaterial;
    bezelMat: THREE.MeshStandardMaterial;
  } {
    const pbr = computeCabPbrMaterialProfile('modern');
    const darkPanelMat = new THREE.MeshStandardMaterial({ color: pbr.panelColorHex, roughness: pbr.panelRoughness, metalness: pbr.panelMetalness });
    const deskTopMat = new THREE.MeshStandardMaterial({ color: pbr.deskColorHex, roughness: pbr.deskRoughness, metalness: pbr.deskMetalness });
    const aluminumMat = new THREE.MeshStandardMaterial({ color: pbr.metalTrimColorHex, roughness: pbr.metalTrimRoughness, metalness: pbr.metalTrimMetalness });
    const bezelMat = new THREE.MeshPhysicalMaterial({
      color: pbr.bezelColorHex,
      roughness: pbr.bezelRoughness,
      metalness: pbr.bezelMetalness,
      clearcoat: pbr.bezelClearcoat,
      clearcoatRoughness: 0.18,
    });
    this.registerDisposables(
      this.screens, darkPanelMat, deskTopMat, aluminumMat, bezelMat,
      this.lamps.doorMat, this.lamps.warnMat, this.lamps.headlightMat, this.lamps.czuwakMat,
    );
    return { darkPanelMat, deskTopMat, aluminumMat, bezelMat };
  }

  private addAmbientLight(): void {
    const screenGlow = new THREE.PointLight(0x38bdf8, 0.26, 1.35, 2.0);
    screenGlow.position.set(0, -0.2, -0.66);
    this.screenGlow = screenGlow;
    this.group.add(screenGlow);
  }
}

function createButtonLamps(): IInspiroButtonLamps {
  return {
    doorMat: createGlowMaterial(0x059669, 0x10b981, 0.25),
    warnMat: createGlowMaterial(0xb91c1c, 0xef4444, 0.15),
    headlightMat: createGlowMaterial(0x0284c7, 0x38bdf8, 1.0),
    czuwakMat: createGlowMaterial(0xd97706, 0xf59e0b, 0.12),
  };
}

export function buildInspiroCabInterior(maxAnisotropy: number): ICabInterior {
  return new InspiroCabInterior(maxAnisotropy);
}

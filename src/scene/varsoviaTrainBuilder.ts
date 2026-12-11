import { createStraightArticulatedPose, type IArticulatedConsistPose } from '../domain/articulatedConsistMath';
import { RAIL_CROWN_HEIGHT_M } from '../domain/graphicsCalibration';
import { SkodaVarsovia } from '../models/SkodaVarsovia';
import type { DoorSide, ISimulationSnapshot, ITrainVisualProfile, LanguageId, MetroLineId } from '../domain/types';
import { BaseTrainConsist, type ITrainConsist } from './shared/baseTrainConsist';

const DEFAULT_VARSOVIA_COLORS = {
  body: 0xf2f4f7,
  roof: 0xb5bcc4,
  red: 0xd61f2c,
  yellow: 0xf5c71a,
} as const;

const VARSOVIA_TRACK_OFFSET_Y = RAIL_CROWN_HEIGHT_M;

function applyVarsoviaLivery(varsovia: SkodaVarsovia, visual: ITrainVisualProfile): void {
  const m = varsovia.materials;
  const liveryId = visual.liveryId ?? 'default';
  if (liveryId === 'default') {
    m.whiteBody.color.setHex(DEFAULT_VARSOVIA_COLORS.body);
    m.whiteBody.roughness = 0.2;
    m.whiteBody.metalness = 0.28;
    m.roofSilver.color.setHex(DEFAULT_VARSOVIA_COLORS.roof);
    m.warsawRed.color.setHex(DEFAULT_VARSOVIA_COLORS.red);
    m.warsawRed.emissive.setHex(0x000000);
    m.warsawRed.emissiveIntensity = 0;
    m.warsawYellow.color.setHex(DEFAULT_VARSOVIA_COLORS.yellow);
    return;
  }
  applyCustomVarsoviaLivery(m, visual, liveryId);
}

function applyCustomVarsoviaLivery(
  m: SkodaVarsovia['materials'],
  visual: ITrainVisualProfile,
  liveryId: string,
): void {
  const isStealth = liveryId === 'stealth_night';
  const isGold = liveryId === 'golden_legend';
  m.whiteBody.color.setHex(visual.bodyHex);
  m.whiteBody.roughness = isStealth ? 0.44 : isGold ? 0.16 : 0.2;
  m.whiteBody.metalness = isStealth ? 0.35 : isGold ? 0.82 : 0.28;
  m.roofSilver.color.setHex(visual.roofHex);
  m.warsawRed.color.setHex(visual.stripeHex);
  m.warsawRed.emissive.setHex(isStealth ? 0xff1e42 : 0x000000);
  m.warsawRed.emissiveIntensity = isStealth ? 1.15 : 0;
  m.warsawYellow.color.setHex(visual.noseHex);
}

export class VarsoviaTrainConsist extends BaseTrainConsist {
  private readonly varsovia: SkodaVarsovia;

  public constructor(maxAnisotropy: number, enableSpotLights = true) {
    super('SkodaVarsoviaConsist');
    this.varsovia = new SkodaVarsovia({
      carCount: 6,
      line: 'M1',
      destination: 'MŁOCINY',
      maxAnisotropy,
      enableSpotLights,
    });
    this.varsovia.position.set(0, VARSOVIA_TRACK_OFFSET_Y, 0);
    this.varsovia.applyArticulatedPose(createStraightArticulatedPose());
    this.group.add(this.varsovia);
    this.registerDisposables(this.varsovia);
  }

  public setVisualProfile(visual: ITrainVisualProfile): void {
    applyVarsoviaLivery(this.varsovia, visual);
  }

  public override setDoorsOpen(openSide: DoorSide | null, _dtSec: number): void {
    this.varsovia.setDoors('left', openSide === 'left');
    this.varsovia.setDoors('right', openSide === 'right');
  }

  public setDoorWarningState(warningSide: DoorSide | null, warningRemainingSec: number, elapsedSec: number): void {
    this.varsovia.setDoorWarningState(warningSide, warningRemainingSec, elapsedSec);
  }

  public setHeadlights(on: boolean): void {
    this.varsovia.setLightsMode(on ? 'forward' : 'parked');
  }

  public setMarkerLightsMode(mode: 'forward' | 'reverse' | 'parked' | 'off'): void {
    this.varsovia.setLightsMode(mode);
  }

  public setLine(lineId: MetroLineId, destinationLed: string): void {
    this.varsovia.setLedDisplay(lineId, destinationLed);
  }

  public setDetailLevel(highDetail: boolean): void {
    this.varsovia.setDetailLevel(highDetail);
  }

  public setPassengerLoad(occupancyRatio: number, swayPitchRad: number, swayRollRad: number, matchFanRatio: number): void {
    this.varsovia.setPassengerLoad(occupancyRatio, swayPitchRad, swayRollRad, matchFanRatio);
  }

  public setRouteDisplay(snapshot: ISimulationSnapshot, lang: LanguageId): void {
    this.varsovia.setRouteDisplay(snapshot, lang);
  }

  public applyArticulatedPose(pose: IArticulatedConsistPose): void {
    this.varsovia.applyArticulatedPose(pose);
  }

  public override updateMotion(_speedMs: number, dtSec: number): void {
    this.varsovia.update(Math.min(Math.max(dtSec, 0), 0.1));
  }
}

export function buildVarsoviaConsist(
  maxAnisotropy: number,
  enableSpotLights = true,
): ITrainConsist {
  return new VarsoviaTrainConsist(maxAnisotropy, enableSpotLights);
}

import * as THREE from 'three';
import { ACTIVE_SCENE_CULL_RANGE_M, isSpanWithinCullingRange } from '../domain/routeVariant';
import type { TrackAlignment } from '../domain/trackAlignment';
import { buildThirdRailDeadZones } from '../domain/thirdRailDeadZoneSystem';
import type { ISpeedLimitZone, IStationSpec, MetroLineId } from '../domain/types';
import { sharedAssetRegistry } from './shared/assetRegistry';
import { addConnectorTunnelDetails } from './tunnel/connectorTunnelBuilder';
import { addThirdRailDeadZoneProps } from './tunnel/thirdRailDeadZoneBuilder';
import { addChunkedTunnelInfraDetails, addEmergencyExitSigns, type ITunnelInfraFansController } from './tunnel/tunnelInfraDetailsBuilder';
import { addChunkedTunnelRibsAndLamps, addCurvedTunnelShells } from './tunnel/tunnelShellAndRibsBuilder';
import { addCurveWarningSigns, addMeterMarkerPlaques, addSpeedLimitSigns } from './tunnel/tunnelSignageBuilder';
import { addInstancedSblBoxesAndCableBundles, addPolishWSeriesIndicators } from './tunnel/tunnelWIndicatorsBuilder';
import { addChunkedInstancedSleepers, addChunkedTrackBedAndRails } from './tunnel/tunnelTrackBedBuilder';
import type { ITurnoutSwitchState } from '../domain/turnoutSwitchSystem';
import { addTurnoutChambers } from './tunnel/turnoutChamberBuilder';
import type { IAnimatedTurnoutRig } from './tunnel/turnoutBladesHelper';
import type { IHermeticGatesSnapshot } from '../domain/hermeticGatesSystem';
import { addM1HermeticGates, type IHermeticGatesRig } from './tunnel/hermeticGatesBuilder';
import { addGradientIndicatorBoards, addVistulaPumpRoomDetails } from './tunnel/vistulaAndGradeSignsBuilder';
import { addTunnelEvacuationWalkways } from './tunnel/tunnelEvacuationWalkwayBuilder';
import type { ISceneResources } from './types';

export interface IMetroTunnelRig extends ISceneResources {
  updateCulling(playerPosM: number, cullRangeM?: number): number;
  syncTurnouts?(switches: readonly ITurnoutSwitchState[], dtSec?: number, playerPosM?: number): void;
  syncHermeticGates?(snapshot: IHermeticGatesSnapshot | undefined, elapsedSec: number): void;
  updateFans?(dtSec: number): void;
}

interface ICullableSpan { readonly startM: number; readonly endM: number; readonly object: THREE.Object3D; visible: boolean; }

class MetroTunnelRig implements IMetroTunnelRig {
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly cullables: ICullableSpan[] = [];
  private readonly root = new THREE.Group();
  private turnoutRig: IAnimatedTurnoutRig | null = null;
  private fanController: ITunnelInfraFansController | null = null;
  private hermeticGatesRig: IHermeticGatesRig | null = null;

  public constructor(
    private readonly scene: THREE.Scene,
    alignment: TrackAlignment,
    stations: readonly IStationSpec[],
    speedZones: readonly ISpeedLimitZone[],
    maxAnisotropy: number,
    lineId: MetroLineId = 'M1',
  ) {
    this.root.name = 'MetroTunnelGroup';
    this.scene.add(this.root);
    this.populateTunnelChunks(alignment, stations, speedZones, maxAnisotropy, lineId);
  }

  public updateCulling(playerPosM: number, cullRangeM = ACTIVE_SCENE_CULL_RANGE_M): number {
    return updateTunnelCulling(this.cullables, playerPosM, cullRangeM);
  }

  public syncTurnouts(switches: readonly ITurnoutSwitchState[], dtSec = 0.016, playerPosM?: number): void {
    this.turnoutRig?.sync(switches, dtSec, playerPosM);
  }

  public syncHermeticGates(snapshot: IHermeticGatesSnapshot | undefined, elapsedSec: number): void {
    this.hermeticGatesRig?.sync(snapshot, elapsedSec);
  }

  public updateFans(dtSec: number): void {
    this.fanController?.updateFans(dtSec);
  }

  public dispose(): void { this.hermeticGatesRig?.dispose(); this.scene.remove(this.root); this.disposables.forEach((item) => item.dispose()); }

  private populateTunnelChunks(
    alignment: TrackAlignment, stations: readonly IStationSpec[], speedZones: readonly ISpeedLimitZone[], maxAnisotropy: number, lineId: MetroLineId,
  ): void {
    const register = (startM: number, endM: number, object: THREE.Object3D): void => {
      this.cullables.push({ startM, endM, object, visible: true });
    };
    const routeLengthM = (stations[stations.length - 1]?.distanceM ?? 3000) + 270;
    const deadZones = buildThirdRailDeadZones(lineId, stations, alignment.hasSurfaceStart);
    const tubingPbr = sharedAssetRegistry.getTunnelTubingPbr(maxAnisotropy);
    const ballastPbr = sharedAssetRegistry.getTrackBallastPbr(maxAnisotropy);
    const sleeperPbr = sharedAssetRegistry.getSleeperConcretePbr(maxAnisotropy);
    addChunkedTrackBedAndRails(this.root, alignment, routeLengthM, stations, ballastPbr, this.disposables, register, deadZones);
    addChunkedInstancedSleepers(this.root, alignment, routeLengthM, stations, sleeperPbr, this.disposables, register);
    addCurvedTunnelShells(this.root, alignment, routeLengthM, stations, tubingPbr, this.disposables, register);
    addChunkedTunnelRibsAndLamps(this.root, alignment, routeLengthM, stations, this.disposables, register);
    this.fanController = addChunkedTunnelInfraDetails(this.root, alignment, routeLengthM, stations, this.disposables, register);
    addEmergencyExitSigns(this.root, alignment, routeLengthM, stations, maxAnisotropy, this.disposables, register);
    addSpeedLimitSigns(this.root, alignment, speedZones, maxAnisotropy, this.disposables, register);
    addCurveWarningSigns(this.root, alignment, maxAnisotropy, this.disposables, register);
    addMeterMarkerPlaques(this.root, alignment, routeLengthM, stations, maxAnisotropy, this.disposables, register);
    addInstancedSblBoxesAndCableBundles(this.root, alignment, routeLengthM, stations, this.disposables, register);
    addPolishWSeriesIndicators(this.root, alignment, routeLengthM, stations, speedZones, maxAnisotropy, this.disposables, register);
    addConnectorTunnelDetails(this.root, alignment, stations, maxAnisotropy, this.disposables, register);
    addThirdRailDeadZoneProps(this.root, alignment, deadZones, maxAnisotropy, this.disposables, register);
    addGradientIndicatorBoards(this.root, alignment, maxAnisotropy, this.disposables, register);
    addVistulaPumpRoomDetails(this.root, alignment, maxAnisotropy, this.disposables, register);
    addTunnelEvacuationWalkways(this.root, alignment, routeLengthM, stations, maxAnisotropy, this.disposables, register);
    this.hermeticGatesRig = addM1HermeticGates(this.root, alignment, stations, lineId, maxAnisotropy, this.disposables, register);
    this.turnoutRig = addTurnoutChambers(this.root, alignment, stations, tubingPbr, maxAnisotropy, this.disposables, register);
  }
}

export function buildMetroTunnel(
  scene: THREE.Scene, alignment: TrackAlignment, stations: readonly IStationSpec[], speedZones: readonly ISpeedLimitZone[], maxAnisotropy: number, lineId: MetroLineId = 'M1',
): IMetroTunnelRig {
  return new MetroTunnelRig(scene, alignment, stations, speedZones, maxAnisotropy, lineId);
}

function updateTunnelCulling(cullables: readonly ICullableSpan[], playerPosM: number, cullRangeM: number): number {
  let visibleCount = 0;
  for (let i = 0; i < cullables.length; i += 1) {
    const span = cullables[i];
    const nextVis = isSpanWithinCullingRange(span.startM, span.endM, playerPosM, cullRangeM, 260);
    if (span.visible !== nextVis) { span.visible = nextVis; span.object.visible = nextVis; }
    if (nextVis) visibleCount += 1;
  }
  return visibleCount;
}

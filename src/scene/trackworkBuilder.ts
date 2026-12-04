import * as THREE from 'three';
import type { TrackAlignment } from '../domain/trackAlignment';
import type { ITrackworkZone } from '../domain/types';
import { createTrackworkSharedAssets, createTrackworkSlot, type ITrackworkSlot } from './trackworkAssets';

export interface ITrackworkRig {
  sync(zones: readonly ITrackworkZone[], alignment: TrackAlignment, dtSec: number, playerPosM?: number): void;
  dispose(): void;
}

const MAX_SLOTS = 3;
const TRACKWORK_CULL_RANGE_M = 350;

class TrackworkRig implements ITrackworkRig {
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly root = new THREE.Group();
  private readonly slots: ITrackworkSlot[] = [];
  private readonly assets: ReturnType<typeof createTrackworkSharedAssets>;
  private flashClock = 0;

  public constructor(private readonly scene: THREE.Scene, maxAnisotropy: number) {
    this.root.name = 'TunnelTrackworkGroup';
    this.scene.add(this.root);
    this.assets = createTrackworkSharedAssets(maxAnisotropy, this.disposables);
    for (let i = 0; i < MAX_SLOTS; i += 1) this.slots.push(createTrackworkSlot(this.root, this.assets, this.disposables));
  }

  public sync(zones: readonly ITrackworkZone[], alignment: TrackAlignment, dtSec: number, playerPosM?: number): void {
    this.flashClock += dtSec;
    const blinkOn = Math.sin(this.flashClock * 13) > 0;
    for (let i = 0; i < this.slots.length; i += 1) this.syncSlot(this.slots[i], zones[i], alignment, blinkOn, playerPosM);
  }

  public dispose(): void { this.scene.remove(this.root); this.disposables.forEach((d) => d.dispose()); }

  private syncSlot(slot: ITrackworkSlot, zone: ITrackworkZone | undefined, alignment: TrackAlignment, blinkOn: boolean, playerPosM?: number): void {
    const outOfRange = zone !== undefined && playerPosM !== undefined
      && (zone.endM < playerPosM - 220 || zone.startM > playerPosM + TRACKWORK_CULL_RANGE_M);
    if (!zone || outOfRange) {
      slot.startGroup.visible = false;
      slot.endGroup.visible = false;
      slot.crewGroup.visible = false;
      slot.wallBeacons.forEach((b) => { b.visible = false; });
      return;
    }
    const targetMat = this.assets.startSignMats.get(zone.limitKmh) ?? this.assets.startSignMat;
    if (slot.startSignMesh.material !== targetMat) slot.startSignMesh.material = targetMat;
    slot.startGroup.visible = true;
    slot.endGroup.visible = true;
    slot.crewGroup.visible = true;
    placeGroupAlongTrack(slot.startGroup, zone.startM - 12, -2.05, alignment);
    placeGroupAlongTrack(slot.endGroup, zone.endM, -2.05, alignment);
    placeGroupAlongTrack(slot.crewGroup, zone.startM + 72, 2.68, alignment);
    slot.wallBeacons.forEach((beaconGroup, idx) => {
      beaconGroup.visible = true;
      placeGroupAlongTrack(beaconGroup, zone.startM + 25 + idx * 55, 2.86, alignment);
    });
    slot.waveArmPivot.rotation.z = -0.35 + Math.sin(this.flashClock * 4.5) * 0.45;
    slot.beaconMat.emissiveIntensity = blinkOn ? 1.25 : 0.2;
    slot.haloMat.opacity = blinkOn ? 0.45 : 0.08;
  }
}

function placeGroupAlongTrack(group: THREE.Group, distM: number, lateralM: number, alignment: TrackAlignment): void {
  const frame = alignment.sample(distM);
  const pt = alignment.toWorldPoint(distM, lateralM, 0, false);
  group.position.set(pt.x, pt.y, pt.z);
  group.rotation.set(0, frame.yaw, 0);
}

export function buildTrackworkRig(scene: THREE.Scene, maxAnisotropy: number): ITrackworkRig {
  return new TrackworkRig(scene, maxAnisotropy);
}

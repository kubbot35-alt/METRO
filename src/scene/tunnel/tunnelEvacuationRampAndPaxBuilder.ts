import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { TrackAlignment } from '../../domain/trackAlignment';
import type { ITunnelEvacuationState } from '../../domain/passengerIntercomAndEvacuationSystem';

export interface TunnelEvacuationRampAndPaxRig {
  root: THREE.Group;
  sync: (
    dtSec: number,
    playerDistanceM: number,
    alignment: TrackAlignment,
    evacState: ITunnelEvacuationState | undefined,
    isOutdoor: boolean
  ) => void;
  dispose: () => void;
}

const EVAC_PAX_COUNT = 6;

function buildSculptedEvacuationRamp(): THREE.Group {
  const rampGroup = new THREE.Group();
  rampGroup.name = 'TunnelEvacuationRamp3D';

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.35,
    metalness: 0.78,
  });
  const yellowStripMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });

  const railGeo = new RoundedBoxGeometry(1.18, 0.08, 0.06, 3, 0.015);
  const leftRail = new THREE.Mesh(railGeo, metalMat);
  leftRail.position.set(0.55, -0.18, -0.34);
  leftRail.rotation.z = -0.32;

  const rightRail = new THREE.Mesh(railGeo, metalMat);
  rightRail.position.set(0.55, -0.18, 0.34);
  rightRail.rotation.z = -0.32;

  const deckGeo = new RoundedBoxGeometry(1.14, 0.03, 0.64, 3, 0.01);
  const deck = new THREE.Mesh(deckGeo, metalMat);
  deck.position.set(0.55, -0.2, 0);
  deck.rotation.z = -0.32;
  rampGroup.add(leftRail, rightRail, deck);

  const rungGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.62, 12);
  rungGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const t = -0.44 + i * 0.175;
    const rung = new THREE.Mesh(rungGeo, yellowStripMat);
    rung.position.set(0.55 + t * Math.cos(0.32), -0.17 - t * Math.sin(0.32), 0);
    rampGroup.add(rung);
  }
  return rampGroup;
}

function buildEvacuatingPassengerFigure(index: number): THREE.Group {
  const pax = new THREE.Group();
  const coatColors = [0x1e3a8a, 0x334155, 0x0f766e, 0x4c1d95, 0x7c2d12, 0x1e293b];
  const torsoMat = new THREE.MeshStandardMaterial({
    color: coatColors[index % coatColors.length],
    roughness: 0.65,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xf1c27d,
    roughness: 0.55,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: 0xa3e635,
    emissive: 0x4d7c0f,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.62, 6, 12), torsoMat);
  torso.position.y = 0.88;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), headMat);
  head.position.y = 1.48;
  const vestBand = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.18, 12), vestMat);
  vestBand.position.y = 0.94;

  pax.add(torso, head, vestBand);
  return pax;
}

export function createTunnelEvacuationRampAndPaxRig(): TunnelEvacuationRampAndPaxRig {
  const root = new THREE.Group();
  root.name = 'TunnelEvacuationRampAndPaxRig';
  root.visible = false;

  const rampGroup = buildSculptedEvacuationRamp();
  rampGroup.position.set(1.28, 1.05, -2.5);
  root.add(rampGroup);

  const emergencyBeaconLight = new THREE.PointLight(0xfffbeb, 0, 26, 1.6);
  emergencyBeaconLight.position.set(1.9, 3.3, -6);
  root.add(emergencyBeaconLight);

  const paxFigures: THREE.Group[] = [];
  const paxProgress: number[] = [];
  for (let i = 0; i < EVAC_PAX_COUNT; i++) {
    const fig = buildEvacuatingPassengerFigure(i);
    fig.visible = false;
    paxFigures.push(fig);
    paxProgress.push(i * 4.2);
    root.add(fig);
  }

  let deployBlend = 0;
  let walkPhase = 0;

  const sync = (
    dtSec: number,
    playerDistanceM: number,
    alignment: TrackAlignment,
    evacState: ITunnelEvacuationState | undefined,
    isOutdoor: boolean
  ): void => {
    const active = Boolean(evacState?.active) && !isOutdoor;
    root.visible = active;
    if (!active || !evacState) {
      return;
    }

    const frame = alignment.sample(playerDistanceM);
    root.position.set(frame.x, frame.y, frame.z);
    root.rotation.set(frame.pitch, frame.yaw, 0);
    emergencyBeaconLight.intensity = evacState.emergencyTunnelLightsOn ? 2.4 : 0.25;

    const targetDeploy = evacState.rampDeployed ? 1 : 0;
    deployBlend += (targetDeploy - deployBlend) * Math.min(1, dtSec * 5.5);
    rampGroup.visible = deployBlend > 0.02;
    rampGroup.scale.set(Math.max(0.05, deployBlend), 1, 1);

    walkPhase += dtSec * 3.8;
    for (let i = 0; i < EVAC_PAX_COUNT; i++) {
      const fig = paxFigures[i];
      fig.visible = evacState.rampDeployed;
      if (!evacState.rampDeployed) continue;
      paxProgress[i] = (paxProgress[i] + dtSec * 1.45) % 28;
      const d = paxProgress[i];
      const bob = Math.abs(Math.sin(walkPhase + i * 1.1)) * 0.05;
      fig.position.set(2.15, 0.52 + bob, -2.5 - d);
    }
  };

  const dispose = (): void => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  return { root, sync, dispose };
}

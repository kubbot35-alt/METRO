import * as THREE from 'three';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import {
  paintTramDriveDiagnosticsScreen,
  paintTramRouteAndCameraScreen,
} from './tramCabDmiPainter';
import { createRoundedPanelGeometry, registerTramVram } from './tramVehicleAssets';

export interface ITramDualScreenConsoleRig {
  readonly group: THREE.Group;
  update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void;
}

function createCroppedCctvPlane(width: number, height: number, key: string): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height);
  const uv = geo.attributes.uv;
  // Crop the center vertical band (v = 0.26..0.74) and mirror U horizontally so the wide CCTV
  // monitor insets match real mirror optics (tram flank on inner edge, platform on outer edge).
  for (let i = 0; i < uv.count; i += 1) {
    uv.setX(i, 1 - uv.getX(i));
    const v = uv.getY(i);
    uv.setY(i, 0.26 + v * 0.48);
  }
  uv.needsUpdate = true;
  return registerTramVram(geo, 'geometry', key);
}

/**
 * Builds the dark matte sculpted dashboard instrument hood with tangible physical depth
 * (recessed backing, protruding upper glare visor, side cheeks, brushed trim) and TWO
 * distinct, cohesive non-duplicating diagnostic screens:
 * - Left: Speedometer, Drive/Traction effort, Brakes & 600V diagnostics
 * - Right: Route, Next Stop, Doors & Live L/P Side-Boarding CCTV Camera feeds
 */
export function createTramDualScreenConsoleRig(params: {
  readonly prefix: string;
  readonly vehicleTitle: (snap: ITramSimulationSnapshot) => string;
  readonly deskMat: THREE.Material;
  readonly bezelMat: THREE.Material;
  readonly trimMat: THREE.Material;
  readonly leftMirrorTex: THREE.Texture;
  readonly rightMirrorTex: THREE.Texture;
}): ITramDualScreenConsoleRig {
  const { prefix, vehicleTitle, deskMat, bezelMat, trimMat, leftMirrorTex, rightMirrorTex } = params;
  const group = new THREE.Group();
  group.position.set(0, 1.59, -2.23);
  group.rotation.x = -0.22;

  // Sculpted recessed matte backplate
  const backplate = new THREE.Mesh(
    createRoundedPanelGeometry(1.04, 0.285, 0.085, 0.022, 0.008),
    deskMat,
  );
  group.add(backplate);

  // Protruding matte upper glare visor & angled side cheeks for real physical depth
  const upperVisor = new THREE.Mesh(
    createRoundedPanelGeometry(1.06, 0.026, 0.145, 0.012, 0.005),
    bezelMat,
  );
  upperVisor.position.set(0, 0.142, 0.042);
  const cheekGeo = createRoundedPanelGeometry(0.024, 0.28, 0.135, 0.01, 0.004);
  const leftCheek = new THREE.Mesh(cheekGeo, bezelMat);
  leftCheek.position.set(-0.52, 0, 0.036);
  const rightCheek = new THREE.Mesh(cheekGeo, bezelMat);
  rightCheek.position.set(0.52, 0, 0.036);
  const centerDivider = new THREE.Mesh(
    createRoundedPanelGeometry(0.018, 0.255, 0.026, 0.004, 0.002),
    bezelMat,
  );
  centerDivider.position.set(0, 0, 0.05);
  const lowerTrim = new THREE.Mesh(
    createRoundedPanelGeometry(1.04, 0.014, 0.032, 0.004, 0.002),
    trimMat,
  );
  lowerTrim.position.set(0, -0.142, 0.045);
  group.add(upperVisor, leftCheek, rightCheek, centerDivider, lowerTrim);

  // Left Screen: Speedometer + Drive & Brakes
  const leftCanvas = document.createElement('canvas');
  leftCanvas.width = 512;
  leftCanvas.height = 256;
  const leftCtx = leftCanvas.getContext('2d');
  const leftTex = registerTramVram(new THREE.CanvasTexture(leftCanvas), 'texture', `${prefix}-dmi-left`);
  leftTex.colorSpace = THREE.SRGBColorSpace;

  // Right Screen: Route, Next Stop, Doors & Live Camera Frame
  const rightCanvas = document.createElement('canvas');
  rightCanvas.width = 512;
  rightCanvas.height = 256;
  const rightCtx = rightCanvas.getContext('2d');
  const rightTex = registerTramVram(new THREE.CanvasTexture(rightCanvas), 'texture', `${prefix}-dmi-right`);
  rightTex.colorSpace = THREE.SRGBColorSpace;

  const screenGeo = registerTramVram(new THREE.PlaneGeometry(0.46, 0.23), 'geometry', `${prefix}-dmi-geo`);
  const leftScreen = new THREE.Mesh(
    screenGeo,
    registerTramVram(new THREE.MeshBasicMaterial({ map: leftTex }), 'material', `${prefix}-dmi-mat-l`),
  );
  leftScreen.position.set(-0.252, 0, 0.052);

  const rightScreen = new THREE.Mesh(
    screenGeo,
    registerTramVram(new THREE.MeshBasicMaterial({ map: rightTex }), 'material', `${prefix}-dmi-mat-r`),
  );
  rightScreen.position.set(0.252, 0, 0.052);

  // Embedded live L/P side-boarding CCTV camera feeds inside the lower frame of the Right Screen
  const cctvGeo = createCroppedCctvPlane(0.206, 0.078, `${prefix}-cctv-inset-geo`);
  const leftCctvInset = new THREE.Mesh(
    cctvGeo,
    registerTramVram(new THREE.MeshBasicMaterial({ map: leftMirrorTex }), 'material', `${prefix}-cctv-l`),
  );
  leftCctvInset.position.set(0.252 - 0.109, -0.064, 0.055);

  const rightCctvInset = new THREE.Mesh(
    cctvGeo,
    registerTramVram(new THREE.MeshBasicMaterial({ map: rightMirrorTex }), 'material', `${prefix}-cctv-r`),
  );
  rightCctvInset.position.set(0.252 + 0.109, -0.064, 0.055);

  group.add(leftScreen, rightScreen, leftCctvInset, rightCctvInset);

  let lastPaintSec = -1;
  let lastLine = '';
  let lastStopId = '';

  return {
    group,
    update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void {
      const stateChanged = snapshot.selectedLine !== lastLine || snapshot.nextStop.id !== lastStopId;
      if (stateChanged || elapsedSec - lastPaintSec >= 0.12) {
        lastPaintSec = elapsedSec;
        lastLine = snapshot.selectedLine;
        lastStopId = snapshot.nextStop.id;
        if (leftCtx) {
          paintTramDriveDiagnosticsScreen(leftCtx, snapshot, vehicleTitle(snapshot));
          leftTex.needsUpdate = true;
        }
        if (rightCtx) {
          paintTramRouteAndCameraScreen(rightCtx, snapshot);
          rightTex.needsUpdate = true;
        }
      }
    },
  };
}

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createScharfenbergCouplerGeometry, safeMergeGeometries } from '../scene/shared/sculptedGeometryUtils';
import {
  VARSOVIA_DIMENSIONS,
  type ISkodaCabLightRef,
  type ISkodaVarsoviaMaterials,
} from './skodaVarsoviaTypes';

function createAerodynamicLowerApron(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-1.18, 0);
  shape.quadraticCurveTo(-1.24, 0.24, -1.04, 0.48);
  shape.lineTo(1.04, 0.48);
  shape.quadraticCurveTo(1.24, 0.24, 1.18, 0);
  shape.quadraticCurveTo(0, -0.09, -1.18, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.34, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.055, bevelSegments: 3, curveSegments: 10,
  });
  geo.translate(0, 0, -0.17);
  geo.computeVertexNormals();
  return geo;
}

function createAerodynamicBrowGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-1.24, -0.12);
  shape.quadraticCurveTo(0, 0.22, 1.24, -0.12);
  shape.lineTo(1.18, -0.24);
  shape.quadraticCurveTo(0, 0.04, -1.18, -0.24);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.62, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 12,
  });
  geo.translate(0, 0, -0.31);
  geo.computeVertexNormals();
  return geo;
}

function addCabSidePillarsAndMirrors(
  cab: THREE.Group,
  m: ISkodaVarsoviaMaterials,
  extraGeos: THREE.BufferGeometry[],
): void {
  const { halfW } = VARSOVIA_DIMENSIONS;
  const sideGeo = new RoundedBoxGeometry(0.24, 2.38, 0.56, 3, 0.065);
  const topCornerGeo = new RoundedBoxGeometry(0.32, 0.28, 0.65, 3, 0.07);
  const bottomCornerGeo = new RoundedBoxGeometry(0.42, 0.26, 0.64, 3, 0.065);
  const stalkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.11, 0.04, 0.08),
    new THREE.Vector3(0.16, 0.02, 0.16),
  ]);
  const stalkGeo = new THREE.TubeGeometry(stalkCurve, 8, 0.014, 8, false);
  const camPodGeo = new RoundedBoxGeometry(0.085, 0.11, 0.16, 2, 0.024);
  extraGeos.push(sideGeo, topCornerGeo, bottomCornerGeo, stalkGeo, camPodGeo);

  for (const s of [-1, 1] as const) {
    const cSide = new THREE.Mesh(sideGeo, m.whiteBody);
    cSide.position.set(s * (halfW - 0.12), 2.24, 0.16);
    cSide.rotation.x = -0.12;
    const cTop = new THREE.Mesh(topCornerGeo, m.whiteBody);
    cTop.position.set(s * (halfW - 0.22), 3.42, 0.02);
    cTop.rotation.z = s * 0.45;
    const cBot = new THREE.Mesh(bottomCornerGeo, m.whiteBody);
    cBot.position.set(s * (halfW - 0.26), 1.06, 0.24);

    const stalk = new THREE.Mesh(stalkGeo, m.blackBand);
    stalk.position.set(s * (halfW - 0.03), 2.86, 0.06);
    stalk.scale.x = s;
    const pod = new THREE.Mesh(camPodGeo, m.blackBand);
    pod.position.set(s * (halfW + 0.14), 2.88, 0.22);
    cab.add(cSide, cTop, cBot, stalk, pod);
  }
}

function addCabGlazingAndWiper(
  cab: THREE.Group,
  m: ISkodaVarsoviaMaterials,
  extraGeos: THREE.BufferGeometry[],
): void {
  const browGeo = createAerodynamicBrowGeo();
  const windshieldGeo = new RoundedBoxGeometry(2.24, 1.56, 0.055, 2, 0.018);
  const gasketGeo = new RoundedBoxGeometry(2.3, 1.62, 0.045, 2, 0.02);
  const wiperArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 1.82, 0.46),
    new THREE.Vector3(0.11, 2.08, 0.43),
    new THREE.Vector3(0.24, 2.38, 0.39),
  ]);
  const wiperBladeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.06, 2.18, 0.415),
    new THREE.Vector3(0.24, 2.38, 0.39),
    new THREE.Vector3(0.41, 2.57, 0.365),
  ]);
  const wiperGeo = safeMergeGeometries([
    new THREE.TubeGeometry(wiperArmCurve, 10, 0.012, 8, false),
    new THREE.TubeGeometry(wiperBladeCurve, 10, 0.015, 8, false),
  ]);
  const deskGeo = new RoundedBoxGeometry(1.95, 0.36, 0.65, 2, 0.045);
  const ledGeo = new THREE.PlaneGeometry(1.66, 0.36);
  extraGeos.push(browGeo, windshieldGeo, gasketGeo, wiperGeo, deskGeo, ledGeo);

  const brow = new THREE.Mesh(browGeo, m.blackBand);
  brow.position.set(0, 3.52, 0.04);
  brow.rotation.x = 0.2;
  const gasket = new THREE.Mesh(gasketGeo, m.blackBand);
  gasket.position.set(0, 2.48, 0.32);
  gasket.rotation.x = -0.14;
  const windshield = new THREE.Mesh(windshieldGeo, m.windshieldGlass);
  windshield.position.set(0, 2.48, 0.345);
  windshield.rotation.x = -0.14;
  const wiper = new THREE.Mesh(wiperGeo, m.blackBand);
  const desk = new THREE.Mesh(deskGeo, m.underframe);
  desk.position.set(0, 1.72, -0.1);
  const ledMesh = new THREE.Mesh(ledGeo, m.ledBoard);
  ledMesh.position.set(0, 3.06, 0.28);
  ledMesh.rotation.x = -0.14;
  cab.add(brow, gasket, windshield, wiper, desk, ledMesh);
}

function addCabFrontMaskAndCoupler(
  cab: THREE.Group,
  m: ISkodaVarsoviaMaterials,
  extraGeos: THREE.BufferGeometry[],
): void {
  const lowerMaskGeo = new RoundedBoxGeometry(2.3, 0.68, 0.46, 3, 0.085);
  const redAccentGeo = new RoundedBoxGeometry(1.58, 0.12, 0.06, 2, 0.022);
  const apronGeo = createAerodynamicLowerApron();
  const couplerGeo = createScharfenbergCouplerGeometry(1);
  extraGeos.push(lowerMaskGeo, redAccentGeo, apronGeo, couplerGeo);

  const lowerMask = new THREE.Mesh(lowerMaskGeo, m.blackBand);
  lowerMask.position.set(0, 1.38, 0.32);
  lowerMask.rotation.x = 0.08;
  const frontRedAccent = new THREE.Mesh(redAccentGeo, m.warsawRed);
  frontRedAccent.position.set(0, 1.32, 0.54);
  const deflector = new THREE.Mesh(apronGeo, m.underframe);
  deflector.position.set(0, 0.54, 0.38);
  deflector.rotation.x = 0.18;
  const coupler = new THREE.Mesh(couplerGeo, m.underframe);
  coupler.position.set(0, 0.66, 0.44);
  cab.add(lowerMask, frontRedAccent, deflector, coupler);
}

function createVolumetricBeams(
  m: ISkodaVarsoviaMaterials,
  extraGeos: THREE.BufferGeometry[],
): THREE.Group {
  const beamGroup = new THREE.Group();
  const coneGeo = new THREE.ConeGeometry(1.25, 11, 16, 1, true);
  coneGeo.translate(0, -5.5, 0);
  coneGeo.rotateX(-Math.PI / 2);
  extraGeos.push(coneGeo);
  for (const s of [-1, 1] as const) {
    const beam = new THREE.Mesh(coneGeo, m.lightBeam);
    beam.position.set(s * 0.88, 1.42, 0.58);
    beam.rotation.x = 0.06;
    beamGroup.add(beam);
  }
  return beamGroup;
}

function addCabLightClusters(
  cab: THREE.Group,
  isFront: boolean,
  m: ISkodaVarsoviaMaterials,
  extraGeos: THREE.BufferGeometry[],
): ISkodaCabLightRef {
  const headMat = isFront ? m.frontHeadlight : m.rearHeadlight;
  const markerMat = isFront ? m.frontMarker : m.rearMarker;
  const podGeo = new RoundedBoxGeometry(0.42, 0.15, 0.1, 2, 0.028);
  const lightGeo = new RoundedBoxGeometry(0.35, 0.095, 0.055, 2, 0.02);
  const topMarkerGeo = new RoundedBoxGeometry(0.26, 0.068, 0.05, 2, 0.018);
  extraGeos.push(podGeo, lightGeo, topMarkerGeo);

  for (const s of [-1, 1] as const) {
    const pod = new THREE.Mesh(podGeo, m.underframe);
    pod.position.set(s * 0.89, 1.42, 0.5);
    pod.rotation.z = s * 0.26;
    const cluster = new THREE.Mesh(lightGeo, headMat);
    cluster.position.set(s * 0.89, 1.42, 0.54);
    cluster.rotation.z = s * 0.26;
    cab.add(pod, cluster);
  }
  const topMarker = new THREE.Mesh(topMarkerGeo, markerMat);
  topMarker.position.set(0, 3.38, 0.35);
  const beamGroup = createVolumetricBeams(m, extraGeos);
  cab.add(topMarker, beamGroup);
  return { headMat, markerMat, spotLight: null, beamGroup };
}

export function buildSkodaCabAssembly(
  dir: 1 | -1,
  materials: ISkodaVarsoviaMaterials,
  extraGeos: THREE.BufferGeometry[],
  _enableSpotLights: boolean,
): { readonly cab: THREE.Group; readonly ref: ISkodaCabLightRef } {
  const cab = new THREE.Group();
  const isFront = dir > 0;
  if (!isFront) cab.rotation.y = Math.PI;
  addCabSidePillarsAndMirrors(cab, materials, extraGeos);
  addCabGlazingAndWiper(cab, materials, extraGeos);
  addCabFrontMaskAndCoupler(cab, materials, extraGeos);
  const ref = addCabLightClusters(cab, isFront, materials, extraGeos);
  return { cab, ref };
}

export function applySkodaCabLightState(
  cabRef: ISkodaCabLightRef | null,
  state: 'white' | 'red' | 'off',
): void {
  if (!cabRef) return;
  const isWhite = state === 'white';
  const isRed = state === 'red';
  cabRef.headMat.color.setHex(isWhite ? 0xffffff : isRed ? 0xff1e27 : 0x1e2228);
  cabRef.headMat.emissive.setHex(isWhite ? 0xf4f9ff : isRed ? 0xff0d18 : 0x000000);
  cabRef.headMat.emissiveIntensity = isWhite ? 1.5 : isRed ? 1.3 : 0;
  cabRef.markerMat.color.setHex(isWhite ? 0xffffff : isRed ? 0x1f1f1f : 0x1e2228);
  cabRef.markerMat.emissive.setHex(isWhite ? 0xffffff : 0x000000);
  cabRef.markerMat.emissiveIntensity = isWhite ? 1.1 : 0;
  if (cabRef.spotLight) cabRef.spotLight.intensity = isWhite ? 42 : 0;
  cabRef.beamGroup.visible = isWhite;
}

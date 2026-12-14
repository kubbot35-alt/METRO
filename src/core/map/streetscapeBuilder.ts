import * as THREE from 'three';
import type { StreetDetailDensityId } from '../../domain/types';
import { registerOsmResource } from './osm3dTexturesAndMaterials';
import {
  createStreetscapeTextureBundle,
  type IMsiSignSpec,
  type WarsawSidewalkStyle,
} from './streetscapeTextures';

export interface IStreetPoseSample {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yawRad: number;
}

export interface IStreetscapeStopMarker {
  readonly sM: number;
  readonly namePl: string;
}

export interface IStreetscapeBuildOptions {
  readonly moduleTag: 'trams' | 'buses';
  readonly corridorName: string;
  readonly totalLengthM: number;
  readonly roadHalfWidthM: number;
  readonly sidewalkStyle: WarsawSidewalkStyle;
  readonly hasCycleLane?: boolean;
  readonly isHistoricZone?: boolean;
  readonly detailDensity?: StreetDetailDensityId;
  readonly msiSigns?: readonly IMsiSignSpec[];
  readonly stopMarkers?: readonly IStreetscapeStopMarker[];
  readonly skipZones?: readonly { readonly fromM: number; readonly toM: number }[];
  readonly getPoseAtS: (sM: number) => IStreetPoseSample;
}

export interface IStreetscapeDensityCounts {
  readonly lampStepM: number;
  readonly includeBollards: boolean;
  readonly includeSignsAndMsi: boolean;
  readonly includeBinsAndBenches: boolean;
  readonly includeCabinetsAndCars: boolean;
  readonly pedestrianCount: number;
}

export interface IWarsawStreetscapeRig {
  readonly group: THREE.Group;
  setNightMode(isNight: boolean): void;
  setWetness(wet01: number): void;
  setDetailDensity(density: StreetDetailDensityId): void;
  update(dtSec: number, isNight: boolean): void;
  dispose(): void;
}

/**
 * Computes deterministic instance & prop tiers from the active streetscape detail setting.
 *
 * @param density - Selected `streetDetailDensity` setting (`low` | `medium` | `high`).
 * @param totalLengthM - Corridor length in meters.
 * @returns Scaled density flags and instance intervals for 60 FPS compliance.
 */
export function computeStreetscapeCountsForDensity(
  density: StreetDetailDensityId,
  totalLengthM: number,
): IStreetscapeDensityCounts {
  const safeLen = Math.max(200, totalLengthM);
  if (density === 'low') {
    return {
      lampStepM: 58,
      includeBollards: false,
      includeSignsAndMsi: false,
      includeBinsAndBenches: false,
      includeCabinetsAndCars: false,
      pedestrianCount: 0,
    };
  }
  if (density === 'medium') {
    return {
      lampStepM: 38,
      includeBollards: true,
      includeSignsAndMsi: true,
      includeBinsAndBenches: true,
      includeCabinetsAndCars: false,
      pedestrianCount: Math.min(28, Math.floor(safeLen / 110)),
    };
  }
  return {
    lampStepM: 28,
    includeBollards: true,
    includeSignsAndMsi: true,
    includeBinsAndBenches: true,
    includeCabinetsAndCars: true,
    pedestrianCount: Math.min(54, Math.floor(safeLen / 65)),
  };
}

function isInSkipZones(s: number, skipZones: readonly { readonly fromM: number; readonly toM: number }[]): boolean {
  for (const z of skipZones) {
    if (s >= z.fromM && s <= z.toM) return true;
  }
  return false;
}

/**
 * Builds a single continuous raised +0.14m sidewalk with chamfered curb bevel and dropped pedestrian ramp zones.
 */
function buildRaisedSidewalkRibbon(
  totalLengthM: number,
  roadHalfWidthM: number,
  sideSign: -1 | 1,
  sidewalkWidthM: number,
  stopMarkers: readonly IStreetscapeStopMarker[],
  skipZones: readonly { readonly fromM: number; readonly toM: number }[],
  getPoseAtS: (sM: number) => IStreetPoseSample,
): { readonly curbGeom: THREE.BufferGeometry; readonly walkGeom: THREE.BufferGeometry } {
  const stepM = 6;
  const count = Math.max(4, Math.floor(totalLengthM / stepM));
  const curbPos: number[] = [];
  const curbNorm: number[] = [];
  const curbUv: number[] = [];
  const curbIdx: number[] = [];

  const walkPos: number[] = [];
  const walkNorm: number[] = [];
  const walkUv: number[] = [];
  const walkIdx: number[] = [];

  const isDroppedCurb = (s: number): number => {
    for (const st of stopMarkers) {
      const d = Math.abs(s - (st.sM - 34));
      if (d < 4.5) return 0.025;
      if (d < 8.5) {
        const t = (d - 4.5) / 4.0;
        return 0.025 + t * (0.14 - 0.025);
      }
    }
    return 0.14;
  };

  for (let i = 0; i <= count; i += 1) {
    const s = Math.min(totalLengthM, i * stepM);
    const pose = getPoseAtS(s);
    const cosY = Math.cos(pose.yawRad);
    const sinY = Math.sin(pose.yawRad);
    const rx = cosY * sideSign;
    const rz = -sinY * sideSign;
    const curbH = isDroppedCurb(s);
    const baseY = pose.y - 0.01;
    const topY = pose.y + curbH;

    // 4-point beveled curb profile: bottom-gutter -> top-chamfer-inner -> top-curb-outer -> walk-outer
    const gX = pose.x + rx * roadHalfWidthM;
    const gZ = pose.z + rz * roadHalfWidthM;
    const cInX = pose.x + rx * (roadHalfWidthM + 0.07);
    const cInZ = pose.z + rz * (roadHalfWidthM + 0.07);
    const cOutX = pose.x + rx * (roadHalfWidthM + 0.24);
    const cOutZ = pose.z + rz * (roadHalfWidthM + 0.24);
    const wOutX = pose.x + rx * (roadHalfWidthM + 0.24 + sidewalkWidthM);
    const wOutZ = pose.z + rz * (roadHalfWidthM + 0.24 + sidewalkWidthM);

    const vCoord = s / 4.5;
    curbPos.push(gX, baseY, gZ, cInX, topY, cInZ, cOutX, topY, cOutZ);
    curbNorm.push(-rx * 0.7, 0.7, -rz * 0.7, 0, 1, 0, 0, 1, 0);
    curbUv.push(0, vCoord, 0.5, vCoord, 1, vCoord);

    walkPos.push(cOutX, topY, cOutZ, wOutX, topY, wOutZ);
    walkNorm.push(0, 1, 0, 0, 1, 0);
    walkUv.push(0, s / 4.0, sidewalkWidthM / 4.0, s / 4.0);

    if (i < count) {
      const sNext = Math.min(totalLengthM, (i + 1) * stepM);
      const midS = (s + sNext) * 0.5;
      if (!isInSkipZones(midS, skipZones)) {
        const cb = i * 3;
        curbIdx.push(cb, cb + 1, cb + 3, cb + 1, cb + 4, cb + 3);
        curbIdx.push(cb + 1, cb + 2, cb + 4, cb + 2, cb + 5, cb + 4);

        const wb = i * 2;
        walkIdx.push(wb, wb + 1, wb + 2, wb + 1, wb + 3, wb + 2);
      }
    }
  }

  const curbGeom = new THREE.BufferGeometry();
  curbGeom.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
  curbGeom.setAttribute('normal', new THREE.Float32BufferAttribute(curbNorm, 3));
  curbGeom.setAttribute('uv', new THREE.Float32BufferAttribute(curbUv, 2));
  curbGeom.setIndex(curbIdx);
  curbGeom.computeVertexNormals();

  const walkGeom = new THREE.BufferGeometry();
  walkGeom.setAttribute('position', new THREE.Float32BufferAttribute(walkPos, 3));
  walkGeom.setAttribute('normal', new THREE.Float32BufferAttribute(walkNorm, 3));
  walkGeom.setAttribute('uv', new THREE.Float32BufferAttribute(walkUv, 2));
  walkGeom.setIndex(walkIdx);

  return { curbGeom, walkGeom };
}

function buildDdrCycleRibbon(
  totalLengthM: number,
  offsetFromCenterM: number,
  widthM: number,
  skipZones: readonly { readonly fromM: number; readonly toM: number }[],
  getPoseAtS: (sM: number) => IStreetPoseSample,
): THREE.BufferGeometry {
  const stepM = 8;
  const count = Math.max(4, Math.floor(totalLengthM / stepM));
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const halfW = widthM * 0.5;

  for (let i = 0; i <= count; i += 1) {
    const s = Math.min(totalLengthM, i * stepM);
    const p = getPoseAtS(s);
    const cosY = Math.cos(p.yawRad);
    const sinY = Math.sin(p.yawRad);
    const lx = p.x + cosY * (offsetFromCenterM - halfW);
    const lz = p.z - sinY * (offsetFromCenterM - halfW);
    const rx = p.x + cosY * (offsetFromCenterM + halfW);
    const rz = p.z - sinY * (offsetFromCenterM + halfW);
    const y = p.y + 0.145;
    pos.push(lx, y, lz, rx, y, rz);
    norm.push(0, 1, 0, 0, 1, 0);
    uv.push(0, s / 6.0, 1, s / 6.0);
    if (i < count) {
      const sNext = Math.min(totalLengthM, (i + 1) * stepM);
      if (!isInSkipZones((s + sNext) * 0.5, skipZones)) {
        const b = i * 2;
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function buildSculptedLampArmGeometry(isHistoric: boolean): THREE.BufferGeometry {
  const pts = isHistoric
    ? [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 4.9, 0),
        new THREE.Vector3(-0.35, 5.45, 0),
        new THREE.Vector3(-0.95, 5.4, 0),
        new THREE.Vector3(-1.25, 4.95, 0),
      ]
    : [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 5.8, 0),
        new THREE.Vector3(-0.6, 6.25, 0),
        new THREE.Vector3(-1.55, 6.15, 0),
      ];
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 16, isHistoric ? 0.085 : 0.075, 7, false);
}

function buildSculptedBenchGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.85, 0);
  shape.lineTo(0.85, 0);
  shape.quadraticCurveTo(0.92, 0.24, 0.85, 0.45);
  shape.lineTo(-0.85, 0.45);
  shape.quadraticCurveTo(-0.92, 0.24, -0.85, 0);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.48, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
  g.translate(0, 0.16, -0.24);
  return g;
}

function buildSculptedCarBodyGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-2.15, 0.22);
  shape.lineTo(2.1, 0.22);
  shape.quadraticCurveTo(2.2, 0.56, 1.95, 0.72);
  shape.lineTo(1.15, 0.84);
  shape.lineTo(0.55, 1.38);
  shape.lineTo(-0.95, 1.38);
  shape.lineTo(-1.68, 0.88);
  shape.quadraticCurveTo(-2.18, 0.8, -2.15, 0.22);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1.72, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 });
  g.translate(0, 0, -0.86);
  g.rotateY(Math.PI * 0.5);
  return g;
}

interface IPedestrianAgent {
  sM: number;
  dir: 1 | -1;
  speedMs: number;
  sideSign: -1 | 1;
  lateralOffsetM: number;
  phase: number;
}

/**
 * Builds and manages the high-detail Warsaw 3D Streetscape rig (raised sidewalks, lowered crossings,
 * cycle lanes, street lamps / pastorały, road markings, bollards, bins, benches, MSI street signs,
 * Polish traffic signs, parked cars, and animated sidewalk pedestrians).
 *
 * @param options - Corridor dimensions, district sidewalk style, pose sampler, and stop markers.
 * @returns Manageable Three.js rig respecting density presets and VRAM disposal.
 */
export function createWarsawStreetscapeRig(options: IStreetscapeBuildOptions): IWarsawStreetscapeRig {
  const {
    moduleTag,
    corridorName,
    totalLengthM,
    roadHalfWidthM,
    sidewalkStyle,
    hasCycleLane = false,
    isHistoricZone = false,
    msiSigns,
    stopMarkers = [],
    skipZones = [],
    getPoseAtS,
  } = options;

  let activeDensity: StreetDetailDensityId = options.detailDensity ?? 'high';
  const rootGroup = new THREE.Group();
  rootGroup.name = `warsaw-streetscape-${corridorName}`;

  const texBundle = createStreetscapeTextureBundle(sidewalkStyle, moduleTag, msiSigns);
  const regGeo = <T extends THREE.BufferGeometry>(g: T, label: string): T =>
    registerOsmResource(moduleTag, 'geometry', label, g);
  const regMat = <T extends THREE.Material>(m: T, label: string): T =>
    registerOsmResource(moduleTag, 'material', label, m);

  // Materials
  const sidewalkMat = regMat(
    new THREE.MeshStandardMaterial({
      map: texBundle.sidewalkAlbedo,
      roughnessMap: texBundle.sidewalkRoughness,
      roughness: 0.86,
      metalness: 0.05,
    }),
    'sidewalk-mat',
  );
  const curbMat = regMat(
    new THREE.MeshStandardMaterial({
      map: texBundle.curbAlbedo,
      roughness: 0.82,
      metalness: 0.08,
    }),
    'curb-mat',
  );
  const cycleLaneMat = regMat(
    new THREE.MeshStandardMaterial({
      map: texBundle.cycleLaneAlbedo,
      roughness: 0.72,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    'cycle-ddr-mat',
  );
  const crosswalkMat = regMat(
    new THREE.MeshStandardMaterial({
      map: texBundle.crosswalkAlbedo,
      transparent: true,
      roughness: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
    'crosswalk-mat',
  );
  const arrowMat = regMat(
    new THREE.MeshStandardMaterial({
      map: texBundle.roadArrowAlbedo,
      transparent: true,
      roughness: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
    'arrow-mat',
  );
  const drainMat = regMat(
    new THREE.MeshStandardMaterial({
      map: texBundle.drainGrateAlbedo,
      roughness: 0.55,
      metalness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    'drain-mat',
  );
  const lampMetalMat = regMat(
    new THREE.MeshStandardMaterial({
      color: isHistoricZone ? 0x163022 : 0x52606e,
      roughness: 0.42,
      metalness: 0.72,
    }),
    'lamp-metal-mat',
  );
  const lampGlobeMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff4d2,
      emissive: 0xfde68a,
      emissiveIntensity: 0.25,
      roughness: 0.25,
    }),
    'lamp-globe-mat',
  );
  const bollardMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.45 }),
    'bollard-mat',
  );
  const bollardBandMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.3 }),
    'bollard-band-mat',
  );
  const guardRailMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, metalness: 0.35 }),
    'guardrail-mat',
  );
  const benchMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.78, metalness: 0.1 }),
    'bench-mat',
  );
  const binMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6, metalness: 0.5 }),
    'bin-mat',
  );
  const cabinetMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.52, metalness: 0.4 }),
    'cabinet-mat',
  );
  const parkedCarMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.34, metalness: 0.65 }),
    'parked-car-mat',
  );
  const pedCoatMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82, metalness: 0.05 }),
    'ped-coat-mat',
  );
  const pedHeadMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0xe2b49a, roughness: 0.75 }),
    'ped-head-mat',
  );
  const haloSpriteMat = regMat(
    new THREE.SpriteMaterial({
      map: texBundle.lampHaloSpriteTex,
      color: 0xffe4a0,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    'lamp-halo-mat',
  );

  // Shared sculpted geometries (NO raw BoxGeometry)
  const lampArmGeo = regGeo(buildSculptedLampArmGeometry(isHistoricZone), 'lamp-arm-geo');
  const lampGlobeGeo = regGeo(new THREE.SphereGeometry(isHistoricZone ? 0.22 : 0.18, 10, 8), 'lamp-globe-geo');
  const bollardShaftGeo = regGeo(new THREE.CylinderGeometry(0.06, 0.075, 0.92, 10), 'bollard-shaft-geo');
  const bollardBandGeo = regGeo(new THREE.CylinderGeometry(0.064, 0.064, 0.18, 10), 'bollard-band-geo');
  const railGeo = regGeo(new THREE.CylinderGeometry(0.032, 0.032, 2.0, 8), 'guard-rail-geo');
  railGeo.rotateZ(Math.PI * 0.5);
  const benchGeo = regGeo(buildSculptedBenchGeometry(), 'bench-geo');
  const binGeo = regGeo(new THREE.CylinderGeometry(0.22, 0.18, 0.82, 12), 'bin-geo');
  const cabinetGeo = regGeo(
    new THREE.ExtrudeGeometry(
      (() => {
        const s = new THREE.Shape();
        s.moveTo(-0.35, 0);
        s.lineTo(0.35, 0);
        s.lineTo(0.35, 1.35);
        s.lineTo(-0.35, 1.35);
        s.closePath();
        return s;
      })(),
      { depth: 0.4, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 },
    ),
    'cabinet-geo',
  );
  const carGeo = regGeo(buildSculptedCarBodyGeometry(), 'parked-car-geo');
  const pedTorsoGeo = regGeo(new THREE.CapsuleGeometry(0.21, 0.85, 6, 8), 'ped-torso-geo');
  const pedHeadGeo = regGeo(new THREE.SphereGeometry(0.14, 8, 8), 'ped-head-geo');
  const crosswalkGeo = regGeo(new THREE.PlaneGeometry(roadHalfWidthM * 1.85, 3.6), 'crosswalk-geo');
  crosswalkGeo.rotateX(-Math.PI * 0.5);
  const arrowGeo = regGeo(new THREE.PlaneGeometry(1.5, 3.4), 'arrow-geo');
  arrowGeo.rotateX(-Math.PI * 0.5);
  const drainGeo = regGeo(new THREE.PlaneGeometry(0.65, 0.65), 'drain-geo');
  drainGeo.rotateX(-Math.PI * 0.5);
  const signPostGeo = regGeo(new THREE.CylinderGeometry(0.04, 0.04, 2.75, 8), 'sign-post-geo');
  const signPlateGeo = regGeo(new THREE.PlaneGeometry(0.65, 0.65), 'sign-plate-geo');
  const msiPlateGeo = regGeo(new THREE.PlaneGeometry(1.1, 0.54), 'msi-plate-geo');

  const signD6Mat = regMat(new THREE.MeshStandardMaterial({ map: texBundle.signPedestrianTex, roughness: 0.45, side: THREE.DoubleSide }), 'sign-d6-mat');
  const signD15Mat = regMat(new THREE.MeshStandardMaterial({ map: texBundle.signStopTex, roughness: 0.45, side: THREE.DoubleSide }), 'sign-d15-mat');
  const signB33Mat = regMat(new THREE.MeshStandardMaterial({ map: texBundle.signSpeed50Tex, roughness: 0.45, side: THREE.DoubleSide, transparent: true }), 'sign-b33-mat');
  const msiMats = texBundle.msiTextures.map((tex, i) =>
    regMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, side: THREE.DoubleSide }), `msi-mat-${i}`),
  );

  // Permanent continuous sidewalks + optional DDR cycle lane (skipping isolated depot/loop zones)
  const sidewalkWidth = 3.8;
  const leftSw = buildRaisedSidewalkRibbon(totalLengthM, roadHalfWidthM, -1, sidewalkWidth, stopMarkers, skipZones, getPoseAtS);
  const rightSw = buildRaisedSidewalkRibbon(totalLengthM, roadHalfWidthM, 1, sidewalkWidth, stopMarkers, skipZones, getPoseAtS);
  const leftCurbMesh = new THREE.Mesh(regGeo(leftSw.curbGeom, 'left-curb'), curbMat);
  const leftWalkMesh = new THREE.Mesh(regGeo(leftSw.walkGeom, 'left-walk'), sidewalkMat);
  const rightCurbMesh = new THREE.Mesh(regGeo(rightSw.curbGeom, 'right-curb'), curbMat);
  const rightWalkMesh = new THREE.Mesh(regGeo(rightSw.walkGeom, 'right-walk'), sidewalkMat);
  [leftCurbMesh, leftWalkMesh, rightCurbMesh, rightWalkMesh].forEach((m) => {
    m.receiveShadow = true;
    rootGroup.add(m);
  });

  if (hasCycleLane) {
    const cycleOffset = roadHalfWidthM + 0.28 + 1.05;
    const cycleGeom = regGeo(buildDdrCycleRibbon(totalLengthM, cycleOffset, 1.9, skipZones, getPoseAtS), 'ddr-cycle-lane');
    const cycleMesh = new THREE.Mesh(cycleGeom, cycleLaneMat);
    cycleMesh.receiveShadow = true;
    rootGroup.add(cycleMesh);
  }

  // Dynamic detail sub-group rebuilt on density changes
  const detailGroup = new THREE.Group();
  detailGroup.name = 'streetscape-detail-instances';
  rootGroup.add(detailGroup);

  const haloSprites: THREE.Sprite[] = [];
  let pedTorsoInst: THREE.InstancedMesh | null = null;
  let pedHeadInst: THREE.InstancedMesh | null = null;
  let pedAgents: IPedestrianAgent[] = [];
  let elapsedSec = 0;

  const dummy = new THREE.Object3D();

  function populateDetails(density: StreetDetailDensityId): void {
    while (detailGroup.children.length > 0) {
      detailGroup.remove(detailGroup.children[0]);
    }
    haloSprites.length = 0;
    pedTorsoInst = null;
    pedHeadInst = null;
    pedAgents = [];

    const cfg = computeStreetscapeCountsForDensity(density, totalLengthM);
    const addInst = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      transforms: readonly THREE.Matrix4[],
      colors?: readonly THREE.Color[],
      castShadow = false,
      receiveShadow = true,
    ): THREE.InstancedMesh | null => {
      if (transforms.length === 0) return null;
      const inst = new THREE.InstancedMesh(geo, mat, transforms.length);
      inst.frustumCulled = false;
      inst.castShadow = castShadow;
      inst.receiveShadow = receiveShadow;
      transforms.forEach((m, idx) => {
        inst.setMatrixAt(idx, m);
        if (colors && colors[idx]) inst.setColorAt(idx, colors[idx]);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      detailGroup.add(inst);
      return inst;
    };

    // 1. Street Lamps & Historic Pastorały
    const lampArmMats: THREE.Matrix4[] = [];
    const lampGlobeMats: THREE.Matrix4[] = [];
    const lampOffset = roadHalfWidthM + 0.55;
    for (let s = 35; s < totalLengthM - 25; s += cfg.lampStepM) {
      if (isInSkipZones(s, skipZones)) continue;
      const p = getPoseAtS(s);
      const cosY = Math.cos(p.yawRad);
      const sinY = Math.sin(p.yawRad);
      for (const side of [-1, 1] as const) {
        const px = p.x + cosY * lampOffset * side;
        const pz = p.z - sinY * lampOffset * side;
        const yaw = side === 1 ? p.yawRad : p.yawRad + Math.PI;
        dummy.position.set(px, p.y + 0.14, pz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampArmMats.push(dummy.matrix.clone());

        const gOff = isHistoricZone ? -1.25 : -1.55;
        const gY = isHistoricZone ? 4.88 : 6.1;
        const gx = px + Math.cos(yaw) * gOff;
        const gz = pz - Math.sin(yaw) * gOff;
        dummy.position.set(gx, p.y + gY, gz);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        lampGlobeMats.push(dummy.matrix.clone());

        if (s % (cfg.lampStepM * 2) === 35 && haloSprites.length < 70) {
          const sp = new THREE.Sprite(haloSpriteMat);
          sp.position.set(gx, p.y + gY - 0.1, gz);
          sp.scale.set(5.2, 5.2, 1);
          detailGroup.add(sp);
          haloSprites.push(sp);
        }
      }
    }
    addInst(lampArmGeo, lampMetalMat, lampArmMats, undefined, true, true);
    addInst(lampGlobeGeo, lampGlobeMat, lampGlobeMats, undefined, false, false);

    // 2. P-10 Crosswalks, P-8 Lane Arrows & Drain Grates (strictly outside skipZones)
    const cwMats: THREE.Matrix4[] = [];
    const arrowMats: THREE.Matrix4[] = [];
    const drainMats: THREE.Matrix4[] = [];
    for (const st of stopMarkers) {
      const sCw = Math.max(12, st.sM - 34);
      if (isInSkipZones(sCw, skipZones) || isInSkipZones(st.sM, skipZones)) continue;
      const p = getPoseAtS(sCw);
      dummy.position.set(p.x, p.y + 0.08, p.z);
      dummy.rotation.set(0, p.yawRad, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      cwMats.push(dummy.matrix.clone());

      const sArr = Math.max(8, st.sM - 52);
      if (!isInSkipZones(sArr, skipZones)) {
        const pArr = getPoseAtS(sArr);
        dummy.position.set(pArr.x + Math.cos(pArr.yawRad) * 2.2, pArr.y + 0.08, pArr.z - Math.sin(pArr.yawRad) * 2.2);
        dummy.rotation.set(0, pArr.yawRad, 0);
        dummy.updateMatrix();
        arrowMats.push(dummy.matrix.clone());
      }
    }
    for (let s = 42; s < totalLengthM - 20; s += 46) {
      if (isInSkipZones(s, skipZones)) continue;
      const p = getPoseAtS(s);
      const cosY = Math.cos(p.yawRad);
      const sinY = Math.sin(p.yawRad);
      for (const side of [-1, 1] as const) {
        dummy.position.set(p.x + cosY * (roadHalfWidthM - 0.55) * side, p.y + 0.075, p.z - sinY * (roadHalfWidthM - 0.55) * side);
        dummy.rotation.set(0, p.yawRad, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        drainMats.push(dummy.matrix.clone());
      }
    }
    addInst(crosswalkGeo, crosswalkMat, cwMats);
    addInst(arrowGeo, arrowMat, arrowMats);
    addInst(drainGeo, drainMat, drainMats);

    // 3. Bollards & Guardrails near crossings
    if (cfg.includeBollards) {
      const bolShafts: THREE.Matrix4[] = [];
      const bolBands: THREE.Matrix4[] = [];
      const rails: THREE.Matrix4[] = [];
      const bOff = roadHalfWidthM + 0.42;
      for (const st of stopMarkers) {
        if (isInSkipZones(st.sM, skipZones)) continue;
        for (let k = -3; k <= 3; k += 1) {
          if (k === 0) continue;
          const sB = Math.max(10, Math.min(totalLengthM - 10, st.sM - 34 + k * 2.4));
          if (isInSkipZones(sB, skipZones)) continue;
          const p = getPoseAtS(sB);
          const cosY = Math.cos(p.yawRad);
          const sinY = Math.sin(p.yawRad);
          for (const side of [-1, 1] as const) {
            const bx = p.x + cosY * bOff * side;
            const bz = p.z - sinY * bOff * side;
            dummy.position.set(bx, p.y + 0.6, bz);
            dummy.rotation.set(0, p.yawRad, 0);
            dummy.updateMatrix();
            bolShafts.push(dummy.matrix.clone());

            dummy.position.set(bx, p.y + 0.92, bz);
            dummy.updateMatrix();
            bolBands.push(dummy.matrix.clone());

            if (Math.abs(k) === 2) {
              dummy.position.set(bx, p.y + 0.88, bz);
              dummy.rotation.set(0, p.yawRad + Math.PI * 0.5, 0);
              dummy.updateMatrix();
              rails.push(dummy.matrix.clone());
            }
          }
        }
      }
      addInst(bollardShaftGeo, bollardMat, bolShafts);
      addInst(bollardBandGeo, bollardBandMat, bolBands);
      addInst(railGeo, guardRailMat, rails);
    }

    // 4. Vertical Polish Signs (D-6, D-15, B-33) & Warsaw MSI Street Name Plates
    if (cfg.includeSignsAndMsi) {
      const postMats: THREE.Matrix4[] = [];
      const d6Mats: THREE.Matrix4[] = [];
      const d15Mats: THREE.Matrix4[] = [];
      const b33Mats: THREE.Matrix4[] = [];
      const msiBuckets: THREE.Matrix4[][] = msiMats.map(() => []);
      const sOff = roadHalfWidthM + 0.68;

      stopMarkers.forEach((st, idx) => {
        if (isInSkipZones(st.sM, skipZones)) return;
        const sSign = Math.max(10, st.sM - 38);
        if (isInSkipZones(sSign, skipZones)) return;
        const p = getPoseAtS(sSign);
        const px = p.x + Math.cos(p.yawRad) * sOff;
        const pz = p.z - Math.sin(p.yawRad) * sOff;
        dummy.position.set(px, p.y + 1.5, pz);
        dummy.rotation.set(0, p.yawRad, 0);
        dummy.updateMatrix();
        postMats.push(dummy.matrix.clone());

        dummy.position.set(px, p.y + 2.55, pz);
        dummy.updateMatrix();
        d6Mats.push(dummy.matrix.clone());

        // Stop sign D-15 at platform entry
        const pStop = getPoseAtS(st.sM - 10);
        const sx = pStop.x + Math.cos(pStop.yawRad) * sOff;
        const sz = pStop.z - Math.sin(pStop.yawRad) * sOff;
        dummy.position.set(sx, pStop.y + 1.5, sz);
        dummy.rotation.set(0, pStop.yawRad, 0);
        dummy.updateMatrix();
        postMats.push(dummy.matrix.clone());
        dummy.position.set(sx, pStop.y + 2.52, sz);
        dummy.updateMatrix();
        d15Mats.push(dummy.matrix.clone());

        // B-33 50 km/h & MSI plate
        const pMsi = getPoseAtS(Math.min(totalLengthM - 15, st.sM + 26));
        const mx = pMsi.x + Math.cos(pMsi.yawRad) * sOff;
        const mz = pMsi.z - Math.sin(pMsi.yawRad) * sOff;
        dummy.position.set(mx, pMsi.y + 1.5, mz);
        dummy.rotation.set(0, pMsi.yawRad, 0);
        dummy.updateMatrix();
        postMats.push(dummy.matrix.clone());

        if (idx % 2 === 0) {
          dummy.position.set(mx, pMsi.y + 2.55, mz);
          dummy.updateMatrix();
          b33Mats.push(dummy.matrix.clone());
        } else if (msiBuckets.length > 0) {
          dummy.position.set(mx, pMsi.y + 2.48, mz);
          dummy.updateMatrix();
          msiBuckets[idx % msiBuckets.length].push(dummy.matrix.clone());
        }
      });

      addInst(signPostGeo, bollardMat, postMats);
      addInst(signPlateGeo, signD6Mat, d6Mats);
      addInst(signPlateGeo, signD15Mat, d15Mats);
      addInst(signPlateGeo, signB33Mat, b33Mats);
      msiBuckets.forEach((list, idx) => addInst(msiPlateGeo, msiMats[idx], list));
    }

    // 5. Benches & City Trash Bins along sidewalks
    if (cfg.includeBinsAndBenches) {
      const benchMats: THREE.Matrix4[] = [];
      const binMats: THREE.Matrix4[] = [];
      const furOff = roadHalfWidthM + 2.7;
      for (const st of stopMarkers) {
        if (isInSkipZones(st.sM, skipZones)) continue;
        const p = getPoseAtS(st.sM - 6);
        const cosY = Math.cos(p.yawRad);
        const sinY = Math.sin(p.yawRad);
        dummy.position.set(p.x + cosY * furOff, p.y + 0.14, p.z - sinY * furOff);
        dummy.rotation.set(0, p.yawRad + Math.PI * 0.5, 0);
        dummy.updateMatrix();
        benchMats.push(dummy.matrix.clone());

        dummy.position.set(p.x + cosY * (furOff - 0.6), p.y + 0.55, p.z - sinY * (furOff - 0.6) - 2.0);
        dummy.rotation.set(0, p.yawRad, 0);
        dummy.updateMatrix();
        binMats.push(dummy.matrix.clone());
      }
      addInst(benchGeo, benchMat, benchMats, undefined, true, true);
      addInst(binGeo, binMat, binMats, undefined, true, true);
    }

    // 6. Traffic/Tech Cabinets & Parked Cars (high density, strictly outside skipZones)
    if (cfg.includeCabinetsAndCars) {
      const cabMats: THREE.Matrix4[] = [];
      const carMats: THREE.Matrix4[] = [];
      const carColors: THREE.Color[] = [];
      const carPalette = [0x64748b, 0x334155, 0x94a3b8, 0x1e3a8a, 0x7f1d1d, 0x0f172a];

      for (let s = 95; s < totalLengthM - 60; s += 130) {
        if (isInSkipZones(s, skipZones)) continue;
        const p = getPoseAtS(s);
        const cosY = Math.cos(p.yawRad);
        const sinY = Math.sin(p.yawRad);
        dummy.position.set(p.x - cosY * (roadHalfWidthM + 2.9), p.y + 0.14, p.z + sinY * (roadHalfWidthM + 2.9));
        dummy.rotation.set(0, p.yawRad, 0);
        dummy.updateMatrix();
        cabMats.push(dummy.matrix.clone());
      }
      for (let s = 140; s < totalLengthM - 90; s += 88) {
        if (isInSkipZones(s, skipZones)) continue;
        // Keep away from stop zones
        if (stopMarkers.some((st) => Math.abs(st.sM - s) < 42)) continue;
        const p = getPoseAtS(s);
        const cosY = Math.cos(p.yawRad);
        const sinY = Math.sin(p.yawRad);
        dummy.position.set(p.x - cosY * (roadHalfWidthM + 2.4), p.y + 0.14, p.z + sinY * (roadHalfWidthM + 2.4));
        dummy.rotation.set(0, p.yawRad, 0);
        dummy.updateMatrix();
        carMats.push(dummy.matrix.clone());
        carColors.push(new THREE.Color(carPalette[carMats.length % carPalette.length]));
      }
      addInst(cabinetGeo, cabinetMat, cabMats, undefined, true, true);
      addInst(carGeo, parkedCarMat, carMats, carColors, true, true);
    }

    // 7. Animated Sidewalk Pedestrians (strictly outside raised curb and outside skipZones)
    const minPedS = skipZones.reduce((acc, z) => (z.fromM <= 10 ? Math.max(acc, z.toM + 10) : acc), 20);
    const maxPedS = skipZones.reduce((acc, z) => (z.toM >= totalLengthM - 20 ? Math.min(acc, z.fromM - 10) : acc), totalLengthM - 20);
    if (cfg.pedestrianCount > 0 && maxPedS > minPedS + 40) {
      const pedColors = [0x334155, 0x1e3a8a, 0x7f1d1d, 0x0f766e, 0x92400e, 0x374151];
      const torsoCols: THREE.Color[] = [];
      const initMats: THREE.Matrix4[] = [];
      for (let i = 0; i < cfg.pedestrianCount; i += 1) {
        const sM = minPedS + (i / cfg.pedestrianCount) * (maxPedS - minPedS);
        const sideSign: -1 | 1 = i % 2 === 0 ? 1 : -1;
        const lateralOffsetM = roadHalfWidthM + 1.55 + ((i * 37) % 15) * 0.1;
        pedAgents.push({
          sM,
          dir: i % 3 === 0 ? -1 : 1,
          speedMs: 1.15 + (i % 4) * 0.18,
          sideSign,
          lateralOffsetM,
          phase: i * 0.7,
        });
        torsoCols.push(new THREE.Color(pedColors[i % pedColors.length]));
        dummy.position.set(0, 0, 0);
        dummy.updateMatrix();
        initMats.push(dummy.matrix.clone());
      }
      pedTorsoInst = addInst(pedTorsoGeo, pedCoatMat, initMats, torsoCols, true, true);
      pedHeadInst = addInst(pedHeadGeo, pedHeadMat, initMats, undefined, true, true);
    }
  }

  populateDetails(activeDensity);

  const pedClampMinS = skipZones.reduce((acc, z) => (z.fromM <= 10 ? Math.max(acc, z.toM + 8) : acc), 12);
  const pedClampMaxS = skipZones.reduce((acc, z) => (z.toM >= totalLengthM - 20 ? Math.min(acc, z.fromM - 8) : acc), totalLengthM - 12);

  function updatePedestrians(dtSec: number): void {
    if (!pedTorsoInst || !pedHeadInst || pedAgents.length === 0) return;
    elapsedSec += dtSec;
    for (let i = 0; i < pedAgents.length; i += 1) {
      const a = pedAgents[i];
      a.sM += a.dir * a.speedMs * dtSec;
      if (a.sM > pedClampMaxS) a.dir = -1;
      else if (a.sM < pedClampMinS) a.dir = 1;

      const p = getPoseAtS(a.sM);
      const cosY = Math.cos(p.yawRad);
      const sinY = Math.sin(p.yawRad);
      const px = p.x + cosY * a.lateralOffsetM * a.sideSign;
      const pz = p.z - sinY * a.lateralOffsetM * a.sideSign;
      const bob = Math.abs(Math.sin(elapsedSec * 5.2 + a.phase)) * 0.04;

      dummy.position.set(px, p.y + 0.72 + bob, pz);
      dummy.rotation.set(0, p.yawRad + (a.dir > 0 ? 0 : Math.PI), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pedTorsoInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px, p.y + 1.58 + bob, pz);
      dummy.updateMatrix();
      pedHeadInst.setMatrixAt(i, dummy.matrix);
    }
    pedTorsoInst.instanceMatrix.needsUpdate = true;
    pedHeadInst.instanceMatrix.needsUpdate = true;
  }

  return {
    group: rootGroup,
    setNightMode(isNight: boolean): void {
      lampGlobeMat.emissiveIntensity = isNight ? 1.85 : 0.15;
      haloSpriteMat.opacity = isNight ? 0.42 : 0.0;
    },
    setWetness(wet01: number): void {
      const clamped = Math.max(0, Math.min(1, wet01));
      sidewalkMat.roughness = 0.86 - clamped * 0.46;
      curbMat.roughness = 0.82 - clamped * 0.35;
    },
    setDetailDensity(density: StreetDetailDensityId): void {
      if (density === activeDensity) return;
      activeDensity = density;
      populateDetails(density);
    },
    update(dtSec: number, isNight: boolean): void {
      lampGlobeMat.emissiveIntensity = isNight ? 1.85 : 0.15;
      haloSpriteMat.opacity = isNight ? 0.42 : 0.0;
      updatePedestrians(Math.min(0.05, dtSec));
    },
    dispose(): void {
      while (detailGroup.children.length > 0) {
        detailGroup.remove(detailGroup.children[0]);
      }
      while (rootGroup.children.length > 0) {
        rootGroup.remove(rootGroup.children[0]);
      }
    },
  };
}

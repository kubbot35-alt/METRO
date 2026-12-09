import * as THREE from 'three';
import { coreAssetRegistry } from '../assets/assetRegistry';
import type { TransportModuleId } from '../contracts/transportModule';
import type { IDynamicCityEventState } from './livingWarsawTypes';

function reg<T extends { dispose: () => void }>(
  moduleTag: TransportModuleId,
  asset: T,
  kind: 'geometry' | 'material' | 'texture',
  label: string,
): T {
  coreAssetRegistry.register(moduleTag, label, asset, kind);
  return asset;
}

/**
 * Creates a beveled rounded 3D extrusion without using raw BoxGeometry.
 */
function makeBeveledHullGeometry(
  moduleTag: TransportModuleId,
  width: number,
  height: number,
  depth: number,
  radius: number,
  bevel: number,
  label: string,
): THREE.ExtrudeGeometry {
  const hw = width * 0.5 - bevel;
  const hh = height * 0.5 - bevel;
  const r = Math.min(radius, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, depth - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.center();
  return reg(moduleTag, geo, 'geometry', label);
}

export interface IWinterSnowParticleRig {
  readonly points: THREE.Points;
  update(active: boolean, centerX: number, centerY: number, centerZ: number, dtSec: number): void;
}

/**
 * Creates a pre-allocated THREE.Points snow particle system (zero per-frame heap allocations).
 *
 * @param moduleTag - Owning module identifier for deterministic VRAM cleanup.
 * @param count - Pre-allocated snowflake vertex count.
 * @returns Reusable snow particle rig.
 */
export function createWinterSnowParticleRig(
  moduleTag: TransportModuleId,
  count = 420,
): IWinterSnowParticleRig {
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 76;
    positions[i * 3 + 1] = Math.random() * 26;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    speeds[i] = 3.2 + Math.random() * 3.8;
  }

  const geo = reg(moduleTag, new THREE.BufferGeometry(), 'geometry', 'winter-snow-geo');
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);

  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, 'rgba(248, 250, 252, 0.95)');
    grad.addColorStop(0.5, 'rgba(226, 232, 240, 0.55)');
    grad.addColorStop(1, 'rgba(226, 232, 240, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);
  }
  const tex = reg(moduleTag, new THREE.CanvasTexture(canvas), 'texture', 'winter-snow-tex');

  const mat = reg(
    moduleTag,
    new THREE.PointsMaterial({
      map: tex,
      size: 0.34,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    'material',
    'winter-snow-mat',
  );

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.visible = false;

  return {
    points,
    update(active: boolean, centerX: number, centerY: number, centerZ: number, dtSec: number): void {
      points.visible = active;
      if (!active) return;
      points.position.set(centerX, centerY, centerZ);
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < count; i += 1) {
        const idx = i * 3;
        arr[idx + 1] -= speeds[i] * dtSec;
        arr[idx] -= Math.sin(i * 0.7 + arr[idx + 1]) * 0.65 * dtSec;
        if (arr[idx + 1] < -1.5) {
          arr[idx + 1] = 24;
          arr[idx] = ((i * 19.7) % 76) - 38;
        }
      }
      posAttr.needsUpdate = true;
    },
  };
}

export interface IPantographArcSpriteRig {
  readonly sprite: THREE.Sprite;
  update(active: boolean, x: number, y: number, z: number, intensity: number): void;
}

/**
 * Creates a lightweight additive THREE.Sprite for electric pantograph arcing sparks (ZERO PointLights).
 */
export function createPantographArcSpriteRig(moduleTag: TransportModuleId): IPantographArcSpriteRig {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.28, 'rgba(125, 211, 252, 0.92)');
    grad.addColorStop(0.65, 'rgba(56, 189, 248, 0.32)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = reg(moduleTag, new THREE.CanvasTexture(canvas), 'texture', 'panto-arc-tex');
  const mat = reg(
    moduleTag,
    new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    'material',
    'panto-arc-mat',
  );
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.4, 1.4, 1);
  sprite.visible = false;

  return {
    sprite,
    update(active: boolean, x: number, y: number, z: number, intensity: number): void {
      const clamped = Math.max(0, Math.min(1, intensity));
      sprite.visible = active && clamped > 0.05;
      if (!sprite.visible) return;
      sprite.position.set(x, y, z);
      mat.opacity = clamped;
      const s = 0.85 + clamped * 0.95;
      sprite.scale.set(s, s, 1);
    },
  };
}

export interface ILivingIncidentRig {
  readonly group: THREE.Group;
  update(
    eventState: IDynamicCityEventState,
    sampleFn: (sM: number) => {
      readonly x: number;
      readonly y: number;
      readonly z: number;
      readonly yawRad: number;
      readonly pitchRad: number;
    },
    elapsedSec: number,
  ): void;
}

/**
 * Creates sculpted 3D incident actors (Ambulance/Firetruck, Broken Hazard Car, ZTM NR Patrol Car,
 * and Tram Iron Switch Bar) using beveled ExtrudeGeometry & CylinderGeometry (zero raw BoxGeometry, zero PointLights).
 */
export function createLivingIncidentRig(
  moduleTag: TransportModuleId,
  mode: 'trams' | 'buses',
): ILivingIncidentRig {
  const group = new THREE.Group();

  const wheelGeo = reg(moduleTag, new THREE.CylinderGeometry(0.36, 0.36, 0.24, 14), 'geometry', 'inc-wheel');
  wheelGeo.rotateZ(Math.PI * 0.5);
  const wheelMat = reg(
    moduleTag,
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 }),
    'material',
    'inc-wheel-mat',
  );

  // 1. Sculpted Emergency Vehicle (Ambulance / Firetruck)
  const emergencyGroup = new THREE.Group();
  const emerBodyMat = reg(
    moduleTag,
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.18 }),
    'material',
    'emer-body-mat',
  );
  const emerRedStripeMat = reg(
    moduleTag,
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }),
    'material',
    'emer-stripe-mat',
  );
  const blueBeaconMat = reg(
    moduleTag,
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.4 }),
    'material',
    'emer-blue-beacon',
  );
  const emerBox = new THREE.Mesh(
    makeBeveledHullGeometry(moduleTag, 2.05, 1.85, 3.65, 0.16, 0.04, 'emer-box-hull'),
    emerBodyMat,
  );
  emerBox.position.set(0, 1.38, 0.65);
  const emerCab = new THREE.Mesh(
    makeBeveledHullGeometry(moduleTag, 1.98, 1.48, 1.95, 0.18, 0.04, 'emer-cab-hull'),
    emerBodyMat,
  );
  emerCab.position.set(0, 1.18, -2.05);
  const emerStripe = new THREE.Mesh(
    makeBeveledHullGeometry(moduleTag, 2.09, 0.24, 3.55, 0.06, 0.015, 'emer-stripe'),
    emerRedStripeMat,
  );
  emerStripe.position.set(0, 1.15, 0.65);
  const beaconBar = new THREE.Mesh(
    makeBeveledHullGeometry(moduleTag, 1.35, 0.16, 0.32, 0.05, 0.015, 'emer-beacon'),
    blueBeaconMat,
  );
  beaconBar.position.set(0, 2.05, -1.65);
  emergencyGroup.add(emerBox, emerCab, emerStripe, beaconBar);
  for (const [wx, wz] of [
    [-0.95, -1.9],
    [0.95, -1.9],
    [-0.95, 1.45],
    [0.95, 1.45],
  ] as const) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.36, wz);
    emergencyGroup.add(w);
  }
  emergencyGroup.visible = false;
  group.add(emergencyGroup);

  // 2. Sculpted Broken Hazard AI Car
  const brokenCarGroup = new THREE.Group();
  const brokenCarMat = reg(
    moduleTag,
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.42, metalness: 0.3 }),
    'material',
    'broken-car-mat',
  );
  const hazardLampMat = reg(
    moduleTag,
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.2 }),
    'material',
    'broken-hazard-mat',
  );
  const carLower = new THREE.Mesh(
    makeBeveledHullGeometry(moduleTag, 1.84, 0.78, 4.25, 0.16, 0.04, 'broken-car-lower'),
    brokenCarMat,
  );
  carLower.position.set(0, 0.62, 0);
  const carCabin = new THREE.Mesh(
    makeBeveledHullGeometry(moduleTag, 1.62, 0.62, 2.1, 0.18, 0.04, 'broken-car-cabin'),
    brokenCarMat,
  );
  carCabin.position.set(0, 1.24, 0.25);
  const hazGeo = makeBeveledHullGeometry(moduleTag, 0.26, 0.14, 0.1, 0.04, 0.01, 'broken-haz-geo');
  const hazL = new THREE.Mesh(hazGeo, hazardLampMat);
  hazL.position.set(-0.68, 0.74, 2.13);
  const hazR = new THREE.Mesh(hazGeo, hazardLampMat);
  hazR.position.set(0.68, 0.74, 2.13);
  brokenCarGroup.add(carLower, carCabin, hazL, hazR);
  for (const [wx, wz] of [
    [-0.86, -1.35],
    [0.86, -1.35],
    [-0.86, 1.35],
    [0.86, 1.35],
  ] as const) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.36, wz);
    brokenCarGroup.add(w);
  }
  brokenCarGroup.visible = false;
  group.add(brokenCarGroup);

  // 3. Sculpted ZTM Nadzór Ruchu (NR) Patrol Car
  const nrGroup = new THREE.Group();
  const nrYellowMat = reg(
    moduleTag,
    new THREE.MeshStandardMaterial({ color: 0xf5c71a, roughness: 0.32, metalness: 0.25 }),
    'material',
    'nr-yellow-mat',
  );
  const nrBlueMat = reg(
    moduleTag,
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.2 }),
    'material',
    'nr-blue-mat',
  );
  const nrOrangeBarMat = reg(
    moduleTag,
    new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xf59e0b, emissiveIntensity: 0.4 }),
    'material',
    'nr-orange-bar',
  );
  const nrBody = new THREE.Mesh(
    makeBeveledHullGeometry(moduleTag, 1.88, 0.86, 4.45, 0.16, 0.04, 'nr-body-hull'),
    nrYellowMat,
  );
  nrBody.position.set(0, 0.66, 0);
  const nrStripe = new THREE.Mesh(
    makeBeveledHullGeometry(moduleTag, 1.92, 0.22, 4.35, 0.06, 0.015, 'nr-stripe'),
    nrBlueMat,
  );
  nrStripe.position.set(0, 0.78, 0);
  const nrRoof = new THREE.Mesh(
    makeBeveledHullGeometry(moduleTag, 1.66, 0.64, 2.25, 0.18, 0.04, 'nr-roof'),
    nrYellowMat,
  );
  nrRoof.position.set(0, 1.32, 0.2);
  const nrLightbar = new THREE.Mesh(
    makeBeveledHullGeometry(moduleTag, 1.24, 0.15, 0.28, 0.05, 0.015, 'nr-lightbar'),
    nrOrangeBarMat,
  );
  nrLightbar.position.set(0, 1.72, 0.15);
  nrGroup.add(nrBody, nrStripe, nrRoof, nrLightbar);
  for (const [wx, wz] of [
    [-0.88, -1.4],
    [0.88, -1.4],
    [-0.88, 1.4],
    [0.88, 1.4],
  ] as const) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.36, wz);
    nrGroup.add(w);
  }
  nrGroup.visible = false;
  group.add(nrGroup);

  // 4. Sculpted Tram Iron Switch Bar (Drąg Zwrotnicowy) for jammed turnout manual throw
  const switchBarGroup = new THREE.Group();
  const steelBarMat = reg(
    moduleTag,
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.22 }),
    'material',
    'iron-switch-bar-mat',
  );
  const barShaft = new THREE.Mesh(
    reg(moduleTag, new THREE.CylinderGeometry(0.024, 0.032, 1.35, 10), 'geometry', 'iron-bar-shaft'),
    steelBarMat,
  );
  barShaft.position.set(0, 0.68, 0);
  const barTip = new THREE.Mesh(
    makeBeveledHullGeometry(moduleTag, 0.09, 0.04, 0.22, 0.015, 0.005, 'iron-bar-tip'),
    steelBarMat,
  );
  barTip.position.set(0, 0.04, 0.08);
  const jamSign = new THREE.Mesh(
    makeBeveledHullGeometry(moduleTag, 0.45, 0.45, 0.08, 0.04, 0.01, 'jam-sign'),
    nrOrangeBarMat,
  );
  jamSign.position.set(1.5, 1.25, 0);
  switchBarGroup.add(barShaft, barTip, jamSign);
  switchBarGroup.visible = false;
  group.add(switchBarGroup);

  return {
    group,
    update(eventState, sampleFn, elapsedSec): void {
      const fastBlink = Math.floor(elapsedSec * 7.5) % 2 === 0;
      const hazardBlink = Math.floor(elapsedSec * 2.8) % 2 === 0;

      // Emergency Vehicle update
      if (eventState.activeKind === 'emergency_vehicle') {
        emergencyGroup.visible = true;
        const smp = sampleFn(
          mode === 'buses' ? eventState.emergencyVehicleSM : eventState.eventRouteSM,
        );
        const cosY = Math.cos(smp.yawRad);
        const sinY = Math.sin(smp.yawRad);
        const latOffset =
          mode === 'buses'
            ? -0.35
            : Math.sin(elapsedSec * 1.1) * 9.5;
        emergencyGroup.position.set(
          smp.x + cosY * latOffset,
          smp.y,
          smp.z - sinY * latOffset,
        );
        emergencyGroup.rotation.set(
          smp.pitchRad,
          mode === 'buses' ? smp.yawRad : smp.yawRad + Math.PI * 0.5,
          0,
          'YXZ',
        );
        emerBodyMat.color.setHex(
          eventState.emergencyVehicleKind === 'firetruck' ? 0xdc2626 : 0xf8fafc,
        );
        blueBeaconMat.emissiveIntensity = fastBlink ? 3.2 : 0.25;
      } else {
        emergencyGroup.visible = false;
      }

      // Broken Car & ZTM NR Patrol Car update
      if (eventState.activeKind === 'blocked_track_nr') {
        brokenCarGroup.visible = true;
        const smp = sampleFn(eventState.eventRouteSM);
        const cosY = Math.cos(smp.yawRad);
        const sinY = Math.sin(smp.yawRad);
        brokenCarGroup.position.set(
          smp.x + cosY * eventState.eventLateralOffsetM,
          smp.y,
          smp.z - sinY * eventState.eventLateralOffsetM,
        );
        brokenCarGroup.rotation.set(smp.pitchRad, smp.yawRad, 0, 'YXZ');
        hazardLampMat.emissiveIntensity = hazardBlink ? 2.8 : 0.12;

        const nrActive =
          eventState.nrStage === 'dispatched' ||
          eventState.nrStage === 'arriving' ||
          eventState.nrStage === 'clearing';
        nrGroup.visible = nrActive;
        if (nrActive) {
          const nrSmp = sampleFn(eventState.nrPatrolSM);
          const nCos = Math.cos(nrSmp.yawRad);
          const nSin = Math.sin(nrSmp.yawRad);
          const nrLat = eventState.eventLateralOffsetM + 1.9;
          nrGroup.position.set(
            nrSmp.x + nCos * nrLat,
            nrSmp.y,
            nrSmp.z - nSin * nrLat,
          );
          nrGroup.rotation.set(nrSmp.pitchRad, nrSmp.yawRad + Math.PI, 0, 'YXZ');
          nrOrangeBarMat.emissiveIntensity = fastBlink ? 3.0 : 0.3;
        }
      } else {
        brokenCarGroup.visible = false;
        nrGroup.visible = false;
      }

      // Jammed Turnout & Iron Bar update (trams)
      if (eventState.activeKind === 'jammed_turnout') {
        switchBarGroup.visible = true;
        const smp = sampleFn(eventState.eventRouteSM);
        switchBarGroup.position.set(smp.x, smp.y, smp.z);
        switchBarGroup.rotation.set(smp.pitchRad, smp.yawRad, 0, 'YXZ');
        barShaft.rotation.z = 0.28 + eventState.ironBarThrowProgress * 0.72;
        nrOrangeBarMat.emissiveIntensity = hazardBlink ? 2.6 : 0.25;
      } else {
        switchBarGroup.visible = false;
      }
    },
  };
}

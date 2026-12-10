import * as THREE from 'three';
import {
  coreAssetRegistry,
  type IVramDisposable,
  type VramResourceKind,
} from '../assets/assetRegistry';
import type { TransportModuleId } from '../contracts/transportModule';

type AssetModuleId = TransportModuleId;
let cabAssetSeq = 0;

function regAsset<T extends IVramDisposable>(
  moduleTag: AssetModuleId,
  kind: VramResourceKind,
  resource: T,
  label: string,
): T {
  cabAssetSeq += 1;
  coreAssetRegistry.register(moduleTag, `${moduleTag}:${label}:${cabAssetSeq}`, resource, kind);
  return resource;
}

export interface ISurfaceCabInteriorRig {
  readonly group: THREE.Group;
  setNightMode(isNight: boolean): void;
  setTicketValidated(validated: boolean): void;
  setStopRequested(requested: boolean): void;
}

export interface ISurfaceCabInteriorOptions {
  readonly moduleTag: AssetModuleId;
  readonly labelPrefix: string;
  /** Interior saloon width in meters (typically 2.25m for bus, 2.22m for tram). */
  readonly widthM: number;
  /** Saloon floor height in cab local coordinates. */
  readonly floorY: number;
  /** Z coordinate of the glazed driver cab partition wall (behind the driver seat, towards +Z). */
  readonly partitionZ: number;
  /** Depth of visible passenger saloon behind partition (typically 5.2..6.5m). */
  readonly saloonDepthM: number;
  /** Number of passenger seat rows visible behind driver. */
  readonly seatRows: number;
  /** True for retro Konstal 105Na / Ikarus 280 warm interior palette. */
  readonly isRetro?: boolean;
}

function makeBeveledBlock(
  moduleTag: AssetModuleId,
  w: number,
  h: number,
  d: number,
  r: number,
  label: string,
): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cr = Math.min(r, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + cr, -hh);
  shape.lineTo(hw - cr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  shape.lineTo(hw, hh - cr);
  shape.quadraticCurveTo(hw, hh, hw - cr, hh);
  shape.lineTo(-hw + cr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  shape.lineTo(-hw, -hh + cr);
  shape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.008, d),
    bevelEnabled: true,
    bevelThickness: Math.min(0.012, cr * 0.4),
    bevelSize: Math.min(0.012, cr * 0.4),
    bevelSegments: 2,
  });
  geo.center();
  return regAsset(moduleTag, 'geometry', geo, label);
}

/**
 * Builds the realistic passenger saloon visible behind the driver's shoulder when looking
 * around in 3D cab view: glazed driver cabin partition wall, Warsaw yellow/red grab rails,
 * yellow ZTM ticket validator (`kasownik`) near Door 1, rows of sculpted passenger seats,
 * and subtle night `emissive` ceiling lighting strips (ZERO additional `PointLight`!).
 */
export function createSurfaceCabInterior(opts: ISurfaceCabInteriorOptions): ISurfaceCabInteriorRig {
  const group = new THREE.Group();
  const p = opts.labelPrefix;
  const m = opts.moduleTag;
  const hw = opts.widthM * 0.5;
  const ceilingY = opts.floorY + 2.18;

  const floorMat = regAsset(
    m,
    'material',
    new THREE.MeshStandardMaterial({
      color: opts.isRetro ? 0x3b3835 : 0x2a3038,
      roughness: 0.88,
      metalness: 0.06,
    }),
    `${p}-int-floor-mat`,
  );
  const wallMat = regAsset(
    m,
    'material',
    new THREE.MeshStandardMaterial({
      color: opts.isRetro ? 0xd8cdb8 : 0xcbd5e1,
      roughness: 0.78,
      metalness: 0.08,
    }),
    `${p}-int-wall-mat`,
  );
  const frameDarkMat = regAsset(
    m,
    'material',
    new THREE.MeshStandardMaterial({ color: 0x161a21, roughness: 0.5, metalness: 0.4 }),
    `${p}-int-frame-mat`,
  );
  const partitionGlassMat = regAsset(
    m,
    'material',
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.16,
      roughness: 0.08,
      envMapIntensity: 0.08,
      depthWrite: false,
    }),
    `${p}-int-part-glass`,
  );
  const poleYellowMat = regAsset(
    m,
    'material',
    new THREE.MeshStandardMaterial({
      color: opts.isRetro ? 0xd97706 : 0xf5c71a,
      roughness: 0.34,
      metalness: 0.42,
    }),
    `${p}-int-pole-yellow`,
  );
  const poleRedMat = regAsset(
    m,
    'material',
    new THREE.MeshStandardMaterial({ color: 0xd61f2c, roughness: 0.36, metalness: 0.38 }),
    `${p}-int-pole-red`,
  );
  const seatShellMat = regAsset(
    m,
    'material',
    new THREE.MeshStandardMaterial({
      color: opts.isRetro ? 0x92400e : 0x1e293b,
      roughness: 0.62,
      metalness: 0.12,
    }),
    `${p}-int-seat-shell`,
  );
  const seatFabricMat = regAsset(
    m,
    'material',
    new THREE.MeshStandardMaterial({
      color: opts.isRetro ? 0xb45309 : 0x1d4ed8,
      roughness: 0.86,
      metalness: 0.04,
    }),
    `${p}-int-seat-fabric`,
  );
  const kasownikBodyMat = regAsset(
    m,
    'material',
    new THREE.MeshStandardMaterial({ color: 0xf5c71a, roughness: 0.36, metalness: 0.25 }),
    `${p}-int-kasownik`,
  );
  const kasownikLedMat = regAsset(
    m,
    'material',
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    }),
    `${p}-int-kasownik-led`,
  );
  const ceilingLightMat = regAsset(
    m,
    'material',
    new THREE.MeshStandardMaterial({
      color: opts.isRetro ? 0xfef3c7 : 0xf1f5f9,
      emissive: opts.isRetro ? 0xf59e0b : 0xe2f0ff,
      emissiveIntensity: 0.14,
      roughness: 0.3,
    }),
    `${p}-int-ceiling-led`,
  );

  // 1. Floor deck & ceiling liner extending behind driver cab
  const saloonCenterZ = opts.partitionZ + opts.saloonDepthM * 0.5;
  const floorMesh = new THREE.Mesh(
    makeBeveledBlock(m, opts.widthM, 0.06, opts.saloonDepthM, 0.02, `${p}-int-floor-geo`),
    floorMat,
  );
  floorMesh.position.set(0, opts.floorY, saloonCenterZ);
  group.add(floorMesh);

  const ceilingMesh = new THREE.Mesh(
    makeBeveledBlock(m, opts.widthM * 0.96, 0.06, opts.saloonDepthM, 0.02, `${p}-int-ceil-geo`),
    wallMat,
  );
  ceilingMesh.position.set(0, ceilingY, saloonCenterZ);
  group.add(ceilingMesh);

  // Subtle night-emissive ceiling light strips (zero PointLight cost!)
  const stripGeo = makeBeveledBlock(m, 0.12, 0.025, opts.saloonDepthM * 0.86, 0.01, `${p}-int-strip-geo`);
  for (const sx of [-0.46, 0.46] as const) {
    const strip = new THREE.Mesh(stripGeo, ceilingLightMat);
    strip.position.set(sx, ceilingY - 0.04, saloonCenterZ);
    group.add(strip);
  }

  // 2. Glazed Driver Cabin Partition Wall behind seat (with solid lower dado + crystal-clear upper glass)
  const lowerPartition = new THREE.Mesh(
    makeBeveledBlock(m, opts.widthM * 0.56, 0.98, 0.05, 0.02, `${p}-int-part-low`),
    frameDarkMat,
  );
  lowerPartition.position.set(-hw * 0.42, opts.floorY + 0.52, opts.partitionZ);
  group.add(lowerPartition);

  const upperGlass = new THREE.Mesh(
    regAsset(m, 'geometry', new THREE.PlaneGeometry(opts.widthM * 0.54, 1.04), `${p}-int-part-gl-geo`),
    partitionGlassMat,
  );
  upperGlass.position.set(-hw * 0.42, opts.floorY + 1.54, opts.partitionZ);
  group.add(upperGlass);

  const partPostGeo = regAsset(
    m,
    'geometry',
    new THREE.CylinderGeometry(0.024, 0.024, 2.12, 10),
    `${p}-int-part-post`,
  );
  const partPost = new THREE.Mesh(partPostGeo, frameDarkMat);
  partPost.position.set(0.14, opts.floorY + 1.08, opts.partitionZ);
  group.add(partPost);

  // 3. Warsaw Yellow-Red Passenger Grab Rails + Overhead Horizontal Handrails
  const stanchionGeo = regAsset(
    m,
    'geometry',
    new THREE.CylinderGeometry(0.018, 0.018, 2.12, 10),
    `${p}-int-stanchion`,
  );
  const overheadRailGeo = regAsset(
    m,
    'geometry',
    new THREE.CylinderGeometry(0.016, 0.016, opts.saloonDepthM * 0.88, 10),
    `${p}-int-overrail`,
  );
  overheadRailGeo.rotateX(Math.PI * 0.5);

  for (const sx of [-0.52, 0.52] as const) {
    const rail = new THREE.Mesh(overheadRailGeo, poleYellowMat);
    rail.position.set(sx, opts.floorY + 1.92, saloonCenterZ);
    group.add(rail);
  }

  for (let i = 0; i < 3; i += 1) {
    const pz = opts.partitionZ + 0.45 + i * (opts.saloonDepthM * 0.34);
    const leftPole = new THREE.Mesh(stanchionGeo, i % 2 === 0 ? poleYellowMat : poleRedMat);
    leftPole.position.set(-0.52, opts.floorY + 1.08, pz);
    const rightPole = new THREE.Mesh(stanchionGeo, i === 0 ? poleRedMat : poleYellowMat);
    rightPole.position.set(0.56, opts.floorY + 1.08, pz);
    group.add(leftPole, rightPole);
  }

  // 4. Warsaw ZTM Yellow Ticket Validator ("Kasownik") mounted on front stanchion near Door 1
  const kasownikGroup = new THREE.Group();
  kasownikGroup.position.set(0.56, opts.floorY + 1.26, opts.partitionZ + 0.45);
  kasownikGroup.userData.passengerInteractId = 'ztm_validator';
  const kasBody = new THREE.Mesh(
    makeBeveledBlock(m, 0.14, 0.24, 0.11, 0.018, `${p}-int-kas-body`),
    kasownikBodyMat,
  );
  kasBody.userData.passengerInteractId = 'ztm_validator';
  const kasSlot = new THREE.Mesh(
    makeBeveledBlock(m, 0.09, 0.022, 0.025, 0.004, `${p}-int-kas-slot`),
    frameDarkMat,
  );
  kasSlot.position.set(0, -0.068, 0.052);
  kasSlot.userData.passengerInteractId = 'ztm_validator';
  const kasLed = new THREE.Mesh(
    makeBeveledBlock(m, 0.095, 0.024, 0.016, 0.004, `${p}-int-kas-led`),
    kasownikLedMat,
  );
  kasLed.position.set(0, 0.088, 0.054);
  kasLed.userData.passengerInteractId = 'ztm_validator';

  // Live ZTM Validator LCD canvas ("SKASUJ BILET" -> "BILET SKASOWANY ✓")
  let kasCanvas: HTMLCanvasElement | null = null;
  let kasCanvasTex: THREE.CanvasTexture | null = null;
  const paintKasScreen = (validated: boolean): void => {
    if (!kasCanvas) return;
    const ctx = kasCanvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = validated ? '#052e16' : '#0f172a';
    ctx.fillRect(0, 0, kasCanvas.width, kasCanvas.height);
    ctx.strokeStyle = validated ? '#4ade80' : '#f5c71a';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, kasCanvas.width - 8, kasCanvas.height - 8);
    ctx.fillStyle = validated ? '#86efac' : '#fde047';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ZTM WARSZAWA', kasCanvas.width * 0.5, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(validated ? 'BILET SKASOWANY' : 'SKASUJ BILET', kasCanvas.width * 0.5, 86);
    ctx.fillStyle = validated ? '#4ade80' : '#94a3b8';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(validated ? '✓ WAŻNY / VALID' : '[KLIK / E]', kasCanvas.width * 0.5, 118);
    if (kasCanvasTex) kasCanvasTex.needsUpdate = true;
  };
  let kasScreenTex: THREE.Texture;
  if (typeof document !== 'undefined') {
    kasCanvas = document.createElement('canvas');
    kasCanvas.width = 320;
    kasCanvas.height = 140;
    kasCanvasTex = new THREE.CanvasTexture(kasCanvas);
    kasCanvasTex.colorSpace = THREE.SRGBColorSpace;
    paintKasScreen(false);
    kasScreenTex = regAsset(m, 'texture', kasCanvasTex, `${p}-int-kas-screen-tex`);
  } else {
    const fb = new THREE.DataTexture(new Uint8Array([15, 23, 42, 255]), 1, 1);
    fb.needsUpdate = true;
    kasScreenTex = regAsset(m, 'texture', fb, `${p}-int-kas-screen-fb`);
  }
  const kasScreenMat = regAsset(
    m,
    'material',
    new THREE.MeshBasicMaterial({ map: kasScreenTex }),
    `${p}-int-kas-screen-mat`,
  );
  const kasScreenMesh = new THREE.Mesh(
    regAsset(m, 'geometry', new THREE.PlaneGeometry(0.11, 0.068), `${p}-int-kas-screen-geo`),
    kasScreenMat,
  );
  kasScreenMesh.position.set(0, 0.015, 0.061);
  kasScreenMesh.userData.passengerInteractId = 'ztm_validator';
  kasownikGroup.add(kasBody, kasSlot, kasLed, kasScreenMesh);
  group.add(kasownikGroup);

  // 4b. Red Passenger "STOP" Handrail Button mounted on left stanchion facing the passenger saloon
  const stopBtnBodyMat = regAsset(
    m,
    'material',
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.3 }),
    `${p}-int-stop-housing`,
  );
  const stopBtnCapMat = regAsset(
    m,
    'material',
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xdc2626,
      emissiveIntensity: 0.25,
      roughness: 0.3,
    }),
    `${p}-int-stop-cap`,
  );
  const stopBtnGroup = new THREE.Group();
  stopBtnGroup.position.set(-0.52, opts.floorY + 1.24, opts.partitionZ + 0.48);
  stopBtnGroup.userData.passengerInteractId = 'passenger_stop';
  const stopHousing = new THREE.Mesh(
    makeBeveledBlock(m, 0.068, 0.125, 0.055, 0.012, `${p}-int-stop-box`),
    stopBtnBodyMat,
  );
  stopHousing.userData.passengerInteractId = 'passenger_stop';
  const stopCap = new THREE.Mesh(
    regAsset(m, 'geometry', new THREE.CylinderGeometry(0.022, 0.024, 0.018, 16), `${p}-int-stop-cap-geo`),
    stopBtnCapMat,
  );
  stopCap.rotation.x = Math.PI * 0.5;
  stopCap.position.set(0, 0.012, 0.032);
  stopCap.userData.passengerInteractId = 'passenger_stop';
  stopBtnGroup.add(stopHousing, stopCap);
  group.add(stopBtnGroup);

  // 5. Passenger Seat Rows (left & right sides, visible in depth on shoulder-check / look-around)
  const seatBaseGeo = makeBeveledBlock(m, 0.42, 0.07, 0.42, 0.02, `${p}-int-seat-base`);
  const seatBackGeo = makeBeveledBlock(m, 0.41, 0.56, 0.065, 0.02, `${p}-int-seat-back`);
  const rowSpacing = Math.max(0.85, (opts.saloonDepthM - 1.1) / Math.max(1, opts.seatRows));

  for (let row = 0; row < opts.seatRows; row += 1) {
    const rz = opts.partitionZ + 1.05 + row * rowSpacing;
    for (const side of [-1, 1] as const) {
      const seat = new THREE.Group();
      seat.position.set(side * (hw - 0.34), opts.floorY + 0.46, rz);
      const cushion = new THREE.Mesh(seatBaseGeo, seatFabricMat);
      const backrest = new THREE.Mesh(seatBackGeo, seatShellMat);
      backrest.position.set(0, 0.28, 0.18);
      backrest.rotation.x = 0.12;
      seat.add(cushion, backrest);
      group.add(seat);
    }
  }

  // Side lower trim wainscoting
  const sideWallGeo = makeBeveledBlock(m, 0.06, 0.88, opts.saloonDepthM, 0.015, `${p}-int-sidewall`);
  for (const side of [-1, 1] as const) {
    const sw = new THREE.Mesh(sideWallGeo, wallMat);
    sw.position.set(side * (hw - 0.03), opts.floorY + 0.46, saloonCenterZ);
    group.add(sw);
  }

  let lastValidated = false;
  let lastStopRequested = false;

  return {
    group,
    setNightMode(isNight: boolean): void {
      ceilingLightMat.emissiveIntensity = isNight ? 1.15 : 0.14;
      kasownikLedMat.emissiveIntensity = lastValidated ? 2.6 : isNight ? 1.65 : 0.9;
    },
    setTicketValidated(validated: boolean): void {
      if (validated === lastValidated) return;
      lastValidated = validated;
      kasownikLedMat.color.setHex(validated ? 0x22c55e : 0xf59e0b);
      kasownikLedMat.emissive.setHex(validated ? 0x22c55e : 0xf59e0b);
      kasownikLedMat.emissiveIntensity = validated ? 2.6 : 0.9;
      paintKasScreen(validated);
    },
    setStopRequested(requested: boolean): void {
      if (requested === lastStopRequested) return;
      lastStopRequested = requested;
      stopBtnCapMat.emissiveIntensity = requested ? 2.4 : 0.25;
      stopCap.position.z = requested ? 0.026 : 0.032;
    },
  };
}

export interface IHeadlightGroundBeamRig {
  readonly group: THREE.Group;
  update(headlightsOn: boolean, highBeam: boolean, isNightOrDusk: boolean): void;
}

function createSoftLightPoolTexture(moduleTag: AssetModuleId, label: string): THREE.Texture {
  if (typeof document === 'undefined') {
    const t = new THREE.DataTexture(new Uint8Array([255, 245, 220, 0]), 1, 1);
    t.needsUpdate = true;
    return regAsset(moduleTag, 'texture', t, `${label}-fb`);
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 512);
    // Twin overlapping warm-white road headlight cones extending toward -Z (top of canvas)
    for (const cx of [84, 172]) {
      const grad = ctx.createRadialGradient(cx, 445, 10, cx, 260, 235);
      grad.addColorStop(0, 'rgba(255, 247, 224, 0.82)');
      grad.addColorStop(0.32, 'rgba(246, 238, 210, 0.46)');
      grad.addColorStop(0.7, 'rgba(220, 228, 245, 0.14)');
      grad.addColorStop(1, 'rgba(220, 228, 245, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 512);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return regAsset(moduleTag, 'texture', tex, label);
}

/**
 * Attaches a single zero-shadow-cost `SpotLight` + soft additive road beam pool decal
 * ahead of the player vehicle (`-Z` forward) for crisp night/dusk asphalt illumination.
 */
export function createHeadlightGroundBeamRig(
  moduleTag: AssetModuleId,
  labelPrefix: string,
  frontZ: number,
  mountY = 0.92,
): IHeadlightGroundBeamRig {
  const group = new THREE.Group();

  const spot = new THREE.SpotLight(0xfff4d6, 0, 72, Math.PI * 0.24, 0.68, 1.35);
  spot.castShadow = false;
  spot.position.set(0, mountY, frontZ - 0.15);
  spot.target.position.set(0, 0.05, frontZ - 28);
  group.add(spot, spot.target);

  const poolTex = createSoftLightPoolTexture(moduleTag, `${labelPrefix}-beam-pool-tex`);
  const poolMat = regAsset(
    moduleTag,
    'material',
    new THREE.MeshBasicMaterial({
      map: poolTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    `${labelPrefix}-beam-pool-mat`,
  );
  const poolGeo = regAsset(
    moduleTag,
    'geometry',
    new THREE.PlaneGeometry(8.2, 34),
    `${labelPrefix}-beam-pool-geo`,
  );
  poolGeo.rotateX(-Math.PI * 0.5);
  const poolMesh = new THREE.Mesh(poolGeo, poolMat);
  poolMesh.position.set(0, 0.06, frontZ - 17.5);
  poolMesh.renderOrder = 3;
  group.add(poolMesh);

  return {
    group,
    update(headlightsOn: boolean, highBeam: boolean, isNightOrDusk: boolean): void {
      const visible = headlightsOn && isNightOrDusk;
      group.visible = visible;
      if (!visible) {
        spot.intensity = 0;
        poolMat.opacity = 0;
        return;
      }
      spot.intensity = highBeam ? 18 : 11.5;
      spot.distance = highBeam ? 86 : 64;
      spot.angle = highBeam ? Math.PI * 0.28 : Math.PI * 0.22;
      poolMat.opacity = highBeam ? 0.52 : 0.34;
      poolMesh.scale.set(highBeam ? 1.15 : 1.0, 1, highBeam ? 1.22 : 1.0);
    },
  };
}

export interface IWindshieldRainOverlayRig {
  readonly mesh: THREE.Mesh;
  update(isWet: boolean, wipersOn: boolean, elapsedSec: number): void;
}

/**
 * Subtle procedural raindrop & streak overlay plane mounted behind windshield glass.
 * 100% invisible when dry (`visible = false`), gently streaked when raining/snowing,
 * and cleared smoothly in intensity when wipers are sweeping.
 */
export function createWindshieldRainOverlay(
  moduleTag: AssetModuleId,
  labelPrefix: string,
  widthM: number,
  heightM: number,
): IWindshieldRainOverlayRig {
  let tex: THREE.Texture;
  if (typeof document === 'undefined') {
    const fb = new THREE.DataTexture(new Uint8Array([220, 235, 255, 0]), 1, 1);
    fb.needsUpdate = true;
    tex = regAsset(moduleTag, 'texture', fb, `${labelPrefix}-rain-fb`);
  } else {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 512, 256);
      let s = 5151;
      const rand = () => {
        s = (Math.imul(1664525, s) + 1013904223) >>> 0;
        return s / 4294967296;
      };
      for (let i = 0; i < 220; i += 1) {
        const x = rand() * 512;
        const y = rand() * 256;
        const len = 6 + rand() * 22;
        const grad = ctx.createLinearGradient(x, y, x + 2, y + len);
        grad.addColorStop(0, 'rgba(215, 235, 255, 0)');
        grad.addColorStop(0.75, 'rgba(225, 240, 255, 0.38)');
        grad.addColorStop(1, 'rgba(240, 248, 255, 0.58)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.2 + rand() * 1.1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 2, y + len);
        ctx.stroke();
      }
    }
    const ct = new THREE.CanvasTexture(c);
    ct.wrapS = THREE.RepeatWrapping;
    ct.wrapT = THREE.RepeatWrapping;
    tex = regAsset(moduleTag, 'texture', ct, `${labelPrefix}-rain-tex`);
  }

  const mat = regAsset(
    moduleTag,
    'material',
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
    `${labelPrefix}-rain-mat`,
  );
  const geo = regAsset(
    moduleTag,
    'geometry',
    new THREE.PlaneGeometry(widthM, heightM),
    `${labelPrefix}-rain-geo`,
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  mesh.renderOrder = 6;

  return {
    mesh,
    update(isWet: boolean, wipersOn: boolean, elapsedSec: number): void {
      mesh.visible = isWet;
      if (!isWet) {
        mat.opacity = 0;
        return;
      }
      tex.offset.y = (elapsedSec * 0.42) % 1;
      mat.opacity = wipersOn ? 0.14 : 0.34;
    },
  };
}

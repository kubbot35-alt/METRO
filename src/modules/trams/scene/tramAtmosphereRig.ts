import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import type { TramTimeOfDay, TramWeatherMode } from '../physics/tramPhysicsTypes';
import { registerTramVram } from '../vehicles/tramVehicleAssets';
import { createWarsawSkyDome } from './warsawSkyShader';

export interface ITramAtmospherePreset {
  readonly elevDeg: number;
  readonly azimDeg: number;
  readonly fogHex: number;
  readonly fogDensity: number;
  readonly sunColor: number;
  readonly sunInt: number;
  readonly hemiSky: number;
  readonly hemiGround: number;
  readonly hemiInt: number;
  readonly turbidity: number;
  readonly rayleigh: number;
  readonly cloudTintHex: number;
  readonly cloudOpacity: number;
}

export interface ITramAtmosphereRig {
  readonly sky: THREE.Mesh;
  readonly envSkyScene: THREE.Scene;
  readonly cloudDome: THREE.Mesh;
  readonly fog: THREE.FogExp2;
  readonly sunLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly activeSunDir: THREE.Vector3;
  applyLighting(
    timeOfDay: TramTimeOfDay,
    weather: TramWeatherMode,
    photoSolarHour: number | null,
  ): { readonly isNight: boolean };
  update(centerX: number, centerZ: number, elapsedSec: number): void;
  updateSunShadow(worldX: number, worldY: number, worldZ: number): void;
}

const PRESETS: Record<TramTimeOfDay, ITramAtmospherePreset> = {
  morning: {
    elevDeg: 22,
    azimDeg: 118,
    fogHex: 0xc2d4e6,
    fogDensity: 0.00165,
    sunColor: 0xffe6c4,
    sunInt: 2.05,
    hemiSky: 0x9ec5eb,
    hemiGround: 0x5c6158,
    hemiInt: 1.0,
    turbidity: 2.1,
    rayleigh: 2.35,
    cloudTintHex: 0xfff8ef,
    cloudOpacity: 0.76,
  },
  noon: {
    elevDeg: 40,
    azimDeg: 156,
    fogHex: 0xa8c2dc,
    fogDensity: 0.00128,
    sunColor: 0xfff7ea,
    sunInt: 2.15,
    hemiSky: 0x8bb9e6,
    hemiGround: 0x5c6258,
    hemiInt: 1.02,
    turbidity: 2.2,
    rayleigh: 2.75,
    cloudTintHex: 0xffffff,
    cloudOpacity: 0.82,
  },
  sunset: {
    elevDeg: 8.5,
    azimDeg: 248,
    fogHex: 0xd6ab8e,
    fogDensity: 0.00205,
    sunColor: 0xffb676,
    sunInt: 1.95,
    hemiSky: 0xe6b292,
    hemiGround: 0x4d413b,
    hemiInt: 0.94,
    turbidity: 5.8,
    rayleigh: 2.65,
    cloudTintHex: 0xffd6b2,
    cloudOpacity: 0.76,
  },
  night: {
    elevDeg: -10,
    azimDeg: 290,
    fogHex: 0x0d1524,
    fogDensity: 0.0034,
    sunColor: 0x7ba4dc,
    sunInt: 0.48,
    hemiSky: 0x203252,
    hemiGround: 0x121824,
    hemiInt: 0.58,
    turbidity: 2.0,
    rayleigh: 0.36,
    cloudTintHex: 0x2b3b54,
    cloudOpacity: 0.30,
  },
};

function drawWrappedSoftEllipse(
  ctx: CanvasRenderingContext2D,
  width: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  innerColor: string,
  midColor: string,
  outerColor: string,
): void {
  const offsets = [-width, 0, width];
  for (const ox of offsets) {
    const x = cx + ox;
    if (x + rx < 0 || x - rx > width) continue;
    const grad = ctx.createRadialGradient(x, cy, rx * 0.08, x, cy, rx);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.54, midColor);
    grad.addColorStop(1, outerColor);
    ctx.save();
    ctx.translate(x, cy);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function createCloudDomeTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, W, H);
    let seed = 4219;
    const rand = (): number => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // High-altitude wispy cirrus streaks near the upper sky
    for (let i = 0; i < 24; i += 1) {
      const cx = rand() * W;
      const cy = 35 + rand() * 125;
      const rx = 70 + rand() * 130;
      const ry = 7 + rand() * 12;
      drawWrappedSoftEllipse(
        ctx,
        W,
        cx,
        cy,
        rx,
        ry,
        'rgba(252,254,255,0.34)',
        'rgba(244,249,255,0.16)',
        'rgba(240,247,255,0)',
      );
    }

    // Sculpted multi-puff Warsaw fair-weather cumulus clusters across mid-low sky
    for (let i = 0; i < 38; i += 1) {
      const baseX = rand() * W;
      const baseY = 170 + rand() * 255;
      const span = 58 + rand() * 98;
      const height = 15 + rand() * 28;
      const puffs = 5 + Math.floor(rand() * 3);

      // Soft cool slate-blue underside shadow for volumetric depth
      drawWrappedSoftEllipse(
        ctx,
        W,
        baseX,
        baseY + height * 0.28,
        span * 0.72,
        height * 0.44,
        'rgba(154,174,198,0.52)',
        'rgba(168,186,208,0.24)',
        'rgba(176,192,212,0)',
      );

      // Sunlit cumulus puffs arching over the cloud base
      for (let p = 0; p < puffs; p += 1) {
        const u = puffs > 1 ? p / (puffs - 1) - 0.5 : 0;
        const arch = Math.cos(u * Math.PI * 0.92);
        const px = baseX + u * span * 0.95 + (rand() - 0.5) * 13;
        const py = baseY - arch * height * 0.42 + (rand() - 0.5) * 7;
        const prx = (0.28 + arch * 0.24 + rand() * 0.14) * span;
        const pry = (0.38 + arch * 0.34 + rand() * 0.16) * height;
        drawWrappedSoftEllipse(
          ctx,
          W,
          px,
          py,
          prx,
          pry,
          'rgba(255,255,255,0.92)',
          'rgba(246,250,255,0.48)',
          'rgba(238,245,253,0)',
        );
      }
    }

    // Smooth atmospheric fade toward the horizon so clouds blend naturally into fog
    ctx.globalCompositeOperation = 'destination-in';
    const maskGrad = ctx.createLinearGradient(0, 0, 0, H);
    maskGrad.addColorStop(0, 'rgba(255,255,255,0.85)');
    maskGrad.addColorStop(0.84, 'rgba(255,255,255,1)');
    maskGrad.addColorStop(0.95, 'rgba(255,255,255,0.35)');
    maskGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = maskGrad;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return registerTramVram(tex, 'texture', 'tram-sky-clouds');
}

function resolveSolarPreset(hour: number): { readonly preset: ITramAtmospherePreset; readonly isNight: boolean } {
  const h = ((hour % 24) + 24) % 24;
  const elevDeg = Math.sin(((h - 6.5) / 13) * Math.PI) * 46;
  const azimDeg = 75 + (h / 24) * 240;
  if (elevDeg < -2) return { preset: { ...PRESETS.night, elevDeg, azimDeg }, isNight: true };
  if (elevDeg < 13) {
    const t = Math.max(0, Math.min(1, (elevDeg + 2) / 15));
    return { preset: { ...PRESETS.sunset, elevDeg, azimDeg, sunInt: 0.95 + t * 1.15 }, isNight: elevDeg < 2 };
  }
  const mix = Math.min(1, (elevDeg - 13) / 30);
  return {
    preset: { ...PRESETS.noon, elevDeg, azimDeg, sunInt: 1.95 + mix * 0.25, turbidity: 4.5 - mix * 0.7 },
    isNight: false,
  };
}

function setSkyUniforms(target: Sky, sunDir: THREE.Vector3, turbidity: number, rayleigh: number): void {
  const u = target.material.uniforms;
  if (u['turbidity']) u['turbidity'].value = turbidity;
  if (u['rayleigh']) u['rayleigh'].value = rayleigh;
  if (u['mieCoefficient']) u['mieCoefficient'].value = 0.0020;
  if (u['mieDirectionalG']) u['mieDirectionalG'].value = 0.74;
  if (u['sunPosition']) u['sunPosition'].value.copy(sunDir);
}

/**
 * Builds the upgraded Warsaw daylight/golden-hour atmosphere: physical Sky dome,
 * sculpted procedural cumulus & cirrus cloud hemisphere, soft shadow-casting DirectionalLight,
 * balanced HemisphereLight fill, and smooth horizon-matched FogExp2.
 */
export function createTramAtmosphereRig(isSoftwareGl: boolean): ITramAtmosphereRig {
  const skyDome = createWarsawSkyDome();
  const sky = skyDome.mesh;
  const envSkyScene = new THREE.Scene();
  const envSky = new Sky();
  envSky.scale.setScalar(100);
  envSkyScene.add(envSky);

  const cloudTex = createCloudDomeTexture();
  const cloudMat = registerTramVram(
    new THREE.MeshBasicMaterial({
      map: cloudTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      toneMapped: false,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
    'material',
    'tram-cloud-dome-mat',
  );
  const cloudDome = new THREE.Mesh(
    registerTramVram(new THREE.SphereGeometry(980, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), 'geometry', 'tram-cloud-dome'),
    cloudMat,
  );
  cloudDome.renderOrder = -1;

  const hemiLight = new THREE.HemisphereLight(0xb2d1ee, 0x5a6056, 1.02);
  const sunLight = new THREE.DirectionalLight(0xffe6c4, 2.05);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 360;
  const ext = 75;
  sunLight.shadow.camera.left = -ext;
  sunLight.shadow.camera.right = ext;
  sunLight.shadow.camera.top = ext;
  sunLight.shadow.camera.bottom = -ext;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.022;

  const fog = new THREE.FogExp2(0xb7cde2, 0.00138);
  const activeSunDir = new THREE.Vector3(0.4, 0.7, 0.5).normalize();

  return {
    sky,
    envSkyScene,
    cloudDome,
    fog,
    sunLight,
    hemiLight,
    activeSunDir,
    applyLighting(timeOfDay, weather, photoSolarHour) {
      const resolved =
        photoSolarHour !== null
          ? resolveSolarPreset(photoSolarHour)
          : { preset: PRESETS[timeOfDay], isNight: timeOfDay === 'night' };
      const p = resolved.preset;
      const isRain = weather === 'rain';
      const isWinter = weather === 'winter_ice';
      const phi = THREE.MathUtils.degToRad(90 - p.elevDeg);
      const theta = THREE.MathUtils.degToRad(p.azimDeg);
      activeSunDir.setFromSphericalCoords(1, phi, theta).normalize();

      const turb = isRain ? 9.2 : isWinter ? 6.8 : p.turbidity;
      const rayl = isRain ? 0.95 : isWinter ? 1.2 : p.rayleigh;
      setSkyUniforms(envSky, activeSunDir, turb, rayl);

      sunLight.color.setHex(p.sunColor);
      sunLight.intensity = isRain ? p.sunInt * 0.62 : isWinter ? p.sunInt * 0.78 : p.sunInt;
      const swFillBoost = isSoftwareGl && !resolved.isNight ? 1.24 : 1.0;
      hemiLight.color.setHex(isRain ? 0x8fa3b8 : p.hemiSky);
      hemiLight.groundColor.setHex(isWinter ? 0x909ea8 : p.hemiGround);
      hemiLight.intensity = (isRain ? p.hemiInt * 0.88 : p.hemiInt) * swFillBoost;

      const fogHex = isWinter ? (resolved.isNight ? 0x1a2434 : 0xcddae6) : isRain ? (resolved.isNight ? 0x111826 : 0x8393a3) : p.fogHex;
      fog.color.setHex(fogHex);
      fog.density = isWinter ? 0.0030 : isRain ? 0.0028 : p.fogDensity;
      skyDome.updatePalette(timeOfDay, weather, p.elevDeg, activeSunDir, fogHex);

      cloudMat.color.setHex(isRain ? 0x9fb0c2 : p.cloudTintHex);
      cloudMat.opacity = isRain ? 0.76 : p.cloudOpacity;
      return { isNight: resolved.isNight };
    },
    update(centerX, centerZ, elapsedSec) {
      sky.position.set(centerX, 0, centerZ);
      cloudDome.position.set(centerX, -20, centerZ);
      cloudTex.offset.x = (elapsedSec * 0.0035) % 1;
    },
    updateSunShadow(worldX, worldY, worldZ) {
      const snapX = Math.round(worldX * 0.5) * 2;
      const snapY = Math.round(worldY * 0.5) * 2;
      const snapZ = Math.round(worldZ * 0.5) * 2;
      sunLight.target.position.set(snapX, snapY, snapZ);
      const dist = 145;
      sunLight.position.set(snapX + activeSunDir.x * dist, snapY + Math.max(0.28, activeSunDir.y) * dist, snapZ + activeSunDir.z * dist);
      sunLight.target.updateMatrixWorld();
    },
  };
}

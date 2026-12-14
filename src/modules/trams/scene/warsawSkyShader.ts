import * as THREE from 'three';
import type { TramTimeOfDay, TramWeatherMode } from '../physics/tramPhysicsTypes';
import { registerTramVram } from '../vehicles/tramVehicleAssets';

export interface IWarsawSkyDome {
  readonly mesh: THREE.Mesh;
  updatePalette(
    timeOfDay: TramTimeOfDay,
    weather: TramWeatherMode,
    elevDeg: number,
    sunDir: THREE.Vector3,
    horizonHex: number,
  ): void;
}

const SKY_VERT = `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = `
  uniform vec3 uZenithColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uSunGlow;
  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, 0.0, 1.0);
    float lowBand = smoothstep(0.0, 0.34, h);
    float highBand = smoothstep(0.18, 0.88, h);
    vec3 skyCol = mix(uHorizonColor, uMidColor, lowBand);
    skyCol = mix(skyCol, uZenithColor, highBand);

    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, 16.0) * uSunGlow;
    float disc = smoothstep(0.9988, 0.99965, sunDot) * uSunGlow * 1.4;
    skyCol += uSunColor * (halo + disc);

    if (dir.y < 0.0) {
      skyCol = uHorizonColor;
    }
    gl_FragColor = vec4(skyCol, 1.0);
  }
`;

/**
 * Builds a calibrated Warsaw sky dome with Rayleigh-inspired zenith-to-horizon gradient
 * and solar halo that never washes out under ACES Filmic tone mapping.
 */
export function createWarsawSkyDome(): IWarsawSkyDome {
  const uniforms = {
    uZenithColor: { value: new THREE.Color(0x467fc2) },
    uMidColor: { value: new THREE.Color(0x7fb2e0) },
    uHorizonColor: { value: new THREE.Color(0xc2d5e6) },
    uSunColor: { value: new THREE.Color(0xfff5dc) },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.5).normalize() },
    uSunGlow: { value: 0.35 },
  };
  const mat = registerTramVram(
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
    'material',
    'tram-warsaw-sky-mat',
  );
  const geo = registerTramVram(new THREE.SphereGeometry(2200, 32, 18), 'geometry', 'tram-warsaw-sky-geo');
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -2;

  return {
    mesh,
    updatePalette(timeOfDay, weather, elevDeg, sunDir, horizonHex) {
      const isNight = elevDeg < -1 || timeOfDay === 'night';
      const isSunset = !isNight && (elevDeg < 13 || timeOfDay === 'sunset');
      const isRain = weather === 'rain';
      const isWinter = weather === 'winter_ice';

      if (isNight) {
        uniforms.uZenithColor.value.setHex(0x070d1a);
        uniforms.uMidColor.value.setHex(0x101c33);
        uniforms.uSunColor.value.setHex(0x4e74a8);
        uniforms.uSunGlow.value = 0.06;
      } else if (isRain) {
        uniforms.uZenithColor.value.setHex(0x5b6e82);
        uniforms.uMidColor.value.setHex(0x75889b);
        uniforms.uSunColor.value.setHex(0xcbd5e1);
        uniforms.uSunGlow.value = 0.08;
      } else if (isWinter) {
        uniforms.uZenithColor.value.setHex(0x7392b0);
        uniforms.uMidColor.value.setHex(0x9bb3c9);
        uniforms.uSunColor.value.setHex(0xf6efe2);
        uniforms.uSunGlow.value = 0.22;
      } else if (isSunset) {
        uniforms.uZenithColor.value.setHex(0x3b588c);
        uniforms.uMidColor.value.setHex(0xa87d82);
        uniforms.uSunColor.value.setHex(0xffab66);
        uniforms.uSunGlow.value = 0.58;
      } else if (timeOfDay === 'morning') {
        uniforms.uZenithColor.value.setHex(0x4e85c4);
        uniforms.uMidColor.value.setHex(0x8bbbe3);
        uniforms.uSunColor.value.setHex(0xffe6bc);
        uniforms.uSunGlow.value = 0.36;
      } else {
        uniforms.uZenithColor.value.setHex(0x427bc0);
        uniforms.uMidColor.value.setHex(0x7cb0df);
        uniforms.uSunColor.value.setHex(0xfff6e0);
        uniforms.uSunGlow.value = 0.30;
      }
      uniforms.uHorizonColor.value.setHex(horizonHex);
      uniforms.uSunDir.value.copy(sunDir);
    },
  };
}

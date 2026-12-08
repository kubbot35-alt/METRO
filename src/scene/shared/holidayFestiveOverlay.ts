import * as THREE from 'three';
import type { ITrainVisualProfile } from '../../domain/types';
import { AssetRegistry } from './assetRegistry';

export interface IHolidayFestiveOverlay {
  readonly group: THREE.Group;
  applyVisual(visual: ITrainVisualProfile): void;
  dispose(): void;
}

function drawSnowflakeStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.stroke();
    ctx.rotate(Math.PI / 3);
  }
  ctx.restore();
}

function createHolidayDecalTexture(maxAnisotropy: number): THREE.Texture {
  const reg = AssetRegistry.getInstance();
  return reg.getOrCreateTexture('holiday_festive_decal_1024', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 1024, 0);
      grad.addColorStop(0, 'rgba(127, 29, 29, 0.92)');
      grad.addColorStop(0.5, 'rgba(15, 23, 42, 0.92)');
      grad.addColorStop(1, 'rgba(127, 29, 29, 0.92)');
      ctx.fillStyle = grad;
      ctx.fillRect(10, 24, 1004, 208);

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 6;
      ctx.strokeRect(14, 28, 996, 200);

      for (const x of [92, 210, 814, 932]) {
        drawSnowflakeStar(ctx, x, 128, 34);
      }

      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 44px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★ POCIĄG ŚWIĄTECZNY · METRO WARSZAWSKIE ★', 512, 106);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 26px "Inter", system-ui, sans-serif';
      ctx.fillText('WESOŁYCH ŚWIĄT · SEASON’S GREETINGS · M1 / M2', 512, 166);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.max(1, maxAnisotropy);
    return tex;
  });
}

export function createHolidayFestiveOverlay(maxAnisotropy: number): IHolidayFestiveOverlay {
  const reg = AssetRegistry.getInstance();
  const group = new THREE.Group();
  group.name = 'HolidayFestiveOverlay';
  group.visible = false;

  const decalTex = createHolidayDecalTexture(maxAnisotropy);
  const decalMat = reg.getOrCreateMaterial('holiday_decal_mat', () =>
    new THREE.MeshStandardMaterial({
      map: decalTex,
      emissiveMap: decalTex,
      emissive: 0xffe08a,
      emissiveIntensity: 0.28,
      transparent: true,
      roughness: 0.26,
      metalness: 0.22,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      depthWrite: false,
    }),
  );

  // Pure emissive LED contour strip material (ZERO PointLights for 60 FPS budget!)
  const ledStripMat = reg.getOrCreateMaterial('holiday_led_contour_mat', () =>
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xffdfa0,
      emissiveIntensity: 0.72,
      roughness: 0.18,
      metalness: 0.12,
    }),
  );

  const sideDecalGeo = reg.getOrCreateGeometry('holiday_side_decal_geo', () =>
    new THREE.PlaneGeometry(7.6, 0.88),
  );
  const roofLedGeo = reg.getOrCreateGeometry('holiday_roof_led_tube_geo', () => {
    const g = new THREE.CylinderGeometry(0.022, 0.022, 17.6, 12);
    g.rotateX(Math.PI * 0.5);
    return g;
  });
  const noseArchGeo = reg.getOrCreateGeometry('holiday_nose_arch_tube_geo', () => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-1.26, 1.15, -0.04),
      new THREE.Vector3(0, 1.56, -0.18),
      new THREE.Vector3(1.26, 1.15, -0.04),
    );
    return new THREE.TubeGeometry(curve, 16, 0.024, 10, false);
  });

  for (const carZ of [8.6, 28.4, 48.2]) {
    const leftDecal = new THREE.Mesh(sideDecalGeo, decalMat);
    leftDecal.position.set(-1.428, 1.38, carZ);
    leftDecal.rotation.y = -Math.PI * 0.5;
    const rightDecal = new THREE.Mesh(sideDecalGeo, decalMat);
    rightDecal.position.set(1.428, 1.38, carZ);
    rightDecal.rotation.y = Math.PI * 0.5;

    const leftLed = new THREE.Mesh(roofLedGeo, ledStripMat);
    leftLed.position.set(-1.33, 3.42, carZ);
    const rightLed = new THREE.Mesh(roofLedGeo, ledStripMat);
    rightLed.position.set(1.33, 3.42, carZ);
    group.add(leftDecal, rightDecal, leftLed, rightLed);
  }

  const frontNoseArch = new THREE.Mesh(noseArchGeo, ledStripMat);
  group.add(frontNoseArch);

  return {
    group,
    applyVisual(visual: ITrainVisualProfile): void {
      group.visible = visual.liveryId === 'holiday_festive';
    },
    dispose(): void {
      // Pooled geometries and materials are managed by AssetRegistry
    },
  };
}

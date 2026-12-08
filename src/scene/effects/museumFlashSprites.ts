import * as THREE from 'three';
import { getStationPlatformSide } from '../../domain/trackGeometry';
import type { TrackAlignment } from '../../domain/trackAlignment';
import type { ISimulationSnapshot } from '../../domain/types';

export interface IMuseumFlashSpritesRig {
  update(snapshot: ISimulationSnapshot, alignment: TrackAlignment, elapsedSec: number): void;
  dispose(): void;
}

const FLASH_SLOTS_PER_STATION = 6;

function createCameraFlashTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.22, 'rgba(224, 242, 254, 0.85)');
    grad.addColorStop(0.55, 'rgba(186, 230, 253, 0.22)');
    grad.addColorStop(1, 'rgba(186, 230, 253, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface IFlashSlot {
  readonly sprite: THREE.Sprite;
  readonly material: THREE.SpriteMaterial;
  readonly phaseOffset: number;
  readonly intervalSec: number;
  readonly longitudinalOffsetM: number;
  readonly lateralOffsetM: number;
  readonly heightM: number;
}

export function buildMuseumFlashSpritesRig(scene: THREE.Scene): IMuseumFlashSpritesRig {
  const root = new THREE.Group();
  root.name = 'MuseumNightCameraFlashes';
  root.visible = false;

  const tex = createCameraFlashTexture();
  const slots: IFlashSlot[] = [];

  for (let i = 0; i < FLASH_SLOTS_PER_STATION; i += 1) {
    const material = new THREE.SpriteMaterial({
      map: tex,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(0.85, 0.85, 1);
    root.add(sprite);
    slots.push({
      sprite,
      material,
      phaseOffset: i * 1.17,
      intervalSec: 2.3 + (i % 3) * 0.85,
      longitudinalOffsetM: -42 + i * 16,
      lateralOffsetM: 2.85 + (i % 2) * 0.55,
      heightM: 2.15 + (i % 3) * 0.14,
    });
  }

  scene.add(root);

  return {
    update(snapshot: ISimulationSnapshot, alignment: TrackAlignment, elapsedSec: number): void {
      const active = Boolean(snapshot.museumNightActive) && snapshot.phase === 'playing';
      if (!active) {
        root.visible = false;
        return;
      }

      const st = snapshot.currentStation.station;
      const dist = Math.abs(snapshot.currentStation.distanceToTargetM);
      if (dist > 140) {
        root.visible = false;
        return;
      }

      root.visible = true;
      const sideSign = getStationPlatformSide(st) === 'left' ? -1 : 1;

      for (let i = 0; i < slots.length; i += 1) {
        const slot = slots[i];
        const cycle = ((elapsedSec + slot.phaseOffset) % slot.intervalSec);
        // Short, subtle camera flash burst (0.14s) — zero PointLight, zero cab overexposure
        const flashIntensity = cycle < 0.14 ? Math.sin((cycle / 0.14) * Math.PI) * 0.72 : 0;
        slot.material.opacity = flashIntensity;
        slot.sprite.visible = flashIntensity > 0.02;
        if (slot.sprite.visible) {
          const pt = alignment.toWorldPoint(
            st.distanceM + slot.longitudinalOffsetM,
            sideSign * slot.lateralOffsetM,
            slot.heightM,
            false,
          );
          slot.sprite.position.set(pt.x, pt.y, pt.z);
          const scale = 0.55 + flashIntensity * 0.55;
          slot.sprite.scale.set(scale, scale, 1);
        }
      }
    },
    dispose(): void {
      scene.remove(root);
      tex.dispose();
      slots.forEach((s) => s.material.dispose());
    },
  };
}

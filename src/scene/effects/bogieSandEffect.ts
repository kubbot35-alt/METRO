import * as THREE from 'three';
import type { TrackAlignment } from '../../domain/trackAlignment';
import type { ISimulationSnapshot } from '../../domain/types';

export interface IBogieSandEffect {
  update(snapshot: ISimulationSnapshot, alignment: TrackAlignment, dtSec: number): void;
  dispose(scene: THREE.Scene): void;
}

const SAND_PARTICLE_COUNT = 36;

export function createBogieSandEffect(scene: THREE.Scene): IBogieSandEffect {
  const positions = new Float32Array(SAND_PARTICLE_COUNT * 3);
  const phases = new Float32Array(SAND_PARTICLE_COUNT);
  for (let i = 0; i < SAND_PARTICLE_COUNT; i += 1) {
    phases[i] = (i / SAND_PARTICLE_COUNT) * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xfbbf24,
    size: 0.085,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'BogieSanderSprayParticles';
  points.frustumCulled = false;
  points.visible = false;
  scene.add(points);
  let clockSec = 0;

  return {
    update: (snapshot, alignment, dtSec) => {
      const active = snapshot.weather.sanderActive && snapshot.phase === 'playing';
      points.visible = active;
      if (!active) { mat.opacity = 0; return; }
      clockSec += dtSec * (8 + snapshot.kinematics.speedMs * 0.45);
      mat.opacity = 0.78;
      const posM = snapshot.kinematics.positionM;
      for (let i = 0; i < SAND_PARTICLE_COUNT; i += 1) {
        const cycle = (clockSec + phases[i]) % 1.0;
        const railSign = i % 2 === 0 ? -1 : 1;
        const bogieIndex = i < SAND_PARTICLE_COUNT / 2 ? 0 : 1;
        const s = posM - (2.4 + bogieIndex * 1.7 + cycle * 1.45);
        const x = railSign * (0.74 + Math.sin(phases[i] * 7 + clockSec) * 0.08);
        const y = Math.max(0.03, 0.34 * (1 - cycle) + 0.04 * Math.sin(cycle * Math.PI));
        const worldPt = alignment.toWorldPoint(s, x, y, false);
        positions[i * 3] = worldPt.x;
        positions[i * 3 + 1] = worldPt.y;
        positions[i * 3 + 2] = worldPt.z;
      }
      geo.attributes.position.needsUpdate = true;
    },
    dispose: (targetScene) => {
      targetScene.remove(points);
      geo.dispose();
      mat.dispose();
    },
  };
}

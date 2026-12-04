import * as THREE from 'three';
import type { TrackAlignment } from '../domain/trackAlignment';
import type { GraphicsQualityId, ISimulationSnapshot } from '../domain/types';
import { createBogieSandEffect } from './effects/bogieSandEffect';
import { createHeadlightConeEffect } from './effects/headlightConeEffect';
import { createThirdRailSparkEffect } from './effects/thirdRailSparkEffect';
import { createTunnelDustEffect } from './effects/tunnelDustEffect';
import { createWinterAeroVfxEffect } from './effects/winterAeroVfxEffect';

export interface ITunnelEffectsRig {
  setQuality(quality: GraphicsQualityId): void;
  update(snapshot: ISimulationSnapshot, alignment: TrackAlignment, dtSec: number): void;
  dispose(): void;
}

export function buildTunnelEffectsRig(scene: THREE.Scene): ITunnelEffectsRig {
  const cones = createHeadlightConeEffect(scene);
  const sparks = createThirdRailSparkEffect(scene);
  const dust = createTunnelDustEffect(scene);
  const sand = createBogieSandEffect(scene);
  const winterAero = createWinterAeroVfxEffect(scene);
  let quality: GraphicsQualityId = 'high';

  return {
    setQuality: (nextQuality) => {
      quality = nextQuality;
      sparks.setQuality(nextQuality);
      dust.setQuality(nextQuality);
      winterAero.setQuality(nextQuality);
    },
    update: (snapshot, alignment, dtSec) => {
      cones.update(snapshot, alignment, quality);
      sparks.update(snapshot, alignment, dtSec);
      dust.update(snapshot, alignment, dtSec);
      sand.update(snapshot, alignment, dtSec);
      winterAero.update(snapshot, alignment, dtSec);
    },
    dispose: () => {
      cones.dispose(scene);
      sparks.dispose(scene);
      dust.dispose(scene);
      sand.dispose(scene);
      winterAero.dispose(scene);
    },
  };
}

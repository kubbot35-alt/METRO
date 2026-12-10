import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  loadSurfaceGlbMod,
  subscribeSurfaceGlbModUpdates,
  type ISurfaceGlbModTransform,
  type SurfaceGlbModSlot,
  type SurfaceVehicleModId,
} from './surfaceGlbModStore';

export interface ISurfaceGlbRuntimeRig {
  readonly exteriorGroup: THREE.Group;
  readonly gadgetGroup: THREE.Group;
  setActiveVehicle(vehicleId: SurfaceVehicleModId): void;
  hasExteriorOverride(): boolean;
  hasGadgetLoaded(): boolean;
  dispose(): void;
}

function disposeObjectSubtree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        const std = mat as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.normalMap?.dispose();
        std.roughnessMap?.dispose();
        std.metalnessMap?.dispose();
        std.bumpMap?.dispose();
        std.emissiveMap?.dispose();
        mat.dispose();
      }
    }
  });
}

function applyTransform(obj: THREE.Object3D, t: ISurfaceGlbModTransform): void {
  obj.scale.setScalar(t.scale);
  obj.rotation.set(0, THREE.MathUtils.degToRad(t.rotYDeg), 0);
  obj.position.set(0, t.offsetY, t.offsetZ);
}

/**
 * Runtime Three.js `.GLB/.GLTF` loader & mounter for custom user vehicle exteriors
 * and cockpit dashboard gadgets with deterministic VRAM disposal on swap or exit.
 */
export function createSurfaceGlbRuntimeRig(): ISurfaceGlbRuntimeRig {
  const loader = new GLTFLoader();
  const exteriorGroup = new THREE.Group();
  exteriorGroup.name = 'surface-glb-exterior-mod';
  const gadgetGroup = new THREE.Group();
  gadgetGroup.name = 'surface-glb-gadget-mod';

  let currentVehicleId: SurfaceVehicleModId | null = null;
  let exteriorLoaded = false;
  let gadgetLoaded = false;
  let disposed = false;
  let requestSeq = 0;

  const clearSlot = (slot: SurfaceGlbModSlot): void => {
    const target = slot === 'exterior' ? exteriorGroup : gadgetGroup;
    while (target.children.length > 0) {
      const child = target.children[0];
      target.remove(child);
      disposeObjectSubtree(child);
    }
    if (slot === 'exterior') exteriorLoaded = false;
    else gadgetLoaded = false;
  };

  const reloadSlot = async (vehicleId: SurfaceVehicleModId, slot: SurfaceGlbModSlot): Promise<void> => {
    const mySeq = ++requestSeq;
    const record = await loadSurfaceGlbMod(vehicleId, slot);
    if (disposed || currentVehicleId !== vehicleId || mySeq !== requestSeq) return;
    clearSlot(slot);
    if (!record) return;

    try {
      const gltf = await loader.parseAsync(record.bytes.slice(0), '');
      if (disposed || currentVehicleId !== vehicleId) {
        disposeObjectSubtree(gltf.scene);
        return;
      }
      const modelRoot = gltf.scene;
      modelRoot.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
      applyTransform(modelRoot, record.transform);
      if (slot === 'exterior') {
        exteriorGroup.add(modelRoot);
        exteriorLoaded = true;
      } else {
        gadgetGroup.add(modelRoot);
        gadgetLoaded = true;
      }
    } catch {
      clearSlot(slot);
    }
  };

  const reloadBoth = (vehicleId: SurfaceVehicleModId): void => {
    void reloadSlot(vehicleId, 'exterior').then(() => {
      if (!disposed && currentVehicleId === vehicleId) {
        void reloadSlot(vehicleId, 'gadget');
      }
    });
  };

  const unsub = subscribeSurfaceGlbModUpdates((vehId, slot) => {
    if (disposed || vehId !== currentVehicleId) return;
    void reloadSlot(vehId, slot);
  });

  return {
    exteriorGroup,
    gadgetGroup,
    setActiveVehicle(vehicleId: SurfaceVehicleModId): void {
      if (disposed || vehicleId === currentVehicleId) return;
      currentVehicleId = vehicleId;
      clearSlot('exterior');
      clearSlot('gadget');
      reloadBoth(vehicleId);
    },
    hasExteriorOverride(): boolean {
      return exteriorLoaded;
    },
    hasGadgetLoaded(): boolean {
      return gadgetLoaded;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      unsub();
      clearSlot('exterior');
      clearSlot('gadget');
    },
  };
}

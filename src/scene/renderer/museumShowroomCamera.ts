import * as THREE from 'three';
import { DEPOT_HALL_BAY_LATERAL_X_M } from '../../domain/depotHallSystem';
import { RAIL_CROWN_HEIGHT_M } from '../../domain/graphicsCalibration';
import { getMuseumHotspotSpec, type MuseumHotspotId } from '../../domain/museumXrayCatalog';
import { M1_SURFACE_ELEVATION_M } from '../../domain/trackAlignment';
import { MUSEUM_SHOWCASE_TRAIN_Z } from '../depot/trainXrayCutawayBuilder';
import type { ISceneRendererContext } from './rendererContext';

const _desiredPos = new THREE.Vector3();
const _desiredLook = new THREE.Vector3();

export function applyMuseumShowroomCamera(ctx: ISceneRendererContext, dtSec: number): void {
  if (!ctx.camera || !ctx.cabRig || !ctx.playerTrainRig) return;
  ctx.cabRig.group.visible = false;
  if (ctx.passengerInteriorRig) ctx.passengerInteriorRig.group.visible = false;
  ctx.playerTrainRig.group.visible = true;

  const baseX = DEPOT_HALL_BAY_LATERAL_X_M;
  const baseY = M1_SURFACE_ELEVATION_M + RAIL_CROWN_HEIGHT_M;
  const baseZ = MUSEUM_SHOWCASE_TRAIN_Z;
  const hs = getMuseumHotspotSpec(ctx.museumState.selectedHotspotId);

  if (ctx.cabFillLight) {
    ctx.cabFillLight.intensity = ctx.museumState.xRayMode ? 34 : 26;
    ctx.cabFillLight.distance = 52;
    ctx.cabFillLight.color.setHex(ctx.museumState.xRayMode ? 0xe0f2fe : 0xf8fafc);
    ctx.cabFillLight.position.set(
      baseX + Math.sin(ctx.museumState.orbitYawRad) * 6.5,
      baseY + 4.4,
      baseZ + 8.5 - Math.cos(ctx.museumState.orbitYawRad) * 6.5,
    );
  }

  if (hs) {
    _desiredLook.set(baseX + hs.localX, baseY + hs.localY, baseZ + hs.localZ);
    const orbitDist = Math.min(ctx.museumState.orbitDistanceM, 9.5);
    const cosPitch = Math.cos(ctx.museumState.orbitPitchRad);
    _desiredPos.set(
      _desiredLook.x + Math.sin(ctx.museumState.orbitYawRad) * cosPitch * orbitDist,
      Math.max(baseY + 0.65, _desiredLook.y + Math.sin(ctx.museumState.orbitPitchRad) * orbitDist + 0.35),
      _desiredLook.z - Math.cos(ctx.museumState.orbitYawRad) * cosPitch * orbitDist,
    );
  } else {
    _desiredLook.set(baseX, baseY + 1.85, baseZ + 8.5);
    const dist = ctx.museumState.orbitDistanceM;
    const cosPitch = Math.cos(ctx.museumState.orbitPitchRad);
    _desiredPos.set(
      _desiredLook.x + Math.sin(ctx.museumState.orbitYawRad) * cosPitch * dist,
      Math.max(baseY + 0.85, _desiredLook.y + Math.sin(ctx.museumState.orbitPitchRad) * dist),
      _desiredLook.z - Math.cos(ctx.museumState.orbitYawRad) * cosPitch * dist,
    );
  }

  const safeDt = Math.max(0.016, Math.min(dtSec, 0.1));
  if (!ctx.museumCamInitialized) {
    ctx.museumCamPos.copy(_desiredPos);
    ctx.museumLookTarget.copy(_desiredLook);
    ctx.museumCamInitialized = true;
  } else {
    const lambda = hs ? 7.5 : 8.5;
    ctx.museumCamPos.x = THREE.MathUtils.damp(ctx.museumCamPos.x, _desiredPos.x, lambda, safeDt);
    ctx.museumCamPos.y = THREE.MathUtils.damp(ctx.museumCamPos.y, _desiredPos.y, lambda, safeDt);
    ctx.museumCamPos.z = THREE.MathUtils.damp(ctx.museumCamPos.z, _desiredPos.z, lambda, safeDt);
    ctx.museumLookTarget.x = THREE.MathUtils.damp(ctx.museumLookTarget.x, _desiredLook.x, lambda, safeDt);
    ctx.museumLookTarget.y = THREE.MathUtils.damp(ctx.museumLookTarget.y, _desiredLook.y, lambda, safeDt);
    ctx.museumLookTarget.z = THREE.MathUtils.damp(ctx.museumLookTarget.z, _desiredLook.z, lambda, safeDt);
  }

  ctx.camera.rotation.order = 'YXZ';
  ctx.camera.position.copy(ctx.museumCamPos);
  ctx.camera.lookAt(ctx.museumLookTarget);
  const targetFov = hs ? 44 : 50;
  if (Math.abs(ctx.camera.fov - targetFov) > 0.08) {
    ctx.camera.fov = THREE.MathUtils.damp(ctx.camera.fov, targetFov, 6, safeDt);
    ctx.camera.updateProjectionMatrix();
  }
}

export function pickMuseumHotspotAtPointer(
  ctx: ISceneRendererContext,
  event: PointerEvent,
  raycaster: THREE.Raycaster,
  pointerNdc: THREE.Vector2,
): boolean {
  if (!ctx.museumState.active || !ctx.museumState.xRayMode) return false;
  if (!ctx.museumXrayRig || !ctx.camera || !ctx.renderer || !ctx.onMuseumHotspotSelect) return false;
  const rect = ctx.renderer.domElement.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  pointerNdc.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointerNdc, ctx.camera);
  const hits = raycaster.intersectObjects([...ctx.museumXrayRig.interactiveMeshes], false);
  const id = hits[0]?.object.userData.museumHotspotId as MuseumHotspotId | undefined;
  if (!id) return false;
  ctx.onMuseumHotspotSelect(id);
  return true;
}

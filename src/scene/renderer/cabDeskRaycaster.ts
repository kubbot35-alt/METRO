import * as THREE from 'three';
import type { CabControlId, ICabHoverTooltip } from '../../domain/cabControlsCatalog';
import type { McbCircuitId } from '../../domain/equipmentCabinetSystem';
import { isModalOrUiOverlayTarget } from '../../input/pointerLockGuard';
import type { ISceneRendererContext } from './rendererContext';

const HOVER_THROTTLE_MS = 45;

export interface ICabDeskRaycaster {
  handlePointerMove(ctx: ISceneRendererContext, event: PointerEvent): void;
  handlePointerDown(ctx: ISceneRendererContext, event: PointerEvent): boolean;
  clearHover(ctx: ISceneRendererContext): void;
}

interface IPickedCabHit {
  readonly cabControlId: CabControlId | null;
  readonly mcbCircuitId: McbCircuitId | null;
}

export class CabDeskRaycaster implements ICabDeskRaycaster {
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private lastMoveMs = 0;
  private lastHoveredId: CabControlId | null = null;

  public handlePointerMove(ctx: ISceneRendererContext, event: PointerEvent): void {
    const now = performance.now();
    if (now - this.lastMoveMs < HOVER_THROTTLE_MS) return;
    this.lastMoveMs = now;
    const hit = this.pickAtPointer(ctx, event);
    if (ctx.renderer) {
      ctx.renderer.domElement.style.cursor = hit.cabControlId || hit.mcbCircuitId ? 'pointer' : '';
    }
    if (!hit.cabControlId) {
      if (this.lastHoveredId !== null) {
        this.lastHoveredId = null;
        ctx.onCabControlHover?.(null);
      }
      return;
    }
    this.lastHoveredId = hit.cabControlId;
    const tooltip: ICabHoverTooltip = { controlId: hit.cabControlId, screenX: event.clientX, screenY: event.clientY };
    ctx.onCabControlHover?.(tooltip);
  }

  public handlePointerDown(ctx: ISceneRendererContext, event: PointerEvent): boolean {
    if (event.button !== 0) return false;
    const hit = this.pickAtPointer(ctx, event);
    if (hit.mcbCircuitId) {
      ctx.onMcbBreakerClick?.(hit.mcbCircuitId);
      return true;
    }
    if (hit.cabControlId) {
      ctx.onCabControlClick?.(hit.cabControlId);
      return true;
    }
    return false;
  }

  public clearHover(ctx: ISceneRendererContext): void {
    if (this.lastHoveredId !== null) {
      this.lastHoveredId = null;
      ctx.onCabControlHover?.(null);
    }
    if (ctx.renderer) ctx.renderer.domElement.style.cursor = '';
  }

  private pickAtPointer(ctx: ISceneRendererContext, event: PointerEvent): IPickedCabHit {
    const snap = ctx.lastSnapshot;
    if (!snap || snap.phase !== 'playing' || snap.cameraMode !== 'cab') {
      return { cabControlId: null, mcbCircuitId: null };
    }
    if (!ctx.renderer || !ctx.camera || !ctx.cabRig) {
      return { cabControlId: null, mcbCircuitId: null };
    }
    if (isModalOrUiOverlayTarget(event.target, ctx.renderer.domElement)) {
      return { cabControlId: null, mcbCircuitId: null };
    }
    const targets = ctx.cabRig.getActiveInteractiveControls?.() ?? [];
    if (targets.length === 0) return { cabControlId: null, mcbCircuitId: null };
    const rect = ctx.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { cabControlId: null, mcbCircuitId: null };
    this.pointerNdc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -(((event.clientY - rect.top) / rect.height) * 2 - 1),
    );
    this.raycaster.setFromCamera(this.pointerNdc, ctx.camera);
    const hits = this.raycaster.intersectObjects([...targets], false);
    const first = hits[0]?.object.userData;
    const cabId = typeof first?.cabControlId === 'string' ? (first.cabControlId as CabControlId) : null;
    const mcbId = typeof first?.mcbCircuitId === 'string' ? (first.mcbCircuitId as McbCircuitId) : null;
    return { cabControlId: cabId, mcbCircuitId: mcbId };
  }
}

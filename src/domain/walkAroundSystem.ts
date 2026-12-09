import { STATION_PLATFORM_FLOOR_Y, type StationWalkZone } from './stationMezzanineGeometry';
import { isNearMezzanineTicketMachine } from './ticketMachineCatalog';
import type { DoorSide } from './types';
import {
  buildInitialCheckpoints,
  clampWalkLocalPosition,
  INSPECTION_POINT_BONUS_PTS,
  INSPECTION_XP_BONUS_PCT,
  resolveWalkLocation,
  SPRINT_SPEED_MS,
  supportsInteriorWalk,
  TUNNEL_WALKWAY_FLOOR_Y,
  WALK_EYE_HEIGHT_M,
  WALK_SPEED_MS,
} from './walkAroundHelpers';
import type {
  IInspectionCheckpoint,
  IWalkAroundContext,
  IWalkAroundController,
  IWalkAroundMoveInput,
  IWalkAroundState,
  IWalkAroundStepResult,
  IWalkInteractOutcome,
  InspectionPointId,
  WalkAroundLocation,
  WalkInteractableId,
  WalkSurfaceType,
} from './walkAroundTypes';

export { INSPECTION_POINT_BONUS_PTS, INSPECTION_XP_BONUS_PCT, SPRINT_SPEED_MS, WALK_EYE_HEIGHT_M, WALK_SPEED_MS };

export class WalkAroundSystem implements IWalkAroundController {
  private active = false;
  private location: WalkAroundLocation = 'depot';
  private platformSide: DoorSide = 'left';
  private localX = -2.35;
  private localZ = -1.6;
  private floorY = STATION_PLATFORM_FLOOR_Y;
  private walkZone: StationWalkZone = 'platform';
  private anchorStationDistanceM: number | null = null;
  private baseYawRad = 0;
  private yawRad = 0;
  private pitchRad = 0;
  private bobPhase = 0;
  private lastStepIndex = 0;
  private isMoving = false;
  private inInteriorCorridor = false;
  private flashlightOn = false;
  private thirdRailBlocked = false;
  private fareGateBlocked = false;
  private hasValidTicket = false;
  private checkpoints: IInspectionCheckpoint[] = [...buildInitialCheckpoints(-1)];

  public reset(): void {
    this.active = false;
    this.location = 'depot';
    this.platformSide = 'left';
    this.localX = -2.35; this.localZ = -1.6;
    this.floorY = STATION_PLATFORM_FLOOR_Y;
    this.walkZone = 'platform';
    this.anchorStationDistanceM = null;
    this.baseYawRad = 0; this.yawRad = 0; this.pitchRad = 0;
    this.bobPhase = 0; this.lastStepIndex = 0;
    this.isMoving = false; this.inInteriorCorridor = false;
    this.flashlightOn = false; this.thirdRailBlocked = false;
    this.fareGateBlocked = false; this.hasValidTicket = false;
    this.checkpoints = [...buildInitialCheckpoints(-1)];
  }

  public canEnter(ctx: IWalkAroundContext): boolean {
    return resolveWalkLocation(ctx) !== null;
  }

  public enter(ctx: IWalkAroundContext): boolean {
    const loc = resolveWalkLocation(ctx);
    if (!loc) return false;
    if (loc === 'som_station') {
      this.forceEnterSomStation(ctx.platformSide);
      return true;
    }
    const sideSign = ctx.platformSide === 'right' ? 1 : -1;
    this.active = true;
    this.location = loc;
    this.platformSide = ctx.platformSide;
    this.inInteriorCorridor = false;
    this.thirdRailBlocked = false;
    this.walkZone = 'platform';
    this.anchorStationDistanceM = ctx.passengerPlatformRoamActive
      ? (ctx.nearestStationDistanceM ?? ctx.positionM)
      : null;
    if (loc === 'tunnel') {
      this.localX = 2.28;
      this.localZ = -1.4;
      this.floorY = TUNNEL_WALKWAY_FLOOR_Y;
      this.baseYawRad = Math.PI * 0.92;
      this.yawRad = this.baseYawRad;
      this.pitchRad = -0.05;
    } else if (ctx.passengerPlatformRoamActive) {
      this.localX = sideSign > 0 ? 3.55 : -4.25;
      this.localZ = -22.0;
      this.floorY = STATION_PLATFORM_FLOOR_Y;
      this.baseYawRad = 0;
      this.yawRad = 0;
      this.pitchRad = -0.03;
    } else {
      this.localX = sideSign * (loc === 'depot' ? 2.65 : 2.85);
      this.localZ = loc === 'depot' ? 5.6 : -6.5;
      this.floorY = loc === 'station' ? STATION_PLATFORM_FLOOR_Y : 0.08;
      this.baseYawRad = sideSign > 0 ? 2.74 : -2.74;
      this.yawRad = this.baseYawRad;
      this.pitchRad = -0.04;
    }
    this.bobPhase = 0;
    this.lastStepIndex = 0;
    this.isMoving = false;
    if (this.checkpoints.every((c) => !c.inspected)) {
      this.checkpoints = [...buildInitialCheckpoints(sideSign)];
    }
    return true;
  }

  public forceEnterSomStation(platformSide: DoorSide): void {
    const sideSign = platformSide === 'right' ? 1 : -1;
    this.active = true;
    this.location = 'som_station';
    this.platformSide = platformSide;
    this.inInteriorCorridor = false;
    this.thirdRailBlocked = false;
    this.localX = sideSign * 3.35;
    this.localZ = -48.0;
    this.floorY = STATION_PLATFORM_FLOOR_Y;
    this.walkZone = 'platform';
    this.anchorStationDistanceM = null;
    this.baseYawRad = sideSign > 0 ? -0.04 : 0.04;
    this.yawRad = this.baseYawRad;
    this.pitchRad = -0.04;
    this.bobPhase = 0;
    this.lastStepIndex = 0;
    this.isMoving = false;
  }

  public exit(): boolean {
    if (!this.active) return false;
    this.active = false;
    this.isMoving = false;
    this.inInteriorCorridor = false;
    this.flashlightOn = false;
    this.thirdRailBlocked = false;
    this.anchorStationDistanceM = null;
    return true;
  }

  public toggleFlashlight(): boolean {
    if (!this.active) {
      this.flashlightOn = false;
      return false;
    }
    this.flashlightOn = !this.flashlightOn;
    return this.flashlightOn;
  }

  public grantFareTicket(): void {
    this.hasValidTicket = true;
    this.fareGateBlocked = false;
  }

  public setLookAngles(yawRad: number, pitchRad: number): void {
    this.baseYawRad = yawRad;
    this.yawRad = yawRad;
    this.pitchRad = Math.max(-1.05, Math.min(1.05, pitchRad));
  }

  public step(move: IWalkAroundMoveInput, ctx: IWalkAroundContext, dtSec: number): IWalkAroundStepResult {
    const surfaceType = this.resolveSurfaceType();
    if (!this.active) return { footstepTriggered: false, surfaceType };
    const stayAnchored = this.location === 'som_station' || Boolean(ctx.passengerPlatformRoamActive);
    if (ctx.phase !== 'playing' || (!stayAnchored && ctx.speedKmh > 0.35)) {
      this.exit();
      return { footstepTriggered: false, surfaceType };
    }
    if (typeof move.yawRad === 'number') this.yawRad = this.baseYawRad + move.yawRad;
    if (typeof move.pitchRad === 'number') this.pitchRad = Math.max(-1.05, Math.min(1.05, -0.04 + move.pitchRad));
    const dt = Math.max(0, Math.min(dtSec, 0.05));
    const fwd = (move.forward ? 1 : 0) - (move.backward ? 1 : 0);
    const strafe = (move.right ? 1 : 0) - (move.left ? 1 : 0);
    this.isMoving = fwd !== 0 || strafe !== 0;
    if (!this.isMoving || dt <= 0) return { footstepTriggered: false, surfaceType };
    const dist = this.advancePlayerCoords(fwd, strafe, move.sprint, ctx, dt);
    this.bobPhase += dist * 3.1;
    const stepIdx = Math.floor(this.bobPhase / Math.PI);
    const footstepTriggered = stepIdx > this.lastStepIndex && dist > 0.004;
    this.lastStepIndex = stepIdx;
    return { footstepTriggered, surfaceType: this.resolveSurfaceType() };
  }

  public interact(ctx: IWalkAroundContext, explicitTarget?: WalkInteractableId): IWalkInteractOutcome {
    if (!this.active) return { action: 'none' };
    const target = explicitTarget ?? this.findNearbyInteractable(ctx);
    if (!target) return { action: 'none' };
    if (target === 'tunnel_valve' || target === 'tunnel_shoe' || target === 'tunnel_obstacle') {
      return { action: 'tunnel_repair', tunnelTargetId: target };
    }
    if (target === 'som_escalator' || target === 'som_sos' || target === 'som_luggage' || target === 'som_aed') {
      return { action: 'som_interact', somTargetId: target };
    }
    if (target === 'front_cab') {
      this.exit();
      return { action: 'board_front_cab', feedbackPl: 'Powrót do kabiny czołowej' };
    }
    if (target === 'rear_cab') {
      if (ctx.turnaroundStep1Secured === false) {
        return {
          action: 'none',
          feedbackPl: 'Najpierw zabezpiecz aktywną kabinę (Krok 1: nastawnik 0, hamulec postojowy, wyłącz pulpit)',
        };
      }
      this.exit();
      return {
        action: 'board_rear_cab',
        bonusPoints: 50,
        feedbackPl: 'Piesza zmiana kabiny (+50 pkt) — odblokuj nowy pulpit i ustaw światła (Krok 3/3)',
      };
    }
    if (target === 'service_board') {
      return { action: 'service_board', feedbackPl: 'Tablica Serwisowa STP Kabaty — przegląd techniczny taboru' };
    }
    if (target === 'ticket_machine') {
      return { action: 'ticket_machine', feedbackPl: 'Biletomat WTP / ZTM Warszawa' };
    }
    return this.inspectPoint(target, ctx);
  }

  public inspectPoint(id: InspectionPointId, ctx: IWalkAroundContext): IWalkInteractOutcome {
    const idx = this.checkpoints.findIndex((c) => c.id === id);
    if (idx < 0 || this.checkpoints[idx].inspected) return { action: 'none' };
    const next = this.checkpoints.map((c, i) => (i === idx ? { ...c, inspected: true } : c));
    this.checkpoints = next;
    const allDone = next.every((c) => c.inspected);
    const cp = next[idx];
    const feedbackPl = allDone
      ? ctx.coldDarkEnabled
        ? 'Inspekcja przed służbą ukończona (3/3) — aktywowano premię +25% XP!'
        : 'Inspekcja składu ukończona (3/3) — pojazd gotowy do jazdy!'
      : `Skontrolowano: ${cp.labelPl} (${next.filter((c) => c.inspected).length}/3)`;
    return { action: 'inspected', checkpointId: id, allCompletedNow: allDone, feedbackPl, bonusPoints: INSPECTION_POINT_BONUS_PTS };
  }

  public getState(ctx: IWalkAroundContext): IWalkAroundState {
    const inspectedCount = this.checkpoints.filter((c) => c.inspected).length;
    const inspectionCompleted = inspectedCount === this.checkpoints.length;
    const nearby = this.active ? this.findNearbyInteractable(ctx) : null;
    const isSom = this.location === 'som_station';
    return {
      active: this.active, canEnter: this.canEnter(ctx), location: this.location, platformSide: this.platformSide,
      localX: Number(this.localX.toFixed(2)), localZ: Number(this.localZ.toFixed(2)),
      floorY: Number(this.floorY.toFixed(2)), walkZone: this.walkZone,
      anchorStationDistanceM: this.anchorStationDistanceM,
      eyeY: WALK_EYE_HEIGHT_M, yawRad: this.yawRad, pitchRad: this.pitchRad,
      bobPhase: this.bobPhase, bobOffsetY: this.isMoving ? Math.sin(this.bobPhase * 2) * 0.038 : 0,
      isMoving: this.isMoving, inInteriorCorridor: this.inInteriorCorridor,
      canUseInteriorCorridor: !isSom && this.location !== 'tunnel' && !ctx.passengerPlatformRoamActive && supportsInteriorWalk(ctx.trainModelId),
      surfaceType: this.resolveSurfaceType(),
      checkpoints: this.checkpoints, inspectedCount, totalCheckpoints: this.checkpoints.length,
      inspectionCompleted, inspectionXpBonusPct: inspectionCompleted && ctx.coldDarkEnabled ? INSPECTION_XP_BONUS_PCT : 0,
      nearbyInteractable: nearby,
      canBoardFrontCab: this.active && !isSom && !ctx.passengerPlatformRoamActive && Math.hypot(this.localX, this.localZ + 1.5) <= 4.4 && this.floorY < 1.6,
      canBoardRearCab: this.active && !isSom && !ctx.passengerPlatformRoamActive && ctx.turnaroundPhase === 'ready_to_switch' && ctx.turnaroundStep1Secured !== false && Math.abs(this.localZ + 116.0) <= 5.5 && this.floorY < 1.6,
      flashlightOn: this.active && this.flashlightOn,
      thirdRailBlocked: this.active && this.location === 'tunnel' && this.thirdRailBlocked,
      fareGateBlocked: this.active && this.fareGateBlocked,
      hasValidTicket: this.hasValidTicket || isSom,
      vestEquipped: Boolean(ctx.tunnelVestEquipped),
    };
  }

  private advancePlayerCoords(fwd: number, strafe: number, sprint: boolean, ctx: IWalkAroundContext, dt: number): number {
    const mag = Math.hypot(fwd, strafe) || 1;
    const speed = sprint ? SPRINT_SPEED_MS : WALK_SPEED_MS;
    const [fNorm, sNorm] = [fwd / mag, strafe / mag];
    const dx = (-Math.sin(this.yawRad) * fNorm + Math.cos(this.yawRad) * sNorm) * speed * dt;
    const dz = (Math.cos(this.yawRad) * fNorm + Math.sin(this.yawRad) * sNorm) * speed * dt;
    const sideSign = this.platformSide === 'right' ? 1 : -1;
    const refPosM = this.anchorStationDistanceM ?? ctx.positionM;
    const stationOffsetZ = typeof ctx.nearestStationDistanceM === 'number'
      ? ctx.nearestStationDistanceM - refPosM
      : 0;
    const clamped = clampWalkLocalPosition(
      this.localX + dx,
      this.localZ + dz,
      this.location,
      sideSign,
      this.location !== 'tunnel' && this.location !== 'som_station' && !ctx.passengerPlatformRoamActive && supportsInteriorWalk(ctx.trainModelId),
      this.inInteriorCorridor,
      {
        prevX: this.localX,
        prevZ: this.localZ,
        prevFloorY: this.floorY,
        layout: ctx.platformLayout,
        stationOffsetZ,
        hasFarePass: this.location === 'som_station' || this.hasValidTicket,
      },
    );
    const moved = Math.hypot(clamped.x - this.localX, clamped.z - this.localZ);
    this.localX = clamped.x;
    this.localZ = clamped.z;
    this.floorY = clamped.floorY;
    this.walkZone = clamped.walkZone;
    this.inInteriorCorridor = clamped.interior;
    this.thirdRailBlocked = clamped.thirdRailBlocked;
    this.fareGateBlocked = Boolean(clamped.fareGateBlocked);
    return moved;
  }

  private isNearTicketMachine(ctx: IWalkAroundContext): boolean {
    if (this.walkZone !== 'mezzanine_north' && this.walkZone !== 'mezzanine_south') return false;
    const sideSign = this.platformSide === 'right' ? 1 : -1;
    const layout = ctx.platformLayout ?? (sideSign >= 0 ? 'side' : 'island');
    const refPosM = this.anchorStationDistanceM ?? ctx.positionM;
    const stationOffsetZ = typeof ctx.nearestStationDistanceM === 'number' ? ctx.nearestStationDistanceM - refPosM : 0;
    const stationRelZ = stationOffsetZ - this.localZ;
    return isNearMezzanineTicketMachine(this.localX, stationRelZ, layout, 3.35);
  }

  private findNearbyInteractable(ctx: IWalkAroundContext): WalkInteractableId | null {
    if (this.isNearTicketMachine(ctx)) return 'ticket_machine';
    if (this.location === 'som_station') {
      if (ctx.somTargetId && typeof ctx.somTargetLocalX === 'number' && typeof ctx.somTargetLocalZ === 'number') {
        if (Math.hypot(this.localX - ctx.somTargetLocalX, this.localZ - ctx.somTargetLocalZ) <= 3.8) {
          return ctx.somTargetId;
        }
      }
      return null;
    }
    if (this.location === 'tunnel' && ctx.tunnelInterventionActive && ctx.tunnelTargetId) {
      const tx = ctx.tunnelTargetLocalX ?? 1.56;
      const tz = ctx.tunnelTargetLocalZ ?? -44.2;
      if (Math.hypot(this.localX - tx, this.localZ - tz) <= 4.1) {
        return ctx.tunnelTargetId;
      }
    }
    if (this.location === 'depot') {
      if (Math.hypot(this.localX + 3.65, this.localZ - 4.2) <= 3.1) return 'service_board';
      for (const cp of this.checkpoints) {
        if (!cp.inspected && Math.hypot(this.localX - cp.localX, this.localZ - cp.localZ) <= 3.35) return cp.id;
      }
    }
    if (ctx.turnaroundPhase === 'ready_to_switch' && Math.abs(this.localZ + 116.0) <= 5.5) return 'rear_cab';
    if (Math.hypot(this.localX, this.localZ + 1.5) <= 4.4) return 'front_cab';
    return null;
  }

  private resolveSurfaceType(): WalkSurfaceType {
    if (this.inInteriorCorridor) return 'car_floor';
    return this.location === 'station' || this.location === 'som_station' ? 'granite' : 'concrete';
  }
}

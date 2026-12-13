import { useCallback, useEffect, useRef, useState } from 'react';
import { getMetroLineSpec } from '../../domain/routeData';
import {
  buildSwietokrzyskaWalkthroughCaption,
  computeTransferFadeOpacity,
  createIdleSwietokrzyskaWalkthroughState,
  resolveSwietokrzyskaSourceLine,
  resolveSwietokrzyskaTransferOffer,
  SWIETOKRZYSKA_WALKTHROUGH_DURATION_SEC,
  SWIETOKRZYSKA_WALKTHROUGH_SWAP_PROGRESS,
  type ISwietokrzyskaWalkthroughState,
  type SwietokrzyskaTransferDirection,
} from '../../domain/swietokrzyskaTransferHub';
import type { IMetroLineSpec, RouteDirection } from '../../domain/types';
import type { IGameRuntimeRefs } from './types';

/**
 * Controller surface for triggering and observing the Świętokrzyska M1 ↔ M2 FPP walkthrough transfer.
 */
export interface ISwietokrzyskaTransferController {
  readonly swietokrzyskaWalkthrough: ISwietokrzyskaWalkthroughState;
  readonly startSwietokrzyskaTransfer: () => void;
}

/**
 * Dependencies injected into `useSwietokrzyskaTransferController` (DIP).
 */
export interface ISwietokrzyskaTransferDeps {
  readonly refs: IGameRuntimeRefs;
  readonly syncNow: () => void;
  readonly setBaseLineSpec: (line: IMetroLineSpec) => void;
  readonly setRouteDirection: (dir: RouteDirection) => void;
  readonly setStartStationIndex: (idx: number) => void;
}

/**
 * Coordinates the smooth FPP walkthrough camera animation through the Świętokrzyska
 * transfer corridor and executes the midpoint line switch while preserving session continuity.
 *
 * @param deps - Runtime refs, sync callback, and route UI state setters.
 * @returns Reactive walkthrough state and action trigger.
 */
export function useSwietokrzyskaTransferController(
  deps: ISwietokrzyskaTransferDeps,
): ISwietokrzyskaTransferController {
  const { refs, syncNow, setBaseLineSpec, setRouteDirection, setStartStationIndex } = deps;
  const [walkthrough, setWalkthrough] = useState<ISwietokrzyskaWalkthroughState>(
    createIdleSwietokrzyskaWalkthroughState,
  );
  const rafRef = useRef<number | null>(null);
  const activeRef = useRef<boolean>(false);

  const cancelAnimation = useCallback((): void => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    activeRef.current = false;
    refs.renderer.current?.setSwietokrzyskaWalkthroughState?.(null);
  }, [refs]);

  useEffect(() => cancelAnimation, [cancelAnimation]);

  const startSwietokrzyskaTransfer = useCallback((): void => {
    if (activeRef.current) return;
    refs.audio.current?.unlock();

    const snap = refs.sim.current.getSnapshot();
    const offer = resolveSwietokrzyskaTransferOffer(snap);
    const fallbackLine = resolveSwietokrzyskaSourceLine(snap.line.id, snap.line.badgeCode);
    const isPassengerHub = snap.gameMode === 'passenger' && Boolean(snap.passengerFreeRoam?.canTransferAtSwietokrzyska);

    if (!offer && !(isPassengerHub && fallbackLine)) return;

    const direction: SwietokrzyskaTransferDirection =
      offer?.direction ?? (fallbackLine === 'M1' ? 'm1_to_m2' : 'm2_to_m1');
    const targetLineId = direction === 'm1_to_m2' ? 'M2' : 'M1';

    activeRef.current = true;
    let lastTickMs = performance.now();
    let elapsedSec = 0;
    let swapped = false;

    const step = (): void => {
      if (!activeRef.current) return;
      const nowMs = performance.now();
      const dtSec = Math.min(0.12, Math.max(0.004, (nowMs - lastTickMs) / 1000));
      lastTickMs = nowMs;
      elapsedSec += dtSec;
      const progress01 = Math.min(1, elapsedSec / SWIETOKRZYSKA_WALKTHROUGH_DURATION_SEC);

      if (!swapped && progress01 >= SWIETOKRZYSKA_WALKTHROUGH_SWAP_PROGRESS) {
        swapped = true;
        const ok = refs.sim.current.transferAtSwietokrzyskaHub?.() ?? false;
        if (ok) {
          const nextSnap = refs.sim.current.getSnapshot();
          setBaseLineSpec(getMetroLineSpec(targetLineId));
          setRouteDirection('normal');
          setStartStationIndex(nextSnap.currentStation.stationIndex);
          syncNow();
        }
      }

      if (progress01 >= 1) {
        cancelAnimation();
        setWalkthrough(createIdleSwietokrzyskaWalkthroughState());
        syncNow();
        return;
      }

      const caption = buildSwietokrzyskaWalkthroughCaption(direction, swapped);
      const nextState: ISwietokrzyskaWalkthroughState = {
        active: true,
        direction,
        progress01,
        swappedLine: swapped,
        fadeOpacity: computeTransferFadeOpacity(progress01),
        captionPl: caption.captionPl,
        captionEn: caption.captionEn,
      };
      refs.renderer.current?.setSwietokrzyskaWalkthroughState?.(nextState);
      setWalkthrough(nextState);
      rafRef.current = window.requestAnimationFrame(step);
    };

    const initialCaption = buildSwietokrzyskaWalkthroughCaption(direction, false);
    const initialState: ISwietokrzyskaWalkthroughState = {
      active: true,
      direction,
      progress01: 0,
      swappedLine: false,
      fadeOpacity: 0,
      captionPl: initialCaption.captionPl,
      captionEn: initialCaption.captionEn,
    };
    refs.renderer.current?.setSwietokrzyskaWalkthroughState?.(initialState);
    setWalkthrough(initialState);
    syncNow();
    lastTickMs = performance.now();
    rafRef.current = window.requestAnimationFrame(step);
  }, [cancelAnimation, refs, setBaseLineSpec, setRouteDirection, setStartStationIndex, syncNow]);

  return {
    swietokrzyskaWalkthrough: walkthrough,
    startSwietokrzyskaTransfer,
  };
}

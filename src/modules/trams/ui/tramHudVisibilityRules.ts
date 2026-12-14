import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';

export interface ITramCriticalBanner {
  readonly textPl: string;
  readonly textEn: string;
  readonly severity: 'danger' | 'warning';
  readonly testId?: string;
}

export interface ITramTopBarStatusBadges {
  readonly doorsLabelPl: string;
  readonly doorsLabelEn: string;
  readonly doorsOpen: boolean;
  readonly powerLabelPl: string;
  readonly powerLabelEn: string;
  readonly powerTone: 'ok' | 'warn' | 'danger';
}

/**
 * Pure HUD visibility rule: suppresses repetitive instructional status toasts in the center
 * of the windshield and surfaces only genuine active driving hazards (FCA radar obstacle,
 * 600V fast breaker trip, or vigilance Czuwak alarm).
 */
export function resolveTramCriticalBanner(
  snapshot: Pick<
    ITramSimulationSnapshot,
    | 'collisionAssistWarning'
    | 'hazardAheadAlertPl'
    | 'hazardAheadAlertEn'
    | 'wsBreakerTripped'
    | 'czuwakAlertActive'
    | 'passengerMode'
  >,
): ITramCriticalBanner | null {
  if (snapshot.passengerMode.enabled) return null;
  if (snapshot.collisionAssistWarning && snapshot.hazardAheadAlertPl && snapshot.hazardAheadAlertEn) {
    return {
      textPl: snapshot.hazardAheadAlertPl,
      textEn: snapshot.hazardAheadAlertEn,
      severity: 'danger',
      testId: 'tram-fca-warning',
    };
  }
  if (snapshot.wsBreakerTripped) {
    return {
      textPl: 'Wyłącznik szybki 600V rozłączony — ustaw 0 i naciśnij [G]',
      textEn: '600V Fast Breaker tripped — set 0 and press [G]',
      severity: 'danger',
    };
  }
  if (snapshot.czuwakAlertActive) {
    return {
      textPl: 'Czuwak aktywny — potwierdź [Y]',
      textEn: 'Vigilance alert — acknowledge [Y]',
      severity: 'warning',
    };
  }
  return null;
}

/**
 * Formats compact door and 600V/battery power status tags for the thin top HUD bar
 * so no floating startup procedure cards need to clutter the windshield.
 */
export function formatTramTopBarPowerAndDoors(
  snapshot: Pick<
    ITramSimulationSnapshot,
    | 'selectedVehicle'
    | 'doorState'
    | 'leftDoorsOpen'
    | 'rightDoorsOpen'
    | 'batteryConverterOn'
    | 'pantographUp'
    | 'wsBreakerTripped'
    | 'lineVoltageV'
  >,
): ITramTopBarStatusBadges {
  const isWarsolino = snapshot.selectedVehicle === 'hyundai_140n_warsolino';
  const doorsOpen = isWarsolino
    ? Boolean(snapshot.leftDoorsOpen || snapshot.rightDoorsOpen)
    : snapshot.doorState !== 'closed';

  let doorsLabelPl = doorsOpen ? 'DRZWI: OTW' : 'DRZWI: ZAMK';
  let doorsLabelEn = doorsOpen ? 'DOORS: OPEN' : 'DOORS: CLSD';
  if (isWarsolino && doorsOpen) {
    const sides = `${snapshot.leftDoorsOpen ? 'L' : ''}${snapshot.rightDoorsOpen ? 'P' : ''}`;
    const sidesEn = `${snapshot.leftDoorsOpen ? 'L' : ''}${snapshot.rightDoorsOpen ? 'R' : ''}`;
    doorsLabelPl = `DRZWI ${sides}: OTW`;
    doorsLabelEn = `DOORS ${sidesEn}: OPEN`;
  }

  if (snapshot.wsBreakerTripped) {
    return {
      doorsLabelPl,
      doorsLabelEn,
      doorsOpen,
      powerLabelPl: 'WS 600V WYŁ [G]',
      powerLabelEn: '600V WS TRIP [G]',
      powerTone: 'danger',
    };
  }
  if (!snapshot.batteryConverterOn) {
    return {
      doorsLabelPl,
      doorsLabelEn,
      doorsOpen,
      powerLabelPl: 'BAT WYŁ [U]',
      powerLabelEn: 'BAT OFF [U]',
      powerTone: 'warn',
    };
  }
  if (!snapshot.pantographUp) {
    return {
      doorsLabelPl,
      doorsLabelEn,
      doorsOpen,
      powerLabelPl: 'PANTO DÓŁ [P]',
      powerLabelEn: 'PANTO DN [P]',
      powerTone: 'warn',
    };
  }
  return {
    doorsLabelPl,
    doorsLabelEn,
    doorsOpen,
    powerLabelPl: `${Math.round(snapshot.lineVoltageV)}V OK`,
    powerLabelEn: `${Math.round(snapshot.lineVoltageV)}V OK`,
    powerTone: 'ok',
  };
}

/**
 * Resolves whether the tram is currently inside the Zajezdnia R-3 Mokotów hall
 * (used to harmonize hall interior lighting and keep street AI traffic outside the yard).
 */
export function isTramInsideR3Hall(
  startMode: ITramSimulationSnapshot['startMode'],
  selectedLine: ITramSimulationSnapshot['selectedLine'],
  positionM: number,
  gateDistanceM = 62,
): boolean {
  return startMode === 'depot_r3_cold_dark' && selectedLine === '17' && positionM < gateDistanceM + 6;
}

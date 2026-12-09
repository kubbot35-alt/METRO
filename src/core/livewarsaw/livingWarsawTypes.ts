/**
 * Configurable frequency of random Warsaw street & track events.
 */
export type SurfaceEventFrequency = 'off' | 'realistic' | 'frequent';

/**
 * Time-of-day lighting preset shared by Tram and Bus surface modules.
 */
export type SurfaceTimeOfDay = 'morning' | 'noon' | 'sunset' | 'night';

/**
 * Dynamic urban incident categories simulated by the Living Warsaw director.
 */
export type DynamicCityEventKind =
  | 'emergency_vehicle'
  | 'blocked_track_nr'
  | 'jammed_turnout';

/**
 * Progression stage of a ZTM Nadzór Ruchu (NR) field patrol response.
 */
export type NrPatrolStage =
  | 'none'
  | 'idle_needed'
  | 'dispatched'
  | 'arriving'
  | 'clearing'
  | 'resolved';

/**
 * Rush-hour scaling profile computed from Warsaw simulation clock hour.
 */
export interface IRushHourProfile {
  /** Whether the current hour lies inside morning (07:00-09:30) or afternoon (15:30-18:00) peak. */
  readonly isRushHour: boolean;
  /** Whether the hour falls inside quiet night service (22:00-05:00). */
  readonly isNightWindow: boolean;
  /** Multiplier applied to active AI vehicle density and speed constraints. */
  readonly trafficDensityMultiplier: number;
  /** Multiplier applied to stop passenger queues and boarding volume. */
  readonly passengerDemandMultiplier: number;
  /** Additional passenger payload mass ratio (0..1) influencing acceleration/braking. */
  readonly passengerLoadMassRatio: number;
}

/**
 * Single log entry rendered in the ZTM Central Radio (`R`) console.
 */
export interface IRadioLogEntry {
  readonly id: number;
  readonly clockLabel: string;
  readonly sender: 'ZTM' | 'DRIVER' | 'NR';
  readonly messagePl: string;
  readonly messageEn: string;
}

/**
 * Live state of the dynamic Warsaw incident & ZTM Supervision Radio director.
 */
export interface IDynamicCityEventState {
  readonly frequency: SurfaceEventFrequency;
  readonly activeKind: DynamicCityEventKind | null;
  readonly eventRouteSM: number;
  readonly eventLateralOffsetM: number;
  readonly emergencyVehicleKind: 'ambulance' | 'firetruck';
  readonly emergencyVehicleSM: number;
  readonly emergencyCleared: boolean;
  readonly nrStage: NrPatrolStage;
  readonly nrPatrolSM: number;
  readonly nrAuthorizedLeftBypass: boolean;
  readonly jammedTurnoutId: string | null;
  readonly ironBarThrowProgress: number;
  readonly cooldownSec: number;
  readonly incidentTimeRemainingSec: number;
  readonly emergencyYieldBonuses: number;
  readonly emergencyYieldViolations: number;
  readonly nrInterventionsCompleted: number;
  readonly manualTurnoutThrows: number;
  readonly nextEventSeedIndex: number;
  readonly radioLogs: readonly IRadioLogEntry[];
}

/**
 * Live cabin climate, windshield edge frost/defogging, and passenger comfort telemetry.
 */
export interface ICabinEnvironmentState {
  readonly ambientTempC: number;
  readonly cabinTempC: number;
  readonly hvacOn: boolean;
  readonly defoggerOn: boolean;
  /** Edge perimeter frost/condensation level (0 = crystal clear, 1 = rim frosted). */
  readonly windshieldEdgeFog: number;
  /** Overall passenger satisfaction score (0..100%). */
  readonly passengerComfortPct: number;
  /** Auxiliary HVAC + Defogger electrical draw in kW. */
  readonly hvacPowerDrawKw: number;
}

/**
 * Live state for the Endless 24h Shift (`Tam i z powrotem`) mode.
 */
export interface IEndlessShiftState {
  readonly enabled: boolean;
  /** Direction along the line: `1` = outbound (Tam), `-1` = return (Z powrotem). */
  readonly routeDirection: 1 | -1;
  readonly completedHalfTrips: number;
  readonly shiftMultiplier: number;
  readonly layoverRemainingSec: number;
  /** Accumulated dynamic hour shift in 24h continuous clock mode. */
  readonly clockHourOffset: number;
  readonly finishRequestedByRadio: boolean;
}

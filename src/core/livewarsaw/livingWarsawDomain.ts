import type {
  DynamicCityEventKind,
  ICabinEnvironmentState,
  IDynamicCityEventState,
  IEndlessShiftState,
  IRadioLogEntry,
  IRushHourProfile,
  SurfaceEventFrequency,
  SurfaceTimeOfDay,
} from './livingWarsawTypes';

/**
 * Computes Warsaw rush-hour traffic, crowd, and passenger load multipliers for a 24h clock hour.
 *
 * @param clockHourFractional - Simulation time in hours [0, 24).
 * @returns Rush-hour scaling metrics for AI density, stop crowds, and vehicle mass.
 */
export function computeRushHourProfile(clockHourFractional: number): IRushHourProfile {
  const h = ((clockHourFractional % 24) + 24) % 24;
  const isMorningPeak = h >= 7.0 && h <= 9.5;
  const isAfternoonPeak = h >= 15.5 && h <= 18.0;
  const isRushHour = isMorningPeak || isAfternoonPeak;
  const isNightWindow = h >= 22.0 || h < 5.0;

  if (isRushHour) {
    return {
      isRushHour: true,
      isNightWindow: false,
      trafficDensityMultiplier: 1.55,
      passengerDemandMultiplier: 1.75,
      passengerLoadMassRatio: 0.85,
    };
  }
  if (isNightWindow) {
    return {
      isRushHour: false,
      isNightWindow: true,
      trafficDensityMultiplier: 0.42,
      passengerDemandMultiplier: 0.45,
      passengerLoadMassRatio: 0.2,
    };
  }
  return {
    isRushHour: false,
    isNightWindow: false,
    trafficDensityMultiplier: 1.0,
    passengerDemandMultiplier: 1.0,
    passengerLoadMassRatio: 0.5,
  };
}

/**
 * Resolves base ambient Warsaw temperature in degrees Celsius for weather and time of day.
 *
 * @param weather - Active surface weather key.
 * @param timeOfDay - Current sky/lighting bucket.
 * @returns Ambient outdoor temperature in degrees Celsius.
 */
export function resolveAmbientTempC(
  weather: 'clear' | 'rain' | 'autumn_leaves' | 'winter_ice',
  timeOfDay: SurfaceTimeOfDay,
): number {
  const base =
    weather === 'winter_ice'
      ? -6.0
      : weather === 'rain'
        ? 7.5
        : weather === 'autumn_leaves'
          ? 9.0
          : 17.5;
  const diurnalDelta = timeOfDay === 'noon' ? 2.5 : timeOfDay === 'night' ? -3.0 : 0;
  return Number((base + diurnalDelta).toFixed(1));
}

/**
 * Creates the initial cabin HVAC, edge-frost, and passenger comfort state.
 *
 * @param weather - Active simulation weather mode.
 * @param timeOfDay - Active lighting preset.
 * @param coldDark - Whether starting from a cold & dark depot pull-out.
 * @returns Initialized cabin environment snapshot.
 */
export function createInitialCabinEnvironment(
  weather: 'clear' | 'rain' | 'autumn_leaves' | 'winter_ice',
  timeOfDay: SurfaceTimeOfDay,
  coldDark: boolean,
): ICabinEnvironmentState {
  const ambientTempC = resolveAmbientTempC(weather, timeOfDay);
  const coldStartTemp = weather === 'winter_ice' ? 4.5 : 13.0;
  return {
    ambientTempC,
    cabinTempC: coldDark ? coldStartTemp : 20.2,
    hvacOn: !coldDark,
    defoggerOn: !coldDark && (weather === 'winter_ice' || weather === 'rain'),
    windshieldEdgeFog: coldDark && (weather === 'winter_ice' || weather === 'rain') ? 0.35 : 0,
    passengerComfortPct: 97,
    hvacPowerDrawKw: coldDark ? 0 : weather === 'winter_ice' ? 8.5 : 3.0,
  };
}

/**
 * Input parameters for advancing cabin climate, windshield perimeter frost, and comfort score.
 */
export interface ICabinEnvironmentStepInput {
  readonly prev: ICabinEnvironmentState;
  readonly weather: 'clear' | 'rain' | 'autumn_leaves' | 'winter_ice';
  readonly timeOfDay: SurfaceTimeOfDay;
  readonly doorsOpen: boolean;
  readonly harshJerkActive: boolean;
  readonly kneelingBonusApplied: boolean;
  readonly powerAvailable: boolean;
  readonly dtSec: number;
}

/**
 * Advances cabin interior temperature, perimeter-only windshield condensation/frost,
 * and passenger satisfaction score over a simulation step.
 *
 * @param input - Current vehicle thermal and driving smoothness signals.
 * @returns Updated cabin climate state.
 */
export function stepCabinEnvironment(input: ICabinEnvironmentStepInput): ICabinEnvironmentState {
  const { prev, weather, timeOfDay, doorsOpen, harshJerkActive, powerAvailable, dtSec } = input;
  const ambientTempC = resolveAmbientTempC(weather, timeOfDay);
  const activeHvac = prev.hvacOn && powerAvailable;
  const activeDefog = prev.defoggerOn && powerAvailable;

  // Target interior temperature pulls toward 20.5°C with HVAC on, or drifts toward ambient
  const targetTemp = activeHvac ? 20.5 : ambientTempC + (doorsOpen ? 0 : 4.5);
  const thermalRate = activeHvac
    ? 0.24
    : doorsOpen
      ? 0.18
      : 0.045;
  const nextTemp = prev.cabinTempC + (targetTemp - prev.cabinTempC) * Math.min(1, dtSec * thermalRate);

  // Subtle edge-perimeter frost/fog accumulates ONLY in rain or winter_ice when defogger is OFF
  const humidOrFreezing = weather === 'winter_ice' || weather === 'rain';
  let nextFog = prev.windshieldEdgeFog;
  if (activeDefog) {
    nextFog = Math.max(0, nextFog - dtSec * 0.22);
  } else if (humidOrFreezing) {
    const buildRate = weather === 'winter_ice' ? 0.055 : 0.032;
    nextFog = Math.min(1, nextFog + dtSec * buildRate);
  } else {
    nextFog = Math.max(0, nextFog - dtSec * 0.08);
  }

  // Optimal comfort band is 18..22°C with smooth driving
  const tempOptimal = nextTemp >= 18.0 && nextTemp <= 22.5;
  let comfortDelta = tempOptimal ? dtSec * 0.55 : -dtSec * 0.45;
  if (harshJerkActive) comfortDelta -= dtSec * 3.8;
  if (input.kneelingBonusApplied) comfortDelta += dtSec * 0.8;
  const nextComfort = Math.max(25, Math.min(100, prev.passengerComfortPct + comfortDelta));

  const hvacPowerDrawKw =
    (activeHvac ? (weather === 'winter_ice' ? 6.5 : 3.0) : 0) +
    (activeDefog ? 2.5 : 0);

  return {
    ambientTempC,
    cabinTempC: Number(nextTemp.toFixed(1)),
    hvacOn: prev.hvacOn,
    defoggerOn: prev.defoggerOn,
    windshieldEdgeFog: Number(nextFog.toFixed(3)),
    passengerComfortPct: Number(nextComfort.toFixed(1)),
    hvacPowerDrawKw: Number(hvacPowerDrawKw.toFixed(1)),
  };
}

/**
 * Computes the WTP XP multiplier from completed half-trips during a 24h endless shift.
 *
 * @param completedHalfTrips - Number of completed outbound/return half-trips.
 * @returns Career XP multiplier capped at 2.0x.
 */
export function computeShiftMultiplier(completedHalfTrips: number): number {
  return Number(Math.min(2.0, 1.0 + Math.max(0, completedHalfTrips) * 0.25).toFixed(2));
}

/**
 * Resolves the sky lighting bucket matching a 24-hour Warsaw clock hour.
 *
 * @param hourFractional - Hour in [0, 24).
 * @returns Matching lighting preset key.
 */
export function resolveTimeOfDayFromHour(hourFractional: number): SurfaceTimeOfDay {
  const h = ((hourFractional % 24) + 24) % 24;
  if (h >= 5.5 && h < 10.5) return 'morning';
  if (h >= 10.5 && h < 17.5) return 'noon';
  if (h >= 17.5 && h < 21.0) return 'sunset';
  return 'night';
}

/**
 * Creates the initial Endless 24h Shift state.
 *
 * @param enabled - Whether `continuous_24h` mode was selected.
 * @returns Initialized endless shift state.
 */
export function createInitialEndlessShiftState(enabled: boolean): IEndlessShiftState {
  return {
    enabled,
    routeDirection: 1,
    completedHalfTrips: 0,
    shiftMultiplier: 1.0,
    layoverRemainingSec: 0,
    clockHourOffset: 0,
    finishRequestedByRadio: false,
  };
}

/**
 * Creates the initial dynamic event & ZTM Supervision Radio state.
 *
 * @param frequency - User-configured incident frequency.
 * @param baseClockLabel - Initial formatted clock time string.
 * @returns Initialized event director state with boot radio check-in message.
 */
export function createInitialCityEventState(
  frequency: SurfaceEventFrequency = 'realistic',
  baseClockLabel = '07:30:00',
): IDynamicCityEventState {
  const welcomeLog: IRadioLogEntry = {
    id: 1,
    clockLabel: baseClockLabel,
    sender: 'ZTM',
    messagePl:
      frequency === 'off'
        ? 'Centrala Ruchu ZTM: Kanał 457.925 MHz aktywny. Zdarzenia losowe wyłączone — spokojnej służby.'
        : 'Centrala Ruchu ZTM: Kanał 457.925 MHz aktywny. W razie zatrzymania lub zablokowanej zwrotnicy zgłoś przez Radio [R].',
    messageEn:
      frequency === 'off'
        ? 'ZTM Traffic Control: Channel 457.925 MHz active. Dynamic events OFF — have a smooth shift.'
        : 'ZTM Traffic Control: Channel 457.925 MHz active. Report track/lane blockages via Radio [R].',
  };
  return {
    frequency,
    activeKind: null,
    eventRouteSM: 0,
    eventLateralOffsetM: 0,
    emergencyVehicleKind: 'ambulance',
    emergencyVehicleSM: -999,
    emergencyCleared: false,
    nrStage: 'none',
    nrPatrolSM: -999,
    nrAuthorizedLeftBypass: false,
    jammedTurnoutId: null,
    ironBarThrowProgress: 0,
    cooldownSec: frequency === 'frequent' ? 12 : 28,
    incidentTimeRemainingSec: 0,
    emergencyYieldBonuses: 0,
    emergencyYieldViolations: 0,
    nrInterventionsCompleted: 0,
    manualTurnoutThrows: 0,
    nextEventSeedIndex: 0,
    radioLogs: [welcomeLog],
  };
}

/**
 * Appends a radio log message while retaining the latest 14 messages.
 *
 * @param state - Current event director state.
 * @param sender - Author of the radio message.
 * @param clockLabel - Current simulation clock label.
 * @param messagePl - Polish radio text.
 * @param messageEn - English radio text.
 * @returns Updated radio log array.
 */
export function appendRadioLog(
  state: IDynamicCityEventState,
  sender: IRadioLogEntry['sender'],
  clockLabel: string,
  messagePl: string,
  messageEn: string,
): readonly IRadioLogEntry[] {
  const nextId = (state.radioLogs[state.radioLogs.length - 1]?.id ?? 0) + 1;
  const next = [...state.radioLogs, { id: nextId, clockLabel, sender, messagePl, messageEn }];
  return next.slice(-14);
}

/**
 * Spawns a specific Warsaw urban incident ahead of the player vehicle.
 *
 * @param prev - Current event state.
 * @param kind - Target incident category.
 * @param playerSM - Player forward spline distance in meters.
 * @param clockLabel - Current formatted clock time.
 * @param mode - `'trams'` or `'buses'`.
 * @param preferredTurnoutId - Optional turnout ID for jammed tram switch incidents.
 * @returns Updated event director state with active incident and ZTM broadcast.
 */
export function triggerDynamicCityEvent(
  prev: IDynamicCityEventState,
  kind: DynamicCityEventKind,
  playerSM: number,
  clockLabel: string,
  mode: 'trams' | 'buses',
  preferredTurnoutId: string | null = null,
): IDynamicCityEventState {
  if (kind === 'emergency_vehicle') {
    const emergencyKind: 'ambulance' | 'firetruck' =
      prev.nextEventSeedIndex % 2 === 0 ? 'ambulance' : 'firetruck';
    const spawnOffset = mode === 'buses' ? -52 : 75;
    const logs = appendRadioLog(
      prev,
      'ZTM',
      clockLabel,
      mode === 'buses'
        ? 'UWAGA: Pojazd uprzywilejowany na sygnale zbliża się od tyłu! Włącz prawy kierunkowskaz [E], zjedź na prawo i zwolnij!'
        : 'UWAGA: Karetka / Straż na sygnale przecina torowisko z przodu! Zatrzymaj skład przed skrzyżowaniem nawet na pionowym SB!',
      mode === 'buses'
        ? 'ALERT: Emergency vehicle approaching with sirens! Signal right [E], pull toward curb and slow down!'
        : 'ALERT: Emergency vehicle crossing tracks ahead with sirens! Hold before the junction even on vertical SB go!',
    );
    return {
      ...prev,
      activeKind: 'emergency_vehicle',
      emergencyVehicleKind: emergencyKind,
      emergencyVehicleSM: Math.max(20, playerSM + spawnOffset),
      eventRouteSM: playerSM + 95,
      eventLateralOffsetM: mode === 'buses' ? -0.4 : 0,
      emergencyCleared: false,
      incidentTimeRemainingSec: 18,
      nextEventSeedIndex: prev.nextEventSeedIndex + 1,
      radioLogs: logs,
    };
  }

  if (kind === 'blocked_track_nr') {
    const logs = appendRadioLog(
      prev,
      'ZTM',
      clockLabel,
      mode === 'buses'
        ? 'ZGLOSZENIE: Zepsuty pojazd zablokował BUSPAS z przodu. Zatrzymaj się bezpiecznie i wezwij Nadzór Ruchu przez Radio [R]!'
        : 'ZGŁOSZENIE: Samochód na światłach awaryjnych blokuje torowisko! Zatrzymaj tramwaj i wezwij Nadzór Ruchu przez Radio [R]!',
      mode === 'buses'
        ? 'DISPATCH: Broken vehicle blocking BUSPAS ahead. Stop safely and call Nadzór Ruchu via Radio [R]!'
        : 'DISPATCH: Disabled car blocking tracks ahead! Stop tram safely and summon Nadzór Ruchu via Radio [R]!',
    );
    return {
      ...prev,
      activeKind: 'blocked_track_nr',
      eventRouteSM: playerSM + 110,
      eventLateralOffsetM: mode === 'buses' ? 2.4 : 0.25,
      nrStage: 'idle_needed',
      nrPatrolSM: playerSM + 190,
      nrAuthorizedLeftBypass: false,
      incidentTimeRemainingSec: 45,
      nextEventSeedIndex: prev.nextEventSeedIndex + 1,
      radioLogs: logs,
    };
  }

  // jammed_turnout (tram only)
  const turnoutId = preferredTurnoutId ?? 'sw_loop_1';
  const logs = appendRadioLog(
    prev,
    'ZTM',
    clockLabel,
    'AWARIA ZWROTNICY: Zdalne przestawienie [Z] zablokowane mechanicznie! Zabezpiecz skład, wyjdź [C] i przestaw iglicę drągiem [E].',
    'TURNOUT JAMMED: Remote switch [Z] unresponsive! Secure tram, step out [C] and manually throw blades with iron bar [E].',
  );
  return {
    ...prev,
    activeKind: 'jammed_turnout',
    jammedTurnoutId: turnoutId,
    eventRouteSM: playerSM + 72,
    eventLateralOffsetM: 0,
    ironBarThrowProgress: 0,
    incidentTimeRemainingSec: 60,
    nextEventSeedIndex: prev.nextEventSeedIndex + 1,
    radioLogs: logs,
  };
}

/**
 * Initiates a ZTM Nadzór Ruchu (NR) dispatch call from the driver via Radio (`R`).
 *
 * @param prev - Current event director state.
 * @param clockLabel - Current simulation clock time.
 * @param mode - `'trams'` or `'buses'`.
 * @returns Updated event director state with NR patrol en-route.
 */
export function dispatchNrPatrolCall(
  prev: IDynamicCityEventState,
  clockLabel: string,
  mode: 'trams' | 'buses',
): IDynamicCityEventState {
  if (prev.activeKind !== 'blocked_track_nr') {
    const logs = appendRadioLog(
      prev,
      'DRIVER',
      clockLabel,
      'Kierowca: Zgłaszam sytuację na trasie do Centrali Ruchu ZTM.',
      'Driver: Reporting route status check-in to ZTM Traffic Control.',
    );
    return {
      ...prev,
      radioLogs: appendRadioLog(
        { ...prev, radioLogs: logs },
        'ZTM',
        clockLabel,
        'Centrala ZTM: Przyjęto. Brak aktywnych zatorów — ruch na linii płynny.',
        'ZTM Control: Copy. No active blockages reported — continue normal service.',
      ),
    };
  }
  if (prev.nrStage !== 'idle_needed') return prev;
  const driverLogs = appendRadioLog(
    prev,
    'DRIVER',
    clockLabel,
    'Kierowca: Centrala ZTM, zatrzymanie na trasie — proszę o wysłanie Nadzoru Ruchu (NR)!',
    'Driver: ZTM Control, lane/track blocked ahead — requesting Nadzór Ruchu (NR) patrol!',
  );
  const replyLogs = appendRadioLog(
    { ...prev, radioLogs: driverLogs },
    'NR',
    clockLabel,
    mode === 'buses'
      ? 'NR ZTM-12: Jedziemy na miejsce! Możesz bezpiecznie ominąć lewym pasem na lewym kierunkowskazie [Q] lub poczekać na usunięcie.'
      : 'NR TW-08: Radiowóz Nadzoru Ruchu w drodze na torowisko (ETA 6 s). Zabezpiecz skład!',
    mode === 'buses'
      ? 'NR ZTM-12: En route! You may carefully bypass via left lane with left blinker [Q] or wait for clearance.'
      : 'NR TW-08: Supervision patrol en route to track obstruction (ETA 6s). Hold tram!',
  );
  return {
    ...prev,
    nrStage: 'dispatched',
    nrAuthorizedLeftBypass: mode === 'buses',
    incidentTimeRemainingSec: 7.5,
    radioLogs: replyLogs,
  };
}

/**
 * Input signals evaluated each frame by the dynamic city event director.
 */
export interface IEventDirectorStepInput {
  readonly prev: IDynamicCityEventState;
  readonly mode: 'trams' | 'buses';
  readonly playerSM: number;
  readonly playerLateralOffsetM: number;
  readonly speedKmh: number;
  readonly turnSignal: 'off' | 'left' | 'right' | 'hazard';
  readonly maxRouteM: number;
  readonly clockLabel: string;
  readonly nearestTurnoutIdAhead: string | null;
  readonly dtSec: number;
}

/**
 * Advances active emergency vehicles, NR patrol clearance, and incident timers.
 *
 * @param inp - Live simulation snapshot signals for event evaluation.
 * @returns Updated event director state and optional HUD banner notification.
 */
export function stepDynamicEventDirector(inp: IEventDirectorStepInput): {
  readonly state: IDynamicCityEventState;
  readonly bannerPl: string | null;
  readonly bannerEn: string | null;
} {
  const { prev, mode, playerSM, playerLateralOffsetM, speedKmh, turnSignal, clockLabel, dtSec } = inp;
  if (prev.frequency === 'off') {
    return { state: prev, bannerPl: null, bannerEn: null };
  }

  let bannerPl: string | null = null;
  let bannerEn: string | null = null;

  // 1. Spawn new incident if idle and cooldown expired
  if (!prev.activeKind) {
    const nextCooldown = Math.max(0, prev.cooldownSec - dtSec);
    if (nextCooldown === 0 && playerSM > 180 && playerSM < inp.maxRouteM - 320) {
      const pool: readonly DynamicCityEventKind[] =
        mode === 'trams'
          ? ['emergency_vehicle', 'blocked_track_nr', 'jammed_turnout']
          : ['emergency_vehicle', 'blocked_track_nr'];
      const chosen = pool[prev.nextEventSeedIndex % pool.length];
      const spawned = triggerDynamicCityEvent(
        prev,
        chosen,
        playerSM,
        clockLabel,
        mode,
        inp.nearestTurnoutIdAhead,
      );
      return {
        state: spawned,
        bannerPl: spawned.radioLogs[spawned.radioLogs.length - 1]?.messagePl ?? null,
        bannerEn: spawned.radioLogs[spawned.radioLogs.length - 1]?.messageEn ?? null,
      };
    }
    return {
      state: { ...prev, cooldownSec: nextCooldown },
      bannerPl: null,
      bannerEn: null,
    };
  }

  // 2. Step active Emergency Vehicle
  if (prev.activeKind === 'emergency_vehicle') {
    const emerSpeedMs = mode === 'buses' ? 19.5 : 14.0;
    const nextEmerSM =
      mode === 'buses'
        ? prev.emergencyVehicleSM + emerSpeedMs * dtSec
        : prev.emergencyVehicleSM;
    const nextTime = Math.max(0, prev.incidentTimeRemainingSec - dtSec);

    if (mode === 'buses') {
      const busPulledRight = playerLateralOffsetM >= 2.15 && turnSignal === 'right';
      const busSlowed = Math.abs(speedKmh) <= 14;
      const passedPlayer = !prev.emergencyCleared && nextEmerSM > playerSM + 24;
      if (passedPlayer) {
        const yieldedClean = busPulledRight || busSlowed;
        const nextBonuses = prev.emergencyYieldBonuses + (yieldedClean ? 1 : 0);
        const nextViolations = prev.emergencyYieldViolations + (yieldedClean ? 0 : 1);
        bannerPl = yieldedClean
          ? 'Wzorowe ustąpienie karetce [E] + zjazd na prawo! (+75 PD WTP)'
          : 'BRAK USTĄPIENIA POJAZDOWI UPRZYWILEJOWANEMU! (-150 pkt)';
        bannerEn = yieldedClean
          ? 'Clean yield to emergency vehicle [E]! (+75 WTP XP)'
          : 'FAILED TO YIELD TO EMERGENCY VEHICLE! (-150 pts)';
        return {
          state: {
            ...prev,
            activeKind: null,
            emergencyVehicleSM: nextEmerSM,
            emergencyCleared: true,
            cooldownSec: prev.frequency === 'frequent' ? 18 : 42,
            emergencyYieldBonuses: nextBonuses,
            emergencyYieldViolations: nextViolations,
            radioLogs: appendRadioLog(prev, 'ZTM', clockLabel, bannerPl, bannerEn),
          },
          bannerPl,
          bannerEn,
        };
      }
      return {
        state: {
          ...prev,
          emergencyVehicleSM: nextEmerSM,
          incidentTimeRemainingSec: nextTime,
        },
        bannerPl: null,
        bannerEn: null,
      };
    } else {
      // Tram: wait before eventRouteSM while ambulance crosses perpendicular corridor
      const crossedEarly = playerSM > prev.eventRouteSM + 6 && nextTime > 3.5;
      if (crossedEarly) {
        bannerPl = 'KOLIZYJNY PRZEJAZD PRZED KARETKĄ NA SYGNALE! Mandat Nadzoru Ruchu!';
        bannerEn = 'CROSSED IN FRONT OF EMERGENCY SIRENS! ZTM NR Penalty!';
        return {
          state: {
            ...prev,
            activeKind: null,
            cooldownSec: prev.frequency === 'frequent' ? 20 : 45,
            emergencyYieldViolations: prev.emergencyYieldViolations + 1,
            radioLogs: appendRadioLog(prev, 'NR', clockLabel, bannerPl, bannerEn),
          },
          bannerPl,
          bannerEn,
        };
      }
      if (nextTime <= 0.1) {
        const waited = playerSM <= prev.eventRouteSM + 5;
        bannerPl = waited
          ? 'Karetka bezpiecznie przejechała — dziękujemy za czujność! (+75 PD WTP)'
          : 'Pojazd uprzywilejowany minął skrzyżowanie — wolna droga.';
        bannerEn = waited
          ? 'Emergency vehicle cleared intersection safely! (+75 WTP XP)'
          : 'Emergency vehicle cleared — track ahead clear.';
        return {
          state: {
            ...prev,
            activeKind: null,
            cooldownSec: prev.frequency === 'frequent' ? 20 : 45,
            emergencyYieldBonuses: prev.emergencyYieldBonuses + (waited ? 1 : 0),
            radioLogs: appendRadioLog(prev, 'ZTM', clockLabel, bannerPl, bannerEn),
          },
          bannerPl,
          bannerEn,
        };
      }
      return {
        state: { ...prev, incidentTimeRemainingSec: nextTime },
        bannerPl: null,
        bannerEn: null,
      };
    }
  }

  // 3. Step Blocked Track / BUSPAS + Nadzór Ruchu (NR) Patrol
  if (prev.activeKind === 'blocked_track_nr') {
    const bypassedOnLeft =
      mode === 'buses' &&
      prev.nrAuthorizedLeftBypass &&
      turnSignal === 'left' &&
      playerLateralOffsetM <= 0.85 &&
      playerSM > prev.eventRouteSM + 8;

    if (bypassedOnLeft) {
      bannerPl = 'Nadzór Ruchu ZTM: Bezpieczne ominięcie lewym pasem z kierunkowskazem [Q] zaliczone! (+80 PD)';
      bannerEn = 'ZTM NR: Safe left-lane bypass on left blinker [Q] cleared! (+80 XP)';
      return {
        state: {
          ...prev,
          activeKind: null,
          nrStage: 'resolved',
          cooldownSec: prev.frequency === 'frequent' ? 22 : 48,
          nrInterventionsCompleted: prev.nrInterventionsCompleted + 1,
          radioLogs: appendRadioLog(prev, 'NR', clockLabel, bannerPl, bannerEn),
        },
        bannerPl,
        bannerEn,
      };
    }

    if (prev.nrStage === 'dispatched' || prev.nrStage === 'arriving' || prev.nrStage === 'clearing') {
      const nextTime = Math.max(0, prev.incidentTimeRemainingSec - dtSec);
      const nextPatrolSM = Math.max(
        prev.eventRouteSM + 7,
        prev.nrPatrolSM - 16 * dtSec,
      );
      const nextStage =
        nextTime > 4.2 ? 'dispatched' : nextTime > 2.0 ? 'arriving' : nextTime > 0 ? 'clearing' : 'resolved';

      if (nextStage === 'resolved') {
        bannerPl = 'Nadzór Ruchu ZTM: Zawalidroga usunięta — tor / BUSPAS całkowicie przejezdny! (+80 PD)';
        bannerEn = 'ZTM NR Patrol: Obstruction removed — track / BUSPAS clear! (+80 XP)';
        return {
          state: {
            ...prev,
            activeKind: null,
            nrStage: 'resolved',
            nrPatrolSM: nextPatrolSM,
            cooldownSec: prev.frequency === 'frequent' ? 22 : 48,
            nrInterventionsCompleted: prev.nrInterventionsCompleted + 1,
            radioLogs: appendRadioLog(prev, 'NR', clockLabel, bannerPl, bannerEn),
          },
          bannerPl,
          bannerEn,
        };
      }

      return {
        state: {
          ...prev,
          nrStage: nextStage,
          nrPatrolSM: nextPatrolSM,
          incidentTimeRemainingSec: nextTime,
        },
        bannerPl: null,
        bannerEn: null,
      };
    }

    return { state: prev, bannerPl: null, bannerEn: null };
  }

  return { state: prev, bannerPl: null, bannerEn: null };
}

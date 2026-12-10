import type { SurfaceLicenseId } from '../storage/hubSaveTypes';
import type {
  IAcademyBusTelemetryInput,
  IAcademyConeSpec,
  IAcademyTramTelemetryInput,
  IAcademyTrialRuntimeState,
  IAcademyTrialSpec,
} from './surfaceAcademyTypes';

function buildCorridorCones(startS: number, count: number, spacingM: number, leftLat: number, rightLat: number): IAcademyConeSpec[] {
  const cones: IAcademyConeSpec[] = [];
  for (let i = 0; i < count; i += 1) {
    const s = startS + i * spacingM;
    cones.push({ id: `c-l-${i}`, sM: s, lateralOffsetM: leftLat });
    cones.push({ id: `c-r-${i}`, sM: s, lateralOffsetM: rightLat });
  }
  return cones;
}

export const SURFACE_ACADEMY_TRIALS: readonly IAcademyTrialSpec[] = [
  // === MZA R-1 WORONICZA (4 TRIALS) ===
  {
    id: 'mza_curb_kneel',
    moduleId: 'buses',
    depotLabelPl: 'Plac Manewrowy MZA · R-1 Woronicza',
    depotLabelEn: 'MZA Maneuvering Yard · R-1 Woronicza',
    titlePl: '1. Precyzyjny Podjazd do Zatoczki i Przyklęk',
    titleEn: '1. Precision Bay Approach & Kneeling',
    objectivePl: 'Zatrzymaj Solarisa Urbino 12E w kopercie (< 0,35 m od krawężnika), bez otarć, włącz przyklęk [K] i otwórz drzwi [O].',
    objectiveEn: 'Stop Solaris Urbino 12E inside bay (< 0.35 m from curb), 0 curb hits, activate kneeling [K] and open doors [O].',
    vehicleId: 'solaris_urbino_12_electric',
    lineId: '175',
    weather: 'clear',
    timeOfDay: 'day',
    xpReward: 450,
    targetStopS: 140,
    targetLateralOffsetM: 2.5,
    maxCurbErrorM: 0.35,
    cones: buildCorridorCones(80, 6, 12, 0.2, 4.3),
  },
  {
    id: 'mza_articulated_reverse',
    moduleId: 'buses',
    depotLabelPl: 'Plac Manewrowy MZA · R-1 Woronicza',
    depotLabelEn: 'MZA Maneuvering Yard · R-1 Woronicza',
    titlePl: '2. Mistrz Przegubu: Parkowanie Tyłem do Bramki',
    titleEn: '2. Articulated Master: Reverse Gate Parking',
    objectivePl: 'Wjedź tyłem przegubowym Urbino 18 do bramki ze słupkami (bieg R) patrząc w lusterka, bez potrącenia pachołków i złamania przegubu.',
    objectiveEn: 'Reverse articulated Urbino 18 into the cone gate (gear R) using mirrors without hitting cones or jackknifing.',
    vehicleId: 'solaris_urbino_18_diesel',
    lineId: '175',
    weather: 'clear',
    timeOfDay: 'day',
    xpReward: 600,
    targetStopS: 68,
    targetLateralOffsetM: 1.8,
    maxCurbErrorM: 0.65,
    cones: buildCorridorCones(58, 5, 6, -0.3, 3.8),
  },
  {
    id: 'mza_wet_abs_brake',
    moduleId: 'buses',
    depotLabelPl: 'Plac Manewrowy MZA · R-1 Woronicza',
    depotLabelEn: 'MZA Maneuvering Yard · R-1 Woronicza',
    titlePl: '3. Hamowanie Awaryjne z ABS na Mokrym / Gołoledzi',
    titleEn: '3. Wet / Ice Emergency ABS Braking',
    objectivePl: 'Rozpędź autobus powyżej 38 km/h na śliskiej nawierzchni, a następnie wyhamuj z ABS przed linią końcową (185 m) bez uderzenia w pachołki.',
    objectiveEn: 'Accelerate past 38 km/h on slippery pavement, then brake with ABS before the 185 m stop line without striking cones.',
    vehicleId: 'solaris_urbino_12_electric',
    lineId: '175',
    weather: 'snow',
    timeOfDay: 'day',
    xpReward: 550,
    targetStopS: 185,
    targetLateralOffsetM: 1.8,
    maxCurbErrorM: 1.1,
    cones: [
      { id: 'abs-gate-l', sM: 192, lateralOffsetM: 0.1 },
      { id: 'abs-gate-c', sM: 192, lateralOffsetM: 1.8 },
      { id: 'abs-gate-r', sM: 192, lateralOffsetM: 3.5 },
    ],
  },
  {
    id: 'mza_night_n37_exam',
    moduleId: 'buses',
    depotLabelPl: 'Egzamin Nocny MZA · Linia N37',
    depotLabelEn: 'MZA Night Exam · Line N37',
    titlePl: '4. Egzamin Nocny N37 (NŻ + Zlot Dw. Centralny)',
    titleEn: '4. Night Line N37 Exam (On-Demand + Central Gathering)',
    objectivePl: 'Obsłuż przystanek na żądanie NŻ na linii N37 i zamelduj się punktualnie na Zlocie na Dworcu Centralnym.',
    objectiveEn: 'Serve an On-Demand stop on Line N37 and arrive on time at the Dw. Centralny Night Gathering.',
    vehicleId: 'solaris_urbino_18_diesel',
    lineId: 'N37',
    weather: 'clear',
    timeOfDay: 'night',
    xpReward: 750,
    targetStopS: 3420,
    targetLateralOffsetM: 2.2,
    maxCurbErrorM: 0.75,
    cones: [],
  },

  // === TW R-3 MOKOTÓW (3 TRIALS) ===
  {
    id: 'tw_konstal_no_track_brake',
    moduleId: 'trams',
    depotLabelPl: 'Plac Manewrowy TW · R-3 Mokotów',
    depotLabelEn: 'TW Maneuvering Yard · R-3 Mokotów',
    titlePl: '1. Klasyk bez Szynowca (Konstal 105Na)',
    titleEn: '1. Classic Smooth Stop (Konstal 105Na)',
    objectivePl: 'Rozpędź Konstala 105Na powyżej 25 km/h i zatrzymaj się płynnie przy słupku (210 m ± 5 m) BEZ użycia hamulca szynowego [Spacja] i otwórz drzwi.',
    objectiveEn: 'Accelerate Konstal 105Na past 25 km/h and stop smoothly at the 210 m pole (±5 m) WITHOUT magnetic track brake [Space], then open doors.',
    vehicleId: 'konstal_105na',
    lineId: '17',
    weather: 'clear',
    timeOfDay: 'day',
    xpReward: 500,
    targetStopS: 210,
    targetLateralOffsetM: 0,
    maxCurbErrorM: 5,
    cones: [
      { id: 'tw-pole-l', sM: 215, lateralOffsetM: -1.8 },
      { id: 'tw-pole-r', sM: 215, lateralOffsetM: 1.8 },
    ],
  },
  {
    id: 'tw_dead_zone_manual_switch',
    moduleId: 'trams',
    depotLabelPl: 'Plac Manewrowy TW · R-3 Mokotów',
    depotLabelEn: 'TW Maneuvering Yard · R-3 Mokotów',
    titlePl: '2. Strefa Bezprądowa 600V + Zwrotnica Drągiem',
    titleEn: '2. 600V Dead Zone + Manual Point Bar',
    objectivePl: 'Przejedź wybiegem przez izolator sekcyjny 600V (nastawnik 0) i ręcznie przełóż zwrotnicę drągiem ([C] wyjście → [E] przekładnia).',
    objectiveEn: 'Coast through the 600V neutral section (notch 0) and manually throw the track switch with a bar ([C] walk -> [E] throw).',
    vehicleId: 'pesa_120na_swing',
    lineId: '17',
    weather: 'clear',
    timeOfDay: 'day',
    xpReward: 600,
    targetStopS: 260,
    targetLateralOffsetM: 0,
    maxCurbErrorM: 8,
    cones: [
      { id: 'tw-sw-l', sM: 248, lateralOffsetM: -1.9 },
      { id: 'tw-sw-r', sM: 248, lateralOffsetM: 1.9 },
    ],
  },
  {
    id: 'tw_hyundai_bidirectional',
    moduleId: 'trams',
    depotLabelPl: 'Plac Manewrowy TW · R-3 Mokotów',
    depotLabelEn: 'TW Maneuvering Yard · R-3 Mokotów',
    titlePl: '3. Zawracanie Dwukierunkowe Kabina A → B (Hyundai 140N)',
    titleEn: '3. Bidirectional Turnback Cab A → B (Hyundai 140N)',
    objectivePl: 'Dojedź Hyundaiem 140N „Warsolino” do końcówki czołowej (180 m), zatrzymaj skład, przełącz się do Kabiny B [B] i rusz w kierunku powrotnym.',
    objectiveEn: 'Drive Hyundai 140N Warsolino to the stub terminus (180 m), stop, switch to Cab B [B], and depart in the reverse direction.',
    vehicleId: 'hyundai_140n_warsolino',
    lineId: '17',
    weather: 'clear',
    timeOfDay: 'day',
    xpReward: 650,
    targetStopS: 180,
    targetLateralOffsetM: 0,
    maxCurbErrorM: 8,
    cones: [
      { id: 'tw-stub-l', sM: 192, lateralOffsetM: -1.6 },
      { id: 'tw-stub-r', sM: 192, lateralOffsetM: 1.6 },
    ],
  },
];

export function getAcademyTrialById(id: SurfaceLicenseId): IAcademyTrialSpec | undefined {
  return SURFACE_ACADEMY_TRIALS.find((t) => t.id === id);
}

export function getAcademyTrialsForModule(moduleId: 'buses' | 'trams'): readonly IAcademyTrialSpec[] {
  return SURFACE_ACADEMY_TRIALS.filter((t) => t.moduleId === moduleId);
}

export function createAcademyRuntimeState(
  trialId: SurfaceLicenseId | null,
  moduleId: 'buses' | 'trams',
): IAcademyTrialRuntimeState {
  const trial = trialId ? getAcademyTrialById(trialId) : undefined;
  return {
    active: Boolean(trial),
    trialId: trial ? trial.id : null,
    moduleId,
    status: 'in_progress',
    scorePct: 100,
    coneStrikes: 0,
    curbHits: 0,
    stepProgressLabelPl: trial ? trial.objectivePl : '',
    stepProgressLabelEn: trial ? trial.objectiveEn : '',
    passedChecklist: [],
    elapsedSec: 0,
    reversedInGateSec: 0,
    reachedTestSpeed: false,
    usedTrackBrake: false,
    crossedDeadZoneClean: false,
    switchedManualPoint: false,
    switchedCabToB: false,
  };
}

export function evaluateBusAcademyStep(
  state: IAcademyTrialRuntimeState,
  input: IAcademyBusTelemetryInput,
  dtSec: number,
): IAcademyTrialRuntimeState {
  if (!state.active || !state.trialId || state.status !== 'in_progress') return state;
  const trial = getAcademyTrialById(state.trialId);
  if (!trial || trial.moduleId !== 'buses') return state;

  let coneStrikes = state.coneStrikes;
  for (const cone of trial.cones) {
    const ds = Math.abs(input.sM - cone.sM);
    const dl = Math.abs(input.lateralOffsetM - cone.lateralOffsetM);
    if (ds < 1.1 && dl < 1.15 && Math.abs(input.speedKmh) > 1.5) {
      coneStrikes = Math.min(9, coneStrikes + 1);
      break;
    }
  }

  const curbHits =
    input.distanceToCurbM < -0.08 && Math.abs(input.speedKmh) > 2
      ? Math.min(9, state.curbHits + 1)
      : state.curbHits;

  const scorePct = Math.max(0, 100 - coneStrikes * 20 - curbHits * 15);
  const nextElapsed = state.elapsedSec + dtSec;

  if (trial.id === 'mza_curb_kneel') {
    const inStopZone = Math.abs(input.sM - trial.targetStopS) <= 9;
    const stopped = Math.abs(input.speedKmh) < 0.8;
    const curbOk = Math.abs(input.distanceToCurbM) <= trial.maxCurbErrorM;
    const checklist: string[] = [];
    if (inStopZone) checklist.push('bay');
    if (curbOk) checklist.push('curb');
    if (input.kneelingActive) checklist.push('kneel');
    if (input.doorsOpen) checklist.push('doors');

    if (inStopZone && stopped && curbOk && input.kneelingActive && input.doorsOpen && curbHits === 0 && coneStrikes === 0) {
      return {
        ...state,
        status: 'passed',
        scorePct,
        coneStrikes,
        curbHits,
        elapsedSec: nextElapsed,
        passedChecklist: checklist,
        stepProgressLabelPl: 'EGZAMIN ZDANY! Idealny podjazd i przyklęk w zatoce.',
        stepProgressLabelEn: 'EXAM PASSED! Perfect bay approach & kneeling.',
      };
    }
    return {
      ...state,
      scorePct,
      coneStrikes,
      curbHits,
      elapsedSec: nextElapsed,
      passedChecklist: checklist,
      stepProgressLabelPl: `Dystans do koperty: ${Math.round(trial.targetStopS - input.sM)} m · Krawężnik: ${Math.abs(input.distanceToCurbM).toFixed(2)} m (< 0.35 m)`,
      stepProgressLabelEn: `To bay: ${Math.round(trial.targetStopS - input.sM)} m · Curb: ${Math.abs(input.distanceToCurbM).toFixed(2)} m (< 0.35 m)`,
    };
  }

  if (trial.id === 'mza_articulated_reverse') {
    const jackknifed = Math.abs(input.articulationAngleRad) > 0.72;
    if (jackknifed) {
      return {
        ...state,
        status: 'failed',
        scorePct: 0,
        coneStrikes,
        curbHits,
        elapsedSec: nextElapsed,
        stepProgressLabelPl: 'NIEZALICZONE: Złamanie przegubu (> 41°)! Spróbuj ponownie.',
        stepProgressLabelEn: 'FAILED: Articulation jackknife (> 41°)! Try again.',
      };
    }
    const inGate = Math.abs(input.sM - trial.targetStopS) <= 6.5 && Math.abs(input.lateralOffsetM - trial.targetLateralOffsetM) <= 1.25;
    const isReversing = input.speedKmh < -1.0;
    const revSec = state.reversedInGateSec + (isReversing ? dtSec : 0);
    if (inGate && Math.abs(input.speedKmh) < 0.8 && revSec >= 1.2 && coneStrikes === 0) {
      return {
        ...state,
        status: 'passed',
        scorePct,
        coneStrikes,
        curbHits,
        reversedInGateSec: revSec,
        elapsedSec: nextElapsed,
        passedChecklist: ['reverse', 'gate', 'zero_cones'],
        stepProgressLabelPl: 'EGZAMIN ZDANY! Przegubowiec zaparkowany tyłem w bramce!',
        stepProgressLabelEn: 'EXAM PASSED! Articulated bus reversed cleanly into gate!',
      };
    }
    return {
      ...state,
      scorePct,
      coneStrikes,
      curbHits,
      reversedInGateSec: revSec,
      elapsedSec: nextElapsed,
      stepProgressLabelPl: `Bramka na ${trial.targetStopS} m (aktualnie ${Math.round(input.sM)} m) · Włącz bieg R i cofaj bez potrąceń (${coneStrikes} błędów)`,
      stepProgressLabelEn: `Gate at ${trial.targetStopS} m (now ${Math.round(input.sM)} m) · Engage R and reverse cleanly (${coneStrikes} strikes)`,
    };
  }

  if (trial.id === 'mza_wet_abs_brake') {
    const reachedTestSpeed = state.reachedTestSpeed || input.speedKmh >= 38;
    const overshot = input.sM > trial.targetStopS + 7;
    if (overshot) {
      return {
        ...state,
        status: 'failed',
        scorePct: Math.max(0, scorePct - 50),
        reachedTestSpeed,
        coneStrikes,
        curbHits,
        elapsedSec: nextElapsed,
        stepProgressLabelPl: 'NIEZALICZONE: Przekroczono linię hamowania awaryjnego (185 m)!',
        stepProgressLabelEn: 'FAILED: Overshot the 185 m emergency braking line!',
      };
    }
    if (reachedTestSpeed && Math.abs(input.speedKmh) < 0.6 && input.sM >= 135 && input.sM <= trial.targetStopS + 2 && coneStrikes === 0) {
      return {
        ...state,
        status: 'passed',
        scorePct,
        reachedTestSpeed,
        coneStrikes,
        curbHits,
        elapsedSec: nextElapsed,
        passedChecklist: ['speed_38', 'abs_stop', 'zero_cones'],
        stepProgressLabelPl: 'EGZAMIN ZDANY! Bezpieczne hamowanie awaryjne z ABS!',
        stepProgressLabelEn: 'EXAM PASSED! Safe emergency ABS stop achieved!',
      };
    }
    return {
      ...state,
      scorePct,
      reachedTestSpeed,
      coneStrikes,
      curbHits,
      elapsedSec: nextElapsed,
      stepProgressLabelPl: reachedTestSpeed
        ? `HAMUJ AWARYJNIE! Zatrzymaj się przed ${trial.targetStopS} m (teraz ${Math.round(input.sM)} m)`
        : `Rozpędź się do ≥ 38 km/h (teraz ${Math.round(input.speedKmh)} km/h) przed strefą hamowania`,
      stepProgressLabelEn: reachedTestSpeed
        ? `EMERGENCY BRAKE! Stop before ${trial.targetStopS} m (now ${Math.round(input.sM)} m)`
        : `Accelerate to ≥ 38 km/h (now ${Math.round(input.speedKmh)} km/h) before braking zone`,
    };
  }

  // mza_night_n37_exam
  if (input.arrivedAtZlotOnTime && input.onDemandHandledCount >= 1) {
    return {
      ...state,
      status: 'passed',
      scorePct,
      elapsedSec: nextElapsed,
      passedChecklist: ['nz_stop', 'zlot_ontime'],
      stepProgressLabelPl: 'EGZAMIN NOCNY N37 ZDANY! Punktualny Zlot na Dw. Centralnym!',
      stepProgressLabelEn: 'NIGHT N37 EXAM PASSED! On-time Central Station Gathering!',
    };
  }
  return {
    ...state,
    scorePct,
    elapsedSec: nextElapsed,
    stepProgressLabelPl: `Obsłużone NŻ: ${input.onDemandHandledCount}/1 · Cel: Zlot Dw. Centralny (${Math.max(0, Math.round(trial.targetStopS - input.sM))} m)`,
    stepProgressLabelEn: `On-Demand served: ${input.onDemandHandledCount}/1 · Target: Central Gathering (${Math.max(0, Math.round(trial.targetStopS - input.sM))} m)`,
  };
}

export function evaluateTramAcademyStep(
  state: IAcademyTrialRuntimeState,
  input: IAcademyTramTelemetryInput,
  dtSec: number,
): IAcademyTrialRuntimeState {
  if (!state.active || !state.trialId || state.status !== 'in_progress') return state;
  const trial = getAcademyTrialById(state.trialId);
  if (!trial || trial.moduleId !== 'trams') return state;

  const nextElapsed = state.elapsedSec + dtSec;
  const usedTrackBrake = state.usedTrackBrake || input.trackBrakeActive;
  const reachedTestSpeed = state.reachedTestSpeed || Math.abs(input.speedKmh) >= 25;

  if (trial.id === 'tw_konstal_no_track_brake') {
    if (usedTrackBrake) {
      return {
        ...state,
        status: 'failed',
        scorePct: 0,
        usedTrackBrake: true,
        elapsedSec: nextElapsed,
        stepProgressLabelPl: 'NIEZALICZONE: Użyto hamulca szynowego! Zatrzymuj Konstala płynnie.',
        stepProgressLabelEn: 'FAILED: Track brake engaged! Stop Konstal smoothly.',
      };
    }
    const atPole = Math.abs(input.sM - trial.targetStopS) <= trial.maxCurbErrorM;
    if (reachedTestSpeed && atPole && Math.abs(input.speedKmh) < 0.6 && input.doorsOpen) {
      return {
        ...state,
        status: 'passed',
        scorePct: 100,
        reachedTestSpeed,
        elapsedSec: nextElapsed,
        passedChecklist: ['speed_25', 'no_track_brake', 'pole_precision', 'doors'],
        stepProgressLabelPl: 'EGZAMIN TW ZDANY! Perfekcyjny postój Konstala 105Na przy słupku!',
        stepProgressLabelEn: 'TW EXAM PASSED! Perfect Konstal 105Na pole stop!',
      };
    }
    return {
      ...state,
      reachedTestSpeed,
      elapsedSec: nextElapsed,
      stepProgressLabelPl: reachedTestSpeed
        ? `Zatrzymaj się przy słupku ${trial.targetStopS} m ±5 m (teraz ${Math.round(input.sM)} m) bez szynowca i otwórz drzwi [O]`
        : `Rozpędź Konstala 105Na do ≥ 25 km/h (teraz ${Math.round(Math.abs(input.speedKmh))} km/h)`,
      stepProgressLabelEn: reachedTestSpeed
        ? `Stop at ${trial.targetStopS} m ±5 m pole (now ${Math.round(input.sM)} m) without track brake & open doors [O]`
        : `Accelerate Konstal 105Na to ≥ 25 km/h (now ${Math.round(Math.abs(input.speedKmh))} km/h)`,
    };
  }

  if (trial.id === 'tw_dead_zone_manual_switch') {
    const cleanDeadZone =
      state.crossedDeadZoneClean ||
      (input.inDeadZone600V && input.tractionNotch <= 0 && Math.abs(input.speedKmh) > 5);
    const switchedManualPoint = state.switchedManualPoint || input.manualPointSwitched;
    if (cleanDeadZone && switchedManualPoint) {
      return {
        ...state,
        status: 'passed',
        scorePct: 100,
        crossedDeadZoneClean: true,
        switchedManualPoint: true,
        elapsedSec: nextElapsed,
        passedChecklist: ['dead_zone_600v', 'manual_switch'],
        stepProgressLabelPl: 'EGZAMIN TW ZDANY! Izolator 600V i ręczna zwrotnica opanowane!',
        stepProgressLabelEn: 'TW EXAM PASSED! 600V neutral section & manual switch mastered!',
      };
    }
    return {
      ...state,
      crossedDeadZoneClean: cleanDeadZone,
      switchedManualPoint,
      elapsedSec: nextElapsed,
      stepProgressLabelPl: `Izolator 600V: ${cleanDeadZone ? 'OK ✓' : 'przejedź wybiegiem'} · Zwrotnica ręczna [C→E]: ${switchedManualPoint ? 'OK ✓' : 'przełóż drągiem'}`,
      stepProgressLabelEn: `600V Neutral: ${cleanDeadZone ? 'OK ✓' : 'coast through'} · Manual Point [C→E]: ${switchedManualPoint ? 'OK ✓' : 'throw with bar'}`,
    };
  }

  // tw_hyundai_bidirectional
  const reachedStub = state.reachedTestSpeed || input.sM >= trial.targetStopS - 10;
  const switchedCabToB = state.switchedCabToB || (reachedStub && input.activeCabEnd === 'B');
  if (reachedStub && switchedCabToB && Math.abs(input.speedKmh) >= 6) {
    return {
      ...state,
      status: 'passed',
      scorePct: 100,
      reachedTestSpeed: true,
      switchedCabToB: true,
      elapsedSec: nextElapsed,
      passedChecklist: ['stub_stop', 'cab_b_switch', 'depart_reverse'],
      stepProgressLabelPl: 'EGZAMIN TW ZDANY! Dwukierunkowe zawracanie Kabina A → B zaliczone!',
      stepProgressLabelEn: 'TW EXAM PASSED! Bidirectional Cab A → B turnback passed!',
    };
  }
  return {
    ...state,
    reachedTestSpeed: reachedStub,
    switchedCabToB,
    elapsedSec: nextElapsed,
    stepProgressLabelPl: !reachedStub
      ? `Dojedź do końcówki czołowej ${trial.targetStopS} m (teraz ${Math.round(input.sM)} m)`
      : !switchedCabToB
        ? 'Zatrzymaj skład i przełącz na Kabinę B klawiszem [B]'
        : 'Kabina B aktywna! Rusz w kierunku powrotnym (≥ 6 km/h)',
    stepProgressLabelEn: !reachedStub
      ? `Drive to stub terminus ${trial.targetStopS} m (now ${Math.round(input.sM)} m)`
      : !switchedCabToB
        ? 'Stop train and switch to Cab B with [B]'
        : 'Cab B active! Depart in return direction (≥ 6 km/h)',
  };
}

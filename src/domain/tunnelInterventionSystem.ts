import type { GameModeId } from './types';

export type TunnelInterventionKind = 'brake_valve_car3' | 'collector_shoe_bogie' | 'track_obstacle';
export type TunnelInterventionPhase = 'inactive' | 'fault_active' | 'dispatch_reported' | 'resolved';

export interface ITunnelInterventionState {
  readonly active: boolean;
  readonly kind: TunnelInterventionKind | null;
  readonly phase: TunnelInterventionPhase;
  readonly targetCarNumber: number | null;
  readonly targetLocalX: number;
  readonly targetLocalZ: number;
  readonly targetHeightY: number;
  readonly dispatchReported: boolean;
  readonly vestEquipped: boolean;
  readonly resolvedCount: number;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly instructionPl: string;
  readonly instructionEn: string;
}

export interface ITunnelInterventionStepInput {
  readonly enabled: boolean;
  readonly gameMode: GameModeId;
  readonly positionM: number;
  readonly speedKmh: number;
  readonly outdoorBlend: number;
  readonly distanceToStationM: number;
  readonly nightServiceActive: boolean;
  readonly dtSec: number;
  readonly chanceScale: number;
}

export interface ITunnelInterventionStepResult {
  readonly triggeredNow: boolean;
  readonly feedbackPl?: string;
}

export interface ITunnelInterventionActionResult {
  readonly accepted: boolean;
  readonly bonusPoints: number;
  readonly feedbackPl?: string;
  readonly resolvedNow?: boolean;
}

export const TUNNEL_INTERVENTION_BONUS_PTS = 120;

interface IInterventionSpec {
  readonly kind: TunnelInterventionKind;
  readonly targetCarNumber: number | null;
  readonly localX: number;
  readonly localZ: number;
  readonly heightY: number;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly dispatchPromptPl: string;
  readonly dispatchPromptEn: string;
  readonly fieldPromptPl: string;
  readonly fieldPromptEn: string;
}

const INTERVENTION_SPECS: Readonly<Record<TunnelInterventionKind, IInterventionSpec>> = {
  brake_valve_car3: {
    kind: 'brake_valve_car3',
    targetCarNumber: 3,
    localX: 1.56,
    localZ: -44.2,
    heightY: 0.96,
    titlePl: 'Zablokowany zawór hamulcowy — Wagon 3 (wózek)',
    titleEn: 'Mechanical Brake Valve Jam — Car 3 (Bogie)',
    dispatchPromptPl: 'Zatrzymaj skład (0 km/h), zgłoś wyjście w tunel przez Radio [R], załóż kamizelkę i wyjdź na kładkę [C].',
    dispatchPromptEn: 'Stop train (0 km/h), report tunnel exit via Radio [R], equip vest & step onto walkway [C].',
    fieldPromptPl: 'Włącz latarkę [F], przejdź kładką do Wagonu 3 (-44 m) i odblokuj czerwony zawór odcinający [E].',
    fieldPromptEn: 'Turn on flashlight [F], walk along walkway to Car 3 (-44 m) & release red shutoff valve [E].',
  },
  collector_shoe_bogie: {
    kind: 'collector_shoe_bogie',
    targetCarNumber: 1,
    localX: 1.56,
    localZ: -6.5,
    heightY: 0.72,
    titlePl: 'Odskoczony odbierak prądu 750V — Wózek 1',
    titleEn: 'Tripped 750V Collector Shoe — Bogie 1',
    dispatchPromptPl: 'Zatrzymaj skład (0 km/h), zgłoś Dyspozytorowi [R] wyjście na kładkę ewakuacyjną, potem wyjdź [C].',
    dispatchPromptEn: 'Stop train (0 km/h), notify Dispatcher [R] of walkway exit, then exit cab [C].',
    fieldPromptPl: 'Włącz latarkę [F], podejdź kładką do wózka czołowego (-6.5 m) i zresetuj dźwignię odbieraka [E].',
    fieldPromptEn: 'Turn on flashlight [F], walk to lead bogie (-6.5 m) & reset collector shoe lever [E].',
  },
  track_obstacle: {
    kind: 'track_obstacle',
    targetCarNumber: null,
    localX: 1.52,
    localZ: 5.4,
    heightY: 0.65,
    titlePl: 'Obcy przedmiot na torze — wymagana inspekcja czoła',
    titleEn: 'Foreign Object on Track — Nose Inspection Required',
    dispatchPromptPl: 'Zatrzymaj skład (0 km/h), zgłoś wyjście na tor przez Radio [R], a następnie wyjdź z latarką [C].',
    dispatchPromptEn: 'Stop train (0 km/h), report track exit via Radio [R], then step out with flashlight [C].',
    fieldPromptPl: 'Włącz latarkę [F], podejdź kładką przed czoło składu (+5.4 m), usuń przeszkodę [E] i wróć do kabiny.',
    fieldPromptEn: 'Turn on flashlight [F], walk ahead of train nose (+5.4 m), clear object [E] & return to cab.',
  },
};

export interface ITunnelInterventionController {
  reset(): void;
  step(input: ITunnelInterventionStepInput): ITunnelInterventionStepResult;
  forceTrigger(kind?: TunnelInterventionKind): boolean;
  reportExitToDispatcher(): ITunnelInterventionActionResult;
  performFieldRepair(targetKind?: TunnelInterventionKind): ITunnelInterventionActionResult;
  getState(): ITunnelInterventionState;
  blocksTraction(): boolean;
}

export class TunnelInterventionSystem implements ITunnelInterventionController {
  private kind: TunnelInterventionKind | null = null;
  private phase: TunnelInterventionPhase = 'inactive';
  private dispatchReported = false;
  private vestEquipped = false;
  private resolvedCount = 0;
  private cooldownSec = 145;
  private triggeredInRun = false;

  public reset(): void {
    this.kind = null;
    this.phase = 'inactive';
    this.dispatchReported = false;
    this.vestEquipped = false;
    this.resolvedCount = 0;
    this.cooldownSec = 145;
    this.triggeredInRun = false;
  }

  public step(input: ITunnelInterventionStepInput): ITunnelInterventionStepResult {
    if (!input.enabled || this.phase !== 'inactive' || this.triggeredInRun || input.chanceScale <= 0) {
      return { triggeredNow: false };
    }
    const allowedMode = input.gameMode === 'duty' || input.gameMode === 'full_shift' || input.nightServiceActive;
    if (!allowedMode) return { triggeredNow: false };
    if (input.outdoorBlend > 0.15 || Math.abs(input.distanceToStationM) < 160 || input.speedKmh < 18) {
      return { triggeredNow: false };
    }
    this.cooldownSec -= Math.max(0, Math.min(input.dtSec, 0.05)) * Math.max(0.25, input.chanceScale);
    if (this.cooldownSec > 0) return { triggeredNow: false };
    const picked: TunnelInterventionKind = input.nightServiceActive
      ? 'track_obstacle'
      : input.positionM % 2 === 0
        ? 'brake_valve_car3'
        : 'collector_shoe_bogie';
    this.forceTrigger(picked);
    const spec = INTERVENTION_SPECS[picked];
    return {
      triggeredNow: true,
      feedbackPl: `AWARIA W TUNELU: ${spec.titlePl} — zatrzymaj skład (0 km/h) i zgłoś wyjście przez Radio [R]!`,
    };
  }

  public forceTrigger(kind: TunnelInterventionKind = 'brake_valve_car3'): boolean {
    if (this.phase === 'fault_active' || this.phase === 'dispatch_reported') return false;
    this.kind = kind;
    this.phase = 'fault_active';
    this.dispatchReported = false;
    this.vestEquipped = false;
    this.triggeredInRun = true;
    return true;
  }

  public reportExitToDispatcher(): ITunnelInterventionActionResult {
    if (this.phase !== 'fault_active' || !this.kind) {
      return { accepted: false, bonusPoints: 0 };
    }
    this.dispatchReported = true;
    this.vestEquipped = true;
    this.phase = 'dispatch_reported';
    return {
      accepted: true,
      bonusPoints: 25,
      feedbackPl: 'Dyspozytor przyjął zgłoszenie! Kamizelka BHP założona — wyjdź na kładkę [C] i włącz latarkę [F].',
    };
  }

  public performFieldRepair(targetKind?: TunnelInterventionKind): ITunnelInterventionActionResult {
    if ((this.phase !== 'fault_active' && this.phase !== 'dispatch_reported') || !this.kind) {
      return { accepted: false, bonusPoints: 0 };
    }
    if (targetKind && targetKind !== this.kind) {
      return { accepted: false, bonusPoints: 0 };
    }
    const spec = INTERVENTION_SPECS[this.kind];
    const reportedBonus = this.dispatchReported ? TUNNEL_INTERVENTION_BONUS_PTS : 70;
    this.phase = 'resolved';
    this.resolvedCount += 1;
    const msg = this.dispatchReported
      ? `Interwencja w tunelu ukończona: ${spec.titlePl} (+${reportedBonus} pkt) — wróć do kabiny [C]!`
      : `Usterka usunięta bez zgłoszenia radiowego (+${reportedBonus} pkt) — wróć do kabiny [C].`;
    return {
      accepted: true,
      bonusPoints: reportedBonus,
      resolvedNow: true,
      feedbackPl: msg,
    };
  }

  public blocksTraction(): boolean {
    return this.phase === 'fault_active' || this.phase === 'dispatch_reported';
  }

  public getState(): ITunnelInterventionState {
    if (!this.kind || this.phase === 'inactive' || this.phase === 'resolved') {
      return {
        active: false,
        kind: this.kind,
        phase: this.phase,
        targetCarNumber: null,
        targetLocalX: 1.56,
        targetLocalZ: -44.2,
        targetHeightY: 0.96,
        dispatchReported: this.dispatchReported,
        vestEquipped: this.vestEquipped,
        resolvedCount: this.resolvedCount,
        titlePl: '',
        titleEn: '',
        instructionPl: '',
        instructionEn: '',
      };
    }
    const spec = INTERVENTION_SPECS[this.kind];
    return {
      active: true,
      kind: this.kind,
      phase: this.phase,
      targetCarNumber: spec.targetCarNumber,
      targetLocalX: spec.localX,
      targetLocalZ: spec.localZ,
      targetHeightY: spec.heightY,
      dispatchReported: this.dispatchReported,
      vestEquipped: this.vestEquipped,
      resolvedCount: this.resolvedCount,
      titlePl: spec.titlePl,
      titleEn: spec.titleEn,
      instructionPl: this.dispatchReported ? spec.fieldPromptPl : spec.dispatchPromptPl,
      instructionEn: this.dispatchReported ? spec.fieldPromptEn : spec.dispatchPromptEn,
    };
  }
}

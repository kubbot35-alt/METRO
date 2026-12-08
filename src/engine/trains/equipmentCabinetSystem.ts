import type { TcmsFaultKind } from './tcms/tcmsTypes';

export type McbCircuitId =
  | 'mcb_traction'
  | 'mcb_doors'
  | 'mcb_compressor'
  | 'mcb_lighting'
  | 'mcb_sop2_radio'
  | 'mcb_hvac';

export interface IMcbBreakerSpec {
  readonly id: McbCircuitId;
  readonly code: string;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly subLabelPl: string;
  readonly subLabelEn: string;
}

export interface IMcbBreakerState extends IMcbBreakerSpec {
  readonly on: boolean;
  readonly trippedByFault: boolean;
}

export interface IEquipmentCabinetState {
  readonly breakers: readonly IMcbBreakerState[];
  readonly cabinetViewActive: boolean;
  readonly allNominal: boolean;
  readonly trippedCount: number;
  readonly lastActionMessagePl: string;
  readonly lastActionMessageEn: string;
}

export const MCB_BREAKER_CATALOG: readonly IMcbBreakerSpec[] = [
  {
    id: 'mcb_traction',
    code: 'MCB-1',
    labelPl: 'Trakcja / Falowniki',
    labelEn: 'Traction / Inverters',
    subLabelPl: 'Obwód falowników IGBT i rozruchu',
    subLabelEn: 'IGBT inverter & traction drive circuit',
  },
  {
    id: 'mcb_doors',
    code: 'MCB-2',
    labelPl: 'Sterowanie Drzwi',
    labelEn: 'Door Control Loop',
    subLabelPl: 'Pętla ryglowania i napędy drzwi',
    subLabelEn: 'Door interlocking loop & actuators',
  },
  {
    id: 'mcb_compressor',
    code: 'MCB-3',
    labelPl: 'Sprężarka Powietrza',
    labelEn: 'Main Air Compressor',
    subLabelPl: 'Zasilanie sprężarki głównej 5.0 bar',
    subLabelEn: 'Main 5.0 bar air compressor supply',
  },
  {
    id: 'mcb_lighting',
    code: 'MCB-4',
    labelPl: 'Oświetlenie Składu',
    labelEn: 'Saloon Lighting',
    subLabelPl: 'Oświetlenie LED przedziału pasażerskiego',
    subLabelEn: 'Passenger saloon LED lighting circuit',
  },
  {
    id: 'mcb_sop2_radio',
    code: 'MCB-5',
    labelPl: 'SOP-2 / Radio',
    labelEn: 'SOP-2 / Cab Radio',
    subLabelPl: 'System ograniczenia prędkości i łączność',
    subLabelEn: 'ATP speed protection & cab radio',
  },
  {
    id: 'mcb_hvac',
    code: 'MCB-6',
    labelPl: 'Klimatyzacja HVAC',
    labelEn: 'HVAC Climate Control',
    subLabelPl: 'Wentylacja i klimatyzacja wagonów',
    subLabelEn: 'Saloon ventilation & climate control',
  },
];

export interface IEquipmentCabinetSystem {
  reset(coldAndDark?: boolean): void;
  toggleBreaker(id: McbCircuitId): { changed: boolean; nowOn: boolean; breaker: IMcbBreakerState };
  setBreaker(id: McbCircuitId, on: boolean, trippedByFault?: boolean): void;
  tripBreakerForTcmsFault(fault: TcmsFaultKind): McbCircuitId | null;
  toggleCabinetView(): boolean;
  setCabinetView(active: boolean): void;
  isBreakerOn(id: McbCircuitId): boolean;
  isTractionAllowed(): boolean;
  areDoorsAllowed(): boolean;
  isCompressorAllowed(): boolean;
  isSaloonLightingOn(): boolean;
  isSop2AndRadioOn(): boolean;
  isHvacOn(): boolean;
  getState(): IEquipmentCabinetState;
}

export class EquipmentCabinetSystem implements IEquipmentCabinetSystem {
  private readonly states = new Map<McbCircuitId, { on: boolean; trippedByFault: boolean }>();
  private cabinetViewActive = false;
  private lastMsgPl = 'Szafa aparaturowa: wszystkie bezpieczniki MCB załączone (ON).';
  private lastMsgEn = 'Equipment cabinet: all MCB circuit breakers engaged (ON).';

  public constructor() {
    this.reset(false);
  }

  public reset(coldAndDark = false): void {
    for (const spec of MCB_BREAKER_CATALOG) {
      this.states.set(spec.id, { on: !coldAndDark, trippedByFault: false });
    }
    this.cabinetViewActive = false;
    this.lastMsgPl = coldAndDark
      ? 'Tryb Zimny Start: załącz bezpieczniki MCB-1..MCB-6 w szafie [7].'
      : 'Szafa aparaturowa: wszystkie bezpieczniki MCB załączone (ON).';
    this.lastMsgEn = coldAndDark
      ? 'Cold & Dark: switch ON MCB-1..MCB-6 breakers in cabinet [7].'
      : 'Equipment cabinet: all MCB circuit breakers engaged (ON).';
  }

  public toggleBreaker(id: McbCircuitId): { changed: boolean; nowOn: boolean; breaker: IMcbBreakerState } {
    const current = this.states.get(id) ?? { on: true, trippedByFault: false };
    const nextOn = !current.on;
    this.states.set(id, { on: nextOn, trippedByFault: false });
    const spec = MCB_BREAKER_CATALOG.find((item) => item.id === id) ?? MCB_BREAKER_CATALOG[0];
    this.lastMsgPl = `${spec.code} (${spec.labelPl}): ${nextOn ? 'ZAŁĄCZONY [ON]' : 'WYŁĄCZONY [OFF]'}`;
    this.lastMsgEn = `${spec.code} (${spec.labelEn}): ${nextOn ? 'ENGAGED [ON]' : 'DISENGAGED [OFF]'}`;
    return {
      changed: true,
      nowOn: nextOn,
      breaker: { ...spec, on: nextOn, trippedByFault: false },
    };
  }

  public setBreaker(id: McbCircuitId, on: boolean, trippedByFault = false): void {
    this.states.set(id, { on, trippedByFault });
  }

  public tripBreakerForTcmsFault(fault: TcmsFaultKind): McbCircuitId | null {
    const targetId = this.mapFaultToBreaker(fault);
    if (!targetId) {
      return null;
    }
    this.states.set(targetId, { on: false, trippedByFault: true });
    const spec = MCB_BREAKER_CATALOG.find((item) => item.id === targetId);
    if (spec) {
      this.lastMsgPl = `WYZWOLENIE ${spec.code} (${spec.labelPl})! Otwórz szafę [7] i załącz bezpiecznik.`;
      this.lastMsgEn = `TRIPPED ${spec.code} (${spec.labelEn})! Open cabinet [7] and reset breaker.`;
    }
    return targetId;
  }

  private mapFaultToBreaker(fault: TcmsFaultKind): McbCircuitId | null {
    if (fault === 'inverter_overheat') return 'mcb_traction';
    if (fault === 'car3_door_lock') return 'mcb_doors';
    if (fault === 'pressure_drop') return 'mcb_compressor';
    if (fault === 'aux_converter') return 'mcb_lighting';
    if (fault === 'ca_shp_lockout') return 'mcb_sop2_radio';
    return null;
  }

  public toggleCabinetView(): boolean {
    this.cabinetViewActive = !this.cabinetViewActive;
    return this.cabinetViewActive;
  }

  public setCabinetView(active: boolean): void {
    this.cabinetViewActive = active;
  }

  public isBreakerOn(id: McbCircuitId): boolean {
    return this.states.get(id)?.on ?? true;
  }

  public isTractionAllowed(): boolean {
    return this.isBreakerOn('mcb_traction');
  }

  public areDoorsAllowed(): boolean {
    return this.isBreakerOn('mcb_doors');
  }

  public isCompressorAllowed(): boolean {
    return this.isBreakerOn('mcb_compressor');
  }

  public isSaloonLightingOn(): boolean {
    return this.isBreakerOn('mcb_lighting');
  }

  public isSop2AndRadioOn(): boolean {
    return this.isBreakerOn('mcb_sop2_radio');
  }

  public isHvacOn(): boolean {
    return this.isBreakerOn('mcb_hvac');
  }

  public getState(): IEquipmentCabinetState {
    const breakers: IMcbBreakerState[] = MCB_BREAKER_CATALOG.map((spec) => {
      const st = this.states.get(spec.id) ?? { on: true, trippedByFault: false };
      return { ...spec, on: st.on, trippedByFault: st.trippedByFault };
    });
    const trippedCount = breakers.filter((b) => !b.on).length;
    return {
      breakers,
      cabinetViewActive: this.cabinetViewActive,
      allNominal: trippedCount === 0,
      trippedCount,
      lastActionMessagePl: this.lastMsgPl,
      lastActionMessageEn: this.lastMsgEn,
    };
  }
}

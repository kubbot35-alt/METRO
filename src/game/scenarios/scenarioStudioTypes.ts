import type { MetroLineId, TimeOfDayId, TrainModelId, WeatherModeId } from '../../engine/types';
import { buildCustomScenarioLineSpec } from './scenarioStudioLineBuilder';

export type ScenarioEventKind =
  | 'emergency_brake_fault'
  | 'skip_station_alarm'
  | 'substitute_sz'
  | 'tsr_30'
  | 'tcms_fault'
  | 'siding_diversion'
  | 'hermetic_gate_test'
  | 'tunnel_field_repair'
  | 'passenger_intercom_call'
  | 'tunnel_evacuation_crisis';

export type ScenarioTrafficDensity = 'low' | 'normal' | 'high';
export type ScenarioPassengerLoadPreset = 'light' | 'normal' | 'rush';
export type ScenarioStartupMode = 'quick' | 'cold_dark';
export type ScenarioEventLocationType = 'station' | 'tunnel_after';

export interface IScenarioPinnedEvent {
  readonly id: string;
  readonly kind: ScenarioEventKind;
  readonly stationIndex: number;
  readonly locationType: ScenarioEventLocationType;
  readonly note?: string;
}

export interface ICustomScenarioSpec {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly lineId: MetroLineId;
  readonly startStationIndex: number;
  readonly endStationIndex: number;
  readonly trainModelId: TrainModelId;
  readonly timeOfDayId: TimeOfDayId;
  readonly weatherMode: WeatherModeId;
  readonly trafficDensity: ScenarioTrafficDensity;
  readonly startupMode: ScenarioStartupMode;
  readonly passengerLoad: ScenarioPassengerLoadPreset;
  readonly pinnedEvents: readonly IScenarioPinnedEvent[];
  readonly createdAtIso: string;
}

export interface IScenarioEventCatalogEntry {
  readonly kind: ScenarioEventKind;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly shortPl: string;
  readonly shortEn: string;
  readonly badgeClass: string;
}

export const SCENARIO_EVENT_CATALOG: readonly IScenarioEventCatalogEntry[] = [
  {
    kind: 'emergency_brake_fault',
    labelPl: 'Zaciągnięcie hamulca pasażerskiego',
    labelEn: 'Passenger Emergency Brake Pull',
    shortPl: 'Hamulec pasaż.',
    shortEn: 'Pax E-Brake',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  },
  {
    kind: 'skip_station_alarm',
    labelPl: 'Przejazd bez zatrzymania (alarm na stacji)',
    labelEn: 'Skip Station (Station Alarm)',
    shortPl: 'Stacja zamknięta',
    shortEn: 'Skip Station',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  {
    kind: 'substitute_sz',
    labelPl: 'Sygnał zastępczy Sz na semaforze',
    labelEn: 'Substitute Signal Sz Authorization',
    shortPl: 'Sygnał Sz',
    shortEn: 'Signal Sz',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  },
  {
    kind: 'tsr_30',
    labelPl: 'Ograniczenie prędkości TSR 30 km/h',
    labelEn: 'Temporary Speed Restriction 30 km/h',
    shortPl: 'TSR 30 km/h',
    shortEn: 'TSR 30 km/h',
    badgeClass: 'bg-yellow-500/20 text-yellow-200 border-yellow-500/40',
  },
  {
    kind: 'tcms_fault',
    labelPl: 'Awaria falownika / drzwi w TCMS',
    labelEn: 'TCMS Inverter / Door Fault',
    shortPl: 'Awaria TCMS',
    shortEn: 'TCMS Fault',
    badgeClass: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  },
  {
    kind: 'siding_diversion',
    labelPl: 'Rozkaz zjazdu na tor odstawczy',
    labelEn: 'Siding Diversion Order',
    shortPl: 'Zjazd odstawczy',
    shortEn: 'Siding Divert',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
  {
    kind: 'hermetic_gate_test',
    labelPl: 'Test Zamykania Wrót Hermetycznych (M1)',
    labelEn: 'Hermetic Blast Gate Closure Test (M1)',
    shortPl: 'Wrota Hermet.',
    shortEn: 'Hermetic Gate',
    badgeClass: 'bg-amber-500/25 text-amber-200 border-amber-400/50',
  },
  {
    kind: 'tunnel_field_repair',
    labelPl: 'Interwencja na kładce w tunelu (latarka FPP)',
    labelEn: 'Tunnel Walkway Field Repair (FPP Flashlight)',
    shortPl: 'Awaria w tunelu',
    shortEn: 'Tunnel Repair',
    badgeClass: 'bg-rose-500/25 text-rose-200 border-rose-400/50',
  },
  {
    kind: 'passenger_intercom_call',
    labelPl: 'Wezwanie Interkomu Pasażerskiego (3 opcje dialogowe)',
    labelEn: 'Passenger Emergency Intercom Call (3 dialogue choices)',
    shortPl: 'Interkom Pasaż.',
    shortEn: 'Pax Intercom',
    badgeClass: 'bg-cyan-500/25 text-cyan-200 border-cyan-400/50',
  },
  {
    kind: 'tunnel_evacuation_crisis',
    labelPl: 'Protokół Ewakuacji Pasażerów w Tunelu (odcięcie 750V → 0V)',
    labelEn: 'Tunnel Passenger Evacuation Protocol (750V → 0V cutoff)',
    shortPl: 'Ewakuacja 0V',
    shortEn: 'Evacuation 0V',
    badgeClass: 'bg-red-500/30 text-red-200 border-red-400/60',
  },
];

export function getScenarioEventMeta(kind: ScenarioEventKind): IScenarioEventCatalogEntry {
  return SCENARIO_EVENT_CATALOG.find((e) => e.kind === kind) ?? SCENARIO_EVENT_CATALOG[0];
}

export { buildCustomScenarioLineSpec };

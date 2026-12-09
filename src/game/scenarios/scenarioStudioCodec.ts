import type { MetroLineId, TimeOfDayId, TrainModelId, WeatherModeId } from '../../engine/types';
import type {
  ICustomScenarioSpec,
  IScenarioPinnedEvent,
  ScenarioEventKind,
  ScenarioEventLocationType,
  ScenarioPassengerLoadPreset,
  ScenarioStartupMode,
  ScenarioTrafficDensity,
} from './scenarioStudioTypes';

export const CUSTOM_SCENARIOS_STORAGE_KEY = 'warsaw_metro_custom_scenarios_v1';

export interface IScenarioStudioRepository {
  loadAll(): readonly ICustomScenarioSpec[];
  saveScenario(spec: ICustomScenarioSpec): readonly ICustomScenarioSpec[];
  deleteScenario(id: string): readonly ICustomScenarioSpec[];
}

export type ScenarioImportResult =
  | { readonly ok: true; readonly scenario: ICustomScenarioSpec }
  | { readonly ok: false; readonly errorPl: string; readonly errorEn: string };

const VALID_LINES: readonly MetroLineId[] = ['M1', 'M2', 'M1_M2'];
const VALID_TRAINS: readonly TrainModelId[] = ['seria81', 'alstom', 'inspiro', 'varsovia'];
const VALID_TIMES: readonly TimeOfDayId[] = ['rush', 'midday', 'sunset', 'evening', 'night_service'];
const VALID_WEATHERS: readonly WeatherModeId[] = ['clear', 'rain', 'snow'];
const VALID_DENSITIES: readonly ScenarioTrafficDensity[] = ['low', 'normal', 'high'];
const VALID_LOADS: readonly ScenarioPassengerLoadPreset[] = ['light', 'normal', 'rush'];
const VALID_STARTUPS: readonly ScenarioStartupMode[] = ['quick', 'cold_dark'];
const VALID_EVENTS: readonly ScenarioEventKind[] = [
  'emergency_brake_fault',
  'skip_station_alarm',
  'substitute_sz',
  'tsr_30',
  'tcms_fault',
  'siding_diversion',
];

export const STARTER_CUSTOM_SCENARIO: ICustomScenarioSpec = {
  id: 'starter_vistula_descent',
  name: 'Wisła -38‰ · Próba Hamulców',
  description: 'Zjazd pod dno Wisły na M2 w godzinach szczytu z TSR 30 km/h oraz sygnałem zastępczym Sz.',
  lineId: 'M2',
  startStationIndex: 6,
  endStationIndex: 10,
  trainModelId: 'alstom',
  timeOfDayId: 'rush',
  weatherMode: 'rain',
  trafficDensity: 'high',
  startupMode: 'quick',
  passengerLoad: 'rush',
  pinnedEvents: [
    { id: 'ev_vis_1', kind: 'tsr_30', stationIndex: 1, locationType: 'tunnel_after' },
    { id: 'ev_vis_2', kind: 'substitute_sz', stationIndex: 2, locationType: 'station' },
  ],
  createdAtIso: '2026-01-01T08:00:00.000Z',
};

export function createDefaultDraftScenario(): ICustomScenarioSpec {
  return {
    id: `scn_${Date.now()}`,
    name: 'Nowy Kurs Specjalny',
    description: 'Własny scenariusz służby na sieci Metra Warszawskiego.',
    lineId: 'M2',
    startStationIndex: 6,
    endStationIndex: 10,
    trainModelId: 'varsovia',
    timeOfDayId: 'rush',
    weatherMode: 'clear',
    trafficDensity: 'normal',
    startupMode: 'quick',
    passengerLoad: 'normal',
    pinnedEvents: [],
    createdAtIso: new Date().toISOString(),
  };
}

export function exportScenarioToJson(spec: ICustomScenarioSpec): string {
  return JSON.stringify(spec, null, 2);
}

export function encodeScenarioToBase64(spec: ICustomScenarioSpec): string {
  const json = JSON.stringify(spec);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `WM2S:${btoa(binary)}`;
}

export function decodeScenarioFromBase64(rawCode: string): ScenarioImportResult {
  const trimmed = rawCode.trim();
  const payload = trimmed.startsWith('WM2S:') ? trimmed.slice(5) : trimmed;
  try {
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return validateParsedScenario(JSON.parse(json));
  } catch {
    return {
      ok: false,
      errorPl: 'Nieprawidłowy kod Base64 scenariusza.',
      errorEn: 'Invalid Base64 scenario code.',
    };
  }
}

export function importScenarioFromInput(raw: string): ScenarioImportResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, errorPl: 'Wklej plik JSON lub kod WM2S:...', errorEn: 'Paste JSON or WM2S:... share code.' };
  }
  if (trimmed.startsWith('{')) {
    try {
      return validateParsedScenario(JSON.parse(trimmed));
    } catch {
      return { ok: false, errorPl: 'Błąd składni JSON scenariusza.', errorEn: 'Invalid JSON syntax.' };
    }
  }
  return decodeScenarioFromBase64(trimmed);
}

function pickValid<T>(list: readonly T[], candidate: unknown, fallback: T): T {
  return list.includes(candidate as T) ? (candidate as T) : fallback;
}

export function validateParsedScenario(input: unknown): ScenarioImportResult {
  if (!input || typeof input !== 'object') {
    return { ok: false, errorPl: 'Niepoprawny format obiektu scenariusza.', errorEn: 'Invalid scenario object format.' };
  }
  const rec = input as Record<string, unknown>;
  const name = typeof rec.name === 'string' && rec.name.trim().length > 0 ? rec.name.trim().slice(0, 64) : null;
  const lineId = VALID_LINES.includes(rec.lineId as MetroLineId) ? (rec.lineId as MetroLineId) : null;
  if (!name || !lineId) {
    return { ok: false, errorPl: 'Brak wymaganej nazwy lub linii (M1/M2/M1_M2).', errorEn: 'Missing required name or lineId.' };
  }
  const startStationIndex = typeof rec.startStationIndex === 'number' ? Math.max(0, Math.floor(rec.startStationIndex)) : 0;
  const endStationIndex = typeof rec.endStationIndex === 'number' ? Math.max(startStationIndex + 1, Math.floor(rec.endStationIndex)) : startStationIndex + 3;
  return {
    ok: true,
    scenario: {
      id: typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim().slice(0, 48) : `scn_${Date.now()}`,
      name,
      description: typeof rec.description === 'string' ? rec.description.trim().slice(0, 220) : '',
      lineId,
      startStationIndex,
      endStationIndex,
      trainModelId: pickValid(VALID_TRAINS, rec.trainModelId, 'inspiro'),
      timeOfDayId: pickValid(VALID_TIMES, rec.timeOfDayId, 'rush'),
      weatherMode: pickValid(VALID_WEATHERS, rec.weatherMode, 'clear'),
      trafficDensity: pickValid(VALID_DENSITIES, rec.trafficDensity, 'normal'),
      startupMode: pickValid(VALID_STARTUPS, rec.startupMode, 'quick'),
      passengerLoad: pickValid(VALID_LOADS, rec.passengerLoad, 'normal'),
      pinnedEvents: sanitizePinnedEvents(rec.pinnedEvents),
      createdAtIso: typeof rec.createdAtIso === 'string' ? rec.createdAtIso : new Date().toISOString(),
    },
  };
}

function sanitizePinnedEvents(raw: unknown): readonly IScenarioPinnedEvent[] {
  if (!Array.isArray(raw)) return [];
  const out: IScenarioPinnedEvent[] = [];
  for (let i = 0; i < raw.length && out.length < 16; i += 1) {
    const item = raw[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') continue;
    if (!VALID_EVENTS.includes(item.kind as ScenarioEventKind)) continue;
    const loc: ScenarioEventLocationType = item.locationType === 'tunnel_after' ? 'tunnel_after' : 'station';
    out.push({
      id: typeof item.id === 'string' && item.id ? item.id : `ev_${i + 1}`,
      kind: item.kind as ScenarioEventKind,
      stationIndex: typeof item.stationIndex === 'number' ? Math.max(0, Math.floor(item.stationIndex)) : 0,
      locationType: loc,
      note: typeof item.note === 'string' ? item.note.slice(0, 80) : undefined,
    });
  }
  return out;
}

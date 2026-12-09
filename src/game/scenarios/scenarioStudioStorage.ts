import type { ICustomScenarioSpec } from './scenarioStudioTypes';
import {
  createDefaultDraftScenario,
  CUSTOM_SCENARIOS_STORAGE_KEY,
  decodeScenarioFromBase64,
  encodeScenarioToBase64,
  exportScenarioToJson,
  importScenarioFromInput,
  STARTER_CUSTOM_SCENARIO,
  validateParsedScenario,
  type IScenarioStudioRepository,
  type ScenarioImportResult,
} from './scenarioStudioCodec';

export {
  createDefaultDraftScenario,
  CUSTOM_SCENARIOS_STORAGE_KEY,
  decodeScenarioFromBase64,
  encodeScenarioToBase64,
  exportScenarioToJson,
  importScenarioFromInput,
  STARTER_CUSTOM_SCENARIO,
  type IScenarioStudioRepository,
  type ScenarioImportResult,
};

export class ScenarioStudioStorageService implements IScenarioStudioRepository {
  public constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null = getBrowserStorage()) {}

  public loadAll(): readonly ICustomScenarioSpec[] {
    if (!this.storage) return [STARTER_CUSTOM_SCENARIO];
    try {
      const raw = this.storage.getItem(CUSTOM_SCENARIOS_STORAGE_KEY);
      if (!raw) return [STARTER_CUSTOM_SCENARIO];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [STARTER_CUSTOM_SCENARIO];
      const valid: ICustomScenarioSpec[] = [];
      for (const item of parsed) {
        const res = validateParsedScenario(item);
        if (res.ok) valid.push(res.scenario);
      }
      return valid.length > 0 ? valid : [STARTER_CUSTOM_SCENARIO];
    } catch {
      return [STARTER_CUSTOM_SCENARIO];
    }
  }

  public saveScenario(spec: ICustomScenarioSpec): readonly ICustomScenarioSpec[] {
    const existing = this.loadAll().filter((item) => item.id !== spec.id);
    const next = [spec, ...existing].slice(0, 24);
    this.persist(next);
    return next;
  }

  public deleteScenario(id: string): readonly ICustomScenarioSpec[] {
    const next = this.loadAll().filter((item) => item.id !== id);
    this.persist(next);
    return next;
  }

  private persist(items: readonly ICustomScenarioSpec[]): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(CUSTOM_SCENARIOS_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore quota errors
    }
  }
}

function getBrowserStorage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

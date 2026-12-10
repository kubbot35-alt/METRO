import { sanitizeKeyBindings } from '../../domain/keyBindings';
import { mergeWithDefaults } from '../../domain/saveSchemaMigration';
import type {
  GraphicsQualityId,
  HudVisibilityMode,
  IGameSettings,
  LanguageId,
  OperationalEventsMode,
  ResolutionScaleId,
  StreetDetailDensityId,
  TouchControlsMode,
  WeatherModeId,
} from '../../domain/types';
import {
  JsonStorageRepository,
  type IJsonRepository,
  type IKeyValueStorage,
} from './jsonStorageRepository';
import {
  DEFAULT_GAME_SETTINGS,
  GRAPHICS_QUALITY_PRESETS,
  SETTINGS_STORAGE_KEY,
  createAutoDetectedGameSettings,
  getDefaultLiveMirrorsForQuality,
  getGraphicsQualityPreset,
} from './settingsPresets';

export type ISettingsStorage = IKeyValueStorage;

export interface ISettingsService {
  load(): IGameSettings;
  save(settings: IGameSettings): IGameSettings;
  reset(): IGameSettings;
}

export {
  DEFAULT_GAME_SETTINGS,
  GRAPHICS_QUALITY_PRESETS,
  SETTINGS_STORAGE_KEY,
  createAutoDetectedGameSettings,
  getDefaultLiveMirrorsForQuality,
  getGraphicsQualityPreset,
};

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, value));
}

function roundVol(value: unknown, fallback: number): number {
  return Math.round(clampNum(value, 0, 1, fallback) * 100) / 100;
}

function parseGraphicsQuality(value: unknown): GraphicsQualityId {
  return value === 'low' || value === 'medium' || value === 'high' || value === 'ultra'
    ? value
    : DEFAULT_GAME_SETTINGS.graphicsQuality;
}

function parseResolutionScale(value: unknown): ResolutionScaleId | undefined {
  return value === '75' || value === '100' || value === 'native'
    ? value
    : DEFAULT_GAME_SETTINGS.resolutionScale;
}

function parseTouchControlsMode(value: unknown): TouchControlsMode {
  return value === 'auto' || value === 'on' || value === 'off'
    ? value
    : DEFAULT_GAME_SETTINGS.touchControlsMode;
}

function parseHudMode(value: unknown): HudVisibilityMode {
  return value === 'full' || value === 'minimal' || value === 'clean'
    ? value
    : (DEFAULT_GAME_SETTINGS.hudMode ?? 'full');
}

function parseLanguage(value: unknown): LanguageId {
  return value === 'pl' || value === 'en' ? value : DEFAULT_GAME_SETTINGS.language;
}

function parseOperationalEventsMode(value: unknown): OperationalEventsMode {
  return value === 'off' || value === 'low' || value === 'realistic' || value === 'frequent'
    ? value
    : (DEFAULT_GAME_SETTINGS.operationalEventsMode ?? 'realistic');
}

function parseStreetDetailDensity(value: unknown): StreetDetailDensityId {
  return value === 'low' || value === 'medium' || value === 'high'
    ? value
    : (DEFAULT_GAME_SETTINGS.streetDetailDensity ?? 'high');
}

function parseMirrorQuality(value: unknown): 'low' | 'medium' | 'high' {
  return value === 'low' || value === 'medium' || value === 'high'
    ? value
    : (DEFAULT_GAME_SETTINGS.mirrorQuality ?? 'medium');
}

function parseBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function sanitizeGameSettings(raw: unknown): IGameSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_GAME_SETTINGS };
  }
  const merged = mergeWithDefaults(raw, DEFAULT_GAME_SETTINGS);
  const obj = merged as unknown as Record<string, unknown>;
  const rawObj = raw as Record<string, unknown>;
  const graphicsQuality = parseGraphicsQuality(obj.graphicsQuality);
  return {
    masterVolume: roundVol(obj.masterVolume, DEFAULT_GAME_SETTINGS.masterVolume),
    trainVolume: roundVol(obj.trainVolume, DEFAULT_GAME_SETTINGS.trainVolume),
    voiceVolume: roundVol(obj.voiceVolume, DEFAULT_GAME_SETTINGS.voiceVolume),
    alertsVolume: roundVol(obj.alertsVolume, DEFAULT_GAME_SETTINGS.alertsVolume),
    propulsionVolume: roundVol(
      rawObj.propulsionVolume,
      rawObj.trainVolume !== undefined ? roundVol(rawObj.trainVolume, 0.9) : (DEFAULT_GAME_SETTINGS.propulsionVolume ?? 0.9),
    ),
    trackEnvVolume: roundVol(
      rawObj.trackEnvVolume,
      rawObj.trainVolume !== undefined ? roundVol(rawObj.trainVolume, 0.88) : (DEFAULT_GAME_SETTINGS.trackEnvVolume ?? 0.88),
    ),
    pneumaticsCabVolume: roundVol(
      rawObj.pneumaticsCabVolume,
      rawObj.alertsVolume !== undefined ? roundVol(rawObj.alertsVolume, 0.9) : (DEFAULT_GAME_SETTINGS.pneumaticsCabVolume ?? 0.9),
    ),
    paRadioVolume: roundVol(
      rawObj.paRadioVolume,
      rawObj.voiceVolume !== undefined ? roundVol(rawObj.voiceVolume, 0.95) : (DEFAULT_GAME_SETTINGS.paRadioVolume ?? 0.95),
    ),
    voiceAnnouncerEnabled: parseBool(obj.voiceAnnouncerEnabled, DEFAULT_GAME_SETTINGS.voiceAnnouncerEnabled ?? true),
    graphicsQuality,
    resolutionScale: parseResolutionScale(obj.resolutionScale),
    streetDetailDensity: parseStreetDetailDensity(obj.streetDetailDensity),
    mirrorQuality: parseMirrorQuality(obj.mirrorQuality),
    cabCameraMotionScale: Math.round(clampNum(obj.cabCameraMotionScale, 0, 1.5, DEFAULT_GAME_SETTINGS.cabCameraMotionScale ?? 1.0) * 100) / 100,
    cabFovDeg: Math.round(clampNum(obj.cabFovDeg, 60, 95, DEFAULT_GAME_SETTINGS.cabFovDeg)),
    showFps: parseBool(obj.showFps, DEFAULT_GAME_SETTINGS.showFps),
    gamepadVibration: parseBool(obj.gamepadVibration, DEFAULT_GAME_SETTINGS.gamepadVibration),
    gamepadVibrationIntensity: Math.round(
      clampNum(obj.gamepadVibrationIntensity, 0, 100, DEFAULT_GAME_SETTINGS.gamepadVibrationIntensity ?? 80),
    ),
    ...(obj.keyBindings ? { keyBindings: sanitizeKeyBindings(obj.keyBindings) } : {}),
    touchControlsMode: parseTouchControlsMode(obj.touchControlsMode),
    liveMirrorsEnabled: parseBool(rawObj.liveMirrorsEnabled, getDefaultLiveMirrorsForQuality(graphicsQuality)),
    sop2InterventionEnabled: parseBool(obj.sop2InterventionEnabled, DEFAULT_GAME_SETTINGS.sop2InterventionEnabled),
    caShpEnabled: parseBool(obj.caShpEnabled, DEFAULT_GAME_SETTINGS.caShpEnabled ?? true),
    cabShakeEnabled: parseBool(obj.cabShakeEnabled, DEFAULT_GAME_SETTINGS.cabShakeEnabled),
    hudMode: parseHudMode(obj.hudMode),
    bloomEnabled: parseBool(obj.bloomEnabled, DEFAULT_GAME_SETTINGS.bloomEnabled ?? true),
    aoEnabled: parseBool(obj.aoEnabled, DEFAULT_GAME_SETTINGS.aoEnabled ?? false),
    exposurePercent: Math.round(clampNum(obj.exposurePercent, 40, 115, DEFAULT_GAME_SETTINGS.exposurePercent ?? 72)),
    coldDarkHintsEnabled: parseBool(obj.coldDarkHintsEnabled, DEFAULT_GAME_SETTINGS.coldDarkHintsEnabled ?? true),
    operationalEventsMode: parseOperationalEventsMode(obj.operationalEventsMode),
    randomEventsEnabled: parseBool(obj.randomEventsEnabled, DEFAULT_GAME_SETTINGS.randomEventsEnabled ?? true),
    defaultWeatherMode: parseWeatherMode(obj.defaultWeatherMode),
    language: parseLanguage(obj.language),
  };
}

function parseWeatherMode(value: unknown): WeatherModeId {
  return value === 'clear' || value === 'rain' || value === 'snow' || value === 'fog' || value === 'dynamic'
    ? value
    : 'clear';
}

export class SettingsStorageService implements ISettingsService {
  private readonly repo: IJsonRepository<IGameSettings>;

  public constructor(storage?: ISettingsStorage | null) {
    this.repo = new JsonStorageRepository<IGameSettings>(
      SETTINGS_STORAGE_KEY,
      createAutoDetectedGameSettings,
      sanitizeGameSettings,
      storage,
    );
  }

  public load(): IGameSettings {
    return this.repo.load();
  }

  public save(settings: IGameSettings): IGameSettings {
    return this.repo.save(settings);
  }

  public reset(): IGameSettings {
    return this.repo.save({ ...DEFAULT_GAME_SETTINGS });
  }
}

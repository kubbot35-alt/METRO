import { AchievementService } from '../../domain/achievements';
import { CabDecorStorageService } from '../../domain/cabDecorStorage';
import { CustomLineStorageService } from '../../domain/customLines';
import { CustomLiveryStorageService } from '../../domain/customLiveryStorage';
import { DailyContractsService } from '../../domain/dailyContractsSystem';
import { DailyShiftService } from '../../domain/dailyShiftSystem';
import { DriverProfileService, getRankForXp } from '../../domain/driverProfile';
import { GhostRecordStorageService } from '../../domain/ghostDelta';
import { LastTachographService } from '../../domain/lastTachographStorage';
import { LeaderboardService } from '../../domain/leaderboard';
import { MetroSimulationEngine } from '../../domain/metroSimulation';
import { SettingsStorageService } from '../../domain/settingsService';
import { isLiveryUnlockedByRank, TrainLiveryStorageService } from '../../domain/trainLiveryCatalog';
import { MetroTrainPhysics } from '../../domain/trainPhysics';
import { MetroScoringRules } from '../../domain/scoringRules';
import { WeeklyRosterService } from '../../domain/weeklyRosterSystem';
import { WtpLiveService } from '../../domain/wtp/wtpLiveService';
import type { IMetroSimulation } from '../../domain/types';
import type { IGameServiceBag } from './types';

function hasAutostartParam(): boolean {
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

export function createGameServiceBag(): IGameServiceBag {
  return {
    leaderboard: new LeaderboardService(),
    achievements: new AchievementService(),
    settings: new SettingsStorageService(),
    customLines: new CustomLineStorageService(),
    driverProfile: new DriverProfileService(),
    ghostRecords: new GhostRecordStorageService(),
    liveries: new TrainLiveryStorageService(),
    customLiveries: new CustomLiveryStorageService(),
    dailyShift: new DailyShiftService(),
    lastTachograph: new LastTachographService(),
    weeklyRoster: new WeeklyRosterService(),
    cabDecor: new CabDecorStorageService(),
    wtpLive: new WtpLiveService(),
    dailyContracts: new DailyContractsService(),
  };
}

export function createInitialSimulation(services: IGameServiceBag): IMetroSimulation {
  const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  sim.setTimeOfDay('rush');
  sim.setWtpLiveSnapshot?.(services.wtpLive.getSnapshot());
  const savedCustom = services.customLiveries.load();
  const savedLiveries = services.liveries.load();
  const initialRankId = getRankForXp(services.driverProfile.load().xp).id;
  const initialModelId = sim.getSnapshot().trainModel.id;
  const initialLivery = savedLiveries[initialModelId] ?? 'default';
  if (initialLivery === 'custom_1' || initialLivery === 'custom_2' || initialLivery === 'custom_3') {
    sim.setCustomLiveryConfig?.(savedCustom[initialModelId][initialLivery]);
  } else if (isLiveryUnlockedByRank(initialLivery, initialRankId)) {
    sim.setTrainLivery(initialLivery);
  }
  if (hasAutostartParam()) {
    sim.start();
  }
  return sim;
}

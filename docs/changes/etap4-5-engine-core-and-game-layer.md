# Etap 4 i Etap 5 — Dekompozycja `src/engine/core` oraz Wydzielenie Warstwy `src/game`

## 1. Zakres zmian

### Etap 4 (`src/engine/core`)
- **Segregacja interfejsu migawki (`ISimulationSnapshot` — ISP)**:
  - Rozbito monolityczny, 115-polowy interfejs `ISimulationSnapshot` w `/src/engine/core/snapshotSlices.ts` na 6 wyspecjalizowanych wycinków domenowych:
    - `ITrainAndCabTelemetrySnapshot`
    - `IRouteAndSignalingSnapshot`
    - `ITrafficAndEnvironmentSnapshot`
    - `ICabSafetyAndCommsSnapshot`
    - `IScoringAndTelemetrySnapshot`
    - `IGameModeAndCameraSnapshot`
- **Segregacja interfejsu silnika (`IMetroSimulation` — ISP)**:
  - Rozbito ~110-metodowy interfejs `IMetroSimulation` w `/src/engine/core/simulationApiSlices.ts` na 6 mniejszych kontraktów sterujących:
    - `ISimulationLifecycleController`
    - `ISimulationSetupController`
    - `ICabSystemsCommandController`
    - `ITurnaroundAndDepotCommandController`
    - `IOccDispatcherCommandController`
    - `IGameModeAndExplorationCommandController`
- **Dekompozycja `MetroSimulationEngine` (SRP & DIP)**:
  - Zredukowano `MetroSimulationEngine` w `/src/engine/core/metroSimulationEngine.ts` do fasady (< 180 linii), wydzielając koordynatory sesji i komend kabiny:
    - `/src/engine/core/sessionLifecycleCoordinator.ts` (`startSimulationSession`, `restartSimulationSession`, `applyLineSpecToContext`, `applyTrainModelToContext`, `applyTimeOfDayToContext`, `applyGameModeToContext`, `applyChallengeToContext`)
    - `/src/engine/core/cabAndElectricalCommandCoordinator.ts` (`confirmSubstituteSignalOrder`, `resetThirdRailCircuitBreaker`, `toggleHomologationTestCommand`, `toggleCoupleTrailingConsistCommand`, `acknowledgeCzuwakCommand`, `setCabControlCommand`)
    - `/src/engine/core/simulationCommandHandler.ts`, `/src/engine/core/simulationStepPipeline.ts`, `/src/engine/core/snapshotAssembler.ts`, `/src/engine/core/simulationContextFactory.ts`

### Etap 5 (`src/game`)
- **`src/game/persistence`**:
  - `jsonStorageRepository.ts` (`IKeyValueStorage`, `IJsonRepository<T>`, `JsonStorageRepository<T>`)
  - `settingsPresets.ts`, `settingsService.ts` (`ISettingsService`, `SettingsStorageService`)
- **`src/game/evaluation`**:
  - `scoringRules.ts` (`MetroScoringRules`), `comfortRules.ts`, `comfortSystem.ts` (`PassengerComfortSystem`)
  - `ecoDrivingSystem.ts` (`EcoDrivingSystem`), `tachographSystem.ts` (`TachographRecorder`), `driverRunReportCard.ts`
  - `ghostDeltaMath.ts`, `ghostDelta.ts` (`IGhostRecordService`, `GhostRecordStorageService`)
  - `scheduleFormatting.ts` + `scheduleSystem.ts` (`IScheduleController`, `MetroScheduleController` — rozdzielone zgodnie z SRP ≤ 200 linii)
  - `feedbackTracker.ts` (`IFeedbackTracker`, `FeedbackTracker`)
- **`src/game/scenarios`**:
  - `operationalEventsConfig.ts`, `storyScenarioCatalog.ts`, `storyScenarioSystem.ts` (`IStoryScenarioController`, `StoryScenarioSystem`)
  - `scenarioStudioTypes.ts`, `scenarioStudioLineBuilder.ts`, `scenarioStudioRuntime.ts` (`IScenarioEventRunner`, `ScenarioEventRuntime`)
  - `scenarioStudioCodec.ts` + `scenarioStudioStorage.ts` (`IScenarioStudioRepository`, `ScenarioStudioStorageService` — rozdzielone zgodnie z SRP ≤ 200 linii)
- **`src/game/career`**:
  - `driverRankCatalog.ts`, `driverProfile.ts` (`IDriverProfileService`, `DriverProfileService`)
  - `achievementCatalog.ts`, `achievements.ts` (`IAchievementService`, `AchievementService`)
  - `dailyShiftSystem.ts` (`IDailyShiftService`, `DailyShiftService`)
  - `dailyContractsCatalog.ts`, `dailyContractsTypes.ts`, `dailyContractsSystem.ts` (`DailyContractsService`)
  - `weeklyRosterTypes.ts`, `weeklyRosterCatalog.ts`, `weeklyRosterSystem.ts` (`IWeeklyRosterService`, `WeeklyRosterService`)
  - `leaderboard.ts` (`ILeaderboardService`, `LeaderboardService`)
  - `careerBackupExtras.ts`, `careerBackupTypes.ts`, `careerBackupService.ts`

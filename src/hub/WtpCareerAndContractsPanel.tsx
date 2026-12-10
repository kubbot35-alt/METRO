import { useCallback, useEffect, useState } from 'react';
import {
  defaultHubSaveManager,
  fetchWtpCloudLeaderboard,
  generateDailyMultimodalContracts,
  getLocalizedRank,
  getRankProgress,
  MULTIMODAL_BADGE_CATALOG,
  SURFACE_ACADEMY_TRIALS,
  useFirebaseAuth,
  useI18n,
  type ICloudLeaderboardRow,
  type IHubSaveProfile,
} from '../core';
import type { IHubModuleLaunchPreset } from './hubTypes';

export interface IWtpCareerAndContractsPanelProps {
  readonly profile: IHubSaveProfile;
  readonly onProfileChange: (next: IHubSaveProfile) => void;
  readonly onLaunchWithPreset: (preset: IHubModuleLaunchPreset) => void;
}

export function WtpCareerAndContractsPanel({
  profile,
  onProfileChange,
  onLaunchWithPreset,
}: IWtpCareerAndContractsPanelProps) {
  const { lang, tr } = useI18n();
  const {
    user,
    isSigningIn,
    authError,
    syncStatus,
    signInWithGoogle,
    syncProfileNow,
  } = useFirebaseAuth();
  const [leaderboard, setLeaderboard] = useState<readonly ICloudLeaderboardRow[]>([]);
  const [boardLoading, setBoardLoading] = useState<boolean>(false);
  const [boardError, setBoardError] = useState<string | null>(null);

  const refreshLeaderboard = useCallback(async (): Promise<void> => {
    if (!user) return;
    setBoardLoading(true);
    setBoardError(null);
    try {
      const rows = await fetchWtpCloudLeaderboard(15);
      setLeaderboard(rows);
    } catch {
      setBoardError(
        tr(
          'Nie udało się pobrać tablicy wyników z Firestore.',
          'Failed to load leaderboard from Firestore.',
        ),
      );
    } finally {
      setBoardLoading(false);
    }
  }, [tr, user]);

  useEffect(() => {
    if (!user) {
      setLeaderboard([]);
      setBoardError(null);
      return;
    }
    void refreshLeaderboard();
  }, [refreshLeaderboard, user]);

  const dailyContracts = generateDailyMultimodalContracts(profile.dailyContractsState.dateKeyWarsaw);
  const completedCount = profile.dailyContractsState.completedModules.length;

  const metroRank = getLocalizedRank(
    lang,
    getRankProgress(profile.metro.xp).currentRank.id,
    getRankProgress(profile.metro.xp).currentRank,
  ).title;
  const tramRank = getLocalizedRank(
    lang,
    getRankProgress(profile.trams.xp).currentRank.id,
    getRankProgress(profile.trams.xp).currentRank,
  ).title;
  const busRank = getLocalizedRank(
    lang,
    getRankProgress(profile.buses.xp).currentRank.id,
    getRankProgress(profile.buses.xp).currentRank,
  ).title;

  return (
    <section
      data-testid="wtp-career-contracts-panel"
      className="space-y-6"
    >
      {/* Top Row: Unified WTP Employee Card & Master Dispatcher Title */}
      <div className="rounded-2xl border border-slate-800 bg-[#090e1a] p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.2em] text-[#f5c71a]">
              {tr('WSPÓLNA KARTA PRACOWNIKA WTP WARSZAWA v2.0', 'UNIFIED WTP WARSAW EMPLOYEE CARD v2.0')}
            </p>
            <h3 className="font-display text-xl font-extrabold text-white">
              {profile.driverName} · {profile.totalXp.toLocaleString('pl-PL')} XP
            </h3>
          </div>

          <div
            data-testid="master-dispatcher-badge"
            className={`rounded-xl border px-4 py-2 font-mono-tabular text-xs font-extrabold ${
              profile.isMasterDispatcherUnlocked
                ? 'border-[#f5c71a] bg-[#f5c71a]/20 text-[#f5c71a]'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            {profile.isMasterDispatcherUnlocked
              ? tr('★ RANGA NADRZĘDNA: DYSPOZYTOR / MISTRZ WTP WARSZAWA', '★ MASTER RANK: DISPATCHER / MASTER OF WTP WARSAW')
              : tr(
                  '☆ Ranga Nadrzędna: Mistrz WTP Warszawa (zdobądź XP w Metrze, Tramwajach i Autobusach)',
                  '☆ Master Rank: Master of WTP Warsaw (earn XP in Metro, Trams & Buses)',
                )}
          </div>
        </div>

        {/* 3 Modal Specialization Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
          <div className="rounded-xl border border-blue-500/40 bg-slate-900/90 p-3.5 space-y-1">
            <span className="font-mono-tabular text-[10px] font-bold uppercase text-blue-400">
              {tr('1. UPRAWNIENIA METRA (M1/M2/M3)', '1. METRO LICENSE (M1/M2/M3)')}
            </span>
            <div className="font-display text-sm font-bold text-white">
              {tr('Maszynista Metra:', 'Metro Operator:')} {metroRank}
            </div>
            <div className="font-mono-tabular text-slate-300">
              {profile.metro.xp} XP · {profile.metro.totalDistanceKm.toFixed(1)} km · {profile.metro.completedCourses}{' '}
              {tr('kursów', 'runs')}
            </div>
          </div>

          <div className="rounded-xl border border-amber-500/40 bg-slate-900/90 p-3.5 space-y-1">
            <span className="font-mono-tabular text-[10px] font-bold uppercase text-amber-400">
              {tr('2. UPRAWNIENIA TRAMWAJOWE (TW)', '2. TRAMWAY LICENSE (TW)')}
            </span>
            <div className="font-display text-sm font-bold text-white">
              {tr('Motorniczy Tramwajów:', 'Tram Driver:')} {tramRank}
            </div>
            <div className="font-mono-tabular text-slate-300">
              {profile.trams.xp} XP · {profile.trams.totalDistanceKm.toFixed(1)} km · {profile.trams.completedCourses}{' '}
              {tr('kursów', 'runs')}
            </div>
          </div>

          <div className="rounded-xl border border-purple-500/40 bg-slate-900/90 p-3.5 space-y-1">
            <span className="font-mono-tabular text-[10px] font-bold uppercase text-purple-400">
              {tr('3. UPRAWNIENIA AUTOBUSOWE (MZA)', '3. BUS LICENSE (MZA)')}
            </span>
            <div className="font-display text-sm font-bold text-white">
              {tr('Kierowca MZA:', 'MZA Bus Driver:')} {busRank}
            </div>
            <div className="font-mono-tabular text-slate-300">
              {profile.buses.xp} XP · {profile.buses.totalDistanceKm.toFixed(1)} km · {profile.buses.completedCourses}{' '}
              {tr('kursów', 'runs')}
            </div>
          </div>
        </div>
      </div>

      {/* Multimodal Badge Gallery (4 Badges) */}
      <div className="rounded-2xl border border-slate-800 bg-[#090e1a] p-5 shadow-xl space-y-3.5">
        <div className="flex items-center justify-between">
          <h4 className="font-display text-base font-bold text-slate-100">
            {tr('Galeria Odznak Wielomodalnych WTP (Zapis v2.0)', 'Multimodal WTP Badge Gallery (Save v2.0)')}
          </h4>
          <span className="font-mono-tabular text-xs font-bold text-[#f5c71a]">
            {profile.multimodalBadges.length} / {MULTIMODAL_BADGE_CATALOG.length}{' '}
            {tr('ODBLOKOWANO', 'UNLOCKED')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {MULTIMODAL_BADGE_CATALOG.map((badge) => {
            const unlocked = profile.multimodalBadges.includes(badge.id);
            return (
              <div
                key={badge.id}
                data-testid={`multimodal-badge-${badge.id}`}
                className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2 ${
                  unlocked
                    ? 'border-[#f5c71a] bg-[#f5c71a]/15 text-white'
                    : 'border-slate-800 bg-slate-900/75 text-slate-300'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-slate-950 px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-[#f5c71a]">
                      {badge.iconCode}
                    </span>
                    <span className="font-mono-tabular text-[10px] font-bold text-emerald-300">
                      +{badge.rewardXp} XP
                    </span>
                  </div>
                  <div className="font-display text-sm font-bold text-slate-50">
                    {tr(badge.titlePl, badge.titleEn)}
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {tr(badge.descPl, badge.descEn)}
                  </p>
                </div>
                <div className="font-mono-tabular text-[10px] font-bold uppercase">
                  {unlocked ? (
                    <span className="text-emerald-300">{tr('● ZDOBYTA W KARIERZE', '● UNLOCKED')}</span>
                  ) : (
                    <span className="text-slate-400">{tr('○ W TRAKCIE REALIZACJI', '○ IN PROGRESS')}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Official MZA & TW Maneuvering Yard Professional Licenses (7 total) */}
      <div
        data-testid="hub-surface-licenses-board"
        className="rounded-2xl border border-sky-500/35 bg-[#090e1a] p-5 shadow-xl space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.2em] text-sky-400">
              {tr('AKADEMIA WTP · PLACE MANEWROWE R-1 WORONICZA & R-3 MOKOTÓW', 'WTP ACADEMY · R-1 WORONICZA & R-3 MOKOTÓW YARDS')}
            </p>
            <h4 className="font-display text-base font-bold text-slate-100">
              {tr('Oficjalne Licencje Zawodowe MZA i Tramwajów Warszawskich', 'Official MZA & Warsaw Trams Professional Licenses')}
            </h4>
          </div>
          <span
            data-testid="hub-surface-licenses-count"
            className="rounded-lg border border-sky-400/50 bg-sky-950/50 px-3 py-1 font-mono-tabular text-xs font-extrabold text-sky-300"
          >
            {(profile.surfaceLicenses ?? []).length} / {SURFACE_ACADEMY_TRIALS.length}{' '}
            {tr('LICENCJI', 'LICENSES')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {SURFACE_ACADEMY_TRIALS.map((trial) => {
            const unlocked = (profile.surfaceLicenses ?? []).includes(trial.id);
            const isBus = trial.moduleId === 'buses';
            return (
              <div
                key={trial.id}
                data-testid={`hub-license-card-${trial.id}`}
                className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                  unlocked
                    ? 'border-emerald-400/75 bg-emerald-950/25 text-white'
                    : 'border-slate-800 bg-slate-900/80 text-slate-200'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1 font-mono-tabular text-[10px]">
                    <span
                      className={`rounded px-1.5 py-0.5 font-extrabold uppercase ${
                        isBus ? 'bg-amber-400 text-slate-950' : 'bg-red-600 text-white'
                      }`}
                    >
                      {isBus ? 'MZA R-1' : 'TW R-3'}
                    </span>
                    <span className="font-bold text-emerald-300">+{trial.xpReward} XP</span>
                  </div>
                  <div className="font-display text-xs font-bold text-white leading-snug">
                    {tr(trial.titlePl, trial.titleEn)}
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {tr(trial.objectivePl, trial.objectiveEn)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="font-mono-tabular text-[10px] font-bold uppercase">
                    {unlocked ? (
                      <span className="text-emerald-300">{tr('✓ LICENCJA AKTYWNA', '✓ LICENSE EARNED')}</span>
                    ) : (
                      <span className="text-slate-400">{tr('○ DO ZDANIA', '○ NOT EARNED')}</span>
                    )}
                  </span>
                  <button
                    type="button"
                    data-testid={`hub-launch-license-${trial.id}`}
                    onClick={() =>
                      onLaunchWithPreset({
                        moduleId: trial.moduleId,
                        lineId: trial.lineId,
                        vehicleId: trial.vehicleId,
                        quickDrive: true,
                        academyTrialId: trial.id,
                      })
                    }
                    className="cursor-pointer rounded-md border border-sky-400/60 bg-sky-500/20 hover:bg-sky-500/35 px-2 py-1 font-mono-tabular text-[10px] font-extrabold text-sky-200 uppercase transition"
                  >
                    {tr('Zdawaj →', 'Exam →')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Daily Mixed Duty (3 Shared Daily Contracts) */}
      <div
        data-testid="daily-multimodal-contracts-board"
        className="rounded-2xl border border-amber-400/45 bg-[#0a101d] p-5 shadow-xl space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.2em] text-[#f5c71a]">
              {tr(
                `CODZIENNA SŁUŻBA MIESZANA (EUROPE/WARSAW: ${profile.dailyContractsState.dateKeyWarsaw})`,
                `DAILY MIXED DUTY (EUROPE/WARSAW: ${profile.dailyContractsState.dateKeyWarsaw})`,
              )}
            </p>
            <h4 className="font-display text-base sm:text-lg font-bold text-white">
              {tr(
                '3 Kontrakty Dnia (Metro + Tramwaje + Autobusy) · Bonus 3/3: +500 WTP XP',
                '3 Daily Contracts (Metro + Trams + Buses) · 3/3 Completion Bonus: +500 WTP XP',
              )}
            </h4>
          </div>
          <div className="flex items-center gap-3 font-mono-tabular text-xs">
            <span className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-1 font-bold text-amber-300">
              {tr('Postęp dnia:', 'Daily Progress:')} {completedCount} / 3
            </span>
            <span className="rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-3 py-1 font-bold text-emerald-300">
              {tr('Seria dni:', 'Daily Streak:')} {profile.dailyContractsState.multimodalStreakDays}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {dailyContracts.map((contract) => {
            const done = profile.dailyContractsState.completedModules.includes(contract.moduleId);
            return (
              <div
                key={contract.id}
                data-testid={`daily-contract-${contract.moduleId}`}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                  done
                    ? 'border-emerald-400/70 bg-emerald-950/30'
                    : 'border-slate-800 bg-slate-900/90'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between font-mono-tabular text-[11px]">
                    <span className="rounded bg-[#f5c71a] px-2 py-0.5 font-extrabold text-slate-950 uppercase">
                      {contract.moduleId} · {contract.lineId}
                    </span>
                    <span className="font-bold text-emerald-300">+{contract.rewardXp} XP</span>
                  </div>
                  <h5 className="font-display text-sm font-bold text-white">
                    {tr(contract.titlePl, contract.titleEn)}
                  </h5>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {tr(contract.goalPl, contract.goalEn)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid={`launch-daily-contract-${contract.moduleId}`}
                    onClick={() =>
                      onLaunchWithPreset({
                        moduleId: contract.moduleId,
                        lineId: contract.lineId,
                        quickDrive: true,
                      })
                    }
                    className="flex-1 cursor-pointer rounded-lg bg-[#f5c71a] px-3 py-2 font-display text-xs font-extrabold uppercase text-slate-950 hover:bg-amber-300"
                  >
                    {tr('▶ Uruchom zlecenie', '▶ Launch Contract')}
                  </button>
                  {!done && (
                    <button
                      type="button"
                      data-testid={`claim-daily-contract-${contract.moduleId}`}
                      onClick={() => {
                        const updated = defaultHubSaveManager.completeDailyContractModule(contract.moduleId);
                        onProfileChange(updated);
                      }}
                      className="cursor-pointer rounded-lg border border-emerald-500/60 bg-emerald-950/50 px-2.5 py-2 font-mono-tabular text-[11px] font-bold text-emerald-300 hover:bg-emerald-900/70"
                    >
                      {tr('Zaliczone ✓', 'Complete ✓')}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Firebase Cloud Profile Sync & Shared WTP Warsaw Leaderboard */}
      <div
        data-testid="hub-firebase-leaderboard-panel"
        className="rounded-2xl border border-emerald-500/35 bg-[#090e1a] p-5 shadow-xl space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
              {tr('BAZA DANYCH FIREBASE FIRESTORE · SYNCHRONIZACJA KARIERY', 'FIREBASE FIRESTORE DATABASE · CLOUD CAREER SYNC')}
            </p>
            <h4 className="font-display text-base sm:text-lg font-bold text-white">
              {tr('Tablica Wyników Kierowców WTP Warszawa (Top 15)', 'WTP Warsaw Drivers Cloud Leaderboard (Top 15)')}
            </h4>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  data-testid="career-cloud-sync-btn"
                  onClick={() => void syncProfileNow(profile).then(() => refreshLeaderboard())}
                  disabled={syncStatus === 'syncing'}
                  className="cursor-pointer rounded-lg border border-emerald-400/60 bg-emerald-500/20 hover:bg-emerald-500/30 px-3 py-2 font-mono-tabular text-xs font-bold text-emerald-200 transition disabled:opacity-60"
                >
                  {syncStatus === 'syncing'
                    ? tr('Zapisywanie...', 'Syncing...')
                    : tr('Zapisz karierę w chmurze', 'Save Career to Cloud')}
                </button>
                <button
                  type="button"
                  data-testid="career-leaderboard-refresh-btn"
                  onClick={() => void refreshLeaderboard()}
                  disabled={boardLoading}
                  className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 hover:border-slate-500 px-3 py-2 font-mono-tabular text-xs font-bold text-slate-200 transition disabled:opacity-60"
                >
                  {boardLoading ? tr('Ładowanie...', 'Loading...') : tr('Odśwież ranking', 'Refresh')}
                </button>
              </>
            ) : (
              <button
                type="button"
                data-testid="career-firebase-signin-btn"
                onClick={() => void signInWithGoogle()}
                disabled={isSigningIn}
                className="cursor-pointer rounded-lg bg-[#f5c71a] hover:bg-amber-300 px-4 py-2 font-display text-xs font-extrabold uppercase text-slate-950 transition disabled:opacity-60"
              >
                {isSigningIn
                  ? tr('Logowanie Google...', 'Signing in...')
                  : tr('Zaloguj się przez Google', 'Sign in with Google')}
              </button>
            )}
          </div>
        </div>

        {authError && (
          <p className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
            {authError}
          </p>
        )}

        {!user ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4 text-xs text-slate-300 leading-relaxed">
            {tr(
              'Zaloguj się kontem Google, aby automatycznie zapisywać postęp kariery (XP Metro/Tramwaje/Autobusy, 7 licencji MZA/TW, odznaki i kontrakty) w bazie Firebase Firestore oraz rywalizować w publicznym rankingu kierowców WTP.',
              'Sign in with your Google account to automatically sync your WTP career progress (Metro/Tram/Bus XP, 7 MZA/TW licenses, badges, and daily contracts) to Firebase Firestore and join the shared WTP drivers leaderboard.',
            )}
          </div>
        ) : boardError ? (
          <p className="rounded-lg border border-amber-500/40 bg-amber-950/35 px-3 py-2 text-xs text-amber-200">
            {boardError}
          </p>
        ) : leaderboard.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4 text-xs text-slate-300">
            {boardLoading
              ? tr('Pobieranie rankingu z Firebase Firestore...', 'Fetching rankings from Firebase Firestore...')
              : tr(
                  'Brak wpisów w rankingu. Kliknij „Zapisz karierę w chmurze”, aby pojawić się na liście.',
                  'No entries yet. Click "Save Career to Cloud" to publish your operator card.',
                )}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/70">
            <table className="w-full text-left font-mono-tabular text-xs">
              <thead className="border-b border-slate-800 bg-slate-900/90 text-[10px] uppercase text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">#</th>
                  <th className="px-3 py-2.5">{tr('Kierowca / Motorniczy', 'Operator')}</th>
                  <th className="px-3 py-2.5">{tr('Licencje', 'Licenses')}</th>
                  <th className="px-3 py-2.5">{tr('Kursy', 'Runs')}</th>
                  <th className="px-3 py-2.5">{tr('Przebieg', 'Distance')}</th>
                  <th className="px-3 py-2.5 text-right">XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {leaderboard.map((row, idx) => {
                  const isMe = row.ownerId === user.uid;
                  return (
                    <tr
                      key={row.ownerId}
                      className={isMe ? 'bg-[#f5c71a]/10 text-white' : 'text-slate-200'}
                    >
                      <td className="px-3 py-2 font-bold text-[#f5c71a]">{idx + 1}</td>
                      <td className="px-3 py-2 font-sans font-semibold">
                        {row.driverName}
                        {row.isMasterDispatcherUnlocked ? ' ★' : ''}
                        {isMe ? ` (${tr('Ty', 'You')})` : ''}
                      </td>
                      <td className="px-3 py-2 text-sky-300">{row.licensesCount} / 7</td>
                      <td className="px-3 py-2">{row.completedCourses}</td>
                      <td className="px-3 py-2">{row.totalDistanceKm.toFixed(1)} km</td>
                      <td className="px-3 py-2 text-right font-bold text-emerald-300">
                        {row.totalXp.toLocaleString('pl-PL')} XP
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

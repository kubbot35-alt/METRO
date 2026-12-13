import { useState, type ReactNode } from 'react';
import { useI18n, type IHubSaveProfile, type ITransportModuleMetadata } from '../core';
import { isModuleLocked } from '../config/releaseConfig';

export interface IHubModuleCardProps {
  readonly metadata: ITransportModuleMetadata;
  readonly profile: IHubSaveProfile;
  readonly onLaunch: (quickDrive?: boolean) => void;
}

function ModuleVehicleGlyph({ id }: { readonly id: ITransportModuleMetadata['id'] }): ReactNode {
  if (id === 'metro') {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <rect x="4" y="4" width="16" height="14" rx="3" />
        <path d="M4 11h16M8.5 15h.01M15.5 15h.01M7 18l-2 3M17 18l2 3" />
      </svg>
    );
  }
  if (id === 'trams') {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <path d="M8 3h8M12 3v3" />
        <rect x="5" y="6" width="14" height="12" rx="2.5" />
        <path d="M5 12h14M9 15h.01M15 15h.01M8 18l-1.5 3M16 18l1.5 3" />
      </svg>
    );
  }
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <rect x="3" y="5" width="18" height="12" rx="2.5" />
      <path d="M3 11h18M7 17v2M17 17v2M7 14h.01M17 14h.01" />
    </svg>
  );
}

function ModuleLiveMetricsRow({
  id,
  profile,
}: {
  readonly id: ITransportModuleMetadata['id'];
  readonly profile: IHubSaveProfile;
}) {
  const { tr } = useI18n();
  if (id === 'metro') {
    const m = profile.metro;
    return (
      <dl className="grid grid-cols-3 gap-3 border-y border-slate-800/80 py-3">
        <div>
          <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">{tr('Dystans', 'Distance')}</dt>
          <dd className="mt-0.5 font-mono-tabular text-sm font-bold text-slate-100">{m.totalDistanceKm.toFixed(1)} km</dd>
        </div>
        <div>
          <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">{tr('Licencje', 'Licenses')}</dt>
          <dd className="mt-0.5 font-mono-tabular text-sm font-bold text-slate-100">{m.licensesCount} / 4</dd>
        </div>
        <div>
          <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">{tr('Seria dnia', 'Daily Streak')}</dt>
          <dd className="mt-0.5 font-mono-tabular text-sm font-bold text-[#f5c71a]">{m.dailyStreakDays} {tr('dni', 'd')}</dd>
        </div>
      </dl>
    );
  }
  const data = id === 'trams' ? profile.trams : profile.buses;
  const fleetLabel = id === 'trams' ? tr('Flota TW', 'TW Fleet') : tr('Flota MZA', 'MZA Fleet');
  const fleetCountValue =
    id === 'trams'
      ? `${Math.max(3, profile.trams.unlockedTrams.length)} / 3`
      : `${Math.max(3, profile.buses.unlockedBuses.length)} / 3`;
  const xpLabel = id === 'trams' ? tr('PD Tramwaje', 'Trams XP') : tr('PD Autobusy', 'Buses XP');
  return (
    <dl className="grid grid-cols-3 gap-3 border-y border-slate-800/80 py-3">
      <div>
        <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">{tr('Dystans', 'Distance')}</dt>
        <dd className="mt-0.5 font-mono-tabular text-sm font-bold text-slate-100">{data.totalDistanceKm.toFixed(1)} km</dd>
      </div>
      <div>
        <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">{fleetLabel}</dt>
        <dd className="mt-0.5 font-mono-tabular text-sm font-bold text-slate-100">{fleetCountValue}</dd>
      </div>
      <div>
        <dt className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">{xpLabel}</dt>
        <dd className="mt-0.5 font-mono-tabular text-sm font-bold text-[#f5c71a]">{data.xp} XP</dd>
      </div>
    </dl>
  );
}

export function HubModuleCard({ metadata, profile, onLaunch }: IHubModuleCardProps) {
  const { tr } = useI18n();
  const [lockedHintVisible, setLockedHintVisible] = useState(false);
  const isMetro = metadata.id === 'metro';
  const isTrams = metadata.id === 'trams';
  const isLocked = isModuleLocked(metadata.id);
  const statusColor = isLocked ? 'text-amber-400' : 'text-emerald-400';

  const primaryLabel = isLocked
    ? tr('🔒 WKRÓTCE (Kolejna aktualizacja)', '🔒 COMING SOON (Next update)')
    : isMetro
      ? tr('URUCHOM METRO', 'LAUNCH METRO')
      : isTrams
        ? tr('URUCHOM TRAMWAJE', 'LAUNCH TRAMS')
        : tr('URUCHOM AUTOBUSY', 'LAUNCH BUSES');

  const quickLabel = isMetro
    ? tr('SZYBKA JAZDA M1 (Škoda Varsovia)', 'QUICK DRIVE M1 (Škoda Varsovia)')
    : isTrams
      ? tr('SZYBKI WYJAZD · ZAJEZDNIA R-3 (Pesa Swing)', 'QUICK PULL-OUT · R-3 DEPOT (Pesa Swing)')
      : tr('SZYBKA JAZDA 175 (Solaris Urbino 18)', 'QUICK DRIVE 175 (Solaris Urbino 18)');

  const handleCardClick = () => {
    if (isLocked) {
      setLockedHintVisible(true);
      return;
    }
    onLaunch(false);
  };

  const handleQuickClick = () => {
    if (isLocked) {
      setLockedHintVisible(true);
      return;
    }
    onLaunch(true);
  };

  return (
    <article
      data-testid={`hub-card-${metadata.id}`}
      data-locked={isLocked ? 'true' : 'false'}
      className={`rounded-xl border p-5 flex flex-col justify-between gap-4 ${
        isLocked
          ? 'border-slate-800 bg-[#070b14]/80 opacity-70 cursor-not-allowed'
          : 'border-[#f5c71a]/45 bg-[#0b101b] hover:border-[#f5c71a]/90 hub-card-transition'
      }`}
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-11 w-11 rounded-lg border border-slate-700/80 bg-slate-900 flex items-center justify-center shrink-0"
              style={{ color: metadata.accentHex }}
            >
              <ModuleVehicleGlyph id={metadata.id} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-slate-400 truncate">
                {metadata.code} ·{' '}
                <span className={`font-bold ${statusColor}`}>
                  {isLocked
                    ? tr('WKRÓTCE · W KOLEJNEJ AKTUALIZACJI', 'COMING SOON · NEXT UPDATE')
                    : tr(metadata.statusLabelPl, metadata.statusLabelEn)}
                </span>
              </p>
              <h2 className="font-display text-xl font-bold text-slate-50 leading-tight truncate">
                {tr(metadata.titlePl, metadata.titleEn)}
              </h2>
            </div>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          {isLocked
            ? tr(
                'Moduł Autobusów MZA w trakcie prac optymalizacyjnych i testowych. Premiera w kolejnej aktualizacji WTP Warszawa.',
                'MZA Buses module is under intensive optimization and testing. Scheduled for the next WTP Warsaw update.',
              )
            : tr(metadata.subtitlePl, metadata.subtitleEn)}
        </p>

        <ModuleLiveMetricsRow id={metadata.id} profile={profile} />

        <p className="text-[11px] font-mono-tabular text-slate-400">
          {tr(metadata.routeSummaryPl, metadata.routeSummaryEn)}
        </p>
      </div>

      <div className="space-y-2 pt-1">
        <button
          type="button"
          data-testid={`hub-launch-${metadata.id}-btn`}
          disabled={isLocked}
          onClick={handleCardClick}
          className={`w-full py-2.5 px-4 rounded-lg font-display font-bold text-sm uppercase tracking-wide ${
            isLocked
              ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
              : 'bg-[#f5c71a] hover:bg-amber-300 active:bg-amber-400 text-slate-950 cursor-pointer hub-btn-transition'
          }`}
        >
          {primaryLabel}
        </button>
        {!isLocked && (
          <button
            type="button"
            data-testid={
              isMetro ? 'hub-quick-m1-btn' : isTrams ? 'hub-quick-trams-r3-btn' : 'hub-quick-bus-btn'
            }
            onClick={handleQuickClick}
            className="w-full py-2 px-4 rounded-lg border border-slate-700 bg-slate-900/90 hover:border-[#f5c71a]/70 hover:text-[#f5c71a] text-slate-200 font-mono-tabular font-bold text-xs uppercase tracking-wide cursor-pointer hub-btn-transition"
          >
            {quickLabel}
          </button>
        )}
        {isLocked && lockedHintVisible && (
          <p className="text-[11px] font-mono-tabular text-amber-300/90 text-center">
            {tr(
              'Autobusy MZA zostaną odblokowane w kolejnej aktualizacji WTP.',
              'MZA Buses will unlock in the next WTP update.',
            )}
          </p>
        )}
      </div>
    </article>
  );
}

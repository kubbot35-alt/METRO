import { useState } from 'react';
import { formatClockTime, formatDeviationTime } from '../domain/scheduleSystem';
import type { IScheduleSnapshot, PunctualityStatus } from '../domain/types';
import type { IWtpLiveSnapshot } from '../domain/wtp/wtpTypes';
import { useI18n } from '../i18n/LanguageContext';
import { WtpTransfersTabPanel } from './hud/WtpTransfersTabPanel';

interface IScheduleIndicatorProps {
  readonly schedule: IScheduleSnapshot;
  readonly stationName?: string;
  readonly lineId?: string;
  readonly wtpLive?: IWtpLiveSnapshot;
}

function getDeviationClasses(status: PunctualityStatus): string {
  if (status === 'heavy-delay') return 'bg-red-950/90 border-red-500/75 text-red-300';
  if (status === 'slight-delay') return 'bg-amber-950/90 border-amber-500/75 text-amber-300';
  return 'bg-emerald-950/90 border-emerald-500/70 text-emerald-300';
}

function ScheduleTimeRow({ label, value, valueClassName }: { readonly label: string; readonly value: string; readonly valueClassName: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">{label}</span>
      <span className={`font-mono-tabular ${valueClassName}`}>{value}</span>
    </div>
  );
}

export function ScheduleIndicator({ schedule, stationName, lineId, wtpLive }: IScheduleIndicatorProps) {
  const { tr } = useI18n();
  const [wtpOpen, setWtpOpen] = useState(false);
  const clockText = formatClockTime(schedule.currentClockSec);
  const arrivalText = formatClockTime(schedule.nextArrivalClockSec);
  const departureText = formatClockTime(schedule.nextDepartureClockSec ?? schedule.nextArrivalClockSec + 14);
  const deviationText = formatDeviationTime(schedule.deviationSec);
  const earlyCount = schedule.earlyDeparturesCount ?? 0;
  const ariaLabel = `${tr('Zegar', 'Clock')} ${clockText}, ${tr('rozkład', 'ETA')} ${arrivalText}, ${tr('odjazd', 'ETD')} ${departureText}, ${tr('odchyłka', 'delta')} ${deviationText}`;
  const wtpActive = Boolean(wtpLive?.enabled);
  return (
    <div data-testid="schedule-indicator" aria-label={ariaLabel} className="relative border-l border-slate-800 pl-3.5 flex flex-col gap-0.5 min-w-[160px]">
      {wtpOpen && stationName && (
        <div className="absolute bottom-full right-0 mb-2.5 z-40">
          <WtpTransfersTabPanel
            stationName={stationName}
            lineId={lineId ?? 'M1'}
            wtpLive={wtpLive}
            onClose={() => setWtpOpen(false)}
          />
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">{tr('Czas', 'Time')}</span>
        <div className="flex items-center gap-1.5">
          <span className="font-mono-tabular text-sm font-bold text-slate-100">{clockText}</span>
          {stationName && (
            <button
              type="button"
              data-testid="schedule-wtp-tab-btn"
              aria-pressed={wtpOpen}
              onClick={(e) => {
                e.currentTarget.blur();
                setWtpOpen((prev) => !prev);
              }}
              title={tr('Przesiadki naziemne WTP', 'WTP Surface Transfers')}
              className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-tabular font-bold transition-colors cursor-pointer ${
                wtpOpen
                  ? 'border-sky-300 bg-sky-400 text-slate-950'
                  : wtpActive
                    ? 'border-sky-500/70 bg-sky-950/85 text-sky-200 hover:border-sky-300'
                    : 'border-slate-700 bg-slate-900/90 text-slate-300 hover:border-sky-400/70'
              }`}
            >
              WTP
            </button>
          )}
        </div>
      </div>
      <ScheduleTimeRow label={tr('Przyjazd', 'Arrival')} value={arrivalText} valueClassName="text-xs font-semibold text-amber-200" />
      <ScheduleTimeRow label={tr('Odjazd', 'Departure')} value={departureText} valueClassName="text-xs font-semibold text-sky-200" />
      <div className={`mt-0.5 px-2 py-0.5 rounded border text-xs font-mono-tabular font-bold flex items-center justify-between ${getDeviationClasses(schedule.status)}`}>
        <span className="text-[10px] uppercase tracking-wider opacity-85">
          {earlyCount > 0 ? tr(`Przedcz. (${earlyCount})`, `Early (${earlyCount})`) : tr('Rozkład', 'Timetable')}
        </span>
        <span>{deviationText}</span>
      </div>
    </div>
  );
}

import { TECHNICAL_SERVICE_XP_COST, type ITrainMaintenanceRecord } from '../../domain/fleetMaintenanceTypes';
import type { GameModeId } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface IFleetMaintenanceCardProps {
  readonly record: ITrainMaintenanceRecord;
  readonly driverXp: number;
  readonly selectedGameMode: GameModeId;
  readonly onPerformService: () => void;
}

function healthBarColor(pct: number): string {
  if (pct >= 70) return 'bg-emerald-400';
  if (pct >= 35) return 'bg-amber-400';
  return 'bg-rose-500';
}

function HealthMeterRow({ label, pct, warnText }: { readonly label: string; readonly pct: number; readonly warnText?: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[10.5px] font-mono-tabular">
        <span className="text-slate-300">{label}</span>
        <span className={clamped < 35 ? 'text-rose-400 font-bold' : clamped < 70 ? 'text-amber-300 font-bold' : 'text-emerald-300 font-bold'}>
          {clamped}%
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-300 ${healthBarColor(clamped)}`} style={{ width: `${clamped}%` }} />
      </div>
      {warnText && <p className="text-[9.5px] text-amber-300/90 leading-tight">{warnText}</p>}
    </div>
  );
}

export function FleetMaintenanceCard({ record, driverXp, selectedGameMode, onPerformService }: IFleetMaintenanceCardProps) {
  const { tr } = useI18n();
  const isSandbox = selectedGameMode === 'sandbox';
  const wheelPct = record.wheelConditionPct ?? 100;
  const needsService =
    record.brakesPct < 99.5 ||
    record.tractionPct < 99.5 ||
    record.cleanlinessPct < 99.5 ||
    wheelPct < 99.5;
  const canAfford = isSandbox || driverXp >= TECHNICAL_SERVICE_XP_COST;
  const disabled = !needsService || !canAfford;
  const costLabel = isSandbox ? tr('WOLNA JAZDA · GRATIS', 'SANDBOX · FREE') : `${TECHNICAL_SERVICE_XP_COST} XP`;
  return (
    <div data-testid="fleet-maintenance-card" className="rounded-lg border border-slate-800 bg-[#070b12]/88 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-[#f5c71a] font-bold">
          {tr('Przebieg i serwis STP Kabaty / Karolin', 'STP Kabaty / Karolin Mileage & Service')}
        </span>
        <span data-testid="fleet-odometer-value" className="text-[11px] font-mono-tabular font-bold px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300">
          {record.mileageKm.toFixed(1)} km
        </span>
      </div>
      <div className="space-y-2">
        <HealthMeterRow
          label={tr('Klocki i tarcze hamulcowe', 'Brake Pads & Discs')}
          pct={record.brakesPct}
          warnText={record.brakesPct < 35 ? tr('Zużyte hamulce: dłuższa droga hamowania i pisk przy W4', 'Worn brakes: longer stopping distance & squeal near W4') : undefined}
        />
        <HealthMeterRow
          label={tr('Napęd i falowniki', 'Traction & Inverters')}
          pct={record.tractionPct}
          warnText={record.tractionPct < 40 ? tr('Podwyższone ryzyko usterki TCMS w trasie', 'Elevated in-service TCMS fault probability') : undefined}
        />
        <HealthMeterRow
          label={tr('Stan obręczy kół (Tokarka Podtorowa)', 'Wheel Rim Condition (Underfloor Lathe)')}
          pct={wheelPct}
          warnText={wheelPct < 85 ? tr('Płaskie miejsca po poślizgu („tuk-tuk-tuk”) — przetocz na tokarce podtorowej (-94 m)', 'Wheel flats after slide ("tuk-tuk-tuk") — reprofile on underfloor wheel lathe (-94 m)') : undefined}
        />
        <HealthMeterRow
          label={tr('Czystość nadwozia (Myjnia 3D)', 'Exterior Cleanliness (3D Train Wash)')}
          pct={record.cleanlinessPct}
          warnText={record.cleanlinessPct < 88 ? tr('Przejazd przez myjnię 3D (2–5 km/h) przywraca 100%', 'Passing 3D Wash Bay (2–5 km/h) restores 100% cleanliness') : undefined}
        />
      </div>
      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
        <span className="text-[10px] font-mono-tabular text-slate-400">
          {tr(`Przeglądy: ${record.servicesCompleted}`, `Services: ${record.servicesCompleted}`)}
        </span>
        <button
          type="button"
          data-testid="perform-fleet-service-btn"
          disabled={disabled}
          onClick={onPerformService}
          className={`px-2.5 py-1.5 rounded-md text-[10.5px] font-display font-bold transition-colors ${
            disabled
              ? 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed'
              : 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/70 text-emerald-200 cursor-pointer'
          }`}
        >
          {needsService
            ? `${tr('Przegląd Techniczny', 'Technical Service')} (${costLabel})`
            : tr('Stan idealny (100%)', 'Mint Condition (100%)')}
        </button>
      </div>
    </div>
  );
}

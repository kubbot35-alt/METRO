import type { IPneumaticState } from '../../domain/pneumaticBrakeSystem';
import { useI18n } from '../../i18n/LanguageContext';

export interface ITcmsPneumaticsStripProps {
  readonly pneumatics?: IPneumaticState;
}

export function TcmsPneumaticsStrip({ pneumatics }: ITcmsPneumaticsStripProps) {
  const { tr } = useI18n();
  if (!pneumatics) return null;

  const resOk = pneumatics.mainReservoirBar >= 7.0;
  const pipeOk = pneumatics.brakePipeBar >= 4.4;
  const compKindLabel =
    pneumatics.compressorType === 'piston'
      ? tr('TŁOKOWA', 'PISTON')
      : tr('ŚRUBOWA', 'SCREW');

  return (
    <div
      data-testid="tcms-pneumatics-strip"
      className={`rounded border p-2.5 space-y-2 font-mono-tabular ${
        pneumatics.springBrakeLocked
          ? 'border-rose-500 bg-rose-950/75'
          : 'border-cyan-500/40 bg-[#0b1320]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10.5px] font-bold uppercase tracking-wider text-cyan-300">
          {tr('PNEUMATYKA 3-OBWODOWA · UKŁAD POWIETRZNY', '3-CIRCUIT PNEUMATICS · AIR BRAKE SYSTEM')}
        </span>
        <div className="flex items-center gap-2 text-[10px]">
          <span
            data-testid="tcms-compressor-status"
            className={`px-2 py-0.5 rounded font-bold border ${
              !pneumatics.mcbCompressorOn
                ? 'border-rose-500 bg-rose-950 text-rose-200'
                : pneumatics.compressorActive
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-emerald-500/50 bg-emerald-950/60 text-emerald-300'
            }`}
          >
            {!pneumatics.mcbCompressorOn
              ? tr('SPRĘŻARKA: MCB-3 WYŁ.', 'COMPRESSOR: MCB-3 OFF')
              : pneumatics.compressorActive
                ? tr(`SPRĘŻARKA ${compKindLabel}: PRACA (${Math.round(pneumatics.compressorCurrentA)} A)`, `COMPRESSOR ${compKindLabel}: RUNNING (${Math.round(pneumatics.compressorCurrentA)} A)`)
                : tr(`SPRĘŻARKA ${compKindLabel}: CZUWANIE`, `COMPRESSOR ${compKindLabel}: STANDBY`)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        <div className={`rounded border px-2.5 py-1.5 ${resOk ? 'border-slate-700 bg-slate-900/80' : 'border-rose-500 bg-rose-950/70'}`}>
          <span className="block text-[9.5px] uppercase text-slate-400">
            {tr('1. Zbiornik Główny (8.0–10.0 bar)', '1. Main Reservoir (8.0–10.0 bar)')}
          </span>
          <span data-testid="tcms-main-reservoir-bar" className={`text-sm font-bold ${resOk ? 'text-emerald-300' : 'text-rose-300'}`}>
            {pneumatics.mainReservoirBar.toFixed(1)} bar
          </span>
        </div>
        <div className={`rounded border px-2.5 py-1.5 ${pipeOk ? 'border-slate-700 bg-slate-900/80' : 'border-amber-500 bg-amber-950/70'}`}>
          <span className="block text-[9.5px] uppercase text-slate-400">
            {tr('2. Przewód Główny (0.0–5.0 bar)', '2. Brake Pipe (0.0–5.0 bar)')}
          </span>
          <span data-testid="tcms-brake-pipe-bar" className={`text-sm font-bold ${pipeOk ? 'text-cyan-300' : 'text-amber-300'}`}>
            {pneumatics.brakePipeBar.toFixed(1)} bar
          </span>
        </div>
        <div className="rounded border border-slate-700 bg-slate-900/80 px-2.5 py-1.5">
          <span className="block text-[9.5px] uppercase text-slate-400">
            {tr('3. Cylindry Hamulcowe (0.0–3.8 bar)', '3. Brake Cylinders (0.0–3.8 bar)')}
          </span>
          <span data-testid="tcms-brake-cyl-bar" className="text-sm font-bold text-amber-200">
            {pneumatics.brakeCylinderBar.toFixed(1)} bar
          </span>
        </div>
      </div>

      {pneumatics.springBrakeLocked && (
        <div
          data-testid="tcms-spring-brake-lock-banner"
          className="rounded border border-rose-400 bg-rose-600/30 px-2.5 py-1.5 text-[11px] font-bold text-rose-100"
        >
          {tr(
            '⚠ HAMULEC POSTOJOWY SPRĘŻYNOWY ZABLOKOWANY (< 5.5 bar) — Załącz bezpiecznik MCB-3 [7] i nabij Zbiornik Główny ≥ 7.0 bar!',
            '⚠ FAIL-SAFE SPRING PARKING BRAKE LOCKED (< 5.5 bar) — Enable breaker MCB-3 [7] and recharge Main Reservoir ≥ 7.0 bar!',
          )}
        </div>
      )}
    </div>
  );
}

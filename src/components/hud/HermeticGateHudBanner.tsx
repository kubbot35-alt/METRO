import type { IHermeticGatesSnapshot } from '../../domain/hermeticGatesSystem';
import { useI18n } from '../../i18n/LanguageContext';

interface IHermeticGateHudBannerProps {
  readonly hermeticGates: IHermeticGatesSnapshot | undefined;
  readonly isNightService: boolean;
  readonly onTriggerGateTest: () => void;
}

export function HermeticGateHudBanner({
  hermeticGates,
  isNightService,
  onTriggerGateTest,
}: IHermeticGateHudBannerProps) {
  const { tr } = useI18n();
  if (!hermeticGates || !hermeticGates.equippedOnLine) {
    return null;
  }

  const testingNow = hermeticGates.testActive;
  const showBanner = testingNow || hermeticGates.clearanceWarning || (isNightService && hermeticGates.gates.length > 0);
  if (!showBanner) {
    return null;
  }

  const closurePct = Math.round(hermeticGates.activeClosure01 * 100);
  const activeLabel = testingNow
    ? tr(hermeticGates.activeGateLabelPl, hermeticGates.activeGateLabelEn)
    : tr('Odcinek Kabaty – Politechnika', 'Kabaty – Politechnika Corridor');
  const phaseLabel =
    hermeticGates.activePhase === 'closing'
      ? tr('ZAMYKANIE HYDRAULICZNE', 'HYDRAULIC CLOSING')
      : hermeticGates.activePhase === 'closed'
        ? tr('ZAMKNIĘTE · PRÓBA SZCZELNOŚCI', 'CLOSED · SEAL CHECK')
        : hermeticGates.activePhase === 'opening'
          ? tr('OTWIERANIE SKRZYDEŁ', 'OPENING LEAVES')
          : tr('OTWARTE (PRZEJAZD WOLNY)', 'OPEN (CLEAR)');

  return (
    <div
      data-testid="hermetic-gate-hud-banner"
      className={`fixed top-[148px] right-3 z-20 pointer-events-auto max-w-[330px] rounded-md border px-3 py-2 shadow-xl font-mono-tabular space-y-1.5 ${
        hermeticGates.clearanceWarning
          ? 'border-rose-400 bg-rose-950/95 text-rose-50'
          : testingNow
            ? 'border-amber-400 bg-[#1a1207]/95 text-amber-50'
            : 'border-slate-600/80 bg-[#0d131f]/92 text-slate-100'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
          {tr('WROTA HERMETYCZNE M1 (OC)', 'M1 HERMETIC BLAST GATES')}
        </span>
        {testingNow && (
          <span className="text-[10px] font-bold text-slate-200">{closurePct}%</span>
        )}
      </div>

      <div className="text-[10px] text-slate-300 truncate">{activeLabel}</div>

      <div className="text-[10.5px] font-bold">
        {hermeticGates.clearanceWarning
          ? tr('UWAGA! ZAMKNIĘTE WROTA NA TORZE — ZATRZYMAJ SKŁAD!', 'WARNING! CLOSED GATE AHEAD — STOP TRAIN!')
          : phaseLabel}
      </div>

      {isNightService && !testingNow && (
        <button
          type="button"
          data-testid="hud-hermetic-gate-test-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onTriggerGateTest();
          }}
          className="w-full px-2.5 py-1 rounded border border-amber-400/70 bg-amber-950/80 hover:bg-amber-900/80 text-amber-200 text-[10.5px] font-bold cursor-pointer transition-colors"
        >
          {tr('URUCHOM TEST WRÓT HERMETYCZNYCH M1', 'TRIGGER M1 HERMETIC GATE TEST')}
        </button>
      )}
    </div>
  );
}

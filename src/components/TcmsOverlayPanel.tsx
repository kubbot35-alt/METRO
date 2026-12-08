import type { IPassengerLoadState } from '../domain/passengerLoadPhysics';
import type { ITcmsCarDiagnostic, ITcmsState } from '../domain/tcmsSystem';
import type { ISimulationSnapshot, TrainVisualTheme } from '../domain/types';
import { useI18n } from '../i18n/LanguageContext';
import { TcmsAdhesionAndNightStrip } from './TcmsAdhesionAndNightStrip';
import { TcmsEmergencyBrakeSection } from './TcmsEmergencyBrakeSection';
import { TcmsWsBreakerStrip } from './TcmsWsBreakerStrip';

interface ITcmsOverlayPanelProps {
  readonly snapshot: ISimulationSnapshot;
  readonly onResolveFault: (action: 'reset' | 'isolate') => void;
  readonly onResetPassengerBrake?: () => void;
  readonly onToggleNightGrinder?: () => void;
  readonly onCloseWsBreaker?: () => void;
  readonly onSimulateFault: () => void;
  readonly onClose: () => void;
}

function getPanelThemeClasses(theme: TrainVisualTheme): {
  readonly shell: string;
  readonly headerBadge: string;
  readonly cardBg: string;
} {
  if (theme === 'retro') {
    return {
      shell: 'bg-[#121c18] border-2 border-[#5c7c6f] text-amber-100',
      headerBadge: 'bg-[#21332c] border-[#6b8e7f] text-amber-300',
      cardBg: 'bg-[#182621] border-[#496358]',
    };
  }
  if (theme === 'varsovia') {
    return {
      shell: 'bg-[#080e18] border-2 border-cyan-500/60 text-slate-100',
      headerBadge: 'bg-cyan-950/90 border-cyan-400/60 text-cyan-200',
      cardBg: 'bg-[#0d1624] border-cyan-500/30',
    };
  }
  return {
    shell: 'bg-[#0b1018] border-2 border-slate-600 text-slate-100',
    headerBadge: 'bg-slate-800 border-slate-600 text-amber-300',
    cardBg: 'bg-[#111824] border-slate-700',
  };
}

function getDoorBadgeSpec(
  doorStatus: ITcmsCarDiagnostic['doorStatus'],
  photocellBlocked: boolean,
  tr: (pl: string, en: string) => string,
) {
  if (doorStatus === 'fault') {
    return {
      dot: 'bg-rose-500',
      badge: 'bg-rose-950 border-rose-500 text-rose-200',
      label: photocellBlocked ? tr('FOTOKOMÓRKA', 'PHOTOCELL') : tr('AWARIA', 'FAULT'),
    };
  }
  if (doorStatus === 'open') {
    return { dot: 'bg-amber-400', badge: 'bg-amber-950 border-amber-400 text-amber-200', label: tr('OTWARTE', 'OPEN') };
  }
  return { dot: 'bg-emerald-400', badge: 'bg-emerald-950/80 border-emerald-500/60 text-emerald-200', label: tr('ZAMKNIĘTE', 'CLOSED') };
}

function TcmsTopTelemetryGauges({ tcms, load, theme }: { readonly tcms: ITcmsState; readonly load: IPassengerLoadState; readonly theme: TrainVisualTheme }) {
  const { tr } = useI18n();
  const isRetro = theme === 'retro';
  const vOk = tcms.lineVoltageV >= 600;
  const pOk = tcms.mainPipePressureBar >= 4.4;
  const tOk = tcms.meanInverterTempC < 78;
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      <div className={`rounded border p-2.5 ${vOk ? 'bg-[#0f1722] border-slate-700' : 'bg-rose-950/90 border-rose-500'}`}>
        <div className="text-[10px] font-mono-tabular uppercase text-slate-400">{isRetro ? tr('WOLTOMIERZ 3. SZYNY', '3RD RAIL VOLTMETER') : tr('NAPIĘCIE 3. SZYNY', '3RD RAIL VOLTAGE')}</div>
        <div data-testid="tcms-voltage-value" className={`text-lg font-mono-tabular font-bold mt-0.5 ${vOk ? 'text-emerald-300' : 'text-rose-300'}`}>{tcms.lineVoltageV} V DC</div>
      </div>
      <div className={`rounded border p-2.5 ${pOk ? 'bg-[#0f1722] border-slate-700' : 'bg-amber-950/90 border-amber-500'}`}>
        <div className="text-[10px] font-mono-tabular uppercase text-slate-400">{isRetro ? tr('MANOMETR PRZEWODU', 'BRAKE PIPE GAUGE') : tr('CIŚNIENIE HAMULCA', 'BRAKE PRESSURE')}</div>
        <div data-testid="tcms-pressure-value" className={`text-lg font-mono-tabular font-bold mt-0.5 ${pOk ? 'text-cyan-300' : 'text-amber-300'}`}>{tcms.mainPipePressureBar.toFixed(1)} bar</div>
      </div>
      <div className={`rounded border p-2.5 ${tOk ? 'bg-[#0f1722] border-slate-700' : 'bg-rose-950/90 border-rose-500'}`}>
        <div className="text-[10px] font-mono-tabular uppercase text-slate-400">{isRetro ? tr('TEMP. OPORNIKÓW / SILN.', 'MOTOR / RESISTOR TEMP') : tr('TEMP. FALOWNIKA IGBT', 'IGBT INVERTER TEMP')}</div>
        <div data-testid="tcms-temp-value" className={`text-lg font-mono-tabular font-bold mt-0.5 ${tOk ? 'text-amber-200' : 'text-rose-300'}`}>{tcms.meanInverterTempC} °C</div>
      </div>
      <div className={`rounded border p-2.5 ${load.heavyLoadActive ? 'bg-amber-950/75 border-amber-500' : 'bg-[#0f1722] border-slate-700'}`}>
        <div className="text-[10px] font-mono-tabular uppercase text-slate-400">{tr('MASA · ZAPEŁNIENIE', 'CONSIST MASS · LOAD')}</div>
        <div data-testid="tcms-mass-value" className={`text-lg font-mono-tabular font-bold mt-0.5 ${load.heavyLoadActive ? 'text-amber-300' : 'text-cyan-200'}`}>{Math.round(load.massTonnes)} t ({Math.round(load.occupancyPercent)}%)</div>
      </div>
    </div>
  );
}

function TcmsCarCard({
  car, lineVoltageV, photocellBlocked, cardBg,
}: { readonly car: ITcmsCarDiagnostic; readonly lineVoltageV: number; readonly photocellBlocked: boolean; readonly cardBg: string }) {
  const { tr } = useI18n();
  const door = getDoorBadgeSpec(car.doorStatus, photocellBlocked, tr);
  const borderCls = car.faultActive ? 'border-2 border-rose-500 bg-rose-950/60' : `border ${cardBg}`;
  return (
    <div data-testid={`tcms-car-${car.carNumber}`} className={`rounded p-2 flex flex-col justify-between gap-1.5 ${borderCls}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-mono-tabular font-bold text-slate-200">
          {tr(`WAGON #${car.carNumber}`, `CAR #${car.carNumber}`)}
        </span>
        <span className="text-[10px] font-mono-tabular text-slate-400">
          {car.isMotorCar ? tr('SILNIKOWY', 'MOTOR') : tr('KABINA', 'CAB')}
        </span>
      </div>
      <div className={`px-1.5 py-0.5 rounded border text-[10px] font-mono-tabular font-bold flex items-center justify-between ${door.badge}`}>
        <span>{tr('DRZWI', 'DOORS')}: {door.label}</span>
        <span className={`w-2 h-2 rounded-full ${door.dot}`} />
      </div>
      <div className="text-[10px] font-mono-tabular text-slate-300 space-y-0.5 pt-1 border-t border-slate-800">
        <div className="flex justify-between">
          <span className="text-slate-400">U:</span>
          <span className={lineVoltageV > 0 ? 'text-emerald-300 font-bold' : 'text-rose-400 font-bold'}>{lineVoltageV}V</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">P:</span>
          <span className="text-cyan-300">{car.brakeCylinderBar.toFixed(1)} bar</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">T:</span>
          <span className={car.inverterTempC < 80 ? 'text-slate-200' : 'text-rose-300 font-bold'}>{car.inverterTempC}°C</span>
        </div>
      </div>
    </div>
  );
}

function TcmsFaultActionSection({
  tcms,
  onResolveFault,
  onSimulateFault,
}: {
  readonly tcms: ITcmsState;
  readonly onResolveFault: (action: 'reset' | 'isolate') => void;
  readonly onSimulateFault: () => void;
}) {
  const { tr } = useI18n();
  const hasFault = tcms.activeFault !== 'none';
  return (
    <div data-testid="tcms-fault-status" className={`rounded border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${hasFault ? 'bg-rose-950/80 border-rose-500' : 'bg-[#0e1622] border-emerald-500/40'}`}>
      <div className="space-y-0.5">
        <div className="flex items-center gap-2">
          <span className={`px-2 py-0.5 rounded text-[10px] font-mono-tabular font-bold uppercase ${hasFault ? 'bg-rose-600 text-white' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'}`}>
            {hasFault ? tr('AKTYWNA USTERKA', 'ACTIVE FAULT') : tr('SYSTEMY W NORMIE', 'ALL SYSTEMS NOMINAL')}
          </span>
          <span className="text-[11px] font-mono-tabular text-slate-400">
            {tr(`Naprawione usterki: ${tcms.resolvedFaultsCount}`, `Resolved faults: ${tcms.resolvedFaultsCount}`)}
          </span>
        </div>
        <div className="text-xs font-bold text-slate-100">
          {tr(tcms.faultTitlePl, tcms.faultTitleEn)}
        </div>
        <p className={`text-[11px] ${hasFault ? 'text-rose-200' : 'text-slate-400'}`}>{tr(tcms.faultHintPl, tcms.faultHintEn)}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button type="button" data-testid="tcms-reset-btn" disabled={!hasFault} onClick={() => onResolveFault('reset')} className={`px-3 py-1.5 rounded border text-xs font-mono-tabular font-bold transition-colors ${hasFault ? 'bg-amber-500 hover:bg-amber-400 border-amber-300 text-slate-950 cursor-pointer' : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'}`}>
          {tr('RESET SYSTEMU (+150 pkt)', 'SYSTEM RESET (+150 pts)')}
        </button>
        <button type="button" data-testid="tcms-isolate-btn" disabled={!hasFault} onClick={() => onResolveFault('isolate')} className={`px-3 py-1.5 rounded border text-xs font-mono-tabular font-bold transition-colors ${hasFault ? 'bg-cyan-500 hover:bg-cyan-400 border-cyan-300 text-slate-950 cursor-pointer' : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'}`}>
          {tr('IZOLUJ USTERKĘ (+150 pkt)', 'ISOLATE FAULT (+150 pts)')}
        </button>
        {!hasFault && (
          <button type="button" data-testid="tcms-simulate-fault-btn" onClick={onSimulateFault} className="px-2.5 py-1.5 rounded border border-amber-500/60 bg-amber-950/70 hover:bg-amber-900/80 text-amber-200 text-[11px] font-mono-tabular font-semibold cursor-pointer">
            {tr('TEST USTERKI', 'SIMULATE FAULT')}
          </button>
        )}
      </div>
    </div>
  );
}

function TcmsHomologationTelemetryStrip({ snapshot }: { readonly snapshot: ISimulationSnapshot }) {
  const { tr } = useI18n();
  const h = snapshot.homologationTest;
  if (!h || !h.active) return null;
  return (
    <div data-testid="tcms-homologation-strip" className="rounded border-2 border-amber-400/75 bg-[#191408] p-2.5 space-y-1.5 font-mono-tabular">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
          {tr(`TELEMETRIA HOMOLOGACYJNA · ${h.certificateCode}`, `HOMOLOGATION TELEMETRY · ${h.certificateCode}`)}
        </span>
        <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-bold">
          {tr(`ETAP ${h.stageIndex}/3 · ${h.stage.toUpperCase()}`, `STAGE ${h.stageIndex}/3 · ${h.stage.toUpperCase()}`)}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
        <div className={`p-1.5 rounded border ${h.stage1Done ? 'bg-emerald-950/70 border-emerald-500/70 text-emerald-200' : 'bg-slate-900/90 border-slate-700 text-slate-200'}`}>
          <div className="font-bold">{tr('1. Rozpęd 0 → 80 km/h', '1. Sprint 0 → 80 km/h')} {h.stage1Done ? '✓' : ''}</div>
          <div>{h.accel0To80Sec > 0 ? `${h.accel0To80Sec} s` : '-- s'} · {h.peakStartCurrentA} A</div>
        </div>
        <div className={`p-1.5 rounded border ${h.stage2Done ? 'bg-emerald-950/70 border-emerald-500/70 text-emerald-200' : 'bg-slate-900/90 border-slate-700 text-slate-200'}`}>
          <div className="font-bold">{tr('2. Hamowanie 80 → 0 km/h', '2. Braking 80 → 0 km/h')} {h.stage2Done ? '✓' : ''}</div>
          <div>{h.brakingDistanceM > 0 ? `${h.brakingDistanceM} m` : '-- m'} · {h.meanDecelMs2 > 0 ? h.meanDecelMs2 : '--'} m/s²</div>
        </div>
        <div className={`p-1.5 rounded border ${h.stage3Done ? 'bg-emerald-950/70 border-emerald-500/70 text-emerald-200' : 'bg-slate-900/90 border-slate-700 text-slate-200'}`}>
          <div className="font-bold">{tr('3. Strefa 750V & Tarcze', '3. 750V Zone & Discs')} {h.stage3Done ? '✓' : ''}</div>
          <div>{tr('Tarcze', 'Discs')}: {h.maxDiscTempC} °C · {h.deadZoneVerified ? '750V OK' : '750V TEST'}</div>
        </div>
      </div>
    </div>
  );
}

export function TcmsOverlayPanel({ snapshot, onResolveFault, onResetPassengerBrake, onToggleNightGrinder, onCloseWsBreaker, onSimulateFault, onClose }: ITcmsOverlayPanelProps) {
  const { tr } = useI18n();
  const theme = snapshot.trainModel.visual.theme;
  const styles = getPanelThemeClasses(theme);
  const systemLabel = theme === 'retro'
    ? tr('TABLICA DIAGNOSTYCZNA SERII 81 · 6 WAGONÓW', 'SERIA 81 DIAGNOSTIC SWITCHBOARD · 6 CARS')
    : theme === 'alstom'
      ? tr('TERMINAL DIAGNOSTYCZNY ALSTOM ONIX · 6 WAGONÓW', 'ALSTOM ONIX DIAGNOSTIC TERMINAL · 6 CARS')
      : theme === 'varsovia'
        ? tr('TERMINAL POKŁADOWY ŠKODA TCMS · 6 WAGONÓW', 'ŠKODA TCMS ON-BOARD TERMINAL · 6 CARS')
        : tr('KOMPUTER POKŁADOWY SIEMENS SIMIS / TCMS · 6 WAGONÓW', 'SIEMENS SIMIS / TCMS DIAGNOSTIC COMPUTER · 6 CARS');
  return (
    <div data-testid="tcms-overlay-panel" className="fixed inset-x-0 top-[74px] z-30 flex justify-center px-3 pointer-events-none">
      <div className={`pointer-events-auto w-full max-w-4xl rounded-md shadow-2xl p-3.5 space-y-2.5 ${styles.shell}`}>
        <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 pb-2">
          <div className="flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded border text-[11px] font-mono-tabular font-bold ${styles.headerBadge}`}>TCMS [T]</span>
            <h2 className="text-xs sm:text-sm font-display font-bold tracking-wide">{systemLabel}</h2>
          </div>
          <button type="button" data-testid="tcms-close-btn" onClick={onClose} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-mono-tabular font-bold text-slate-200 cursor-pointer">
            {tr('ZAMKNIJ [T / Esc]', 'CLOSE [T / Esc]')}
          </button>
        </div>
        <TcmsTopTelemetryGauges tcms={snapshot.tcms} load={snapshot.passengerLoad} theme={theme} />
        <TcmsHomologationTelemetryStrip snapshot={snapshot} />
        <TcmsWsBreakerStrip deadZone={snapshot.deadZone} onCloseWsBreaker={onCloseWsBreaker} />
        <TcmsAdhesionAndNightStrip tcms={snapshot.tcms} weather={snapshot.weather} nightInspection={snapshot.nightInspection} onToggleNightGrinder={onToggleNightGrinder} />
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
          {snapshot.tcms.cars.map((car) => (
            <TcmsCarCard key={car.carNumber} car={car} lineVoltageV={snapshot.tcms.lineVoltageV} photocellBlocked={Boolean(snapshot.tcms.photocellBlocked)} cardBg={styles.cardBg} />
          ))}
        </div>
        <TcmsEmergencyBrakeSection emergency={snapshot.emergencyProcedure} onResetBrakeLoop={onResetPassengerBrake} />
        <TcmsFaultActionSection tcms={snapshot.tcms} onResolveFault={onResolveFault} onSimulateFault={onSimulateFault} />
      </div>
    </div>
  );
}

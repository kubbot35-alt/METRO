import { useState } from 'react';
import type { IWtpConfig, IWtpLiveSnapshot } from '../../domain/wtp/wtpTypes';
import { useI18n } from '../../i18n/LanguageContext';
import { ToggleSwitchButton } from '../shared/ModalUiPrimitives';

export interface IWtpSettingsProps {
  readonly wtpConfig?: IWtpConfig;
  readonly wtpSnapshot?: IWtpLiveSnapshot;
  readonly wtpTesting?: boolean;
  readonly onUpdateWtpConfig?: (patch: Partial<IWtpConfig>) => void;
  readonly onTestWtpConnection?: () => Promise<void>;
}

function getStatusBadgeMeta(status: IWtpLiveSnapshot['status'], tr: (pl: string, en: string) => string) {
  if (status === 'online') {
    return {
      cls: 'border-emerald-400/75 bg-emerald-950/85 text-emerald-200',
      dotCls: 'bg-emerald-400',
      label: tr('ONLINE (WTP LIVE)', 'ONLINE (WTP LIVE)'),
    };
  }
  if (status === 'hybrid_cache') {
    return {
      cls: 'border-amber-400/75 bg-amber-950/85 text-amber-200',
      dotCls: 'bg-amber-400',
      label: tr('TRYB HYBRYDOWY (CACHE)', 'HYBRID MODE (CACHE)'),
    };
  }
  if (status === 'offline_fallback') {
    return {
      cls: 'border-sky-400/75 bg-sky-950/85 text-sky-200',
      dotCls: 'bg-sky-400',
      label: tr('OFFLINE FALLBACK (MODEL ROZKŁADOWY WTP)', 'OFFLINE FALLBACK (WTP SCHEDULE MODEL)'),
    };
  }
  return {
    cls: 'border-slate-700 bg-slate-900 text-slate-400',
    dotCls: 'bg-slate-500',
    label: tr('WYŁĄCZONA', 'DISABLED'),
  };
}

export function WtpLiveSettingsSection({
  wtpConfig,
  wtpSnapshot,
  wtpTesting = false,
  onUpdateWtpConfig,
  onTestWtpConnection,
}: IWtpSettingsProps) {
  const { tr } = useI18n();
  const [showKey, setShowKey] = useState(false);

  if (!wtpConfig || !wtpSnapshot || !onUpdateWtpConfig) return null;
  const badge = getStatusBadgeMeta(wtpSnapshot.status, tr);

  return (
    <section
      data-testid="settings-wtp-live-section"
      className="rounded-lg border border-sky-500/35 bg-[#08101c]/90 p-3.5 space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-sky-300 font-bold">
            {tr('WTP Live Sync · Otwarte Dane Warszawy', 'WTP Live Sync · Warsaw Open Data')}
          </h3>
          <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
            {tr(
              'Opcjonalna synchronizacja taktu M1/M2/M3, komunikatów i przesiadek z api.um.warszawa.pl (z automatycznym trybem Offline Fallback).',
              'Optional live M1/M2/M3 headways, disruption alerts & surface transfers via api.um.warszawa.pl (with automatic Offline Fallback).',
            )}
          </p>
        </div>
        <ToggleSwitchButton
          checked={wtpConfig.enabled}
          ariaLabel={tr('Synchronizacja WTP Live (Dane z Warszawy)', 'WTP Live Sync (Warsaw Data)')}
          testId="toggle-wtp-live-settings"
          onLabel={tr('WŁ.', 'ON')}
          offLabel={tr('WYŁ.', 'OFF')}
          onToggle={() => onUpdateWtpConfig({ enabled: !wtpConfig.enabled })}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-800 bg-[#050a12] px-2.5 py-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span
            data-testid="wtp-status-badge"
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10px] font-mono-tabular font-bold ${badge.cls}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${badge.dotCls}`} aria-hidden="true" />
            <span>{badge.label}</span>
          </span>
          <span data-testid="wtp-last-sync-label" className="text-[10.5px] font-mono-tabular text-slate-400">
            {tr('Synchronizacja:', 'Last sync:')} <strong className="text-slate-200">{wtpSnapshot.lastSyncLabel}</strong>
          </span>
        </div>
        {onTestWtpConnection && (
          <button
            type="button"
            data-testid="wtp-test-connection-btn"
            disabled={wtpTesting}
            onClick={() => void onTestWtpConnection()}
            className="px-2.5 py-1 rounded border border-sky-400/65 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-50 text-[10.5px] font-mono-tabular font-bold text-sky-200 cursor-pointer transition-colors"
          >
            {wtpTesting
              ? tr('Testowanie…', 'Testing…')
              : tr('Testuj połączenie', 'Test Connection')}
          </button>
        )}
      </div>

      {wtpConfig.enabled && (
        <div className="grid grid-cols-3 gap-1.5 text-center font-mono-tabular">
          {wtpSnapshot.lineStatuses.map((ls) => (
            <div key={ls.lineId} className="rounded border border-slate-800 bg-slate-900/75 px-2 py-1.5">
              <div className="text-[10px] font-bold text-slate-300">{ls.lineId} · {ls.headwayLabel}</div>
              <div className={`text-[9.5px] font-bold mt-0.5 ${ls.state === 'disrupted' ? 'text-rose-300' : ls.state === 'minor' ? 'text-amber-300' : 'text-emerald-300'}`}>
                {tr(ls.labelPl, ls.labelEn)}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-slate-800/80">
        <label className="block space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-200">
              {tr('Klucz API api.um.warszawa.pl (opcjonalny)', 'api.um.warszawa.pl API Key (optional)')}
            </span>
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="text-[10px] font-mono-tabular text-sky-300 hover:text-sky-200 cursor-pointer"
            >
              {showKey ? tr('Ukryj', 'Hide') : tr('Pokaż', 'Show')}
            </button>
          </div>
          <input
            type={showKey ? 'text' : 'password'}
            data-testid="wtp-api-key-input"
            value={wtpConfig.apiKey}
            onChange={(e) => onUpdateWtpConfig({ apiKey: e.target.value })}
            placeholder={tr('Wklej darmowy klucz API (zapis lokalny)…', 'Paste free API key (local only)…')}
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-md border border-slate-700 bg-slate-950/90 px-2.5 py-1.5 text-xs font-mono-tabular text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
          <p className="text-[10px] text-slate-400 leading-snug">
            {tr(
              'Darmowy klucz uzyskasz po rejestracji na api.um.warszawa.pl. Przechowywany wyłącznie w localStorage przeglądarki.',
              'Register for a free key at api.um.warszawa.pl. Stored strictly in your browser localStorage.',
            )}
          </p>
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-200">
            {tr('Adres Proxy CORS / Backend URL (opcjonalny)', 'CORS Proxy / Backend URL (optional)')}
          </span>
          <input
            type="text"
            data-testid="wtp-proxy-url-input"
            value={wtpConfig.proxyUrl}
            onChange={(e) => onUpdateWtpConfig({ proxyUrl: e.target.value })}
            placeholder="/api/wtp"
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-md border border-slate-700 bg-slate-950/90 px-2.5 py-1.5 text-xs font-mono-tabular text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
          <p className="text-[10px] text-slate-400 leading-snug">
            {tr(
              'Np. /api/wtp na Render/Node, aby ominąć blokadę CORS przeglądarki i pobierać komunikaty WTP.',
              'E.g. /api/wtp on Render/Node to bypass browser CORS and stream live WTP disruption feeds.',
            )}
          </p>
        </label>
      </div>

      <div className="space-y-2 pt-1.5 border-t border-slate-800/80">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-100">
              {tr('Przekładaj prawdziwe utrudnienia WTP na zdarzenia w grze', 'Apply real WTP disruptions to gameplay')}
            </p>
            <p className="text-[11px] text-slate-400 leading-snug">
              {tr(
                'Zwiększa liczbę pasażerów, wydłuża takt AI lub wprowadza limit 50 km/h (zawsze wyłączone w Egzaminach, Akademii i Scenariuszach).',
                'Boosts waiting passengers, stretches AI spacing, or applies a gentle 50 km/h advisory limit (always off in Exams, Academy & Story).',
              )}
            </p>
          </div>
          <ToggleSwitchButton
            checked={wtpConfig.applyAlertsToGameplay}
            ariaLabel={tr('Przekładaj utrudnienia WTP na zdarzenia w grze', 'Apply real WTP disruptions to gameplay')}
            testId="toggle-wtp-gameplay-effects"
            onLabel={tr('WŁ.', 'ON')}
            offLabel={tr('WYŁ.', 'OFF')}
            onToggle={() => onUpdateWtpConfig({ applyAlertsToGameplay: !wtpConfig.applyAlertsToGameplay })}
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800/70">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-100">
              {tr('Realistyczne biuletyny WTP (tryb Offline Fallback)', 'Realistic WTP Bulletins (Offline Fallback)')}
            </p>
            <p className="text-[11px] text-slate-400 leading-snug">
              {tr(
                'Wyświetla autentyczne komunikaty WTP dla Warszawy na pasku SIP, w OCC 2.0 i w radiu kabinowym, gdy brak klucza API.',
                'Displays authentic Warsaw WTP bulletins on SIP tickers, OCC 2.0, and cab radio when running in Offline Fallback.',
              )}
            </p>
          </div>
          <ToggleSwitchButton
            checked={wtpConfig.offlineSimulatedAlerts}
            ariaLabel={tr('Realistyczne biuletyny WTP (Offline)', 'Realistic WTP Bulletins (Offline)')}
            testId="toggle-wtp-offline-alerts"
            onLabel={tr('WŁ.', 'ON')}
            offLabel={tr('WYŁ.', 'OFF')}
            onToggle={() => onUpdateWtpConfig({ offlineSimulatedAlerts: !wtpConfig.offlineSimulatedAlerts })}
          />
        </div>
      </div>
    </section>
  );
}

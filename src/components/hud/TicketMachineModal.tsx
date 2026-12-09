import { useEffect, useState } from 'react';
import {
  WTP_TICKET_OFFERS,
  type IPurchasedMetroTicket,
  type TicketOfferId,
  type TicketPaymentMethod,
} from '../../domain/ticketMachineCatalog';
import { useI18n } from '../../i18n/LanguageContext';

interface ITicketMachineModalProps {
  readonly stationName: string;
  readonly activeTicket: IPurchasedMetroTicket | null;
  readonly onPurchase: (offerId: TicketOfferId, payment: TicketPaymentMethod) => IPurchasedMetroTicket;
  readonly onClose: () => void;
}

function playMachineBeep(freqHz: number, durationSec: number): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freqHz;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationSec);
    window.setTimeout(() => { void ctx.close(); }, Math.ceil(durationSec * 1000) + 80);
  } catch {
    // Ignore autoplay-blocked audio context
  }
}

export function TicketMachineModal({
  stationName,
  activeTicket,
  onPurchase,
  onClose,
}: ITicketMachineModalProps) {
  const { tr } = useI18n();
  const [selectedOfferId, setSelectedOfferId] = useState<TicketOfferId>('single_75m');
  const [paymentMethod, setPaymentMethod] = useState<TicketPaymentMethod>('card');
  const [printing, setPrinting] = useState<boolean>(false);
  const [issuedTicket, setIssuedTicket] = useState<IPurchasedMetroTicket | null>(activeTicket);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent): void => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [onClose]);

  const selectedOffer = WTP_TICKET_OFFERS.find((o) => o.id === selectedOfferId) ?? WTP_TICKET_OFFERS[1];

  const handleConfirmPurchase = (): void => {
    if (printing) return;
    setPrinting(true);
    playMachineBeep(980, 0.09);
    window.setTimeout(() => {
      const ticket = onPurchase(selectedOfferId, paymentMethod);
      setIssuedTicket(ticket);
      setPrinting(false);
      playMachineBeep(1320, 0.14);
    }, 320);
  };

  return (
    <div
      data-testid="ztm-ticket-machine-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/78 backdrop-blur-sm p-3 pointer-events-auto"
      onClick={onClose}
    >
      <section
        className="w-full max-w-[660px] rounded-2xl border-2 border-[#f5c71a] bg-[#07152e] text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 bg-[#f5c71a] px-4 py-2.5 text-slate-950">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#d61f2c] text-sm font-black text-white">
              M
            </span>
            <div>
              <p className="text-[10px] font-mono-tabular font-extrabold uppercase tracking-widest">
                {tr('WTP · ZTM WARSZAWA · BILETOMAT', 'WTP · ZTM WARSAW · TICKET MACHINE')}
              </p>
              <h2 className="font-display text-sm font-black leading-tight">
                {tr(`Stacja: ${stationName} (Antresola)`, `Station: ${stationName} (Mezzanine)`)}
              </h2>
            </div>
          </div>
          <button
            type="button"
            data-testid="ztm-modal-close-btn"
            onClick={onClose}
            className="rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-mono-tabular font-bold text-amber-300 hover:bg-slate-800 cursor-pointer"
          >
            {tr('Zamknij [ESC]', 'Close [ESC]')}
          </button>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 p-4">
          <div className="md:col-span-7 space-y-2">
            <p className="text-[10.5px] font-mono-tabular uppercase tracking-wider text-sky-300 font-bold">
              {tr('1. Wybierz bilet komunikacji miejskiej', '1. Select public transit ticket')}
            </p>
            <div className="space-y-1.5">
              {WTP_TICKET_OFFERS.map((offer) => {
                const active = offer.id === selectedOfferId;
                return (
                  <button
                    key={offer.id}
                    type="button"
                    data-testid={`ztm-offer-${offer.id}`}
                    aria-pressed={active}
                    onClick={() => {
                      setSelectedOfferId(offer.id);
                      playMachineBeep(720, 0.05);
                    }}
                    className={`w-full text-left rounded-xl border px-3 py-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-[#f5c71a] bg-[#0e2a57] text-white'
                        : 'border-slate-700/85 bg-[#0a1c3b]/80 text-slate-200 hover:border-sky-400/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-bold">{tr(offer.namePl, offer.nameEn)}</span>
                      <span className="font-mono-tabular text-xs font-black text-[#f5c71a] whitespace-nowrap">
                        {offer.pricePln === 0 ? tr('BEZPŁATNA', 'FREE') : `${offer.pricePln.toFixed(2).replace('.', ',')} zł`}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-slate-300 mt-0.5">{tr(offer.detailPl, offer.detailEn)}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-5 flex flex-col justify-between gap-3 rounded-xl border border-slate-700/80 bg-[#050f22] p-3">
            <div className="space-y-2.5">
              <p className="text-[10.5px] font-mono-tabular uppercase tracking-wider text-sky-300 font-bold">
                {tr('2. Metoda płatności', '2. Payment method')}
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'card', pl: 'Karta NFC', en: 'NFC Card' },
                  { id: 'blik', pl: 'BLIK', en: 'BLIK' },
                  { id: 'cash', pl: 'Gotówka', en: 'Cash' },
                ] as const).map((pm) => {
                  const selected = paymentMethod === pm.id;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      data-testid={`ztm-pay-${pm.id}`}
                      aria-pressed={selected}
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`rounded-lg border py-1.5 text-[10.5px] font-mono-tabular font-bold cursor-pointer ${
                        selected
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-700 bg-slate-900/75 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {tr(pm.pl, pm.en)}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                data-testid="ztm-buy-ticket-btn"
                disabled={printing}
                onClick={handleConfirmPurchase}
                className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 py-2.5 text-xs font-display font-black text-slate-950 shadow-lg cursor-pointer transition-colors"
              >
                {printing
                  ? tr('Drukowanie biletu WTP...', 'Printing WTP ticket...')
                  : selectedOffer.pricePln === 0
                    ? tr('Aktywuj Kartę / Przepustkę', 'Activate Pass')
                    : tr(
                        `Zapłać i wydrukuj (${selectedOffer.pricePln.toFixed(2).replace('.', ',')} zł)`,
                        `Pay & Print (${selectedOffer.pricePln.toFixed(2)} PLN)`,
                      )}
              </button>
            </div>

            {issuedTicket ? (
              <div
                data-testid="ztm-printed-ticket"
                className="rounded-xl border-2 border-dashed border-[#f5c71a]/85 bg-amber-50 p-2.5 text-slate-950 space-y-1"
              >
                <div className="flex items-center justify-between text-[9.5px] font-mono-tabular font-black">
                  <span className="text-[#d61f2c]">WTP WARSZAWA</span>
                  <span>{issuedTicket.zoneLabel}</span>
                </div>
                <p className="font-display text-xs font-black leading-tight">
                  {tr(issuedTicket.namePl, issuedTicket.nameEn)}
                </p>
                <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-700">
                  <span>{tr('Ważny do:', 'Valid until:')} <strong>{issuedTicket.validUntilClock}</strong></span>
                  <span>{issuedTicket.code}</span>
                </div>
                <div className="pt-1 border-t border-slate-300 text-[9.5px] font-mono-tabular font-bold text-emerald-800">
                  ✓ {tr('Bilet aktywny — bramki ZTM otwarte', 'Ticket active — ZTM fare gates unlocked')}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-2.5 text-[10.5px] text-slate-400">
                {tr(
                  'Wybierz bilet i zatwierdź płatność, aby wydrukować bilet i przejść przez bramki ZTM.',
                  'Choose a ticket and confirm payment to print your ticket and pass through ZTM fare gates.',
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

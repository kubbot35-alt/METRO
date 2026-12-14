import {
  PASSENGER_CAR_COUNT,
  PASSENGER_SEAT_CATALOG,
  type IPassengerViewState,
  type PassengerSeatId,
} from '../../domain/passengerViewModel';
import type { IPassengerFreeRoamState } from '../../domain/passengerFreeRoamSystem';
import { useI18n } from '../../i18n/LanguageContext';

interface IPassengerHudOverlayProps {
  readonly view: IPassengerViewState;
  readonly freeRoam?: IPassengerFreeRoamState;
  readonly currentStationName?: string;
  readonly onSelectSeat: (seatId: PassengerSeatId) => void;
  readonly onSelectCar: (carIndex: number) => void;
  readonly onEnterPhotoMode: () => void;
  readonly onToggleSitByWindow?: () => void;
  readonly onToggleBoardOrAlight?: () => void;
  readonly onCompleteSwietokrzyskaTransfer?: () => void;
}

export function PassengerHudOverlay({
  view,
  freeRoam,
  currentStationName,
  onSelectSeat,
  onSelectCar,
  onEnterPhotoMode,
  onToggleSitByWindow,
  onToggleBoardOrAlight,
  onCompleteSwietokrzyskaTransfer,
}: IPassengerHudOverlayProps) {
  const { lang, tr } = useI18n();
  const carIndices = Array.from({ length: PASSENGER_CAR_COUNT }, (_, idx) => idx);
  const isAtSwietokrzyska =
    Boolean(freeRoam?.canTransferAtSwietokrzyska) ||
    Boolean(currentStationName?.includes('Świętokrzyska'));

  return (
    <div
      data-testid="passenger-hud-dock"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-auto rounded-lg border border-slate-700/85 bg-[#081018]/94 px-2.5 py-1.5 shadow-2xl flex flex-wrap items-center justify-center gap-2 max-w-[96vw]"
    >
      <div className="flex items-center gap-1">
        {PASSENGER_SEAT_CATALOG.map((seat) => {
          const active = seat.id === view.seatId;
          return (
            <button
              key={seat.id}
              type="button"
              data-testid={`passenger-seat-${seat.id}`}
              aria-pressed={active}
              onClick={(e) => { e.currentTarget.blur(); onSelectSeat(seat.id); }}
              className={`px-2 py-1 rounded text-[11px] font-mono-tabular font-semibold border transition-colors cursor-pointer whitespace-nowrap ${active ? 'bg-emerald-950/85 border-emerald-400/90 text-emerald-200' : 'bg-slate-900/90 border-slate-700/80 text-slate-300 hover:bg-slate-800'}`}
            >
              {lang === 'en' ? seat.labelEn : seat.labelPl}
            </button>
          );
        })}
      </div>
      {view.seatId !== 'behind_cab' && (
        <div className="flex items-center gap-1 border-l border-slate-800 pl-2">
          <span className="text-[10px] font-mono-tabular uppercase text-slate-400 mr-0.5">{tr('Wagon', 'Car')}:</span>
          {carIndices.map((idx) => (
            <button
              key={idx}
              type="button"
              data-testid={`passenger-car-${idx + 1}`}
              aria-pressed={view.carIndex === idx}
              onClick={(e) => { e.currentTarget.blur(); onSelectCar(idx); }}
              className={`w-6 h-6 rounded text-[11px] font-mono-tabular font-bold border cursor-pointer ${view.carIndex === idx ? 'bg-amber-950/85 border-amber-400 text-amber-200' : 'bg-slate-900/90 border-slate-700/80 text-slate-300 hover:bg-slate-800'}`}
            >
              {idx + 1}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5 border-l border-slate-800 pl-2">
        {onToggleSitByWindow && (
          <button
            type="button"
            data-testid="passenger-sit-toggle-btn"
            onClick={(e) => { e.currentTarget.blur(); onToggleSitByWindow(); }}
            className="px-2 py-1 rounded bg-slate-900/90 border border-emerald-500/50 text-emerald-200 hover:bg-slate-800 text-[11px] font-mono-tabular font-semibold cursor-pointer"
          >
            {freeRoam?.subMode === 'onboard_seated'
              ? tr('[E] Wstań z miejsca', '[E] Stand Up')
              : tr('[E] Usiądź przy oknie', '[E] Sit by Window')}
          </button>
        )}
        {onToggleBoardOrAlight && (
          <button
            type="button"
            data-testid="passenger-board-alight-btn"
            onClick={(e) => { e.currentTarget.blur(); onToggleBoardOrAlight(); }}
            className="px-2 py-1 rounded bg-slate-900/90 border border-amber-400/55 text-amber-200 hover:bg-slate-800 text-[11px] font-mono-tabular font-semibold cursor-pointer"
          >
            {freeRoam?.subMode === 'platform_roam'
              ? tr('Wsiądź do pociągu', 'Board Train')
              : tr('Wysiądź na peron (Free-Roam)', 'Alight to Platform (Free-Roam)')}
          </button>
        )}
        {onCompleteSwietokrzyskaTransfer && isAtSwietokrzyska && (
          <button
            type="button"
            data-testid="passenger-swietokrzyska-transfer-btn"
            onClick={(e) => { e.currentTarget.blur(); onCompleteSwietokrzyskaTransfer(); }}
            className="px-2 py-1 rounded bg-amber-950/90 border border-[#f5c71a]/85 hover:bg-amber-900/80 text-[#f5c71a] text-[11px] font-mono-tabular font-bold cursor-pointer shadow-md"
          >
            {tr('⇄ Łącznik pieszy M1 ↔ M2 (Świętokrzyska)', '⇄ Foot Transfer M1 ↔ M2 (Świętokrzyska)')}
          </button>
        )}
        <button
          type="button"
          data-testid="passenger-photo-btn"
          onClick={(e) => { e.currentTarget.blur(); onEnterPhotoMode(); }}
          className="px-2 py-1 rounded bg-slate-900/90 border border-sky-400/55 text-sky-200 hover:bg-slate-800 text-[11px] font-mono-tabular font-semibold cursor-pointer"
        >
          {tr('Foto [F]', 'Photo [F]')}
        </button>
      </div>
    </div>
  );
}

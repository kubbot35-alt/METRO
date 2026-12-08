import type { PaAnnouncementId } from './types';

export type CabRadioChannelId = 1 | 2 | 3 | 4;

export type CabRadioActionId =
  | 'ch1_request_departure'
  | 'ch1_report_fault'
  | 'ch1_confirm_dispatch'
  | 'ch1_report_tunnel_exit'
  | 'ch2_request_departure'
  | 'ch2_report_fault'
  | 'ch2_confirm_dispatch'
  | 'ch2_report_tunnel_exit'
  | 'som_report_luggage_occ'
  | 'ch3_report_wash'
  | 'ch3_report_depot_return'
  | 'ch4_pa_stand_clear'
  | 'ch4_pa_technical_stop'
  | 'ch4_pa_terminus'
  | 'ch4_pa_nonstop';

export interface ICabRadioChannelSpec {
  readonly id: CabRadioChannelId;
  readonly code: string;
  readonly freqLabel: string;
  readonly namePl: string;
  readonly nameEn: string;
  readonly shortNamePl: string;
  readonly shortNameEn: string;
}

export interface ICabRadioActionSpec {
  readonly id: CabRadioActionId;
  readonly channel: CabRadioChannelId;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly txTextPl: string;
  readonly txTextEn: string;
  readonly replyPl: string;
  readonly replyEn: string;
  readonly effectBadgePl?: string;
  readonly effectBadgeEn?: string;
  readonly paAnnouncementId?: PaAnnouncementId;
}

export interface ICabRadioTransmission {
  readonly id: number;
  readonly channel: CabRadioChannelId;
  readonly actionId: CabRadioActionId;
  readonly txPl: string;
  readonly txEn: string;
  readonly replyPl: string;
  readonly replyEn: string;
  readonly remainingSec: number;
}

export interface ICabRadioState {
  readonly activeChannel: CabRadioChannelId;
  readonly lastTransmission: ICabRadioTransmission | null;
  readonly transmissionCount: number;
  readonly departureClearanceGranted: boolean;
  readonly washReported: boolean;
  readonly depotReturnReported: boolean;
  readonly comfortDecayShieldActive: boolean;
  readonly comfortDecayShieldRemainingSec: number;
  readonly squelchPulseId: number;
}

export const CAB_RADIO_CHANNELS: readonly ICabRadioChannelSpec[] = [
  { id: 1, code: 'CH 1', freqLabel: '150.100 MHz', namePl: 'Dyspozytor M1', nameEn: 'M1 Dispatcher', shortNamePl: 'DYSP M1', shortNameEn: 'M1 DISP' },
  { id: 2, code: 'CH 2', freqLabel: '150.250 MHz', namePl: 'Dyspozytor M2', nameEn: 'M2 Dispatcher', shortNamePl: 'DYSP M2', shortNameEn: 'M2 DISP' },
  { id: 3, code: 'CH 3', freqLabel: '150.400 MHz', namePl: 'Zajezdnia STP Kabaty', nameEn: 'STP Kabaty Depot', shortNamePl: 'STP KABATY', shortNameEn: 'STP DEPOT' },
  { id: 4, code: 'CH 4', freqLabel: 'PA-INTERCOM', namePl: 'Mikrofon Pasażerski (PA)', nameEn: 'Passenger Intercom (PA)', shortNamePl: 'PA MIKROFON', shortNameEn: 'PA MIC' },
];

export const CAB_RADIO_ACTIONS: readonly ICabRadioActionSpec[] = [
  {
    id: 'ch1_request_departure', channel: 1,
    labelPl: 'Prośba o wyjazd (STP / tor odstawczy)', labelEn: 'Request departure clearance',
    txTextPl: 'Dyspozytor M1, skład gotowy do wyjazdu — proszę o podanie sygnału wyjazdowego.',
    txTextEn: 'M1 Dispatcher, train ready for departure — requesting departure clearance.',
    replyPl: 'Centrala M1: Zgoda na wyjazd, obserwuj sygnał Ms2 / S10 i ograniczenie 20 km/h.',
    replyEn: 'M1 Control: Cleared to depart, observe Ms2 / S10 aspect and 20 km/h turnout limit.',
  },
  {
    id: 'ch1_report_fault', channel: 1,
    labelPl: 'Zgłoś usterkę taboru / TCMS', labelEn: 'Report rolling stock / TCMS fault',
    txTextPl: 'Dyspozytor M1, zgłaszam usterkę na pulpicie TCMS — realizuję procedurę izolacji.',
    txTextEn: 'M1 Dispatcher, reporting active TCMS fault — executing isolation procedure.',
    replyPl: 'Centrala M1: Przyjęto zgłoszenie, służby techniczne STP powiadomione. Kontynuuj ostrożnie.',
    replyEn: 'M1 Control: Fault logged, STP maintenance notified. Proceed with caution.',
  },
  {
    id: 'ch1_confirm_dispatch', channel: 1,
    labelPl: 'Potwierdź rozkaz dyspozytora [R]', labelEn: 'Confirm dispatcher instruction [R]',
    txTextPl: 'Centrala M1, zrozumiałem rozkaz — potwierdzam odbiór.',
    txTextEn: 'M1 Control, instruction copied — confirming receipt.',
    replyPl: 'Centrala M1: Dziękuję, bezpiecznej służby.',
    replyEn: 'M1 Control: Copy, have a safe shift.',
  },
  {
    id: 'ch1_report_tunnel_exit', channel: 1,
    labelPl: 'Zgłoś wyjście na kładkę w tunelu (BHP + kamizelka)', labelEn: 'Report tunnel walkway exit (PPE vest)',
    txTextPl: 'Centrala OCC, skład zatrzymany na hamulcu — zgłaszam wyjście w kamizelce na kładkę ewakuacyjną w celu usunięcia usterki.',
    txTextEn: 'OCC Control, train braked and secured — requesting clearance to step onto the tunnel walkway in PPE vest.',
    replyPl: 'Centrala OCC: Zgoda na wyjście prawą kładką ewakuacyjną! Nie zbliżaj się do 3. szyny 750V po lewej.',
    replyEn: 'OCC Control: Cleared onto right-side evacuation walkway! Stay clear of the 750V 3rd rail on the left.',
    effectBadgePl: 'Kamizelka BHP + zgoda', effectBadgeEn: 'PPE Vest + Clearance',
  },
  {
    id: 'som_report_luggage_occ', channel: 1,
    labelPl: 'SOM → OCC: Pozostawiony bagaż (przejazd bez zatrzymania)', labelEn: 'SOM → OCC: Unattended luggage (non-stop bypass)',
    txTextPl: 'Centrala OCC, tu Dyżurny Stacji SOM! Wyznaczyłem strefę wokół bagażu bez opieki — wnoszę o przejazd pociągów bez zatrzymania.',
    txTextEn: 'OCC Control, Station Duty SOM! Perimeter set around unattended luggage — requesting non-stop train bypass.',
    replyPl: 'Centrala OCC: Przyjęto! Pociągi skierowane na przejazd bez zatrzymania — patrol pirotechniczny SOM w drodze.',
    replyEn: 'OCC Control: Copy! Trains ordered to bypass platform non-stop — SOM response patrol en route.',
    effectBadgePl: 'Wstrzymanie postoju AI', effectBadgeEn: 'AI Non-Stop Bypass',
  },
  {
    id: 'ch2_request_departure', channel: 2,
    labelPl: 'Prośba o wyjazd (linia M2 / łącznica)', labelEn: 'Request M2 / connector clearance',
    txTextPl: 'Dyspozytor M2, pociąg gotowy — proszę o wolną drogę na tor główny M2.',
    txTextEn: 'M2 Dispatcher, train ready — requesting clearance onto M2 mainline.',
    replyPl: 'Centrala M2: Droga wolna na tor główny M2, zachowaj odstęp SOP-2.',
    replyEn: 'M2 Control: Cleared onto M2 mainline, maintain SOP-2 block headway.',
  },
  {
    id: 'ch2_report_fault', channel: 2,
    labelPl: 'Zgłoś usterkę / utrudnienia M2', labelEn: 'Report fault / M2 disruption',
    txTextPl: 'Dyspozytor M2, zgłaszam usterkę techniczną — proszę o monitoring odstępu.',
    txTextEn: 'M2 Dispatcher, reporting technical fault — please monitor train headway.',
    replyPl: 'Centrala M2: Zrozumiałem, wydłużono odstęp dla składu za tobą.',
    replyEn: 'M2 Control: Understood, headway extended for following train.',
  },
  {
    id: 'ch2_confirm_dispatch', channel: 2,
    labelPl: 'Potwierdź rozkaz dyspozytora M2 [R]', labelEn: 'Confirm M2 dispatcher order [R]',
    txTextPl: 'Centrala M2, rozkaz przyjęty i potwierdzony.',
    txTextEn: 'M2 Control, order received and confirmed.',
    replyPl: 'Centrala M2: Przyjęto, koniec łączności.',
    replyEn: 'M2 Control: Confirmed, out.',
  },
  {
    id: 'ch2_report_tunnel_exit', channel: 2,
    labelPl: 'Zgłoś wyjście na kładkę w tunelu M2/M3 (BHP)', labelEn: 'Report M2/M3 tunnel walkway exit (PPE)',
    txTextPl: 'Centrala M2/M3, skład zabezpieczony — zgłaszam wyjście na kładkę ewakuacyjną z latarką w celu inspekcji.',
    txTextEn: 'M2/M3 Control, train secured — reporting tunnel evacuation walkway exit with flashlight for field inspection.',
    replyPl: 'Centrala M2/M3: Zgoda, sąsiedni ruch ostrzeżony! Zachowaj bezpieczny odstęp od 3. szyny 750V.',
    replyEn: 'M2/M3 Control: Cleared, adjacent traffic alerted! Keep safe clearance from the 750V 3rd rail.',
    effectBadgePl: 'Kamizelka BHP + zgoda', effectBadgeEn: 'PPE Vest + Clearance',
  },
  {
    id: 'ch3_report_wash', channel: 3,
    labelPl: 'Zgłoś wjazd na myjnię STP Kabaty', labelEn: 'Report STP Kabaty train wash entry',
    txTextPl: 'Zajezdnia STP Kabaty, melduję wjazd składu do myjni automatycznej.',
    txTextEn: 'STP Kabaty Depot, reporting train entry into automatic wash bay.',
    replyPl: 'Nastawnia STP: Myjnia uruchomiona — utrzymuj maks. 10 km/h i zamknięte okna.',
    replyEn: 'STP Tower: Train wash active — maintain max 10 km/h with windows closed.',
  },
  {
    id: 'ch3_report_depot_return', channel: 3,
    labelPl: 'Zgłoś zjazd do hali postojowej', labelEn: 'Report return to stabling hall',
    txTextPl: 'Zajezdnia STP Kabaty, melduję zjazd pociągu na tor postojowy w hali.',
    txTextEn: 'STP Kabaty Depot, reporting return to stabling hall track.',
    replyPl: 'Nastawnia STP: Zwrotnice ustawione, tor wolny — zabezpiecz skład po zatrzymaniu.',
    replyEn: 'STP Tower: Points set, track clear — secure train upon stopping.',
  },
  {
    id: 'ch4_pa_stand_clear', channel: 4, paAnnouncementId: 'stand_clear_doors',
    labelPl: '„Proszę odsunąć się od drzwi”', labelEn: '“Please stand clear of the doors”',
    txTextPl: 'Proszę odsunąć się od drzwi, następuje zamykanie drzwi.',
    txTextEn: 'Please stand clear of the doors, doors are closing.',
    replyPl: 'PA: Przyspieszono wymianę i zamykanie drzwi w tłoku', replyEn: 'PA: Crowded boarding & door close accelerated',
    effectBadgePl: 'Szybsze zamykanie drzwi', effectBadgeEn: 'Faster door closing',
  },
  {
    id: 'ch4_pa_technical_stop', channel: 4, paAnnouncementId: 'tunnel_stop_apology',
    labelPl: '„Chwilowy postój z przyczyn technicznych”', labelEn: '“Brief technical stop”',
    txTextPl: 'Uwaga pasażerowie, chwilowy postój z przyczyn technicznych. Prosimy o zachowanie spokoju.',
    txTextEn: 'Attention passengers, brief stop due to technical reasons. Thank you for your patience.',
    replyPl: 'PA: Zatrzymano spadek Komfortu podczas oczekiwania przed S1', replyEn: 'PA: Comfort decay paused while waiting at red S1',
    effectBadgePl: 'Pauza spadku Komfortu (S1)', effectBadgeEn: 'Pauses Comfort decay (S1)',
  },
  {
    id: 'ch4_pa_terminus', channel: 4, paAnnouncementId: 'terminus_exit',
    labelPl: '„Stacja końcowa, proszę opuścić pociąg”', labelEn: '“Terminus station, please leave the train”',
    txTextPl: 'Stacja końcowa. Prosimy o opuszczenie pociągu i sprawdzenie bagażu.',
    txTextEn: 'Terminus station. Please leave the train and check your belongings.',
    replyPl: 'PA: Komunikat końcowy nadany w 6 wagonach', replyEn: 'PA: Terminus announcement broadcast across all 6 cars',
    effectBadgePl: 'Komunikat pętli', effectBadgeEn: 'Terminus alert',
  },
  {
    id: 'ch4_pa_nonstop', channel: 4, paAnnouncementId: 'nonstop_pass',
    labelPl: '„Uwaga, przejazd bez zatrzymania”', labelEn: '“Attention, non-stop pass-through”',
    txTextPl: 'Uwaga pasażerowie! Przejazd przez najbliższą stację bez zatrzymania na polecenie dyspozytora.',
    txTextEn: 'Attention passengers! Non-stop pass-through at the next station per dispatcher order.',
    replyPl: 'PA: Pasażerowie uprzedzeni o przejeździe bez zatrzymania', replyEn: 'PA: Passengers warned of non-stop pass-through',
    effectBadgePl: 'Przejazd bez postoju', effectBadgeEn: 'Non-stop warning',
  },
];

export function getCabRadioActionsForChannel(channel: CabRadioChannelId): readonly ICabRadioActionSpec[] {
  return CAB_RADIO_ACTIONS.filter((a) => a.channel === channel);
}

export function getCabRadioActionSpec(actionId: CabRadioActionId): ICabRadioActionSpec {
  return CAB_RADIO_ACTIONS.find((a) => a.id === actionId) ?? CAB_RADIO_ACTIONS[0];
}

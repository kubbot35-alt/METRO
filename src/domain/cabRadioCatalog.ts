import type { PaAnnouncementId } from './types';

export type CabRadioChannelId = 1 | 2 | 3 | 4;

export type CabRadioActionId =
  | 'ch1_request_departure'
  | 'ch1_report_fault'
  | 'ch1_confirm_dispatch'
  | 'ch1_report_tunnel_exit'
  | 'ch1_request_750v_cutoff_evac'
  | 'ch2_request_departure'
  | 'ch2_report_fault'
  | 'ch2_confirm_dispatch'
  | 'ch2_report_tunnel_exit'
  | 'ch2_request_750v_cutoff_evac'
  | 'som_report_luggage_occ'
  | 'ch3_report_wash'
  | 'ch3_open_depot_gates'
  | 'ch3_report_depot_return'
  | 'ch4_pa_stand_clear'
  | 'ch4_pa_technical_stop'
  | 'ch4_pa_terminus'
  | 'ch4_pa_nonstop'
  | 'ch4_pa_tunnel_evacuation';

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
  { id: 3, code: 'CH 3', freqLabel: '150.400 MHz', namePl: 'Zajezdnia STP Kabaty / Karolin', nameEn: 'STP Kabaty / Karolin Depot', shortNamePl: 'STP ZAJEZDNIA', shortNameEn: 'STP DEPOT' },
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
    id: 'ch1_request_750v_cutoff_evac', channel: 1,
    labelPl: 'EWAKUACJA: Żądaj odcięcia 750V (0V) i wstrzymania ruchu', labelEn: 'EVACUATION: Request 750V (0V) cutoff & traffic hold',
    txTextPl: 'MAYDAY Centrala OCC! Skład unieruchomiony w tunelu — żądam natychmiastowego wyłączenia napięcia 750V w 3. szynie i wstrzymania ruchu na torze sąsiednim do ewakuacji pasażerów!',
    txTextEn: 'MAYDAY OCC Control! Train immobilized in tunnel — requesting immediate 750V 3rd-rail power cut-off and traffic hold on adjacent track for passenger evacuation!',
    replyPl: 'Centrala OCC: POTWIERDZAM! Podstacja odłączona — napięcie 3. szyny 0V! Ruch na sąsiednim torze wstrzymany, możesz bezpiecznie rozłożyć trap ewakuacyjny.',
    replyEn: 'OCC Control: CONFIRMED! Substation tripped — 3rd rail at 0V! Adjacent track traffic held, safe to deploy evacuation ramp.',
    effectBadgePl: '3. szyna 0V + blokada toru', effectBadgeEn: '3rd rail 0V + track hold',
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
    id: 'ch2_request_750v_cutoff_evac', channel: 2,
    labelPl: 'EWAKUACJA M2/M3: Żądaj odcięcia 750V (0V) i wstrzymania ruchu', labelEn: 'M2/M3 EVACUATION: Request 750V (0V) cutoff & traffic hold',
    txTextPl: 'MAYDAY Centrala M2/M3! Skład unieruchomiony w tunelu — żądam odcięcia napięcia 750V w 3. szynie i wstrzymania ruchu na torze sąsiednim!',
    txTextEn: 'MAYDAY M2/M3 Control! Train immobilized in tunnel — requesting 750V 3rd-rail cutoff and adjacent track traffic hold!',
    replyPl: 'Centrala M2/M3: POTWIERDZAM! Zasilanie 750V odłączone (0V), sąsiedni tor zablokowany — rozpocznij ewakuację pasażerów po kładce.',
    replyEn: 'M2/M3 Control: CONFIRMED! 750V power cut off (0V), adjacent track held — begin passenger walkway evacuation.',
    effectBadgePl: '3. szyna 0V + blokada toru', effectBadgeEn: '3rd rail 0V + track hold',
  },
  {
    id: 'ch3_open_depot_gates', channel: 3,
    labelPl: 'Otwórz bramy segmentowe hali i myjni 3D (STP Kabaty / Karolin)', labelEn: 'Open segmented hall & 3D wash gates (STP Kabaty / Karolin)',
    txTextPl: 'Nastawnia STP, proszę o podniesienie bram segmentowych hali postojowej i myjni automatycznej oraz podanie sygnału Ms2.',
    txTextEn: 'STP Tower, requesting opening of segmented stabling hall and automatic wash bay gates with Ms2 shunting signal.',
    replyPl: 'Nastawnia STP: Bramy segmentowe podnoszą się (kogut ostrzegawczy aktywny)! Wjazd do myjni: utrzymuj 2–5 km/h (maks. 8 km/h).',
    replyEn: 'STP Tower: Segmented gates lifting (warning beacon active)! Wash bay transit: maintain 2–5 km/h (max 8 km/h).',
    effectBadgePl: 'Bramy STP otwarte + Ms2', effectBadgeEn: 'STP Gates Open + Ms2',
  },
  {
    id: 'ch3_report_wash', channel: 3,
    labelPl: 'Zgłoś wjazd na myjnię STP (2–5 km/h)', labelEn: 'Report STP train wash entry (2–5 km/h)',
    txTextPl: 'Zajezdnia STP, melduję wjazd składu do myjni automatycznej ze szczotkami 3D.',
    txTextEn: 'STP Depot, reporting train entry into 3D automatic brush wash bay.',
    replyPl: 'Nastawnia STP: Bramy otwarte, szczotki i dysze uruchomione — jedź płynnie 2–5 km/h i włącz wycieraczki [X]!',
    replyEn: 'STP Tower: Gates open, brushes & nozzles active — maintain 2–5 km/h and turn on wipers [X]!',
    effectBadgePl: 'Myjnia 3D + otwarcie bram', effectBadgeEn: '3D Wash + Gates Open',
  },
  {
    id: 'ch3_report_depot_return', channel: 3,
    labelPl: 'Zgłoś manewr na tokarkę podtorową / halę STP', labelEn: 'Report shunting to underfloor wheel lathe / hall',
    txTextPl: 'Zajezdnia STP, melduję manewr na stanowisko tokarki podtorowej w hali serwisowej.',
    txTextEn: 'STP Depot, reporting shunting move onto the underfloor wheel lathe track in the service hall.',
    replyPl: 'Nastawnia STP: Droga manewrowa Ms2 ustawiona — najedź wózkiem na znacznik tokarki podtorowej (-94 m) i zatrzymaj skład.',
    replyEn: 'STP Tower: Ms2 shunting route set — align bogies over the underfloor wheel lathe marker (-94 m) and stop.',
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
  {
    id: 'ch4_pa_tunnel_evacuation', channel: 4, paAnnouncementId: 'tunnel_stop_apology',
    labelPl: 'EWAKUACJA PA: „Prosimy o zachowanie spokoju i przejście na kładkę”', labelEn: 'PA EVACUATION: “Please remain calm and proceed onto the walkway”',
    txTextPl: 'Uwaga pasażerowie! Z przyczyn technicznych rozpoczynamy bezpieczną ewakuację oświetloną kładką boczną do najbliższej stacji. Prosimy wykonywać polecenia maszynisty.',
    txTextEn: 'Attention passengers! Due to a technical emergency, we are beginning a safe evacuation along the illuminated side walkway to the nearest station. Please follow the driver’s instructions.',
    replyPl: 'PA: Pasażerowie przygotowani do ewakuacji po odcięciu 750V (0V)', replyEn: 'PA: Passengers prepared for evacuation once 750V is cut off (0V)',
    effectBadgePl: 'Krok 1 Ewakuacji w Tunelu', effectBadgeEn: 'Tunnel Evacuation Step 1',
  },
];

export function getCabRadioActionsForChannel(channel: CabRadioChannelId): readonly ICabRadioActionSpec[] {
  return CAB_RADIO_ACTIONS.filter((a) => a.channel === channel);
}

export function getCabRadioActionSpec(actionId: CabRadioActionId): ICabRadioActionSpec {
  return CAB_RADIO_ACTIONS.find((a) => a.id === actionId) ?? CAB_RADIO_ACTIONS[0];
}

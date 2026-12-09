export type StationDutyTaskKind =
  | 'escalator_reset'
  | 'sos_phone'
  | 'unattended_luggage'
  | 'aed_psd_check';

export type StationDutyTaskStage = 'active' | 'perimeter_set' | 'occ_notified' | 'completed';

export interface IStationDutyTaskSpec {
  readonly kind: StationDutyTaskKind;
  readonly localXMultiplier: number; // multiplied by platform sideSign (+1 or -1)
  readonly localZOffsetM: number;
  readonly propHeightY: number;
  readonly rewardPoints: number;
  readonly rewardXp: number;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly descPl: string;
  readonly descEn: string;
  readonly actionPromptPl: string;
  readonly actionPromptEn: string;
}

export const STATION_DUTY_TASK_CATALOG: Readonly<Record<StationDutyTaskKind, IStationDutyTaskSpec>> = {
  escalator_reset: {
    kind: 'escalator_reset',
    localXMultiplier: 3.75,
    localZOffsetM: -34.0,
    propHeightY: 1.05,
    rewardPoints: 80,
    rewardXp: 35,
    titlePl: 'Zatrzymane schody ruchome / bramka ZTM',
    titleEn: 'Stopped Escalator / Jammed ZTM Gate',
    descPl: 'Pasażer nacisnął STOP awaryjny przy wyjściu na antresolę. Podejdź do pulpitu sterowania i zrestartuj napęd.',
    descEn: 'A passenger pressed emergency STOP near the mezzanine exit. Walk to the control pedestal and restart the drive.',
    actionPromptPl: '[E] Zrestartuj schody ruchome / odblokuj bramkę ZTM',
    actionPromptEn: '[E] Restart Escalator / Reset ZTM Fare Gate',
  },
  sos_phone: {
    kind: 'sos_phone',
    localXMultiplier: 3.45,
    localZOffsetM: -56.0,
    propHeightY: 1.38,
    rewardPoints: 90,
    rewardXp: 40,
    titlePl: 'Zgłoszenie na żółtym słupku SOS',
    titleEn: 'Yellow SOS Emergency Pillar Call',
    descPl: 'Aktywowano alarmowy telefon pasażerski na środku peronu. Podejdź do migającego słupka SOS i odbierz połączenie.',
    descEn: 'The platform emergency intercom is ringing. Approach the flashing yellow SOS pillar and answer the passenger.',
    actionPromptPl: '[E] Odbierz żółty telefon alarmowy SOS',
    actionPromptEn: '[E] Answer Yellow SOS Emergency Phone',
  },
  unattended_luggage: {
    kind: 'unattended_luggage',
    localXMultiplier: 3.15,
    localZOffsetM: -42.0,
    propHeightY: 0.45,
    rewardPoints: 180,
    rewardXp: 75,
    titlePl: 'Procedura: Pozostawiony bagaż bez opieki',
    titleEn: 'Procedure: Unattended Luggage Alert',
    descPl: 'Zauważono samotną walizkę na peronie! Rozstaw taśmę i pachołki [E], zgłoś wstrzymanie ruchu do OCC [R] i poczekaj na patrol.',
    descEn: 'Unattended suitcase spotted on platform! Deploy safety tape/cones [E], report station hold to OCC [R], and await patrol clear.',
    actionPromptPl: '[E] Rozstaw pachołki i taśmę bezpieczeństwa wokół bagażu',
    actionPromptEn: '[E] Deploy Safety Cones & Tape Around Luggage',
  },
  aed_psd_check: {
    kind: 'aed_psd_check',
    localXMultiplier: 2.65,
    localZOffsetM: -18.0,
    propHeightY: 1.32,
    rewardPoints: 85,
    rewardXp: 35,
    titlePl: 'Kontrola defibrylatora AED i skrajni peronu / PSD',
    titleEn: 'AED Defibrillator & Platform Edge / PSD Check',
    descPl: 'Przeprowadź rutynową kontrolę stanu gotowości defibrylatora AED oraz czystości skrajni peronu / czujników drzwi PSD.',
    descEn: 'Verify AED defibrillator readiness LED and inspect platform safety edge / PSD optical door sensors.',
    actionPromptPl: '[E] Potwierdź sprawność AED i czystość skrajni / PSD',
    actionPromptEn: '[E] Confirm AED Readiness & Platform / PSD Clear',
  },
};

export const STATION_DUTY_TASK_SEQUENCE: readonly StationDutyTaskKind[] = [
  'escalator_reset',
  'sos_phone',
  'unattended_luggage',
  'aed_psd_check',
];

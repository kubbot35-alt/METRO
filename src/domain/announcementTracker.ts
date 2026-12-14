import type { DoorSide, IAnnouncementState } from './types';

export interface IAnnouncementTracker {
  reset(): void;
  update(
    stationIndex: number,
    stationName: string,
    distanceToTargetM: number,
    speedKmh: number,
    dtSec: number,
    platformSide?: DoorSide,
    lineId?: string,
  ): void;
  triggerDoorClosingWarning?(stationName?: string): void;
  getCurrent(): IAnnouncementState | null;
}

const ANNOUNCEMENT_DURATION_SEC = 6.5;
const DOOR_CLOSING_DURATION_SEC = 4.2;
const DEPARTURE_SPEED_KMH = 2.5;
const ARRIVAL_TRIGGER_DIST_M = 125;

const MAJOR_TRANSFER_HUBS = new Set<string>([
  'Centrum',
  'Dworzec Wileński',
  'Dworzec Gdański',
  'Rondo Daszyńskiego',
  'Rondo ONZ',
  'Młociny',
  'Bemowo',
  'Karolin',
  'Bródno',
  'Kabaty',
  'Stadion Narodowy',
  'Dworzec Wschodni',
  'Rondo Wiatraczna',
  'Gocław',
]);

function buildNextSpokenText(stationName: string, lineId?: string): string {
  if (lineId === 'MUSEUM_NIGHT') {
    if (stationName === 'Kabaty') {
      return 'Witamy w zabytkowym składzie Serii 81 na przejeździe specjalnym Noc Muzeów! Następna stacja: Kabaty — początek historii warszawskiego metra z 1995 roku.';
    }
    if (stationName === 'Świętokrzyska') {
      return 'Następna stacja: Świętokrzyska. Za chwilę przejedziemy historyczną łącznicą z pierwszej na drugą linię metra!';
    }
    if (stationName === 'Centrum Nauki Kopernik') {
      return 'Następna stacja: Centrum Nauki Kopernik. Przed nami stromy zjazd tunelem pod dnem Wisły!';
    }
    if (stationName === 'Stadion Narodowy') {
      return 'Następna stacja: Stadion Narodowy. Zjazd łącznicą na nową linię M3 z automatycznymi drzwiami peronowymi PSD!';
    }
    return `Noc Muzeów — przejazd specjalny Serią 81. Następna stacja: ${stationName}.`;
  }
  if (stationName === 'Świętokrzyska') {
    const targetLine = lineId === 'M2' ? 'M1' : 'M2';
    return `Następna stacja: ${stationName}. Stacja przesiadkowa do drugiej linii metra. Przesiadka na linię ${targetLine}. Transfer to line ${targetLine}.`;
  }
  if (stationName === 'Stadion Narodowy') {
    const targetLine = lineId === 'M3' ? 'M2' : 'M3';
    return `Następna stacja: ${stationName}. Stacja przesiadkowa. Przesiadka na linię ${targetLine} oraz kolej podmiejską. Transfer to line ${targetLine}.`;
  }
  if (stationName === 'Dworzec Wschodni') {
    return `Następna stacja: ${stationName}. Możliwość przesiadki do pociągów dalekobieżnych i podmiejskich PKP. Next station: ${stationName}. Transfer to long-distance and suburban trains.`;
  }
  if (MAJOR_TRANSFER_HUBS.has(stationName)) {
    return `Następna stacja: ${stationName}. Next station: ${stationName}.`;
  }
  return `Następna stacja: ${stationName}`;
}

export class StationAnnouncementTracker implements IAnnouncementTracker {
  private current: IAnnouncementState | null = null;
  private nextId = 1;
  private announcedNextIndex = -1;
  private announcedArrivalIndex = -1;

  public reset(): void {
    this.current = null;
    this.announcedNextIndex = -1;
    this.announcedArrivalIndex = -1;
  }

  public update(
    stationIndex: number,
    stationName: string,
    distanceToTargetM: number,
    speedKmh: number,
    dtSec: number,
    platformSide?: DoorSide,
    lineId?: string,
  ): void {
    this.tickActive(dtSec);
    if (stationIndex !== this.announcedArrivalIndex && distanceToTargetM <= ARRIVAL_TRIGGER_DIST_M && distanceToTargetM > -15) {
      this.triggerArrivalAnnouncement(stationIndex, stationName, platformSide);
      return;
    }
    if (stationIndex !== this.announcedNextIndex && speedKmh >= DEPARTURE_SPEED_KMH && distanceToTargetM > ARRIVAL_TRIGGER_DIST_M) {
      this.announcedNextIndex = stationIndex;
      let text =
        lineId === 'MUSEUM_NIGHT'
          ? `NOC MUZEÓW (Seria 81) · Następna stacja: ${stationName}`
          : `Następna stacja: ${stationName}`;
      if (stationName === 'Świętokrzyska') {
        const targetLine = lineId === 'M2' ? 'M1' : 'M2';
        text =
          lineId === 'MUSEUM_NIGHT'
            ? `NOC MUZEÓW · ${stationName} · Przejazd łącznicą M1 → M2`
            : `Następna stacja: ${stationName} · Przesiadka na linię ${targetLine}`;
      } else if (stationName === 'Stadion Narodowy') {
        const targetLine = lineId === 'M3' ? 'M2' : 'M3';
        text =
          lineId === 'MUSEUM_NIGHT'
            ? `NOC MUZEÓW · ${stationName} · Przejazd łącznicą M2 → M3 (PSD)`
            : `Następna stacja: ${stationName} · Przesiadka na linię ${targetLine}`;
      } else if (stationName === 'Dworzec Wschodni') {
        text = `Następna stacja: ${stationName} · Przesiadka na pociągi PKP`;
      }
      const spoken = buildNextSpokenText(stationName, lineId);
      this.push(text, 'next', spoken, stationName, platformSide, ANNOUNCEMENT_DURATION_SEC);
    }
  }

  public triggerDoorClosingWarning(stationName?: string): void {
    this.push(
      'Uwaga, drzwi się zamykają',
      'door_closing',
      'Uwaga, drzwi zamykają się. Proszę odsunąć się od drzwi.',
      stationName,
      undefined,
      DOOR_CLOSING_DURATION_SEC,
    );
  }

  private triggerArrivalAnnouncement(stationIndex: number, stationName: string, platformSide?: DoorSide): void {
    this.announcedArrivalIndex = stationIndex;
    this.announcedNextIndex = stationIndex;
    const sideLabel = platformSide === 'right' ? 'Peron po PRAWEJ [E]' : 'Peron po LEWEJ [Q]';
    const sideSpoken = platformSide === 'right' ? 'Peron po prawej stronie.' : 'Peron po lewej stronie.';
    const displayText = platformSide ? `Stacja: ${stationName} · ${sideLabel}` : `Stacja: ${stationName}`;
    const spokenText = platformSide
      ? `Stacja: ${stationName}. Proszę odsunąć się od krawędzi peronu. ${sideSpoken}`
      : `Stacja: ${stationName}. Proszę odsunąć się od krawędzi peronu.`;
    this.push(displayText, 'arrival', spokenText, stationName, platformSide, ANNOUNCEMENT_DURATION_SEC);
  }

  public getCurrent(): IAnnouncementState | null {
    return this.current;
  }

  private tickActive(dtSec: number): void {
    if (!this.current) {
      return;
    }
    const remainingSec = this.current.remainingSec - dtSec;
    this.current = remainingSec <= 0 ? null : { ...this.current, remainingSec };
  }

  private push(
    text: string,
    kind: 'next' | 'arrival' | 'door_closing',
    spokenText: string,
    stationName?: string,
    platformSide?: DoorSide,
    durationSec = ANNOUNCEMENT_DURATION_SEC,
  ): void {
    this.current = {
      id: this.nextId,
      text,
      spokenText,
      stationName,
      platformSide,
      kind,
      remainingSec: durationSec,
    };
    this.nextId += 1;
  }
}

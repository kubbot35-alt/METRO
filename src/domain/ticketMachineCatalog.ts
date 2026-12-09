import {
  getStationHallWallBounds,
  STATION_NORTH_ESC_TOP_Z,
  STATION_SOUTH_ESC_TOP_Z,
} from './stationMezzanineGeometry';
import type { PlatformLayout } from './types';

export type TicketOfferId = 'single_20m' | 'single_75m' | 'day_zone1' | 'weekend_zone1' | 'som_pass';
export type TicketPaymentMethod = 'card' | 'blik' | 'cash';

export interface ITicketOffer {
  readonly id: TicketOfferId;
  readonly namePl: string;
  readonly nameEn: string;
  readonly detailPl: string;
  readonly detailEn: string;
  readonly pricePln: number;
  readonly durationMin: number;
  readonly zoneLabel: string;
}

export interface IPurchasedMetroTicket {
  readonly code: string;
  readonly offerId: TicketOfferId;
  readonly namePl: string;
  readonly nameEn: string;
  readonly pricePln: number;
  readonly zoneLabel: string;
  readonly stationName: string;
  readonly issuedClock: string;
  readonly validUntilClock: string;
  readonly paymentMethod: TicketPaymentMethod;
}

export interface IMezzanineMachinePos {
  readonly x: number;
  readonly stationRelZ: number;
  readonly end: 'north' | 'south';
}

export const WTP_TICKET_OFFERS: readonly ITicketOffer[] = [
  {
    id: 'single_20m',
    namePl: 'Bilet 20-minutowy (Normalny)',
    nameEn: '20-Minute Ticket (Standard)',
    detailPl: 'Strefa 1 + 2 · Ważny 20 min od skasowania',
    detailEn: 'Zone 1 + 2 · Valid 20 min from validation',
    pricePln: 3.4,
    durationMin: 20,
    zoneLabel: 'STREFA 1+2',
  },
  {
    id: 'single_75m',
    namePl: 'Bilet 75-minutowy Jednorazowy',
    nameEn: '75-Minute Single Transfer Ticket',
    detailPl: 'Strefa 1 · Metro, tramwaje, autobusy i SKM',
    detailEn: 'Zone 1 · Metro, trams, buses & SKM rail',
    pricePln: 4.4,
    durationMin: 75,
    zoneLabel: 'STREFA 1',
  },
  {
    id: 'day_zone1',
    namePl: 'Bilet Dobowy 24h',
    nameEn: '24-Hour Day Pass',
    detailPl: 'Strefa 1 · Nielimitowane przejazdy WTP przez 24h',
    detailEn: 'Zone 1 · Unlimited WTP rides for 24 hours',
    pricePln: 15.0,
    durationMin: 1440,
    zoneLabel: 'STREFA 1 · 24H',
  },
  {
    id: 'weekend_zone1',
    namePl: 'Bilet Weekendowy',
    nameEn: 'Weekend Pass',
    detailPl: 'Strefa 1 + 2 · Pt 19:00 – Pn 08:00',
    detailEn: 'Zone 1 + 2 · Fri 19:00 – Mon 08:00',
    pricePln: 24.0,
    durationMin: 3660,
    zoneLabel: 'STREFA 1+2 · WKND',
  },
  {
    id: 'som_pass',
    namePl: 'Karta Miejska / Przepustka SOM',
    nameEn: 'Warsaw City Card / SOM Duty Pass',
    detailPl: 'Bez limitu · Otwiera wszystkie bramki ZTM na stacji',
    detailEn: 'Unlimited · Unlocks all ZTM fare gates',
    pricePln: 0,
    durationMin: 43200,
    zoneLabel: 'WKM / SOM',
  },
];

export function getMezzanineTicketMachinePositions(layout: PlatformLayout): readonly IMezzanineMachinePos[] {
  const { leftWallX, rightWallX, midX } = getStationHallWallBounds(layout);
  const width = rightWallX - leftWallX;
  const flankX = Math.min(width * 0.42, 6.4);
  const northZ = STATION_NORTH_ESC_TOP_Z - 11.5;
  const southZ = STATION_SOUTH_ESC_TOP_Z + 11.5;
  return [
    { x: midX - flankX, stationRelZ: northZ, end: 'north' },
    { x: midX + flankX, stationRelZ: northZ, end: 'north' },
    { x: midX - flankX, stationRelZ: southZ, end: 'south' },
    { x: midX + flankX, stationRelZ: southZ, end: 'south' },
  ];
}

export function isNearMezzanineTicketMachine(
  x: number,
  stationRelZ: number,
  layout: PlatformLayout,
  maxDistM = 3.25,
): boolean {
  const machines = getMezzanineTicketMachinePositions(layout);
  for (let i = 0; i < machines.length; i += 1) {
    if (Math.hypot(x - machines[i].x, stationRelZ - machines[i].stationRelZ) <= maxDistM) {
      return true;
    }
  }
  return false;
}

function formatClockFromMinutes(totalMinutes: number): string {
  const wrapped = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function issueMetroTicket(
  offerId: TicketOfferId,
  paymentMethod: TicketPaymentMethod,
  stationName: string,
  simClockMinutes: number,
  serialSeed: number,
): IPurchasedMetroTicket {
  const offer = WTP_TICKET_OFFERS.find((o) => o.id === offerId) ?? WTP_TICKET_OFFERS[1];
  const serial = String(1000 + (Math.abs(Math.floor(serialSeed)) % 9000));
  return {
    code: `WTP-${serial}-${offer.id === 'som_pass' ? 'WKM' : 'Z1'}`,
    offerId: offer.id,
    namePl: offer.namePl,
    nameEn: offer.nameEn,
    pricePln: offer.pricePln,
    zoneLabel: offer.zoneLabel,
    stationName,
    issuedClock: formatClockFromMinutes(simClockMinutes),
    validUntilClock: formatClockFromMinutes(simClockMinutes + offer.durationMin),
    paymentMethod,
  };
}

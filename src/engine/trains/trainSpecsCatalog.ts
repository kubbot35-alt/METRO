import type { TrainModelId } from '../types/trainTypes';

export interface ITrainTechnicalSpecs {
  readonly id: TrainModelId;
  readonly maxSpeedKmh: number;
  readonly lengthMeters: number;
  readonly carsLabelPl: string;
  readonly carsLabelEn: string;
  readonly propulsionPl: string;
  readonly propulsionEn: string;
  readonly massTons: number;
  readonly manufacturer: string;
}

const SPECS_BY_ID: Readonly<Record<TrainModelId, ITrainTechnicalSpecs>> = {
  varsovia: {
    id: 'varsovia',
    maxSpeedKmh: 90,
    lengthMeters: 118.2,
    carsLabelPl: '6 wagonów · Jednoprzestrzenny',
    carsLabelEn: '6 Cars · Open Gangway',
    propulsionPl: 'Asynchroniczny AC + rekuperacja + LED SIP',
    propulsionEn: 'AC Asynchronous + Regen + LED SIP',
    massTons: 192,
    manufacturer: 'Škoda Transportation',
  },
  inspiro: {
    id: 'inspiro',
    maxSpeedKmh: 90,
    lengthMeters: 117.7,
    carsLabelPl: '6 wagonów · Jednoprzestrzenny',
    carsLabelEn: '6 Cars · Open Gangway',
    propulsionPl: 'Falownik IGBT + hamowanie odzyskowe',
    propulsionEn: 'IGBT Inverter + Regenerative Brake',
    massTons: 196,
    manufacturer: 'Siemens Mobility / Newag',
  },
  alstom: {
    id: 'alstom',
    maxSpeedKmh: 90,
    lengthMeters: 116.7,
    carsLabelPl: '6 wagonów · Skład klasyczny M1',
    carsLabelEn: '6 Cars · Iconic M1 Consist',
    propulsionPl: 'Falownik ONIX IGBT (wielostopniowy) + ED',
    propulsionEn: 'ONIX Multi-Stage IGBT Inverter + ED Brake',
    massTons: 178,
    manufacturer: 'Alstom Konstal (Metropolis 98B)',
  },
  seria81: {
    id: 'seria81',
    maxSpeedKmh: 90,
    lengthMeters: 115.2,
    carsLabelPl: '6 wagonów · Przejścia służbowe',
    carsLabelEn: '6 Cars · Separate Coaches',
    propulsionPl: 'Rozruch oporowy DC · Styczniki elektropneum.',
    propulsionEn: 'DC Resistor Camshaft · Pneumatic Contactor',
    massTons: 204,
    manufacturer: 'Metrowagonmasz (81-717.3)',
  },
};

export function getTrainTechnicalSpecs(id: TrainModelId): ITrainTechnicalSpecs {
  return SPECS_BY_ID[id] ?? SPECS_BY_ID.inspiro;
}

import type { ChallengeId, TrainModelId } from '../../engine/types';

export interface ILocalizedTrainSpec {
  readonly subtitle: string;
  readonly description: string;
  readonly accelLabel: string;
  readonly brakeLabel: string;
}

export interface ILocalizedChallengeSpec {
  readonly title: string;
  readonly shortLabel: string;
  readonly badge: string;
  readonly description: string;
  readonly objectiveSummary: string;
}

export const TRAIN_EN: Record<TrainModelId, ILocalizedTrainSpec> = {
  seria81: {
    subtitle: 'Classic · 1989',
    description:
      'Heavy steel classic consist. Slower acceleration, longer braking distance, deep motor roar, and an analog cab gauge.',
    accelLabel: 'Moderate',
    brakeLabel: 'Longer distance',
  },
  inspiro: {
    subtitle: 'Modern · 2013',
    description:
      'Lightweight aluminum consist. Dynamic acceleration, crisp brakes, smooth IGBT inverter hum, and digital LED/LCD cockpit.',
    accelLabel: 'Dynamic',
    brakeLabel: 'Very responsive',
  },
  alstom: {
    subtitle: 'Iconic ONIX · 2000',
    description:
      'Warsaw Line M1 legend with a curved composite front mask, iconic multi-stage ONIX inverter sound, and ergonomic cab with analog reserve gauge.',
    accelLabel: 'ONIX Stepped',
    brakeLabel: 'Electrodynamic',
  },
  varsovia: {
    subtitle: 'Flagship · 2022',
    description:
      'Newest open-gangway Warsaw train. Ultra-smooth launch, quiet regenerative braking, futuristic inverter, and 3-screen glass cab.',
    accelLabel: 'Ultra-smooth',
    brakeLabel: 'Regenerative',
  },
};

export const CHALLENGE_EN: Record<ChallengeId, ILocalizedChallengeSpec> = {
  inverter_fault: {
    title: 'Inverter Failure',
    shortLabel: '60% Power · On Time',
    badge: '60% POWER',
    description:
      'Reduced traction power (60% max) on M1. Reach the terminus with average delay under 15 seconds.',
    objectiveSummary: 'Power capped at 60% · Target: avg. delay ≤ 15 s',
  },
  technical_run: {
    title: 'Technical Non-Stop Run',
    shortLabel: 'No Stops · ≤ 40 km/h',
    badge: 'NON-STOP',
    description:
      'Empty technical transfer across the line. Pass every station without stopping at ≤ 40 km/h.',
    objectiveSummary: 'No boarding · Pass platforms ≤ 40 km/h',
  },
  black_series: {
    title: 'Black Series',
    shortLabel: 'Rush Hour · Faults',
    badge: 'EXTREME',
    description:
      'Peak rush hour, frequent red signals, double door-fault chance, and faster Czuwak vigilance checks.',
    objectiveSummary: 'Rush hour · Frequent red signals, door faults & Czuwak',
  },
  night_service: {
    title: 'Night Service (Inspection)',
    shortLabel: '02:30 · Crews ≤20 km/h + Horn',
    badge: '02:30 SERVICE',
    description:
      'Overnight maintenance window with no passengers, dimmed stations with warning beacons, and track crews. Pass every crew at ≤ 20 km/h after sounding the horn [H].',
    objectiveSummary: '02:30 · No passengers · Track crews: ≤ 20 km/h + Horn [H]',
  },
  rescue_towing: {
    title: 'Rescue Towing (Technical Assist)',
    shortLabel: 'Tunnel 10→5 km/h · Couple [G] · 2x Mass',
    badge: 'COUPLE [G] · 30 KM/H',
    description:
      'Technical rescue train without passengers. Approach the disabled consist in the tunnel (10 km/h from 100 m, ≤ 5 km/h on the last 15 m), lock the Scharfenberg coupler [G], and push both trains (2x mass, max 30 km/h) to the target station.',
    objectiveSummary: 'Approach ≤ 5 km/h · Scharfenberg Coupler [G] · Tow 2x mass ≤ 30 km/h',
  },
  stadium_match: {
    title: 'Match at Narodowy (M2)',
    shortLabel: '23:30 · 100% Load (280 t) · Tight Headway',
    badge: 'STADIUM · 280 T',
    description:
      'Post-match evening crowd dispersal on Line M2. A huge fan surge boards at Stadion Narodowy (train mass climbs to 280 t!), extending braking distances behind a tight leading train.',
    objectiveSummary: 'Line M2 · Full Crush Load (280 t) · Delay ≤ 25 s & Comfort ≥ 70%',
  },
  homologation_test: {
    title: 'Homologation & Braking Test Run',
    shortLabel: '0→80 km/h · 80→0 Brake Test · 750V Zone',
    badge: 'HOMOLOGATION +350 XP',
    description:
      'Depart from STP Karolin or STP Kabaty in an instrumented empty consist loaded with water ballast tanks. Complete 3 dynamic acceptance stages: 0→80 km/h traction sprint, 80→0 km/h braking distance test, and 750V dead-zone thermal check.',
    objectiveSummary: 'Stage 1: 0→80 km/h · Stage 2: 80→0 km/h Brake Test · Stage 3: 750V Zone & Discs ≤ 295°C',
  },
  rescue_vistula_m2: {
    title: 'Vistula Sub-River Rescue Towing (M2)',
    shortLabel: 'Under Vistula · Coupler Cam [8] · 12 Cars',
    badge: 'TOWING 2.0 · M2',
    description:
      'Haul a disabled consist out of the steep sub-river tunnel beneath the Vistula on Line M2. Use Coupler Cam [8] to close at 1–3 km/h, lock the Scharfenberg coupler [G], and climb the grade with 12 cars (2× mass).',
    objectiveSummary: 'Coupler Cam [8] · 1–3 km/h Couple [G] · Haul 12 Cars ≤ 30 km/h',
  },
  museum_night: {
    title: 'Museum Night in the Metro',
    shortLabel: 'Vintage Seria 81 · M1 → M2 → M3 PSD',
    badge: 'MUSEUM NIGHT',
    description:
      'Late-evening heritage special run in vintage Seria 81 from STP Kabaty across M1, through the Świętokrzyska connector onto M2 under the Vistula, and via Stadion Narodowy onto future Line M3 with PSD.',
    objectiveSummary: 'Seria 81 · Tri-Line Heritage Route (M1 → M2 → M3 PSD)',
  },
  depot_shunting: {
    title: 'Depot Shunting Duty (Wash 3D & Wheel Lathe)',
    shortLabel: 'STP Kabaty/Karolin · Wash ≤5 km/h · Lathe',
    badge: 'SHUNTING 2.0',
    description:
      'Complete depot shunting duty at STP Kabaty or STP Karolin: stop on the Underfloor Wheel Lathe (-94 m) to reprofile wheel flats to 100%, open the segmented overhead gates via Radio Ch.3 [R] or Horn [H], and crawl through the 3D Automatic Train Wash at ≤ 5 km/h with wipers [X] on.',
    objectiveSummary: 'Underfloor Wheel Lathe (-94 m) · Overhead Gates [R/H] · 3D Train Wash ≤ 5 km/h',
  },
  tunnel_evacuation: {
    title: 'Tunnel Passenger Evacuation Protocol',
    shortLabel: 'Stop 0 km/h · PA Ch.4 · OCC 0V · Ramp [E]',
    badge: 'EVACUATION 3D',
    description:
      'Emergency tunnel crisis requiring full 3-step passenger evacuation: (1) Stop the train (0 km/h), switch on emergency lighting, and broadcast the PA evacuation announcement on Radio Ch.4; (2) Request OCC 750V 3rd-rail cutoff on Ch.1/2 and wait for 0V confirmation; (3) Deploy the 3D evacuation ramp [E] and evacuate 48 passengers onto the tunnel walkway.',
    objectiveSummary: 'Step 1: Stop + Emergency Lights + PA Ch.4 · Step 2: OCC 0V · Step 3: Ramp [E] (48 pax)',
  },
};

export type IntercomCallTopicId = 'passenger_fainting' | 'underfloor_smoke' | 'door_obstruction_alarm';
export type TunnelEvacuationStepId =
  | 'inactive'
  | 'step1_stop_lights_pa'
  | 'step2_occ_750v_cutoff'
  | 'step3_walkway_evacuate'
  | 'completed';

export interface IIntercomDialogueChoice {
  readonly index: 0 | 1 | 2;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly isOptimal: boolean;
  readonly pointsDelta: number;
  readonly responseFeedbackPl: string;
  readonly responseFeedbackEn: string;
  readonly triggersTunnelEvacuation?: boolean;
}

export interface IPassengerIntercomState {
  readonly ringing: boolean;
  readonly activeTopic: IntercomCallTopicId | null;
  readonly carNumber: number;
  readonly callerQuotePl: string;
  readonly callerQuoteEn: string;
  readonly choices: readonly IIntercomDialogueChoice[];
  readonly resolvedCallsCount: number;
  readonly lastOutcomePl: string;
  readonly lastOutcomeEn: string;
}

export interface ITunnelEvacuationState {
  readonly active: boolean;
  readonly step: TunnelEvacuationStepId;
  readonly trainStoppedAndBraked: boolean;
  readonly emergencyTunnelLightsOn: boolean;
  readonly paEvacuationBroadcasted: boolean;
  readonly step1Completed: boolean;
  readonly occCutoffRequested: boolean;
  readonly thirdRailDeenergized0V: boolean;
  readonly step2Completed: boolean;
  readonly rampDeployed: boolean;
  readonly evacuatedCount: number;
  readonly totalToEvacuate: number;
  readonly completed: boolean;
  readonly statusMessagePl: string;
  readonly statusMessageEn: string;
}

interface IIntercomTopicSpec {
  readonly topic: IntercomCallTopicId;
  readonly defaultCar: number;
  readonly quotePl: string;
  readonly quoteEn: string;
  readonly choices: readonly IIntercomDialogueChoice[];
}

const INTERCOM_TOPICS: Readonly<Record<IntercomCallTopicId, IIntercomTopicSpec>> = {
  passenger_fainting: {
    topic: 'passenger_fainting',
    defaultCar: 4,
    quotePl: 'Pasażer (Wagon #4): „Panie maszynisto! Ktoś zasłabł przy środkowych drzwiach, potrzebna pomoc medyczna!”',
    quoteEn: 'Passenger (Car #4): "Driver! Someone fainted near the center doors, we need medical assistance!"',
    choices: [
      {
        index: 0,
        labelPl: '1. „Przyjąłem, dojeżdżamy do najbliższej stacji — wzywam zespół ratownictwa przez OCC i SOM.”',
        labelEn: '1. "Copy, proceeding to the next station — requesting medical crew via OCC and SOM."',
        isOptimal: true,
        pointsDelta: 100,
        responseFeedbackPl: 'Wzorowa procedura! Zgłoszono zasłabnięcie do OCC — patrol SOM i ratownicy czekają na peronie (+100 pkt).',
        responseFeedbackEn: 'Exemplary procedure! Reported medical emergency to OCC — SOM and paramedics waiting on platform (+100 pts).',
      },
      {
        index: 1,
        labelPl: '2. „Proszę ułożyć poszkodowanego w pozycji bezpiecznej, za minutę otworzę drzwi na peronie.”',
        labelEn: '2. "Place the passenger in recovery position, doors will open at the platform in one minute."',
        isOptimal: true,
        pointsDelta: 65,
        responseFeedbackPl: 'Pasażerowie zabezpieczyli poszkodowanego do czasu wjazdu na stację (+65 pkt).',
        responseFeedbackEn: 'Passengers assisted the rider until station arrival (+65 pts).',
      },
      {
        index: 2,
        labelPl: '3. „Zatrzymuję pociąg natychmiast w tunelu!” (Błąd: utrudnia dostęp karetki)',
        labelEn: '3. "Stopping train immediately inside the tunnel!" (Error: delays paramedic access)',
        isOptimal: false,
        pointsDelta: -40,
        responseFeedbackPl: 'Błąd procedury! Przy zasłabnięciu zawsze dociągnij skład do peronu stacji dla ratowników (-40 pkt).',
        responseFeedbackEn: 'Procedure error! For medical emergencies, always reach the next station platform for paramedics (-40 pts).',
      },
    ],
  },
  underfloor_smoke: {
    topic: 'underfloor_smoke',
    defaultCar: 2,
    quotePl: 'Pasażer (Wagon #2): „W drugim wagonie czuć swąd dymu spod podłogi i widać iskry za oknem w tunelu!”',
    quoteEn: 'Passenger (Car #2): "We smell smoke under the floor of Car #2 and saw sparks outside in the tunnel!"',
    choices: [
      {
        index: 0,
        labelPl: '1. „Zachowajcie spokój! Wdrażam procedurę ewakuacji w tunelu i żądam odcięcia 750V w OCC.”',
        labelEn: '1. "Stay calm! Initiating tunnel evacuation protocol and requesting 750V cutoff from OCC."',
        isOptimal: true,
        pointsDelta: 120,
        responseFeedbackPl: 'Alarm zadymienia potwierdzony (+120 pkt) — wykonaj 3-etapowy Protokół Ewakuacji Pasażerów w Tunelu!',
        responseFeedbackEn: 'Smoke alarm confirmed (+120 pts) — execute the 3-step Tunnel Passenger Evacuation Protocol!',
        triggersTunnelEvacuation: true,
      },
      {
        index: 1,
        labelPl: '2. „Przejdźcie do sąsiednich wagonów, sprawdzam diagnostykę falownika w TCMS [T].”',
        labelEn: '2. "Move to adjacent cars while I inspect inverter diagnostics in TCMS [T]."',
        isOptimal: true,
        pointsDelta: 80,
        responseFeedbackPl: 'Pasażerowie przeszli do bezpiecznej części składu — sprawdź temperaturę w TCMS (+80 pkt).',
        responseFeedbackEn: 'Passengers moved to adjacent cars — check temperatures in TCMS (+80 pts).',
      },
      {
        index: 2,
        labelPl: '3. „To tylko pył z klocków hamulcowych, proszę nie blokować interkomu.”',
        labelEn: '3. "That is just brake dust, please do not block the intercom."',
        isOptimal: false,
        pointsDelta: -50,
        responseFeedbackPl: 'Zignorowanie zgłoszenia o zadymieniu w tunelu narusza przepisy BHP (-50 pkt)!',
        responseFeedbackEn: 'Ignoring a tunnel smoke report violates safety regulations (-50 pts)!',
      },
    ],
  },
  door_obstruction_alarm: {
    topic: 'door_obstruction_alarm',
    defaultCar: 5,
    quotePl: 'Pasażer (Wagon #5): „Plecak utknął w uszczelce drzwi piątego wagonu, nie możemy go wyciągnąć!”',
    quoteEn: 'Passenger (Car #5): "A backpack is jammed in Car #5 door seal, we cannot pull it free!"',
    choices: [
      {
        index: 0,
        labelPl: '1. „Już odblokowuję rygiel z kabiny i nadaję komunikat PA — proszę odsunąć się od drzwi.”',
        labelEn: '1. "Releasing door lock from cab and broadcasting PA — please stand clear of the doors."',
        isOptimal: true,
        pointsDelta: 90,
        responseFeedbackPl: 'Prawidłowa reakcja! Rygiel drzwi Wagonu #5 zwolniony bezpiecznie (+90 pkt).',
        responseFeedbackEn: 'Correct response! Car #5 door latch safely released (+90 pts).',
      },
      {
        index: 1,
        labelPl: '2. „Zablokuję te drzwi serwisowo w TCMS [T], proszę korzystać z sąsiednich drzwi.”',
        labelEn: '2. "I will isolate this doorway in TCMS [T], please use the adjacent doors."',
        isOptimal: true,
        pointsDelta: 75,
        responseFeedbackPl: 'Drzwi oznaczone do izolacji serwisowej w TCMS 2.0 (+75 pkt).',
        responseFeedbackEn: 'Doorway marked for service isolation in TCMS 2.0 (+75 pts).',
      },
      {
        index: 2,
        labelPl: '3. „Szarpnijcie mocniej podczas jazdy!”',
        labelEn: '3. "Pull harder while we are moving!"',
        isOptimal: false,
        pointsDelta: -35,
        responseFeedbackPl: 'Niebezpieczna porada dla pasażera przy ruszającym składzie (-35 pkt).',
        responseFeedbackEn: 'Unsafe advice to passenger on a moving consist (-35 pts).',
      },
    ],
  },
};

export class PassengerIntercomAndEvacuationSystem {
  private ringing = false;
  private activeTopic: IntercomCallTopicId | null = null;
  private carNumber = 4;
  private resolvedCallsCount = 0;
  private lastOutcomePl = '';
  private lastOutcomeEn = '';
  private evacActive = false;
  private evacStep: TunnelEvacuationStepId = 'inactive';
  private trainStoppedAndBraked = false;
  private emergencyTunnelLightsOn = false;
  private paEvacuationBroadcasted = false;
  private occCutoffRequested = false;
  private thirdRailDeenergized0V = false;
  private rampDeployed = false;
  private evacuatedFloat = 0;
  private readonly totalToEvacuate = 48;

  public reset(): void {
    this.ringing = false;
    this.activeTopic = null;
    this.carNumber = 4;
    this.resolvedCallsCount = 0;
    this.lastOutcomePl = '';
    this.lastOutcomeEn = '';
    this.evacActive = false;
    this.evacStep = 'inactive';
    this.trainStoppedAndBraked = false;
    this.emergencyTunnelLightsOn = false;
    this.paEvacuationBroadcasted = false;
    this.occCutoffRequested = false;
    this.thirdRailDeenergized0V = false;
    this.rampDeployed = false;
    this.evacuatedFloat = 0;
  }

  public triggerIntercomCall(topic: IntercomCallTopicId = 'passenger_fainting', carNumber?: number): boolean {
    const spec = INTERCOM_TOPICS[topic];
    this.ringing = true;
    this.activeTopic = topic;
    this.carNumber = carNumber && carNumber >= 1 && carNumber <= 6 ? carNumber : spec.defaultCar;
    return true;
  }

  public selectIntercomChoice(choiceIndex: 0 | 1 | 2) {
    if (!this.activeTopic) {
      return { accepted: false, pointsDelta: 0, feedbackPl: '', feedbackEn: '', startEvacuationNow: false };
    }
    const spec = INTERCOM_TOPICS[this.activeTopic];
    const choice = spec.choices[choiceIndex] ?? spec.choices[0];
    this.ringing = false;
    this.activeTopic = null;
    this.resolvedCallsCount += 1;
    this.lastOutcomePl = choice.responseFeedbackPl;
    this.lastOutcomeEn = choice.responseFeedbackEn;
    const startEvac = Boolean(choice.triggersTunnelEvacuation);
    if (startEvac) this.startTunnelEvacuationCrisis();
    return {
      accepted: true,
      pointsDelta: choice.pointsDelta,
      feedbackPl: choice.responseFeedbackPl,
      feedbackEn: choice.responseFeedbackEn,
      startEvacuationNow: startEvac,
    };
  }

  public startTunnelEvacuationCrisis(): boolean {
    if (this.evacActive && this.evacStep !== 'completed') return false;
    this.evacActive = true;
    this.evacStep = 'step1_stop_lights_pa';
    this.trainStoppedAndBraked = false;
    this.emergencyTunnelLightsOn = false;
    this.paEvacuationBroadcasted = false;
    this.occCutoffRequested = false;
    this.thirdRailDeenergized0V = false;
    this.rampDeployed = false;
    this.evacuatedFloat = 0;
    return true;
  }

  public toggleEmergencyTunnelLights(): boolean {
    this.emergencyTunnelLightsOn = !this.emergencyTunnelLightsOn;
    return this.emergencyTunnelLightsOn;
  }

  public markEvacuationPaBroadcasted(): boolean {
    if (!this.evacActive) return false;
    this.paEvacuationBroadcasted = true;
    return true;
  }

  public requestOcc750vCutoff(): { readonly accepted: boolean; readonly messagePl: string; readonly messageEn: string } {
    if (!this.evacActive) {
      return { accepted: false, messagePl: 'Brak aktywnej procedury ewakuacji w tunelu.', messageEn: 'No active tunnel evacuation procedure.' };
    }
    if (!this.trainStoppedAndBraked) {
      return {
        accepted: false,
        messagePl: 'OCC: Najpierw zatrzymaj skład (0 km/h) i zabezpiecz hamulec postojowy!',
        messageEn: 'OCC: Stop the train (0 km/h) and secure the holding brake first!',
      };
    }
    this.occCutoffRequested = true;
    this.thirdRailDeenergized0V = true;
    this.emergencyTunnelLightsOn = true;
    if (this.evacStep === 'step1_stop_lights_pa' || this.evacStep === 'step2_occ_750v_cutoff') {
      this.evacStep = 'step3_walkway_evacuate';
    }
    return {
      accepted: true,
      messagePl: 'OCC potwierdza: Napięcie 750V w 3. szynie ODŁĄCZONE (0V), ruch na torze sąsiednim wstrzymany! Wyjdź [C] z latarką [F] i rozłóż trap ewakuacyjny [E].',
      messageEn: 'OCC confirmed: 750V third rail DE-ENERGIZED (0V), adjacent track held! Exit cab [C] with flashlight [F] and deploy evacuation ramp [E].',
    };
  }

  public deployEvacuationRamp(): { readonly deployed: boolean; readonly messagePl: string; readonly messageEn: string } {
    if (!this.evacActive) {
      return { deployed: false, messagePl: 'Brak aktywnej ewakuacji w tunelu.', messageEn: 'No active tunnel evacuation.' };
    }
    if (!this.thirdRailDeenergized0V) {
      return {
        deployed: false,
        messagePl: 'ZAGROŻENIE ŻYCIA 750V! Najpierw zażądaj odcięcia zasilania 3. szyny przez Radio OCC [R] (czekaj na 0V w TCMS)!',
        messageEn: '750V HAZARD! Request 3rd-rail power cut-off via OCC Radio [R] first (wait for 0V in TCMS)!',
      };
    }
    this.rampDeployed = true;
    this.evacStep = 'step3_walkway_evacuate';
    return {
      deployed: true,
      messagePl: 'Trap ewakuacyjny rozłożony na kładkę! Pasażerowie opuszczają skład w kierunku najbliższej stacji...',
      messageEn: 'Evacuation ramp deployed onto walkway! Passengers are evacuating toward the nearest station...',
    };
  }

  public step(speedKmh: number, brakeSecured: boolean, dtSec: number): { readonly completedNow: boolean; readonly bonusPoints: number } {
    if (!this.evacActive || this.evacStep === 'completed') return { completedNow: false, bonusPoints: 0 };
    const dt = Math.max(0, Math.min(dtSec, 0.05));
    this.trainStoppedAndBraked = speedKmh <= 0.35 && brakeSecured;
    if (this.evacStep === 'step1_stop_lights_pa' && this.trainStoppedAndBraked && this.emergencyTunnelLightsOn && this.paEvacuationBroadcasted) {
      this.evacStep = 'step2_occ_750v_cutoff';
    }
    if (this.rampDeployed && this.thirdRailDeenergized0V) {
      this.evacuatedFloat = Math.min(this.totalToEvacuate, this.evacuatedFloat + dt * 9.6);
      if (this.evacuatedFloat >= this.totalToEvacuate) {
        this.evacStep = 'completed';
        return { completedNow: true, bonusPoints: 300 };
      }
    }
    return { completedNow: false, bonusPoints: 0 };
  }

  public getIntercomState(): IPassengerIntercomState {
    const spec = this.activeTopic ? INTERCOM_TOPICS[this.activeTopic] : null;
    return {
      ringing: this.ringing,
      activeTopic: this.activeTopic,
      carNumber: this.carNumber,
      callerQuotePl: spec?.quotePl ?? '',
      callerQuoteEn: spec?.quoteEn ?? '',
      choices: spec?.choices ?? [],
      resolvedCallsCount: this.resolvedCallsCount,
      lastOutcomePl: this.lastOutcomePl,
      lastOutcomeEn: this.lastOutcomeEn,
    };
  }

  public getEvacuationState(): ITunnelEvacuationState {
    const step1Done = this.trainStoppedAndBraked && this.emergencyTunnelLightsOn && this.paEvacuationBroadcasted;
    const step2Done = this.thirdRailDeenergized0V;
    const count = Math.min(this.totalToEvacuate, Math.floor(this.evacuatedFloat));
    return {
      active: this.evacActive,
      step: this.evacStep,
      trainStoppedAndBraked: this.trainStoppedAndBraked,
      emergencyTunnelLightsOn: this.emergencyTunnelLightsOn,
      paEvacuationBroadcasted: this.paEvacuationBroadcasted,
      step1Completed: step1Done,
      occCutoffRequested: this.occCutoffRequested,
      thirdRailDeenergized0V: this.thirdRailDeenergized0V,
      step2Completed: step2Done,
      rampDeployed: this.rampDeployed,
      evacuatedCount: count,
      totalToEvacuate: this.totalToEvacuate,
      completed: this.evacStep === 'completed',
      statusMessagePl: this.resolveStatusPl(count),
      statusMessageEn: this.resolveStatusEn(count),
    };
  }

  private resolveStatusPl(count: number): string {
    if (!this.evacActive) return '';
    if (this.evacStep === 'completed') return `Ewakuacja zakończona bezpiecznie (${this.totalToEvacuate}/${this.totalToEvacuate} pasażerów na peronie)!`;
    if (this.rampDeployed) return `Trwa ewakuacja kładką z latarką [F]: ${count}/${this.totalToEvacuate} pasażerów...`;
    if (this.thirdRailDeenergized0V) return 'Krok 3/3: 3. szyna = 0V BEZPIECZNIE — wyjdź [C] z latarką [F] i rozłóż trap ewakuacyjny [E]!';
    if (this.evacStep === 'step2_occ_750v_cutoff') return 'Krok 2/3: Zażądaj odcięcia 750V w 3. szynie i wstrzymania ruchu przez Radio OCC [R · Kanał 1/2]!';
    return 'Krok 1/3: Zatrzymaj skład (0 km/h), włącz oświetlenie awaryjne tunelu i nadaj komunikat PA [R · Kanał 4]!';
  }

  private resolveStatusEn(count: number): string {
    if (!this.evacActive) return '';
    if (this.evacStep === 'completed') return `Evacuation completed safely (${this.totalToEvacuate}/${this.totalToEvacuate} passengers on platform)!`;
    if (this.rampDeployed) return `Evacuating along walkway with flashlight [F]: ${count}/${this.totalToEvacuate} passengers...`;
    if (this.thirdRailDeenergized0V) return 'Step 3/3: 3rd rail = 0V SAFE — exit cab [C] with flashlight [F] and deploy evacuation ramp [E]!';
    if (this.evacStep === 'step2_occ_750v_cutoff') return 'Step 2/3: Request 750V 3rd-rail cutoff & adjacent track hold via OCC Radio [R · CH 1/2]!';
    return 'Step 1/3: Stop train (0 km/h), switch on emergency tunnel lighting, and broadcast PA [R · CH 4]!';
  }
}

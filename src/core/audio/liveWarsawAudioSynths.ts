/**
 * Procedural Web Audio 4.0 synthesizers for Warsaw Living World 2.0:
 * ZTM Radio squelch bursts, Doppler emergency sirens, iron switch-bar scrape, and ABS pulses.
 */

/**
 * Plays an authentic Motorola/ZTM dispatch radio squelch burst and bandpass key-up tone.
 *
 * @param ctx - Active Web Audio context.
 * @param dest - Target audio node (typically masterGain).
 */
export function playZtmRadioSquelch(ctx: AudioContext, dest: AudioNode): void {
  const now = ctx.currentTime;
  // Crisp radio Roger-beep + carrier squelch tail
  const beepOsc = ctx.createOscillator();
  const beepFilter = ctx.createBiquadFilter();
  const beepGain = ctx.createGain();
  beepOsc.type = 'triangle';
  beepOsc.frequency.setValueAtTime(1680, now);
  beepOsc.frequency.setValueAtTime(1240, now + 0.045);
  beepFilter.type = 'bandpass';
  beepFilter.frequency.value = 1500;
  beepFilter.Q.value = 3.2;
  beepGain.gain.setValueAtTime(0.16, now);
  beepGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  beepOsc.connect(beepFilter);
  beepFilter.connect(beepGain);
  beepGain.connect(dest);
  beepOsc.start(now);
  beepOsc.stop(now + 0.15);

  // Brief bandpass-filtered white noise static burst
  const bufferSize = Math.floor(ctx.sampleRate * 0.09);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = 'bandpass';
  noiseFilter.frequency.value = 1850;
  noiseFilter.Q.value = 2.4;
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.11, now + 0.01);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  src.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(dest);
  src.start(now + 0.01);
}

/**
 * Plays a two-tone Polish ambulance or fire-engine siren pulse with simple Doppler shift.
 *
 * @param ctx - Active Web Audio context.
 * @param dest - Destination master gain node.
 * @param kind - Emergency vehicle class (`'ambulance'` | `'firetruck'`).
 * @param highTone - Alternating high vs low two-tone pitch flag.
 * @param dopplerRatio - Frequency multiplier reflecting relative approach/recede speed.
 */
export function playDopplerSirenPulse(
  ctx: AudioContext,
  dest: AudioNode,
  kind: 'ambulance' | 'firetruck',
  highTone: boolean,
  dopplerRatio: number,
): void {
  const now = ctx.currentTime;
  const baseFreq = kind === 'ambulance' ? (highTone ? 785 : 590) : highTone ? 640 : 480;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(baseFreq * Math.max(0.85, Math.min(1.16, dopplerRatio)), now);
  filter.type = 'lowpass';
  filter.frequency.value = 1800;
  gain.gain.setValueAtTime(0.085, now);
  gain.gain.exponentialRampToValueAtTime(0.002, now + 0.34);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  osc.start(now);
  osc.stop(now + 0.36);
}

/**
 * Plays a metallic rail-blade scrape sound when manually throwing a jammed tram turnout with an iron bar.
 *
 * @param ctx - Active Web Audio context.
 * @param dest - Target audio node.
 */
export function playIronTurnoutScrape(ctx: AudioContext, dest: AudioNode): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(340, now);
  osc.frequency.exponentialRampToValueAtTime(140, now + 0.28);
  gain.gain.setValueAtTime(0.24, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(now);
  osc.stop(now + 0.32);

  // Heavy latch clank at end of throw
  const clank = ctx.createOscillator();
  const cGain = ctx.createGain();
  clank.type = 'square';
  clank.frequency.setValueAtTime(165, now + 0.22);
  clank.frequency.exponentialRampToValueAtTime(62, now + 0.34);
  cGain.gain.setValueAtTime(0.26, now + 0.22);
  cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
  clank.connect(cGain);
  cGain.connect(dest);
  clank.start(now + 0.22);
  clank.stop(now + 0.37);
}

/**
 * Plays a crisp ABS hydraulic modulator thump pulse on icy/wet braking.
 *
 * @param ctx - Active Web Audio context.
 * @param dest - Target audio node.
 */
export function playAbsModulatorPulse(ctx: AudioContext, dest: AudioNode): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(95, now);
  osc.frequency.exponentialRampToValueAtTime(42, now + 0.06);
  g.gain.setValueAtTime(0.18, now);
  g.gain.exponentialRampToValueAtTime(0.002, now + 0.07);
  osc.connect(g);
  g.connect(dest);
  osc.start(now);
  osc.stop(now + 0.075);
}

/**
 * Plays a low-frequency rubber tire thump and chassis jolt when a bus hits or climbs a raised +14 cm curb.
 *
 * @param ctx - Active Web Audio context.
 * @param dest - Target audio node.
 */
export function playTireCurbBump(ctx: AudioContext, dest: AudioNode): void {
  const now = ctx.currentTime;
  const thump = ctx.createOscillator();
  const g = ctx.createGain();
  thump.type = 'sine';
  thump.frequency.setValueAtTime(118, now);
  thump.frequency.exponentialRampToValueAtTime(34, now + 0.16);
  g.gain.setValueAtTime(0.32, now);
  g.gain.exponentialRampToValueAtTime(0.002, now + 0.18);
  thump.connect(g);
  g.connect(dest);
  thump.start(now);
  thump.stop(now + 0.19);
}

/**
 * Plays a mechanical linkage clunk and synchro catch for the Ikarus 280 5-speed manual floor shifter.
 *
 * @param ctx - Active Web Audio context.
 * @param dest - Target audio node.
 * @param grind - True when shifting outside safe RPM window (synchro crunch).
 */
export function playIkarusGearShiftClunk(ctx: AudioContext, dest: AudioNode, grind = false): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = grind ? 'sawtooth' : 'triangle';
  osc.frequency.setValueAtTime(grind ? 210 : 140, now);
  osc.frequency.exponentialRampToValueAtTime(grind ? 95 : 58, now + (grind ? 0.16 : 0.09));
  gain.gain.setValueAtTime(grind ? 0.24 : 0.19, now);
  gain.gain.exponentialRampToValueAtTime(0.002, now + (grind ? 0.18 : 0.1));
  osc.connect(gain);
  gain.connect(dest);
  osc.start(now);
  osc.stop(now + (grind ? 0.19 : 0.11));
}

/**
 * Plays a crisp modern double-beep collision assist warning tone for Hyundai 140N Warsolino.
 *
 * @param ctx - Active Web Audio context.
 * @param dest - Target audio node.
 */
export function playCollisionAssistAlert(ctx: AudioContext, dest: AudioNode): void {
  const now = ctx.currentTime;
  [0, 0.14].forEach((offset) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1920, now + offset);
    g.gain.setValueAtTime(0.14, now + offset);
    g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
    osc.connect(g);
    g.connect(dest);
    osc.start(now + offset);
    osc.stop(now + offset + 0.1);
  });
}

/**
 * Plays the iconic Warsaw ZTM ticket validator sound ("pik-bzzzt"):
 * crisp high confirmation beep followed by thermal/mechanical stamp buzz.
 */
export function playZtmTicketValidatorBeep(ctx: AudioContext, dest: AudioNode): void {
  const now = ctx.currentTime;
  // 1. Crisp "pik!" confirmation beep (2480 Hz)
  const beep = ctx.createOscillator();
  const beepGain = ctx.createGain();
  beep.type = 'sine';
  beep.frequency.setValueAtTime(2480, now);
  beepGain.gain.setValueAtTime(0.22, now);
  beepGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
  beep.connect(beepGain);
  beepGain.connect(dest);
  beep.start(now);
  beep.stop(now + 0.09);

  // 2. Authentic "bzzzt" micro-printer motor & punch pulse
  const motor = ctx.createOscillator();
  const motorFilter = ctx.createBiquadFilter();
  const motorGain = ctx.createGain();
  motor.type = 'sawtooth';
  motor.frequency.setValueAtTime(145, now + 0.08);
  motor.frequency.linearRampToValueAtTime(182, now + 0.22);
  motor.frequency.linearRampToValueAtTime(125, now + 0.34);
  motorFilter.type = 'bandpass';
  motorFilter.frequency.value = 920;
  motorFilter.Q.value = 1.8;
  motorGain.gain.setValueAtTime(0.001, now + 0.075);
  motorGain.gain.linearRampToValueAtTime(0.16, now + 0.105);
  motorGain.gain.setValueAtTime(0.14, now + 0.28);
  motorGain.gain.exponentialRampToValueAtTime(0.001, now + 0.37);
  motor.connect(motorFilter);
  motorFilter.connect(motorGain);
  motorGain.connect(dest);
  motor.start(now + 0.075);
  motor.stop(now + 0.38);
}

/**
 * Plays a crisp tactile red STOP handrail button click + cabin notification ping.
 */
export function playPassengerStopClick(ctx: AudioContext, dest: AudioNode): void {
  const now = ctx.currentTime;
  // Mechanical tactile switch snap
  const snap = ctx.createOscillator();
  const sGain = ctx.createGain();
  snap.type = 'triangle';
  snap.frequency.setValueAtTime(840, now);
  snap.frequency.exponentialRampToValueAtTime(220, now + 0.025);
  sGain.gain.setValueAtTime(0.2, now);
  sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
  snap.connect(sGain);
  sGain.connect(dest);
  snap.start(now);
  snap.stop(now + 0.032);

  // Soft two-note cabin STOP chime
  const chime = ctx.createOscillator();
  const cGain = ctx.createGain();
  chime.type = 'sine';
  chime.frequency.setValueAtTime(1320, now + 0.03);
  chime.frequency.setValueAtTime(1046, now + 0.12);
  cGain.gain.setValueAtTime(0.13, now + 0.03);
  cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
  chime.connect(cGain);
  cGain.connect(dest);
  chime.start(now + 0.03);
  chime.stop(now + 0.34);
}

/**
 * Plays a subtle, clean ZTM OCC 2.0 dispatcher confirmation ping.
 */
export function playOccDispatchNotification(ctx: AudioContext, dest: AudioNode): void {
  const now = ctx.currentTime;
  [
    { t: 0, f: 880 },
    { t: 0.09, f: 1174.66 },
  ].forEach(({ t, f }) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now + t);
    g.gain.setValueAtTime(0.11, now + t);
    g.gain.exponentialRampToValueAtTime(0.001, now + t + 0.16);
    osc.connect(g);
    g.connect(dest);
    osc.start(now + t);
    osc.stop(now + t + 0.17);
  });
}

/**
 * Plays a gentle nocturnal Warsaw Central Station diesel-idle & quiet night air swell.
 */
export function playNightCentralAmbientPulse(ctx: AudioContext, dest: AudioNode): void {
  const now = ctx.currentTime;
  const hum = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();
  hum.type = 'sawtooth';
  hum.frequency.setValueAtTime(52, now);
  filter.type = 'lowpass';
  filter.frequency.value = 140;
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.045, now + 0.45);
  g.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
  hum.connect(filter);
  filter.connect(g);
  g.connect(dest);
  hum.start(now);
  hum.stop(now + 1.85);
}


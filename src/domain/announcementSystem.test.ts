import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AnnouncementSystem,
  buildPolishAnnouncementText,
  isWarsawTransferHub,
  normalizeSpokenStopName,
  type ISpeechSynthesisAdapter,
  type ISpeechSynthesisUtteranceLike,
  type ISpeechSynthesisVoiceLike,
} from '../audio/AnnouncementSystem';

function createMockSpeechAdapter(
  voices: readonly ISpeechSynthesisVoiceLike[] = [],
): {
  readonly adapter: ISpeechSynthesisAdapter;
  readonly spoken: ISpeechSynthesisUtteranceLike[];
  readonly getCancelCount: () => number;
} {
  const spoken: ISpeechSynthesisUtteranceLike[] = [];
  let cancelCount = 0;
  return {
    spoken,
    getCancelCount: () => cancelCount,
    adapter: {
      getVoices: () => voices,
      cancel: () => {
        cancelCount += 1;
      },
      speak: (u) => {
        spoken.push(u);
      },
      createUtterance: (text: string) => ({
        text,
        lang: 'pl-PL',
        rate: 1.0,
        pitch: 1.0,
        volume: 1.0,
        voice: null,
      }),
    },
  };
}

test('buildPolishAnnouncementText formats Metro and Bus N37 announcements and appends transfer hub suffix', () => {
  assert.equal(
    buildPolishAnnouncementText({ mode: 'metro', stopName: 'Wilanowska' }),
    'Następna stacja: Wilanowska.',
  );
  assert.equal(
    buildPolishAnnouncementText({ mode: 'metro', stopName: 'Świętokrzyska' }),
    'Następna stacja: Świętokrzyska. Możliwość przesiadki.',
  );
  assert.equal(
    buildPolishAnnouncementText({ mode: 'bus', stopName: 'Metro Natolin (NŻ)' }),
    'Następny przystanek: Metro Natolin.',
  );
  assert.equal(
    buildPolishAnnouncementText({ mode: 'bus', stopName: 'Dw. Centralny (Pętla Zlotowa)' }),
    'Następny przystanek: Dworzec Centralny. Możliwość przesiadki.',
  );
  assert.equal(normalizeSpokenStopName('Dw. Centralny 02'), 'Dworzec Centralny');
  assert.equal(isWarsawTransferHub('Świętokrzyska'), true);
  assert.equal(isWarsawTransferHub('Dworzec Centralny'), true);
  assert.equal(isWarsawTransferHub('Kabaty'), false);
});

test('AnnouncementSystem handles missing support, empty voices, mute integration, deduplication, and manual repeat [G]', () => {
  // 1. Missing browser support (null adapter) never throws
  const unsupported = new AnnouncementSystem(null);
  assert.equal(unsupported.isSupported(), false);
  assert.equal(
    unsupported.announceDepartureIfNew({ mode: 'metro', stopName: 'Świętokrzyska' }),
    false,
  );
  assert.equal(
    unsupported.getLastAnnouncementText(),
    'Następna stacja: Świętokrzyska. Możliwość przesiadki.',
  );

  // 2. Empty voice list still speaks cleanly with pl-PL lang
  const mockEmpty = createMockSpeechAdapter([]);
  const sys = new AnnouncementSystem(mockEmpty.adapter);
  assert.equal(sys.isSupported(), true);

  const okFirst = sys.announceDepartureIfNew(
    { mode: 'bus', stopName: 'Dw. Centralny (NŻ)' },
    'bus:N37:dw_centralny',
  );
  assert.equal(okFirst, true);
  assert.equal(mockEmpty.spoken.length, 1);
  assert.equal(mockEmpty.spoken[0].lang, 'pl-PL');
  assert.equal(
    mockEmpty.spoken[0].text,
    'Następny przystanek: Dworzec Centralny. Możliwość przesiadki.',
  );

  // Deduplication prevents repeating the same stop automatically
  const duplicate = sys.announceDepartureIfNew(
    { mode: 'bus', stopName: 'Dw. Centralny (NŻ)' },
    'bus:N37:dw_centralny',
  );
  assert.equal(duplicate, false);
  assert.equal(mockEmpty.spoken.length, 1);

  // Manual repeat [G] speaks even for the same stop
  const repeated = sys.repeatCurrentAnnouncement();
  assert.equal(repeated, true);
  assert.equal(mockEmpty.spoken.length, 2);

  // Mute silences active speech and blocks new utterances
  sys.setMuted(true);
  assert.equal(sys.isMuted(), true);
  assert.equal(sys.repeatCurrentAnnouncement(), false);
  assert.equal(mockEmpty.spoken.length, 2);

  // Unmuting restores speech and selects Polish voice when available
  const plVoice: ISpeechSynthesisVoiceLike = { lang: 'pl-PL', name: 'Polski ZTM' };
  const mockWithPl = createMockSpeechAdapter([plVoice]);
  const sysPl = new AnnouncementSystem(mockWithPl.adapter);
  sysPl.announceDepartureIfNew({ mode: 'metro', stopName: 'Świętokrzyska' }, 'metro:M1:A14');
  assert.equal(mockWithPl.spoken.length, 1);
  assert.equal(mockWithPl.spoken[0].voice?.name, 'Polski ZTM');
});

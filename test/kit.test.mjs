import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  parseSubtitles,
  formatBilingualSrt,
  formatBilingualVtt,
  auditDubbingPacing,
  checkGlossaryLock,
  buildLosslessRemuxArgs
} from '../index.js';

test('parses UTF-8 BOM CRLF SRT cleanly', () => {
  const raw = '\uFEFF1\r\n00:00:00,000 --> 00:00:03,600\r\nHola a todos.\r\n\r\n2\r\n00:00:03,600 --> 00:00:07,400\r\nProbamos la Fuji X100VI.\r\n';
  const cues = parseSubtitles(raw);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].durationSec, 3.6);
  assert.equal(cues[1].text, 'Probamos la Fuji X100VI.');
});

test('formats bilingual SRT and WebVTT cleanly', () => {
  const cues = [
    { startSec: 0, endSec: 3.6, source: 'Hola a todos.', target: 'Hi everyone.' }
  ];
  const srt = formatBilingualSrt(cues);
  const vtt = formatBilingualVtt(cues);
  assert.match(srt, /00:00:00,000 --> 00:00:03,600\nHola a todos\.\nHi everyone\./);
  assert.match(vtt, /^WEBVTT\n\n00:00:00\.000 --> 00:00:03\.600/);
});

test('flags rushed dubbing cues and validates glossary lock', () => {
  const cues = [
    { startSec: 0, endSec: 1.5, durationSec: 1.5, source: 'Probamos la Fuji X100VI', target: 'Today we are testing this extremely long translated sentence for Fuji X100VI in low light' }
  ];
  const pacing = auditDubbingPacing(cues, 'en');
  assert.equal(pacing.tooFastCount, 1);

  const okGlossary = checkGlossaryLock(cues, ['Fuji X100VI']);
  assert.equal(okGlossary.ok, true);

  const missedGlossary = checkGlossaryLock(cues, ['Leica Q3']);
  assert.equal(missedGlossary.ok, true); // not in source, so not expected
});

test('builds lossless FFmpeg remux arguments preserving original video stream', () => {
  const args = buildLosslessRemuxArgs('input.mp4', 'dubbed.m4a', 'out.mp4');
  assert.ok(args.includes('-c:v') && args.includes('copy'));
  assert.ok(args.includes('-movflags') && args.includes('+faststart'));
});

test('CC BY 4.0 32-language dataset has 32 valid rows', () => {
  const csv = fs.readFileSync(new URL('../data/video-dubbing-languages-2026.csv', import.meta.url), 'utf8').trim();
  const lines = csv.split('\n');
  assert.equal(lines.length, 33); // 1 header + 32 languages
});

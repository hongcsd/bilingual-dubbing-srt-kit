#!/usr/bin/env node
import fs from 'node:fs';
import { parseSubtitles, auditDubbingPacing, checkGlossaryLock, buildLosslessRemuxArgs } from './index.js';

const args = process.argv.slice(2);
const cmd = args[0];

function usage() {
  console.log(`bilingual-srt-kit — Video dubbing subtitle & pacing pre-flight CLI

Usage:
  bilingual-srt-kit audit <file.srt|file.vtt> [--lang en] [--glossary "Fuji X100VI,Demucs"]
  bilingual-srt-kit remux-cmd <video.mp4> <dubbed.m4a> <output.mp4>
`);
}

if (!cmd || cmd === '-h' || cmd === '--help') {
  usage();
  process.exit(0);
}

if (cmd === 'audit') {
  const filePath = args[1];
  if (!filePath || !fs.existsSync(filePath)) {
    console.error('Missing or unreadable subtitle file.');
    process.exit(1);
  }
  const langIdx = args.indexOf('--lang');
  const lang = langIdx !== -1 && args[langIdx + 1] ? args[langIdx + 1] : 'en';
  const glIdx = args.indexOf('--glossary');
  const terms = glIdx !== -1 && args[glIdx + 1] ? args[glIdx + 1].split(',') : [];

  const cues = parseSubtitles(fs.readFileSync(filePath, 'utf8'));
  const pacing = auditDubbingPacing(cues, lang);
  const glossary = checkGlossaryLock(cues, terms);
  console.log(JSON.stringify({ file: filePath, pacing, glossary }, null, 2));
  process.exit(pacing.tooFastCount > 0 || !glossary.ok ? 2 : 0);
}

if (cmd === 'remux-cmd') {
  const [, video, audio, out] = args;
  const ffArgs = buildLosslessRemuxArgs(video, audio, out);
  console.log('ffmpeg ' + ffArgs.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' '));
  process.exit(0);
}

usage();
process.exit(1);

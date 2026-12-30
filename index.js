/**
 * bilingual-dubbing-srt-kit
 * Zero-dependency toolkit for video dubbing pre-flight checks:
 * 1. Parse SRT & WebVTT transcripts (UTF-8 BOM & CRLF safe)
 * 2. Export bilingual SRT / WebVTT subtitles
 * 3. Audit dubbing speaking-rate (CPS) to catch rushed audio or dead air before voice synthesis
 * 4. Validate brand / technical glossary preservation across translated cues
 * 5. Build lossless FFmpeg remux arguments (zero video re-encoding)
 */

export const LANGUAGE_CPS_LIMITS = {
  en: { label: 'English', idealCps: 15, maxCps: 20 },
  es: { label: 'Spanish', idealCps: 17, maxCps: 22 },
  fr: { label: 'French', idealCps: 16, maxCps: 21 },
  de: { label: 'German', idealCps: 15, maxCps: 20 },
  pt: { label: 'Portuguese', idealCps: 16, maxCps: 21 },
  it: { label: 'Italian', idealCps: 16, maxCps: 21 },
  ja: { label: 'Japanese', idealCps: 6, maxCps: 9 },
  zh: { label: 'Chinese (Mandarin)', idealCps: 5, maxCps: 8 },
  ko: { label: 'Korean', idealCps: 8, maxCps: 12 },
  ar: { label: 'Arabic', idealCps: 14, maxCps: 19 },
  hi: { label: 'Hindi', idealCps: 14, maxCps: 19 },
  ru: { label: 'Russian', idealCps: 15, maxCps: 20 }
};

export function parseTimestampToSeconds(ts) {
  const clean = String(ts || '').trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.some((n) => Number.isNaN(n))) {
    throw new Error(`Invalid timestamp: ${ts}`);
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  throw new Error(`Unsupported timestamp format: ${ts}`);
}

export function formatSeconds(sec, separator = ',') {
  const safe = Math.max(0, Number(sec) || 0);
  const totalMs = Math.round(safe * 1000);
  const hh = Math.floor(totalMs / 3600000);
  const mm = Math.floor((totalMs % 3600000) / 60000);
  const ss = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return (
    String(hh).padStart(2, '0') + ':' +
    String(mm).padStart(2, '0') + ':' +
    String(ss).padStart(2, '0') + separator +
    String(ms).padStart(3, '0')
  );
}

export function parseSubtitles(rawText) {
  const normalized = String(rawText || '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/^WEBVTT[^\n]*\n+/i, '')
    .trim();

  if (!normalized) return [];
  const blocks = normalized.split(/\n{2,}/);
  const cues = [];

  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    const timeIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeIdx === -1) continue;
    const [rawStart, rawEndPart] = lines[timeIdx].split('-->').map((s) => s.trim());
    const rawEnd = rawEndPart.split(/\s+/)[0];
    const startSec = parseTimestampToSeconds(rawStart);
    const endSec = parseTimestampToSeconds(rawEnd);
    const textLines = lines.slice(timeIdx + 1);
    cues.push({
      index: cues.length + 1,
      startSec,
      endSec,
      durationSec: Number(Math.max(0, endSec - startSec).toFixed(3)),
      text: textLines.join('\n')
    });
  }
  return cues;
}

export function formatBilingualSrt(cues) {
  return cues
    .map((cue, i) => {
      const start = formatSeconds(cue.startSec, ',');
      const end = formatSeconds(cue.endSec, ',');
      const lines = [cue.source, cue.target].filter((s) => typeof s === 'string' && s.trim().length > 0);
      return `${i + 1}\n${start} --> ${end}\n${lines.join('\n')}`;
    })
    .join('\n\n') + '\n';
}

export function formatBilingualVtt(cues) {
  const body = cues
    .map((cue) => {
      const start = formatSeconds(cue.startSec, '.');
      const end = formatSeconds(cue.endSec, '.');
      const lines = [cue.source, cue.target].filter((s) => typeof s === 'string' && s.trim().length > 0);
      return `${start} --> ${end}\n${lines.join('\n')}`;
    })
    .join('\n\n');
  return `WEBVTT\n\n${body}\n`;
}

export function auditDubbingPacing(cues, targetLang = 'en') {
  const spec = LANGUAGE_CPS_LIMITS[String(targetLang || 'en').toLowerCase()] || LANGUAGE_CPS_LIMITS.en;
  const results = cues.map((cue, i) => {
    const dur = Math.max(0.1, Number(cue.durationSec ?? (cue.endSec - cue.startSec)) || 0.1);
    const text = String(cue.target ?? cue.text ?? '').replace(/\s+/g, ' ').trim();
    const chars = Array.from(text).length;
    const cps = Number((chars / dur).toFixed(2));
    let status = 'ok';
    if (cps > spec.maxCps) status = 'too_fast';
    else if (chars > 0 && dur >= 3 && cps < spec.idealCps * 0.35) status = 'dead_air';
    return { index: i + 1, durationSec: dur, chars, cps, maxCps: spec.maxCps, status };
  });
  return {
    targetLang,
    languageLabel: spec.label,
    maxCps: spec.maxCps,
    totalCues: results.length,
    tooFastCount: results.filter((r) => r.status === 'too_fast').length,
    deadAirCount: results.filter((r) => r.status === 'dead_air').length,
    cues: results
  };
}

export function checkGlossaryLock(cues, terms = []) {
  const cleanTerms = terms.map((t) => String(t || '').trim()).filter(Boolean);
  const fullTarget = cues.map((c) => String(c.target ?? c.text ?? '')).join('\n');
  const fullSource = cues.map((c) => String(c.source ?? '')).join('\n');
  const findings = cleanTerms.map((term) => {
    const inSource = fullSource ? fullSource.toLowerCase().includes(term.toLowerCase()) : true;
    const inTarget = fullTarget.includes(term);
    return { term, expected: inSource, preservedExact: inTarget };
  });
  return {
    ok: findings.every((f) => !f.expected || f.preservedExact),
    findings
  };
}

export function buildLosslessRemuxArgs(videoPath, dubbedAudioPath, outputPath) {
  if (!videoPath || !dubbedAudioPath || !outputPath) {
    throw new Error('videoPath, dubbedAudioPath, and outputPath are required');
  }
  return [
    '-y',
    '-i', videoPath,
    '-i', dubbedAudioPath,
    '-c:v', 'copy',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-map', '0:v:0',
    '-map', '1:a:0',
    '-movflags', '+faststart',
    '-shortest',
    outputPath
  ];
}

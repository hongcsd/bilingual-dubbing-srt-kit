# bilingual-dubbing-srt-kit

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25779197.svg)](https://doi.org/10.5281/zenodo.25779197)

Zero-dependency JavaScript toolkit, CLI, and **CC BY 4.0 32-language dubbing pacing dataset** for creators and engineers localizing videos into multiple languages.

Built and maintained alongside [TranslateVideoAudio](https://translatevideoaudio.com) — an audio-first AI video dubbing studio that preserves background music, clones original speaker timbre, and lets creators review bilingual transcripts before synthesis.

## Why this toolkit exists

Most AI video dubbing failures happen *before* voice synthesis even starts:
1. **Rushed robotic speech or dead air**: Translating Spanish or French into English (or vice versa) changes syllable length by 15–25%. Auditing characters-per-second (CPS) per cue catches timing mismatches before spending synthesis credits.
2. **Mistranslated brand names & technical terms**: Proper nouns like `Fuji X100VI` or `Demucs` get mangled unless checked against a glossary lock list before dubbing.
3. **Unnecessary video quality loss**: Re-encoding H.264/HEVC video just to swap an audio track wastes time and degrades sharpness. Lossless remuxing (`-c:v copy`) keeps the original video stream bit-for-bit intact.

## Features

- **SRT & WebVTT parser** (`parseSubtitles`): handles UTF-8 BOM, CRLF/LF line endings, and millisecond timecodes.
- **Bilingual SRT & WebVTT exporters** (`formatBilingualSrt`, `formatBilingualVtt`): pair original and translated lines cleanly for review or YouTube multi-language tracks.
- **Dubbing pacing validator** (`auditDubbingPacing`): checks each cue against target-language CPS limits (`en`, `es`, `fr`, `de`, `ja`, `zh`, `ko`, `ar`, `hi`, `pt`, `it`, `ru`).
- **Brand glossary lock checker** (`checkGlossaryLock`): verifies proper nouns survive translation verbatim.
- **Lossless FFmpeg remux builder** (`buildLosslessRemuxArgs`): outputs zero-reencode FFmpeg CLI flags.
- **Open 32-language dubbing pacing dataset** (`data/video-dubbing-languages-2026.csv`, **CC BY 4.0**): speaking-rate CPS targets, expansion ratios vs. English, RTL flags, and practical dubbing notes across 32 languages.

## Quick start

```bash
node --test test/kit.test.mjs
```

### CLI usage

```bash
# Audit subtitle speaking rate and glossary preservation before dubbing
node cli.js audit ./transcript.srt --lang en --glossary "Fuji X100VI,Demucs"

# Generate lossless FFmpeg remux command (preserves original 1080p/4K video)
node cli.js remux-cmd original.mp4 dubbed-audio.m4a dubbed-final.mp4
```

### JavaScript API

```js
import {
  parseSubtitles,
  auditDubbingPacing,
  checkGlossaryLock,
  formatBilingualSrt,
  buildLosslessRemuxArgs
} from './index.js';

const cues = parseSubtitles(srtText);
const report = auditDubbingPacing(cues, 'en');
const glossary = checkGlossaryLock(cues, ['Fuji X100VI']);
```

## Open Dataset (`CC BY 4.0`)

[`data/video-dubbing-languages-2026.csv`](./data/video-dubbing-languages-2026.csv) covers 32 video-dubbing target languages with ISO codes, native names, LTR/RTL direction, ideal & max spoken CPS, expansion ratios vs. English, and YouTube multi-language audio support.

**Official archival & dataset mirrors:**
- **Zenodo (CERN permanent DOI `10.5281/zenodo.25779197`)**: https://zenodo.org/records/25779197
- **Hugging Face Datasets**: https://huggingface.co/datasets/hongcsd/video-dubbing-languages-2026
- **Kaggle Datasets**: https://www.kaggle.com/datasets/pandawander/video-dubbing-32-languages-pacing-2026

## Related workflows

- Browser-based video dubbing with stem-separated BGM & editable scripts: [TranslateVideoAudio Studio](https://translatevideoaudio.com)
- Spanish-to-English dubbing & bilingual SRT guide: [Translate Spanish Video to English](https://translatevideoaudio.com/translate-spanish-video-to-english)
- YouTube multi-language audio dubbing workflow: [YouTube Video Translator](https://translatevideoaudio.com/youtube-video-translator)

## Licenses

- Code (`index.js`, `cli.js`, `test/`): **MIT License**
- Dataset (`data/video-dubbing-languages-2026.csv`): **CC BY 4.0**

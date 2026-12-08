# Phase 2b v2b.0.1 — Partial Live-Acceptance Record

Date: 2026-09-06  
Decision: **NOT LIVE-ACCEPTED; replaced by the v2b.0.2 correction candidate**

## Passed live evidence

- Phase 2b installed successfully and Settings displayed version 2b.0.1.
- Phase 1 validation passed all 38 live workbook checks, including the zero-cell-formula rule.
- Refresh completed for 7 Draft tabs and 98 pick rows without an unexpected grading change.
- `structured_slot5.xlsx`, `structured_slot5.xls`, and `structured_slot5.ods` each converted to worksheet `Draft Results` and previewed all 14 expected Round, Overall Pick, and Player values exactly.
- No Draft row changed during those preview-only conversion tests.

## Blocking live finding

The first corrected OCR fixture, `espn_slot3_visual.png`, failed before preview with:

```text
API call to drive.files.export failed with error: Export requires alt=media to download the exported content.
```

The sidebar marked the file Failed, kept **Import Approved Picks** disabled, and left Draft 7 unchanged. This proves the archive/conversion failure boundary prevented a write, but it blocks the real OCR accuracy gate.

## Resolution route

The v2b.0.2 correction candidate replaces `Drive.Files.export` with direct body-text reading from the private OCR Google Doc through `DocumentApp`. Independent diff approval and a new live PNG test are required before Phase 2b acceptance resumes.

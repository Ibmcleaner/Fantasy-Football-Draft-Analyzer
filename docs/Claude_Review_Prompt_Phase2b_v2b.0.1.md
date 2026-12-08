# Claude Independent Review Request — Phase 2b v2b.0.1

Project: Fantasy Football Draft Analyzer  
Project label: Automation and Review  
Requested decision: **READY or NOT READY for Robert to install the Phase 2b review candidate**

## Review baseline and authority

Diff this package against the previously approved and live-accepted `Fantasy_Football_Draft_Analyzer_Phase2a_v2a.0.3.zip`. The governing scope is Section 13, Section 14, Section 15, and Section 17.3 of `docs/Phase2_Specification_v1-2_Final_Approval_Candidate.md`.

Phase 1 v3.0.2 and Phase 2a v2a.0.3 are closed. Do not reopen their design decisions unless this candidate changes their frozen behavior.

## Authorized Phase 2b production scope

1. XLS, XLSX, and ODS conversion through Advanced Drive API v3 to private Google Sheets.
2. Displayed-value-only extraction from the converted worksheet.
3. Deterministic worksheet selection, with an explicit named failure when equally plausible worksheets tie.
4. PNG, JPG/JPEG, GIF, BMP, and PDF conversion through Advanced Drive API v3 to private Google Docs using `ocrLanguage: en`.
5. Plain-text export of OCR results and routing through the existing ESPN text parser.
6. Private retention and Import Log traceability of the converted Sheet or OCR Document.
7. Manifest changes needed for Advanced Drive and `SpreadsheetApp.openById()`.
8. Sidebar labels/progress needed to present the activated formats accurately.
9. Sanitized fixtures, tests, documentation, and version stamps for this increment.

Cloud Vision, Gmail access, external HTTP, scraping, triggers, source ranking collection, automatic player substitution, and spreadsheet-cell formulas are not authorized.

## Files expected to change from v2a.0.3

- `Phase2_Parser.gs`
- `Phase2_Adapters.gs`
- `Phase2_Draft_Import.gs`
- `DraftImport.html`
- `appsscript.json`
- `phase2_tests.js`
- `README.md`
- `CHANGE_RECORD.md`
- Phase 2b fixtures and review/live-acceptance documents

`Fantasy_Football_Draft_Analyzer_Phase1.gs` and `phase1_tests.js` must be byte-identical to the v2a.0.3 baseline. `PHASE1.VERSION` must remain `3.0.2`, and `PHASE2_HOOK_VERSION` must remain `2a.0.2` because no Phase 1 integration hook changed.

## Required checks

Run:

```text
node phase2_tests.js
node phase1_tests.js Fantasy_Football_Draft_Analyzer_Phase1.gs
```

Expected results:

```text
188 checks, 0 failure(s). ALL PHASE 2b TESTS PASS
76 checks, 0 failure(s). ALL TESTS PASS
```

Please independently verify:

- The parser file remains pure and contains no Apps Script service calls.
- No production file installs or writes a spreadsheet formula.
- Converted workbooks are read through `getDisplayValues()` only and no source formula/macro/link/script/format/protection is copied into the analyzer.
- Original uploads are archived before conversion; conversion/OCR artifacts use the same private archive parent and no code shares them.
- Successful and failed conversion/OCR attempts record the artifact ID when one exists; committed Pick Write rows inherit that ID.
- Conversion/OCR failures occur before any Draft write and remain recoverable.
- OCR characters are preserved for preview; approximate matching never substitutes a player automatically.
- The only Draft mutation boundary remains approved static values in `B:E`, optional `G3`, and Player-cell Import ID notes, followed by the existing Phase 1 Refresh.
- Manifest scopes are justified and no broader service is added than Advanced Drive plus the full Sheets scope required by `SpreadsheetApp.openById()`.
- The fixture set is sanitized and contains no private email identifiers or tracking URLs.
- The package does not claim that Node tests prove Google Drive OCR accuracy. The 42/42 automated gate tests parser normalization with deterministic OCR-shaped text; actual Drive OCR accuracy remains a required live-acceptance measurement.

## Decision format

Return one of:

- **READY** — no blocking defect; Robert may install and run the live-acceptance checklist.
- **NOT READY** — list each blocking defect with file/function, consequence, and the smallest safe correction.

Presentation backlog from Phase 2a—frozen Draft rows, red data-validation triangles, and sidebar width—remains separate and is not a Phase 2b blocker.

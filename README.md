# Fantasy Football Draft Analyzer

Project label: **Automation and Review**  
Current release: **Phase 1 v3.0.2**  
Status: **Phase 1 complete and live-accepted**

The Fantasy Football Draft Analyzer is a Google Sheets draft-review system built entirely with Google Apps Script. Phase 1 compares drafted players with reviewed market and expert ranking data, assigns one visible consensus letter grade per pick, calculates one visible overall draft grade, and supports analyst-written pick and draft reviews.

## Non-negotiable architecture rule

The workbook contains **no spreadsheet-cell formulas**. Apps Script performs all calculations, consolidation, validation, and output writes. Google Sheets receives static values only. This is the standing project rule unless the project owner explicitly changes it.

## Phase 1 features

- Creates the complete workbook from a brand-new blank Google Sheet.
- Supports multiple `Draft N` tabs and snake-draft slot calculations.
- Uses one visible grade scale: A+, A, A-, B+, B, B-, C+, C, C-, D, F.
- Retains hidden source and audit data without showing separate ESPN, CBS Sports, FantasyPros, or RotoBaller grades.
- Calculates grades from the C-1 market-plus-bounded-expert-adjustment contract.
- Allows documented manual grade overrides for exceptional context.
- Builds a Master Comparison view and values-only ledgers.
- Keeps editorial review text separate from calculated grading.
- Includes commands to create drafts, refresh, validate, and show or hide support tabs.

## Repository contents

- `Fantasy_Football_Draft_Analyzer_Phase1.gs` — authoritative Apps Script implementation.
- `phase1_tests.js` — 76 automated regression checks.
- `CHANGE_RECORD.md` — version and live-acceptance history.
- `docs/` — approved specification and calibration review records.
- `examples/Draft_1_Editorial_Example.md` — completed Phase 1 editorial example.

## Installation

1. Create a brand-new, blank Google Sheet.
2. Open **Extensions → Apps Script**.
3. Replace the default `Code.gs` contents with `Fantasy_Football_Draft_Analyzer_Phase1.gs`.
4. Save the Apps Script project and reload the spreadsheet.
5. In the spreadsheet, select **Fantasy Analyzer → Initial Setup — blank workbook only**.
6. Approve the requested Google authorization.
7. Run **Fantasy Analyzer → Validate Phase 1 Build**.

Initial Setup intentionally refuses any workbook containing data, analyzer tabs, draft tabs, or named ranges. It does not delete, migrate, preserve, or back up an older workbook.

## Regression test

Node.js is required. The test has no external package dependencies.

```bash
node phase1_tests.js
```

Expected result:

```text
76 checks, 0 failure(s). ALL TESTS PASS
```

## Authoritative record order

If historical design documents conflict with the implementation, use this order:

1. Phase 1 v3.0.2 Apps Script
2. C-1 frozen grading contract and five-draft calibration approval
3. Phase 1 specification v2.1 addendum
4. Phase 1 specification draft v2

Some design-era records mention a Gemini implementation step. That workflow is obsolete. The current workflow is: code is developed and reviewed, then installed directly in Apps Script.

## Phase boundary

Phase 1 does not implement OCR, screenshot ingestion, automated ranking collection, Python services, live APIs, injury research, start/sit recommendations, predictions, or newsletters. Those features remain candidates for later phases and must be designed and approved one phase at a time.

## License

No open-source license has been granted. The repository is private while development continues.

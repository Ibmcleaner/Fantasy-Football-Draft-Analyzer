# Fantasy Football Draft Analyzer

Project label: **Automation and Review**  
Current release: **Phase 1 v3.0.2**  
Current live import release: **Phase 2a v2a.0.3**  
Review candidate: **Phase 2b v2b.0.4**  
Status: **Phase 1 and Phase 2a live-accepted; installed v2b.0.3 passed the three-PNG gate 42/42; Claude approved v2b.0.4 for installation and the remaining live acceptance checks**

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

- `Fantasy_Football_Draft_Analyzer_Phase1.gs` — authoritative Phase 1 implementation with optional Phase 2 integration hooks.
- `Phase2_Parser.gs` — pure deterministic parsing, normalization, matching, and validation.
- `Phase2_Adapters.gs` — direct text adapters plus Phase 2b Drive conversion and OCR adapters.
- `Phase2_Draft_Import.gs` — archive, audit ledger, safe commit, rollback, and menu controller.
- `DraftImport.html` — editable import-preview sidebar.
- `appsscript.json` — explicit Apps Script scopes and V8 configuration.
- `phase1_tests.js` — 76 automated regression checks.
- `phase2_tests.js` — Phase 2 regression checks; it also runs the unchanged Phase 1 suite.
- `fixtures/phase2/` — sanitized ESPN HTML, structured spreadsheet, image, and PDF fixtures.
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
node phase2_tests.js
```

Expected result:

```text
76 checks, 0 failure(s). ALL TESTS PASS
196 checks, 0 failure(s). ALL PHASE 2b TESTS PASS
```

## Phase 2a

Phase 2a adds a deterministic import layer without changing the Phase 1 grading engine:

- Imports CSV, TSV, TXT, HTML, and HTM through an editable preview.
- Recognizes Excel, ODS, images, and PDF but defers their conversion/OCR adapters to Phase 2b.
- Parses the verified ESPN `My Roster` layout and excludes `League Grades`.
- Requires an explicit Draft Report selection when a saved thread contains multiple report cards.
- Archives the exact uploaded bytes in a private Drive folder and writes an append-only `Import Log`.
- Writes only approved static values to `Draft N!B:E`, plus `G3` when an imported slot is approved.
- Adds an Import ID note to each written Player cell and refuses unexplained overwrites.
- Revalidates on the server, locks the transaction, rolls back `B:E`, notes, and `G3` on failure, then runs the Phase 1 Refresh.

ESPN's displayed `Pick N` is round-relative in the verified report cards. The adapter converts it to the true overall pick before grading; for example, Round 2 / Pick 6 in an eight-team league becomes overall pick 14. The raw `Pick 6` text remains in the import record for auditability.

The 10 MB per-file cap passed the live boundary test on 2026-09-05. Uploaded source files are private and must never be committed to the repository; only sanitized fixtures belong under `fixtures/phase2/`.

v2a.0.2 also treats a row with blank `B:E` as available even when a stale Phase 2 Import ID note remains, replaces only stale Import ID note lines while preserving unrelated note text, fails explicitly on a duplicate ESPN Round marker, and records the Phase 2 hook version separately from the unchanged Phase 1 grading version.

The v2a.0.3 closeout changes sidebar feedback only: Clear Preview stays disabled during active file processing, a clear-success message appears only when a reset actually occurs, active uploads show a reading/archiving message, and the drop zone tells users to upload saved files without opening them first. No parser, grading, write-contract, ledger, archive, or Phase 1 integration behavior changes. Claude returned READY, and the exact-10-MiB live retest passed on 2026-09-06.

## Phase 2b review candidate

Phase 2b v2b.0.4 includes all approved v2b.0.3 behavior and activates the file types that Phase 2a recognized but deferred:

- Converts XLS, XLSX, and ODS files to private Google Sheets, reads displayed values only, and sends those values through the structured parser.
- Converts PNG, JPG/JPEG, GIF, BMP, and PDF files to private Google Docs with English OCR, reads the created document body through `DocumentApp`, and sends that text through the existing ESPN parser.
- Retains the original upload and the converted Sheet or OCR Document in the same private archive; the `Import Log` records both Drive IDs.
- Refuses to guess between equally plausible worksheets, rejects oversized converted sheets/OCR text, and leaves draft rows unchanged after conversion or OCR failure.
- Preserves the same editable preview, server revalidation, occupied-row protection, rollback, and static-value write boundary used by Phase 2a.

The candidate enables the Apps Script Advanced Drive service (Drive API v3), the full Sheets scope needed to open a private converted Google Sheet by ID, and the Docs scope needed to read the private OCR document created by the same import. Google may therefore ask for authorization again after installation. The code does not share archive files and does not add Gmail, external HTTP, scraping, triggers, Cloud Vision, or spreadsheet-formula access.

Claude approved v2b.0.3, and its installed three-PNG live gate passed 42/42. A later Slot 4 PDF preview exposed a separate context bug: a valid Slot 4 upload targeting a stored Slot 1 Draft was checked against Slot 1 before the conflict choice, and choosing the imported slot did not recalculate the existing row warnings. v2b.0.4 changes only the valid-conflict preview slot from the existing slot to the imported Round 1 slot. The conflict remains visible, and commit still requires and independently enforces the user's explicit existing/imported choice. The v2b.0.4 automated results are 196 Phase 2 and 76 Phase 1 checks with zero failures. Claude independently reproduced both suites, returned **READY**, approved carrying forward the installed 42/42 PNG score, and requires one representative Slot 4 PDF conflict retest before GIF, BMP, and commit/recovery acceptance continue.

## Authoritative record order

If historical design documents conflict with the implementation, use this order:

1. Phase 1 v3.0.2 Apps Script
2. C-1 frozen grading contract and five-draft calibration approval
3. Phase 1 specification v2.1 addendum
4. Phase 1 specification draft v2

Some design-era records mention a Gemini implementation step. That workflow is obsolete. The current workflow is: code is developed and reviewed, then installed directly in Apps Script.

## Phase boundary

Drive conversion and OCR are the complete approved scope of Phase 2b. Cloud Vision is not included; it may be considered only if the live Drive OCR accuracy gate fails and Robert separately approves a revised design. Automated ranking collection, Python services, live APIs, injury research, start/sit recommendations, predictions, and newsletters remain outside Phase 2 and require later design and approval.

## License

No open-source license has been granted. The repository is private while development continues.

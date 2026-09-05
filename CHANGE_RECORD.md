# Phase 1 Change Record

Project: Fantasy Football Draft Analyzer  
Project label: Automation and Review  
Authoritative release: v3.0.2

## v3.0.0 — New-build baseline

- Replaced all earlier spreadsheet and code versions with one authoritative Apps Script implementation.
- Added a blank-workbook guard. Initial Setup stops when it finds existing data, analyzer tabs, draft tabs, or named ranges.
- Removed legacy preservation, backup, restore, and migration logic.
- Implemented the full Phase 1 workbook as static values only; no spreadsheet-cell formulas are installed.
- Centralized calculation in Apps Script while reading thresholds, weights, grade indices, and grade bands from the code-created `Grade Rules` tab.
- Added deterministic pick grades, overall grades, source reconciliation, draft consolidation, comparison outputs, validation, protections, and support-tab controls.
- Added seven calibration fixtures, 98 pick-grade checks, twelve grade-band edge cases, malformed-rule tests, and tie-break regression tests.

## v3.0.1 — Support-tab exclusion

- Corrected `collectDraftInputs_` so `Draft Template` and exact names in `PHASE1.SUPPORT_SHEETS` are excluded before invalid draft-tab reporting.
- Preserved strict reporting for malformed user tabs such as `Draft Notes`, `Draft Copy`, and `Draft 01`.
- Prevented the system-owned `Drafts` ledger from appearing in the Refresh dialog as an ignored draft tab.

## v3.0.2 — Phase 1 display closeout

- Added `applyDisplayCloseout_` and called it during every Refresh before `SpreadsheetApp.flush()`.
- Refresh now writes `PHASE1.VERSION` to `Settings!B17`, allowing the workbook itself to prove which code version ran.
- Kept `Grade Rules!N2` at one decimal while displaying `N3:N4` as whole numbers.
- Updated `buildGradeRules_` to create the same split number formatting during Initial Setup.
- Changed Best Late-Round Value on a completely empty draft from `None` to blank.
- Preserved `None` for a populated draft that has no qualifying late-round value.

## Automated regression result

- 76 checks
- 0 failures
- Seven fixtures reproduced exactly.
- 98 pick grades and 14 aggregates reproduced exactly.
- Twelve band-edge cases passed.
- Static scan found no formula installation methods.
- Static scan found no migration/backup logic and no Phase 2 HTTP, trigger, OCR, Docs, or Gmail surface.

## Live acceptance result

The implementation was installed in a new Google Sheet and refreshed successfully.

- Build Version: 3.0.2
- Draft tested: Benchmark Draft B / Draft 1
- Status: Complete
- Picks graded: 14/14
- Overall grade: B
- Best Selection: Brian Thomas Jr. (R13, A+)
- Biggest Reach: Ka'imi Fairbairn (R12, C-)
- Best Late-Round Value: Brian Thomas Jr. (R13, A+)
- Support tabs hidden successfully through the Apps Script menu.
- Editorial publication did not change any grade, index, status, or comparison result.

Phase 1 is closed. Any new functionality begins with a separate phase design brief and approval.

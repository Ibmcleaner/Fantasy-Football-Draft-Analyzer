# Project Change Record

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

## Phase 2a v2a.0.1 — Initial review candidate

- Added deterministic CSV, TSV, TXT, HTML, and HTM ingestion through an editable sidebar preview.
- Added full whitelist routing for Excel, ODS, image, and PDF sources; those types are archived and marked Deferred until Phase 2b.
- Added verified ESPN `My Roster` parsing, multi-report selection, `League Grades` exclusion, and rejection of multiple rosters inside one report card.
- Correctly converts ESPN's round-relative `Pick N` into Phase 1's true overall-pick value while retaining the raw text for audit.
- Added canonical position/team normalization, exact Player Reference reconciliation, suggest-only near matching, snake-order warnings, and final server revalidation.
- Added a private Drive archive, 21-column append-only Import Log, Import ID cell notes, document locking, occupied-row protection, same-import idempotency, and transaction rollback including `G3`.
- Preserved the values-only workbook contract and the exact Phase 1 `B:E`/`G3` integration boundary.
- Added optional Phase 1 hooks without making the Phase 1 file depend on Phase 2 files.
- Added three sanitized ESPN fixtures and 128 Phase 2a checks. All 76 Phase 1 checks also remain green.

Phase 2a is not yet live-accepted. Independent code review, Apps Script installation, and the approved live acceptance sequence remain required before release closure.

## Phase 2a v2a.0.2 — Claude review closeout candidate

- R1: a truly blank `B:E` round is available even if a stale Phase 2 Import ID note remains; a new commit removes old Import ID lines, preserves unrelated note text, and writes the current ID.
- R2: a repeated Round marker inside one ESPN `My Roster` block now fails with an explicit parser error rather than silently ending extraction.
- R3: the modified Phase 1 file and Settings stamp now identify the Phase 2 hook version separately while preserving the authoritative Phase 1 grading version and `Settings!B17` value as 3.0.2.
- Added direct regression coverage for all three review notes.
- Release-process rule: whenever a later phase changes any Phase 2 integration hook in the Phase 1 file, `PHASE1.PHASE2_HOOK_VERSION` must be bumped while `PHASE1.VERSION` changes only if the grading engine itself changes.

### Independent review approval

Claude returned **READY** on 2026-09-05 with no blocking defects. Claude independently reproduced 133 Phase 2a checks and the embedded and standalone 76-check Phase 1 suites with zero failures. Live acceptance must include both a sanitized ESPN fixture and one private real saved ESPN email; the private file must not enter the repository.

## Phase 2a v2a.0.3 — Live-acceptance usability closeout candidate

- Preserved Phase 1 grading v3.0.2, Phase 2 hook v2a.0.2, and every Phase 2a parser, archive, ledger, and write-contract rule.
- Fixed a live-observed sidebar defect: Clear Preview can no longer be re-enabled during an active file queue.
- Clear Preview now reports success only when the reset actually occurs.
- Added visible reading/archiving progress for file processing.
- Added drop-zone guidance: upload the saved source file without opening it first.
- Added sanitized CSV and TSV live fixtures for slot 5.
- Expanded Phase 2a coverage from 133 to 139 checks; the standalone Phase 1 suite remains 76/76.
- Recorded the v2a.0.2 live-acceptance evidence in `docs/Phase2a_Live_Acceptance_Record_v2a.0.2.md`.

The 18-row frozen Draft view and red Player-cell validation indicators are presentation backlog items, not import failures. They require a separate Phase 1/user-interface decision and are intentionally outside this narrow closeout patch.

### Independent review and live acceptance

- Claude returned **READY** on 2026-09-06 and independently reproduced 139 Phase 2a and 76 Phase 1 checks with zero failures.
- The v2a.0.3 sidebar displayed the new saved-file guidance in production.
- During an exact-10-MiB PNG upload, Clear Preview remained disabled until processing finished.
- The PNG was correctly marked Deferred, Import Approved Picks remained disabled, and no Draft 7 data was written.
- After processing, Clear Preview became enabled; one click removed the file and displayed `Preview cleared.`

Phase 2a v2a.0.3 is closed and live-accepted. Phase 2b development is authorized under the approved reconciled Phase 2 specification.

## Phase 2b v2b.0.1 — Drive conversion and OCR review candidate

- Activated XLS, XLSX, and ODS through Advanced Drive conversion to private Google Sheets and displayed-value extraction. No source formula, macro, link, script, formatting, or protection is copied to the analyzer.
- Added deterministic worksheet recognition. One uniquely stronger candidate is selected; equally plausible candidates fail with their worksheet names rather than being guessed.
- Activated PNG, JPG/JPEG, GIF, BMP, and PDF through Advanced Drive conversion to private Google Docs with the English OCR hint and plain-text export.
- Normalized OCR table rows only into the established ESPN parser input shape. OCR characters in player names are preserved for preview and are never silently replaced by approximate matching.
- Retained converted Sheets and OCR Documents in the existing private archive and populated the frozen Import Log artifact-ID column for both file attempts and committed picks.
- Added recoverable limits of 25 source worksheets, 500 displayed rows by 50 columns per worksheet, and 250,000 exported OCR characters.
- Enabled Advanced Drive API v3 in `appsscript.json` and replaced the current-workbook-only Sheets scope with the full Sheets scope required by `SpreadsheetApp.openById()`.
- Preserved the exact Phase 1 file byte-for-byte, including grading version 3.0.2 and Phase 2 hook stamp 2a.0.2. Draft writes remain restricted to approved static values in `B:E`, `G3` when applicable, and Player-cell Import ID notes.
- Added sanitized XLS/XLSX/ODS, PNG/PDF, GIF, and BMP fixtures. The deterministic OCR-normalization gate reproduces all 42 player-and-round pairs and preserves a deliberately altered OCR player name without substitution.
- Automated result: 188 Phase 2b checks and 76 standalone Phase 1 checks, both with zero failures.

This is not yet a live release. Independent Claude review and the Phase 2b conversion/OCR live-acceptance sequence remain required.

### Independent review and raster-fixture closeout

- Claude reproduced 188 Phase 2b checks and 76 Phase 1 checks with zero failures and approved every production-code, authorization, privacy, write-boundary, rollback, and traceability gate.
- The first review package was NOT READY only because broken font substitution in the raster fixtures would have invalidated the live Drive OCR measurement.
- Replaced `espn_slot3_visual.png`, `espn_slot4_visual.png`, `espn_slot5_visual.png`, `espn_slot3_visual.gif`, and `espn_slot3_visual.bmp` with Claude's clean regenerations from the approved PDFs.
- Visually verified the three PNG files and the GIF. Verified that the BMP is a real Windows 24-bit BMP at 1275 × 1650, not a chat-converted JPEG; its decoded pixel signature exactly matches the clean slot-3 PNG.
- Corrected the live checklist so all three PNGs provide the 42-pair real OCR measurement; the text-layer PDF is a separate conversion/parser-shape check.
- Corrected the exact-10-MiB failure description: it contains a Draft table in an unverified non-ESPN layout and is expected to fail recoverably.
- Left every production file untouched after Claude's approval. The optional plain-string export hardening remains a non-blocking note rather than an unreviewed code change.
- Re-ran the unchanged suites after fixture replacement: 188 Phase 2b checks and 76 Phase 1 checks, both with zero failures.

Phase 2b v2b.0.1 is now READY for installation and live acceptance. It is not the live release until the Google Drive conversion/OCR checklist passes.

## Phase 2b v2b.0.2 — Live OCR export correction candidate

- Live XLSX, XLS, and ODS conversion previews passed with 14/14 exact expected rows and no Draft write.
- The first PNG live test failed before preview with `API call to drive.files.export failed with error: Export requires alt=media to download the exported content.` The disabled Import button and unchanged Draft confirmed the failure boundary worked.
- Replaced the Advanced Drive raw-byte export call with the documented Apps Script Document service: `DocumentApp.openById(artifact.id).getBody().getText()`.
- Removed `Drive.Files.export` from the Advanced Drive capability guard because Phase 2b no longer calls it.
- Added the explicit `https://www.googleapis.com/auth/documents` scope required to open the private OCR artifact by ID. No Gmail, external HTTP, trigger, sharing, Cloud Vision, or formula surface was added.
- Bumped only the Phase 2b version to 2b.0.2. Phase 1 grading remains 3.0.2 and its Phase 2 hook remains 2a.0.2.
- Added one OCR-document-body regression check. Automated result: 189 Phase 2b checks and 76 Phase 1 checks, both with zero failures.

Claude independently reproduced 189 Phase 2b and 76 Phase 1 checks with zero failures and returned **READY**. Robert may install v2b.0.2 and resume the live PNG gate at `espn_slot3_visual.png`. Claude recommended no speculative retry; a bounded three-attempt retry remains reserved only if the live test produces a transient document-availability error.

## Phase 2b v2b.0.3 — Live OCR column-order correction candidate

- Live v2b.0.2 PNG previews scored Slot 3 at 14/14 and Slot 4 at 14/14 exact Round-and-Player pairs.
- Slot 5 preview scored 9/14 exact pairs, leaving the three-PNG total at 37/42 and pausing acceptance without any Draft write.
- Inspection of the retained private OCR Google Doc proved that Drive OCR captured all 14 Slot 5 player names, positions, teams, rounds, and picks correctly, but returned several fields in fragmented column order.
- Preserved the existing row-oriented parser as the first path. Added a fallback only for `Drive OCR` when that path leaves recognized Round markers unmatched.
- The fallback reconstructs by ordered columns only when Round markers are exactly consecutive from Round 1 and the counts of players, positions, recognized NFL teams, rounds, and picks are identical. Any extra, missing, or unclassified line makes the fallback refuse reconstruction rather than guess.
- OCR player characters remain unchanged; Player Reference matching remains suggest-only and cannot silently replace text.
- Improved duplicate-Round detection so every encountered Round marker is tracked even when its surrounding row cannot be parsed.
- Preserved Phase 1 grading v3.0.2, Phase 2 hook v2a.0.2, the manifest and permissions, archive behavior, sidebar, write boundary, ledger schema, and rollback path.
- Added a sanitized text fixture transcribed from the retained Slot 5 OCR document plus full-field, altered-name, and ambiguity-refusal checks.
- Claude found one blocking transparency issue: equal column counts prove completeness but not player/position/team alignment. Every reconstructed row now carries an explicit column-order warning and reaches preview as `Review`; complete row-oriented OCR records do not receive that warning.
- Automated result after R1: 194 Phase 2b checks and 76 standalone Phase 1 checks, both with zero failures.

This candidate requires independent Claude diff review before installation. Cloud Vision is not needed for the observed defect because the retained Drive OCR document contains the complete correct data.

### Independent review closeout

- Claude reproduced 193 Phase 2 and 76 Phase 1 checks and agreed with the diagnosis, fallback scope, and declared diff.
- Claude identified one blocking transparency issue: equal column counts cannot prove player/position/team alignment, so a reconstructed row must not appear indistinguishable from a row-verified record.
- Added Claude's exact warning to every reconstructed record and one regression assertion proving reconstructed records reach preview as `Review` while complete row-oriented OCR records do not receive the warning.
- Final automated result: 194 Phase 2 checks and 76 Phase 1 checks, both with zero failures.
- Claude inspected the exact R1 diff, confirmed the stronger preview-state test, and returned **READY**.
- Non-blocking recommendations are retained in the Claude review record for a later patch; none was mixed into this reviewed correction.
- Live acceptance must repeat all three PNGs under installed v2b.0.3. Slots 3 and 4 should remain row-oriented without the reconstruction warning; Slot 5 should reach 14/14 with every row marked `Review` and visibly warned.

## Phase 2b v2b.0.4 — Preview slot-validation correction candidate

- Installed v2b.0.3 passed the complete three-PNG Drive OCR gate at 42/42 exact Round-and-Player pairs.
- A Slot 4 PDF targeted at a Draft storing Slot 1 displayed false row warnings because preview reconciliation validated the imported snake sequence against the existing target slot.
- Selecting `Use imported slot` did not remove the warnings because the browser choice did not re-run the already completed server reconciliation.
- Changed the valid-conflict `governingSlot` returned by `deriveDraftSlotPhase2_` from the stored slot to the slot inferred from the uploaded Round 1 pick. The yellow conflict remains and commit still requires an explicit choice.
- Added regressions proving the conflict remains, the imported slot governs preview validation, and a correct imported snake sequence receives no stale existing-slot warning.
- Phase 2 automated result: 196 checks, 0 failures. Phase 1 result: 76 checks, 0 failures.
- No sidebar redesign, OCR, parsing, matching, conversion, permission, archive, ledger, Draft-write, rollback, formula, or Phase 1 grading behavior changed.
- Independent Claude review is required before installation. After approval, repeat the representative Slot 4 PDF conflict preview before continuing GIF, BMP, and commit/recovery acceptance.

### Independent review closeout

- Claude reproduced 196 Phase 2 and 76 Phase 1 checks with zero failures and returned **READY**.
- Claude confirmed that preview validates the uploaded file while the yellow conflict control handles the separate target-tab disagreement.
- Claude confirmed commit safety: the conflict branch ignores the preview slot, requires the explicit choice, and re-reconciles under the resolved stored or imported slot before writing.
- The installed v2b.0.3 PNG score of 42/42 carries forward because OCR and row parsing are unchanged.
- One representative Slot 4 PDF conflict retest is sufficient before GIF, BMP, and commit/recovery acceptance continue.
- Claude retained three non-blocking later-patch items: the snake invariant inside the column-order fallback, an `N of M round markers` refusal warning, and inspection of the retained OCR Doc for a Table element.

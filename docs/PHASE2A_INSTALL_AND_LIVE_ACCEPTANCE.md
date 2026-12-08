# Phase 2a Installation and Live Acceptance

Do not install this candidate until independent review returns READY and Robert approves installation.

## Installation files

- Replace the existing Phase 1 script contents with `Fantasy_Football_Draft_Analyzer_Phase1.gs` from this package. Its grading version remains v3.0.2; only optional Phase 2 hooks were added.
- Add Apps Script files named `Phase2_Parser`, `Phase2_Adapters`, and `Phase2_Draft_Import`, using the corresponding `.gs` files.
- Add one HTML file named `DraftImport`, using `DraftImport.html`.
- Enable the manifest in Apps Script project settings and replace `appsscript.json` with the packaged manifest.
- Save all files, reload the spreadsheet, and use `Fantasy Analyzer → Install Phase 2 Components`.

Installation creates a protected `Import Log`, a private Drive archive folder, and Phase 2a version/status cells on Settings. It does not rebuild or clear the Phase 1 workbook.

## Live acceptance order

1. Confirm all 76 Phase 1 tests and all 133 Phase 2a tests pass locally.
2. Install Phase 2a and authorize the requested Spreadsheet, UI, Drive, and user-email scopes.
3. Confirm Phase 1 Refresh still reproduces the accepted Draft 1 grade and tie-break outputs.
4. Create a new empty `Draft N` tab using the existing Phase 1 menu.
5. Import one sanitized ESPN HTML fixture through `Fantasy Analyzer → Import Draft Data`.
6. Confirm 14 preview rows, correct slot, true overall picks, player names, positions, teams, and warnings.
7. Import one private real saved ESPN email into a separate empty test draft and confirm it also returns exactly 14 rounds without a duplicate-Round error. Do not add that private file to the repository.
8. Approve the sanitized-fixture import and confirm only `B:E`, optional `G3`, and Player-cell notes changed before Refresh outputs were written.
9. Confirm the Import Log contains one File Attempt and 14 Pick Write rows with the same Import ID.
10. Retry the same commit within the same sidebar session and confirm an idempotent no-op.
11. Attempt import into an occupied round and confirm it is blocked with the prior Import ID/timestamp when available.
12. Mark a test draft finished, decline the warning, and confirm nothing changes.
13. Test CSV and TSV fixtures or equivalent sanitized files.
14. Upload a recognized Phase 2b type and confirm it is archived/logged Deferred but writes no picks.
15. Run one file at exactly 10 MB. If Apps Script rejects it, lower `PHASE2A.MAX_FILE_BYTES` to the largest passing size, update README/tests, and rerun review.
16. Show and hide support tabs and confirm Import Log follows the optional hook without changing the original Phase 1 support-sheet array.

Phase 2a closes only after this live sequence passes and the repository snapshot is updated.

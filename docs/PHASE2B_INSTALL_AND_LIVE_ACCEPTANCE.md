# Phase 2b v2b.0.4 — Installation and Live Acceptance

Status: **Claude approved; ready to install and resume live acceptance**  
Live baseline: Phase 1 v3.0.2 and Phase 2a v2a.0.3

## Before installation

1. Keep the live Google Sheet open, but close the Import Draft Data sidebar.
2. Open **Extensions → Apps Script**.
3. Do not replace the Apps Script file that contains Phase 1 (it may be named `Code.gs` in your project); the packaged `Fantasy_Football_Draft_Analyzer_Phase1.gs` is byte-identical to that installed Phase 1 code.
4. Replace the complete contents of these three project files with the reviewed READY copies:
   - `Phase2_Parser.gs`
   - `Phase2_Adapters.gs`
   - `Phase2_Draft_Import.gs`
5. Save the Apps Script project.

`DraftImport.html`, `appsscript.json`, and the Phase 1 file are unchanged from installed v2b.0.2. No new authorization is introduced. The code does not access Gmail, make external HTTP requests, add Cloud Vision, or share files.

## Install the components

1. Reload the Google Sheet.
2. Select **Fantasy Analyzer → Install Phase 2 Components**.
3. Approve the Phase 2b confirmation.
4. Complete Google's authorization flow if it appears.
5. Confirm the success dialog says `Phase 2b v2b.0.4`.
6. Select **Fantasy Analyzer → Import Draft Data** and confirm the green sidebar band says `Phase 2b v2b.0.4`.

If installation says the Advanced Drive service is missing or names an unsupported format, stop and record the exact message. Do not change the manifest or add Cloud Vision as a workaround.

## A. Phase 1 regression

1. Run **Fantasy Analyzer → Validate Phase 1 Build** and confirm it passes.
2. Run **Fantasy Analyzer → Refresh Analyzer** and confirm the existing completed/in-progress draft results do not change unexpectedly.
3. Confirm `Settings!B17` remains `3.0.2`.

## B. Spreadsheet conversion evidence

The v2b.0.1 live previews for XLSX, XLS, and ODS each passed 14/14, and v2b.0.2 through v2b.0.4 do not change the spreadsheet-conversion path. Claude did not require repetition; this evidence carries forward.

Use one empty unfinished Draft tab. For each file below, choose **Generic structured**, add only that one file, and wait for `Ready`:

1. `fixtures/phase2/structured_slot5.xlsx`
2. `fixtures/phase2/structured_slot5.xls`
3. `fixtures/phase2/structured_slot5.ods`

For each preview, confirm:

- The file message names `Draft Results` as the converted worksheet.
- Exactly 14 rows appear.
- Every Round and Player matches `structured_slot5.csv`—14 of 14 exact pairs.
- The Overall Pick sequence is `5, 12, 21, 28, 37, 44, 53, 60, 69, 76, 85, 92, 101, 108`.
- No Draft row changes before **Import Approved Picks** is clicked.

Click **Clear Preview** between files. Do not import yet.

## C. Drive OCR accuracy gate

Installed v2b.0.3 produced 14/14 for Slot 3, 14/14 for Slot 4, and 14/14 for Slot 5: **42/42**. Claude approved carrying that score forward because v2b.0.4 does not change OCR or row parsing. Do not repeat the PNGs.

The completed v2b.0.3 comparison used **ESPN layout** and these sanitized raster files:

1. `fixtures/phase2/espn_slot3_visual.png` compared with `espn_slot3.html`
2. `fixtures/phase2/espn_slot4_visual.png` compared with `espn_slot4.html`
3. `fixtures/phase2/espn_slot5_visual.png` compared with `espn_slot5.html`

The required gate was at least 38 of 42 exact pairs, with every non-exact player visibly retained or flagged and zero silent substitutions. The recorded score is 42/42.

After installing v2b.0.4, preview `espn_slot4_visual.pdf` against a target storing Draft Slot 1. Confirm it reaches `Ready`, produces the expected 14 Slot 4 rows, keeps the yellow slot conflict visible, and does not place false Slot 1 snake warnings on the rows. This PDF contains a clean text layer, so it verifies the PDF conversion and parser path but is not counted as part of the real OCR accuracy measurement.

Finally, preview `espn_slot3_visual.gif` and `espn_slot3_visual.bmp`. Confirm each reaches `Ready` and produces the expected 14 slot-3 rows. These checks verify the remaining routed visual formats.

Slot 5 must now produce all 14 expected pairs without manual correction. Every Slot 5 row should be marked `Review` with: `Row rebuilt from column-ordered OCR text; confirm player, position, and NFL team alignment before approving.` Slots 3 and 4 should not receive that warning. If the three-file accuracy total remains below 38/42 or any player is silently changed, stop Phase 2b acceptance. Do not import and do not add Cloud Vision without a revised design and Robert's approval.

## D. Commit, traceability, and recovery

1. Clear the preview, add `structured_slot5.xlsx`, and verify 14 rows again.
2. Click **Import Approved Picks** once and approve the confirmation.
3. Confirm the target draft contains the 14 expected static values and grades normally after Refresh.
4. Run the same identical import again and confirm the system treats it as an idempotent no-op or blocks occupied rows without changing the draft.
5. Open **Fantasy Analyzer → Show Import Log**.
6. For the successful XLSX File Attempt, confirm the Original File Drive ID and Converted Sheet/OCR Document Drive ID are both populated.
7. Confirm its 14 Pick Write rows carry the same Import ID and converted artifact ID.
8. Upload `Phase2b_Deferred_10MB_Test.png` to an empty draft. It contains a Draft 2 pick table in an unverified non-ESPN layout, so it should fail recoverably after OCR/parsing. Confirm no Draft input row changes and its failed File Attempt retains both the archived original ID and the OCR artifact ID when Google created one.

## Acceptance decision

Phase 2b v2b.0.4 passes only when:

- Phase 1 validation/refresh remains correct.
- XLS, XLSX, and ODS each reproduce at least 95% of their 14 expected pairs; the supplied fixtures should produce 14/14 each.
- The three-PNG Drive OCR comparison reaches at least 38/42 exact Round-and-Player pairs with zero silent substitutions.
- The PDF reaches the conversion/parser path; its text-layer result is recorded separately from the OCR score.
- GIF and BMP reach the conversion/parser path successfully.
- Artifacts remain traceable in Import Log.
- A conversion/OCR failure writes no Draft input.
- Retry behavior remains safe and the workbook still contains no cell formulas.

Record screenshots of the sidebar version, each format result, the OCR counts, the successful Draft, and the relevant Import Log rows. Keep private uploads and Drive IDs out of the repository and review packet.

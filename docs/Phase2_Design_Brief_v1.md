# Fantasy Football Draft Analyzer — Phase 2 Design Brief v1

Project label: **Automation and Review**  
Phase: **2 — Screenshot Ingestion**  
Status: **Design candidate for Robert approval and Claude review; no Phase 2 code authorized yet**

## 1. Outcome

Phase 2 adds a user-friendly screenshot importer inside Google Sheets. A user selects a `Draft N` tab, drops one or more ESPN draft-result screenshots into a sidebar, reviews the detected picks, corrects any uncertain rows, and approves the import. Apps Script then writes static values into the existing Phase 1 draft-input columns and runs the existing Refresh process.

Phase 1 grading remains the authority. Phase 2 is an input adapter, not a new grading engine.

## 2. Approved project rules carried forward

1. No spreadsheet-cell formulas.
2. All calculations, validation, logging, and writes are performed by Apps Script.
3. Phase 1 v3.0.2 is preserved; its grading contract and 76 tests must remain unchanged.
4. Build one phase at a time. No Phase 3 feature may be pulled into Phase 2.
5. No automatic overwrite of existing picks.
6. No unreviewed OCR result may be treated as authoritative.
7. The system displays only the existing consensus letter grades; screenshot ingestion does not add platform grades.

## 3. Recommended input experience

Add one menu command:

`Fantasy Analyzer → Import Draft Screenshots`

The command opens an Apps Script HTML sidebar containing:

- Target Draft dropdown containing only valid `Draft N` tabs.
- Source dropdown, fixed to `ESPN` in the initial Phase 2 release.
- Drag-and-drop area accepting PNG and JPEG files.
- Multiple-file support for drafts that require more than one screenshot.
- `Read Screenshots` button.
- Editable preview table: Round, Player, Position, Team, Confidence, Warning.
- `Import Approved Picks` button, disabled until validation passes.
- Clear success or failure summary.

This is still “inside Sheets,” but it avoids relying on a worksheet image object.

## 4. Why the worksheet itself is not the drop zone

Google Apps Script can list and manipulate over-grid images, but the official `OverGridImage` interface does not expose the image bytes. Its old source-URL method is deprecated and is usually blank for newly inserted images. An image stored inside a cell can expose a Google-hosted content URL, but Google states that the URL expires after a short period and is tied to the requester's access.

Therefore, a pasted worksheet image is not a reliable ingestion contract. The sidebar receives the local file directly and can place it in a managed Drive folder before OCR begins.

Official references:

- [Apps Script OverGridImage](https://developers.google.com/apps-script/reference/spreadsheet/over-grid-image)
- [Apps Script CellImage](https://developers.google.com/apps-script/reference/spreadsheet/cell-image)

## 5. OCR approach

### Phase 2 primary path — Google Drive OCR

1. Sidebar sends each selected file to Apps Script.
2. Apps Script stores the original image in a code-created Drive folder.
3. The Advanced Drive service converts the image to a Google Doc using OCR with English as the language hint.
4. Apps Script reads the extracted text from the OCR document.
5. The parser converts the text into proposed pick rows.

Google officially supports OCR when an image is uploaded and converted to Google Docs. This path keeps the proof of concept inside the Google Workspace stack and avoids introducing a separately billed computer-vision service before accuracy is measured.

Reference: [Google Drive uploads and OCR conversion](https://developers.google.com/workspace/drive/api/guides/manage-uploads)

### Escalation gate — Cloud Vision only if measured evidence requires it

Drive OCR returns text but not the detailed page geometry needed for difficult multi-column layouts. If the calibration screenshots show that text order cannot be reconstructed reliably, the Phase 2 specification may replace Drive OCR with Cloud Vision `DOCUMENT_TEXT_DETECTION`, which returns page, block, paragraph, word, and break information.

This escalation is not automatic. It requires a failed acceptance result, an updated design decision, and Robert's approval. Cloud Vision also requires a Google Cloud project, authentication, and billing configuration. Current Google pricing provides the first 1,000 OCR units per month free and lists $1.50 per 1,000 units after that tier.

References:

- [Cloud Vision OCR](https://docs.cloud.google.com/vision/docs/ocr)
- [Cloud Vision pricing](https://cloud.google.com/vision/pricing)

## 6. Parsing scope

The initial parser supports **one known ESPN draft-results layout**. It does not attempt to recognize every ESPN page or other fantasy platform.

Parser stages:

1. Normalize whitespace, punctuation, apostrophes, and common OCR substitutions.
2. Identify round/pick markers from the verified ESPN sample layout.
3. Extract the candidate player name and any visible position/team text.
4. Match the candidate against `Player Reference` using exact normalized matching first.
5. Allow conservative fuzzy matching only when one candidate is clearly superior.
6. Assign a confidence state: `Confirmed`, `Review`, or `Unmatched`.
7. Reject duplicates, missing rounds, out-of-range rounds, and ambiguous player matches.

The parser must not invent a player, round, position, or team. An uncertain value remains visible for manual correction.

## 7. Import and overwrite rules

- Import writes only to the existing Phase 1 input fields for the approved `Draft N` tab.
- Values are written in one batch after the preview is approved.
- Existing nonblank pick rows are never replaced silently.
- If a target round is already populated, the preview shows a conflict and blocks import for that row.
- Duplicate rounds and duplicate players block approval until corrected.
- Round count comes from `Settings`, never a Phase 2 hardcoded value.
- Successful import calls the existing Phase 1 Refresh routine.
- If Refresh fails, the importer reports the error; it does not conceal or reclassify it.

## 8. Import ledger

Add one hidden support tab, `Screenshot Imports`, created and maintained only by code. It stores static values only.

Minimum fields:

- Import ID
- Timestamp
- Target Draft
- Source Platform
- Original File Name
- Source Image Drive ID
- OCR Document Drive ID
- Detected Round
- Raw Player Text
- Approved Player
- Position
- Confidence State
- Import Status
- Warning or Error

The original images and OCR documents remain in the managed Drive folder for auditability. Phase 2 does not automatically delete them.

## 9. Code structure

Phase 1 remains in its existing authoritative file. Phase 2 adds:

- `Phase2_Screenshot_Import.gs` — sidebar, Drive storage, OCR orchestration, validation, and writes.
- `Phase2_Parser.gs` — pure text normalization and ESPN parsing functions.
- `ScreenshotImport.html` — drag/drop, preview, editing, and approval interface.
- `phase2_tests.js` — parser, conflict, duplicate, and no-formula regression tests.
- `appsscript.json` update — only the minimum required scopes and the Advanced Drive service.

## 10. Security and reliability

- No API key is placed in a sheet cell or source file.
- The managed Drive folder remains private to the workbook owner unless the owner changes sharing.
- File type and size are checked before upload.
- Every import receives a unique ID so retries cannot create duplicate pick rows.
- A script lock prevents two imports from writing to the same draft simultaneously.
- Failure messages identify the file and stage that failed.
- Phase 2 never deletes user files, draft tabs, ledger rows, or source data.

## 11. Acceptance tests

Phase 2 is ready for live installation only when all conditions pass:

1. All 76 Phase 1 regression checks still pass without altered expected results.
2. Static scan confirms zero spreadsheet formula installation methods.
3. Five representative ESPN screenshot sets are tested across at least three draft slots and at least two screen sizes.
4. At least 90% of player-and-round pairs are extracted exactly before manual correction.
5. Every non-exact or ambiguous extraction is visibly flagged; there are zero silent substitutions.
6. The approved preview writes 100% of rows exactly as displayed.
7. Existing pick rows cannot be silently overwritten.
8. Duplicate rounds, duplicate players, missing rounds, and invalid draft tabs are blocked or explicitly flagged.
9. A multi-image draft does not duplicate picks.
10. The completed import refreshes the existing Phase 1 outputs without changing the grading contract.
11. The `Screenshot Imports` ledger records both successful and failed attempts.
12. Drive OCR and parser failures leave the workbook in a valid, recoverable state.

If Drive OCR cannot meet items 4 and 5, Phase 2 stops at the escalation gate. Cloud Vision is evaluated in a revised brief; it is not quietly added during coding.

## 12. Explicitly outside Phase 2

- CBS Sports, FantasyPros, RotoBaller, Sleeper, Yahoo, or NFL draft screenshot formats.
- Gmail ingestion or automated email reading.
- Direct web scraping or live ranking downloads.
- Automatic source-rank research.
- Python services.
- Injury, suspension, depth-chart, or role analysis.
- Draft recommendations during a live pick.
- Start/sit recommendations.
- Game predictions.
- Newsletter or Google Docs publishing.
- Changes to the C-1 grading method.

## 13. Decisions required before the specification

1. Confirm that the first Phase 2 release is ESPN-only.
2. Supply one representative ESPN screenshot showing the exact format to support.
3. Confirm that original screenshots and OCR documents should remain archived in the private managed Drive folder.
4. After the first screenshot is inspected, select four additional calibration examples with different draft slots or screen sizes; no new mock drafts are required if existing examples cover those cases.

## 14. Recommended next step

Robert supplies one representative ESPN draft-results screenshot. ChatGPT maps its visible structure to the proposed parser contract and updates this brief only if necessary. Claude then critiques the complete design. After reconciliation and Robert approval, ChatGPT writes the Phase 2 specification. Code begins only after that specification is approved.

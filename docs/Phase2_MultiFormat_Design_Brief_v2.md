# Fantasy Football Draft Analyzer — Phase 2 Multi-Format Ingestion Design Brief v2

Project label: **Automation and Review**  
Phase: **2 — Multi-Format Draft Ingestion**  
Status: **Design candidate for Robert approval and Claude review; no Phase 2 code authorized yet**

## 1. Outcome

Phase 2 adds one user-friendly draft-data importer inside Google Sheets. A user selects a `Draft N` tab, drops one or more supported files into a sidebar, reviews the detected picks, corrects any uncertain rows, and approves the import. Apps Script routes each file through the appropriate adapter, converts every result into one canonical pick structure, writes static values into the existing Phase 1 draft-input columns, and runs the existing Refresh process.

The supported initial file classes are:

- Structured tables: CSV, TSV, XLS, XLSX, and ODS.
- Visual or document files: PNG, JPG/JPEG, GIF, BMP, and PDF.
- Text documents: TXT and HTML.

“Multi-format” means the system can safely receive, classify, extract, preview, and validate these formats. It does not mean that every unknown website layout can be interpreted automatically. Unrecognized layouts stay in the editable preview and are never silently imported.

Phase 1 grading remains the authority. Phase 2 is an input adapter, not a new grading engine.

## 2. Approved project rules carried forward

1. No spreadsheet-cell formulas.
2. All calculations, validation, logging, and writes are performed by Apps Script.
3. Phase 1 v3.0.2 is preserved; its grading contract and 76 tests must remain unchanged.
4. Build one phase at a time. No Phase 3 feature may be pulled into Phase 2.
5. No automatic overwrite of existing picks.
6. No unreviewed OCR result may be treated as authoritative.
7. The system displays only the existing consensus letter grades; draft-data ingestion does not add platform grades.

## 3. Recommended input experience

Add one menu command:

`Fantasy Analyzer → Import Draft Data`

The command opens an Apps Script HTML sidebar containing:

- Target Draft dropdown containing only valid `Draft N` tabs.
- Optional source/platform dropdown: ESPN, CBS Sports, FantasyPros, RotoBaller, Local Draft Partner, or Unknown.
- Drag-and-drop area accepting the approved structured, visual, PDF, text, and HTML formats.
- Multiple-file support when a draft is split across several files or screenshots.
- `Read Draft Data` button.
- Editable preview table: Round, Player, Position, Team, Confidence, Warning.
- `Import Approved Picks` button, disabled until validation passes.
- Clear success or failure summary.

This is still “inside Sheets,” but it avoids relying on a worksheet image object or requiring a different workflow for each file type.

## 4. Why the worksheet itself is not the drop zone

Google Apps Script can list and manipulate over-grid images, but the official `OverGridImage` interface does not expose the image bytes. Its old source-URL method is deprecated and is usually blank for newly inserted images. An image stored inside a cell can expose a Google-hosted content URL, but Google states that the URL expires after a short period and is tied to the requester's access.

Therefore, a pasted worksheet image is not a reliable universal ingestion contract. The sidebar receives the local file directly, records its actual file type, and places it in a managed Drive folder before the correct adapter begins.

Official references:

- [Apps Script OverGridImage](https://developers.google.com/apps-script/reference/spreadsheet/over-grid-image)
- [Apps Script CellImage](https://developers.google.com/apps-script/reference/spreadsheet/cell-image)

## 5. File routing and extraction

Every file follows one shared pipeline:

`receive → validate type/size → archive original → select adapter → extract → normalize → preview → approve → write → refresh`

### Structured-file adapter

- CSV and TSV are parsed directly as text tables.
- XLS, XLSX, and ODS are converted by Google Drive to a temporary Google Sheet and read as values.
- The adapter looks for header synonyms such as Round, Pick, Player, Position, Team, and Overall Pick.
- If headers cannot be mapped confidently, the sidebar asks the user to map the columns before previewing rows.
- Spreadsheet formulas, macros, scripts, links, and formatting are never imported. Only displayed data values needed for draft picks are read.

Google Drive officially supports converting Microsoft Excel, OpenDocument Spreadsheet, CSV, TSV, and plain text to Google Sheets.

Reference: [Google Drive import conversions](https://developers.google.com/workspace/drive/api/guides/manage-uploads)

### Text/HTML adapter

- TXT is read as text.
- HTML is converted to text and normalized; scripts, styles, tracking content, and active elements are ignored.
- Known draft-result text patterns may be parsed automatically.
- Unknown text remains editable in the preview instead of being treated as a successful automatic match.

### Visual/PDF OCR adapter

### Phase 2 primary path — Google Drive OCR

1. The common intake layer sends each selected image or PDF to Apps Script.
2. Apps Script stores the original image in a code-created Drive folder.
3. The Advanced Drive service converts the image to a Google Doc using OCR with English as the language hint.
4. Apps Script reads the extracted text from the OCR document.
5. The parser converts the text into proposed pick rows.

Google officially supports converting JPEG, PNG, GIF, BMP, and PDF to Google Docs; image conversion uses OCR. This keeps the proof of concept inside the Google Workspace stack and avoids introducing a separately billed computer-vision service before accuracy is measured.

Reference: [Google Drive uploads and OCR conversion](https://developers.google.com/workspace/drive/api/guides/manage-uploads)

### Escalation gate — Cloud Vision only if measured evidence requires it

Drive OCR returns text but not the detailed page geometry needed for difficult multi-column layouts. If the calibration images or PDFs show that text order cannot be reconstructed reliably, the Phase 2 specification may replace the OCR portion—not the common intake layer—with Cloud Vision `DOCUMENT_TEXT_DETECTION`, which returns page, block, paragraph, word, and break information.

This escalation is not automatic. It requires a failed acceptance result, an updated design decision, and Robert's approval. Cloud Vision also requires a Google Cloud project, authentication, and billing configuration. Current Google pricing provides the first 1,000 OCR units per month free and lists $1.50 per 1,000 units after that tier.

References:

- [Cloud Vision OCR](https://docs.cloud.google.com/vision/docs/ocr)
- [Cloud Vision pricing](https://cloud.google.com/vision/pricing)

## 6. Canonical record and parsing scope

All adapters must return the same proposed record:

- Round
- Overall Pick, when supplied or deterministically derivable
- Player
- Position
- Team
- Source Platform
- Source File
- Confidence State
- Warning

This prevents the Phase 1 engine from knowing or caring whether a pick came from Excel, CSV, PDF, screenshot, HTML, or manual entry.

The initial visual parser supports **one verified ESPN draft-results layout**. Structured files are platform-neutral when their columns can be mapped. Other visual layouts can enter the preview, but they are not promised automatic interpretation until a sample and parser rule are approved.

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

Add one hidden support tab, `Draft Imports`, created and maintained only by code. It stores static values only.

Minimum fields:

- Import ID
- Timestamp
- Target Draft
- Source Platform
- Detected File Type
- Adapter Used
- Original File Name
- Original File Drive ID
- Converted Sheet or OCR Document Drive ID, when applicable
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

- `Phase2_Draft_Import.gs` — sidebar, Drive storage, adapter routing, validation, and writes.
- `Phase2_Adapters.gs` — structured-table, text/HTML, and OCR extraction adapters.
- `Phase2_Parser.gs` — pure normalization, header mapping, and known-layout parsing functions.
- `DraftImport.html` — multi-format drag/drop, column mapping, preview, editing, and approval interface.
- `phase2_tests.js` — router, adapter, parser, conflict, duplicate, and no-formula regression tests.
- `appsscript.json` update — only the minimum required scopes and the Advanced Drive service.

## 10. Security and reliability

- No API key is placed in a sheet cell or source file.
- The managed Drive folder remains private to the workbook owner unless the owner changes sharing.
- File extension, reported MIME type, and actual routing category are checked before extraction.
- Uploaded spreadsheets are treated only as data sources; formulas, macros, scripts, and active content are not carried into the analyzer.
- Every import receives a unique ID so retries cannot create duplicate pick rows.
- A script lock prevents two imports from writing to the same draft simultaneously.
- Failure messages identify the file and stage that failed.
- Phase 2 never deletes user files, draft tabs, ledger rows, or source data.

## 11. Acceptance tests

Phase 2 is ready for live installation only when all conditions pass:

1. All 76 Phase 1 regression checks still pass without altered expected results.
2. Static scan confirms zero spreadsheet formula installation methods.
3. The intake router correctly classifies every approved extension and rejects every non-approved test file.
4. Structured-file fixtures include CSV, XLSX, and at least one of TSV, XLS, or ODS.
5. Visual/document fixtures include PNG or JPG plus PDF; at least three ESPN visual examples cover different draft slots or screen sizes.
6. At least 95% of structured-file player-and-round pairs are mapped exactly before manual correction.
7. At least 90% of known-layout visual/PDF player-and-round pairs are extracted exactly before manual correction.
8. Every non-exact or ambiguous extraction is visibly flagged; there are zero silent substitutions.
9. The approved preview writes 100% of rows exactly as displayed.
10. Existing pick rows cannot be silently overwritten.
11. Duplicate rounds, duplicate players, missing rounds, and invalid draft tabs are blocked or explicitly flagged.
12. Multiple files for one draft do not create duplicate picks.
13. The completed import refreshes the existing Phase 1 outputs without changing the grading contract.
14. The `Draft Imports` ledger records file type, adapter, and both successful and failed attempts.
15. Adapter, conversion, OCR, and parser failures leave the workbook in a valid, recoverable state.

If Drive OCR cannot meet the visual/PDF accuracy and no-silent-error requirements, Phase 2 stops at the escalation gate. Cloud Vision is evaluated in a revised brief; it is not quietly added during coding.

## 12. Explicitly outside Phase 2

- Automatic interpretation of every CBS Sports, FantasyPros, RotoBaller, Sleeper, Yahoo, NFL, or local-provider visual layout.
- Arbitrary or executable file types, ZIP archives, macros, scripts, and password-protected documents.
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

## 13. Input decisions recorded

1. Robert approved broad multi-format intake rather than screenshot-only intake.
2. The approved whitelist is CSV, TSV, XLS, XLSX, ODS, TXT, HTML, PNG, JPG/JPEG, GIF, BMP, and PDF.
3. Existing saved ESPN Draft Results HTML files will be reused as private calibration inputs and as the source for sanitized visual-layout fixtures. The raw Gmail exports contain personal account and tracking information and will not be committed to the repository.
4. The existing Draft 1 pick table will be used to create safe TSV and CSV structured fixtures. Robert does not need to obtain a separate Excel or CSV export.
5. Original files and conversion/OCR documents remain in a private managed Drive folder for auditability; Phase 2 does not delete them automatically.
6. No new mock drafts or additional user uploads are required before Claude's design review.

## 14. Recommended next step

ChatGPT maps the existing ESPN HTML/layout samples and Draft 1 pick table to the canonical record and prepares sanitized test fixtures. Claude then critiques the complete design. After reconciliation and Robert approval, ChatGPT writes the Phase 2 specification. Code begins only after that specification is approved.

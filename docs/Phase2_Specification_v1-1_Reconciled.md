# Fantasy Football Draft Analyzer — Phase 2 Specification v1.1

Project label: **Automation and Review**  
Phase: **2 — Multi-Format Draft Ingestion**  
Status: **Reconciled after Claude review; pending final confirmation and Robert approval; no Phase 2 code authorized yet**  
Phase 1 baseline: **v3.0.2, live-accepted, 76 regression checks**

## 1. Purpose and authority

Phase 2 adds a safe, code-owned import layer to the existing Google Sheets analyzer. A user opens a sidebar from the `Fantasy Analyzer` menu, drops one or more approved files, reviews the proposed picks, corrects uncertain rows, approves the preview, and then allows Apps Script to write static values into an existing `Draft N` tab and run the existing Phase 1 Refresh.

This document reconciles the approved Phase 2 design brief with Claude's review. If an earlier Phase 2 design note conflicts with this specification, this specification governs after final approval.

Phase 1 remains the grading authority. Phase 2 may supply draft inputs, but it may not change grades, grading thresholds, editorial logic, source-research rules, or the meaning of any Phase 1 output.

## 2. Non-negotiable project rules

1. No Google Sheets cell may contain a formula. Apps Script performs all parsing, validation, reconciliation, logging, and writes; the workbook receives static values only.
2. Phase 1's C-1 grading contract and all 76 expected regression results remain unchanged.
3. Phase 2 does not overwrite an existing pick silently.
4. No OCR or parser output becomes authoritative until the user approves the preview.
5. The parser never invents a player, round, position, team, or platform.
6. Exact normalized name matching may confirm a player. Approximate matching may offer a suggestion, but it may never substitute automatically.
7. Every successful draft-row write is traceable to one Import ID.
8. Imports are recoverable and idempotent: a retry cannot silently duplicate a previously written pick.
9. Raw Gmail exports and other files containing personal or tracking data remain private and are never committed to the repository.
10. No Phase 3 feature is pulled into Phase 2.

## 3. Delivery sequence

The approved final Phase 2 scope includes all file types in Section 5. It is delivered in two separately tested increments so the deterministic pipeline is proven before conversion and OCR are added.

### Phase 2a — deterministic import pipeline

Phase 2a delivers:

- Sidebar, target-draft selection, parser selector, drag-and-drop intake, progress, editable preview, and approval.
- Router recognition for the complete Phase 2 whitelist.
- Operational adapters for CSV, TSV, TXT, and HTML.
- One verified ESPN draft-results text parser shared by TXT and stripped HTML.
- Exact normalized matching, suggestion-only approximate matching, and all confidence states.
- Safe static-value writes to `Draft N`.
- `Import Log`, private Drive archive, concurrency control, and Phase 1 Refresh.
- Clear `Available in Phase 2b` classification for XLS, XLSX, ODS, PNG, JPG/JPEG, GIF, BMP, and PDF. Those files are recognized in 2a but are not yet extractable or importable.

Phase 2a uses `DriveApp` to archive originals. Installing or first running it therefore causes the user-visible Drive authorization change in Phase 2a.

### Phase 2b — Drive conversion and OCR

After Phase 2a passes automated and live acceptance, Phase 2b delivers:

- XLS, XLSX, and ODS conversion to temporary Google Sheets and value-only extraction.
- PNG, JPG/JPEG, GIF, BMP, and PDF conversion/OCR to temporary Google Docs.
- OCR text fed into the same verified ESPN text parser already used by Phase 2a.
- OCR-versus-HTML accuracy measurement and the escalation decision in Section 13.
- Advanced Drive service configuration and any associated user-visible authorization or project setup.

Phase 2b is not installed until Phase 2a is accepted. No Cloud Vision path is pre-built.

## 4. User workflow

1. The user opens a valid `Draft N` tab or chooses one in the sidebar.
2. The user selects `Fantasy Analyzer → Import Draft Data`.
3. The sidebar lists only tabs whose names match `^Draft ([1-9]\d*)$` and whose Phase 1 structure is recognized.
4. The user chooses a target draft and parser mode:
   - `ESPN layout`
   - `Generic structured`
5. The user drops one or more files. Each file is checked client-side against the extension/MIME whitelist and the provisional raw-file limit.
6. The browser sends one file per server call. Each call archives, routes, extracts, normalizes, and returns proposed records or a recoverable file-specific failure.
7. Results from successful files accumulate in one editable preview. If an HTML file contains more than one ESPN report-card block, the sidebar requires the user to select one detected Draft Report before its pick rows enter the preview. A failed file remains visibly failed and does not erase other results.
8. The user corrects fields, resolves ambiguous names, reviews unmatched names, and resolves duplicate or occupied-round conflicts.
9. The sidebar validates the entire proposed write set again.
10. If `Draft Finished` (`B4`) is checked, the sidebar warns the user and requires an explicit confirmation. Declining leaves the workbook untouched.
11. The user selects `Import Approved Picks`.
12. Under a script lock, the server re-reads the target tab, rechecks every conflict, verifies ledger capacity and Import ID state, writes the approved values in one controlled operation, appends the log, and runs the existing Phase 1 Refresh.
13. The sidebar reports the exact files, picks, unmatched players, skipped rows, and any Refresh warning.

The preview—not the raw parser result—is the import contract. The approved values shown to the user must equal the values written to the workbook.

## 5. File whitelist and routing contract

The extension, browser-reported MIME type, and routing category are checked together. A renamed executable or unsupported payload is rejected rather than routed by extension alone.

| File type | Phase 2a behavior | Phase 2b behavior | Adapter output |
|---|---|---|---|
| CSV | Parse directly | Same | Value table |
| TSV | Parse directly | Same | Value table |
| TXT | Decode and normalize text | Same | Text |
| HTML/HTM | Sanitize, strip active/tracking content, extract text | Same | Text |
| XLS/XLSX/ODS | Recognize; show `Available in Phase 2b` | Drive conversion, read displayed values only | Value table |
| PNG/JPG/JPEG/GIF/BMP | Recognize; show `Available in Phase 2b` | Drive OCR | Text |
| PDF | Recognize; show `Available in Phase 2b` | Drive OCR | Text |

Operational limits:

- Provisional maximum raw file size: 10 MB per file. Because binary upload uses base64 and Google publishes no `google.script.run` payload ceiling for this route, Phase 2a live acceptance must prove a file at the configured cap. If it fails, the cap is lowered to the largest tested reliable size and the README and sidebar display the corrected limit.
- The configured limit is enforced in the sidebar before any upload and rechecked on the server.
- One `google.script.run` request carries exactly one file.
- Every file is sent once as base64 so the server can archive the exact uploaded bytes before extraction. Sending text formats only as decoded strings is intentionally rejected because it would reconstruct, rather than preserve, the original file and would break the private audit-archive contract.
- Multiple selected files are processed by a client-side queue with per-file state: `Queued`, `Reading`, `Ready`, `Deferred`, or `Failed`. `Deferred` means the file is recognized but its adapter arrives in Phase 2b. Review is a row-level condition, not a file state.
- A session may assemble preview rows from multiple successfully processed files.
- ZIP archives, password-protected documents, macros, executable content, and unlisted extensions are rejected.

## 6. Adapter and parser boundaries

### 6.1 Structured adapter

The structured adapter reads values only. It never imports spreadsheet formulas, macros, scripts, links, formatting, hidden content, named ranges, or protections.

Accepted header names are case-insensitive after trimming and punctuation normalization:

| Canonical field | Accepted headers |
|---|---|
| Round | `Round`, `Rd`, `R` |
| Overall Pick | `Overall Pick`, `Overall`, `Pick`, `Pick No`, `Pick Number` |
| Player | `Player`, `Player Name`, `Name` |
| Position | `Position`, `Pos` |
| NFL Team | `NFL Team`, `Team`, `Tm` |

`Player` and at least one of `Round` or `Overall Pick` are required. If only Overall Pick is present, Round is derived from the league team count. Position and NFL Team are optional and remain blank when neither the source nor an exact Player Reference match supplies them.

There is no interactive column-mapping interface in Phase 2. If fixed headers cannot be mapped, the sidebar displays the headers found and the required alternatives, and the user fixes the source file.

CSV and TSV parsing must be deterministic and handle quoted values, delimiters inside quoted fields, UTF-8 byte-order marks, CRLF/LF line endings, and empty optional columns.

### 6.2 HTML/TXT adapter

- HTML is treated as untrusted content.
- Scripts, styles, forms, remote images, tracking elements, links, and executable/active content are ignored.
- The adapter extracts text and relevant table/list cells without executing the document.
- TXT is decoded from the archived bytes, with a clear failure when it cannot produce usable text.
- Both outputs feed the same text parser.

### 6.3 Shared ESPN text parser

The initial text parser supports one verified ESPN draft-results layout derived from the existing saved ESPN emails. In the verified layout, each report-card message contains one `My Roster` block holding the recipient's 14 drafted players. Other fantasy-team names appear in a separate `League Grades` block and are not roster records. The parser scopes pick extraction to `My Roster` and ignores `League Grades`, advertising, headers, and footers.

The parser pipeline is:

1. Normalize text and punctuation.
2. Identify ESPN report-card message boundaries and each message's `My Roster` boundary.
3. Extract Round, Overall Pick, Player, Position, and NFL Team when present.
4. Validate and derive deterministic fields.
5. Reconcile the player name against `Player Reference` without automatic fuzzy substitution.
6. Assign confidence and warnings.

**Draft Report identification.** A saved individual ESPN email normally contains exactly one report-card/`My Roster` block, which is selected deterministically because it is unique. A Gmail thread/page export may contain multiple separate ESPN report-card messages; one supplied private calibration file contains five. In that case, the parser returns a list of detected Draft Reports using sanitized identifying context such as report ordinal, league/draft label, fantasy-team label, and message time when present. The sidebar requires a `Draft Report` choice with nothing preselected, and only the selected report contributes proposed rows. If no `My Roster` boundary is recognized, the file fails recoverably with `My Roster boundary not recognized in this ESPN layout`. If one report itself contains multiple teams' roster blocks, Phase 2 fails recoverably rather than inferring ownership; that layout is outside the verified parser contract.

TXT, stripped HTML, and Phase 2b OCR text all call this same parser. Provider-specific parsers for CBS Sports, FantasyPros, RotoBaller, NFL, Sleeper, Yahoo, or local platforms are not promised by Phase 2.

## 7. Normalization, matching, and confidence

### 7.1 Canonical text normalization

Before matching and before writing:

- Decode HTML entities.
- Convert non-breaking and repeated whitespace to single ordinary spaces.
- Trim leading and trailing whitespace.
- Convert curly single quotes and apostrophes to ASCII `'`.
- Convert curly double quotes to ASCII `"`.
- Normalize common dash variants to `-` where the dash is semantic text.
- Preserve letters, suffixes, hyphens, periods, and capitalization in the displayed player name after the safe punctuation conversion.

`Player Reference` names are treated as the canonical display spellings under the same normalization rules.

Position is normalized before preview and writing:

| Raw position | Canonical Phase 1 position |
|---|---|
| `QB` | `QB` |
| `RB` | `RB` |
| `WR` | `WR` |
| `TE` | `TE` |
| `K`, `PK` | `K` |
| `D/ST`, `DST`, `D-ST`, `DEF` (any letter case) | `D/ST` |

Any other nonblank raw Position becomes blank and produces a `Review` warning naming the raw value. Phase 2 never writes a nonblank Position outside `PHASE1.POSITIONS` (`QB`, `RB`, `WR`, `TE`, `K`, `D/ST`).

### 7.2 Confidence states

| State | Meaning | Can user approve import? |
|---|---|---|
| Confirmed | Exact normalized match to one Player Reference name | Yes |
| Review | Required fields parse and the player has an exact match, but a defined discrepancy requires attention | Yes, after visible review/confirmation |
| Ambiguous | No exact name match and two or more plausible Player Reference suggestions compete | No; user must select or type the intended player |
| Unmatched | No exact Player Reference match and no safe unique identity is established | Yes; imports the normalized player text exactly as approved |

Approximate name comparison may produce one or more clickable suggestions. It never changes the Player field on its own. Clicking a suggestion is a user edit and must update the preview visibly before approval.

An `Unmatched` row is a normal incremental-research state, not a parser failure. It writes to `Draft N`; the subsequent Phase 1 Refresh reports that player as not in `Player Reference`, exactly as it would for a hand-typed name. An `Ambiguous` row blocks only until the user makes the identity explicit.

`Review` is assigned only when at least one of these row-level triggers exists:

1. The player has an exact normalized match, but a nonblank source Position disagrees with the canonical `Player Reference` Position.
2. The player has an exact normalized match, but a nonblank source NFL Team disagrees with the canonical `Player Reference` team.
3. A governing Draft Slot exists and the proposed Overall Pick is inconsistent with the snake position for that Round.
4. The raw Position is nonblank but cannot be mapped to `PHASE1.POSITIONS`.

A proposed Draft Slot for blank `G3` is shown in a draft-level confirmation banner rather than changing all row confidence states. Confidence precedence is `Ambiguous`, then `Unmatched`, then `Review`, then `Confirmed`; warnings remain visible even when a higher-precedence state governs.

## 8. Canonical proposed-pick record

Every adapter returns records with the same logical schema:

| Field | Rule |
|---|---|
| Source File ID | Internal ID for the uploaded file within the session |
| Source File Name | Original filename, sanitized for display |
| Source File Type | Canonical routed type |
| Adapter | Structured, HTML/Text, Drive Conversion, or Drive OCR |
| Parser Mode | ESPN layout or Generic structured |
| Selected Draft Report | Unique report-block label when an ESPN file contains one or more detected reports |
| Source Row/Ordinal | Stable location within the source for diagnostics |
| Raw Round | Unmodified extracted text |
| Raw Overall Pick | Unmodified extracted text |
| Raw Player | Unmodified extracted text |
| Raw Position | Unmodified extracted text |
| Raw NFL Team | Unmodified extracted text |
| Round | Required positive integer within the Settings round count |
| Overall Pick | Optional positive integer; may remain blank |
| Player | Required normalized approved display name |
| Position | Optional; must use an allowed Phase 1 position when nonblank |
| NFL Team | Optional normalized abbreviation/text |
| Confidence State | Confirmed, Review, Ambiguous, or Unmatched |
| Suggested Player(s) | Suggestions only; never auto-applied |
| Warning | Human-readable issue or blank |

An Import ID is created when the server accepts the first file for a selected target-draft sidebar session. It is the sole session/attempt identifier and remains stable while that target remains open. It identifies the complete attempt even if parsing or approval later fails. Every file-attempt row and every eventual pick-write row from that attempt carries the same ID. Changing the target draft or reopening the sidebar starts a new Import ID.

## 9. Draft slot and overall-pick rules

- If the selected source report contains Round 1 Overall Pick and `Draft N!G3` is blank, that Overall Pick becomes the proposed Draft Slot.
- The proposed slot must be an integer from 1 through `Settings` Number of Teams.
- If `G3` already contains the same slot, no conflict exists.
- If `G3` is populated with a different slot, the preview shows both values and blocks approval until the user chooses which value governs.
- A chosen imported slot is written to `G3` in the same commit as the picks.
- If Overall Pick is missing but a valid Draft Slot exists, Phase 2 may leave column B blank. Phase 1 will deterministically calculate the effective snake pick during Refresh.
- If Round is missing and Overall Pick is present, Round is `ceil(Overall Pick / Number of Teams)` and must fall within the Settings round count.
- Once a Draft Slot governs, each nonblank proposed Overall Pick is compared with Phase 1 snake order for its Round. A disagreement assigns `Review` and displays `Overall pick N is not slot S's pick in round R`. The warning does not block approval by itself.
- Phase 2 does not alter Phase 1's snake-pick function or grading use of effective pick.

## 10. Exact workbook write contract

The target must be an existing, structurally valid `Draft N` tab. Phase 2 does not create a draft automatically.

For each approved record, the row is `PHASE1.FIRST_PICK_ROW + Round - 1`, and Phase 2 writes only:

| Draft field | Cell/column | Phase 2 behavior |
|---|---|---|
| Draft Slot | `G3` | Write only when approved under Section 9 |
| Overall Pick | Column B | Write supplied/approved value; otherwise leave blank |
| Player | Column C | Write required normalized approved value |
| Position | Column D | Write approved value or blank |
| NFL Team | Column E | Write approved value or blank |

Phase 2 must not write to:

- Column A (Phase 1 code-owned Round numbers).
- Columns F:H (Phase 1 outputs).
- Columns J:L (manual override and editorial fields).
- Draft name/date, Draft Finished, overall grades, summaries, or verdict cells.

The four pick fields B:E for all approved rounds are written as static values in one range operation after all server-side revalidation succeeds. Noncontiguous round imports may use one rectangular B:E write assembled from a fresh read so untouched rows remain byte-for-byte equivalent in value.

### Existing-data rules

- Any nonblank B:E value in a target round makes that round occupied.
- An occupied round blocks that proposed row unless every existing B:E value exactly equals the approved record and the player cell already carries the same Phase 2 Import ID. That exact case is an idempotent retry and creates no second write or log duplication.
- Idempotent retry applies only while the same Import ID is retained. If an occupied Player cell carries a different Phase 2 Import ID note, the conflict shows that prior Import ID and its timestamp from `Import Log`, so a completed earlier import is recognizable rather than unexplained.
- Phase 2 does not offer `Replace`, `Merge`, or `Clear` in this phase.
- Duplicate proposed rounds and duplicate proposed player names block approval.

### Import ID trace

The importer writes `Phase 2 Import ID: <id>` as a note on the Player cell in column C for every committed pick. The ID is also stored in `Import Log` with Target Draft and Round. Phase 2 must not erase unrelated existing note text; however, a blank input row with an unexplained pre-existing note is flagged for review rather than overwritten silently.

## 11. Import Log

Phase 2 creates one hidden, code-owned support sheet named exactly `Import Log`. No Phase 2 workbook tab may begin with `Draft` unless it is a valid `Draft N` tab.

`Import Log` contains static values only and is append-only in Phase 2. It records both file-level attempts and committed pick rows.

Minimum columns:

1. Log Type (`File Attempt` or `Pick Write`)
2. Import ID
3. Timestamp
4. Target Draft ID
5. Target Draft Tab
6. Target Round
7. Source Platform/Parser Mode
8. Selected Draft Report
9. Detected File Type
10. Adapter Used
11. Original File Name
12. Original File Drive ID
13. Converted Sheet or OCR Document Drive ID
14. Source Row/Ordinal
15. Raw Player Text
16. Approved Player
17. Approved Position
18. Approved NFL Team
19. Confidence State
20. Status (`Archived`, `Parsed`, `Previewed`, `Committed`, `Failed`, `Deferred`, or `Idempotent retry`)
21. Warning or Error

Column 13 is reserved in Phase 2a and remains blank until a Phase 2b conversion or OCR document exists.

The log has a hard cap of 5,000 data rows. Before accepting each file server call, Phase 2 reserves/checks capacity for its one final file-attempt row; if no row is available, it refuses before archiving the file. Before a pick commit, it separately proves capacity for every required pick-write row. A file attempt appends one final outcome row after parsing succeeds or fails; it does not append a new row for every intermediate status. If a required append would exceed the cap, Phase 2 refuses with a clear message and changes neither the draft nor the log. It never truncates, rotates, or deletes log rows silently.

## 12. Sidebar behavior and validation

The sidebar contains:

- Target Draft selector.
- Parser selector: `ESPN layout` or `Generic structured`.
- Conditional Draft Report selector shown only when an ESPN file contains multiple report-card blocks; nothing is preselected.
- Drag-and-drop/file-picker area with accepted extensions and the current configured file limit shown.
- Per-file progress and failure state.
- Editable preview columns: Include, Round, Overall Pick, Player, Position, NFL Team, Confidence, Suggestion, Warning, Source File.
- `Import Approved Picks` button disabled while any included row is invalid, ambiguous, duplicated, or in conflict.
- A confirmation dialog for a finished draft.
- Final result summary and a link-style instruction for showing `Import Log` from the analyzer menu.

Validation happens twice: first in the browser for usability, then again on the server immediately before writing. Client state is never trusted as the only validation.

## 13. Phase 2b conversion, OCR, and escalation gate

### Spreadsheet conversion

- Advanced Drive service creates a temporary Google Sheet from XLS, XLSX, or ODS.
- Apps Script reads displayed values from the selected/recognized data sheet.
- No source formula, macro, link, script, formatting, or protection is copied to the analyzer.
- If multiple source worksheets plausibly contain draft data and no deterministic winner exists, extraction returns a reviewable failure naming the candidate worksheets; it does not guess.

### Drive OCR

- Advanced Drive service converts PNG, JPG/JPEG, GIF, BMP, or PDF to a temporary Google Doc with English as the language hint.
- Apps Script reads the extracted plain text.
- The shared ESPN text parser produces proposed records.
- Multi-page PDF text may be processed when it remains within Apps Script execution limits; otherwise the file fails recoverably with a size/complexity message.

### Accuracy gate

At least three sanitized ESPN fixtures with 14 picks each are represented as ground-truth HTML and corresponding visual/PDF inputs. HTML parsing and OCR parsing are diffed on the same 42 player-and-round pairs.

- HTML must extract at least 98% of the ground-truth pairs before correction.
- Visual/PDF OCR must extract at least 90%, meaning at least 38 of 42 pairs exactly before correction.
- Every non-exact result must be visibly flagged; there may be zero silent substitutions.

If Drive OCR fails the accuracy or no-silent-error gate, Phase 2b stops. Cloud Vision `DOCUMENT_TEXT_DETECTION` may be evaluated only through a revised design decision and Robert's explicit approval. It replaces only the OCR extraction step; it does not replace the sidebar, router, canonical record, shared parser, preview, write contract, or log.

## 14. Privacy, archive, authorization, and retention

- Phase 2a creates one descriptively named private Drive folder, such as `Fantasy Football Draft Analyzer — Private Import Archive`.
- The folder ID is retained in script properties, not a visible sheet cell.
- The folder and its contents are never shared by code.
- Original uploads are archived for auditability. Phase 2b conversion sheets and OCR documents are retained in the same private archive or a private child folder.
- Phase 2 provides no automatic deletion, purge, or retention schedule. A purge command is a future-phase decision.
- Raw saved Gmail exports are calibration inputs only. Sanitized fixtures retain draft facts required for testing and remove email addresses, message metadata, account identifiers, tracking parameters, and unrelated email content.
- No API key, credential, token, or private folder ID is stored in a workbook cell or committed source file.
- Phase 2a uses the explicit `https://www.googleapis.com/auth/drive` scope because Apps Script's documented `DriveApp.createFolder`, `Folder.createFile`, and `DriveApp.getFolderById` operations require the full Drive scope; `drive.file` is not sufficient for this `DriveApp` archive design. The README must explain this user-visible authorization and why the private archive requires it. [Official DriveApp reference](https://developers.google.com/apps-script/reference/drive/drive-app) and [Folder reference](https://developers.google.com/apps-script/reference/drive/folder).
- The README must separately state that Phase 2b requires the Advanced Drive service and may prompt for additional configuration or consent.

## 15. Live-workbook upgrade and Phase 1 integration

Phase 2 is installed into the existing live Phase 1 v3.0.2 workbook. It is not a blank-workbook rebuild and does not ask the user to recreate Phase 1.

The integration may make only the following narrow changes to the authoritative Phase 1 source surface:

1. Refactor `onOpen()` to retain a menu variable and call `if (typeof addPhase2MenuItems_ === 'function') addPhase2MenuItems_(menu);` before `menu.addToUi()`. All Phase 2 labels and handler names live in `Phase2_Draft_Import.gs`; the Phase 1 file remains valid when installed alone.
2. Add optional Phase 2 setup/validation hooks after the Phase 1 workbook exists.
3. Add `Import Log` directly to the managed-name set in `assessWorkbookBlankness_`, so Phase 1 Initial Setup refuses a workbook containing a Phase 2 remnant.
4. Allow the existing show/hide support-tab commands to call optional Phase 2 helpers that show/hide `Import Log` when it exists.
5. Allow managed-sheet ordering to call an optional Phase 2 helper that places `Import Log` with support sheets when it exists.

The integration must not modify grading rules, grade calculation, draft summary calculation, source comparability, Player Reference behavior, the Drafts or All Picks schemas, or expected Phase 1 test fixtures.

Recommended menu additions:

- `Install Phase 2 Components`
- `Import Draft Data`
- `Show Import Log`

`Install Phase 2 Components` is explicit, idempotent, and non-destructive:

- It first validates that the existing Phase 1 structure is present.
- It creates `Import Log` only if absent and applies its code-owned formatting/protection.
- It creates or locates the private archive folder and stores only its ID in script properties.
- It adds no formula and does not clear, migrate, rename, copy, or delete any existing tab or data.
- Re-running it repairs only missing Phase 2-owned formatting/protection/metadata and never resets log rows.

“Phase 1 frozen” means its grading contract and outputs remain frozen; it does not mean the container-bound project is byte-for-byte untouchable. The minimal menu/support integration above is necessary and must be covered by the unchanged 76 regression expectations.

`PHASE1.SUPPORT_SHEETS` remains the original five-name array. `Import Log` must not be appended to it because standalone Phase 1 show/hide functions call `requireSheet_` for every name and would fail when Phase 2 is absent. Optional Phase 2 helper hooks preserve both standalone operation and installed Phase 2 behavior.

The modified Phase 1 file contains no `DriveApp.`, `OCR`, `Vision`, `UrlFetchApp`, or trigger identifier that violates the existing Phase 1 T1/T2 scans. Phase 2 implementation labels and direct command handlers remain in Phase 2 files; the Phase 1 file contains only the approved optional helper hooks. The Phase 1 version is bumped through the approved release process, but its 76 expected results do not change.

Because the ledger is named `Import Log`, `collectDraftInputs_` must ignore it without reporting an invalid `Draft...` tab. A Refresh with `Import Log` present must have no ignored-tab warning. The implementation should achieve this without making `Import Log` a required Phase 1 sheet for a workbook that has not installed Phase 2.

## 16. Transaction, concurrency, and recovery contract

- Preview extraction does not mutate Draft tabs.
- The original-file archive and file-attempt log may exist even when parsing fails; this is part of the audit record.
- Final approval acquires a document/script lock before rereading the target and Import Log.
- Server-side validation must finish before the first draft-cell write.
- Ledger capacity must be proven before the first draft-cell write.
- Draft values, player-cell Import ID notes, and committed log rows are treated as one logical transaction.
- If an Apps Script exception occurs after a partial physical write, the importer catches it, attempts to restore the just-read B:E values, Player-cell notes, and `G3` value, records or reports the failure, and never calls Phase 1 Refresh on a known partial state.
- If rollback itself fails, the user receives a high-visibility recovery message naming the Draft tab, rounds, and Import ID; the system does not claim success.
- Phase 1 Refresh runs only after the committed input state and log state are verified.
- A Refresh failure does not roll back correctly imported input values. It is reported distinctly as `Import committed; Refresh failed`, with the Import ID and original Phase 1 error.

## 17. Acceptance gates

### 17.1 Phase 2a automated and fixture tests

1. `phase2_tests.js` executes the unmodified `phase1_tests.js` against the modified Phase 1 file shipped in the Phase 2 package. All 76 checks pass with identical expected grades, aggregates, and tie-breaks; T1's `DriveApp` scan and T2's `OCR`/`Vision`/`UrlFetchApp` scan remain green because those identifiers occur only in Phase 2 files.
2. Static scan and workbook inspection find zero spreadsheet-cell formulas and zero formula-installation methods.
3. The router correctly recognizes every approved extension and rejects non-approved or type-mismatched files.
4. CSV and TSV fixtures map 100% of player-and-round pairs exactly before manual correction.
5. ESPN HTML extracts at least 98% of player-and-round pairs across at least three sanitized 14-pick fixtures.
6. TXT derived from the verified ESPN layout produces the same canonical records as the equivalent sanitized HTML text.
7. A fixture with 14 players absent from `Player Reference` imports all 14 as `Unmatched`; the next Refresh reports all 14 as not in Player Reference.
8. Curly apostrophes and non-breaking spaces normalize and exactly match straight-apostrophe Player Reference names.
9. Approximate matching changes no Player value until the user explicitly selects a suggestion.
10. Duplicate rounds, duplicate players, missing/invalid rounds, missing players, occupied rounds, and Ambiguous rows block approval.
11. A finished draft prompts; declining leaves the draft and log untouched.
12. Round 1 Overall Pick populates a blank Draft Slot; disagreement with an existing slot blocks until resolved.
13. A 12 MB file is rejected before upload; an 8 MB file is accepted for routing.
14. Three selected files cause three server calls. Failure on file 2 leaves files 1 and 3 in the preview and file 2 visibly failed.
15. The approved preview writes exactly the B:E and optional G3 values displayed, and no other draft inputs or outputs change before Refresh.
16. Every committed pick receives the same Import ID in its Player-cell note and its `Import Log` row.
17. An exact idempotent retry produces no duplicate pick write and no duplicate committed-pick log row.
18. At 5,000 log rows—or when the proposed append would exceed 5,000—the importer refuses before changing the draft and never truncates the log.
19. Refresh with `Import Log` present produces no ignored invalid-draft-tab line.
20. Successful import calls Phase 1 Refresh and preserves all expected Phase 1 results.
21. File, parser, conflict, authorization, archive, write, and Refresh failures leave a valid, explainable, recoverable state.
22. Raw private Gmail files are absent from the repository; only sanitized fixtures are present.
23. A single ESPN report containing `My Roster` plus all fantasy-team names under `League Grades` returns only the 14 `My Roster` picks and zero roster records from `League Grades`.
24. An HTML thread containing multiple ESPN report-card messages returns a Draft Report list, requires an explicit selection, and sends only the selected report's picks to preview.
25. With a governing slot, an Overall Pick inconsistent with snake order produces a nonblocking `Review` warning.
26. Raw positions `DST`, `D-ST`, `DEF`, and `PK` map to `D/ST` and `K`; an unrecognized position becomes blank with a `Review` warning.
27. The modified Phase 1 file installed alone, without any Phase 2 file, loads and runs `onOpen()` without an error or Phase 2 menu item.
28. A forced exception after `G3` changes and before B:E commit restores the prior `G3`, B:E values, and Player-cell notes.
29. An occupied-row conflict carrying a different Phase 2 Import ID displays that ID and its Import Log timestamp.

### 17.2 Phase 2a live acceptance

1. Install Phase 2 Components into the live Phase 1 v3.0.2 workbook without rebuilding or clearing it.
2. Confirm `Import Log` and the private archive are created once and an immediate second install changes no user data.
3. Import one sanitized copy of a real ESPN saved-email HTML draft into a new empty `Draft N` tab.
4. Confirm the preview, committed B:E values, Import ID notes, log rows, unmatched summary, and Phase 1 Refresh result.
5. Repeat an identical approval and confirm idempotent no-op behavior.
6. Attempt an occupied-round import and a declined finished-draft import; confirm no draft change.
7. Upload and route one test file at the provisional configured cap. If it fails, lower the cap to the largest tested reliable size and update the code, sidebar, tests, and README before acceptance.

Phase 2a must pass before Phase 2b code is authorized.

### 17.3 Phase 2b acceptance

1. All Phase 1 and Phase 2a tests remain green.
2. XLS, XLSX, and ODS conversion fixtures map at least 95% of player-and-round pairs exactly before correction; CSV/TSV remain at 100%.
3. PNG or JPG plus PDF fixtures are included; GIF and BMP routing/conversion are verified.
4. HTML-versus-OCR diff covers at least 42 ground-truth player-and-round pairs, with at least 38 exact OCR pairs and no silent substitutions.
5. Conversion/OCR artifacts remain private and traceable from Import Log.
6. Phase 1 commands still work after Advanced Drive authorization/configuration is accepted.
7. A conversion or OCR failure changes no Draft input row and remains recoverable.

## 18. Code and repository deliverables

The implementation package is expected to contain:

- `Fantasy_Football_Draft_Analyzer_Phase1.gs` — Phase 1 v3.0.2 plus only the approved integration surface from Section 15, with versioning updated through the approved release process.
- `Phase2_Draft_Import.gs` — setup, sidebar entrypoint, archive, logging, validation, write transaction, and Refresh orchestration.
- `Phase2_Adapters.gs` — router and adapters available in the current increment.
- `Phase2_Parser.gs` — pure normalization, fixed header mapping, shared ESPN parser, canonical validation, and suggest-only matching helpers.
- `DraftImport.html` — sidebar UI and one-file-at-a-time client queue.
- `phase2_tests.js` — Phase 2 regression suite that also executes the unchanged Phase 1 suite.
- `appsscript.json` — explicit minimum scopes and, in Phase 2b, Advanced Drive service declaration.
- Sanitized fixtures in `fixtures/phase2/`; no raw Gmail export or private tracking content.
- README installation, authorization, limitations, and live-acceptance instructions.
- Change record documenting Phase 2a and Phase 2b separately.

The `.gs`, `.html`, manifest, tests, fixtures, and documentation in each approved release are the authoritative reproducible snapshot. Instructions to Gemini are not an implementation artifact.

## 19. Explicitly outside Phase 2

- Gmail inbox access or automatic email retrieval.
- Web scraping, live rankings, or ranking API ingestion.
- Automatic research of injuries, suspensions, depth charts, roles, or local reporting.
- Draft-time player recommendations.
- Start/sit recommendations.
- Game predictions.
- Python services.
- Cloud Vision unless the Section 13 gate fails and a revised design is approved.
- Automatic parsing promises for every provider layout.
- Interactive column mapping.
- Replacement/merge/clear tools for occupied draft rows.
- Archive purge or automated retention.
- Newsletter, Google Docs, Tableau, or dashboard publishing.
- Any change to the Phase 1 C-1 grading method or visible grade model.

## 20. Approval and next step

The required sequence is:

1. Claude reviews this complete specification for contradictions, gaps, unsafe writes, and unnecessary engineering.
2. ChatGPT reconciles Claude's findings into one proposed final specification.
3. Robert approves the specification.
4. ChatGPT writes Phase 2a code and tests only.
5. Claude reviews the complete Phase 2a implementation and evidence.
6. Robert approves installation.
7. Phase 2a is installed and live-accepted.
8. Only then does Phase 2b enter code development.

No Phase 2 code is authorized by approval of this review draft alone.

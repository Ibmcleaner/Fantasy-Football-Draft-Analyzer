# Fantasy Football Draft Analyzer — Claude Review of Phase 2b v2b.0.2

Project label: Automation and Review
Reviewer: Claude
Baseline: approved Phase 2b v2b.0.1 (production code and corrected fixtures)

## Decision: READY

Install v2b.0.2 and resume live acceptance at `espn_slot3_visual.png`.

## Production diff (exact)

| File | Change |
|---|---|
| `Phase2_Parser.gs` | version string and header only |
| `Phase2_Draft_Import.gs` | header comment only |
| `Phase2_Adapters.gs` | `Drive.Files.export` path (4 lines) replaced by `readOcrDocumentTextPhase2_(artifact.id)`; new 5-line helper using `DocumentApp.openById(...).getBody().getText()`; `Drive.Files.export` removed from the capability guard; header comment |
| `appsscript.json` | adds exactly `https://www.googleapis.com/auth/documents` |
| `phase2_tests.js` | one new check; scans updated for the DocumentApp surface; version expectation |

Byte-identical to v2b.0.1: `Fantasy_Football_Draft_Analyzer_Phase1.gs` (SHA `2c530e00…c8277`), `DraftImport.html` (SHA `5bcbb3e3…be13c`), `phase1_tests.js` (SHA `83ce4a0a…4ec7196`). `PHASE1.VERSION` 3.0.2, `PHASE2_HOOK_VERSION` 2a.0.2.

Tests reproduced: `node phase2_tests.js` → 189 checks, 0 failures; `node phase1_tests.js Fantasy_Football_Draft_Analyzer_Phase1.gs` → 76 checks, 0 failures. No remaining `Drive.Files.export` reference anywhere. `DocumentApp` appears only in the new helper. No formula, sharing, HTTP, or trigger methods in any Phase 2 file. The Phase 1 suite still forbids `DocumentApp` in the Phase 1 file, which is unchanged.

## Answers to the fifteen questions

1. **Failure location — agreed.** The error text `Export requires alt=media` is the Drive v3 server rejecting a `files.export` call that did not request media download. The upload, the archive, and the OCR conversion (`Drive.Files.create` with the Docs MIME type and `ocrLanguage`) had all completed; the artifact existed. v2b.0.1's `export` call lacked `alt: 'media'`, so the wrapper never received content.

2. **DocumentApp is the safer path — agreed.** The OCR artifact is a native Google Doc owned by the same script. `DocumentApp.openById().getBody().getText()` is the documented Apps Script way to read it, has a stable return type (string), and involves no media-download response handling. It also mirrors the pattern that already passed live for spreadsheets: `SpreadsheetApp.openById()` on a `Drive.Files.create`-converted Sheet.

3. **`{alt: 'media'}` — probably would work, but is the weaker choice.** In the current V8 runtime the v3 wrapper generally returns a Blob for `export(id, mime, {alt: 'media'})`, but that behavior is inconsistently documented and has historically varied between returning a Blob and a raw response. v2b.0.1 already guessed wrong once about this wrapper's shape; DocumentApp removes the guess entirely. Not preferable.

4. **Alternatives — none better.** `DriveApp.getFileById(id).getAs('text/plain')` is not reliable for Google Docs; `getAs()` conversion of Workspace files is documented for PDF only. `UrlFetchApp.fetch()` against the export endpoint with an OAuth token would work but requires `script.external_request`, which the project rules forbid, and adds an HTTP path for no benefit. DocumentApp is the narrowest, documented, no-HTTP option.

5. **Readiness/consistency — no retry needed now.** `Drive.Files.create` with a conversion MIME type returns only after the converted document exists and its ID is returned; `openById` immediately afterward is the same sequence the Sheet path used successfully live. If the live PNG test surfaces a transient "document not found," the smallest bounded fix is three attempts with `Utilities.sleep(500)` between them inside `readOcrDocumentTextPhase2_`, plus one test. Do not add it speculatively.

6. **`getBody().getText()` is sufficient.** A Drive-OCR-created Doc has a single tab; `getBody()` returns that tab's body. `Body.getText()` includes paragraph and table-cell text, so an OCR result rendered as a table still reaches the normalizer. Multi-tab handling (`getTabs()`) is not needed for a document this code creates.

7. **Scope — correct and narrowest.** `DocumentApp.openById()` requires `https://www.googleapis.com/auth/documents`; `documents.currentonly` does not apply because the OCR Doc is not the container document, and the `drive` scope does not authorize DocumentApp. Exactly one scope added.

8. **Privacy preserved.** The Doc is created under the private archive parent, opened by the same owner, never shared. No `addViewer`, `addEditor`, `setSharing`, or `Drive.Permissions` call exists.

9. **Blank/oversized checks unchanged** and still execute inside `convertOcrPhase2_` before any preview is returned and before any commit path is reachable.

10. **Artifact ID propagation unchanged.** The artifact is created before the `try`; success returns `artifactId`; failure attaches `error.phase2ArtifactId`; `readPhase2File` writes it to the Failed File Attempt row and, after approval, `authorizePhase2Sources_` carries column 13 into Pick Write rows. None of that code changed.

11. **Catch coverage — yes.** `readOcrDocumentTextPhase2_` is called inside the existing `try`, so a `DocumentApp` failure is caught and tagged with the artifact ID.

12. **Pipeline unchanged.** `normalizeOcrTextPhase2_` → `extractEspnReportsPhase2_` → preview → server revalidation → explicit approval → unchanged commit.

13. **No unapproved write path.** The commit function, lock, snapshot, rollback, and write boundary are byte-identical to v2b.0.1 and v2a.0.3.

14. **Zero-formula rule intact.** Static scan clean; Phase 1's runtime validator unchanged.

15. **No unrelated behavior changed.** Confirmed by diff.

## Regression coverage

The new check runs the real `readOcrDocumentTextPhase2_` against an Apps Script-shaped `DocumentApp` mock and asserts the body text returns without `Drive.Files.export`. That is the right offline test for a one-call helper; the Drive OCR content itself remains a live measurement, as the package states.

## Optional hardening (not blockers)

- None required for installation. The bounded retry in answer 5 is held in reserve pending live evidence.

## Live resumption

Install per `PHASE2B_INSTALL_AND_LIVE_ACCEPTANCE.md`, accept the Docs-scope re-authorization, and resume at §C with `espn_slot3_visual.png`. The first thing to confirm is that the file reaches an editable preview; the 38/42 gate follows.

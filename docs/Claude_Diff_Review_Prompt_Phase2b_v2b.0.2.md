# Claude Independent Diff Review — Phase 2b v2b.0.2

Project: Fantasy Football Draft Analyzer  
Project label: Automation and Review  
Requested decision: **READY or NOT READY for Robert to install this correction and resume live OCR acceptance**

## Baseline

Diff this package against `Fantasy_Football_Draft_Analyzer_Phase2b_v2b.0.1_READY.zip`, which you previously approved after the raster-fixture replacement.

Phase 1 v3.0.2 and Phase 2a v2a.0.3 remain closed. The v2b.0.1 XLSX/XLS/ODS live conversion previews passed 14/14. Do not reopen unchanged Phase 1, parser, spreadsheet-conversion, archive, ledger, commit, rollback, sidebar, or fixture behavior.

## Live defect reproduced

The first corrected raster, `espn_slot3_visual.png`, failed before preview with:

```text
API call to drive.files.export failed with error: Export requires alt=media to download the exported content.
```

The file was marked Failed, **Import Approved Picks** remained disabled, and Draft 7 stayed unchanged.

## Authorized correction

The correction replaces the Apps Script Advanced Drive raw-byte export wrapper with the native Document service for the Google Doc that the import itself just created:

```javascript
function readOcrDocumentTextPhase2_(documentId) {
  const document = DocumentApp.openById(documentId);
  const body = document && document.getBody();
  return body ? body.getText() : '';
}
```

`convertOcrPhase2_` calls this helper. `Drive.Files.export` is removed from production code and from the Advanced Drive capability guard. The manifest adds exactly:

```text
https://www.googleapis.com/auth/documents
```

Google's current Apps Script reference documents that `DocumentApp.openById()` opens a document by ID and requires the `documents` scope:

- https://developers.google.com/apps-script/reference/document/document-app#openById(String)
- https://developers.google.com/apps-script/reference/document/body#getText()

No UrlFetch/external-request scope, Gmail, Cloud Vision, trigger, sharing call, or spreadsheet formula surface is added.

## Expected production diff from v2b.0.1

- `Phase2_Parser.gs`: Phase 2b version/header only, 2b.0.1 → 2b.0.2.
- `Phase2_Adapters.gs`: header; OCR text retrieval changes from `Drive.Files.export` to the small `DocumentApp` helper; obsolete export capability check removed.
- `Phase2_Draft_Import.gs`: header only.
- `appsscript.json`: one Docs scope added.

Byte-identical production files:

- `Fantasy_Football_Draft_Analyzer_Phase1.gs`
- `DraftImport.html`

`phase2_tests.js` updates the version/service/scope assertions and adds one mock-backed check for the new document-body reader. `phase1_tests.js` is byte-identical.

## Required checks

Run:

```text
node phase2_tests.js
node phase1_tests.js Fantasy_Football_Draft_Analyzer_Phase1.gs
```

Expected:

```text
189 checks, 0 failure(s). ALL PHASE 2b TESTS PASS
76 checks, 0 failure(s). ALL TESTS PASS
```

Please verify:

- The change resolves the observed Apps Script export failure without relying on `alt=media` or external HTTP.
- The Docs scope is necessary and no broader new permission is present.
- The OCR artifact remains in the same private archive; no sharing or deletion behavior changed.
- Blank/oversized OCR text still fails before preview and before every Draft write.
- Artifact IDs still propagate to failed File Attempt rows and committed Pick Write rows exactly as before.
- The parser remains service-free and all OCR text still passes through the existing normalization/parser path without silent player substitution.
- The only Draft mutation boundary remains approved static values in `B:E`, optional `G3`, and Player-cell Import ID notes.
- Phase 1 production and standalone tests are byte-identical; `PHASE1.VERSION` stays 3.0.2 and `PHASE2_HOOK_VERSION` stays 2a.0.2.

## Decision format

Return one of:

- **READY** — no blocking defect; Robert may install the four changed Apps Script files and resume the PNG live gate.
- **NOT READY** — list each blocking defect with file/function, consequence, and the smallest safe correction.

Presentation backlog—frozen Draft rows, red validation triangles, and sidebar width—remains separate from this correction.

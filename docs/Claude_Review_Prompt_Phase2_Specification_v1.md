# Prompt for Claude — Review Phase 2 Specification v1

Claude, act as the senior systems architect, senior Google Apps Script engineer, and fantasy-football data-pipeline reviewer for the **Fantasy Football Draft Analyzer** (project label: **Automation and Review**).

We are collaborating with ChatGPT/Codex on this project. Phase 1 v3.0.2 is complete, live-accepted, values-only, and protected by 76 regression checks. We are now reviewing the formal Phase 2 specification before any Phase 2 code is written.

Please review the attached `Phase2_Specification_v1.md` as one complete contract. Also use the attached/current Phase 1 v3.0.2 source and tests as the implementation authority when checking integration claims.

## Project rules you must enforce

1. **Keep the engineering simple and staged.** Build the frame first. Do not pull Phase 3 ideas into Phase 2.
2. **No spreadsheet-cell formulas anywhere.** Apps Script calculates, validates, logs, and writes static values.
3. **Phase 1 grading is frozen.** Phase 2 is an ingestion layer. The C-1 grading contract, expected grades, aggregates, and editorial separation must not change.
4. **One phase increment at a time.** Phase 2a must pass automated and live acceptance before Phase 2b code begins.
5. **No Gemini implementation instructions.** Code will be concrete repository files, reviewed before the user installs it.
6. **No silent guessing or overwrite.** Preview approval, exact matching, conflict checks, idempotency, and traceability are mandatory.
7. **Protect private data.** Raw saved Gmail files and tracking/account content must not enter the repository.

## Decisions already approved and not open for redesign without a blocking reason

- Final whitelist: CSV, TSV, XLS, XLSX, ODS, TXT, HTML, PNG, JPG/JPEG, GIF, BMP, and PDF.
- Phase 2a: sidebar, full router, CSV/TSV, TXT/HTML, verified ESPN parser, preview, Import Log, archive, safe writes, Refresh.
- Phase 2b: Advanced Drive conversion for XLS/XLSX/ODS and Drive OCR for image/PDF inputs.
- One shared ESPN text parser receives TXT, stripped HTML, and OCR output.
- No interactive column mapper; fixed structured-header synonyms only.
- Approximate matching is suggestion-only; it never changes a player automatically.
- Confidence states: Confirmed, Review, Ambiguous, Unmatched.
- Unmatched rows may be approved and imported; Ambiguous rows block until resolved.
- Ledger name: `Import Log`, capped at 5,000 rows with refusal rather than truncation.
- 10 MB raw-file cap and one server request per file.
- Finished drafts require confirmation.
- Curly apostrophe and non-breaking-space normalization is mandatory.
- Draft Slot may be derived from Round 1 Overall Pick, with disagreement treated as a blocking preview conflict.
- Original uploads and conversion/OCR artifacts remain in a private managed Drive archive; Phase 2 does not purge them.
- The exact Draft-tab input boundary is B:E plus optional G3. Phase 2 does not write Phase 1 outputs or editorial/override fields.
- One Import ID traces the file attempts and every committed Player-cell note/Import Log row for a selected target-draft session.
- The live Phase 1 workbook is upgraded in place. It is not rebuilt.

## Two reconciliation corrections to preserve

1. `DriveApp` archiving begins in Phase 2a, so the first Drive authorization change occurs in Phase 2a. Phase 2b separately adds Advanced Drive service configuration/authorization.
2. Minimal integration edits to the existing container-bound source are unavoidable for menu/setup/support-tab behavior. “Phase 1 frozen” means its grading contract and expected results do not change; it does not require the full `.gs` file to remain byte-for-byte identical.

## Your review assignment

Give a direct decision:

- **Approve**
- **Approve with Changes**
- **Do Not Approve Yet**

Then review these areas specifically:

1. **Scope:** Does the 2a/2b split remain the smallest useful build while still leading to the complete approved whitelist?
2. **Phase 1 integration:** Compare the specification to the real `onOpen`, `collectDraftInputs_`, draft layout, Refresh, support-tab, ordering, validation, and protection behavior. Identify any exact code-level conflict.
3. **Write safety:** Inspect the B:E/G3 contract, occupied-row rules, Import ID note, server-side revalidation, lock, rollback, Refresh failure handling, and idempotency. Look for any path that could overwrite, duplicate, or misreport data.
4. **Parser determinism:** Check required headers, derived Round/Slot rules, ESPN parser boundary, normalization, confidence states, unmatched behavior, and suggestion-only matching.
5. **Google Apps Script feasibility:** Check the 10 MB per-file approach, one-call-per-file queue, HTML sanitization, DriveApp archive, Advanced Drive conversion/OCR, execution limits, script properties, and sidebar/server data transfer.
6. **Import Log:** Check the schema, 5,000-row cap, file versus pick records, no-truncation policy, and whether audit linkage is complete without overengineering.
7. **Privacy and authorization:** Check archive privacy, raw-fixture handling, scopes, and when the user will see authorization/configuration changes.
8. **Acceptance tests:** Decide whether every material requirement is testable and whether any test promises more than Apps Script or the fixtures can prove.
9. **Simplicity:** Flag anything that is unnecessary for Phase 2, but do not remove a guardrail merely because it needs code.

## Response format

Use this structure:

1. Decision
2. Blocking defects
3. Required specification changes
4. Recommended simplifications
5. Phase 1 integration findings
6. Acceptance-test additions or corrections
7. Smallest Phase 2a implementation you would authorize
8. Phase 2b authorization gate

For each issue, quote or name the exact specification section, explain the failure mode, and provide replacement wording or a precise correction. Separate true blockers from preferences.

Do not write implementation code yet. Do not reopen settled product choices unless a concrete technical or safety defect requires it. The goal is one implementable specification that ChatGPT can turn into Phase 2a code after Robert approves it.

# Phase 2 Specification v1.1 — Reconciliation Record

Project: **Fantasy Football Draft Analyzer**  
Project label: **Automation and Review**  
Inputs: Phase 2 Specification v1, Claude Review of Phase 2 Specification v1, Phase 1 v3.0.2 source/tests, and the supplied private ESPN saved-email HTML files

## Outcome

Claude's review was accepted in substance, with one evidence-based correction to the claimed blocker and two simplification adjustments. The reconciled specification is `Phase2_Specification_v1-1_Reconciled.md`. No Phase 2 code is authorized yet.

## Blocking issue B1 — corrected from the actual fixtures

Claude stated that one ESPN draft-results email lists all eight teams' picks and therefore requires a `Your Team` selector. Inspection of the supplied saved files shows a different structure:

- Four individual saved ESPN email files each contain exactly one `My Roster` block and 14 Round markers.
- In those emails, other fantasy-team names appear in `League Grades`; their roster picks are not present.
- One larger Gmail page/thread export contains five separate ESPN report-card messages, five `My Roster` blocks, and 70 Round markers (5 × 14). It does not contain one eight-team draft board.

Therefore a `Your Team` selector would solve the wrong problem and could mislead the parser into treating `League Grades` names as roster boundaries.

The v1.1 correction is:

1. Scope extraction to each report card's `My Roster` block and ignore `League Grades`.
2. When exactly one report block exists, select it deterministically.
3. When multiple report-card messages exist in one file, require a `Draft Report` selection with nothing preselected.
4. If one report truly contains multiple roster blocks, fail recoverably; that is outside the one verified ESPN layout.

This removes guessing, handles every supplied ESPN fixture, and avoids a selector the real files do not support.

## Required changes R1–R9

| Review item | Decision | v1.1 treatment |
|---|---|---|
| R1 Roll back G3 | Accepted | Rollback explicitly restores G3, B:E, and Player-cell notes. |
| R2 Prior Import ID visibility | Accepted | Occupied conflict shows prior Import ID and Import Log timestamp; idempotency is same-ID only. |
| R3 Position normalization | Accepted | Exact mapping to `PHASE1.POSITIONS`; unknown values become blank with Review warning. |
| R4 Provisional 10 MB cap | Accepted | Cap must pass a live at-limit upload or be lowered and documented. |
| R5 Optional onOpen hook | Accepted | Phase 1 uses a `typeof addPhase2MenuItems_` hook; Phase 2 labels/handlers stay in Phase 2 files. |
| R6 Blankness recognizes Import Log | Accepted | `Import Log` is added directly to the managed-name blankness set. |
| R7 Define Review | Accepted with refinement | Row triggers are enumerated. Proposed G3 is a draft-level confirmation, not a reason to mark every row Review. |
| R8 Snake consistency warning | Accepted | Inconsistency creates a nonblocking Review warning. |
| R9 Run Phase 1 suite on shipped file | Accepted | Existing unmodified Phase 1 suite runs against the modified Phase 1 file. |

## Simplifications S1–S4

| Review item | Decision | Reason |
|---|---|---|
| S1 Send text files as text | Rejected | The approved archive promises the exact original upload. Sending only decoded text reconstructs the file and can change bytes/encoding. One base64 payload preserves the original and keeps one call per file. |
| S2 Remove Session ID | Accepted | Import ID is the sole attempt/session identifier. |
| S3 Four file states | Accepted with refinement | `Needs Review` becomes a row state. `Deferred` remains distinct from `Failed` because recognized Phase 2b formats are not invalid files. Final states: Queued, Reading, Ready, Deferred, Failed. |
| S4 Phase 2a conversion-ID column blank | Accepted | The reserved column stays blank until Phase 2b creates an artifact. |

## Additional integration correction

Claude suggested appending `Import Log` to `PHASE1.SUPPORT_SHEETS`. That frozen array drives `requireSheet_` calls in standalone Phase 1 show/hide commands. Appending a sheet that standalone Phase 1 does not create would make those commands fail.

v1.1 therefore keeps the original five-name array and uses optional Phase 2 show/hide/order hooks. `Import Log` is added directly only to `assessWorkbookBlankness_`'s managed-name set. This preserves standalone Phase 1 and installed Phase 2 behavior.

## Authorization scope decision

The scope question is now resolved rather than deferred. Google's official Apps Script references state that `DriveApp.createFolder`, `Folder.createFile`, and `DriveApp.getFolderById` require `https://www.googleapis.com/auth/drive`. Phase 2a will document and request that scope for its private audit archive. `drive.file` is not sufficient for this `DriveApp` design.

- [DriveApp reference](https://developers.google.com/apps-script/reference/drive/drive-app)
- [Folder reference](https://developers.google.com/apps-script/reference/drive/folder)

## Next gate

Claude should confirm only that v1.1 correctly resolves the review and that the fixture-based Draft Report rule replaces B1 safely. Robert then gives final specification approval. Phase 2a code starts only after that approval.

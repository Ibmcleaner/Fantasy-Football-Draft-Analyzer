# Claude Independent Diff Review — Phase 2b v2b.0.4

Please independently review the narrow v2b.0.4 candidate against the approved and installed v2b.0.3 baseline. Do not rely on Codex's conclusion; inspect the supplied exact patch and relevant source.

## Live evidence and defect

The installed v2b.0.3 three-PNG gate passed 42/42. A subsequent Slot 4 PDF preview targeted an occupied Draft whose stored Draft Slot was 1. The imported PDF correctly proposed Slot 4, and the yellow conflict control offered `Keep existing slot` or `Use imported slot`.

Before a choice was possible, server preview reconciliation called `deriveDraftSlotPhase2_`, received `governingSlot: 1`, and applied the snake invariant to the correctly parsed Slot 4 sequence. Every row therefore displayed a false warning such as `Overall pick 61 is not slot 1's pick in round 8.` Selecting `Use imported slot` did not remove the warning because that client event only updated `state.slotChoice` and validation; it did not re-run server reconciliation.

No Draft write occurred.

## Declared correction

For a valid existing/imported conflict, `deriveDraftSlotPhase2_` now returns the imported Round 1 slot as `governingSlot` for preview snake-order validation. The conflict flag, proposed slot, and warning remain. At commit, `resolveCommittedPhase2Slot_` still ignores the conflict's preview `governingSlot` and explicitly returns either the stored slot or imported slot according to the user's required choice.

This makes the snake invariant describe the internal consistency of the uploaded draft. The yellow conflict control separately describes the target-Draft disagreement.

## Exact scope

- `Phase2_Parser.gs`: version 2b.0.3 → 2b.0.4; two explanatory comment lines; one return value changes from `existing` to `proposed` in the valid conflict branch.
- `phase2_tests.js`: two regression assertions and the expected Phase 2b version update.
- `Phase2_Adapters.gs` and `Phase2_Draft_Import.gs`: version comments only.
- `DraftImport.html`, `appsscript.json`, Phase 1, OCR/structured adapters, reconciliation rules, archive, permissions, ledger schema, write boundary, and rollback are unchanged.
- The current technical Import Draft Data preview is not being redesigned. Robert's later customer-facing dashboard requirements are a separate future design task.

Exact patch: `Phase2b_v2b.0.4_PREVIEW_SLOT_FIX.patch`

## Automated evidence

- Phase 2: 196 checks, 0 failures.
- Phase 1: 76 checks, 0 failures.

New coverage proves that a valid conflict remains a conflict, preview validation uses the imported slot, and a correct imported snake sequence has no stale existing-slot warning.

## Questions

1. Is using the imported slot for preview-only snake consistency the correct separation from the target-Draft conflict decision?
2. Does `resolveCommittedPhase2Slot_` preserve both commit choices without trusting the preview slot?
3. Is the one-return-value production change proportionate and free of OCR/parser/write-boundary regression risk?
4. May the installed v2b.0.3 PNG score of 42/42 carry forward because this patch does not touch OCR or row parsing?
5. After installation, is one representative Slot 4 PDF conflict retest sufficient before continuing GIF, BMP, and commit/recovery acceptance?

Please reproduce both test suites and return:

- **READY** if v2b.0.4 may be installed and live-tested;
- **NOT READY** with exact blocking corrections otherwise;
- any non-blocking recommendations separately so they are not silently mixed into this patch.

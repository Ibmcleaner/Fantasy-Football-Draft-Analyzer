# Claude Independent Review — Phase 2b v2b.0.4

Decision: **READY**  
Date received: 2026-09-07

## Approval

Claude independently inspected the v2b.0.4 patch, reproduced 196 Phase 2 checks and 76 Phase 1 checks with zero failures, and approved installation and continued live testing.

Claude agreed that the snake invariant describes whether the uploaded draft is internally consistent. Validating a Slot 4 upload against a target tab's stored Slot 1 asked the wrong question and produced fourteen false warnings. The yellow conflict control already communicates the separate target-tab disagreement.

## Claude's answers

1. **Correct separation.** Preview validates the file against itself; the conflict control handles the target-tab disagreement.
2. **Commit is safe.** On a conflict, `resolveCommittedPhase2Slot_` ignores the preview `governingSlot`, branches on the explicit choice, returns the stored slot for `existing`, returns the proposed slot for `imported`, and throws if no choice was made. The write path re-reconciles under the resolved slot.
3. **Proportionate and clean.** The production change is confined to the valid-conflict branch. The non-conflict and invalid-slot branches are unchanged. No OCR, parser, adapter, ledger, archive, or write-boundary logic moved.
4. **The installed 42/42 PNG score carries forward.** OCR and row parsing are unchanged, so no PNG retest is required.
5. **One representative Slot 4 PDF conflict retest is sufficient.** Confirm the fourteen false warnings are absent on load. Exercise both conflict choices during commit acceptance: keeping the stored Slot 1 must produce honest mismatch warnings after server revalidation, while using the imported slot must write Draft Slot 4.

## Non-blocking recommendations retained for a later patch

- Add the snake-pick invariant inside the Drive-OCR column-order fallback.
- Show `N of M round markers` when reconstruction refuses.
- Inspect the retained OCR Google Doc for a native Table element before relying on column zipping.

Claude explicitly stated that none of these recommendations belongs in v2b.0.4.

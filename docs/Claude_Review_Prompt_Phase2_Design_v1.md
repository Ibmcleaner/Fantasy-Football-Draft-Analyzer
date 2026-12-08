# Prompt for Claude — Phase 2 Design Review

We are starting Phase 2 of the **Fantasy Football Draft Analyzer**, project label **Automation and Review**.

Phase 1 v3.0.2 is complete, live-accepted, stored in GitHub, and frozen. It is a values-only Google Apps Script system with no spreadsheet-cell formulas. Its grading contract, outputs, and 76 regression checks must not change.

Please review the attached `Phase2_Design_Brief_v1.md` as a senior systems engineer/architect with expertise in Google Apps Script, OCR ingestion, data integrity, NFL fantasy drafts, and extensible analytics systems.

This is a critique and design-reconciliation step—not a coding request.

## Review standards

1. Keep the implementation simple and proportional to a proof of concept.
2. Do not pull future features into Phase 2.
3. Preserve the no-formulas rule.
4. Treat Phase 2 only as an input adapter into the existing Phase 1 `Draft N` fields.
5. Flag any design that can silently overwrite, misidentify, duplicate, or invent a pick.
6. Evaluate whether the sidebar upload is more reliable than a worksheet image drop zone.
7. Evaluate Drive OCR as the first implementation and the measurable gate for escalating to Cloud Vision.
8. Evaluate whether the proposed ledger is the minimum sufficient audit record.
9. Evaluate whether ESPN-only is the correct initial parser boundary.
10. Check whether the acceptance tests are measurable and strong enough.

## Required response structure

- **Decision:** Approve, Approve with Changes, or Reject.
- **Blocking defects:** Items that must change before specification.
- **Recommended simplifications:** Anything that is overengineered for Phase 2.
- **Missing safeguards:** Data-integrity or recovery controls not addressed.
- **OCR decision:** Drive OCR first, Cloud Vision first, or another approach, with concrete reasoning.
- **Acceptance-test changes:** Exact additions, deletions, or threshold changes.
- **Final recommendation:** The smallest build you would authorize.

Do not write Apps Script yet. Do not redesign Phase 1. Distinguish required changes from optional future enhancements.

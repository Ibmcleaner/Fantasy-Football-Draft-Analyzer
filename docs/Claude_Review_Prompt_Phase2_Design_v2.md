# Prompt for Claude — Phase 2 Design Review

We are starting Phase 2 of the **Fantasy Football Draft Analyzer**, project label **Automation and Review**.

Phase 1 v3.0.2 is complete, live-accepted, stored in GitHub, and frozen. It is a values-only Google Apps Script system with no spreadsheet-cell formulas. Its grading contract, outputs, and 76 regression checks must not change.

Please review the attached `Phase2_MultiFormat_Design_Brief_v2.md` as a senior systems engineer/architect with expertise in Google Apps Script, multi-format data ingestion, OCR, spreadsheet conversion, data integrity, NFL fantasy drafts, and extensible analytics systems.

This is a critique and design-reconciliation step—not a coding request.

## Review standards

1. Keep the implementation simple and proportional to a proof of concept.
2. Do not pull future features into Phase 2.
3. Preserve the no-formulas rule.
4. Treat Phase 2 only as an input adapter into the existing Phase 1 `Draft N` fields.
5. Flag any design that can silently overwrite, misidentify, duplicate, or invent a pick.
6. Evaluate whether one sidebar plus a file-type router is the simplest reliable architecture for CSV, TSV, XLS, XLSX, ODS, TXT, HTML, PNG, JPG/JPEG, GIF, BMP, and PDF.
7. Distinguish universal file intake from automatic understanding of every provider layout; do not promise recognition the design cannot prove.
8. Evaluate direct structured parsing and Drive conversion for spreadsheet files.
9. Evaluate Drive OCR as the first visual/PDF implementation and the measurable gate for escalating only that adapter to Cloud Vision.
10. Evaluate whether one `Draft Imports` ledger is the minimum sufficient audit record.
11. Evaluate whether ESPN-only is the correct initial visual-parser boundary while structured files remain platform-neutral through header mapping.
12. Check whether the acceptance tests are measurable and strong enough for every file class.

## Required response structure

- **Decision:** Approve, Approve with Changes, or Reject.
- **Blocking defects:** Items that must change before specification.
- **Recommended simplifications:** Anything that is overengineered for Phase 2.
- **Missing safeguards:** Data-integrity or recovery controls not addressed.
- **Adapter decision:** Approve or revise the structured, text/HTML, and visual/PDF adapter boundaries.
- **OCR decision:** Drive OCR first, Cloud Vision first, or another approach, with concrete reasoning.
- **Acceptance-test changes:** Exact additions, deletions, or threshold changes.
- **Final recommendation:** The smallest build you would authorize.

Do not write Apps Script yet. Do not redesign Phase 1. Distinguish required changes from optional future enhancements.

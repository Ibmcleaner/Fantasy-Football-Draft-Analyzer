# Phase 2a v2a.0.2 — Live Acceptance Record

Project label: **Automation and Review**  
Live test date: **2026-09-05**  
Production workbook: Robert's Fantasy Football Draft Analyzer  
Decision: **Core Phase 2a behavior passed; narrow sidebar feedback defect routed to v2a.0.3 closeout**

## Passed gates

1. Phase 1 v3.0.2 remained authoritative: 76/76 standalone checks passed.
2. Phase 2a v2a.0.2 passed 133/133 automated checks before installation.
3. Apps Script installation succeeded after the existing Phase 1 OAuth grant was revoked and reauthorized with the approved Drive scope.
4. Phase 1 live regression remained unchanged: Draft 1 stayed Complete, 14/14, grade B, with the accepted best-selection and biggest-reach outputs.
5. A new empty Draft 2 accepted `espn_slot3.html`: 14 preview records, Draft Slot 3, correct eight-team snake overall picks, names, positions, teams, and review warnings.
6. The Draft 2 commit wrote 14 picks and produced one File Attempt plus 14 Pick Write ledger rows under one Import ID.
7. A private real saved ESPN email parsed and committed 14 rounds into Draft 3 without a duplicate-Round error. The private source remains outside the repository.
8. Re-reading the private source against occupied Draft 3 blocked all rounds and displayed the prior Import ID and timestamp.
9. Draft 4 was marked finished; the user declined the confirmation and the draft remained blank with no slot or pick writes.
10. Sanitized CSV and TSV fixtures each parsed and committed 14 slot-5 picks into separate empty drafts.
11. A valid PNG at exactly 10 MiB uploaded successfully, routed to Phase 2b, was archived/logged Deferred, and wrote no picks. The provisional 10 MB cap is therefore accepted for this environment.
12. Show Support Tabs exposed the Phase 1 support tables and Import Log; Hide Support Tabs hid `Drafts`, `All Picks`, `Source Data`, `Player Reference`, `Grade Rules`, and `Import Log` while intentionally leaving `Settings` and `Draft Template` visible.
13. The values-only rule remained intact throughout; no spreadsheet-cell formulas were introduced.

## Acceptance clarification

The written live plan requested an idempotent re-commit in the same sidebar session. The shipped sidebar clears its successful preview and Import ID immediately after a commit, so that exact gesture is not available through the user interface. Server-level same-Import-ID idempotency remains covered by the automated suite. A new-session retry was exercised instead and correctly followed the stricter occupied-round path with prior-ID/timestamp disclosure.

## Live-observed usability defect routed to v2a.0.3

During the exact-10-MB test, Clear Preview became clickable while the file queue was still active. `resetImport()` correctly refused to clear active processing, but the click handler still displayed `Preview cleared.` This was misleading but did not alter data, cancel the archive, or enable an import.

The v2a.0.3 candidate:

- keeps Clear Preview disabled throughout active processing;
- reports a successful clear only after a reset occurs;
- displays a reading/archiving progress message; and
- tells users to upload saved files without opening them first.

## Presentation backlog, outside the closeout patch

- Draft tabs freeze rows 1–18; at 100% zoom on shorter displays this can consume the viewport. The live test used 75% zoom. A future Phase 1 display decision should reduce the frozen area or redesign the draft view.
- Red validation triangles on imported Player cells indicate names not yet present in Player Reference; they are not import errors. A future presentation design should replace this developer-style warning with a clean `Needs Ranking Data` state.
- The current narrow sidebar requires nested scrolling to inspect wide previews. The future web-app presentation phase should use a full-width review surface.


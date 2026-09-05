# Fantasy Football Draft Analyzer — Phase 1 Specification, Draft v2.1 Addendum

Project label: Automation and Review
Status: Amendments to Draft v2. Draft v2 stands except where changed below. Next step is grading calibration, not code.

## Amendment responses

### A1. Reduce source-data collection — ACCEPTED
`Source Data` rows are created only for Metric Types Market ADP, Expert Rank, and Expert Consensus Rank (FantasyPros ECR). Each row keeps Exact URL, Reception Format, QB Format, Coverage, Review Date. Tiers, projections, auction values, sentiment, and commentary are not rows; they go in `Player Reference.Research Notes` when useful for review or override justification. Sections 5.7, 8, and 9 of v2 are narrowed accordingly.

### A2. Separate scoring dimensions — ACCEPTED (v2 error corrected)
`Source Data.Format` is replaced by two fields: Reception Format (Standard / Half-PPR / Full-PPR / Not Format-Specific) and QB Format (Standard / Superflex / 2QB / Not Format-Specific). `Settings` already holds both league values. A row is comparable only when both dimensions match the league (or are Not Format-Specific). v2 wrongly treated Superflex as a peer of the reception formats.

### A3. Remove the global limited-source toggle — ACCEPTED, WITH ONE FLAG
`Limited-Source Grading Allowed` is removed from `Settings`. Two comparable Market ADP sources are required for a Calculated Grade. A single-source player stays In Progress and may receive a documented override (reason category: "single-source data").

**Flag:** this makes overrides the standard path for kickers, defenses, and deep fliers, which v2 already identified as the players most likely to fall under the two-source bar (FLAG 3). K and DST alone are 2 of 15 picks; with one or two late fliers the override rate approaches the "fewer than one in five" expectation that both v2 and this review treat as the warning threshold. That is not a reason to keep the toggle — the accidental-mass-grading risk is real — but it means calibration must count how many picks per draft end up override-graded. If it is routinely three or more, the clean fix is still a position-specific rule for K/DST in `Grade Rules`, approved by Robert on the evidence, rather than normalizing overrides for a predictable category.

### A4. Blank unresolved override grades — ACCEPTED
Override Grade present with no Override Reason → Final Grade blank, Status In Progress. Calculated Grade remains visible only in the hidden analysis layer. The pick is excluded from the overall draft grade until resolved, and Picks Graded reflects that. Section 12 and acceptance test 14 of v2 change accordingly.

### A5. Strict draft-tab recognition — ACCEPTED
`Refresh Analyzer` recognizes only tab names of the exact pattern `Draft ` followed by a positive integer with no leading zero (`Draft 1`, `Draft 12`). Anything else (`Draft Copy`, `Draft 01`, `Draft1`, `Draft 2 (old)`) is ignored and listed in a refresh summary so it is not silently dropped. Two tabs resolving to the same Draft ID (not possible for identical names, but possible for `Draft 2` and `Draft 02` if the leading-zero rule were relaxed) are flagged as invalid and neither is consolidated. Draft ID remains derived from the integer.

### A6. Expert rankings must influence the grade — ACCEPTED as a calibration requirement
Agreed: a system that cites ESPN, CBS, FantasyPros, and RotoBaller cannot let the expert rankings be decorative. v2's "context only" treatment was a calibration starting point, not a Phase 1 end state.

For calibration, two candidate market-primary methods, both deliberately simple:

- **Method 1 — Blended reference point.** Expected Pick = a fixed mix of Consensus Market ADP and Consensus Expert Rank (test at 2:1 market-to-expert). Difference in Rounds is measured against the blend. One band table, one number to tune.
- **Method 2 — Market band, expert adjustment.** Calculated Grade comes from Market Difference as in v2, then moves one band step up or down only when Expert Difference points the same direction and exceeds one full round; otherwise no change. Two tables, but the expert influence is visible and bounded.

Both are tested against the two mock drafts alongside ADP-only. Neither is adopted until Robert sees the results. FantasyPros ECR stays separate (Meta-Consensus Rank) and is not folded into Consensus Expert Rank in either method during calibration; whether it should be is a separate calibration question.

## Calibration plan — ACCEPTED
1. Two completed 15-round mock drafts: one generally strong, one with several obvious reaches.
2. Research only the drafted players, per A1.
3. Produce, per draft: ADP-only grades; Method 1 grades; Method 2 grades; weighted and flat overall grades.
4. ChatGPT and Claude compare each output against their football judgment and record disagreements pick by pick.
5. Robert locks `Grade Rules`.
6. Formula and Apps Script design begins.

## Inputs Robert needs to supply for calibration
- The two mock drafts (round, overall pick, player, position, team) with the draft slot for each.
- The league configuration for the workbook: teams, reception format, QB format, draft type, rounds.
- The exact ESPN and CBS ranking/ADP pages to be used.

# Fantasy Football Draft Analyzer — Phase 1 Specification (Draft v2)

Project label: Automation and Review
Document status: Claude Draft v2 → ChatGPT final reconciliation → Robert approval → code design
Scope: Phase 1 only (Foundation: manual draft review)
Contains: design decisions, tabs, fields, flows, source model, provisional grading rules, status logic, acceptance tests
Does not contain: Apps Script, formulas, Python, API/scraping/OCR code, or Gemini implementation instructions

Where this draft disagrees with an instruction or goes beyond it, the item is marked **[FLAG]** in place and collected in Section 19.

---

## 1. Approved decisions (carried in, not reopened)

- One visible consensus letter grade per pick; one visible overall letter grade per completed draft.
- Visible scale: A+, A, A-, B+, B, B-, C+, C, C-, D, F.
- No visible numerical score, GPA, source weighting, or formula. No separate ESPN, CBS, FantasyPros, or RotoBaller grades displayed.
- The workbook calculates a deterministic base grade. Fields: Calculated Grade, Override Grade, Override Reason, Final Grade. Only Final Grade is user-facing.
- Overrides only with a recorded reason; overrides are exceptional.
- Written reviews are developed by ChatGPT and Claude, approved by Robert, entered by Gemini. No AI agent or LLM API in the workbook.
- Research is incremental (drafted players only) and reused across drafts. Source name, exact URL, scoring format, metric type, and review date are retained.
- User-facing status values: In Progress, Complete, Missing Pick. No others.
- One workbook = one league configuration (teams, scoring format, draft type, roster structure, rounds). Draft slot varies per draft.
- Initial sources: ESPN Fantasy, CBS Sports Fantasy, FantasyPros Consensus Rankings, RotoBaller Rankings. NFL.com deferred until a specific ranking page is supplied.
- `Draft N` tabs are the authoritative input; `All Picks` is generated; one small `Refresh Analyzer` script is approved in principle.
- Out of Phase 1: OCR, screenshot ingestion, automated collection, Python, live APIs, scraping, newsletter, Tableau, game predictions, draft-day recommendations, in-season intelligence, GitHub requirements.

---

## 2. Design principles

1. One-way flow: `Draft N` input → `All Picks` calculation → `Draft N` and `Master Comparison` display. Nothing writes back into an input cell.
2. Grading logic exists in exactly one place (`All Picks`). Draft tabs carry none.
3. Unlike measurements are never combined. ADP is not expert rank; expert rank is not a tier; a meta-consensus is not one vote.
4. Missing information is displayed as missing. No invented values.
5. Every hidden number has a written rule; every human decision has a recorded reason.
6. Everything tunable lives in `Settings` or `Grade Rules`, not in logic.
7. Add nothing whose only justification is a later phase.

---

## 3. Final proposed tab structure

| Group | Tab | Visibility |
|---|---|---|
| Visible | `Master Comparison` | Visible, first tab |
| Visible | `Draft 1`, `Draft 2`, … | Visible |
| Visible | `Settings` | Visible |
| Template | `Draft Template` | Visible, protected, last tab |
| Supporting | `Drafts` | Hidden |
| Supporting | `All Picks` | Hidden |
| Supporting | `Source Data` | Hidden |
| Supporting | `Player Reference` | Hidden |
| Supporting | `Grade Rules` | Hidden |

Deferred: `Player Aliases`, `Review Queue`, `OCR Log`, `Platform Data` (its purpose is absorbed by `Source Data`), `Review Library` (not needed).

---

## 4. Purpose of every Phase 1 tab

| Tab | Purpose | Edited by |
|---|---|---|
| `Master Comparison` | Read-only side-by-side summary of every draft. | Nobody |
| `Draft N` | The authoritative entry point for one draft: header (name, date, slot, finished flag, draft-level editorial fields), pick table (round, pick, player, position, team), and a grouped/collapsed editor section (override, reason, pick review). Also displays results pulled from the analysis layer. | Robert (picks, header); Gemini (approved overrides and reviews) |
| `Settings` | League-wide configuration only. | Robert |
| `Draft Template` | Blank, protected copy of a draft tab. New drafts are made by duplicating it. Never holds data. | Nobody (duplicated, not edited) |
| `Drafts` | Registry rebuilt by the script: one row per draft tab with metadata, status, draft-level results, draft-level override, and manual summary text. Feeds `Master Comparison`. | Script + formulas |
| `All Picks` | Generated analysis table: one row per round per draft. Holds all pick-level grading logic. | Script + formulas |
| `Source Data` | One row per player × source × scoring format × metric type. Raw published values with exact URL and review date. | ChatGPT/Claude research, entered by Robert or Gemini |
| `Player Reference` | One derived row per player: Consensus Market ADP, Consensus Expert Rank, source counts, review date, notes. | Formulas (notes entered by hand) |
| `Grade Rules` | Lookup tables: difference band → grade; grade → hidden points; round → weight; thresholds. | Robert (tuning only) |

---

## 5. Proposed Phase 1 fields

### 5.1 `Settings`

| Setting | Default | Used for |
|---|---|---|
| League Name | blank | Display |
| Number of Teams | 12 | Difference in Rounds; overall-pick derivation |
| Number of Rounds | 15 | Draft length; completion |
| Scoring Format | Half-PPR | Which `Source Data` rows are comparable (Section 10) |
| QB Format | Standard | Which rows are comparable; review context |
| Draft Type | Snake | Overall-pick derivation |
| Starting Roster | QB1, RB2, WR2, TE1, FLEX1, DST1, K1 | Review context only |
| Bench Size | 6 | Recorded only |
| Late-Round Threshold | Round 10 | Best Late-Round Value |
| Limited-Source Grading Allowed | No | Whether one comparable source may produce a grade (Section 11.4) |

### 5.2 `Draft N` header block

| Field | Type |
|---|---|
| Draft Name | Entered |
| Draft Date | Entered, optional |
| Draft Slot | Entered |
| Draft Finished | Checkbox, entered |
| Final Overall Grade | Displayed |
| Best Selection, Biggest Reach, Best Late-Round Value | Displayed |
| Draft in One Sentence | Editor entry |
| Final Analyst's Verdict | Editor entry |
| Overall Override Grade, Overall Override Reason | Editor entry, optional; reason required if grade present |

### 5.3 `Draft N` pick table — user-facing columns

Round (pre-filled) · Overall Pick (entered if known; otherwise derived) · Player (entered, canonical name) · Position (entered) · NFL Team (entered) · Final Grade (displayed) · Status (displayed) · Pick Review (displayed).

### 5.4 `Draft N` editor columns (grouped, collapsed by default)

Override Grade · Override Reason · Pick Review (entry).

### 5.5 `Drafts`

Draft ID (derived from tab name) · Tab Name · Draft Name · Draft Date · Draft Slot · Draft Finished · Draft Status · Picks Entered · Picks Graded · Calculated Overall Grade · Overall Override Grade · Overall Override Reason · Final Overall Grade · Best Selection · Biggest Reach · Best Late-Round Value · Draft in One Sentence · Final Analyst's Verdict.

### 5.6 `All Picks`

| Field | Origin |
|---|---|
| Pick Key | Draft ID + Round |
| Draft ID, Round, Overall Pick, Player, Position, NFL Team | From `Draft N` |
| Overall Pick (effective) | Entered value, else derived from Round, Draft Slot, Teams, Draft Type |
| Consensus Market ADP | From `Player Reference` |
| Consensus Expert Rank | From `Player Reference` |
| Market Difference | Overall Pick − Consensus Market ADP (positive = value, negative = reach) |
| Expert Difference | Overall Pick − Consensus Expert Rank (hidden context; see Section 11.2) |
| Difference in Rounds | Market Difference ÷ Number of Teams |
| Market Data Sufficiency | Sufficient / Limited / None |
| Calculated Grade | From `Grade Rules` band when sufficiency permits |
| Override Grade, Override Reason, Pick Review | From `Draft N` editor columns |
| Override Valid | True if no override, or override with reason |
| Final Grade | Override if valid and present; else Calculated |
| Grade Points | Hidden numeric (overall grade only) |
| Round Weight | From `Grade Rules` |
| Status | Section 14 |

### 5.7 `Source Data`

Player · Source · Metric Type (Market ADP / Expert Rank / Expert Consensus Rank / Position Rank / Tier / Projected Points / Auction Value / Published Grade / Sentiment) · Format (Standard / Half-PPR / Full-PPR / Superflex / Not Format-Specific) · Published Value (as shown) · Normalized Numerical Value (blank when not applicable) · Exact Source URL · Review Date · Coverage (Covered / Explicitly Unranked / Not Covered / Not Accessible) · Notes.

### 5.8 `Player Reference`

Canonical Player Name · Position · NFL Team · Consensus Market ADP · Sources Used for Market ADP · Consensus Expert Rank · Sources Used for Expert Rank · Meta-Consensus Rank (FantasyPros ECR, kept separate; Section 10.3) · Last Reviewed · Research Notes.

### 5.9 `Grade Rules`

(a) Difference-in-Rounds band → Calculated Grade. (b) Final Grade → Grade Points. (c) Round → Round Weight. (d) Single-value thresholds: No Significant Reach threshold; minimum comparable sources.

---

## 6. Manual draft-entry flow

1. Duplicate `Draft Template`; rename to the next `Draft N`.
2. Fill header: Draft Name, Draft Date (optional), Draft Slot. Leave Draft Finished unchecked.
3. Enter Player, Position, NFL Team per round as the draft proceeds or afterward; enter Overall Pick if the platform shows it.
4. Run `Refresh Analyzer`. Picks with sufficient reference data show a Final Grade; others show In Progress.
5. When the draft is over, check Draft Finished and refresh. Any remaining blank round becomes Missing Pick.

Player names must match `Player Reference` exactly in Phase 1. Alias handling is Phase 2.

---

## 7. One-way consolidation flow (`Refresh Analyzer`, design only)

A single Apps Script function, run from a custom menu item or button. No `onEdit` or time triggers.

What it must accomplish:

1. Discover every tab whose name begins with `Draft ` except `Draft Template`, and derive a Draft ID from the tab name (`Draft 2` → D2). **[FLAG 1]** — the instruction lists Tab Name as a registry field, which is retained; discovery by naming convention simply means nobody types it.
2. Read each draft's header block, pick rows, and editor columns.
3. Rebuild `Drafts` (one row per tab) and `All Picks` (one row per round per draft). Rows are regenerated, not appended, so a deleted tab or cleared pick disappears on the next refresh.
4. Leave grading to formulas: `All Picks` and `Drafts` calculated columns read `Player Reference`, `Settings`, and `Grade Rules`. The script moves data; it never grades.
5. Result columns on each `Draft N` (Final Grade, Status, Pick Review, header results) are lookups keyed on Draft ID and Round. No cell on a draft tab is written by the script.

Boundary: if Robert changes a `Grade Rules` threshold, no refresh is required; formulas recalculate. If Robert enters a new pick, a refresh is required.

---

## 8. Player-research flow

1. Trigger: after a refresh, a pick shows In Progress with Market Data Sufficiency = None or Limited.
2. ChatGPT and Claude look the player up on each of the four sources at the exact ranking/ADP page for the workbook's scoring format, and add one `Source Data` row per metric the source publishes, recording the exact URL, Format, Coverage, and Review Date. A source that does not cover the player still gets a row with Coverage = Not Covered, so "not researched" and "researched, absent" are distinguishable.
3. `Player Reference` derives consensus values by formula.
4. Reuse: the same player in a later draft needs no new research.
5. Refresh only when Robert flags a material change (injury, suspension, role change, stale rankings). Rows are replaced, not versioned; Last Reviewed updates.

Source roles for Phase 1 (from the audit):

| Source | Contributes | Metric Type(s) |
|---|---|---|
| FantasyPros | Expert Consensus Rank (meta-consensus), ADP, tiers, best/worst/std-dev, sentiment | Expert Consensus Rank; Market ADP; Tier |
| ESPN | Composite expert rank, positional rank, PPR/Superflex variants | Expert Rank; Position Rank |
| CBS | Consensus expert rank, overall rank, auction value; separate ADP resource | Expert Rank; Market ADP; Auction Value |
| RotoBaller | Overall rank, positional rank, ADP, tiers, projections | Expert Rank; Market ADP; Tier; Projected Points |

---

## 9. Source-data model

- Grain: one `Source Data` row per Player × Source × Format × Metric Type. A source that publishes both an expert rank and an ADP produces two rows with different Metric Types; they never share a column.
- Published Value is stored exactly as shown (number, letter, tier label). Normalized Numerical Value is filled only for Metric Types that are compared (Market ADP, Expert Rank, Expert Consensus Rank). Tiers, grades, sentiment, projections, and auction values keep a blank normalized value in Phase 1 and are context only.
- Exact Source URL is the page actually used, not the site landing page.
- `Player Reference` is fully derived except Research Notes.

---

## 10. Market ADP and expert-ranking separation

### 10.1 Two questions, two fields

- Consensus Market ADP answers "where is this player actually being drafted?" Inputs: FantasyPros ADP, CBS ADP, RotoBaller ADP. ESPN draft trends only if later approved.
- Consensus Expert Rank answers "where do analysts say he should go?" Inputs: ESPN composite rank, CBS consensus rank, RotoBaller rank.

Each is the median of its comparable rows. The two are never pooled.

### 10.2 Scoring-format matching (how comparability is recognized)

No normalization engine. A `Source Data` row is comparable when:

- Metric Type matches the consensus being computed, and
- Format equals the workbook's Scoring Format, or Format = Not Format-Specific, and
- for Superflex leagues, Format = Superflex where the source offers it; otherwise the row is not comparable, and
- Coverage = Covered.

Rows that fail any test are retained for context and excluded from the median. There is no approved fallback that lets a Full-PPR row stand in for Half-PPR. **[FLAG 2]** — a fallback (e.g. Half-PPR ↔ Full-PPR for non-RB positions) is a plausible later concession, but it should be a documented `Settings` switch approved after testing, not a default.

### 10.3 FantasyPros as a meta-consensus (PROVISIONAL)

FantasyPros ECR aggregates many experts, some of whom may be the same ESPN and CBS analysts. Treating it as one vote beside ESPN, CBS, and RotoBaller double-counts. Draft v2 keeps it separate:

- Metric Type = Expert Consensus Rank, stored in `Player Reference` as Meta-Consensus Rank.
- Consensus Expert Rank (median of ESPN, CBS, RotoBaller house ranks) is computed without it.
- Meta-Consensus Rank is displayed to ChatGPT and Claude as a validation figure: if it disagrees sharply with Consensus Expert Rank, that is a research or override prompt.
- FantasyPros ADP does not have the same problem — ADP measures drafts, not opinions — so it contributes to Consensus Market ADP as one source.

How ECR should ultimately enter the base grade, if at all, is decided after sample-draft testing.

---

## 11. Provisional grade-generation method

### 11.1 Comparison metric

Market value is the primary consideration. Calculated Grade is driven by Market Difference (Overall Pick − Consensus Market ADP) expressed in rounds.

### 11.2 Role of expert rank (PROVISIONAL)

Expert Difference is computed in a hidden column and shown to ChatGPT and Claude during review, but does not enter the Calculated Grade in the first two sample drafts. After testing, Robert decides whether it stays context-only, becomes a modifier, or replaces ADP for positions where ADP is unreliable. Nothing is weighted until then.

### 11.3 Bands (PROVISIONAL — stored in `Grade Rules`)

| Difference in Rounds | Calculated Grade | Reading |
|---|---|---|
| +2.0 or more | A+ | Steal |
| +1.5 to +1.99 | A | Strong value |
| +1.0 to +1.49 | A- | Clear value |
| +0.5 to +0.99 | B+ | Slight value |
| −0.49 to +0.49 | B | Fair, at market |
| −0.5 to −0.99 | B- | Slight reach |
| −1.0 to −1.49 | C+ | Reach |
| −1.5 to −1.99 | C | Clear reach |
| −2.0 to −2.99 | C- | Significant reach |
| −3.0 to −3.99 | D | Severe reach |
| −4.0 or worse | F | Indefensible by market |

Final only after: exact source data inspected → two completed drafts tested → results checked against informed fantasy judgment → Robert approves.

### 11.4 Data sufficiency (PROVISIONAL)

| Comparable Market ADP sources | Sufficiency | Calculated Grade |
|---|---|---|
| 2 or more | Sufficient | Calculated |
| 1 | Limited | Only if `Limited-Source Grading Allowed` = Yes |
| 0 | None | Blank; Status = In Progress |

**[FLAG 3] — Late-round and obscure players.** A 12-team, 15-round draft has 180 picks. ADP lists commonly run 200–300 players, so most skill-position picks will clear the two-source bar. The likely casualties are kickers and defenses, which some ADP sources omit or list inconsistently, and deep late-round fliers. The consequence of the rule as written is that the last one to three rounds of a draft may sit In Progress indefinitely. This is flagged for sample testing; the simplest candidate remedy is a position-specific rule for K and DST (e.g. at or after the Late-Round Threshold = B; before it = C-), approved by Robert only if testing shows the two-source rule leaves them ungraded. Not adopted in this draft.

### 11.5 Missing vs. explicitly unranked (PROVISIONAL)

Any pick with Market Data Sufficiency = None gets a blank Calculated Grade and In Progress, whatever the cause. The `Coverage` field records the cause (Not Covered, Explicitly Unranked, Not Accessible) or the absence of any row records "not researched." The v1 rule assigning (Teams × Rounds) + 1 is withdrawn. A rule for a player confirmed Explicitly Unranked on all sources is decided after testing.

---

## 12. Override process

- Override Grade is optional and must be a value on the visible scale.
- Override Reason is required. Override without reason → Override Valid = False; Calculated Grade stands; Status = In Progress until resolved.
- Final Grade = Override Grade when Override Valid and present; otherwise Calculated Grade.
- Valid reason categories: material injury information, suspension, major role change, outdated rankings, scoring-format distortion, major depth-chart news, roster construction context. "We felt differently" is not a reason.
- Expectation: exceptional. If overrides exceed roughly one in five picks, reference data or `Grade Rules` need correction.
- Roster construction is not in the Calculated Grade; it enters only through override and written review.
- Overall Override Grade on the draft header follows the same rule.

---

## 13. Overall draft-grade method (PROVISIONAL)

1. Final Grade → hidden Grade Points: A+ 4.3, A 4.0, A- 3.7, B+ 3.3, B 3.0, B- 2.7, C+ 2.3, C 2.0, C- 1.7, D 1.0, F 0.0.
2. Round Weight for testing: Rounds 1–3 = 3; Rounds 4–7 = 2; Rounds 8–15 = 1.
3. Calculated Overall Grade = weighted average of Grade Points over picks with a Final Grade, converted to a letter by midpoint bands of the same scale.
4. Picks without a Final Grade are excluded; Picks Graded is shown so a partially graded draft is not mistaken for a full one.
5. Before approval, both the weighted result and a flat-average result are computed for the two sample drafts and shown to Robert. No claim is made about how late-round value and early-round reaches trade off until that comparison is run.
6. Overall Override Grade with reason is permitted.

---

## 14. Status logic

Pick status:

| Status | Condition |
|---|---|
| Complete | Player entered AND Final Grade present AND Override Valid |
| Missing Pick | Player blank AND (a later round in the same draft has a Player, OR Draft Finished is checked) |
| In Progress | All other cases: blank future round in an unfinished draft; player entered but sufficiency does not permit a grade; override present without reason |

Draft status:

| Status | Condition |
|---|---|
| Complete | Draft Finished checked AND every round is Complete |
| In Progress | Everything else |

Written-review text never affects either status. A Complete pick with an empty Pick Review is a Complete pick awaiting editorial.

---

## 15. Written-review workflow

1. After grading, ChatGPT and Claude review the draft outside the workbook, with Expert Difference, Meta-Consensus Rank, and Research Notes available as context.
2. They develop and reconcile: Pick Review (1–2 sentences per pick), Draft in One Sentence, Final Analyst's Verdict (2–4 sentences), and any proposed overrides with reasons from the approved categories.
3. Robert approves.
4. Gemini enters approved text into the `Draft N` editor columns and header block, then refreshes.

Best Selection, Biggest Reach, and Best Late-Round Value are identified by the sheet; the commentary on them lives inside the Verdict. Position-by-position and round-by-round content is Phase 3.

Voice: direct, credible, concise, honest about uncertainty, no visible math, no sentence that could describe any player.

---

## 16. Master Comparison design

One row per draft, Draft ID order:

Draft Name · Draft Date (optional) · Status · Picks Graded (e.g. 15/15) · Overall Grade · Best Selection (player, round, grade) · Biggest Reach (player, round, grade, or `No Significant Reach`) · Best Late-Round Value (player, round, grade, or `None`) · Draft in One Sentence.

Tie-break rules:

| Result | Order |
|---|---|
| Best Selection | Highest Final Grade → greatest positive Market Difference → earliest round |
| Biggest Reach | Lowest Final Grade → most negative Market Difference → earliest round; `No Significant Reach` if the lowest Final Grade is at or above the threshold |
| Best Late-Round Value | Highest Final Grade at or after Late-Round Threshold → greatest positive Market Difference → earliest round; `None` if no late pick is graded above B |

No Significant Reach threshold (PROVISIONAL): B-, stored in `Grade Rules`. **[FLAG 4]** — the instruction asked for the behavior; the specific threshold is my proposal.

Excluded: charts, per-source grades, visible numbers, position metrics, draft-day recommendations, in-season information, automatic ranking of drafts.

---

## 17. Layer boundaries

| Layer | Lives in | Content |
|---|---|---|
| Input | `Draft N` (header, picks, editor columns), `Settings`, `Source Data`, `Player Reference.Research Notes` | Everything a person types |
| Movement | `Refresh Analyzer` | Discovery and rebuild of `Drafts` and `All Picks`; no grading |
| Logic | `All Picks`, `Drafts`, `Player Reference` formulas | Consensus, comparison, banding, precedence, status, overall grade, best/reach |
| Configuration | `Settings`, `Grade Rules` | Tunable without logic changes |
| Presentation | `Draft N` result columns, `Master Comparison` | Lookups only |

Future phases attach at the input layer (OCR writes to `Draft N` or a staging tab), the movement layer (importers write to `Source Data`), or the presentation layer (Docs reads `Drafts` and `All Picks`). None of those attachments is built now.

---

## 18. Updated acceptance tests

Phase 1 is complete when all pass on a workbook with at least two drafts:

1. Duplicating `Draft Template` → renaming to `Draft N` → refresh creates one `Drafts` row and N `All Picks` rows with the correct Draft ID.
2. Deleting a draft tab and refreshing removes its rows from both tables.
3. Two drafts consolidate without cross-contamination: each `All Picks` row carries the right Draft ID and round.
4. Final Grade, Status, and Pick Review appear on the correct `Draft N` row after refresh; no result cell is an input cell.
5. A drafted player with no `Source Data` shows blank Final Grade and In Progress; nothing errors.
6. Two comparable Market ADP rows in the workbook's format produce Consensus Market ADP and a Calculated Grade; one row leaves it blank with the limited-source setting = No and produces it with the setting = Yes.
7. An Expert Rank row never changes Consensus Market ADP, and a Market ADP row never changes Consensus Expert Rank.
8. A FantasyPros Expert Consensus Rank row populates Meta-Consensus Rank and does not change Consensus Expert Rank.
9. A Full-PPR row is excluded from a Half-PPR workbook's consensus; a Not Format-Specific row is included.
10. A row with Coverage = Not Covered or Not Accessible is excluded from consensus and distinguishable from an absent row.
11. A Published Grade or Tier row is stored with a blank normalized value and affects no calculation.
12. Blank Overall Pick derives correctly for the Draft Slot under snake order.
13. Calculated Grade matches the `Grade Rules` band at each boundary; changing a band value changes grades with no formula edit.
14. Override without reason → In Progress, Calculated Grade shown; adding the reason → override shown, Complete.
15. A Complete pick stays Complete with an empty Pick Review.
16. Blank future round in an unfinished draft → In Progress; blank round with a later round filled → Missing Pick; blank round with Draft Finished checked → Missing Pick.
17. Draft Status = Complete only when Draft Finished is checked and every round is Complete.
18. Overall Grade matches a hand calculation; the flat-average comparison is produced for the same draft.
19. Best Selection, Biggest Reach, and Best Late-Round Value follow the tie-break order; a draft whose lowest Final Grade is B- or better shows `No Significant Reach`.
20. A player in two drafts is graded in both from one `Player Reference` row.
21. Changing Number of Teams changes Difference in Rounds consistently across all drafts.
22. With editor columns collapsed, `Draft N` shows only the approved user-facing columns; `Master Comparison` shows only the approved columns.

---

## 19. Remaining decisions for Robert (and flagged items)

Decisions:

1. Confirm the one-way flow and the single `Refresh Analyzer` menu/button script with no triggers.
2. Confirm defaults: 12 teams, Half-PPR, snake, standard QB, late-round threshold round 10, Limited-Source Grading Allowed = No.
3. Confirm overrides and reviews are entered in `Draft N` editor columns, not hidden tabs.
4. Confirm the exact ESPN and CBS ranking/ADP pages to be used (landing pages are not sufficient).
5. Decide the FantasyPros ECR role after sample testing (Section 10.3).
6. Decide the K/DST and late-round sufficiency remedy after sample testing (Section 11.4).
7. Decide the explicitly-unranked rule after sample testing (Section 11.5).
8. Approve bands, weights, and No Significant Reach threshold after two sample drafts.

Flags (where this draft differs from or extends the instructions):

- **[FLAG 1]** Draft tabs are discovered by naming convention; Tab Name is recorded, not typed. Alternative: Robert types Tab Name in `Drafts`.
- **[FLAG 2]** No scoring-format fallback in Phase 1; one can be added as a `Settings` switch after testing.
- **[FLAG 3]** The two-source rule will likely leave K/DST and deep late-round picks ungraded; a position-specific candidate rule is described but not adopted.
- **[FLAG 4]** No Significant Reach threshold proposed at B-.
- **[FLAG 5]** `Limited-Source Grading Allowed` is a single `Settings` toggle rather than per-pick approval, so the sheet enforces it. Alternative: per-pick approval recorded as an override reason.

---

## 20. Explicit Phase 1 exclusions

Screenshot or OCR import; alias matching; automated collection, APIs, scraping, Python; per-source weighting; ECR weighting; scoring-format fallback; roster-construction scoring; position balance; automatic draft ranking; newsletter or Docs output; draft-day recommendations; in-season analysis; projections, injury, or matchup fields; reference-data version history; multi-user features; `onEdit` or scheduled triggers; GitHub or repository requirements.

---

## 21. Change log from Draft v1

| # | Change | Reason |
|---|---|---|
| 1 | `Draft N` is authoritative; `All Picks` is generated; one-way flow via `Refresh Analyzer`. | v1 contradicted itself; two-way formula sync fragile |
| 2 | Draft Registry removed from `Settings`; `Drafts` is the only registry; discovery by tab name. | Duplicate registry |
| 3 | Source set changed to ESPN, CBS, FantasyPros, RotoBaller; NFL.com deferred. | Source audit |
| 4 | Market ADP and Expert Rank stored, consolidated, and compared separately; FantasyPros ECR held apart as Meta-Consensus Rank. | Unlike metrics were pooled; meta-consensus double-counts |
| 5 | Scoring-format comparability rule defined; no fallback. | Format mixing |
| 6 | Two-source minimum with a `Settings` toggle for limited-source grading; late-round/K/DST impact flagged. | One source is not a consensus |
| 7 | Artificial (Teams × Rounds) + 1 expected pick withdrawn; `Coverage` field distinguishes missing from unranked. | Missing ≠ unranked |
| 8 | Status definitions rewritten; `Draft Finished` checkbox; reviews decoupled from grading status. | Future blank rounds were Missing Pick; editorial and grading conflated |
| 9 | Tie-breaks use Market Difference before round; `No Significant Reach` and `None` added. | Shared letter grades |
| 10 | `Source Data` gains Published Value vs. Normalized Numerical Value, Coverage, Notes; grain includes Format. | Letters and ranks shared a column |
| 11 | Protected `Draft Template` added. | Layout drift; predictable Phase 2 target |
| 12 | Expert Difference computed as hidden context; not in the base grade until tested. | Provisional per instruction |
| 13 | Removed the v1 statement that late value cannot rescue early reaches. | Untested claim |
| 14 | Bands, weights, ECR role, unranked rule, sufficiency rule, and source pages marked provisional. | Pending audit and sample testing |
| 15 | Acceptance tests expanded from 14 to 22. | New behaviors above |

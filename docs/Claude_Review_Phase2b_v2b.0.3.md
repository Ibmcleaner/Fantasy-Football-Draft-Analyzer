# Fantasy Football Draft Analyzer — Claude Review of Phase 2b v2b.0.3

Project label: Automation and Review  
Reviewer: Claude  
Baseline: approved Phase 2b v2b.0.2

## Decision: NOT READY — one small required correction, then READY without a further review cycle

The diagnosis is correct, the fallback is correctly scoped, and the tests reproduce (193/0, 76/0). The production diff is exactly as declared: `Phase2_Parser.gs` (version, `seenRoundMarkers` tracking, the fallback and two classifiers), header comments in the two other Phase 2 files. `Fantasy_Football_Draft_Analyzer_Phase1.gs`, `DraftImport.html`, `appsscript.json`, and `phase1_tests.js` are byte-identical to v2b.0.2.

The one defect is that the reconstruction is **silent**. I tested it: swapping two adjacent player lines inside the captured OCR text (`Rico Dowdle` ↔ `Ka'imi Fairbairn`) still satisfies every invariant — consecutive rounds, five equal counts — and the fallback returns 14 clean-looking records with Fairbairn at RB/PIT in Round 12 and Dowdle at K/HOU in Round 13. Nothing in the preview distinguishes those rows from a verified row-ordered parse. The invariants prove that fourteen complete rows exist; they cannot prove that each column kept the same top-to-bottom order. That assumption held in the live Slot 5 document, and it is a reasonable assumption for Drive OCR column spill, but it is an assumption, and the project's rule 5 says an inference the user cannot see is not allowed to look like a fact.

## Required correction (R1)

**File/function:** `Phase2_Parser.gs`, `parseEspnColumnOrderedRosterPhase2_`.  
**Consequence today:** a column-ordered reconstruction with an internal player-order shift produces a plausible, wrong, unwarned preview.  
**Smallest safe correction:** attach a warning to every reconstructed record so the preview's Warning column and the Import Log say how the row was built. Inside the `rounds.map(...)` after `buildProposedPickPhase2_`, add one line:

```javascript
proposed.warnings.push('Row rebuilt from column-ordered OCR text; confirm player, position, and NFL team alignment before approving.');
```

**Required test:** extend the existing Slot 5 OCR regression to assert every reconstructed record's `warnings` contains that text, and assert that the row-ordered Slot 3 OCR fixture produces records **without** it.  
**Another review cycle:** not needed. A one-line `warnings.push` inside an already-reviewed function, plus one assertion, is verifiable by diff; send the diff and I will confirm by inspection in one message.

## Answers to the eight questions

1. **Narrow enough — yes.** Eligibility is `context.adapter === 'Drive OCR'` **and** `records.length < seenRoundMarkers.size`. I replayed the live Slot 5 capture through the `HTML/Text` adapter: 10 records, fallback never fires. Structured files never reach this function. A complete OCR parse (Slots 3 and 4) has `records.length === seenRoundMarkers.size` and is untouched. The fallback replaces the whole result rather than merging, so partial and reconstructed rows never mix.

2. **Sufficient for existence, not for alignment.** Consecutive rounds plus five equal counts prove the document contains exactly N of each field. They do not prove that column *k* is in round order. The Round and Pick columns *can* be proven: for a single snake slot, `roundPick` must equal `s` in odd rounds and `T + 1 − s` in even rounds for one `s`. Players, positions, and teams have no internal proof; the only honest mitigation is R1 plus the user's review.

3. **One invariant should be added (H1, recommended, not blocking):** the snake-pick consistency check above. It costs three lines, uses only `numTeams` already in context, and turns a misordered Round/Pick column from a silent wrong overall pick into a refusal. A second, weaker cross-check (H2, optional): any player line ending in `D/ST` must align with a `D/ST` position; a mismatch means the player column shifted. Cheap, and it catches the most common one-off shift because D/ST is usually last.

4. **Classifiers — safe in the failure direction, weak in the coverage direction.** Neither classifier can consume a real player: `isEspnOcrMetadataPhase2_` matches only header-word combinations and three fixture-style prefixes; `isRecognizedNflTeamPhase2_` matches only the 66-key team table. I probed `Rams D/ST`, `Texans D/ST`, `Amon-Ra St. Brown`, `DJ Moore`, `Pittsburgh`, `Chase` — none classified as team, position, or metadata. The other direction is the limitation: a **real** ESPN screenshot carries lines the classifier does not know — league name, team name, `Draft Grade: B`, dates. I probed `Game of Throws` and `Draft Grade: B`: both become player candidates, the counts mismatch, and the fallback refuses. That is safe, but it means the fallback is tuned to the sanitized fixtures' vocabulary and will rarely rescue a real screenshot. Record that honestly; do not widen the classifier now.

5. **Partial preview on refusal — acceptable, with a warning.** Failing the file outright would block the case where a user can fix two rows by hand. But today a refusal returns 10 rows for a 14-round draft with no explanation; the user infers the gap from row count. **H3 (recommended):** when `records.length < seenRoundMarkers.size` and the fallback refuses, push a warning onto each surviving record: `Only N of M round markers produced rows; M−N rounds are missing from this preview.` Parser-only, two lines.

6. **Zero-substitution preserved.** The fallback uses `normalizePlayerNamePhase2_` (the same whitespace/apostrophe normalization as the row path), never consults `Player Reference`, and the altered-name test passes. Matching remains suggest-only downstream.

7. **Simpler alternative — one worth a five-minute look, not a change now.** If Drive OCR emitted the roster as a Docs **Table** element, `body.getTables()` would yield cell-accurate rows with no ordering inference at all. The fragmentation in the retained Slot 5 Doc suggests paragraphs, but nobody has checked. Open that retained Doc once and look for a table; if there is one, a v2b.0.4 that reads cells is strictly stronger than column zipping. If there is not, the current fallback is the right tool.

8. **Retest all three PNGs.** The code path for Slots 3 and 4 is unchanged, so carrying them forward is logically defensible — but the gate is a measurement of live Drive OCR output under the installed version, and three preview-only uploads cost minutes. A clean record reads "N/42 under v2b.0.3," not "28/42 under v2b.0.2 plus 14 under v2b.0.3." Repeating them also tells you whether Drive OCR ordering is stable across runs, which matters for everything after this.

## Summary of changes requested

| Item | Status | Where |
|---|---|---|
| R1 — reconstruction warning on each rebuilt record + test | **Required** | `parseEspnColumnOrderedRosterPhase2_` |
| H1 — snake-pick consistency invariant → refuse on mismatch | Recommended | same function |
| H2 — `D/ST` name/position alignment check | Optional | same function |
| H3 — "N of M round markers" warning on refusal | Recommended | `parseEspnRosterLinesPhase2_` |
| H4 — inspect retained Slot 5 Doc for a Table element | Investigation | live, no code |
| H5 — live plan: one private real ESPN screenshot as an informational OCR test (not committed) | Recommended | live checklist |

Apply R1, send the diff, and I will confirm READY. Then install and repeat all three PNGs.

# Claude Independent Diff Review — Phase 2b v2b.0.3

Project: Fantasy Football Draft Analyzer  
Project label: Automation and Review  
Requested decision: **READY or NOT READY for Robert to install this parser correction and resume live acceptance**

## Review baseline

Diff this package against `Fantasy_Football_Draft_Analyzer_Phase2b_v2b.0.2_READY.zip`, which you previously approved.

Phase 1 v3.0.2 and Phase 2a v2a.0.3 remain closed. v2b.0.2 fixed the `Drive.Files.export` failure by reading the created OCR Google Doc through `DocumentApp`. Do not reopen unchanged spreadsheet conversion, archive, sidebar, commit, rollback, ledger, or Phase 1 behavior except to verify that the candidate did not alter it.

## What happened live

Under installed v2b.0.2:

- `espn_slot3_visual.png`: 14/14 exact Round-and-Player pairs.
- `espn_slot4_visual.png`: 14/14 exact Round-and-Player pairs.
- `espn_slot5_visual.png`: 9/14 exact Round-and-Player pairs.
- Three-PNG total: **37/42**, below the required 38/42 gate.
- No import was approved and no Draft row changed.

The Slot 5 preview omitted Rounds 1, 2, 13, and 14 and associated `Ka'imi Fairbairn` with Round 12 instead of `Rico Dowdle`.

We inspected the retained private OCR Google Doc rather than assuming an OCR recognition failure. Its body text contains every expected Slot 5 player and field correctly, but its reading order is fragmented. Representative sequence:

```text
Amon-Ra St. Brown
Justin Jefferson
Practice Draft - Sanitized Fixture
Pos
NFL Team
Round
Pick
WR
DET
Round 1
Pick 5
WR
MIN
Round 2
Pick 4
...
Rico Dowdle
Ka'imi Fairbairn
RB
PIT
Round 12
Pick 4
K
HOU
Round 13
Pick 5
D/ST
LAR
Round 14
Pick 4
Rams D/ST
```

The existing parser looks backward from each `Round N` marker for a position and treats the immediately preceding line as the player. That works for row-ordered OCR but cannot recover this column spill.

## Proposed correction

The normal row-oriented path remains first and unchanged for complete parses. The new fallback in `Phase2_Parser.gs` is intentionally narrow:

1. It is eligible only when `context.adapter === 'Drive OCR'`.
2. It is considered only when ordinary parsing produces fewer records than the number of unique Round markers encountered.
3. It independently collects ordered Round markers, Pick markers, recognized positions, recognized NFL teams, and remaining player-candidate lines.
4. It requires Round markers to be exactly `1, 2, ... N` beginning at Round 1.
5. It requires all five column counts to be exactly equal.
6. Only then does it zip the ordered columns into records and derive the true overall pick using the existing league-team count rule.
7. If any count is missing, extra, or unclassified, the fallback returns no reconstruction; it does not guess.
8. It does not consult Player Reference, approximate-match, correct spelling, or replace OCR characters.

The patch also tracks every encountered Round marker for duplicate detection, even when the surrounding row cannot be parsed.

## Expected production diff from v2b.0.2

- `Phase2_Parser.gs`: version 2b.0.2 → 2b.0.3; strict Drive-OCR column fallback; stronger Round-marker tracking.
- `Phase2_Adapters.gs`: header version only.
- `Phase2_Draft_Import.gs`: header version only.

Byte-identical production/control files:

- `Fantasy_Football_Draft_Analyzer_Phase1.gs`
- `DraftImport.html`
- `appsscript.json`
- `phase1_tests.js`

There is no new scope, service, API, HTTP call, sharing behavior, deletion behavior, Cloud Vision use, trigger, Gmail access, or spreadsheet formula surface.

## New fixture and tests

`fixtures/phase2/espn_slot5_drive_ocr_v2b.0.2.txt` is a sanitized transcription of the retained OCR Doc body. It includes no Drive IDs or private identifiers.

Run:

```text
node phase2_tests.js
node phase1_tests.js Fantasy_Football_Draft_Analyzer_Phase1.gs
```

Expected:

```text
193 checks, 0 failure(s). ALL PHASE 2b TESTS PASS
76 checks, 0 failure(s). ALL TESTS PASS
```

New regression assertions cover:

- all 14 Slot 5 Round-and-Player pairs from captured Drive OCR order;
- full alignment of Round, Overall Pick, Player, Position, and NFL Team;
- preservation of deliberately altered OCR player text;
- refusal to reconstruct when one extra unclassified OCR line makes the columns ambiguous.

## Questions requiring your independent judgment

Please do not merely confirm the proposed reasoning. Specifically evaluate:

1. Is the fallback eligibility narrow enough to avoid changing verified HTML/TXT and already-complete Drive OCR parses?
2. Are consecutive rounds plus exact five-column cardinality sufficient evidence for deterministic reconstruction, or is another invariant needed?
3. Could `isEspnOcrMetadataPhase2_` exclude a legitimate player line or could `isRecognizedNflTeamPhase2_` classify a legitimate player as a team?
4. Is returning the existing partial preview when reconstruction refuses safer than failing the file outright? If you recommend a hard failure, explain the smallest safe change.
5. Does the patch preserve the zero-silent-substitution rule and editable-preview safety boundary?
6. May the passed v2b.0.2 live results for Slots 3 and 4 be carried forward because their complete row path is unchanged, requiring only a Slot 5 retest? Or should all three PNGs be repeated under v2b.0.3?
7. Do you see any simpler or safer correction that remains entirely inside Apps Script and Drive OCR?

## Decision format

Return one of:

- **READY** — no blocking defect; state whether the live retest should cover Slot 5 only or all three PNGs.
- **NOT READY** — list each blocking defect with file/function, consequence, and the smallest safe correction.

Keep presentation backlog—frozen Draft rows, red validation triangles, and sidebar width—outside this narrow parser review.

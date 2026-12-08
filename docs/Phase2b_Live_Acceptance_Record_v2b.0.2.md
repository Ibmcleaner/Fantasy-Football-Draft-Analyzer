# Phase 2b v2b.0.2 — Partial Live-Acceptance Record

Date: 2026-09-06  
Decision: **NOT LIVE-ACCEPTED; paused at 37/42 and replaced by the v2b.0.3 correction candidate**

## Passed live evidence

- Phase 2b v2b.0.2 installed successfully; the sidebar displayed the correct version.
- Phase 1 validation passed 38 live checks, including the zero-cell-formula rule.
- Refresh completed for 7 Draft tabs and 98 pick rows without an unexpected Phase 1 grading change.
- The prior v2b.0.1 XLSX, XLS, and ODS previews each reproduced all 14 expected structured rows; v2b.0.2 did not change that path.
- `espn_slot3_visual.png` reached Ready and reproduced 14/14 exact Round-and-Player pairs.
- `espn_slot4_visual.png` reached Ready and reproduced 14/14 exact Round-and-Player pairs, including the full expected overall-pick sequence.
- No preview-only test changed a Draft row.

## Blocking Slot 5 result

`espn_slot5_visual.png` reached Ready but previewed only these exact pairs:

```text
Round 3  Trey McBride
Round 4  George Pickens
Round 5  Quinshon Judkins
Round 6  D'Andre Swift
Round 7  Joe Burrow
Round 8  David Montgomery
Round 9  Luther Burden III
Round 10 Christian Watson
Round 11 Justin Herbert
```

Round 12 was incorrectly associated with `Ka'imi Fairbairn`; Rounds 1, 2, 13, and 14 were absent. The exact score was therefore 9/14, not 10/14. Combined with Slots 3 and 4, the gate stood at **37/42**, one exact pair below the required 38/42. Acceptance stopped and no import was approved.

## Root-cause evidence

The retained private OCR Google Doc was exported and inspected. Its body contains all 14 correct player names and all expected position, team, Round, and Pick values. The text order is fragmented around the first two and last three rows:

```text
Amon-Ra St. Brown
Justin Jefferson
...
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

The v2b.0.2 row parser assumes each player's name immediately precedes that row's position. Drive OCR's column spill violated that assumption even though recognition itself was complete. This is a parser-ordering defect, not an upload failure and not an OCR-character-recognition failure.

## Resolution route

v2b.0.3 adds a strict Drive-OCR-only column reconstruction fallback. It runs only when ordinary parsing leaves Round markers unmatched and only when all five ordered columns have identical counts with consecutive rounds beginning at 1. An ambiguous count refuses reconstruction. Cloud Vision is not proposed for this finding.

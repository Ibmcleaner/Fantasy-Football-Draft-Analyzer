# Claude Confirmation Prompt — Phase 2 Specification v1.1

Claude, review the attached `Phase2_Specification_v1-1_Reconciled.md` and `Phase2_Specification_v1-1_Reconciliation_Record.md` as a narrow reconciliation check. Do not restart the full architecture review and do not write code.

The actual supplied ESPN fixtures were inspected after your review:

- Four individual saved emails each contain one `My Roster` block and exactly 14 Round markers.
- Other fantasy-team names occur under `League Grades`; those teams' roster picks are not in the message.
- One larger Gmail thread/page export contains five separate report-card messages, five `My Roster` blocks, and 70 Round markers—not one eight-team draft board.

Because of that evidence, v1.1 replaces your proposed `Your Team` selector with a conditional `Draft Report` selector: a unique report block is automatic; multiple report-card messages require an explicit report choice; extraction is confined to the selected `My Roster`; and a genuinely multi-roster report fails recoverably as an unverified layout.

Please answer only:

1. **READY** or **NOT READY** for Robert's final specification approval.
2. Whether the Draft Report rule resolves B1 against the stated fixture evidence.
3. Whether R1–R9 are correctly incorporated.
4. Whether the two additional reconciliations are safe:
   - original five-name `PHASE1.SUPPORT_SHEETS` retained, with optional Phase 2 show/hide/order hooks;
   - text files remain one base64 upload so the archive preserves exact original bytes.
5. Any remaining true blocker, citing the exact v1.1 section and providing replacement wording.

Treat preferences and future enhancements as non-blocking. No Phase 2a code begins until Robert approves the confirmed specification.

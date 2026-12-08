/**
 * Fantasy Football Draft Analyzer — Phase 1
 * Project label: Automation and Review
 * Grading version: 3.0.2 — Phase 1 display closeout, values-only
 * Optional integration-hook version: Phase 2a v2a.0.2
 *
 * AUTHORITATIVE PHASE 1 IMPLEMENTATION. All earlier spreadsheets and code versions are obsolete.
 *
 * Architecture (approved by Robert 2026-09-04): no spreadsheet cell contains a formula.
 * Apps Script performs every calculation, consolidation, validation, and output write.
 * Google Sheets receives static values only.
 *
 * Grading contract C-1 (frozen 2026-09-04). Every threshold, index, weight, and cutoff is
 * READ FROM THE CODE-CREATED GRADE RULES TAB at refresh time. Nothing numeric is hardcoded
 * in the engine. Edit Grade Rules, run Refresh, grades change. Malformed rules abort Refresh
 * with a message naming the affected table.
 *
 * NEW-BUILD BEHAVIOR
 *   - Install in a brand-new, blank, container-bound Google Sheet.
 *   - Run initialSetup (menu: "Initial Setup — blank workbook only"). It verifies the workbook is
 *     blank; if it finds any existing data or analyzer tab it STOPS and explains. It never deletes
 *     or migrates project data. There is no rebuild, preservation, backup, or migration logic.
 *   - Normal operation afterward: Create Next Draft → enter picks → Refresh Analyzer →
 *     Validate Phase 1 Build → Hide Support Tabs After Testing.
 *
 * Phase boundary: Phase 1 only. No OCR, screenshots, APIs, Python, injury research,
 * start/sit, predictions, live data, or newsletter. Expansion points: Source Data (future
 * importers write rows), All Picks/Drafts (future ledger reads records), Draft N (future
 * ingestion writes inputs). None are implemented here.
 */

const PHASE1 = Object.freeze({
  VERSION: '3.0.2',
  PHASE2_HOOK_VERSION: '2a.0.2',
  WORKBOOK_NAME: 'Fantasy Football Draft Analyzer',
  PROJECT_LABEL: 'Automation and Review',
  TIME_ZONE: 'America/Chicago',
  MAX_DRAFTS: 100,
  MAX_PICK_ROWS: 1000,
  MAX_PLAYER_ROWS: 500,
  MAX_SOURCE_ROWS: 1000,
  MAX_ROUNDS: 25,
  FIRST_PICK_ROW: 19,
  SUPPORT_SHEETS: Object.freeze(['Drafts', 'All Picks', 'Source Data', 'Player Reference', 'Grade Rules']),
  GRADES: Object.freeze(['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D', 'F']),
  GRADE_INDEX: Object.freeze({
    'A+': 10, 'A': 9, 'A-': 8, 'B+': 7, 'B': 6, 'B-': 5,
    'C+': 4, 'C': 3, 'C-': 2, 'D': 1, 'F': 0
  }),
  OVERRIDE_REASONS: Object.freeze([
    'Material injury information', 'Suspension', 'Major role change', 'Outdated rankings',
    'Scoring-format distortion', 'Major depth-chart news', 'Roster-construction context',
    'Single-source expert data'
  ]),
  POSITIONS: Object.freeze(['QB', 'RB', 'WR', 'TE', 'K', 'D/ST']),
  SOURCES: Object.freeze(['FantasyPros DraftWizard', 'ESPN', 'CBS Sports', 'RotoBaller', 'FantasyPros ECR']),
  METRIC_TYPES: Object.freeze(['Market ADP', 'Expert Rank', 'Expert Consensus Rank']),
  RECEPTION_FORMATS: Object.freeze(['Standard', 'Half-PPR', 'Full-PPR', 'Not Format-Specific']),
  QB_FORMATS: Object.freeze(['Standard', 'Superflex', '2QB', 'Not Format-Specific']),
  SOURCE_DRAFT_TYPES: Object.freeze(['Snake', 'Not Format-Specific']),
  COVERAGE: Object.freeze(['Covered', 'Explicitly Unranked', 'Not Covered', 'Not Accessible']),
  COLORS: Object.freeze({
    navy: '#14213D', green: '#1F6B45', gold: '#C5A253', lightGray: '#F3F5F7',
    darkText: '#1F2937', white: '#FFFFFF', input: '#EAF3FF', editor: '#FFF3D6',
    aGrade: '#1B5E20', bGrade: '#1F4E78', cGrade: '#F2C94C', dGrade: '#F2994A',
    fGrade: '#8B1E1E', complete: '#D9EAD3', progress: '#FFF2CC', missing: '#F4CCCC',
    duplicate: '#FCE8E6'
  })
});

function onOpen() {
  const menu = SpreadsheetApp.getUi().createMenu('Fantasy Analyzer')
    .addItem('Initial Setup — blank workbook only', 'setupPhase1Workbook')
    .addSeparator()
    .addItem('Create Next Draft', 'createNextDraft')
    .addItem('Refresh Analyzer', 'refreshAnalyzer')
    .addItem('Validate Phase 1 Build', 'validatePhase1Workbook')
    .addSeparator()
    .addItem('Show Support Tabs', 'showPhase1SupportTabs')
    .addItem('Hide Support Tabs After Testing', 'hidePhase1SupportTabs');
  if (typeof addPhase2MenuItems_ === 'function') addPhase2MenuItems_(menu);
  menu.addToUi();
}

function setupPhase1Workbook() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActive();

  // Blank-workbook safety check. Initial setup never deletes or migrates project data.
  const blank = assessWorkbookBlankness_(describeWorkbook_(ss));
  if (!blank.isBlank) {
    ui.alert(
      'Initial setup stopped',
      'This workbook is not blank, so initial setup will not run.\n\n' +
      `${blank.reasons.map(reason => `• ${reason}`).join('\n')}\n\n` +
      'Initial setup is for a brand-new, empty Google Sheet only. Nothing was changed.\n' +
      'If this is a working analyzer, use Create Next Draft, Refresh Analyzer, and Validate Phase 1 Build.',
      ui.ButtonSet.OK
    );
    return;
  }

  const answer = ui.alert(
    'Build the Phase 1 workbook?',
    'This blank workbook will become the Fantasy Football Draft Analyzer (values-only; no cell formulas). Continue?',
    ui.ButtonSet.YES_NO
  );
  if (answer !== ui.Button.YES) return;
  try {
    buildPhase1Workbook_(ss);
    const report = validatePhase1Workbook_(ss);
    const message = report.failures.length
      ? `Build finished with ${report.failures.length} issue(s).\n\n${report.failures.join('\n')}`
      : `Phase 1 v${PHASE1.VERSION} built successfully. ${report.checks} checks passed; no spreadsheet-cell formulas were installed.`;
    ui.alert('Phase 1 build complete', message, ui.ButtonSet.OK);
  } catch (error) {
    ui.alert('Phase 1 build failed', error.message, ui.ButtonSet.OK);
  }
}

/** Describes every sheet in a form the pure blankness check (and the Node test) can evaluate. */
function describeWorkbook_(ss) {
  return {
    namedRangeCount: ss.getNamedRanges().length,
    sheets: ss.getSheets().map(sheet => ({
      name: sheet.getName(),
      lastRow: sheet.getLastRow(),
      lastColumn: sheet.getLastColumn()
    }))
  };
}

/**
 * Pure function: decides whether a workbook is safe to build into.
 * Blank means: no sheet has any content, no sheet uses an analyzer or draft name, and no named ranges exist.
 */
function assessWorkbookBlankness_(description) {
  const managed = new Set(['Master Comparison', 'Settings', 'Draft Template', 'Import Log', ...PHASE1.SUPPORT_SHEETS]);
  const reasons = [];
  description.sheets.forEach(sheet => {
    if (sheet.lastRow > 0 || sheet.lastColumn > 0) reasons.push(`Sheet "${sheet.name}" contains data.`);
    if (managed.has(sheet.name)) reasons.push(`Sheet "${sheet.name}" is an analyzer tab from an earlier build.`);
    if (/^Draft ([1-9]\d*)$/.test(sheet.name)) reasons.push(`Sheet "${sheet.name}" is a draft tab from an earlier build.`);
  });
  if (description.namedRangeCount > 0) reasons.push(`${description.namedRangeCount} named range(s) exist.`);
  return {isBlank: reasons.length === 0, reasons};
}

function buildPhase1Workbook_(ss) {
  ss.rename(PHASE1.WORKBOOK_NAME);
  ss.setSpreadsheetTimeZone(PHASE1.TIME_ZONE);
  ss.setSpreadsheetLocale('en_US');
  resetAllSheets_(ss);
  const sheets = {
    master: createSizedSheet_(ss, 'Master Comparison', 105, 9),
    settings: createSizedSheet_(ss, 'Settings', 30, 2),
    template: createSizedSheet_(ss, 'Draft Template', 43, 12),
    drafts: createSizedSheet_(ss, 'Drafts', 101, 22),
    picks: createSizedSheet_(ss, 'All Picks', 1001, 33),
    source: createSizedSheet_(ss, 'Source Data', 1001, 15),
    players: createSizedSheet_(ss, 'Player Reference', 501, 13),
    rules: createSizedSheet_(ss, 'Grade Rules', 50, 27)
  };
  buildSettings_(ss, sheets.settings);
  buildGradeRules_(sheets.rules);
  buildSourceData_(ss, sheets.source);
  buildPlayerReference_(ss, sheets.players);
  buildAllPicks_(sheets.picks);
  buildDrafts_(sheets.drafts);
  buildDraftTemplate_(ss, sheets.template);
  buildInitialDraft_(ss, sheets.template);
  buildMasterComparison_(sheets.master);
  orderManagedSheets_(ss);
  refreshAnalyzerCore_(ss);
  applyWorkbookProtections_(ss);
  SpreadsheetApp.flush();
}

/**
 * Called only after assessWorkbookBlankness_ passed, so the only sheets present are empty defaults
 * (normally a single "Sheet1"). A temporary sheet is inserted because a spreadsheet cannot have zero sheets;
 * orderManagedSheets_ removes it once the analyzer tabs exist.
 */
function resetAllSheets_(ss) {
  const temporaryName = `_PHASE1_BUILD_${Date.now()}`;
  ss.insertSheet(temporaryName);
  ss.getSheets().slice().forEach(sheet => {
    if (sheet.getName() !== temporaryName) ss.deleteSheet(sheet);
  });
}

function createSizedSheet_(ss, name, rows, columns) {
  const sheet = ss.insertSheet(name);
  const currentRows = sheet.getMaxRows();
  const currentColumns = sheet.getMaxColumns();
  if (currentRows < rows) sheet.insertRowsAfter(currentRows, rows - currentRows);
  if (currentRows > rows) sheet.deleteRows(rows + 1, currentRows - rows);
  if (currentColumns < columns) sheet.insertColumnsAfter(currentColumns, columns - currentColumns);
  if (currentColumns > columns) sheet.deleteColumns(columns + 1, currentColumns - columns);
  return sheet;
}

function buildSettings_(ss, sheet) {
  const values = [
    ['Setting', 'Value'], ['League Name', 'Game of Throws'], ['Season', 2026],
    ['Number of Teams', 8], ['Number of Rounds', 14], ['Reception Format', 'Full-PPR'],
    ['QB Format', 'Standard'], ['Passing TD Points', 6], ['Draft Type', 'Snake'],
    ['Starting Roster', 'QB1, RB2, WR2, TE1, FLEX1, D/ST1, K1'],
    ['Bench Size', 5], ['IR Slots', 1], ['Late-Round Threshold', 10]
  ];
  sheet.getRange(1, 1, values.length, 2).setValues(values);
  sheet.getRange('A15:B19').setValues([
    ['Project Label', PHASE1.PROJECT_LABEL], ['Phase', 'Phase 1'],
    ['Build Version', PHASE1.VERSION], ['Calculation Engine', 'Google Apps Script — values only'],
    ['Cell Formula Policy', 'No formulas permitted']
  ]);
  sheet.setFrozenRows(1);
  sheet.setColumnWidth(1, 210);
  sheet.setColumnWidth(2, 360);
  styleTableHeader_(sheet.getRange('A1:B1'));
  sheet.getRange('A2:A19').setFontWeight('bold').setBackground(PHASE1.COLORS.lightGray);
  sheet.getRange('B2:B13').setBackground(PHASE1.COLORS.input);
  sheet.getRange('B15:B19').setBackground(PHASE1.COLORS.lightGray);
  sheet.setTabColor(PHASE1.COLORS.gold);
}

function buildGradeRules_(sheet) {
  const pickRules = [
    ['Boundary', 'Grade', 'Meaning'], [2.0, 'A+', 'Steal'], [1.5, 'A', 'Strong value'],
    [1.0, 'A-', 'Clear value'], [0.5, 'B+', 'Slight value'], [-0.5, 'B', 'At market'],
    [-1.0, 'B-', 'Slight reach'], [-1.5, 'C+', 'Reach'], [-2.0, 'C', 'Clear reach'],
    [-3.0, 'C-', 'Significant reach'], [-4.0, 'D', 'Severe reach'], ['', 'F', '-4.0 or worse']
  ];
  const gradeIndex = [['Grade', 'Index'], ...PHASE1.GRADES.map(grade => [grade, PHASE1.GRADE_INDEX[grade]])];
  const overallRules = [
    ['Minimum Weighted Index', 'Overall Grade'], [0.0, 'F'], [0.5, 'D'], [1.5, 'C-'],
    [2.5, 'C'], [3.5, 'C+'], [4.5, 'B-'], [5.5, 'B'], [6.5, 'B+'],
    [7.5, 'A-'], [8.5, 'A'], [9.5, 'A+']
  ];
  sheet.getRange(1, 1, pickRules.length, 3).setValues(pickRules);
  sheet.getRange(1, 5, gradeIndex.length, 2).setValues(gradeIndex);
  sheet.getRange(1, 8, overallRules.length, 2).setValues(overallRules);
  sheet.getRange('K1:L4').setValues([['Starting Round', 'Weight'], [1, 2.0], [5, 1.5], [9, 1.0]]);
  sheet.getRange('M1:N4').setValues([
    ['Threshold', 'Value'], ['Expert Adjustment Threshold in Rounds', 1.0],
    ['B Grade Index', 6], ['No Significant Reach Minimum Index', 5]
  ]);
  const lists = {
    R: ['Grades', ...PHASE1.GRADES], S: ['Override Reasons', ...PHASE1.OVERRIDE_REASONS],
    T: ['Positions', ...PHASE1.POSITIONS], U: ['Sources', ...PHASE1.SOURCES],
    V: ['Metric Types', ...PHASE1.METRIC_TYPES], W: ['Reception Formats', ...PHASE1.RECEPTION_FORMATS],
    X: ['QB Formats', ...PHASE1.QB_FORMATS], Y: ['Source Draft Types', ...PHASE1.SOURCE_DRAFT_TYPES],
    Z: ['League Draft Types', 'Snake'], AA: ['Coverage', ...PHASE1.COVERAGE]
  };
  Object.entries(lists).forEach(([column, items]) => {
    sheet.getRange(`${column}1:${column}${items.length}`).setValues(items.map(item => [item]));
  });
  ['A1:C1', 'E1:F1', 'H1:I1', 'K1:L1', 'M1:N1', 'R1:AA1'].forEach(a1 => styleTableHeader_(sheet.getRange(a1)));
  sheet.setFrozenRows(1);
  sheet.getRange('A2:A11').setNumberFormat('0.0');
  sheet.getRange('H2:H12').setNumberFormat('0.0');
  sheet.getRange('L2:L4').setNumberFormat('0.0');
  sheet.getRange('N2').setNumberFormat('0.0');
  sheet.getRange('N3:N4').setNumberFormat('0');
  sheet.autoResizeColumns(1, 14);
  sheet.hideColumns(18, 10);
  sheet.setTabColor(PHASE1.COLORS.navy);
}

function buildSourceData_(ss, sheet) {
  sheet.getRange('A1:O1').setValues([[
    'Player', 'Source', 'Metric Type', 'Published Value', 'Normalized Numerical Value',
    'Season', 'Reception Format', 'QB Format', 'League Size', 'Draft Type',
    'Exact Source URL', 'Review Date', 'Coverage', 'Notes', 'Comparable'
  ]]);
  styleTableHeader_(sheet.getRange('A1:O1'));
  sheet.setFrozenRows(1);
  sheet.getRange('L2:L1001').setNumberFormat('yyyy-mm-dd');
  sheet.getRange('A2:N1001').setBackground(PHASE1.COLORS.input);
  sheet.getRange('O2:O1001').setBackground(PHASE1.COLORS.lightGray);
  sheet.hideColumns(15);
  sheet.getRange('A1:O1001').createFilter();
  setSourceDataValidations_(ss, sheet);
  setSupportColumnWidths_(sheet, [180, 150, 175, 130, 150, 80, 135, 115, 90, 120, 300, 105, 135, 260, 90]);
  sheet.setTabColor(PHASE1.COLORS.navy);
}

function setSourceDataValidations_(ss, sheet) {
  sheet.getRange('B2:B1001').setDataValidation(listValidation_(ss, 'Grade Rules', 'U2:U6', false));
  sheet.getRange('C2:C1001').setDataValidation(listValidation_(ss, 'Grade Rules', 'V2:V4', false));
  sheet.getRange('G2:G1001').setDataValidation(listValidation_(ss, 'Grade Rules', 'W2:W5', false));
  sheet.getRange('H2:H1001').setDataValidation(listValidation_(ss, 'Grade Rules', 'X2:X5', false));
  sheet.getRange('J2:J1001').setDataValidation(listValidation_(ss, 'Grade Rules', 'Y2:Y3', false));
  sheet.getRange('M2:M1001').setDataValidation(listValidation_(ss, 'Grade Rules', 'AA2:AA5', false));
  sheet.getRange('E2:E1001').setDataValidation(SpreadsheetApp.newDataValidation().requireNumberGreaterThan(0).setAllowInvalid(false).build());
  sheet.getRange('F2:F1001').setDataValidation(SpreadsheetApp.newDataValidation().requireNumberBetween(2000, 2100).setAllowInvalid(false).build());
  sheet.getRange('I2:I1001').setDataValidation(SpreadsheetApp.newDataValidation().requireNumberGreaterThan(1).setAllowInvalid(false).build());
  sheet.getRange('K2:K1001').setDataValidation(SpreadsheetApp.newDataValidation().requireTextIsUrl().setAllowInvalid(false).build());
  sheet.getRange('L2:L1001').setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).build());
}

function buildPlayerReference_(ss, sheet) {
  sheet.getRange('A1:M1').setValues([[
    'Canonical Player Name', 'Position', 'NFL Team', 'Market ADP', 'Market Source Count',
    'ESPN Rank', 'CBS Rank', 'RotoBaller Rank', 'House Source Count',
    'House Consensus Rank', 'Meta-Consensus Rank', 'Last Reviewed', 'Research Notes'
  ]]);
  styleTableHeader_(sheet.getRange('A1:M1'));
  sheet.setFrozenRows(1);
  sheet.getRange('A2:C501').setBackground(PHASE1.COLORS.input);
  sheet.getRange('D2:L501').setBackground(PHASE1.COLORS.lightGray);
  sheet.getRange('M2:M501').setBackground(PHASE1.COLORS.input);
  sheet.getRange('L2:L501').setNumberFormat('yyyy-mm-dd');
  sheet.getRange('A1:M501').createFilter();
  sheet.getRange('B2:B501').setDataValidation(listValidation_(ss, 'Grade Rules', 'T2:T7', false));
  setSupportColumnWidths_(sheet, [210, 90, 90, 95, 110, 90, 90, 105, 110, 125, 125, 105, 280]);
  sheet.setTabColor(PHASE1.COLORS.navy);
}

function buildAllPicks_(sheet) {
  sheet.getRange('A1:AG1').setValues([[
    'Pick Key', 'Draft ID', 'Round', 'Entered Overall Pick', 'Player', 'Position',
    'NFL Team', 'Draft Slot', 'Draft Finished', 'Override Grade', 'Override Reason',
    'Pick Review', 'Effective Overall Pick', 'Market ADP', 'Market Source Count',
    'Market Data Sufficiency', 'ESPN Rank', 'CBS Rank', 'RotoBaller Rank',
    'House Source Count', 'House Consensus Rank', 'Meta-Consensus Rank',
    'Market Difference in Rounds', 'Market Base Grade', 'Expert Difference in Rounds',
    'Expert Adjustment', 'Calculated Grade', 'Override Valid', 'Final Grade',
    'Final Grade Index', 'Round Weight', 'Status', 'Low Base Grade Adjusted'
  ]]);
  styleTableHeader_(sheet.getRange('A1:AG1'));
  sheet.setFrozenRows(1);
  sheet.getRange('M2:AG1001').setBackground(PHASE1.COLORS.lightGray);
  sheet.getRange('W2:W1001').setNumberFormat('0.000');
  sheet.getRange('Y2:Y1001').setNumberFormat('0.000');
  sheet.getRange('AE2:AE1001').setNumberFormat('0.0');
  sheet.getRange('A1:AG1001').createFilter();
  sheet.setTabColor(PHASE1.COLORS.navy);
}

function buildDrafts_(sheet) {
  sheet.getRange('A1:V1').setValues([[
    'Draft ID', 'Tab Name', 'Draft Name', 'Draft Date', 'Draft Slot', 'Draft Finished',
    'Picks Entered', 'Picks Graded', 'Weighted Overall Index', 'Calculated Overall Grade',
    'Flat Overall Index', 'Flat Overall Grade', 'Overall Override Grade',
    'Overall Override Reason', 'Final Overall Grade', 'Draft Status', 'Best Selection',
    'Biggest Reach', 'Best Late-Round Value', 'Draft in One Sentence',
    "Final Analyst's Verdict", 'Overall Override Valid'
  ]]);
  styleTableHeader_(sheet.getRange('A1:V1'));
  sheet.setFrozenRows(1);
  sheet.getRange('D2:D101').setNumberFormat('yyyy-mm-dd');
  sheet.getRange('I2:I101').setNumberFormat('0.000');
  sheet.getRange('K2:K101').setNumberFormat('0.000');
  sheet.getRange('A1:V101').createFilter();
  sheet.setTabColor(PHASE1.COLORS.navy);
}

function buildDraftTemplate_(ss, sheet) {
  sheet.setHiddenGridlines(true);
  sheet.getRange('A1:H1').merge().setValue('FANTASY FOOTBALL DRAFT ANALYZER');
  sheet.getRange('A2:H2').merge().setValue(`${PHASE1.PROJECT_LABEL} | Phase 1 Draft Review`);
  sheet.getRange('A3').setValue('Draft Name');
  sheet.getRange('B3:C3').merge();
  sheet.getRange('D3').setValue('Draft Date');
  sheet.getRange('E3').setNumberFormat('yyyy-mm-dd');
  sheet.getRange('F3').setValue('Draft Slot');
  sheet.getRange('A4').setValue('Draft Finished');
  sheet.getRange('B4').insertCheckboxes().setValue(false);
  sheet.getRange('D4').setValue('Draft ID');
  sheet.getRange('F4').setValue('Status');
  sheet.getRange('A5').setValue('Final Overall Grade');
  sheet.getRange('D5').setValue('Picks Graded');
  sheet.getRange('A7').setValue('Best Selection');
  sheet.getRange('B7:H7').merge();
  sheet.getRange('A8').setValue('Biggest Reach');
  sheet.getRange('B8:H8').merge();
  sheet.getRange('A9').setValue('Best Late-Round Value');
  sheet.getRange('B9:H9').merge();
  sheet.getRange('A11').setValue('Draft in One Sentence');
  sheet.getRange('B11:H11').merge();
  sheet.getRange('A13').setValue("Final Analyst's Verdict");
  sheet.getRange('B13:H15').merge();
  sheet.getRange('J3').setValue('Overall Override Grade');
  sheet.getRange('J4').setValue('Overall Override Reason');
  sheet.getRange('K4:L5').merge();
  sheet.getRange('A18:L18').setValues([[
    'Round', 'Overall Pick', 'Player', 'Position', 'NFL Team', 'Final Grade',
    'Status', 'Pick Review', '', 'Override Grade', 'Override Reason', 'Pick Review Entry'
  ]]);
  writeDraftRoundNumbers_(sheet, 14);
  formatDraftSheet_(sheet);
  setDraftValidations_(ss, sheet, 8);
  sheet.setFrozenRows(18);
  sheet.setTabColor(PHASE1.COLORS.gold);
}

function buildInitialDraft_(ss, template) {
  const draft = template.copyTo(ss).setName('Draft 1');
  draft.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(protection => protection.remove());
  resetDraftInputs_(draft, 'Draft 1');
  writeDraftRoundNumbers_(draft, 14);
  formatDraftSheet_(draft);
  setDraftValidations_(ss, draft, 8);
  draft.setTabColor(PHASE1.COLORS.green);
}

function buildMasterComparison_(sheet) {
  sheet.setHiddenGridlines(true);
  sheet.getRange('A1:I1').merge().setValue('FANTASY FOOTBALL DRAFT ANALYZER');
  sheet.getRange('A2:I2').merge().setValue(`${PHASE1.PROJECT_LABEL} | Master Comparison`);
  sheet.getRange('A4:I4').setValues([[
    'Draft Name', 'Draft Date', 'Status', 'Picks Graded', 'Overall Grade',
    'Best Selection', 'Biggest Reach', 'Best Late-Round Value', 'Draft in One Sentence'
  ]]);
  sheet.getRange('A1:I1').setBackground(PHASE1.COLORS.navy).setFontColor(PHASE1.COLORS.white)
    .setFontWeight('bold').setFontSize(16).setHorizontalAlignment('center');
  sheet.getRange('A2:I2').setBackground(PHASE1.COLORS.green).setFontColor(PHASE1.COLORS.white)
    .setFontWeight('bold').setHorizontalAlignment('center');
  styleTableHeader_(sheet.getRange('A4:I4'));
  sheet.getRange('B5:B104').setNumberFormat('yyyy-mm-dd');
  sheet.getRange('A5:I104').setVerticalAlignment('top');
  sheet.getRange('F5:I104').setWrap(true);
  sheet.getRange('C5:E104').setHorizontalAlignment('center');
  [160, 105, 105, 95, 105, 220, 220, 220, 360].forEach((width, index) => sheet.setColumnWidth(index + 1, width));
  sheet.setFrozenRows(4);
  setMasterConditionalFormatting_(sheet);
  sheet.setTabColor(PHASE1.COLORS.green);
}

function formatDraftSheet_(sheet) {
  const colors = PHASE1.COLORS;
  sheet.setHiddenGridlines(true);
  sheet.getRange('A1:H1').setBackground(colors.navy).setFontColor(colors.white)
    .setFontWeight('bold').setFontSize(16).setHorizontalAlignment('center');
  sheet.getRange('A2:H2').setBackground(colors.green).setFontColor(colors.white)
    .setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRangeList(['A3', 'D3', 'F3', 'A4', 'D4', 'F4', 'A5', 'D5', 'A7', 'A8', 'A9', 'A11', 'A13', 'J3', 'J4'])
    .setBackground(colors.lightGray).setFontWeight('bold');
  sheet.getRangeList(['B3:C3', 'E3', 'G3', 'B4', 'B11:H11', 'B13:H15', 'K3', 'K4:L5', 'B19:E43'])
    .setBackground(colors.input);
  sheet.getRangeList(['J19:L43', 'K3', 'K4:L5']).setBackground(colors.editor);
  sheet.getRangeList(['G4', 'B5', 'E5', 'B7:H9', 'F19:H43']).setBackground(colors.white);
  styleTableHeader_(sheet.getRange('A18:L18'));
  sheet.getRangeList(['B11:H11', 'B13:H15', 'H19:H43', 'K19:L43']).setWrap(true);
  sheet.getRangeList(['A19:B43', 'D19:G43']).setHorizontalAlignment('center');
  sheet.getRange('B13:H15').setVerticalAlignment('top');
  sheet.getRange('C19:C43').setHorizontalAlignment('left');
  sheet.getRange('H19:H43').setHorizontalAlignment('left');
  [70, 95, 190, 85, 90, 90, 110, 330, 18, 105, 190, 330]
    .forEach((width, index) => sheet.setColumnWidth(index + 1, width));
  sheet.setRowHeight(1, 34);
  sheet.setRowHeight(2, 24);
  sheet.setRowHeights(19, 25, 42);
  try {
    if (sheet.getColumnGroupDepth(10) === 0) sheet.getRange(1, 10, sheet.getMaxRows(), 3).shiftColumnGroupDepth(1);
    const depth = sheet.getColumnGroupDepth(10);
    if (depth > 0) sheet.getColumnGroup(10, depth).collapse();
  } catch (error) {
    // Presentation-only grouping must not block the build.
  }
  setDraftConditionalFormatting_(sheet);
}

function setDraftValidations_(ss, sheet, numTeams) {
  sheet.getRange('G3').setDataValidation(SpreadsheetApp.newDataValidation().requireNumberBetween(1, numTeams).setAllowInvalid(false).build());
  sheet.getRange('B19:B43').setDataValidation(SpreadsheetApp.newDataValidation().requireNumberGreaterThan(0).setAllowInvalid(false).build());
  sheet.getRange('C19:C43').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInRange(ss.getSheetByName('Player Reference').getRange('A2:A501'), true)
      .setAllowInvalid(true).build()
  );
  sheet.getRange('D19:D43').setDataValidation(listValidation_(ss, 'Grade Rules', 'T2:T7', false));
  sheet.getRange('J19:J43').setDataValidation(listValidation_(ss, 'Grade Rules', 'R2:R12', false));
  sheet.getRange('K3').setDataValidation(listValidation_(ss, 'Grade Rules', 'R2:R12', false));
  sheet.getRange('K19:K43').setDataValidation(listValidation_(ss, 'Grade Rules', 'S2:S9', false));
  sheet.getRange('K4').setDataValidation(listValidation_(ss, 'Grade Rules', 'S2:S9', false));
}

function setDraftConditionalFormatting_(sheet) {
  const rules = [];
  [['A', PHASE1.COLORS.aGrade, PHASE1.COLORS.white], ['B', PHASE1.COLORS.bGrade, PHASE1.COLORS.white],
    ['C', PHASE1.COLORS.cGrade, PHASE1.COLORS.darkText], ['D', PHASE1.COLORS.dGrade, PHASE1.COLORS.darkText],
    ['F', PHASE1.COLORS.fGrade, PHASE1.COLORS.white]].forEach(([letter, background, font]) => {
    rules.push(textStartsRule_(letter, background, font, [sheet.getRange('B5')]));
    rules.push(textStartsRule_(letter, background, font, [sheet.getRange('F19:F43')]));
  });
  const statusRanges = [sheet.getRange('G4'), sheet.getRange('G19:G43')];
  rules.push(statusRule_('Complete', PHASE1.COLORS.complete, statusRanges));
  rules.push(statusRule_('In Progress', PHASE1.COLORS.progress, statusRanges));
  rules.push(statusRule_('Missing Pick', PHASE1.COLORS.missing, statusRanges));
  sheet.setConditionalFormatRules(rules);
}

function setMasterConditionalFormatting_(sheet) {
  const gradeRange = [sheet.getRange('E5:E104')];
  const statusRange = [sheet.getRange('C5:C104')];
  const rules = [
    textStartsRule_('A', PHASE1.COLORS.aGrade, PHASE1.COLORS.white, gradeRange),
    textStartsRule_('B', PHASE1.COLORS.bGrade, PHASE1.COLORS.white, gradeRange),
    textStartsRule_('C', PHASE1.COLORS.cGrade, PHASE1.COLORS.darkText, gradeRange),
    textStartsRule_('D', PHASE1.COLORS.dGrade, PHASE1.COLORS.darkText, gradeRange),
    textStartsRule_('F', PHASE1.COLORS.fGrade, PHASE1.COLORS.white, gradeRange),
    statusRule_('Complete', PHASE1.COLORS.complete, statusRange),
    statusRule_('In Progress', PHASE1.COLORS.progress, statusRange),
    statusRule_('Missing Pick', PHASE1.COLORS.missing, statusRange)
  ];
  sheet.setConditionalFormatRules(rules);
}

function applyWorkbookProtections_(ss) {
  protectSheetWithInputs_(ss.getSheetByName('Settings'), ['B2:B13'], 'Settings structure and code-owned values');
  protectSheetWithInputs_(ss.getSheetByName('Source Data'), ['A2:N1001'], 'Source inputs; Comparable is code-owned');
  protectSheetWithInputs_(ss.getSheetByName('Player Reference'), ['A2:C501', 'M2:M501'], 'Reference inputs; calculated fields are code-owned');
  protectSheetWithInputs_(ss.getSheetByName('Draft Template'), draftInputRanges_(), 'Draft Template structure');
  ss.getSheets().filter(sheet => /^Draft ([1-9]\d*)$/.test(sheet.getName()))
    .forEach(sheet => protectSheetWithInputs_(sheet, draftInputRanges_(), `${sheet.getName()} code-owned outputs`));
  ['Master Comparison', 'Grade Rules', 'Drafts', 'All Picks'].forEach(name => {
    protectSheetWithInputs_(ss.getSheetByName(name), [], `${name} code-owned sheet`);
  });
}

function draftInputRanges_() {
  return ['B3:C3', 'E3', 'G3', 'B4', 'B11:H11', 'B13:H15', 'K3', 'K4:L5', 'B19:E43', 'J19:L43'];
}

function protectSheetWithInputs_(sheet, inputRanges, description) {
  sheet.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(protection => protection.remove());
  const protection = sheet.protect().setDescription(description);
  const currentEmail = Session.getEffectiveUser().getEmail();
  if (currentEmail) protection.addEditor(currentEmail);
  if (protection.canDomainEdit()) protection.setDomainEdit(false);
  protection.setUnprotectedRanges(inputRanges.map(a1 => sheet.getRange(a1)));
}

function createNextDraft() {
  const ss = SpreadsheetApp.getActive();
  const ui = SpreadsheetApp.getUi();
  try {
    const settings = readSettings_(ss);
    const template = requireSheet_(ss, 'Draft Template');
    const draftNumbers = ss.getSheets().map(sheet => sheet.getName().match(/^Draft ([1-9]\d*)$/))
      .filter(Boolean).map(match => Number(match[1]));
    const nextNumber = draftNumbers.length ? Math.max(...draftNumbers) + 1 : 1;
    if (nextNumber > PHASE1.MAX_DRAFTS) throw new Error(`Phase 1 supports up to ${PHASE1.MAX_DRAFTS} draft tabs.`);
    const name = `Draft ${nextNumber}`;
    const draft = template.copyTo(ss).setName(name);
    draft.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(protection => protection.remove());
    resetDraftInputs_(draft, name);
    writeDraftRoundNumbers_(draft, settings.numRounds);
    formatDraftSheet_(draft);
    setDraftValidations_(ss, draft, settings.numTeams);
    protectSheetWithInputs_(draft, draftInputRanges_(), `${name} code-owned outputs`);
    draft.setTabColor(PHASE1.COLORS.green);
    orderManagedSheets_(ss);
    refreshAnalyzerCore_(ss);
    ss.setActiveSheet(draft);
    ui.alert('Draft created', `${name} is ready for entry.`, ui.ButtonSet.OK);
  } catch (error) {
    ui.alert('Could not create draft', error.message, ui.ButtonSet.OK);
  }
}

function resetDraftInputs_(sheet, name) {
  sheet.getRange('B3').setValue(name);
  sheet.getRange('E3').clearContent();
  sheet.getRange('G3').clearContent();
  sheet.getRange('B4').setValue(false);
  sheet.getRangeList([
    'E4', 'G4', 'B5', 'E5', 'B7:H9', 'B11:H11', 'B13:H15',
    'K3', 'K4:L5', 'B19:H43', 'J19:L43'
  ]).clearContent();
}

function refreshAnalyzer() {
  const ui = SpreadsheetApp.getUi();
  try {
    const result = refreshAnalyzerCore_(SpreadsheetApp.getActive());
    ui.alert('Refresh complete', result.message, ui.ButtonSet.OK);
  } catch (error) {
    ui.alert('Refresh failed', error.message, ui.ButtonSet.OK);
  }
}

function refreshAnalyzerCore_(ss) {
  const settings = readSettings_(ss);
  const rules = readGradeRules_(ss);
  const draftInputs = collectDraftInputs_(ss, settings);
  const unmatched = synchronizePlayerReference_(ss, draftInputs);
  const sourceRecords = calculateSourceComparability_(ss, settings);
  const playerMap = calculatePlayerReference_(ss, sourceRecords);
  const pickRecords = calculateAllPicks_(draftInputs, playerMap, settings, rules);
  const draftRecords = calculateDraftSummaries_(draftInputs, pickRecords, settings, rules);
  writeAllPicks_(ss, pickRecords);
  writeDrafts_(ss, draftRecords);
  writeDraftOutputs_(draftInputs, pickRecords, draftRecords, settings);
  writeMasterComparison_(ss, draftRecords, settings);
  reapplyDynamicValidations_(ss, settings);
  applyDisplayCloseout_(ss);
  SpreadsheetApp.flush();
  const ignored = draftInputs.ignored.length ? `\nIgnored invalid draft tabs: ${draftInputs.ignored.join(', ')}` : '';
  const warnings = draftInputs.warnings.length ? `\nWarnings:\n- ${draftInputs.warnings.join('\n- ')}` : '';
  const missing = unmatched.length
    ? `\nNot in Player Reference (research or correct the spelling): ${unmatched.join(', ')}`
    : '';
  return {
    message: `${draftInputs.drafts.length} draft tab(s) and ${pickRecords.length} pick row(s) refreshed by Apps Script.${ignored}${warnings}${missing}`,
    drafts: draftInputs.drafts.length,
    picks: pickRecords.length
  };
}

/** Keeps version and Grade Rules display formatting current on every refresh. */
function applyDisplayCloseout_(ss) {
  requireSheet_(ss, 'Settings').getRange('B17').setValue(PHASE1.VERSION);
  const rulesSheet = requireSheet_(ss, 'Grade Rules');
  rulesSheet.getRange('N2').setNumberFormat('0.0');
  rulesSheet.getRange('N3:N4').setNumberFormat('0');
}

/**
 * D1 — Reads the five Grade Rules tables. This is the ONLY place thresholds enter the engine.
 * Layout (written by buildGradeRules_): A2:B12 bands, E2:F12 index, H2:I12 overall, K2:L4 weights, N2:N4 thresholds.
 */
function readGradeRules_(ss) {
  const sheet = requireSheet_(ss, 'Grade Rules');
  const fail = message => { throw new Error(`Grade Rules: ${message}`); };

  // Bands: boundary + grade. Positive boundary => inclusive (>=). Non-positive => exclusive (>). Blank boundary => floor grade.
  const bandRows = sheet.getRange('A2:B12').getValues();
  const bands = bandRows.map((row, i) => {
    const grade = text_(row[1]);
    if (!grade) fail(`band row ${i + 2} has no grade.`);
    const raw = row[0];
    if (raw === '' || raw === null) return {boundary: null, grade, inclusive: false};
    if (!isFiniteNumber_(raw)) fail(`band row ${i + 2} boundary is not a number.`);
    return {boundary: Number(raw), grade, inclusive: Number(raw) > 0};
  });
  if (bands.length !== 11) fail('expected 11 band rows.');
  if (bands[bands.length - 1].boundary !== null) fail('the last band (F) must have a blank boundary.');
  for (let i = 1; i < bands.length - 1; i += 1) {
    if (bands[i].boundary >= bands[i - 1].boundary) fail(`band boundaries must descend (row ${i + 2}).`);
  }

  // Index: grade -> number and back.
  const indexRows = sheet.getRange('E2:F12').getValues();
  const indexByGrade = {};
  const gradeByIndex = {};
  indexRows.forEach((row, i) => {
    const grade = text_(row[0]);
    if (!grade || !isFiniteNumber_(row[1])) fail(`index row ${i + 2} is incomplete.`);
    indexByGrade[grade] = Number(row[1]);
    gradeByIndex[Number(row[1])] = grade;
  });
  const grades = Object.keys(indexByGrade);
  if (grades.length !== 11) fail('expected 11 index rows.');
  bands.forEach(band => { if (!(band.grade in indexByGrade)) fail(`band grade "${band.grade}" has no index.`); });
  const maxIndex = Math.max(...Object.values(indexByGrade));
  const minIndex = Math.min(...Object.values(indexByGrade));

  // Overall conversion: ascending minimums.
  const overallRows = sheet.getRange('H2:I12').getValues()
    .filter(row => row[0] !== '' && text_(row[1]))
    .map((row, i) => {
      if (!isFiniteNumber_(row[0])) fail(`overall row ${i + 2} minimum is not a number.`);
      return {min: Number(row[0]), grade: text_(row[1])};
    });
  if (!overallRows.length) fail('overall conversion table is empty.');
  for (let i = 1; i < overallRows.length; i += 1) {
    if (overallRows[i].min <= overallRows[i - 1].min) fail('overall conversion minimums must ascend.');
  }

  // Round weights: starting round -> weight, ascending.
  const weightRows = sheet.getRange('K2:L4').getValues()
    .filter(row => row[0] !== '' && row[1] !== '')
    .map((row, i) => {
      if (!isFiniteNumber_(row[0]) || !isFiniteNumber_(row[1])) fail(`weight row ${i + 2} is not numeric.`);
      return {startRound: Number(row[0]), weight: Number(row[1])};
    });
  if (!weightRows.length || weightRows[0].startRound !== 1) fail('round weights must start at round 1.');

  // Thresholds.
  const thresholdValues = sheet.getRange('N2:N4').getValues().flat();
  if (!thresholdValues.every(isFiniteNumber_)) fail('N2:N4 thresholds must all be numbers.');
  const [expertThreshold, bGradeIndex, noSignificantReachIndex] = thresholdValues.map(Number);
  if (expertThreshold <= 0) fail('Expert Adjustment Threshold must be positive.');

  return {bands, indexByGrade, gradeByIndex, maxIndex, minIndex, overallRows, weightRows, expertThreshold, bGradeIndex, noSignificantReachIndex};
}

function readSettings_(ss) {
  const values = requireSheet_(ss, 'Settings').getRange('B2:B13').getValues().flat();
  const settings = {
    leagueName: text_(values[0]), season: Number(values[1]), numTeams: Number(values[2]),
    numRounds: Number(values[3]), receptionFormat: text_(values[4]), qbFormat: text_(values[5]),
    passingTdPoints: Number(values[6]), draftType: text_(values[7]), startingRoster: text_(values[8]),
    benchSize: Number(values[9]), irSlots: Number(values[10]), lateRoundThreshold: Number(values[11])
  };
  if (!Number.isInteger(settings.lateRoundThreshold) || settings.lateRoundThreshold < 1) throw new Error('Late-Round Threshold must be a positive integer.');
  if (!Number.isInteger(settings.season) || settings.season < 2000 || settings.season > 2100) throw new Error('Season must be a four-digit year.');
  if (!Number.isInteger(settings.numTeams) || settings.numTeams < 2) throw new Error('Number of Teams must be an integer of 2 or more.');
  if (!Number.isInteger(settings.numRounds) || settings.numRounds < 1 || settings.numRounds > PHASE1.MAX_ROUNDS) {
    throw new Error(`Number of Rounds must be an integer from 1 through ${PHASE1.MAX_ROUNDS}.`);
  }
  if (settings.draftType !== 'Snake') throw new Error('Phase 1 supports Snake drafts only.');
  return settings;
}

function collectDraftInputs_(ss, settings) {
  const drafts = [];
  const ignored = [];
  const warnings = [];
  ss.getSheets().forEach(sheet => {
    const name = sheet.getName();
    if (name === 'Draft Template' || PHASE1.SUPPORT_SHEETS.includes(name)) return;
    const match = name.match(/^Draft ([1-9]\d*)$/);
    if (!match) {
      if (name.startsWith('Draft')) ignored.push(name);
      return;
    }
    if (sheet.getRange('A18').getDisplayValue().trim() !== 'Round') {
      ignored.push(`${name} (structure not recognized)`);
      return;
    }
    const number = Number(match[1]);
    const slotRaw = sheet.getRange('G3').getValue();
    let slot = slotRaw === '' ? '' : Number(slotRaw);
    if (slot !== '' && (!Number.isInteger(slot) || slot < 1 || slot > settings.numTeams)) {
      warnings.push(`${name}: Draft Slot must be an integer from 1 through ${settings.numTeams}; treated as blank.`);
      slot = '';
    }
    writeDraftRoundNumbers_(sheet, settings.numRounds);
    drafts.push({
      number, id: `D${number}`, sheet, tabName: name,
      draftName: text_(sheet.getRange('B3').getValue()) || name,
      draftDate: sheet.getRange('E3').getValue(), slot,
      finished: sheet.getRange('B4').isChecked() === true,
      overallOverride: text_(sheet.getRange('K3').getValue()),
      overallReason: text_(sheet.getRange('K4').getValue()),
      oneSentence: text_(sheet.getRange('B11').getValue()),
      verdict: text_(sheet.getRange('B13').getValue()),
      rawRows: sheet.getRange(PHASE1.FIRST_PICK_ROW, 1, settings.numRounds, 12).getValues()
    });
  });
  drafts.sort((a, b) => a.number - b.number);
  if (drafts.length > PHASE1.MAX_DRAFTS) throw new Error(`Phase 1 supports ${PHASE1.MAX_DRAFTS} draft tabs.`);
  if (drafts.length * settings.numRounds > PHASE1.MAX_PICK_ROWS) throw new Error(`Phase 1 supports ${PHASE1.MAX_PICK_ROWS} consolidated pick rows.`);
  return {drafts, ignored, warnings};
}

function synchronizePlayerReference_(ss, draftInputs) {
  const sheet = requireSheet_(ss, 'Player Reference');
  const existing = sheet.getRange(2, 1, PHASE1.MAX_PLAYER_ROWS, 13).getValues();
  const order = [];
  const records = new Map();
  existing.forEach(row => {
    const name = text_(row[0]);
    if (!name || records.has(name)) return;
    order.push(name);
    records.set(name, {name, position: text_(row[1]), team: text_(row[2]), notes: text_(row[12])});
  });
  const addFromSource = nameRaw => {
    const name = text_(nameRaw);
    if (!name || records.has(name)) return;
    if (records.size >= PHASE1.MAX_PLAYER_ROWS) throw new Error(`Player Reference exceeds ${PHASE1.MAX_PLAYER_ROWS} players.`);
    order.push(name);
    records.set(name, {name, position: '', team: '', notes: ''});
  };
  // Source Data names are deliberate entries: they may create a reference row.
  requireSheet_(ss, 'Source Data').getRange(2, 1, PHASE1.MAX_SOURCE_ROWS, 1).getValues().flat().forEach(addFromSource);

  // D3 — Draft-tab names NEVER create a row (a typo must surface, not become a permanent player).
  // They may fill a blank Position / NFL Team on a row that already exists.
  const unmatched = new Set();
  draftInputs.drafts.forEach(draft => draft.rawRows.forEach(row => {
    const name = text_(row[2]);
    if (!name) return;
    if (!records.has(name)) { unmatched.add(name); return; }
    const item = records.get(name);
    if (!item.position && text_(row[3])) item.position = text_(row[3]);
    if (!item.team && text_(row[4])) item.team = text_(row[4]);
  }));

  const output = order.map(name => {
    const item = records.get(name);
    return [item.name, item.position, item.team, '', '', '', '', '', '', '', '', '', item.notes];
  });
  sheet.getRange(2, 1, PHASE1.MAX_PLAYER_ROWS, 13).clearContent();
  if (output.length) sheet.getRange(2, 1, output.length, 13).setValues(output);
  return Array.from(unmatched).sort();
}

function calculateSourceComparability_(ss, settings) {
  const sheet = requireSheet_(ss, 'Source Data');
  const rows = sheet.getRange(2, 1, PHASE1.MAX_SOURCE_ROWS, 14).getValues();
  const duplicateCounts = new Map();
  rows.forEach(row => {
    if (!text_(row[0]) || text_(row[12]) !== 'Covered') return;
    const key = sourceKey_(row);
    duplicateCounts.set(key, (duplicateCounts.get(key) || 0) + 1);
  });
  const backgrounds = [];
  const records = rows.map((row, index) => {
    const player = text_(row[0]);
    const metricType = text_(row[2]);
    const comparable = Boolean(player) && isFiniteNumber_(row[4]) && text_(row[12]) === 'Covered' &&
      Number(row[5]) === settings.season &&
      [settings.receptionFormat, 'Not Format-Specific'].includes(text_(row[6])) &&
      [settings.qbFormat, 'Not Format-Specific'].includes(text_(row[7])) &&
      (metricType !== 'Market ADP' || (
        Number(row[8]) === settings.numTeams &&
        [settings.draftType, 'Not Format-Specific'].includes(text_(row[9]))
      ));
    const duplicate = player && text_(row[12]) === 'Covered' && duplicateCounts.get(sourceKey_(row)) > 1;
    backgrounds.push(Array(14).fill(duplicate ? PHASE1.COLORS.duplicate : PHASE1.COLORS.input));
    return {
      row: index + 2, player, source: text_(row[1]), metricType,
      value: isFiniteNumber_(row[4]) ? Number(row[4]) : '', reviewDate: row[11], comparable
    };
  });
  sheet.getRange(2, 1, PHASE1.MAX_SOURCE_ROWS, 14).setBackgrounds(backgrounds);
  sheet.getRange(2, 15, PHASE1.MAX_SOURCE_ROWS, 1).setValues(records.map(record => [record.player ? record.comparable : '']));
  return records;
}

function calculatePlayerReference_(ss, sourceRecords) {
  const sheet = requireSheet_(ss, 'Player Reference');
  const rows = sheet.getRange(2, 1, PHASE1.MAX_PLAYER_ROWS, 13).getValues();
  const byPlayer = new Map();
  sourceRecords.forEach(record => {
    if (!record.player) return;
    if (!byPlayer.has(record.player)) byPlayer.set(record.player, []);
    byPlayer.get(record.player).push(record);
  });
  const playerMap = new Map();
  const calculated = rows.map(row => {
    const name = text_(row[0]);
    if (!name) return ['', '', '', '', '', '', '', '', ''];
    const sourceRows = byPlayer.get(name) || [];
    const comparable = sourceRows.filter(record => record.comparable && isFiniteNumber_(record.value));
    const marketValues = comparable.filter(record => record.metricType === 'Market ADP').map(record => record.value);
    const rankFor = source => median_(comparable.filter(record => record.source === source && record.metricType === 'Expert Rank').map(record => record.value));
    const espn = rankFor('ESPN');
    const cbs = rankFor('CBS Sports');
    const roto = rankFor('RotoBaller');
    const houseValues = [espn, cbs, roto].filter(isFiniteNumber_);
    const metaValues = comparable.filter(record => record.source === 'FantasyPros ECR' && record.metricType === 'Expert Consensus Rank').map(record => record.value);
    const dates = sourceRows.map(record => record.reviewDate).filter(isValidDate_);
    const record = {
      name, position: text_(row[1]), team: text_(row[2]), marketAdp: median_(marketValues),
      marketCount: marketValues.length, espn, cbs, roto, houseCount: houseValues.length,
      houseConsensus: houseValues.length >= 2 ? median_(houseValues) : '',
      metaConsensus: median_(metaValues), lastReviewed: dates.length ? new Date(Math.max(...dates.map(date => date.getTime()))) : ''
    };
    playerMap.set(name, record);
    return [record.marketAdp, record.marketCount, espn, cbs, roto, record.houseCount,
      record.houseConsensus, record.metaConsensus, record.lastReviewed];
  });
  sheet.getRange(2, 4, PHASE1.MAX_PLAYER_ROWS, 9).setValues(calculated);
  return playerMap;
}

function calculateAllPicks_(draftInputs, playerMap, settings, rules) {
  const results = [];
  draftInputs.drafts.forEach(draft => {
    draft.rawRows.forEach((row, index) => {
      const round = index + 1;
      const player = text_(row[2]);
      const position = text_(row[3]);
      const enteredPick = isFiniteNumber_(row[1]) ? Number(row[1]) : '';
      const effectivePick = enteredPick !== '' ? enteredPick : snakeOverallPick_(round, draft.slot, settings.numTeams);
      const ref = playerMap.get(player) || {};
      const marketAdp = valueOrBlank_(ref.marketAdp);
      const marketCount = Number(ref.marketCount) || 0;
      const marketSufficiency = player ? (marketAdp !== '' && marketCount >= 1 ? 'Sufficient' : 'None') : '';
      const marketDifference = effectivePick !== '' && marketAdp !== '' ? (effectivePick - marketAdp) / settings.numTeams : '';
      const marketBaseGrade = marketDifference !== '' ? marketGrade_(marketDifference, rules) : '';
      const houseConsensus = valueOrBlank_(ref.houseConsensus);
      const expertDifference = houseConsensus !== '' && marketAdp !== '' ? (houseConsensus - marketAdp) / settings.numTeams : '';
      const isSpecialTeam = ['K', 'DST', 'D/ST'].includes(position.toUpperCase());
      let expertAdjustment = 0;
      if (player && marketBaseGrade && !isSpecialTeam && Number(ref.houseCount) >= 2 && expertDifference !== '') {
        if (expertDifference <= -rules.expertThreshold) expertAdjustment = 1;
        else if (expertDifference >= rules.expertThreshold) expertAdjustment = -1;
      }
      const calculatedGrade = marketBaseGrade ? adjustedGrade_(marketBaseGrade, expertAdjustment, rules) : '';
      const overrideGrade = text_(row[9]);
      const overrideReason = text_(row[10]);
      const overrideValid = !overrideGrade || Boolean(overrideReason);
      const finalGrade = player ? (overrideGrade ? (overrideReason ? overrideGrade : '') : calculatedGrade) : '';
      const finalIndex = finalGrade && finalGrade in rules.indexByGrade ? rules.indexByGrade[finalGrade] : '';
      const laterHasPlayer = draft.rawRows.slice(index + 1).some(later => Boolean(text_(later[2])));
      const status = !player
        ? (draft.finished || laterHasPlayer ? 'Missing Pick' : 'In Progress')
        : (finalIndex !== '' && overrideValid ? 'Complete' : 'In Progress');
      // Floor grades = the two lowest indices in the rules table (D and F under the approved scale).
      const floorIndices = Object.values(rules.indexByGrade).sort((a, b) => a - b).slice(0, 2);
      const lowAdjusted = marketBaseGrade && calculatedGrade &&
        floorIndices.includes(rules.indexByGrade[marketBaseGrade]) &&
        rules.indexByGrade[calculatedGrade] > rules.indexByGrade[marketBaseGrade] ? 'Review' : '';
      results.push({
        key: `${draft.id}|${round}`, draftId: draft.id, round, enteredPick, player, position,
        team: text_(row[4]), draftSlot: draft.slot, draftFinished: draft.finished,
        overrideGrade, overrideReason, review: text_(row[11]), effectivePick, marketAdp,
        marketCount, marketSufficiency, espn: valueOrBlank_(ref.espn), cbs: valueOrBlank_(ref.cbs),
        roto: valueOrBlank_(ref.roto), houseCount: Number(ref.houseCount) || 0,
        houseConsensus, metaConsensus: valueOrBlank_(ref.metaConsensus), marketDifference,
        marketBaseGrade, expertDifference, expertAdjustment, calculatedGrade, overrideValid,
        finalGrade, finalIndex, roundWeight: roundWeight_(round, rules), status, lowAdjusted
      });
    });
  });
  return results;
}

function calculateDraftSummaries_(draftInputs, pickRecords, settings, rules) {
  return draftInputs.drafts.map(draft => {
    const picks = pickRecords.filter(pick => pick.draftId === draft.id);
    const graded = picks.filter(pick => isFiniteNumber_(pick.finalIndex));
    const weightTotal = graded.reduce((sum, pick) => sum + pick.roundWeight, 0);
    const weightedIndex = graded.length && weightTotal
      ? graded.reduce((sum, pick) => sum + pick.finalIndex * pick.roundWeight, 0) / weightTotal : '';
    const flatIndex = graded.length ? graded.reduce((sum, pick) => sum + pick.finalIndex, 0) / graded.length : '';
    const calculatedGrade = weightedIndex !== '' ? overallGrade_(weightedIndex, rules) : '';
    const flatGrade = flatIndex !== '' ? overallGrade_(flatIndex, rules) : '';
    const overallOverrideValid = !draft.overallOverride || Boolean(draft.overallReason);
    const finalOverallGrade = draft.overallOverride
      ? (draft.overallReason ? draft.overallOverride : '') : calculatedGrade;
    const allComplete = picks.length === settings.numRounds && picks.every(pick => pick.status === 'Complete');
    // D4 — Spec v2 §7: draft status is Complete or In Progress. Missing Pick is a pick-level status.
    const status = draft.finished && allComplete && overallOverrideValid && finalOverallGrade ? 'Complete' : 'In Progress';
    return {
      draftId: draft.id, tabName: draft.tabName, draftName: draft.draftName,
      draftDate: draft.draftDate, slot: draft.slot, finished: draft.finished,
      picksEntered: picks.filter(pick => pick.player).length, picksGraded: graded.length,
      weightedIndex, calculatedGrade, flatIndex, flatGrade,
      overallOverride: draft.overallOverride, overallReason: draft.overallReason,
      finalOverallGrade, status, bestSelection: bestSelection_(graded),
      biggestReach: biggestReach_(graded, rules), lateValue: lateValue_(graded, settings.lateRoundThreshold, rules),
      oneSentence: draft.oneSentence, verdict: draft.verdict, overallOverrideValid
    };
  });
}

function writeAllPicks_(ss, records) {
  const sheet = requireSheet_(ss, 'All Picks');
  sheet.getRange(2, 1, PHASE1.MAX_PICK_ROWS, 33).clearContent();
  if (!records.length) return;
  const values = records.map(pick => [
    pick.key, pick.draftId, pick.round, pick.enteredPick, pick.player, pick.position,
    pick.team, pick.draftSlot, pick.draftFinished, pick.overrideGrade, pick.overrideReason,
    pick.review, pick.effectivePick, pick.marketAdp, pick.marketCount, pick.marketSufficiency,
    pick.espn, pick.cbs, pick.roto, pick.houseCount, pick.houseConsensus, pick.metaConsensus,
    pick.marketDifference, pick.marketBaseGrade, pick.expertDifference, pick.expertAdjustment,
    pick.calculatedGrade, pick.overrideValid, pick.finalGrade, pick.finalIndex,
    pick.roundWeight, pick.status, pick.lowAdjusted
  ]);
  sheet.getRange(2, 1, values.length, 33).setValues(values);
}

function writeDrafts_(ss, records) {
  const sheet = requireSheet_(ss, 'Drafts');
  sheet.getRange(2, 1, PHASE1.MAX_DRAFTS, 22).clearContent();
  if (!records.length) return;
  sheet.getRange(2, 1, records.length, 22).setValues(records.map(draft => [
    draft.draftId, draft.tabName, draft.draftName, draft.draftDate, draft.slot, draft.finished,
    draft.picksEntered, draft.picksGraded, draft.weightedIndex, draft.calculatedGrade,
    draft.flatIndex, draft.flatGrade, draft.overallOverride, draft.overallReason,
    draft.finalOverallGrade, draft.status, draft.bestSelection, draft.biggestReach,
    draft.lateValue, draft.oneSentence, draft.verdict, draft.overallOverrideValid
  ]));
}

function writeDraftOutputs_(draftInputs, pickRecords, draftRecords, settings) {
  const summaries = new Map(draftRecords.map(record => [record.draftId, record]));
  draftInputs.drafts.forEach(draft => {
    const summary = summaries.get(draft.id);
    const picks = pickRecords.filter(pick => pick.draftId === draft.id);
    writeDraftRoundNumbers_(draft.sheet, settings.numRounds);
    draft.sheet.getRange('E4').setValue(draft.id);
    draft.sheet.getRange('G4').setValue(summary.status);
    draft.sheet.getRange('B5').setValue(summary.finalOverallGrade);
    draft.sheet.getRange('E5').setValue(`${summary.picksGraded}/${settings.numRounds}`);
    draft.sheet.getRange('B7').setValue(summary.bestSelection);
    draft.sheet.getRange('B8').setValue(summary.biggestReach);
    draft.sheet.getRange('B9').setValue(summary.lateValue);
    draft.sheet.getRange('F19:H43').clearContent();
    if (picks.length) draft.sheet.getRange(PHASE1.FIRST_PICK_ROW, 6, picks.length, 3)
      .setValues(picks.map(pick => [pick.finalGrade, pick.status, pick.review]));
  });
}

function writeMasterComparison_(ss, records, settings) {
  const sheet = requireSheet_(ss, 'Master Comparison');
  sheet.getRange('A5:I104').clearContent();
  if (!records.length) return;
  sheet.getRange(5, 1, records.length, 9).setValues(records.map(draft => [
    draft.draftName, draft.draftDate, draft.status, `${draft.picksGraded}/${settings.numRounds}`,
    draft.finalOverallGrade, draft.bestSelection, draft.biggestReach, draft.lateValue, draft.oneSentence
  ]));
}

function reapplyDynamicValidations_(ss, settings) {
  applySettingsValidations_(ss, requireSheet_(ss, 'Settings'));
  setSourceDataValidations_(ss, requireSheet_(ss, 'Source Data'));
  requireSheet_(ss, 'Player Reference').getRange('B2:B501')
    .setDataValidation(listValidation_(ss, 'Grade Rules', 'T2:T7', false));
  ss.getSheets().filter(sheet => sheet.getName() === 'Draft Template' || /^Draft ([1-9]\d*)$/.test(sheet.getName()))
    .forEach(sheet => setDraftValidations_(ss, sheet, settings.numTeams));
}

function applySettingsValidations_(ss, sheet) {
  sheet.getRange('B3').setDataValidation(SpreadsheetApp.newDataValidation().requireNumberBetween(2000, 2100).setAllowInvalid(false).build());
  sheet.getRange('B4').setDataValidation(SpreadsheetApp.newDataValidation().requireNumberGreaterThan(1).setAllowInvalid(false).build());
  sheet.getRange('B5').setDataValidation(SpreadsheetApp.newDataValidation().requireNumberBetween(1, PHASE1.MAX_ROUNDS).setAllowInvalid(false).build());
  ['B8', 'B11', 'B13'].forEach(a1 => {
    sheet.getRange(a1).setDataValidation(SpreadsheetApp.newDataValidation().requireNumberGreaterThan(0).setAllowInvalid(false).build());
  });
  sheet.getRange('B12').setDataValidation(SpreadsheetApp.newDataValidation().requireNumberGreaterThanOrEqualTo(0).setAllowInvalid(false).build());
  sheet.getRange('B6').setDataValidation(listValidation_(ss, 'Grade Rules', 'W2:W5', false));
  sheet.getRange('B7').setDataValidation(listValidation_(ss, 'Grade Rules', 'X2:X5', false));
  sheet.getRange('B9').setDataValidation(listValidation_(ss, 'Grade Rules', 'Z2:Z2', false));
}

function bestSelection_(graded) {
  if (!graded.length) return '';
  const sorted = graded.slice().sort((a, b) =>
    b.finalIndex - a.finalIndex || Number(b.marketDifference !== '') - Number(a.marketDifference !== '') ||
    numericForSort_(b.marketDifference, -Infinity) - numericForSort_(a.marketDifference, -Infinity) || a.round - b.round
  );
  return pickLabel_(sorted[0]);
}

function biggestReach_(graded, rules) {
  if (!graded.length) return '';
  const sorted = graded.slice().sort((a, b) =>
    a.finalIndex - b.finalIndex || Number(b.marketDifference !== '') - Number(a.marketDifference !== '') ||
    numericForSort_(a.marketDifference, Infinity) - numericForSort_(b.marketDifference, Infinity) || a.round - b.round
  );
  return sorted[0].finalIndex >= rules.noSignificantReachIndex ? 'No Significant Reach' : pickLabel_(sorted[0]);
}

function lateValue_(graded, threshold, rules) {
  if (!graded.length) return '';
  const eligible = graded.filter(pick => pick.round >= threshold && pick.marketDifference !== '' && pick.finalIndex > rules.bGradeIndex);
  if (!eligible.length) return 'None';
  eligible.sort((a, b) => b.finalIndex - a.finalIndex || b.marketDifference - a.marketDifference || a.round - b.round);
  return pickLabel_(eligible[0]);
}

function pickLabel_(pick) {
  return pick ? `${pick.player} (R${pick.round}, ${pick.finalGrade})` : '';
}

/**
 * Market base grade from the Grade Rules bands. A positive boundary is inclusive (>=), a non-positive
 * boundary is exclusive (>), and the blank-boundary row is the floor. This reproduces Packet v1.1 §5.1
 * and every edge in acceptance test 15 (-0.50 = B-, -1.00 = C+, -2.00 = C-, -4.00 = F).
 */
function marketGrade_(difference, rules) {
  for (const band of rules.bands) {
    if (band.boundary === null) return band.grade;
    if (band.inclusive ? difference >= band.boundary : difference > band.boundary) return band.grade;
  }
  return rules.bands[rules.bands.length - 1].grade;
}

function adjustedGrade_(grade, adjustment, rules) {
  if (!(grade in rules.indexByGrade)) return '';
  const index = Math.max(rules.minIndex, Math.min(rules.maxIndex, rules.indexByGrade[grade] + adjustment));
  return rules.gradeByIndex[index] || '';
}

/** Overall letter from the ascending minimum table; a midpoint tie moves to the higher grade by construction. */
function overallGrade_(index, rules) {
  let grade = rules.overallRows[0].grade;
  rules.overallRows.forEach(row => { if (index >= row.min) grade = row.grade; });
  return grade;
}

function roundWeight_(round, rules) {
  let weight = rules.weightRows[0].weight;
  rules.weightRows.forEach(row => { if (round >= row.startRound) weight = row.weight; });
  return weight;
}

function snakeOverallPick_(round, slot, numTeams) {
  if (!Number.isInteger(slot)) return '';
  return round % 2 === 0 ? numTeams * round - slot + 1 : numTeams * (round - 1) + slot;
}

function median_(values) {
  const nums = values.filter(isFiniteNumber_).map(Number).sort((a, b) => a - b);
  if (!nums.length) return '';
  const middle = Math.floor(nums.length / 2);
  return nums.length % 2 ? nums[middle] : (nums[middle - 1] + nums[middle]) / 2;
}

function sourceKey_(row) {
  return [row[0], row[1], row[2], row[5], row[6], row[7], row[8], row[9], row[12]].map(text_).join('|');
}

function writeDraftRoundNumbers_(sheet, numRounds) {
  const values = Array.from({length: PHASE1.MAX_ROUNDS}, (_, index) => [index < numRounds ? index + 1 : '']);
  sheet.getRange(PHASE1.FIRST_PICK_ROW, 1, PHASE1.MAX_ROUNDS, 1).setValues(values);
}

function validatePhase1Workbook() {
  const report = validatePhase1Workbook_(SpreadsheetApp.getActive());
  const ui = SpreadsheetApp.getUi();
  if (report.failures.length) ui.alert('Phase 1 validation failed', report.failures.join('\n'), ui.ButtonSet.OK);
  else ui.alert('Phase 1 validation passed', `${report.checks} checks passed, including the zero-cell-formula rule. Calibration testing is still required.`, ui.ButtonSet.OK);
}

function validatePhase1Workbook_(ss) {
  const failures = [];
  let checks = 0;
  const expect = (condition, message) => { checks += 1; if (!condition) failures.push(`• ${message}`); };
  const required = ['Master Comparison', 'Settings', 'Draft Template', 'Drafts', 'All Picks', 'Source Data', 'Player Reference', 'Grade Rules'];
  required.forEach(name => expect(Boolean(ss.getSheetByName(name)), `Missing sheet: ${name}`));
  const draftTabs = ss.getSheets().map(sheet => sheet.getName()).filter(name => /^Draft ([1-9]\d*)$/.test(name));
  expect(draftTabs.length > 0, 'No draft tab exists. Use Create Next Draft.');
  if (failures.length) return {checks, failures};
  ss.getSheets().forEach(sheet => {
    const hasFormula = sheet.getDataRange().getFormulas().some(row => row.some(Boolean));
    expect(!hasFormula, `${sheet.getName()} contains a spreadsheet-cell formula. All calculations must remain in Apps Script.`);
  });
  try { readGradeRules_(ss); checks += 1; } catch (error) { checks += 1; failures.push(`• ${error.message}`); }
  expect(ss.getSheetByName('All Picks').getRange('AC1').getDisplayValue() === 'Final Grade', 'All Picks AC must be Final Grade.');
  expect(ss.getSheetByName('All Picks').getRange('AF1').getDisplayValue() === 'Status', 'All Picks AF must be Status.');
  expect(ss.getSheetByName('Drafts').getRange('O1').getDisplayValue() === 'Final Overall Grade', 'Drafts O must be Final Overall Grade.');
  const banned = /\b(GPA|Calculated Score|Weighted Score|Market ADP|ESPN Rank|CBS Rank|RotoBaller Rank)\b/i;
  ['Master Comparison', 'Draft Template', ...draftTabs].forEach(name => {
    const values = ss.getSheetByName(name).getDataRange().getDisplayValues().flat().join(' | ');
    expect(!banned.test(values), `${name} exposes a prohibited score or source-specific grading label.`);
  });
  return {checks, failures};
}

function showPhase1SupportTabs() {
  const ss = SpreadsheetApp.getActive();
  PHASE1.SUPPORT_SHEETS.forEach(name => requireSheet_(ss, name).showSheet());
  if (typeof showPhase2SupportTabs_ === 'function') showPhase2SupportTabs_(ss);
}

function hidePhase1SupportTabs() {
  const ss = SpreadsheetApp.getActive();
  const report = validatePhase1Workbook_(ss);
  if (report.failures.length) {
    SpreadsheetApp.getUi().alert('Cannot hide support tabs', report.failures.join('\n'), SpreadsheetApp.getUi().ButtonSet.OK);
    return;
  }
  PHASE1.SUPPORT_SHEETS.forEach(name => requireSheet_(ss, name).hideSheet());
  if (typeof hidePhase2SupportTabs_ === 'function') hidePhase2SupportTabs_(ss);
}

function orderManagedSheets_(ss) {
  const drafts = ss.getSheets().map(sheet => sheet.getName()).filter(name => /^Draft ([1-9]\d*)$/.test(name))
    .sort((a, b) => Number(a.split(' ')[1]) - Number(b.split(' ')[1]));
  ['Master Comparison', ...drafts, 'Settings', 'Draft Template', 'Drafts', 'All Picks', 'Source Data', 'Player Reference', 'Grade Rules']
    .forEach((name, index) => {
      const sheet = ss.getSheetByName(name);
      if (sheet) { ss.setActiveSheet(sheet); ss.moveActiveSheet(index + 1); }
    });
  if (typeof orderPhase2SupportSheets_ === 'function') orderPhase2SupportSheets_(ss);
  const temporary = ss.getSheets().find(sheet => sheet.getName().startsWith('_PHASE1_BUILD_'));
  if (temporary && ss.getSheets().length > 1) ss.deleteSheet(temporary);
  ss.setActiveSheet(requireSheet_(ss, 'Master Comparison'));
}

function listValidation_(ss, sheetName, a1, allowInvalid) {
  return SpreadsheetApp.newDataValidation().requireValueInRange(requireSheet_(ss, sheetName).getRange(a1), true)
    .setAllowInvalid(allowInvalid).build();
}

function styleTableHeader_(range) {
  range.setBackground(PHASE1.COLORS.navy).setFontColor(PHASE1.COLORS.white)
    .setFontWeight('bold').setHorizontalAlignment('center').setVerticalAlignment('middle').setWrap(true);
}

function setSupportColumnWidths_(sheet, widths) {
  widths.forEach((width, index) => sheet.setColumnWidth(index + 1, width));
}

function textStartsRule_(text, background, fontColor, ranges) {
  return SpreadsheetApp.newConditionalFormatRule().whenTextStartsWith(text)
    .setBackground(background).setFontColor(fontColor).setBold(true).setRanges(ranges).build();
}

function statusRule_(text, background, ranges) {
  return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(text)
    .setBackground(background).setFontColor(PHASE1.COLORS.darkText).setRanges(ranges).build();
}

function requireSheet_(ss, name) {
  const sheet = ss.getSheetByName(name);
  if (!sheet) throw new Error(`Required sheet not found: ${name}`);
  return sheet;
}

function text_(value) {
  return value === null || value === undefined ? '' : String(value).trim();
}

function isFiniteNumber_(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function valueOrBlank_(value) {
  return isFiniteNumber_(value) ? value : '';
}

function isValidDate_(value) {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

function numericForSort_(value, fallback) {
  return isFiniteNumber_(value) ? value : fallback;
}

/**
 * Fantasy Football Draft Analyzer — Phase 1 automated tests
 * Project label: Automation and Review
 *
 * Run:  node phase1_tests.js [path/to/Fantasy_Football_Draft_Analyzer_Phase1.gs]
 *
 * What this proves, without opening Google Sheets:
 *   T1  Static: the script contains no cell-formula installation method and no legacy migration/backup logic.
 *   T2  Static: the script contains no Phase 2 surface (HTTP fetch, OCR, external APIs, triggers).
 *   T3  Blank-workbook safety: assessWorkbookBlankness_ refuses populated / analyzer / draft / named-range workbooks.
 *   T4  Build↔read consistency: buildGradeRules_ writes into a stub sheet; readGradeRules_ parses it back.
 *   T5  Malformed Grade Rules abort with a message that names the table.
 *   T6  Seven approved calibration fixtures reproduce every C-1 pick grade and all 14 aggregates.
 *   T7  Twelve grading-band boundary cases (acceptance test 15).
 *   T8  Tie-break outputs (Best Selection, Biggest Reach, Best Late-Round Value) on the fixtures.
 *   T9  Support tabs are excluded before invalid Draft-tab reporting.
 *   T10 v3.0.2 closeout: version stamp, display formats, refresh placement, and empty-draft output.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const file = process.argv[2] || path.join(__dirname, 'Fantasy_Football_Draft_Analyzer_Phase1.gs');
const src = fs.readFileSync(file, 'utf8');

let failures = 0;
let checks = 0;
const ok = (cond, msg) => { checks += 1; if (!cond) { failures += 1; console.log(`  FAIL  ${msg}`); } else console.log(`  pass  ${msg}`); };

// ---------------------------------------------------------------------------
// Minimal Sheets stub: enough for buildGradeRules_ and readGradeRules_.
// ---------------------------------------------------------------------------
function colToIndex(letters) { let n = 0; for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64); return n; }
function parseA1(a1) {
  const m = a1.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/);
  if (!m) throw new Error(`stub: unsupported A1 ${a1}`);
  const c1 = colToIndex(m[1]), r1 = Number(m[2]);
  const c2 = m[3] ? colToIndex(m[3]) : c1, r2 = m[4] ? Number(m[4]) : r1;
  return {row: r1, col: c1, rows: r2 - r1 + 1, cols: c2 - c1 + 1};
}
function makeSheet(name) {
  const grid = new Map(); // "r,c" -> value
  const formats = new Map(); // "r,c" -> number format
  const get = (r, c) => (grid.has(`${r},${c}`) ? grid.get(`${r},${c}`) : '');
  const set = (r, c, v) => grid.set(`${r},${c}`, v);
  const setFormat = (r, c, v) => formats.set(`${r},${c}`, v);
  function makeRange(spec) {
    const target = {
      getValues() { const out = []; for (let r = 0; r < spec.rows; r += 1) { const row = []; for (let c = 0; c < spec.cols; c += 1) row.push(get(spec.row + r, spec.col + c)); out.push(row); } return out; },
      setValues(values) { values.forEach((row, r) => row.forEach((v, c) => set(spec.row + r, spec.col + c, v))); return proxy; },
      setValue(v) { set(spec.row, spec.col, v); return proxy; },
      getValue() { return get(spec.row, spec.col); },
      getDisplayValue() { return String(get(spec.row, spec.col)); },
      setNumberFormat(v) { for (let r = 0; r < spec.rows; r += 1) for (let c = 0; c < spec.cols; c += 1) setFormat(spec.row + r, spec.col + c, v); return proxy; }
    };
    const proxy = new Proxy(target, { get(t, prop) { return prop in t ? t[prop] : () => proxy; } });
    return proxy;
  }
  const sheet = {
    getName: () => name,
    getRange(...args) { return makeRange(typeof args[0] === 'string' ? parseA1(args[0]) : {row: args[0], col: args[1], rows: args[2] || 1, cols: args[3] || 1}); },
    _set: set,
    _getFormat: (r, c) => formats.get(`${r},${c}`) || ''
  };
  return new Proxy(sheet, { get(t, prop) { return prop in t ? t[prop] : () => sheet; } });
}
function makeSpreadsheet(sheets) {
  return { getSheetByName: name => sheets[name] || null, getSheets: () => Object.values(sheets), getNamedRanges: () => [] };
}

// Load the script in a sandbox with no Google services available.
const ctx = { console };
vm.createContext(ctx);
vm.runInContext(src + `
this.__x = { PHASE1, assessWorkbookBlankness_, buildGradeRules_, readGradeRules_, marketGrade_, adjustedGrade_,
  overallGrade_, roundWeight_, median_, snakeOverallPick_, bestSelection_, biggestReach_, lateValue_, isFiniteNumber_,
  collectDraftInputs_, applyDisplayCloseout_ };`, ctx);
const E = ctx.__x;

// ---------------------------------------------------------------------------
console.log('T1  Static: no formula installation, no legacy logic');
ok(!/\.setFormula\s*\(|\.setFormulas\s*\(|\.setFormulaR1C1\s*\(|PASTE_FORMULA/.test(src), 'no setFormula / setFormulas / setFormulaR1C1 / PASTE_FORMULA');
ok(!/restoreDraftStructure_|createBackupCopy_|DriveApp\.|makeCopy\(/.test(src), 'no draft-preservation, backup, or migration functions');
ok(/function assessWorkbookBlankness_/.test(src) && /assessWorkbookBlankness_\(describeWorkbook_\(ss\)\)/.test(src), 'initial setup calls the blank-workbook check');
ok(/getFormulas\(\)\.some\(row => row\.some\(Boolean\)\)/.test(src), 'validator inspects every worksheet for cell formulas');

console.log('T2  Static: no Phase 2 surface (comments stripped)');
const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
ok(!/UrlFetchApp|ScriptApp\.newTrigger|onEdit|Vision|OCR|DocumentApp|GmailApp/.test(codeOnly), 'no HTTP, triggers, OCR, Docs, or Gmail calls in code');

console.log('T3  Blank-workbook safety');
const blank = { namedRangeCount: 0, sheets: [{name: 'Sheet1', lastRow: 0, lastColumn: 0}] };
ok(E.assessWorkbookBlankness_(blank).isBlank === true, 'a fresh sheet is blank');
ok(E.assessWorkbookBlankness_({ namedRangeCount: 0, sheets: [{name: 'Sheet1', lastRow: 3, lastColumn: 2}] }).isBlank === false, 'a sheet with data is refused');
ok(E.assessWorkbookBlankness_({ namedRangeCount: 0, sheets: [{name: 'Sheet1', lastRow: 0, lastColumn: 0}, {name: 'All Picks', lastRow: 0, lastColumn: 0}] }).isBlank === false, 'an empty analyzer tab is refused');
ok(E.assessWorkbookBlankness_({ namedRangeCount: 0, sheets: [{name: 'Draft 3', lastRow: 0, lastColumn: 0}] }).isBlank === false, 'an empty draft tab is refused');
ok(E.assessWorkbookBlankness_({ namedRangeCount: 2, sheets: [{name: 'Sheet1', lastRow: 0, lastColumn: 0}] }).isBlank === false, 'named ranges are refused');
ok(E.assessWorkbookBlankness_({ namedRangeCount: 0, sheets: [{name: 'Sheet1', lastRow: 1, lastColumn: 1}, {name: 'Draft 1', lastRow: 0, lastColumn: 0}] }).reasons.length === 2, 'every reason is reported');

console.log('T4  Build↔read consistency for Grade Rules');
const rulesSheet = makeSheet('Grade Rules');
E.buildGradeRules_(rulesSheet);
const ss = makeSpreadsheet({ 'Grade Rules': rulesSheet });
let rules;
try { rules = E.readGradeRules_(ss); ok(true, 'readGradeRules_ parses what buildGradeRules_ wrote'); }
catch (e) { ok(false, `readGradeRules_ threw: ${e.message}`); }
if (rules) {
  ok(rules.bands.length === 11 && rules.bands[10].boundary === null && rules.bands[10].grade === 'F', '11 bands, F is the floor');
  ok(Object.keys(rules.indexByGrade).length === 11 && rules.maxIndex === 10 && rules.minIndex === 0, '11 index rows, 0..10');
  ok(rules.overallRows.length === 11 && rules.overallRows[6].min === 5.5 && rules.overallRows[6].grade === 'B', 'overall table ascending, 5.5 → B');
  ok(rules.weightRows.length === 3 && rules.weightRows[1].startRound === 5 && rules.weightRows[1].weight === 1.5, 'weights 1/5/9 → 2.0/1.5/1.0');
  ok(rules.expertThreshold === 1 && rules.bGradeIndex === 6 && rules.noSignificantReachIndex === 5, 'thresholds 1.0 / 6 / 5');
  ok(rules.bands[3].inclusive === true && rules.bands[4].inclusive === false, 'positive boundaries inclusive, non-positive exclusive');
}

console.log('T5  Malformed Grade Rules abort and name the table');
const corruptCases = [
  ['B7', 'x', /band/i, 'non-numeric band boundary'],
  ['A12', 1, /last band/i, 'F row with a boundary'],
  ['F5', '', /index row/i, 'blank index'],
  ['H8', 'x', /overall/i, 'non-numeric overall minimum'],
  ['K2', 3, /round 1/i, 'weights not starting at round 1'],
  ['N2', 0, /Expert Adjustment Threshold/i, 'zero expert threshold']
];
corruptCases.forEach(([cell, value, pattern, label]) => {
  const sh = makeSheet('Grade Rules'); E.buildGradeRules_(sh);
  const spec = parseA1(cell); sh._set(spec.row, spec.col, value);
  let msg = '';
  try { E.readGradeRules_(makeSpreadsheet({ 'Grade Rules': sh })); } catch (e) { msg = e.message; }
  ok(/^Grade Rules:/.test(msg) && pattern.test(msg), `${label} → "${msg || 'no error'}"`);
});

// ---------------------------------------------------------------------------
console.log('T6  Seven calibration fixtures (C-1, frozen 2026-09-04)');
// Source appendix: name -> [Market ADP, ESPN, CBS, RotoBaller]. '-' = not covered. ECR excluded (C-1).
const S = {
  'Jahmyr Gibbs':[1,1,1,1],'A.J. Brown':[15,26,21,24],'Saquon Barkley':[16,15,17,12],'Kyren Williams':[30,37,39,27],
  'Zay Flowers':[32,33,30,30],'Joe Burrow':[47,74,64,59],'DJ Moore':[44,52,46,54],'Jadarian Price':[61,61,57,55],
  'TreVeyon Henderson':[64,96,75,68],'Tucker Kraft':[80,102,67,70],'Texans D/ST':[96,169,'-',154],"Ka'imi Fairbairn":[112,185,'-',170],
  'Brian Thomas Jr.':[78,79,69,71],'Matthew Stafford':[133,86,123,94],'Davante Adams':[52,43,48,42],'Javonte Williams':[34,30,32,28],
  'Luther Burden III':[50,53,43,45],'Justin Herbert':[86,93,93,72],'Caleb Williams':[69,87,97,75],'Dallas Goedert':[137,103,111,122],
  'Jaylen Warren':[68,63,77,74],'Jakobi Meyers':[124,81,119,112],'Harrison Butker':[175,187,'-',276],
  "Ja'Marr Chase":[2,3,3,4],'Omarion Hampton':[17,22,14,19],'Drake London':[14,14,16,15],'Breece Hall':[33,23,42,35],
  'Tyler Warren':[48,50,52,64],'Dak Prescott':[84,83,80,78],'Kenny Gainwell':[90,98,98,102],"Wan'Dale Robinson":[89,88,121,113],
  'Chuba Hubbard':[88,99,103,105],'Jake Bates':[131,189,'-',268],'Amon-Ra St. Brown':[8,8,6,8],'Justin Jefferson':[11,10,15,11],
  'Trey McBride':[22,20,26,26],'George Pickens':[26,31,19,20],'Quinshon Judkins':[53,38,47,61],"D'Andre Swift":[46,41,38,41],
  'David Montgomery':[56,60,58,52],'Christian Watson':[62,76,62,57],'Rico Dowdle':[74,64,74,73],'Rams D/ST':[97,173,'-',161],
  'Ashton Jeanty':[19,17,25,18],'Jeremiyah Love':[31,13,37,37],'Garrett Wilson':[36,29,40,39],'Travis Etienne Jr.':[39,32,33,32],
  'Jayden Daniels':[54,55,70,58],'Harold Fannin Jr.':[72,72,91,103],'Carnell Tate':[67,54,87,66],'Jonathon Brooks':[75,95,73,85],
  'Cameron Dicker':[111,182,'-',178],'Ravens D/ST':[138,174,'-',207],'Jaxon Smith-Njigba':[5,5,5,6],'Nico Collins':[20,25,20,23],
  'Kenneth Walker III':[21,18,13,14],'Lamar Jackson':[35,56,44,51],'Jameson Williams':[57,51,56,47],'Kyle Pitts Sr.':[85,71,66,97],
  'Rhamondre Stevenson':[66,62,60,62],'Parker Washington':[60,69,55,53],'Travis Hunter':[178,147,190,185],
  'Christian McCaffrey':[6,6,8,5],'Emeka Egbuka':[45,42,45,40],'Jalen Hurts':[58,58,68,63],'Terry McLaurin':[55,45,49,46],
  'Courtland Sutton':[76,65,78,91],'Stefon Diggs':[92,114,94,99]
};
const pos = n => (/D\/ST$/.test(n) ? 'D/ST' : (/Fairbairn|Butker|Bates|Dicker/.test(n) ? 'K' : 'X'));
const F = [
  {name:'Draft B', slot:1, exp:{flat:5.429, fg:'B-', w:5.525, wg:'B'}, grades:'B B- B B B B- B B B- B+ C C- A+ C',
   picks:['Jahmyr Gibbs','A.J. Brown','Saquon Barkley','Kyren Williams','Zay Flowers','Joe Burrow','DJ Moore','Jadarian Price','TreVeyon Henderson','Tucker Kraft','Texans D/ST',"Ka'imi Fairbairn",'Brian Thomas Jr.','Matthew Stafford']},
  {name:'Draft C', slot:1, exp:{flat:4.286, fg:'C+', w:4.400, wg:'C+'}, grades:'B B- D B B B B C- C+ D A C- B F',
   picks:['Jahmyr Gibbs','A.J. Brown','Davante Adams','Javonte Williams','Kyren Williams','DJ Moore','Luther Burden III','Justin Herbert','Caleb Williams','Dallas Goedert','Jaylen Warren','Jakobi Meyers','Texans D/ST','Harrison Butker']},
  {name:'Extra 1', slot:3, exp:{flat:4.929, fg:'B-', w:5.225, wg:'B-'}, grades:'B B B+ B- B B B B- C- C- C+ B B C-',
   picks:["Ja'Marr Chase",'Omarion Hampton','Drake London','Javonte Williams','Breece Hall','Tyler Warren','DJ Moore','TreVeyon Henderson','Dak Prescott','Kenny Gainwell',"Wan'Dale Robinson",'Chuba Hubbard','Texans D/ST','Jake Bates']},
  {name:'Extra 2', slot:5, exp:{flat:6.571, fg:'B+', w:6.325, wg:'B'}, grades:'B B B B C- B B B+ A+ A B A+ C+ A-',
   picks:['Amon-Ra St. Brown','Justin Jefferson','Trey McBride','George Pickens','Quinshon Judkins',"D'Andre Swift",'Joe Burrow','David Montgomery','Luther Burden III','Christian Watson','Justin Herbert','Rico Dowdle',"Ka'imi Fairbairn",'Rams D/ST']},
  {name:'Extra 3', slot:4, exp:{flat:4.429, fg:'C+', w:4.600, wg:'B-'}, grades:'B B- C+ B- B C+ B+ C B C- B+ C- C+ D',
   picks:["Ja'Marr Chase",'Ashton Jeanty','Jeremiyah Love','Garrett Wilson','Travis Etienne Jr.','Jayden Daniels','DJ Moore','Harold Fannin Jr.','Carnell Tate','Kenny Gainwell','Jonathon Brooks','Jakobi Meyers','Cameron Dicker','Ravens D/ST']},
  {name:'Extra 4', slot:5, exp:{flat:5.786, fg:'B', w:5.750, wg:'B'}, grades:'B B- B B+ B B+ B- C- B A+ A F C+ A-',
   picks:['Jaxon Smith-Njigba','Saquon Barkley','Nico Collins','Kenneth Walker III','Travis Etienne Jr.','Lamar Jackson','Jameson Williams','Kyle Pitts Sr.','Rhamondre Stevenson','Parker Washington','Caleb Williams','Travis Hunter',"Ka'imi Fairbairn",'Rams D/ST']},
  {name:'Extra 5', slot:8, exp:{flat:6.357, fg:'B', w:6.350, wg:'B'}, grades:'B B B B+ A- B- B B+ B- B+ B- A C+ A-',
   picks:['Justin Jefferson','Christian McCaffrey','Trey McBride','Kenneth Walker III','Zay Flowers','Emeka Egbuka','Jalen Hurts','Terry McLaurin','Courtland Sutton','Rhamondre Stevenson','Stefon Diggs','Rico Dowdle',"Ka'imi Fairbairn",'Rams D/ST']}
];
const gradedByDraft = {};
if (rules) {
  F.forEach(d => {
    const graded = d.picks.map((p, i) => {
      const round = i + 1;
      const pick = E.snakeOverallPick_(round, d.slot, 8);
      const [adp, espn, cbs, rb] = S[p];
      const house = [espn, cbs, rb].filter(E.isFiniteNumber_);
      const mdiff = (pick - adp) / 8;
      const base = E.marketGrade_(mdiff, rules);
      let adj = 0;
      if (pos(p) === 'X' && house.length >= 2) {
        const ediff = (E.median_(house) - adp) / 8;
        if (ediff <= -rules.expertThreshold) adj = 1; else if (ediff >= rules.expertThreshold) adj = -1;
      }
      const grade = E.adjustedGrade_(base, adj, rules);
      return { player: p, round, finalGrade: grade, finalIndex: rules.indexByGrade[grade], marketDifference: mdiff, roundWeight: E.roundWeight_(round, rules) };
    });
    gradedByDraft[d.name] = graded;
    const wt = graded.reduce((s, x) => s + x.roundWeight, 0);
    const w = graded.reduce((s, x) => s + x.finalIndex * x.roundWeight, 0) / wt;
    const f = graded.reduce((s, x) => s + x.finalIndex, 0) / graded.length;
    const wg = E.overallGrade_(w, rules), fg = E.overallGrade_(f, rules);
    const gradesOk = graded.map(x => x.finalGrade).join(' ') === d.grades;
    ok(gradesOk, `${d.name}: all 14 pick grades match the calibration record`);
    ok(Math.abs(f - d.exp.flat) < 0.0005 && fg === d.exp.fg, `${d.name}: flat ${f.toFixed(3)} ${fg} (expected ${d.exp.flat} ${d.exp.fg})`);
    ok(Math.abs(w - d.exp.w) < 0.0005 && wg === d.exp.wg, `${d.name}: weighted ${w.toFixed(3)} ${wg} (expected ${d.exp.w} ${d.exp.wg})`);
  });
}

console.log('T7  Twelve band-boundary cases');
if (rules) {
  [[-0.5,'B-'],[-1.0,'C+'],[-1.5,'C'],[-2.0,'C-'],[-3.0,'D'],[-4.0,'F'],[0.5,'B+'],[1.0,'A-'],[1.5,'A'],[2.0,'A+'],[-0.49,'B'],[0.49,'B']]
    .forEach(([v, g]) => { const r = E.marketGrade_(v, rules); ok(r === g, `${v.toFixed(2)} → ${r} (expected ${g})`); });
}

console.log('T8  Tie-break outputs');
if (rules) {
  const t = (name, best, reach, late) => {
    const g = gradedByDraft[name];
    ok(E.bestSelection_(g) === best, `${name} Best Selection = ${best}`);
    ok(E.biggestReach_(g, rules) === reach, `${name} Biggest Reach = ${reach}`);
    ok(E.lateValue_(g, 10, rules) === late, `${name} Best Late-Round Value = ${late}`);
  };
  t('Draft B', 'Brian Thomas Jr. (R13, A+)', "Ka'imi Fairbairn (R12, C-)", 'Brian Thomas Jr. (R13, A+)');
  t('Extra 1', 'Drake London (R3, B+)', 'Jake Bates (R14, C-)', 'None');
  t('Extra 4', 'Parker Washington (R10, A+)', 'Travis Hunter (R12, F)', 'Parker Washington (R10, A+)');
  // No Significant Reach: a synthetic draft whose lowest grade is B-.
  const synthetic = gradedByDraft['Extra 5'].filter(x => x.finalIndex >= 5);
  ok(E.biggestReach_(synthetic, rules) === 'No Significant Reach', 'lowest grade B- → No Significant Reach');
}

console.log('T9  Support-tab exclusion');
const tabNames = ['Master Comparison', 'Settings', 'Draft Template', 'Drafts', 'All Picks', 'Source Data', 'Player Reference', 'Grade Rules', 'Draft Notes', 'Draft Copy', 'Draft 01'];
const tabSheets = Object.fromEntries(tabNames.map(name => [name, makeSheet(name)]));
const collected = E.collectDraftInputs_(makeSpreadsheet(tabSheets), {numTeams: 8, numRounds: 14});
ok(collected.drafts.length === 0 && collected.ignored.join('|') === 'Draft Notes|Draft Copy|Draft 01', 'system tabs excluded; malformed Draft names still reported');

console.log('T10 v3.0.2 display closeout');
const closeoutSettings = makeSheet('Settings');
const closeoutRules = makeSheet('Grade Rules');
E.applyDisplayCloseout_(makeSpreadsheet({'Settings': closeoutSettings, 'Grade Rules': closeoutRules}));
ok(E.PHASE1.VERSION === '3.0.2', 'authoritative version is 3.0.2');
ok(typeof E.applyDisplayCloseout_ === 'function', 'display closeout helper is available');
ok(closeoutSettings.getRange('B17').getValue() === '3.0.2', 'Refresh stamps Settings!B17');
ok(closeoutRules._getFormat(2, 14) === '0.0', 'Grade Rules N2 keeps one decimal');
ok(closeoutRules._getFormat(3, 14) === '0', 'Grade Rules N3 displays a whole number');
ok(closeoutRules._getFormat(4, 14) === '0', 'Grade Rules N4 displays a whole number');
ok(/applyDisplayCloseout_\(ss\);\s*SpreadsheetApp\.flush\(\);/.test(src), 'Refresh applies closeout before flush');
ok(E.lateValue_([], 10, rules) === '', 'empty draft has a blank late-value output');

console.log(`\n${checks} checks, ${failures} failure(s). ${failures ? 'NOT READY' : 'ALL TESTS PASS'}`);
process.exit(failures ? 1 : 0);

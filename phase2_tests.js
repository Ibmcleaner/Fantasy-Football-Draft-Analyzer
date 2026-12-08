/** Phase 2b deterministic regression suite. Run: node phase2_tests.js */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const cp = require('child_process');
const ROOT = __dirname;
const fixtureDir = path.join(ROOT,'fixtures','phase2');
let checks = 0;
let failures = 0;

function check(condition, label) {
  checks += 1;
  if (!condition) { failures += 1; console.log(`  FAIL  ${label}`); }
  else console.log(`  pass  ${label}`);
}
function equal(actual, expected, label) { check(JSON.stringify(actual) === JSON.stringify(expected), `${label} (got ${JSON.stringify(actual)})`); }
function throws(fn, pattern, label) {
  try { fn(); check(false, label); } catch (error) { check(pattern.test(error.message), `${label}: ${error.message}`); }
}
function section(label) { console.log(`\n${label}`); }

const productionFiles = ['Fantasy_Football_Draft_Analyzer_Phase1.gs', 'Phase2_Parser.gs', 'Phase2_Adapters.gs', 'Phase2_Draft_Import.gs'];
const sources = Object.fromEntries(productionFiles.map(name => [name, fs.readFileSync(path.join(ROOT, name), 'utf8')]));
const context = {console};
vm.createContext(context);
vm.runInContext(sources['Phase2_Parser.gs'] + '\n' + sources['Phase2_Adapters.gs'] + `
this.X={PHASE2A,routePhase2File_,normalizePositionPhase2_,normalizeNflTeamPhase2_,phase2PositiveInteger_,
parseStructuredDraftPhase2_,extractEspnReportsPhase2_,parsePhase2Content_,selectEspnReportPhase2_,
parseStructuredValuesPhase2_,selectConvertedDraftSheetPhase2_,normalizeOcrTextPhase2_,phase2SourceMimeType_,
validatePhase2bDriveSupport_,readOcrDocumentTextPhase2_,
reconcileProposedPicksPhase2_,deriveDraftSlotPhase2_,validatePreviewPhase2_,phase2SnakePick_};`, context);
const X = context.X;

section('T1  Phase 1 remains authoritative and green');
const p1 = cp.spawnSync(process.execPath, [path.join(ROOT, 'phase1_tests.js'), path.join(ROOT, 'Fantasy_Football_Draft_Analyzer_Phase1.gs')], {encoding:'utf8'});
check(p1.status === 0, 'unmodified Phase 1 suite exits successfully');
check(/76 checks, 0 failure\(s\)/.test(p1.stdout), 'all 76 Phase 1 checks pass against the shipped file');

section('T2  Static scope, services, and values-only contract');
const allProduction = Object.values(sources).join('\n');
check(!/\b(?:setFormula|setFormulas|setFormulaR1C1|PASTE_FORMULA)\b/.test(allProduction), 'no formula installation methods');
check(!/\b(?:UrlFetchApp|newTrigger|onEdit|SlidesApp)\b/.test(allProduction), 'no direct HTTP, triggers, or Slides surface');
check(/Drive\.Files\.create/.test(sources['Phase2_Adapters.gs']) && /DocumentApp\.openById\(documentId\)[\s\S]{0,120}getBody\(\)[\s\S]{0,120}getText\(\)/.test(sources['Phase2_Adapters.gs']) && !/Drive\.Files\.export/.test(sources['Phase2_Adapters.gs']), 'Phase 2b creates private Drive artifacts and reads OCR text through DocumentApp');
check(/parents:\s*\[folder\.getId\(\)\]/.test(sources['Phase2_Adapters.gs']) && !/Drive\.Permissions\./.test(allProduction), 'conversion artifacts stay in the managed archive and are never shared by code');
check(!/\b(?:Drive|SpreadsheetApp|DocumentApp|UrlFetchApp)\s*\./.test(sources['Phase2_Parser.gs']), 'pure parser remains free of service calls');
check(/typeof addPhase2MenuItems_ === 'function'/.test(sources['Fantasy_Football_Draft_Analyzer_Phase1.gs']), 'Phase 1 menu uses an optional Phase 2 hook');
check(/PHASE2_HOOK_VERSION:\s*'2a\.0\.2'/.test(sources['Fantasy_Football_Draft_Analyzer_Phase1.gs']), 'modified Phase 1 file carries a separate Phase 2 hook stamp');
check(/'Import Log'/.test(sources['Fantasy_Football_Draft_Analyzer_Phase1.gs']), 'blank-workbook guard recognizes Import Log');
check(!/SUPPORT_SHEETS:[\s\S]{0,400}'Import Log'/.test(sources['Fantasy_Football_Draft_Analyzer_Phase1.gs']), 'original Phase 1 support-sheet array is not extended');
const manifest=JSON.parse(fs.readFileSync(path.join(ROOT,'appsscript.json'),'utf8'));
const driveService=((manifest.dependencies||{}).enabledAdvancedServices||[]).find(service=>service.userSymbol==='Drive');
check(driveService && driveService.version==='v3' && driveService.serviceId==='drive','manifest enables Advanced Drive v3');
check(manifest.oauthScopes.includes('https://www.googleapis.com/auth/spreadsheets') && manifest.oauthScopes.includes('https://www.googleapis.com/auth/documents'),'manifest permits reading converted Google Sheets and OCR Google Docs');
check(!manifest.oauthScopes.includes('https://www.googleapis.com/auth/spreadsheets.currentonly'),'full Sheets scope replaces current-only scope for converted files');

section('T3  File router and accepted limit');
for (const ext of ['csv','tsv','txt','html','htm']) check(X.routePhase2File_(`draft.${ext}`,'',100).phase === '2a', `.${ext} routes to Phase 2a`);
for (const ext of ['xls','xlsx','ods']) {
  const route=X.routePhase2File_(`draft.${ext}`,'',100);
  check(route.phase==='2b' && route.mode==='drive-sheet' && route.state==='Ready',`.${ext} routes to ready Drive conversion`);
}
for (const ext of ['png','jpg','jpeg','gif','bmp','pdf']) {
  const route=X.routePhase2File_(`draft.${ext}`,'',100);
  check(route.phase==='2b' && route.mode==='drive-ocr' && route.state==='Ready',`.${ext} routes to ready Drive OCR`);
}
check(!X.routePhase2File_('draft.exe','',100).ok, 'unsupported extension fails recoverably');
check(!X.routePhase2File_('draft.csv','image/png',100).ok, 'extension/MIME mismatch fails');
check(X.routePhase2File_('draft.csv','text/csv',X.PHASE2A.MAX_FILE_BYTES).ok, 'file exactly at accepted cap is routed');
check(!X.routePhase2File_('draft.csv','text/csv',X.PHASE2A.MAX_FILE_BYTES + 1).ok, 'file above accepted cap is rejected');
const sourceMimes={XLS:'application/vnd.ms-excel',XLSX:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',ODS:'application/vnd.oasis.opendocument.spreadsheet',PNG:'image/png',JPG:'image/jpeg',GIF:'image/gif',BMP:'image/bmp',PDF:'application/pdf'};
Object.entries(sourceMimes).forEach(([type,mime])=>equal(X.phase2SourceMimeType_(type),mime,`${type} conversion uses its canonical source MIME`));
const targetSheet='application/vnd.google-apps.spreadsheet',targetDoc='application/vnd.google-apps.document';
context.Drive={Files:{create(){},export(){}},About:{get:()=>({importFormats:{
  'application/vnd.ms-excel':[targetSheet],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':[targetSheet],
  'application/vnd.oasis.opendocument.spreadsheet':[targetSheet],
  'image/png':[targetDoc],'image/jpeg':[targetDoc],'image/gif':[targetDoc],
  'image/x-ms-bmp':[targetDoc],'application/pdf':[targetDoc]
}})}};
equal(X.validatePhase2bDriveSupport_().checked,['XLS','XLSX','ODS','PNG','JPG','GIF','BMP','PDF'],'Drive capability check accepts the alternate BMP MIME advertised by some accounts');
context.Drive.About.get=()=>({importFormats:{}});
throws(()=>X.validatePhase2bDriveSupport_(),/XLS, XLSX, ODS, PNG, JPG, GIF, BMP, PDF/,'missing Drive conversion capabilities stop installation with exact formats named');

section('T4  Canonical normalization');
const positions = {DST:'D/ST','D-ST':'D/ST',DEF:'D/ST','Def':'D/ST','D/ST':'D/ST',PK:'K',QB:'QB'};
Object.entries(positions).forEach(([raw, expected]) => equal(X.normalizePositionPhase2_(raw).value, expected, `${raw} maps to ${expected}`));
const badPosition = X.normalizePositionPhase2_('EDGE');
equal(badPosition.value, '', 'unrecognized position remains blank');
check(/Unrecognized position/.test(badPosition.warning), 'unrecognized position carries a Review warning');
equal(X.normalizeNflTeamPhase2_('Jacksonville Jaguars'), 'JAX', 'full NFL team name normalizes');
equal(X.normalizeNflTeamPhase2_('WSH'), 'WAS', 'legacy team abbreviation normalizes');
for (const value of [1,'14','Round 3','Rd 4','R 5','Pick 6','#7']) check(X.phase2PositiveInteger_(value) !== '', `${value} is accepted as a positive integer label`);
for (const value of ['',0,-1,'-1','1.5','1x','Round -2']) equal(X.phase2PositiveInteger_(value), '', `${value || '(blank)'} is rejected as an integer`);

section('T5  Structured CSV and TSV parsing');
const csv = ['Round,Overall Pick,Player,Pos,NFL Team'];
for (let round=1; round<=14; round+=1) csv.push(`${round},${X.phase2SnakePick_(round,3,8)},Player ${round},${round===13?'DST':'WR'},${round===1?'Cincinnati Bengals':'BUF'}`);
const csvParsed = X.parseStructuredDraftPhase2_(csv.join('\n'), ',', {sourceFileId:'csv-1'}).records;
equal(csvParsed.length, 14, 'CSV produces all 14 rows');
equal([csvParsed[0].overallPick,csvParsed[1].overallPick,csvParsed[12].position,csvParsed[0].team], [3,14,'D/ST','CIN'], 'CSV canonical fields are exact');
const tsvText = csv.join('\n').replace(/,/g,'\t');
equal(X.parseStructuredDraftPhase2_(tsvText, '\t', {}).records.map(r=>r.player), csvParsed.map(r=>r.player), 'TSV produces the same player rows');
equal(X.parseStructuredDraftPhase2_('Overall Pick,Player\n17,Roundless Player', ',', {numTeams:8}).records[0].round,3,'Round derives from Overall Pick and league size');
const quoted = X.parseStructuredDraftPhase2_('Round,Player,Pos\n1,"Smith, John",WR', ',', {}).records[0];
equal(quoted.player, 'Smith, John', 'quoted CSV comma is preserved');
throws(()=>X.parseStructuredDraftPhase2_('Round,Pos\n1,WR',',',{}), /Required headers/, 'missing Player header stops');
throws(()=>X.parseStructuredDraftPhase2_('Round,Player,Name\n1,A,A',',',{}), /more than one player column/, 'duplicate Player synonyms stop');

section('T6  Converted spreadsheet value-table selection');
const convertedValues=[['Sanitized Phase 2b fixture'],[],csv[0].split(','),...csv.slice(1).map(line=>line.split(','))];
const convertedParsed=X.parseStructuredValuesPhase2_(convertedValues,{numTeams:8,sourceFileId:'xlsx-1',sourceFileName:'draft.xlsx',sourceFileType:'XLSX',adapter:'Drive Conversion',parserMode:'Generic structured'});
equal(convertedParsed.headers.headerRow,3,'converted worksheet finds a header below title rows');
equal(convertedParsed.records.map(record=>[record.round,record.player]),csvParsed.map(record=>[record.round,record.player]),'converted displayed values reproduce all structured pairs');
const selectedSheet=X.selectConvertedDraftSheetPhase2_([{name:'Notes',values:[['Read me'],['No draft here']]},{name:'Draft Results',values:convertedValues}],{numTeams:8});
equal(selectedSheet.sheetName,'Draft Results','one recognizable worksheet is selected deterministically');
const shortDraft=[csv[0].split(','),...csv.slice(1,5).map(line=>line.split(','))];
equal(X.selectConvertedDraftSheetPhase2_([{name:'Short',values:shortDraft},{name:'Full',values:convertedValues}],{numTeams:8}).sheetName,'Full','unique higher-record candidate wins deterministically');
throws(()=>X.selectConvertedDraftSheetPhase2_([{name:'Draft A',values:convertedValues},{name:'Draft B',values:convertedValues}],{numTeams:8}),/equally plausible.*Draft A, Draft B/,'equally plausible worksheets fail without guessing');
throws(()=>X.selectConvertedDraftSheetPhase2_([{name:'Notes',values:[['Nothing useful']]}],{numTeams:8}),/No worksheet contains recognizable/,'workbook without draft headers fails recoverably');

section('T7  OCR row normalization and 42-pair parser gate');
let ocrExactPairs=0;
let slot3OcrText='';
for (const [name] of Object.entries({'espn_slot3.html':3,'espn_slot4.html':4,'espn_slot5.html':5})) {
  const html=fs.readFileSync(path.join(fixtureDir,name),'utf8');
  const ground=X.extractEspnReportsPhase2_(html,true,{numTeams:8}).reports[0].records;
  const ocrLines=['MY DRAFT REPORT CARD',`Sanitized ${name}`,'My Roster','Player Pos NFL Team Round Pick'];
  ground.forEach(record=>ocrLines.push(`${record.player} ${record.position} ${record.team} Round ${record.round} Pick ${record.overallPick-(record.round-1)*8}`));
  ocrLines.push('League Grades','Other Fantasy Team A','Other Fantasy Team B');
  if(name==='espn_slot3.html')slot3OcrText=ocrLines.join('\n');
  const prepared=X.normalizeOcrTextPhase2_(ocrLines.join('\n'));
  const parsed=X.extractEspnReportsPhase2_(prepared,false,{numTeams:8}).reports[0].records;
  const expected=ground.map(record=>[record.round,record.player]);
  const actual=parsed.map(record=>[record.round,record.player]);
  equal(actual,expected,`${name} OCR-style rows reproduce all player-and-round pairs`);
  actual.forEach((pair,index)=>{if(JSON.stringify(pair)===JSON.stringify(expected[index]))ocrExactPairs+=1;});
}
equal(ocrExactPairs,42,'OCR normalization gate reaches 42 of 42 deterministic fixture pairs');
const liveSlot5OcrText=fs.readFileSync(path.join(fixtureDir,'espn_slot5_drive_ocr_v2b.0.2.txt'),'utf8');
const liveSlot5Ground=X.extractEspnReportsPhase2_(fs.readFileSync(path.join(fixtureDir,'espn_slot5.html'),'utf8'),true,{numTeams:8}).reports[0].records;
const liveSlot5Parsed=X.extractEspnReportsPhase2_(X.normalizeOcrTextPhase2_(liveSlot5OcrText),false,{numTeams:8,adapter:'Drive OCR'}).reports[0].records;
equal(liveSlot5Parsed.map(record=>[record.round,record.player]),liveSlot5Ground.map(record=>[record.round,record.player]),'captured Drive OCR column spill reconstructs all Slot 5 round-and-player pairs');
equal(liveSlot5Parsed.map(record=>[record.round,record.overallPick,record.player,record.position,record.team]),liveSlot5Ground.map(record=>[record.round,record.overallPick,record.player,record.position,record.team]),'captured Drive OCR column spill keeps every reconstructed field aligned');
const reviewedLiveSlot5=X.reconcileProposedPicksPhase2_(liveSlot5Parsed,liveSlot5Ground.map(record=>({name:record.player,position:record.position,team:record.team})),{});
const rowOrderedSlot3=X.extractEspnReportsPhase2_(X.normalizeOcrTextPhase2_(slot3OcrText),false,{numTeams:8,adapter:'Drive OCR'}).reports[0].records;
check(reviewedLiveSlot5.every(record=>record.confidence==='Review' && record.warnings.some(warning=>/rebuilt from column-ordered OCR text/.test(warning))) && rowOrderedSlot3.every(record=>!record.warnings.some(warning=>/rebuilt from column-ordered OCR text/.test(warning))),'reconstructed rows alone reach preview as Review with the visible column-order warning');
const alteredColumnOcr=liveSlot5OcrText.replace('Amon-Ra St. Brown','Amon Ra St Browm');
const alteredColumnParsed=X.extractEspnReportsPhase2_(X.normalizeOcrTextPhase2_(alteredColumnOcr),false,{numTeams:8,adapter:'Drive OCR'}).reports[0].records;
equal(alteredColumnParsed[0].player,'Amon Ra St Browm','column-order fallback preserves altered OCR player text without substitution');
const ambiguousSlot5Ocr=liveSlot5OcrText.replace('Practice Draft - Sanitized Fixture','Unexpected OCR text\nPractice Draft - Sanitized Fixture');
const ambiguousSlot5Parsed=X.extractEspnReportsPhase2_(X.normalizeOcrTextPhase2_(ambiguousSlot5Ocr),false,{numTeams:8,adapter:'Drive OCR'}).reports[0].records;
equal(ambiguousSlot5Parsed.length,10,'column-order fallback refuses an extra unclassified OCR line instead of guessing');
context.DocumentApp={openById:id=>({getBody:()=>({getText:()=>id==='ocr-artifact-1'?slot3OcrText:''})})};
equal(X.readOcrDocumentTextPhase2_('ocr-artifact-1'),slot3OcrText,'OCR adapter reads the created Google Doc body without Drive.Files.export');
const alteredOcr=X.normalizeOcrTextPhase2_('MY DRAFT REPORT CARD\nMy Roster\nJ a Marr Chase WR CIN Round 1 Pick 3\nLeague Grades');
const alteredRecord=X.extractEspnReportsPhase2_(alteredOcr,false,{numTeams:8}).reports[0].records;
equal(alteredRecord[0].player,'J a Marr Chase','OCR characters are not silently corrected to a canonical player');

section('T8  ESPN HTML/TXT ground truth');
const expectedSlots = { 'espn_slot3.html':3, 'espn_slot4.html':4, 'espn_slot5.html':5 };
for (const [name,slot] of Object.entries(expectedSlots)) {
  const html = fs.readFileSync(path.join(fixtureDir,name),'utf8');
  const parsed = X.extractEspnReportsPhase2_(html,true,{numTeams:8,sourceFileId:name});
  equal(parsed.reports.length,1,`${name} has one report card`);
  equal(parsed.reports[0].records.length,14,`${name} extracts 14 My Roster picks`);
  const records = parsed.reports[0].records;
  equal(records.map(r=>r.round),Array.from({length:14},(_,i)=>i+1),`${name} extracts every round`);
  equal(records.map(r=>r.overallPick),Array.from({length:14},(_,i)=>X.phase2SnakePick_(i+1,slot,8)),`${name} converts ESPN round picks to true overall picks`);
  equal(X.deriveDraftSlotPhase2_(records,'',8).proposedSlot,slot,`${name} derives slot ${slot}`);
  check(!records.some(r=>/Other Fantasy Team/.test(r.player)),`${name} excludes League Grades names`);
  const safeText = context.htmlToSafeTextPhase2_ ? context.htmlToSafeTextPhase2_(html) : html;
  const txt = X.extractEspnReportsPhase2_(safeText,false,{numTeams:8});
  equal(txt.reports[0].records.map(r=>[r.round,r.player]),records.map(r=>[r.round,r.player]),`${name} TXT and HTML pairs match`);
}
const thread = Object.keys(expectedSlots).slice(0,2).map(name=>fs.readFileSync(path.join(fixtureDir,name),'utf8').replace(/<!doctype html>|<\/?html>|<\/?body>/gi,'')).join('\n');
const multi = X.extractEspnReportsPhase2_(thread,true,{numTeams:8});
equal(multi.reports.length,2,'thread export returns two separate Draft Reports');
check(multi.requiresSelection,'thread export requires explicit report selection');
equal(X.selectEspnReportPhase2_(multi,'report-2').records[0].overallPick,4,'selected report alone contributes its rows');
throws(()=>X.extractEspnReportsPhase2_('<h1>REPORT CARD</h1><h2>My Roster</h2><p>A</p><p>WR</p><p>BUF</p><p>Round 1</p><p>Pick 1</p><h2>My Roster</h2>',true,{numTeams:8}),/More than one My Roster/, 'two rosters inside one report fail as unverified');
throws(()=>X.extractEspnReportsPhase2_('<h1>REPORT CARD</h1><h2>My Roster</h2><p>A</p><p>WR</p><p>BUF</p><p>Round 1</p><p>Pick 1</p><p>B</p><p>RB</p><p>DAL</p><p>Round 1</p><p>Pick 1</p><h2>League Grades</h2>',true,{numTeams:8}),/Duplicate Round 1 marker/, 'repeated Round marker fails explicitly instead of truncating silently');
throws(()=>X.extractEspnReportsPhase2_('<h1>REPORT CARD</h1><p>League Grades</p>',true,{numTeams:8}),/My Roster boundary/, 'missing My Roster fails recoverably');
throws(()=>X.parsePhase2Content_(X.routePhase2File_('draft.txt','text/plain',3),'A\uFFFDB','ESPN layout',{numTeams:8}),/valid UTF-8/, 'invalid TXT decoding fails clearly');

section('T9  Matching, review, and suggest-only behavior');
const refs=[{name:'A.J. Brown',position:'WR',team:'PHI'},{name:'Josh Allen',position:'QB',team:'BUF'},{name:'Josh Allan',position:'QB',team:'BUF'}];
let rec=X.parseStructuredDraftPhase2_('Round,Player,Pos,NFL Team\n1,A.J. Brown,WR,PHI',',',{}).records;
equal(X.reconcileProposedPicksPhase2_(rec,refs,{} )[0].confidence,'Confirmed','exact non-conflicting match is Confirmed');
rec=X.parseStructuredDraftPhase2_('Round,Player,Pos,NFL Team\n1,A.J. Brown,RB,DAL',',',{}).records;
equal(X.reconcileProposedPicksPhase2_(rec,refs,{})[0].confidence,'Review','nonblank canonical/source disagreement is Review');
rec=X.parseStructuredDraftPhase2_('Round,Player\n1,A.J. Brown',',',{}).records;
const enriched=X.reconcileProposedPicksPhase2_(rec,refs,{})[0];
equal([enriched.confidence,enriched.position,enriched.team],['Confirmed','WR','PHI'],'blank optional fields enrich without false Review');
rec=X.parseStructuredDraftPhase2_('Round,Player\n1,Josh Alen',',',{}).records;
const suggested=X.reconcileProposedPicksPhase2_(rec,refs,{})[0];
check(suggested.player==='Josh Alen' && suggested.suggestions.length>0,'suggestions never replace source player automatically');
check(['Unmatched','Ambiguous'].includes(suggested.confidence),'near-name remains unresolved');

section('T10  Slot, snake-order, and preview validation');
const base={round:2,overallPick:13,player:'Player X',position:'WR',team:'BUF',confidence:'Confirmed',warnings:[]};
const warned=X.reconcileProposedPicksPhase2_([base],[],{slot:3,numTeams:8})[0];
check(warned.warnings.some(w=>/not slot 3/.test(w)),'inconsistent overall pick receives snake warning');
equal(X.deriveDraftSlotPhase2_([{round:1,overallPick:3}],'',8).governingSlot,3,'blank draft slot derives from Round 1');
const slotConflict=X.deriveDraftSlotPhase2_([{round:1,overallPick:3}],5,8);
check(slotConflict.conflict,'existing/imported slot disagreement is a conflict');
equal(slotConflict.governingSlot,3,'conflicting preview validates snake order against imported slot');
const conflictPreview=X.reconcileProposedPicksPhase2_([
  {round:1,overallPick:3,player:'Player One',position:'WR',team:'BUF',confidence:'',warnings:[]},
  {round:2,overallPick:14,player:'Player Two',position:'RB',team:'DAL',confidence:'',warnings:[]}
],[],{slot:slotConflict.governingSlot,numTeams:8});
check(conflictPreview.every(record=>!record.warnings.some(w=>/not slot/.test(w))),'correct imported snake sequence has no stale existing-slot warning');
check(X.validatePreviewPhase2_([{round:1,player:'A',confidence:'Confirmed'},{round:1,player:'B',confidence:'Confirmed'}],14).errors.some(e=>/duplicates/.test(e)),'duplicate round blocks commit');
check(X.validatePreviewPhase2_([{round:1,player:'A',confidence:'Ambiguous'}],14).errors.some(e=>/Ambiguous/.test(e)),'unresolved Ambiguous player blocks commit');
check(X.validatePreviewPhase2_([{round:15,player:'A',confidence:'Confirmed'}],14).errors.some(e=>/1 through 14/.test(e)),'round beyond league limit blocks commit');

section('T11  Controller ledger, archive authorization, rollback, and UI');
const controllerContext={console,SpreadsheetApp:{},DriveApp:{},Session:{},Utilities:{},LockService:{},PropertiesService:{},HtmlService:{}};
vm.createContext(controllerContext);
vm.runInContext(sources['Fantasy_Football_Draft_Analyzer_Phase1.gs']+'\n'+sources['Phase2_Parser.gs']+'\n'+sources['Phase2_Adapters.gs']+'\n'+sources['Phase2_Draft_Import.gs']+`
this.Y={PHASE1,PHASE2A,PHASE2_LOG_HEADERS,authorizePhase2Sources_,phase2OccupiedConflicts_,phase2NoteWithoutImportIds_,snapshotPhase2Draft_,restorePhase2DraftSnapshot_,writeApprovedPhase2Records_};`,controllerContext);
const Y=controllerContext.Y;
equal([Y.PHASE1.VERSION,Y.PHASE1.PHASE2_HOOK_VERSION,Y.PHASE2A.VERSION],['3.0.2','2a.0.2','2b.0.4'],'grading and integration versions are independently stamped');
equal(Y.PHASE2_LOG_HEADERS.length,21,'Import Log has the frozen 21-column schema');
const logRows=[
 ['File Attempt','imp-1','2026-09-05','D2','Draft 2','','ESPN layout','Report 1','HTML','HTML/Text','draft.html','drive-1','','','','','','','','Parsed',''],
 ['File Attempt','imp-1','2026-09-05','D2','Draft 2','','ESPN layout','','PDF','Drive OCR','draft.pdf','drive-2','ocr-2','','','','','','','','Failed','OCR failed']
];
const fakeLog={getLastRow:()=>3,getRange:()=>({getDisplayValues:()=>logRows})};
controllerContext.ensurePhase2Installed_=()=>fakeLog;
equal(Y.authorizePhase2Sources_({},'imp-1','Draft 2',[{sourceFileId:'drive-1'}])[0].archiveId,'drive-1','parsed archived source is authorized');
throws(()=>Y.authorizePhase2Sources_({},'imp-1','Draft 2',[{sourceFileId:'drive-2'}]),/not tied to a file archived/, 'failed OCR file cannot authorize pick writes');
throws(()=>Y.authorizePhase2Sources_({},'imp-1','Draft 3',[{sourceFileId:'drive-1'}]),/not tied to a file archived/, 'archive authorization is target-draft specific');
const blankNoteSheet={getName:()=> 'Draft 2',getRange:(row,column)=>column===2?{getValues:()=>[['','','','']]}:{getNote:()=> 'Phase 2 Import ID: stale-import'}};
equal(Y.phase2OccupiedConflicts_({},blankNoteSheet,[{round:1,overallPick:3,player:'New Player',position:'WR',team:'BUF'}],'imp-2').conflicts.length,0,'blank B:E row is not blocked by a stale Phase 2 note');
equal(Y.phase2NoteWithoutImportIds_('Analyst note\nPhase 2 Import ID: old\nKeep this'), 'Analyst note\nKeep this','stale Import ID line is replaced while unrelated note text is preserved');

class FakeRange {
  constructor(sheet,key){this.sheet=sheet;this.key=key;}
  getValue(){return this.key==='G3'?this.sheet.slot:'';} setValue(v){if(this.key==='G3')this.sheet.slot=v;return this;}
  getValues(){return this.sheet.values.map(r=>r.slice());} setValues(v){this.sheet.values=v.map(r=>r.slice());return this;}
  getNotes(){return this.sheet.notes.map(r=>r.slice());} setNotes(v){this.sheet.notes=v.map(r=>r.slice());return this;}
}
class FakeSheet { constructor(){this.slot=2;this.values=Array.from({length:14},()=>['','','','']);this.notes=Array.from({length:14},()=>['']);} getRange(a){return new FakeRange(this,typeof a==='string'?a:'grid');} }
const sheet=new FakeSheet(); const snap=Y.snapshotPhase2Draft_(sheet,14);
Y.writeApprovedPhase2Records_(sheet,[{round:1,overallPick:3,player:'Test Player',position:'WR',team:'BUF'}],'imp-1',3,14);
equal([sheet.slot,sheet.values[0],sheet.notes[0][0]],[3,[3,'Test Player','WR','BUF'],'Phase 2 Import ID: imp-1'],'approved write touches G3, B:E, and Player note');
Y.restorePhase2DraftSnapshot_(sheet,snap);
equal([sheet.slot,sheet.values[0],sheet.notes[0][0]],[2,['','','',''],''],'rollback restores G3, B:E, and notes');
const htmlSource=fs.readFileSync(path.join(ROOT,'DraftImport.html'),'utf8');
check(/for \(const file of files\)[\s\S]*await server\('readPhase2File'/.test(htmlSource),'sidebar sends one awaited server call per file');
check(/state\.processing/.test(htmlSource) && /setProcessing\(true\)/.test(htmlSource),'sidebar locks target/parser controls during file queue');
check(!/setProcessing\(true\);\s*\$\('clear'\)\.disabled\s*=\s*false/.test(htmlSource),'Clear Preview is not re-enabled during an active file queue');
check(/if \(state\.processing\) return false/.test(htmlSource) && /if\(resetImport\(\)\)setMessage\('Preview cleared\.'/.test(htmlSource),'clear confirmation appears only when reset actually occurs');
check(/Reading, archiving, and converting/.test(htmlSource),'sidebar shows progress while a file is being read, archived, and converted');
check(/Upload the saved file here; do not open it first\./.test(htmlSource),'sidebar tells users not to open saved source files before upload');
for(const ext of ['csv','tsv','txt','html','htm','xls','xlsx','ods','png','jpg','jpeg','gif','bmp','pdf']) check(htmlSource.includes(`.${ext}`),`sidebar accepts .${ext}`);

section('T12  Privacy and package completeness');
const repositoryFiles=[];
(function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const full=path.join(dir,entry.name);if(entry.isDirectory())walk(full);else repositoryFiles.push(full);}})(ROOT);
const textExtensions=new Set(['.gs','.html','.js','.json','.md','.csv','.tsv','.txt']);
const committedText=repositoryFiles.filter(file=>textExtensions.has(path.extname(file).toLowerCase())).map(file=>fs.readFileSync(file,'utf8')).join('\n');
check(!/robertlegorreta@gmail\.com|mail\.google\.com\/mail|googleusercontent\.com\/proxy/i.test(committedText),'sanitized repository contains no private Gmail identifiers or tracking URLs');
for(const required of [...productionFiles,'DraftImport.html','appsscript.json','phase1_tests.js','phase2_tests.js']) check(fs.existsSync(path.join(ROOT,required)),`${required} is present`);
equal(fs.readdirSync(fixtureDir).filter(f=>f.endsWith('.html')).length,3,'three sanitized ESPN HTML fixtures are present');
for(const fixture of ['structured_slot5.csv','structured_slot5.tsv']) check(fs.existsSync(path.join(fixtureDir,fixture)),`${fixture} is present`);
for(const fixture of ['structured_slot5.xls','structured_slot5.xlsx','structured_slot5.ods']) check(fs.existsSync(path.join(fixtureDir,fixture)),`${fixture} conversion fixture is present`);
for(const slot of [3,4,5]) {
  for(const ext of ['png','pdf']) {
    const fixture=`espn_slot${slot}_visual.${ext}`;
    check(fs.existsSync(path.join(fixtureDir,fixture)),`${fixture} OCR fixture is present`);
  }
}
for(const fixture of ['espn_slot3_visual.gif','espn_slot3_visual.bmp']) check(fs.existsSync(path.join(fixtureDir,fixture)),`${fixture} OCR fixture is present`);
const requiredBinaryFixtures=[
  path.join(ROOT,'Phase2b_Deferred_10MB_Test.png'),
  ...['xls','xlsx','ods'].map(ext=>path.join(fixtureDir,`structured_slot5.${ext}`)),
  ...[3,4,5].flatMap(slot=>['png','pdf'].map(ext=>path.join(fixtureDir,`espn_slot${slot}_visual.${ext}`))),
  path.join(fixtureDir,'espn_slot3_visual.gif'),path.join(fixtureDir,'espn_slot3_visual.bmp')
];
for(const file of requiredBinaryFixtures) {
  check(fs.existsSync(file) && fs.statSync(file).size<=X.PHASE2A.MAX_FILE_BYTES,`${path.basename(file)} is present and stays within the live 10 MiB limit`);
}

console.log(`\n${checks} checks, ${failures} failure(s). ${failures ? 'TESTS FAILED' : 'ALL PHASE 2b TESTS PASS'}`);
process.exitCode = failures ? 1 : 0;

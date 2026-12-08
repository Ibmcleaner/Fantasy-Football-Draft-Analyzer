/**
 * Fantasy Football Draft Analyzer — Phase 2b import controller.
 * Version: 2b.0.4 preview slot-validation correction candidate. Phase 1 grading remains v3.0.2.
 */

const PHASE2_LOG_HEADERS = Object.freeze([
  'Log Type', 'Import ID', 'Timestamp', 'Target Draft ID', 'Target Draft Tab', 'Target Round',
  'Source Platform / Parser Mode', 'Selected Draft Report', 'Detected File Type', 'Adapter Used',
  'Original File Name', 'Original File Drive ID', 'Converted Sheet or OCR Document Drive ID',
  'Source Row / Ordinal', 'Raw Player Text', 'Approved Player', 'Approved Position',
  'Approved NFL Team', 'Confidence State', 'Status', 'Warning or Error'
]);

function addPhase2MenuItems_(menu) {
  menu.addSeparator()
    .addItem('Install Phase 2 Components', 'installPhase2Components')
    .addItem('Import Draft Data', 'showPhase2ImportSidebar')
    .addItem('Show Import Log', 'showPhase2ImportLog');
}

function installPhase2Components() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActive();
  try {
    const phase1 = validatePhase1Workbook_(ss);
    if (phase1.failures.length) throw new Error(`Phase 1 validation must pass first:\n${phase1.failures.join('\n')}`);
    const answer = ui.alert(
      'Install Phase 2b components?',
      'This validates Drive conversion/OCR support and upgrades the existing private import pipeline. It does not clear or rebuild any Phase 1 data. Continue?',
      ui.ButtonSet.YES_NO
    );
    if (answer !== ui.Button.YES) return;
    installPhase2Components_(ss);
    ui.alert(
      'Phase 2b installed',
      `Phase 2b v${PHASE2A.VERSION} is ready. The workbook remains values-only; Phase 1 grading is unchanged.`,
      ui.ButtonSet.OK
    );
  } catch (error) {
    ui.alert('Phase 2b installation stopped', error.message, ui.ButtonSet.OK);
  }
}

function installPhase2Components_(ss) {
  const existing = ss.getSheetByName(PHASE2A.LOG_SHEET);
  const log = existing || createSizedSheet_(ss, PHASE2A.LOG_SHEET, PHASE2A.MAX_LOG_ROWS + 1, PHASE2_LOG_HEADERS.length);
  buildOrRepairPhase2Log_(log, Boolean(existing));
  getOrCreatePhase2ArchiveFolder_();
  validatePhase2bDriveSupport_();
  applyPhase2VersionStamp_(ss);
  orderPhase2SupportSheets_(ss);
  log.hideSheet();
  SpreadsheetApp.flush();
  return {version: PHASE2A.VERSION, logCreated: !existing};
}

function buildOrRepairPhase2Log_(sheet, existed) {
  if (existed) {
    const current = sheet.getRange(1, 1, 1, PHASE2_LOG_HEADERS.length).getDisplayValues()[0];
    const hasData = sheet.getLastRow() > 1;
    const recognized = current.every((value, index) => value === PHASE2_LOG_HEADERS[index]);
    if (hasData && !recognized) throw new Error('Import Log exists with an unrecognized schema. Nothing was changed.');
  }
  ensurePhase2SheetSize_(sheet, PHASE2A.MAX_LOG_ROWS + 1, PHASE2_LOG_HEADERS.length);
  sheet.getRange(1, 1, 1, PHASE2_LOG_HEADERS.length).setValues([PHASE2_LOG_HEADERS]);
  styleTableHeader_(sheet.getRange(1, 1, 1, PHASE2_LOG_HEADERS.length));
  sheet.setFrozenRows(1);
  sheet.getRange(2, 3, PHASE2A.MAX_LOG_ROWS, 1).setNumberFormat('yyyy-mm-dd hh:mm:ss');
  sheet.setColumnWidth(1, 100); sheet.setColumnWidth(2, 250); sheet.setColumnWidth(3, 150);
  for (let column = 4; column <= PHASE2_LOG_HEADERS.length; column += 1) sheet.setColumnWidth(column, column === 21 ? 320 : 150);
  if (!sheet.getFilter()) sheet.getRange(1, 1, PHASE2A.MAX_LOG_ROWS + 1, PHASE2_LOG_HEADERS.length).createFilter();
  sheet.setTabColor(PHASE1.COLORS.navy);
  protectSheetWithInputs_(sheet, [], 'Phase 2 code-owned import audit log');
}

function ensurePhase2SheetSize_(sheet, rows, columns) {
  if (sheet.getMaxRows() < rows) sheet.insertRowsAfter(sheet.getMaxRows(), rows - sheet.getMaxRows());
  if (sheet.getMaxColumns() < columns) sheet.insertColumnsAfter(sheet.getMaxColumns(), columns - sheet.getMaxColumns());
  if (sheet.getMaxRows() > rows) sheet.deleteRows(rows + 1, sheet.getMaxRows() - rows);
  if (sheet.getMaxColumns() > columns) sheet.deleteColumns(columns + 1, sheet.getMaxColumns() - columns);
}

function applyPhase2VersionStamp_(ss) {
  const settings = requireSheet_(ss, 'Settings');
  settings.getRange('A21:B23').setValues([
    ['Phase 2 Version', PHASE2A.VERSION],
    ['Phase 2 Status', 'Installed — conversion, OCR, and deterministic import'],
    ['Phase 1 Integration', `Grading ${PHASE1.VERSION} / Phase 2 hooks ${PHASE1.PHASE2_HOOK_VERSION}`]
  ]);
  settings.getRange('A21:A23').setFontWeight('bold').setBackground(PHASE1.COLORS.lightGray);
  settings.getRange('B21:B23').setBackground(PHASE1.COLORS.lightGray);
}

function showPhase2ImportSidebar() {
  try {
    ensurePhase2Installed_(SpreadsheetApp.getActive());
    const html = HtmlService.createTemplateFromFile('DraftImport');
    html.fileLimitLabel = phase2FileLimitLabel_();
    html.version = PHASE2A.VERSION;
    SpreadsheetApp.getUi().showSidebar(html.evaluate().setTitle('Import Draft Data'));
  } catch (error) {
    SpreadsheetApp.getUi().alert('Phase 2b is not ready', error.message, SpreadsheetApp.getUi().ButtonSet.OK);
  }
}

function showPhase2ImportLog() {
  const ss = SpreadsheetApp.getActive();
  const sheet = ss.getSheetByName(PHASE2A.LOG_SHEET);
  if (!sheet) {
    SpreadsheetApp.getUi().alert('Import Log not installed', 'Run Install Phase 2 Components first.', SpreadsheetApp.getUi().ButtonSet.OK);
    return;
  }
  sheet.showSheet();
  ss.setActiveSheet(sheet);
}

function showPhase2SupportTabs_(ss) {
  const sheet = ss.getSheetByName(PHASE2A.LOG_SHEET);
  if (sheet) sheet.showSheet();
}

function hidePhase2SupportTabs_(ss) {
  const sheet = ss.getSheetByName(PHASE2A.LOG_SHEET);
  if (sheet) sheet.hideSheet();
}

function orderPhase2SupportSheets_(ss) {
  const sheet = ss.getSheetByName(PHASE2A.LOG_SHEET);
  if (!sheet) return;
  ss.setActiveSheet(sheet);
  ss.moveActiveSheet(ss.getSheets().length);
}

function getPhase2SidebarBootstrap() {
  const ss = SpreadsheetApp.getActive();
  ensurePhase2Installed_(ss);
  const settings = readSettings_(ss);
  const importTimes = phase2ImportTimestampsMap_(ss);
  const drafts = ss.getSheets().filter(sheet => /^Draft ([1-9]\d*)$/.test(sheet.getName()))
    .filter(sheet => sheet.getRange('A18').getDisplayValue().trim() === 'Round')
    .map(sheet => {
      const values = sheet.getRange(PHASE1.FIRST_PICK_ROW, 2, settings.numRounds, 4).getValues();
      const notes = sheet.getRange(PHASE1.FIRST_PICK_ROW, 3, settings.numRounds, 1).getNotes();
      const occupiedRounds = [];
      values.forEach((row, index) => {
        if (!row.some(value => value !== '' && value != null)) return;
        const priorId = phase2ImportIdFromNote_(notes[index][0]);
        occupiedRounds.push({round: index + 1, importId: priorId, timestamp: priorId ? (importTimes.get(priorId) || '') : ''});
      });
      return {
        tabName: sheet.getName(), draftName: text_(sheet.getRange('B3').getValue()) || sheet.getName(),
        slot: sheet.getRange('G3').getValue() === '' ? '' : Number(sheet.getRange('G3').getValue()),
        finished: sheet.getRange('B4').isChecked() === true, occupiedRounds
      };
    })
    .sort((a, b) => Number(a.tabName.split(' ')[1]) - Number(b.tabName.split(' ')[1]));
  const active = ss.getActiveSheet() && /^Draft ([1-9]\d*)$/.test(ss.getActiveSheet().getName()) ? ss.getActiveSheet().getName() : '';
  return {version: PHASE2A.VERSION, fileLimitBytes: PHASE2A.MAX_FILE_BYTES, fileLimitLabel: phase2FileLimitLabel_(),
    drafts, activeDraft: active, numTeams: settings.numTeams, numRounds: settings.numRounds};
}

function readPhase2File(payload) {
  const ss = SpreadsheetApp.getActive();
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(30000)) return {ok: false, state: 'Failed', message: 'Another import is using this workbook. Wait and try again.', records: [], reports: []};
  let importId = payload && payload.importId ? String(payload.importId) : Utilities.getUuid();
  let archiveId = '', artifactId = '', fileId = Utilities.getUuid();
  const target = payload && payload.targetDraft ? String(payload.targetDraft) : '';
  const parserMode = payload && payload.parserMode ? String(payload.parserMode) : '';
  const route = routePhase2File_(payload && payload.name, payload && payload.mimeType, payload && payload.size);
  const effectiveParserMode = route.mode === 'drive-sheet' ? 'Generic structured' :
    (route.mode === 'drive-ocr' ? 'ESPN layout' : parserMode);
  try {
    ensurePhase2Installed_(ss);
    const draft = requireValidPhase2Draft_(ss, target);
    ensurePhase2LogCapacity_(ss, 1);
    if (!route.ok) throw new Error(route.message);
    const upload = decodePhase2Upload_(payload);
    const archived = archivePhase2Upload_(upload.blob, importId, fileId);
    archiveId = archived.getId();
    // The archive Drive ID is the durable source-file identity used by preview,
    // commit authorization, and the append-only ledger.
    fileId = archiveId;
    const settings = readSettings_(ss);
    const context = {sourceFileId: fileId, sourceFileName: payload.name, sourceFileType: route.type,
      parserMode: effectiveParserMode, adapter: route.mode === 'structured' ? 'Structured' : (route.mode === 'text' ? 'HTML/Text' :
        (route.mode === 'drive-sheet' ? 'Drive Conversion' : 'Drive OCR')),
      numTeams: settings.numTeams, importId};
    let parsed;
    try {
      parsed = convertAndParsePhase2Upload_(upload, route, effectiveParserMode, context, getOrCreatePhase2ArchiveFolder_());
      artifactId = parsed.artifactId || '';
    } catch (error) {
      artifactId = error.phase2ArtifactId || '';
      throw error;
    }
    const references = readPhase2PlayerReferences_(ss);
    parsed.reports = (parsed.reports || []).map(report => {
      const slot = deriveDraftSlotPhase2_(report.records, draft.slot, settings.numTeams);
      return Object.assign({}, report, {records: reconcileProposedPicksPhase2_(report.records, references,
        {slot: slot.governingSlot, numTeams: settings.numTeams}), slot});
    });
    if (parsed.records && parsed.records.length) {
      const slot = deriveDraftSlotPhase2_(parsed.records, draft.slot, settings.numTeams);
      parsed.records = reconcileProposedPicksPhase2_(parsed.records, references, {slot: slot.governingSlot, numTeams: settings.numTeams});
      parsed.slot = slot;
    }
    const selected = parsed.reports.length === 1 ? parsed.reports[0].label : '';
    const result = {ok: true, importId, fileId, archiveId, artifactId, name: payload.name, state: parsed.state, route, message: parsed.message,
      records: parsed.records || [], reports: parsed.reports || [], slot: parsed.slot || (parsed.reports[0] ? parsed.reports[0].slot : {})};
    appendPhase2FileAttempt_(ss, result, target, effectiveParserMode, selected, parsed.message);
    return result;
  } catch (error) {
    if (ss.getSheetByName(PHASE2A.LOG_SHEET)) {
      try {
        ensurePhase2LogCapacity_(ss, 1);
        appendPhase2LogRows_(ss, [[
          'File Attempt', importId, new Date(), phase2DraftId_(target), target, '', effectiveParserMode, '',
          route.type || '', phase2AdapterLabel_(route), normalizePhase2Text_(payload && payload.name), archiveId,
          artifactId, '', '', '', '', '', '', 'Failed', error.message
        ]]);
      } catch (ignored) { /* The original error remains authoritative. */ }
    }
    return {ok: false, importId, fileId, archiveId, artifactId, name: payload && payload.name, state: 'Failed', route, message: error.message, records: [], reports: []};
  } finally {
    lock.releaseLock();
  }
}

function commitPhase2Import(request) {
  const ss = SpreadsheetApp.getActive();
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(30000)) throw new Error('Another import is writing to this workbook. Wait and try again.');
  try {
    ensurePhase2Installed_(ss);
    const importId = String(request && request.importId || '').trim();
    if (!importId) throw new Error('Import ID is missing. Reopen the sidebar and read the files again.');
    const target = String(request && request.targetDraft || '');
    const draft = requireValidPhase2Draft_(ss, target);
    if (draft.finished && request.confirmFinished !== true) return {ok: false, requiresFinishedConfirmation: true,
      message: `${target} is marked Draft Finished. Confirm before importing.`};
    const settings = readSettings_(ss);
    const approved = normalizeApprovedPhase2Records_(request.records || []);
    const authorizedFiles = authorizePhase2Sources_(ss, importId, target, approved);
    const validation = validatePreviewPhase2_(approved, settings.numRounds);
    if (!validation.ok) throw new Error(validation.errors.join('\n'));
    const slotDecision = resolveCommittedPhase2Slot_(approved, draft.slot, settings.numTeams, request.slotChoice);
    const references = readPhase2PlayerReferences_(ss);
    const reconciled = reconcileProposedPicksPhase2_(approved, references, {slot: slotDecision.governingSlot, numTeams: settings.numTeams});
    const postValidation = validatePreviewPhase2_(reconciled, settings.numRounds);
    if (!postValidation.ok) throw new Error(postValidation.errors.join('\n'));
    const occupied = phase2OccupiedConflicts_(ss, draft.sheet, reconciled, importId);
    if (occupied.conflicts.length) throw new Error(occupied.conflicts.join('\n'));
    const writes = reconciled.filter(record => !occupied.idempotentRounds.has(Number(record.round)));
    if (!writes.length) return {ok: true, idempotent: true, importId, written: 0, message: `Import ${importId} is already present; no duplicate rows were written.`};
    ensurePhase2LogCapacity_(ss, writes.length);
    const snapshot = snapshotPhase2Draft_(draft.sheet, settings.numRounds);
    try {
      writeApprovedPhase2Records_(draft.sheet, writes, importId, slotDecision.writeSlot, settings.numRounds);
      appendPhase2PickRows_(ss, writes, importId, target, authorizedFiles);
    } catch (error) {
      restorePhase2DraftSnapshot_(draft.sheet, snapshot);
      SpreadsheetApp.flush();
      throw new Error(`Import ${importId} was rolled back: ${error.message}`);
    }
    applyPhase2VersionStamp_(ss);
    let refresh;
    try { refresh = refreshAnalyzerCore_(ss); }
    catch (error) {
      return {ok: true, importId, written: writes.length, refreshFailed: true,
        message: `Import committed; Refresh failed: ${error.message}`};
    }
    return {ok: true, importId, written: writes.length, refreshFailed: false,
      message: `Imported ${writes.length} pick(s) into ${target}. ${refresh.message}`};
  } finally {
    lock.releaseLock();
  }
}

function normalizeApprovedPhase2Records_(records) {
  return records.filter(record => record && record.include !== false).map((record, index) => {
    const item = buildProposedPickPhase2_({round: record.round, overallPick: record.overallPick,
      player: record.player, position: record.position, team: record.team}, {
      sourceFileId: record.sourceFileId, sourceFileName: record.sourceFileName,
      sourceFileType: record.sourceFileType, adapter: record.adapter, parserMode: record.parserMode,
      selectedDraftReport: record.selectedDraftReport, sourceOrdinal: record.sourceOrdinal || index + 1
    });
    // Confidence and suggestions are never trusted from the editable browser preview;
    // the server recomputes both against current Player Reference data before writing.
    item.confidence = '';
    item.suggestions = [];
    item.rawRound = normalizePhase2Text_(record.rawRound || record.round);
    item.rawOverallPick = normalizePhase2Text_(record.rawOverallPick || record.overallPick);
    item.rawPlayer = normalizePlayerNamePhase2_(record.rawPlayer || record.player);
    item.rawPosition = normalizePhase2Text_(record.rawPosition || record.position);
    item.rawTeam = normalizePhase2Text_(record.rawTeam || record.team);
    return item;
  });
}

function resolveCommittedPhase2Slot_(records, existingSlot, numTeams, choice) {
  const decision = deriveDraftSlotPhase2_(records, existingSlot, numTeams);
  if (!decision.conflict) return {governingSlot: decision.governingSlot, writeSlot: decision.proposedSlot || ''};
  if (choice === 'existing' && phase2PositiveInteger_(existingSlot)) return {governingSlot: Number(existingSlot), writeSlot: ''};
  if (choice === 'imported' && phase2PositiveInteger_(decision.proposedSlot)) return {governingSlot: Number(decision.proposedSlot), writeSlot: Number(decision.proposedSlot)};
  throw new Error(`${decision.warning} Choose the existing or imported Draft Slot before approval.`);
}

function requireValidPhase2Draft_(ss, name) {
  if (!/^Draft ([1-9]\d*)$/.test(name)) throw new Error('Choose a valid Draft N tab.');
  const sheet = ss.getSheetByName(name);
  if (!sheet || sheet.getRange('A18').getDisplayValue().trim() !== 'Round') throw new Error(`${name} structure is not recognized.`);
  const slotRaw = sheet.getRange('G3').getValue();
  return {sheet, slot: slotRaw === '' ? '' : Number(slotRaw), finished: sheet.getRange('B4').isChecked() === true};
}

function ensurePhase2Installed_(ss) {
  const log = ss.getSheetByName(PHASE2A.LOG_SHEET);
  if (!log) throw new Error('Run Fantasy Analyzer → Install Phase 2 Components first.');
  const headers = log.getRange(1, 1, 1, PHASE2_LOG_HEADERS.length).getDisplayValues()[0];
  if (!headers.every((value, index) => value === PHASE2_LOG_HEADERS[index])) throw new Error('Import Log schema is not recognized.');
  return log;
}

function getOrCreatePhase2ArchiveFolder_() {
  const properties = PropertiesService.getDocumentProperties();
  const stored = properties.getProperty(PHASE2A.ARCHIVE_PROPERTY);
  if (stored) {
    try { return DriveApp.getFolderById(stored); } catch (ignored) { properties.deleteProperty(PHASE2A.ARCHIVE_PROPERTY); }
  }
  const folder = DriveApp.createFolder(PHASE2A.ARCHIVE_FOLDER);
  properties.setProperty(PHASE2A.ARCHIVE_PROPERTY, folder.getId());
  return folder;
}

function archivePhase2Upload_(blob, importId, fileId) {
  const folder = getOrCreatePhase2ArchiveFolder_();
  const safeName = phase2SafeFileName_(blob.getName());
  const archived = folder.createFile(blob.copyBlob().setName(`${importId}__${fileId}__${safeName}`));
  archived.setDescription(`Fantasy Football Draft Analyzer Phase 2 private import archive. Import ID: ${importId}`);
  return archived;
}

function phase2SafeFileName_(name) {
  const safe = normalizePhase2Text_(name).replace(/[\\/:*?"<>|\u0000-\u001F]/g, '_').slice(0, 180);
  return safe || 'upload';
}

function readPhase2PlayerReferences_(ss) {
  return requireSheet_(ss, 'Player Reference').getRange(2, 1, PHASE1.MAX_PLAYER_ROWS, 3).getValues()
    .filter(row => normalizePlayerNamePhase2_(row[0]))
    .map(row => ({name: row[0], position: row[1], team: row[2]}));
}

function phase2OccupiedConflicts_(ss, sheet, records, importId) {
  const conflicts = [], idempotentRounds = new Set();
  records.forEach(record => {
    const rowNumber = PHASE1.FIRST_PICK_ROW + Number(record.round) - 1;
    const existing = sheet.getRange(rowNumber, 2, 1, 4).getValues()[0];
    const note = sheet.getRange(rowNumber, 3).getNote() || '';
    const proposed = [record.overallPick || '', record.player, record.position || '', record.team || ''];
    if (!existing.some(value => value !== '' && value != null)) return;
    const sameValues = existing.every((value, index) => String(value == null ? '' : value) === String(proposed[index]));
    if (sameValues && note.includes(`Phase 2 Import ID: ${importId}`)) { idempotentRounds.add(Number(record.round)); return; }
    const prior = phase2ImportIdFromNote_(note);
    const timestamp = prior ? findPhase2ImportTimestamp_(ss, prior) : '';
    const audit = prior ? ` Prior Import ID: ${prior}${timestamp ? ` (${timestamp})` : ''}.` : '';
    conflicts.push(`${sheet.getName()} round ${record.round} is occupied.${audit}`);
  });
  return {conflicts, idempotentRounds};
}

function phase2ImportIdFromNote_(note) {
  const match = String(note || '').match(/Phase 2 Import ID:\s*([^\s]+)/);
  return match ? match[1] : '';
}

function phase2NoteWithoutImportIds_(note) {
  return String(note || '').split(/\r?\n/)
    .filter(line => !/^\s*Phase 2 Import ID:\s*/i.test(line))
    .join('\n').trim();
}

function findPhase2ImportTimestamp_(ss, importId) {
  return phase2ImportTimestampsMap_(ss).get(importId) || '';
}

function authorizePhase2Sources_(ss, importId, target, records) {
  const log = ensurePhase2Installed_(ss);
  const authorized = new Map();
  if (log.getLastRow() >= 2) {
    log.getRange(2, 1, log.getLastRow() - 1, 20).getDisplayValues().forEach(row => {
      if (row[0] !== 'File Attempt' || row[1] !== importId || row[4] !== target || !row[11] || row[19] !== 'Parsed') return;
      authorized.set(row[11], {fileId: row[11], archiveId: row[11], artifactId: row[12], name: row[10], parserMode: row[6],
        selectedDraftReport: row[7], sourceFileType: row[8], adapter: row[9]});
    });
  }
  const missing = Array.from(new Set((records || []).map(record => String(record.sourceFileId || ''))
    .filter(fileId => !fileId || !authorized.has(fileId))));
  if (missing.length) throw new Error('One or more preview rows are not tied to a file archived for this import and target draft. Read the files again.');
  return Array.from(authorized.values());
}

function phase2ImportTimestampsMap_(ss) {
  const log = ensurePhase2Installed_(ss);
  const lastRow = log.getLastRow();
  const map = new Map();
  if (lastRow < 2) return map;
  log.getRange(2, 2, lastRow - 1, 2).getDisplayValues().forEach(row => {
    if (row[0] && !map.has(row[0])) map.set(row[0], row[1]);
  });
  return map;
}

function snapshotPhase2Draft_(sheet, numRounds) {
  const range = sheet.getRange(PHASE1.FIRST_PICK_ROW, 2, numRounds, 4);
  return {slot: sheet.getRange('G3').getValue(), values: range.getValues(),
    notes: sheet.getRange(PHASE1.FIRST_PICK_ROW, 3, numRounds, 1).getNotes()};
}

function restorePhase2DraftSnapshot_(sheet, snapshot) {
  sheet.getRange('G3').setValue(snapshot.slot);
  sheet.getRange(PHASE1.FIRST_PICK_ROW, 2, snapshot.values.length, 4).setValues(snapshot.values);
  sheet.getRange(PHASE1.FIRST_PICK_ROW, 3, snapshot.notes.length, 1).setNotes(snapshot.notes);
}

function writeApprovedPhase2Records_(sheet, records, importId, writeSlot, numRounds) {
  const values = sheet.getRange(PHASE1.FIRST_PICK_ROW, 2, numRounds, 4).getValues();
  const notes = sheet.getRange(PHASE1.FIRST_PICK_ROW, 3, numRounds, 1).getNotes();
  records.forEach(record => {
    const index = Number(record.round) - 1;
    values[index] = [record.overallPick || '', record.player, record.position || '', record.team || ''];
    const existing = phase2NoteWithoutImportIds_(notes[index][0]);
    notes[index][0] = [existing, `Phase 2 Import ID: ${importId}`].filter(Boolean).join('\n');
  });
  if (writeSlot) sheet.getRange('G3').setValue(writeSlot);
  sheet.getRange(PHASE1.FIRST_PICK_ROW, 2, numRounds, 4).setValues(values);
  sheet.getRange(PHASE1.FIRST_PICK_ROW, 3, numRounds, 1).setNotes(notes);
}

function appendPhase2FileAttempt_(ss, result, target, parserMode, selectedReport, warning) {
  appendPhase2LogRows_(ss, [[
    'File Attempt', result.importId, new Date(), phase2DraftId_(target), target, '', parserMode,
    selectedReport || '', result.route.type || '', phase2AdapterLabel_(result.route),
    result.name || '', result.archiveId || '', result.artifactId || '', '', '', '', '', '', '',
    'Parsed', warning || ''
  ]]);
}

function appendPhase2PickRows_(ss, records, importId, target, files) {
  const fileMap = new Map((files || []).map(file => [String(file.fileId || ''), file]));
  const rows = records.map(record => {
    const file = fileMap.get(String(record.sourceFileId || '')) || {};
    return [
      'Pick Write', importId, new Date(), phase2DraftId_(target), target, Number(record.round),
      record.parserMode || '', record.selectedDraftReport || file.selectedDraftReport || '',
      record.sourceFileType || '', record.adapter || '', record.sourceFileName || file.name || '',
      file.archiveId || '', file.artifactId || '', record.sourceOrdinal || '', record.rawPlayer || '', record.player,
      record.position || '', record.team || '', record.confidence || '', 'Committed', (record.warnings || []).join(' | ')
    ];
  });
  appendPhase2LogRows_(ss, rows);
}

function phase2AdapterLabel_(route) {
  if (!route) return '';
  if (route.mode === 'structured') return 'Structured';
  if (route.mode === 'text') return 'HTML/Text';
  if (route.mode === 'drive-sheet') return 'Drive Conversion';
  if (route.mode === 'drive-ocr') return 'Drive OCR';
  return route.mode || '';
}

function appendPhase2LogRows_(ss, rows) {
  if (!rows.length) return;
  const sheet = ensurePhase2Installed_(ss);
  ensurePhase2LogCapacity_(ss, rows.length);
  const next = Math.max(2, sheet.getLastRow() + 1);
  sheet.getRange(next, 1, rows.length, PHASE2_LOG_HEADERS.length).setValues(rows);
}

function ensurePhase2LogCapacity_(ss, requiredRows) {
  const sheet = ensurePhase2Installed_(ss);
  const used = Math.max(0, sheet.getLastRow() - 1);
  if (used + Number(requiredRows) > PHASE2A.MAX_LOG_ROWS) {
    throw new Error(`Import Log capacity of ${PHASE2A.MAX_LOG_ROWS} data rows would be exceeded. No rows were truncated.`);
  }
}

function phase2DraftId_(tabName) {
  const match = String(tabName || '').match(/^Draft ([1-9]\d*)$/);
  return match ? `D${match[1]}` : '';
}

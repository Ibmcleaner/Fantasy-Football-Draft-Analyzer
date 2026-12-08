/** Fantasy Football Draft Analyzer — Phase 2b v2b.0.4 file adapters. */

function parsePhase2Content_(route, content, parserMode, context) {
  if (!route || !route.ok) throw new Error(route && route.message ? route.message : 'File route is invalid.');
  if (route.mode === 'drive-sheet' || route.mode === 'drive-ocr') {
    throw new Error(`${route.type} must pass through its Phase 2b Drive adapter before parsing.`);
  }
  const mode = String(parserMode || '').toLowerCase();
  const baseContext = Object.assign({}, context || {}, {
    sourceFileType: route.type,
    adapter: route.mode === 'structured' ? 'Structured' : 'HTML/Text',
    parserMode: route.mode === 'structured' ? 'Generic structured' : 'ESPN layout'
  });
  if (route.type === 'CSV' || route.type === 'TSV') {
    const result = parseStructuredDraftPhase2_(content, route.type === 'CSV' ? ',' : '\t', baseContext);
    return {state: 'Ready', message: '', reports: [], records: result.records, headers: result.headers};
  }
  if (route.type === 'TXT' || route.type === 'HTML') {
    if (mode !== 'espn layout') throw new Error(`${route.type} requires parser mode ESPN layout.`);
    if (route.type === 'TXT' && String(content || '').includes('\uFFFD')) throw new Error('TXT could not be decoded as valid UTF-8 text.');
    const parsed = extractEspnReportsPhase2_(content, route.type === 'HTML', baseContext);
    return {
      state: parsed.requiresSelection ? 'Ready' : 'Ready',
      message: parsed.requiresSelection ? 'Choose one detected Draft Report.' : '',
      reports: parsed.reports,
      records: parsed.requiresSelection ? [] : parsed.reports[0].records
    };
  }
  throw new Error(`No Phase 2 adapter is available for ${route.type}.`);
}

function convertAndParsePhase2Upload_(upload, route, parserMode, context, archiveFolder) {
  if (!upload || !upload.blob) throw new Error('Decoded upload is missing for Phase 2b conversion.');
  if (!route || !route.ok) throw new Error(route && route.message ? route.message : 'File route is invalid.');
  if (route.mode === 'drive-sheet') return convertSpreadsheetPhase2_(upload.blob, route, context, archiveFolder);
  if (route.mode === 'drive-ocr') return convertOcrPhase2_(upload.blob, route, parserMode, context, archiveFolder);
  const parsed = parsePhase2Content_(route, upload.text, parserMode, context);
  return Object.assign({}, parsed, {artifactId: '', artifactName: ''});
}

function convertSpreadsheetPhase2_(blob, route, context, archiveFolder) {
  requireAdvancedDrivePhase2_();
  const folder = archiveFolder || getOrCreatePhase2ArchiveFolder_();
  const artifact = createDriveArtifactPhase2_(blob, route, context, folder,
    'application/vnd.google-apps.spreadsheet', 'Converted Sheet', {});
  try {
    const converted = SpreadsheetApp.openById(artifact.id);
    const sheets = converted.getSheets();
    if (sheets.length > PHASE2A.MAX_SOURCE_SHEETS) {
      throw new Error(`Converted workbook has ${sheets.length} worksheets; the limit is ${PHASE2A.MAX_SOURCE_SHEETS}.`);
    }
    const candidates = sheets.map(sheet => {
      const rows = sheet.getLastRow();
      const columns = sheet.getLastColumn();
      if (!rows || !columns) return {name: sheet.getName(), values: []};
      if (rows > PHASE2A.MAX_CONVERTED_ROWS || columns > PHASE2A.MAX_CONVERTED_COLUMNS) {
        throw new Error(`Worksheet "${sheet.getName()}" is ${rows} rows by ${columns} columns; the Phase 2b limit is ${PHASE2A.MAX_CONVERTED_ROWS} by ${PHASE2A.MAX_CONVERTED_COLUMNS}.`);
      }
      return {name: sheet.getName(), values: sheet.getRange(1, 1, rows, columns).getDisplayValues()};
    });
    const selected = selectConvertedDraftSheetPhase2_(candidates, Object.assign({}, context || {}, {
      adapter: 'Drive Conversion', parserMode: 'Generic structured'
    }));
    return {state: 'Ready', message: `Converted worksheet: ${selected.sheetName}.`, reports: [],
      records: selected.records, headers: selected.headers, artifactId: artifact.id, artifactName: artifact.name};
  } catch (error) {
    error.phase2ArtifactId = artifact.id;
    throw error;
  }
}

function selectConvertedDraftSheetPhase2_(sheets, context) {
  const candidates = [];
  (sheets || []).forEach(sheet => {
    try {
      const parsed = parseStructuredValuesPhase2_(sheet.values || [], Object.assign({}, context || {}, {sourceSheetName: sheet.name}));
      const usable = parsed.records.filter(record => record.round && record.player).length;
      if (usable) candidates.push({sheetName: sheet.name, records: parsed.records, headers: parsed.headers,
        usable, headerCount: Object.keys(parsed.headers.mapping || {}).length});
    } catch (ignored) { /* A non-draft worksheet is not a conversion failure. */ }
  });
  if (!candidates.length) throw new Error('No worksheet contains recognizable Round/Overall Pick and Player headers.');
  candidates.sort((a, b) => b.usable - a.usable || b.headerCount - a.headerCount || a.sheetName.localeCompare(b.sheetName));
  const best = candidates[0];
  const tied = candidates.filter(candidate => candidate.usable === best.usable && candidate.headerCount === best.headerCount);
  if (tied.length > 1) {
    throw new Error(`More than one worksheet is an equally plausible draft source: ${tied.map(item => item.sheetName).join(', ')}.`);
  }
  return best;
}

function parseStructuredValuesPhase2_(values, context) {
  const rows = (values || []).map(row => Array.isArray(row) ? row : []);
  if (!rows.length) throw new Error('Converted worksheet is empty.');
  const scanLimit = Math.min(rows.length, 25);
  let headerIndex = -1, headers = null;
  for (let index = 0; index < scanLimit; index += 1) {
    try {
      const candidate = mapStructuredHeadersPhase2_(rows[index]);
      if (!candidate.missing.length) { headerIndex = index; headers = candidate; break; }
    } catch (ignored) { /* Keep scanning for one unambiguous header row. */ }
  }
  if (headerIndex < 0) throw new Error('Recognizable structured headers were not found in the first 25 worksheet rows.');
  const records = rows.slice(headerIndex + 1).filter(row => row.some(cell => normalizePhase2Text_(cell))).map((row, index) => {
    const get = field => headers.mapping[field] == null ? '' : row[headers.mapping[field]];
    const proposed = buildProposedPickPhase2_({round: get('round'), overallPick: get('overallPick'),
      player: get('player'), position: get('position'), team: get('team')},
      Object.assign({}, context || {}, {sourceOrdinal: headerIndex + index + 2}));
    if (!proposed.round && proposed.overallPick) {
      const numTeams = phase2PositiveInteger_((context || {}).numTeams);
      if (numTeams) proposed.round = Math.ceil(proposed.overallPick / numTeams);
      else proposed.warnings.push('Round could not be derived from Overall Pick without the league team count.');
      proposed.valid = Boolean(proposed.round && proposed.player);
    }
    return proposed;
  });
  return {records, headers: Object.assign({}, headers, {headerRow: headerIndex + 1})};
}

function convertOcrPhase2_(blob, route, parserMode, context, archiveFolder) {
  const mode = String(parserMode || '').toLowerCase();
  if (mode !== 'espn layout') throw new Error(`${route.type} OCR requires parser mode ESPN layout in Phase 2b.`);
  requireAdvancedDrivePhase2_();
  const folder = archiveFolder || getOrCreatePhase2ArchiveFolder_();
  const artifact = createDriveArtifactPhase2_(blob, route, context, folder,
    'application/vnd.google-apps.document', 'OCR Document', {ocrLanguage: 'en'});
  try {
    const text = readOcrDocumentTextPhase2_(artifact.id);
    if (!normalizePhase2Text_(text)) throw new Error('Drive OCR produced no readable text.');
    if (text.length > PHASE2A.MAX_OCR_TEXT_CHARS) {
      throw new Error(`Drive OCR produced ${text.length} characters; the Phase 2b limit is ${PHASE2A.MAX_OCR_TEXT_CHARS}.`);
    }
    const preparedText = normalizeOcrTextPhase2_(text);
    const parsed = extractEspnReportsPhase2_(preparedText, false, Object.assign({}, context || {}, {
      adapter: 'Drive OCR', parserMode: 'ESPN layout'
    }));
    return {state: 'Ready', message: parsed.requiresSelection ? 'Choose one detected Draft Report.' : '',
      reports: parsed.reports, records: parsed.requiresSelection ? [] : parsed.reports[0].records,
      artifactId: artifact.id, artifactName: artifact.name};
  } catch (error) {
    error.phase2ArtifactId = artifact.id;
    throw error;
  }
}

function readOcrDocumentTextPhase2_(documentId) {
  const document = DocumentApp.openById(documentId);
  const body = document && document.getBody();
  return body ? body.getText() : '';
}

function normalizeOcrTextPhase2_(text) {
  const separated = String(text || '').replace(/\r\n?/g, '\n')
    .replace(/\b(my draft report card|report card|my roster|league grades)\b/gi, '\n$1\n')
    .replace(/\bround\s+(\d+)\b/gi, '\nRound $1\n')
    .replace(/\bpick\s+(\d+)\b/gi, '\nPick $1\n');
  const lines = separated.split('\n').map(normalizePhase2Text_).filter(Boolean);
  const output = [];
  lines.forEach(line => {
    const row = line.match(/^(.*?)\s+(QB|RB|WR|TE|K|PK|D\s*\/?\s*ST|DST|DEF)\s+([A-Z]{2,3})$/i);
    if (!row || !normalizePlayerNamePhase2_(row[1])) { output.push(line); return; }
    output.push(normalizePlayerNamePhase2_(row[1]), normalizePositionPhase2_(row[2]).value || row[2], row[3].toUpperCase());
  });
  return output.join('\n');
}

function createDriveArtifactPhase2_(blob, route, context, folder, targetMimeType, label, options) {
  const importId = normalizePhase2Text_((context || {}).importId) || 'import';
  const sourceName = phase2SafeFileName_((context || {}).sourceFileName || blob.getName());
  const artifactName = `${importId}__${label.replace(/\s+/g, '_')}__${sourceName}`.slice(0, 220);
  const metadata = {name: artifactName, mimeType: targetMimeType, parents: [folder.getId()],
    description: `Fantasy Football Draft Analyzer Phase 2b ${label}. Import ID: ${importId}. Source type: ${route.type}.`};
  const media = blob.copyBlob().setContentType(phase2SourceMimeType_(route.type));
  const created = Drive.Files.create(metadata, media, Object.assign({fields: 'id,name,mimeType'}, options || {}));
  if (!created || !created.id) throw new Error(`Drive did not return an ID for the Phase 2b ${label}.`);
  return {id: created.id, name: created.name || artifactName};
}

function phase2SourceMimeType_(type) {
  const types = {
    XLS: 'application/vnd.ms-excel',
    XLSX: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ODS: 'application/vnd.oasis.opendocument.spreadsheet',
    PNG: 'image/png', JPG: 'image/jpeg', GIF: 'image/gif', BMP: 'image/bmp', PDF: 'application/pdf'
  };
  const mime = types[String(type || '').toUpperCase()];
  if (!mime) throw new Error(`No Phase 2b source MIME type is configured for ${type || '(blank)'}.`);
  return mime;
}

function requireAdvancedDrivePhase2_() {
  if (typeof Drive === 'undefined' || !Drive.Files || !Drive.About ||
      typeof Drive.Files.create !== 'function' || typeof Drive.About.get !== 'function') {
    throw new Error('Phase 2b requires the Advanced Drive service (Drive API v3). Enable it and try again.');
  }
}

function validatePhase2bDriveSupport_() {
  requireAdvancedDrivePhase2_();
  const about = Drive.About.get({fields: 'importFormats'});
  const formats = about && about.importFormats ? about.importFormats : {};
  const targetSheet = 'application/vnd.google-apps.spreadsheet';
  const targetDoc = 'application/vnd.google-apps.document';
  const required = [
    [['application/vnd.ms-excel'], targetSheet, 'XLS'],
    [['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'], targetSheet, 'XLSX'],
    [['application/vnd.oasis.opendocument.spreadsheet'], targetSheet, 'ODS'],
    [['image/png'], targetDoc, 'PNG'], [['image/jpeg'], targetDoc, 'JPG'],
    [['image/gif'], targetDoc, 'GIF'], [['image/bmp', 'image/x-ms-bmp'], targetDoc, 'BMP'],
    [['application/pdf'], targetDoc, 'PDF']
  ];
  const missing = required.filter(item => !item[0].some(sourceMime => (formats[sourceMime] || []).includes(item[1]))).map(item => item[2]);
  if (missing.length) throw new Error(`This Google Drive account does not currently advertise Phase 2b conversion support for: ${missing.join(', ')}.`);
  return {ok: true, checked: required.map(item => item[2])};
}

function selectEspnReportPhase2_(parsedFile, reportId) {
  const reports = parsedFile && Array.isArray(parsedFile.reports) ? parsedFile.reports : [];
  const selected = reports.find(report => report.id === reportId);
  if (!selected) throw new Error('Select a valid Draft Report before previewing picks.');
  return {reportId: selected.id, reportLabel: selected.label, records: selected.records};
}

function decodePhase2Upload_(payload) {
  if (!payload || payload.encoding !== 'base64') throw new Error('File payload encoding must be base64.');
  const base64 = String(payload.base64 || '').replace(/^data:[^;]+;base64,/, '');
  if (!base64) throw new Error('File payload is empty.');
  const bytes = Utilities.base64Decode(base64);
  if (bytes.length !== Number(payload.size)) throw new Error(`Uploaded byte count ${bytes.length} does not match declared size ${payload.size}.`);
  const blob = Utilities.newBlob(bytes, String(payload.mimeType || 'application/octet-stream'), String(payload.name || 'upload'));
  return {bytes, blob, text: blob.getDataAsString('UTF-8')};
}

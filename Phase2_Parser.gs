/**
 * Fantasy Football Draft Analyzer — Phase 2b pure parser and normalization layer.
 * Project label: Automation and Review
 * Version: 2b.0.4 preview slot-validation correction candidate
 *
 * This file contains no Spreadsheet, Drive, or UI calls. All functions are kept pure so the
 * Node regression suite can test the same code that Apps Script runs.
 */

const PHASE2A = Object.freeze({
  VERSION: '2b.0.4',
  LOG_SHEET: 'Import Log',
  ARCHIVE_FOLDER: 'Fantasy Football Draft Analyzer — Private Import Archive',
  ARCHIVE_PROPERTY: 'PHASE2A_ARCHIVE_FOLDER_ID',
  MAX_LOG_ROWS: 5000,
  MAX_FILE_BYTES: 10 * 1024 * 1024,
  MAX_CONVERTED_ROWS: 500,
  MAX_CONVERTED_COLUMNS: 50,
  MAX_SOURCE_SHEETS: 25,
  MAX_OCR_TEXT_CHARS: 250000,
  POSITION_VALUES: Object.freeze(['QB', 'RB', 'WR', 'TE', 'K', 'D/ST']),
  FILE_TYPES: Object.freeze({
    csv: Object.freeze({type: 'CSV', phase: '2a', mode: 'structured'}),
    tsv: Object.freeze({type: 'TSV', phase: '2a', mode: 'structured'}),
    txt: Object.freeze({type: 'TXT', phase: '2a', mode: 'text'}),
    html: Object.freeze({type: 'HTML', phase: '2a', mode: 'text'}),
    htm: Object.freeze({type: 'HTML', phase: '2a', mode: 'text'}),
    xls: Object.freeze({type: 'XLS', phase: '2b', mode: 'drive-sheet'}),
    xlsx: Object.freeze({type: 'XLSX', phase: '2b', mode: 'drive-sheet'}),
    ods: Object.freeze({type: 'ODS', phase: '2b', mode: 'drive-sheet'}),
    png: Object.freeze({type: 'PNG', phase: '2b', mode: 'drive-ocr'}),
    jpg: Object.freeze({type: 'JPG', phase: '2b', mode: 'drive-ocr'}),
    jpeg: Object.freeze({type: 'JPG', phase: '2b', mode: 'drive-ocr'}),
    gif: Object.freeze({type: 'GIF', phase: '2b', mode: 'drive-ocr'}),
    bmp: Object.freeze({type: 'BMP', phase: '2b', mode: 'drive-ocr'}),
    pdf: Object.freeze({type: 'PDF', phase: '2b', mode: 'drive-ocr'})
  }),
  HEADER_SYNONYMS: Object.freeze({
    round: Object.freeze(['round', 'rd', 'r']),
    overallPick: Object.freeze(['overall pick', 'overall', 'pick', 'pick no', 'pick number']),
    player: Object.freeze(['player', 'player name', 'name']),
    position: Object.freeze(['position', 'pos']),
    team: Object.freeze(['nfl team', 'team', 'tm'])
  })
});

const PHASE2_NFL_TEAMS = Object.freeze({
  'arizona cardinals': 'ARI', 'atlanta falcons': 'ATL', 'baltimore ravens': 'BAL',
  'buffalo bills': 'BUF', 'carolina panthers': 'CAR', 'chicago bears': 'CHI',
  'cincinnati bengals': 'CIN', 'cleveland browns': 'CLE', 'dallas cowboys': 'DAL',
  'denver broncos': 'DEN', 'detroit lions': 'DET', 'green bay packers': 'GB',
  'houston texans': 'HOU', 'indianapolis colts': 'IND', 'jacksonville jaguars': 'JAX',
  'kansas city chiefs': 'KC', 'las vegas raiders': 'LV', 'los angeles chargers': 'LAC',
  'los angeles rams': 'LAR', 'miami dolphins': 'MIA', 'minnesota vikings': 'MIN',
  'new england patriots': 'NE', 'new orleans saints': 'NO', 'new york giants': 'NYG',
  'new york jets': 'NYJ', 'philadelphia eagles': 'PHI', 'pittsburgh steelers': 'PIT',
  'san francisco 49ers': 'SF', 'seattle seahawks': 'SEA', 'tampa bay buccaneers': 'TB',
  'tennessee titans': 'TEN', 'washington commanders': 'WAS',
  'ari': 'ARI', 'atl': 'ATL', 'bal': 'BAL', 'buf': 'BUF', 'car': 'CAR', 'chi': 'CHI',
  'cin': 'CIN', 'cle': 'CLE', 'dal': 'DAL', 'den': 'DEN', 'det': 'DET', 'gb': 'GB',
  'hou': 'HOU', 'ind': 'IND', 'jax': 'JAX', 'jac': 'JAX', 'kc': 'KC', 'lv': 'LV',
  'lac': 'LAC', 'lar': 'LAR', 'mia': 'MIA', 'min': 'MIN', 'ne': 'NE', 'no': 'NO',
  'nyg': 'NYG', 'nyj': 'NYJ', 'phi': 'PHI', 'pit': 'PIT', 'sf': 'SF', 'sea': 'SEA',
  'tb': 'TB', 'ten': 'TEN', 'was': 'WAS', 'wsh': 'WAS'
});

function routePhase2File_(name, mimeType, size) {
  const safeName = String(name || '').trim();
  const extensionMatch = safeName.toLowerCase().match(/\.([a-z0-9]+)$/);
  const extension = extensionMatch ? extensionMatch[1] : '';
  const route = PHASE2A.FILE_TYPES[extension];
  if (!route) return {ok: false, extension, state: 'Failed', message: `Unsupported file type: ${extension ? `.${extension}` : 'no extension'}.`};
  if (!Number.isFinite(Number(size)) || Number(size) < 0) return {ok: false, extension, state: 'Failed', message: 'File size is missing or invalid.'};
  if (Number(size) > PHASE2A.MAX_FILE_BYTES) {
    return {ok: false, extension, state: 'Failed', message: `File exceeds the configured ${phase2FileLimitLabel_()} limit.`};
  }
  const mime = String(mimeType || '').toLowerCase();
  if (mime && !mimeMatchesPhase2Route_(extension, mime)) {
    return {ok: false, extension, state: 'Failed', message: `File extension .${extension} does not match reported type ${mimeType}.`};
  }
  return {
    ok: true, extension, type: route.type, mode: route.mode, phase: route.phase,
    state: 'Ready',
    message: ''
  };
}

function mimeMatchesPhase2Route_(extension, mime) {
  if (!mime || mime === 'application/octet-stream') return true;
  const groups = {
    csv: ['text/csv', 'application/csv', 'application/vnd.ms-excel', 'text/plain'],
    tsv: ['text/tab-separated-values', 'text/tsv', 'text/plain'],
    txt: ['text/plain'],
    html: ['text/html', 'application/xhtml+xml', 'text/plain'],
    htm: ['text/html', 'application/xhtml+xml', 'text/plain'],
    xls: ['application/vnd.ms-excel', 'application/octet-stream'],
    xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip', 'application/octet-stream'],
    ods: ['application/vnd.oasis.opendocument.spreadsheet', 'application/zip', 'application/octet-stream'],
    png: ['image/png'], jpg: ['image/jpeg'], jpeg: ['image/jpeg'], gif: ['image/gif'], bmp: ['image/bmp', 'image/x-ms-bmp'],
    pdf: ['application/pdf']
  };
  return (groups[extension] || []).includes(mime);
}

function phase2FileLimitLabel_() {
  const mb = PHASE2A.MAX_FILE_BYTES / (1024 * 1024);
  return `${Number.isInteger(mb) ? mb : mb.toFixed(1)} MB`;
}

function normalizePhase2Text_(value) {
  return decodePhase2HtmlEntities_(String(value == null ? '' : value))
    .replace(/[\u2018\u2019\u201A\u201B\u2032\uFF07]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F\u2033\uFF02]/g, '"')
    .replace(/[\u2010\u2011\u2012\u2013\u2014\u2212]/g, '-')
    .replace(/[\u00A0\u2007\u202F]/g, ' ')
    .replace(/[\t\f\v ]+/g, ' ')
    .trim();
}

function normalizePlayerNamePhase2_(value) {
  return normalizePhase2Text_(value).replace(/\s+/g, ' ');
}

function playerMatchKeyPhase2_(value) {
  return normalizePlayerNamePhase2_(value).toLowerCase();
}

function normalizePositionPhase2_(value) {
  const raw = normalizePhase2Text_(value);
  if (!raw) return {value: '', warning: ''};
  const key = raw.toUpperCase().replace(/\s+/g, '');
  const map = {QB: 'QB', RB: 'RB', WR: 'WR', TE: 'TE', K: 'K', PK: 'K', 'D/ST': 'D/ST', DST: 'D/ST', 'D-ST': 'D/ST', DEF: 'D/ST'};
  return map[key]
    ? {value: map[key], warning: ''}
    : {value: '', warning: `Unrecognized position "${raw}"; Position left blank.`};
}

function normalizeNflTeamPhase2_(value) {
  const raw = normalizePhase2Text_(value);
  if (!raw) return '';
  return PHASE2_NFL_TEAMS[raw.toLowerCase().replace(/\.$/, '')] || raw;
}

function decodePhase2HtmlEntities_(value) {
  const named = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' '};
  return String(value || '').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity) => {
    const lower = entity.toLowerCase();
    if (lower[0] !== '#') return named[lower] == null ? match : named[lower];
    const number = lower.startsWith('#x') ? parseInt(lower.slice(2), 16) : parseInt(lower.slice(1), 10);
    return Number.isFinite(number) ? String.fromCodePoint(number) : match;
  });
}

function htmlToSafeTextPhase2_(html) {
  return decodePhase2HtmlEntities_(String(html || ''))
    .replace(/<!--[\s\S]*?-->/g, '\n')
    .replace(/<(script|style|noscript|svg|head|form|iframe|object)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '\n')
    .replace(/<(br|hr)\b[^>]*\/?\s*>/gi, '\n')
    .replace(/<\/(td|th|tr|table|div|p|section|article|li|h[1-6]|span)\s*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(normalizePhase2Text_)
    .filter(Boolean)
    .join('\n');
}

function parseDelimitedPhase2_(text, delimiter) {
  const rows = [];
  let row = [], field = '', quoted = false;
  const source = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') { field += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (quoted) throw new Error('Structured file has an unclosed quoted field.');
  if (field !== '' || row.length) { row.push(field.replace(/\r$/, '')); rows.push(row); }
  return rows.filter(item => item.some(cell => normalizePhase2Text_(cell)));
}

function mapStructuredHeadersPhase2_(headerRow) {
  const normalized = headerRow.map(value => normalizePhase2Text_(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim());
  const mapping = {};
  Object.entries(PHASE2A.HEADER_SYNONYMS).forEach(([field, synonyms]) => {
    const indexes = normalized.map((header, index) => synonyms.includes(header) ? index : -1).filter(index => index >= 0);
    if (indexes.length > 1) throw new Error(`Structured file has more than one ${field} column.`);
    if (indexes.length === 1) mapping[field] = indexes[0];
  });
  const missing = [];
  if (mapping.player == null) missing.push('Player');
  if (mapping.round == null && mapping.overallPick == null) missing.push('Round or Overall Pick');
  return {mapping, found: headerRow.map(normalizePhase2Text_), missing};
}

function parseStructuredDraftPhase2_(text, delimiter, context) {
  const rows = parseDelimitedPhase2_(text, delimiter);
  if (!rows.length) throw new Error('Structured file is empty.');
  const headers = mapStructuredHeadersPhase2_(rows[0]);
  if (headers.missing.length) {
    throw new Error(`Required headers not found: ${headers.missing.join(', ')}. Found: ${headers.found.join(', ') || '(none)'}.`);
  }
  const records = rows.slice(1).filter(row => row.some(cell => normalizePhase2Text_(cell))).map((row, index) => {
    const get = field => headers.mapping[field] == null ? '' : row[headers.mapping[field]];
    const proposed = buildProposedPickPhase2_({
      round: get('round'), overallPick: get('overallPick'), player: get('player'),
      position: get('position'), team: get('team')
    }, Object.assign({}, context || {}, {sourceOrdinal: index + 2}));
    if (!proposed.round && proposed.overallPick) {
      const numTeams = phase2PositiveInteger_((context || {}).numTeams);
      if (numTeams) proposed.round = Math.ceil(proposed.overallPick / numTeams);
      else proposed.warnings.push('Round could not be derived from Overall Pick without the league team count.');
      proposed.valid = Boolean(proposed.round && proposed.player);
    }
    return proposed;
  });
  return {records, headers};
}

function extractEspnReportsPhase2_(source, isHtml, context) {
  const text = isHtml ? htmlToSafeTextPhase2_(source) : String(source || '').replace(/\r\n?/g, '\n');
  const lines = text.split('\n').map(normalizePhase2Text_).filter(Boolean);
  const rosterIndexes = [];
  const reportCardIndexes = [];
  lines.forEach((line, index) => { if (/^(?:my draft\s+)?report card$/i.test(line)) reportCardIndexes.push(index); });
  lines.forEach((line, index) => { if (/^my roster$/i.test(line)) rosterIndexes.push(index); });
  if (!rosterIndexes.length) throw new Error('My Roster boundary not recognized in this ESPN layout.');
  const reportCards = rosterIndexes.map(rosterIndex => {
    const candidates = reportCardIndexes.filter(index => index < rosterIndex);
    return candidates.length ? candidates[candidates.length - 1] : -1;
  });
  if (reportCards.some(index => index < 0)) throw new Error('ESPN report-card boundary not recognized in this layout.');
  if (new Set(reportCards).size !== reportCards.length) {
    throw new Error('More than one My Roster block was found inside one ESPN report card; this layout is not verified.');
  }
  const reports = rosterIndexes.map((rosterIndex, reportIndex) => {
    const nextRoster = rosterIndexes[reportIndex + 1] == null ? lines.length : rosterIndexes[reportIndex + 1];
    let end = nextRoster;
    for (let i = rosterIndex + 1; i < nextRoster; i += 1) {
      if (/^league grades$/i.test(lines[i])) { end = i; break; }
    }
    const label = espnReportLabelPhase2_(lines, rosterIndex, reportIndex);
    const records = parseEspnRosterLinesPhase2_(lines.slice(rosterIndex + 1, end), Object.assign({}, context || {}, {
      selectedDraftReport: label
    }));
    if (!records.length) throw new Error(`No draft picks found inside ${label}.`);
    return {id: `report-${reportIndex + 1}`, label, records};
  });
  return {reports, requiresSelection: reports.length > 1};
}

function espnReportLabelPhase2_(lines, rosterIndex, reportIndex) {
  const before = lines.slice(Math.max(0, rosterIndex - 30), rosterIndex);
  let fantasyTeam = '', draftLabel = '';
  for (let i = before.length - 1; i >= 0; i -= 1) {
    if (!draftLabel && /^practice draft|^draft | league$/i.test(before[i])) draftLabel = before[i];
    if (!fantasyTeam && /report card/i.test(before[i - 1] || '')) fantasyTeam = before[i];
  }
  const details = [fantasyTeam, draftLabel].filter(Boolean).join(' — ');
  return `Report ${reportIndex + 1}${details ? ` — ${details}` : ''}`;
}

function parseEspnRosterLinesPhase2_(lines, context) {
  const records = [];
  const seenRoundMarkers = new Set();
  for (let i = 0; i < lines.length; i += 1) {
    const roundMatch = lines[i].match(/^round\s+(\d+)$/i);
    if (!roundMatch) continue;
    const round = Number(roundMatch[1]);
    if (seenRoundMarkers.has(round)) {
      throw new Error(`Duplicate Round ${round} marker found inside one ESPN My Roster block.`);
    }
    seenRoundMarkers.add(round);
    let roundPick = '';
    for (let j = i + 1; j <= Math.min(lines.length - 1, i + 4); j += 1) {
      const pickMatch = lines[j].match(/^pick\s+(\d+)$/i);
      if (pickMatch) { roundPick = Number(pickMatch[1]); break; }
    }
    let positionIndex = -1;
    for (let j = i - 1; j >= Math.max(0, i - 6); j -= 1) {
      if (normalizePositionPhase2_(lines[j]).value) { positionIndex = j; break; }
    }
    if (positionIndex < 1) continue;
    const player = lines[positionIndex - 1];
    const position = lines[positionIndex];
    const team = positionIndex + 1 < i ? lines[positionIndex + 1] : '';
    if (!player || /^(round|pick|bye)\b/i.test(player)) continue;
    const numTeams = phase2PositiveInteger_((context || {}).numTeams);
    const overallPick = roundPick && numTeams ? (round - 1) * numTeams + roundPick : '';
    const proposed = buildProposedPickPhase2_({round, overallPick, player, position, team}, Object.assign({}, context || {}, {
      sourceOrdinal: round
    }));
    proposed.rawOverallPick = roundPick ? `Pick ${roundPick}` : '';
    if (roundPick && !numTeams) proposed.warnings.push('ESPN round pick could not be converted without the league team count.');
    records.push(proposed);
  }
  if (String((context || {}).adapter || '') === 'Drive OCR' && records.length < seenRoundMarkers.size) {
    const reconstructed = parseEspnColumnOrderedRosterPhase2_(lines, context);
    if (reconstructed.length === seenRoundMarkers.size) return reconstructed;
  }
  return records.sort((a, b) => Number(a.round) - Number(b.round));
}

function parseEspnColumnOrderedRosterPhase2_(lines, context) {
  const rounds = [], roundPicks = [], positions = [], teams = [], players = [];
  (lines || []).forEach(value => {
    const line = normalizePhase2Text_(value);
    if (!line) return;
    const roundMatch = line.match(/^round\s+(\d+)$/i);
    if (roundMatch) { rounds.push(Number(roundMatch[1])); return; }
    const pickMatch = line.match(/^pick\s+(\d+)$/i);
    if (pickMatch) { roundPicks.push(Number(pickMatch[1])); return; }
    const position = normalizePositionPhase2_(line).value;
    if (position) { positions.push(position); return; }
    if (isRecognizedNflTeamPhase2_(line)) { teams.push(line); return; }
    if (isEspnOcrMetadataPhase2_(line)) return;
    if (/[A-Za-z]/.test(line)) players.push(normalizePlayerNamePhase2_(line));
  });
  const count = rounds.length;
  const consecutive = count > 0 && rounds[0] === 1 && rounds.every((round, index) => round === index + 1);
  if (!consecutive || roundPicks.length !== count || positions.length !== count || teams.length !== count || players.length !== count) {
    return [];
  }
  const numTeams = phase2PositiveInteger_((context || {}).numTeams);
  return rounds.map((round, index) => {
    const roundPick = roundPicks[index];
    const proposed = buildProposedPickPhase2_({
      round,
      overallPick: roundPick && numTeams ? (round - 1) * numTeams + roundPick : '',
      player: players[index],
      position: positions[index],
      team: teams[index]
    }, Object.assign({}, context || {}, {sourceOrdinal: round}));
    proposed.rawOverallPick = roundPick ? `Pick ${roundPick}` : '';
    if (roundPick && !numTeams) proposed.warnings.push('ESPN round pick could not be converted without the league team count.');
    proposed.warnings.push('Row rebuilt from column-ordered OCR text; confirm player, position, and NFL team alignment before approving.');
    return proposed;
  });
}

function isRecognizedNflTeamPhase2_(value) {
  const key = normalizePhase2Text_(value).toLowerCase().replace(/\.$/, '');
  return Boolean(key && Object.prototype.hasOwnProperty.call(PHASE2_NFL_TEAMS, key));
}

function isEspnOcrMetadataPhase2_(value) {
  const line = normalizePhase2Text_(value);
  const header = '(?:player|pos(?:ition)?|nfl team|team|round|pick)';
  return new RegExp(`^${header}(?:\\s+${header})*$`, 'i').test(line) ||
    /^(?:practice draft|draft\s+\d+|sanitized(?:\s+slot)?\b)/i.test(line);
}

function buildProposedPickPhase2_(raw, context) {
  const position = normalizePositionPhase2_(raw.position);
  const warnings = position.warning ? [position.warning] : [];
  const round = phase2PositiveInteger_(raw.round);
  const overallPick = phase2PositiveInteger_(raw.overallPick);
  return {
    sourceFileId: String((context || {}).sourceFileId || ''),
    sourceFileName: normalizePhase2Text_((context || {}).sourceFileName),
    sourceFileType: String((context || {}).sourceFileType || ''),
    adapter: String((context || {}).adapter || ''),
    parserMode: String((context || {}).parserMode || ''),
    selectedDraftReport: String((context || {}).selectedDraftReport || ''),
    sourceOrdinal: (context || {}).sourceOrdinal || '',
    rawRound: normalizePhase2Text_(raw.round), rawOverallPick: normalizePhase2Text_(raw.overallPick),
    rawPlayer: normalizePlayerNamePhase2_(raw.player), rawPosition: normalizePhase2Text_(raw.position),
    rawTeam: normalizePhase2Text_(raw.team), round, overallPick,
    player: normalizePlayerNamePhase2_(raw.player), position: position.value,
    team: normalizeNflTeamPhase2_(raw.team), confidence: '', suggestions: [], warnings,
    valid: Boolean(round && normalizePlayerNamePhase2_(raw.player))
  };
}

function reconcileProposedPicksPhase2_(records, references, options) {
  const refMap = new Map();
  (references || []).forEach(reference => {
    const name = normalizePlayerNamePhase2_(reference.name);
    if (!name) return;
    const key = playerMatchKeyPhase2_(name);
    if (!refMap.has(key)) refMap.set(key, []);
    refMap.get(key).push({name, position: normalizePositionPhase2_(reference.position).value, team: normalizeNflTeamPhase2_(reference.team)});
  });
  const allRefs = Array.from(refMap.values()).flat();
  const reconciled = (records || []).map(record => {
    const item = Object.assign({}, record, {warnings: (record.warnings || []).slice(), suggestions: []});
    if (!item.round) item.warnings.push('Round is required and must be a positive integer.');
    if (!item.player) item.warnings.push('Player is required.');
    item.valid = Boolean(item.round && item.player);
    const exact = refMap.get(playerMatchKeyPhase2_(item.player)) || [];
    let state = '';
    if (exact.length > 1) {
      state = 'Ambiguous'; item.suggestions = exact.map(ref => ref.name);
      item.warnings.push('Multiple canonical Player Reference rows match this name.');
    } else if (exact.length === 1) {
      const ref = exact[0];
      item.player = ref.name;
      let review = Boolean(item.warnings.length);
      if (item.position && ref.position && item.position !== ref.position) {
        item.warnings.push(`Source Position ${item.position} differs from Player Reference ${ref.position}.`); review = true;
      } else if (!item.position && ref.position) item.position = ref.position;
      if (item.team && ref.team && item.team !== ref.team) {
        item.warnings.push(`Source NFL Team ${item.team} differs from Player Reference ${ref.team}.`); review = true;
      } else if (!item.team && ref.team) item.team = ref.team;
      state = review ? 'Review' : 'Confirmed';
    } else {
      item.suggestions = phase2PlayerSuggestions_(item.player, allRefs);
      state = item.suggestions.length > 1 && phase2SuggestionTie_(item.player, item.suggestions) ? 'Ambiguous' : 'Unmatched';
      if (state === 'Ambiguous') item.warnings.push('Multiple plausible Player Reference suggestions require a user choice.');
    }
    item.confidence = state;
    return item;
  });
  return applySnakeConsistencyPhase2_(reconciled, options || {});
}

function applySnakeConsistencyPhase2_(records, options) {
  const slot = phase2PositiveInteger_(options.slot);
  const numTeams = phase2PositiveInteger_(options.numTeams);
  if (!slot || !numTeams || slot > numTeams) return records;
  return records.map(record => {
    const item = Object.assign({}, record, {warnings: (record.warnings || []).slice()});
    if (!item.round || !item.overallPick) return item;
    const expected = phase2SnakePick_(item.round, slot, numTeams);
    if (item.overallPick !== expected) {
      item.warnings.push(`Overall pick ${item.overallPick} is not slot ${slot}'s pick in round ${item.round}.`);
      if (item.confidence === 'Confirmed') item.confidence = 'Review';
    }
    return item;
  });
}

function deriveDraftSlotPhase2_(records, existingSlot, numTeams) {
  const existing = phase2PositiveInteger_(existingSlot);
  const first = (records || []).find(record => Number(record.round) === 1 && phase2PositiveInteger_(record.overallPick));
  const proposed = first ? phase2PositiveInteger_(first.overallPick) : '';
  if (!proposed) return {governingSlot: existing || '', proposedSlot: '', conflict: false, warning: ''};
  if (!Number.isInteger(proposed) || proposed < 1 || proposed > Number(numTeams)) {
    return {governingSlot: existing || '', proposedSlot: proposed, conflict: true, warning: `Round 1 Overall Pick ${proposed} is not a valid draft slot.`};
  }
  if (existing && existing !== proposed) {
    // Preview snake-order validation describes the uploaded draft, so use the slot inferred
    // from its Round 1 pick. The explicit existing/imported choice still governs at commit.
    return {governingSlot: proposed, proposedSlot: proposed, conflict: true, warning: `Draft Slot ${existing} conflicts with imported Round 1 Overall Pick ${proposed}.`};
  }
  return {governingSlot: existing || proposed, proposedSlot: existing ? '' : proposed, conflict: false,
    warning: existing ? '' : `Draft Slot ${proposed} will be written from Round 1 Overall Pick after approval.`};
}

function validatePreviewPhase2_(records, numRounds) {
  const errors = [];
  const rounds = new Map(), players = new Map();
  (records || []).forEach((record, index) => {
    const label = `Preview row ${index + 1}`;
    if (!record.round || !Number.isInteger(Number(record.round)) || Number(record.round) < 1 || Number(record.round) > Number(numRounds)) {
      errors.push(`${label}: Round must be from 1 through ${numRounds}.`);
    }
    if (!normalizePlayerNamePhase2_(record.player)) errors.push(`${label}: Player is required.`);
    if (record.confidence === 'Ambiguous') errors.push(`${label}: Ambiguous player must be resolved.`);
    if (record.position && !PHASE2A.POSITION_VALUES.includes(record.position)) errors.push(`${label}: Position ${record.position} is not allowed.`);
    const roundKey = String(record.round || '');
    if (roundKey) {
      if (rounds.has(roundKey)) errors.push(`${label}: Round ${roundKey} duplicates preview row ${rounds.get(roundKey)}.`);
      else rounds.set(roundKey, index + 1);
    }
    const playerKey = playerMatchKeyPhase2_(record.player);
    if (playerKey) {
      if (players.has(playerKey)) errors.push(`${label}: Player duplicates preview row ${players.get(playerKey)}.`);
      else players.set(playerKey, index + 1);
    }
  });
  return {ok: errors.length === 0, errors};
}

function phase2PlayerSuggestions_(player, references) {
  const key = playerMatchKeyPhase2_(player);
  if (!key) return [];
  return (references || []).map(reference => ({name: reference.name, distance: phase2EditDistance_(key, playerMatchKeyPhase2_(reference.name))}))
    .filter(candidate => candidate.distance <= Math.max(2, Math.floor(key.length * 0.18)))
    .sort((a, b) => a.distance - b.distance || a.name.localeCompare(b.name))
    .slice(0, 3).map(candidate => candidate.name);
}

function phase2SuggestionTie_(player, suggestions) {
  if (!suggestions || suggestions.length < 2) return false;
  const key = playerMatchKeyPhase2_(player);
  return phase2EditDistance_(key, playerMatchKeyPhase2_(suggestions[0])) === phase2EditDistance_(key, playerMatchKeyPhase2_(suggestions[1]));
}

function phase2EditDistance_(a, b) {
  const left = String(a || ''), right = String(b || '');
  const previous = Array.from({length: right.length + 1}, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= right.length; j += 1) {
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1));
    }
    for (let j = 0; j < current.length; j += 1) previous[j] = current[j];
  }
  return previous[right.length];
}

function phase2PositiveInteger_(value) {
  if (value === '' || value == null) return '';
  const match = normalizePhase2Text_(value).match(/^(?:(?:round|rd|r|pick)\s*)?#?\s*(\d+)$/i);
  if (!match) return '';
  const number = Number(match[1]);
  return Number.isInteger(number) && number > 0 ? number : '';
}

function phase2SnakePick_(round, slot, numTeams) {
  if (![round, slot, numTeams].every(value => Number.isInteger(Number(value)) && Number(value) > 0)) return '';
  return Number(round) % 2 === 0
    ? Number(numTeams) * Number(round) - Number(slot) + 1
    : Number(numTeams) * (Number(round) - 1) + Number(slot);
}

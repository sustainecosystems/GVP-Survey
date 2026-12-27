/**
 * GVP & waste burning survey — backend for the web form.
 * SustainEco Systems and Services.
 *
 * Paste this into the Apps Script editor and deploy it as a web app.
 * It builds the sheet tabs by itself the first time an entry arrives, so
 * running setUp by hand is optional.
 *
 * Everything lives in SustainEco's own Google account: the sheet, the photos folder,
 * the PIN and this code.
 */

/**
 * The survey spreadsheet.
 *
 * Filled in, so this works whether the script was created from inside the
 * sheet (Extensions > Apps Script) or on its own at script.google.com.
 * To use a different sheet, replace the ID: it is the long part of the
 * sheet's address between /d/ and /edit.
 */
var SHEET_ID = '1EHeDOJsNWlUNqwJSHKj5UjDhKVdWe9o309BNRz73s0o';

var SHEET_ENTRIES   = 'Entries';
var SHEET_PROGRESS  = 'Progress';
var SHEET_LOCATIONS = 'Locations';

var HEADERS = [
  'Entry ID', 'Submitted at', 'Date of visit', 'Time of visit', 'Survey week', 'Surveyor name',
  'Location type', 'GVP number', 'Locality or landmark', 'Ward', 'Zone', 'Latitude', 'Longitude',
  'Point shifted', 'New latitude', 'New longitude',
  'Waste accumulation', 'Waste burning', 'CCTV installed', 'CCTV working', 'Visible change',
  'Corrective action taken', 'Observations',
  'Photo 1', 'Photo 2', 'Photo 3', 'Photo 4', 'Photo 5'
];

var TOKEN_DAYS = 30;   // how long one PIN entry keeps a phone signed in

/**
 * The shared team PIN.
 *
 * setTeamPin("…") stores a different one, and a stored PIN always wins over
 * this. Until then this is the PIN, so the form works as soon as it is
 * deployed. It lives only here, inside the Apps Script project — it is
 * never sent to the page and never shown to a surveyor.
 */
var DEFAULT_PIN = '2027';

/** The spreadsheet this script works on. */
function ss_() {
  if (SHEET_ID) return SpreadsheetApp.openById(SHEET_ID);
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) throw new Error('No spreadsheet. Put the sheet ID in SHEET_ID at the top of Code.gs.');
  return active;
}

/* ======================= Setting the sheet up ========================= */

/** Optional: run this from the editor to prepare the sheet right away. */
function setUp() {
  buildSheets_();
  try { SpreadsheetApp.getActive().toast('Set up. The form can now save entries.', 'GVP Survey', 8); } catch (e) {}
  Logger.log('Entries, Locations and Progress tabs are ready.');
}

/** Change the shared team PIN at any time. */
function setTeamPin(newPin) {
  PropertiesService.getScriptProperties().setProperty('TEAM_PIN', String(newPin));
}

/**
 * Called before anything touches the sheet. It does nothing once the tabs
 * exist, so nobody has to remember to run setUp.
 */
function ensureSetUp_() {
  if (ss_().getSheetByName(SHEET_ENTRIES)) return;
  buildSheets_();
}

function buildSheets_() {
  var ss = ss_();

  var entries = ss.getSheetByName(SHEET_ENTRIES) || ss.insertSheet(SHEET_ENTRIES);
  entries.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS])
    .setFontWeight('bold').setBackground('#0f4c3a').setFontColor('#ffffff')
    .setVerticalAlignment('middle');
  entries.setFrozenRows(1);
  entries.getRange('B:B').setNumberFormat('dd-mm-yyyy hh:mm:ss');
  entries.getRange('C:C').setNumberFormat('dd-mm-yyyy');
  entries.getRange('D:D').setNumberFormat('hh:mm AM/PM');
  entries.getRange('L:M').setNumberFormat('0.000000');
  entries.getRange('O:P').setNumberFormat('0.000000');
  entries.setColumnWidths(1, HEADERS.length, 130);

  if (!ss.getSheetByName(SHEET_LOCATIONS)) seedLocations_(ss);
  rebuildProgress_();
}

function seedLocations_(ss) {
  var sheet = ss.insertSheet(SHEET_LOCATIONS);
  var head = ['GVP No.', 'Locality', 'Ward', 'Zone', 'Latitude', 'Longitude', 'Type'];
  sheet.getRange(1, 1, 1, head.length).setValues([head])
    .setFontWeight('bold').setBackground('#0f4c3a').setFontColor('#ffffff');
  sheet.setFrozenRows(1);
  if (typeof LOCATIONS_SEED !== 'undefined' && LOCATIONS_SEED.length) {
    sheet.getRange(2, 1, LOCATIONS_SEED.length, head.length).setValues(
      LOCATIONS_SEED.map(function (l) { return [l.no, l.locality, l.ward, l.zone, l.lat, l.lng, l.type]; })
    );
    sheet.getRange(2, 5, LOCATIONS_SEED.length, 2).setNumberFormat('0.000000');
  }
  sheet.setColumnWidths(1, head.length, 150);
}

/* ============================== Web app =============================== */

function doGet() {
  return json_({ ok: true, service: 'GVP survey', time: new Date().toISOString() });
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); }
  catch (err) { return json_({ error: 'BAD_REQUEST', message: 'The request could not be read.' }); }

  try {
    switch (req.action) {
      case 'auth':      return json_(handleAuth_(req));
      case 'bootstrap': return json_(requireAuth_(req, handleBootstrap_));
      case 'progress':  return json_(requireAuth_(req, handleProgress_));
      case 'entries':   return json_(requireAuth_(req, handleEntries_));
      case 'submit':    return json_(requireAuth_(req, handleSubmit_));
      default:          return json_({ error: 'UNKNOWN_ACTION' });
    }
  } catch (err) {
    if (String(err.message) === 'UNAUTHORISED') return json_({ error: 'UNAUTHORISED' });
    return json_({ error: 'SERVER_ERROR', message: String(err.message || err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ============================ PIN and token =========================== */

function handleAuth_(req) {
  var pin = PropertiesService.getScriptProperties().getProperty('TEAM_PIN') || DEFAULT_PIN;
  if (String(req.pin || '') !== String(pin)) {
    Utilities.sleep(700);                               // slow down guessing
    return { error: 'BAD_PIN', message: 'That PIN is not right. Please check with your coordinator.' };
  }
  return { ok: true, token: makeToken_() };
}

function makeToken_() {
  var exp = Date.now() + TOKEN_DAYS * 86400000;
  var payload = String(exp);
  return payload + '.' + sign_(payload);
}

function sign_(payload) {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('TOKEN_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('TOKEN_SECRET', secret);
  }
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payload, secret));
}

function requireAuth_(req, handler) {
  var token = String(req.token || '');
  var parts = token.split('.');
  if (parts.length !== 2 || sign_(parts[0]) !== parts[1] || Number(parts[0]) < Date.now()) {
    throw new Error('UNAUTHORISED');
  }
  return handler(req);
}

/* ============================== Locations ============================= */

function readLocations_() {
  var sheet = ss_().getSheetByName(SHEET_LOCATIONS);
  if (!sheet || sheet.getLastRow() < 2) return [];
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 7).getValues();
  return rows.filter(function (r) { return r[0] !== '' && r[0] !== null; }).map(function (r) {
    return {
      no: Number(r[0]), locality: String(r[1]), ward: String(r[2]), zone: String(r[3]),
      lat: Number(r[4]), lng: Number(r[5]), type: String(r[6] || '')
    };
  });
}

/* ============================== Progress ============================== */

function computeProgress_() {
  var sheet = ss_().getSheetByName(SHEET_ENTRIES);
  var map = {};
  if (!sheet || sheet.getLastRow() < 2) return map;
  var rows = sheet.getRange(2, 5, sheet.getLastRow() - 1, 4).getValues(); // Survey week .. GVP number
  rows.forEach(function (r) {
    var week = String(r[0]);                 // col E
    var type = String(r[2]);                 // col G
    var gvp = r[3];                          // col H
    if (type !== 'Listed' || !gvp) return;
    var key = String(Number(gvp));
    if (!map[key]) map[key] = { week1: false, week2: false };
    if (week === 'Week 1') map[key].week1 = true;
    if (week === 'Week 2') map[key].week2 = true;
  });
  return map;
}

/** Rewrites the Progress tab: totals at the top, then every listed point. */
function rebuildProgress_() {
  var ss = ss_();
  var sheet = ss.getSheetByName(SHEET_PROGRESS) || ss.insertSheet(SHEET_PROGRESS);
  var locations = readLocations_();
  var progress = computeProgress_();

  var w1 = 0, w2 = 0;
  var body = locations.map(function (l) {
    var p = progress[String(l.no)] || {};
    if (p.week1) w1++;
    if (p.week2) w2++;
    return [l.no, l.locality, l.ward, l.zone, p.week1 ? 'Yes' : 'No', p.week2 ? 'Yes' : 'No'];
  });

  sheet.clear();
  sheet.getRange(1, 1, 1, 2).setValues([['Week 1:', w1 + ' of ' + locations.length]]);
  sheet.getRange(2, 1, 1, 2).setValues([['Week 2:', w2 + ' of ' + locations.length]]);
  sheet.getRange(3, 1, 1, 2).setValues([['Updated:', new Date()]]);
  sheet.getRange(1, 1, 3, 1).setFontWeight('bold');
  sheet.getRange(3, 2).setNumberFormat('dd-mm-yyyy hh:mm:ss');

  var head = ['GVP No.', 'Locality', 'Ward', 'Zone', 'Week 1 done', 'Week 2 done'];
  sheet.getRange(5, 1, 1, head.length).setValues([head])
    .setFontWeight('bold').setBackground('#0f4c3a').setFontColor('#ffffff');
  if (body.length) sheet.getRange(6, 1, body.length, head.length).setValues(body);
  sheet.setFrozenRows(5);
  sheet.setColumnWidths(1, head.length, 140);
}

/** Public wrapper, so the sheet menu can call it. */
function rebuildProgress() { rebuildProgress_(); }

function handleProgress_() {
  ensureSetUp_();
  return { ok: true, progress: computeProgress_() };
}

/**
 * The rows of the Entries tab, newest first, for the app's Entries tab.
 * Values come back as they are shown in the sheet, so dates and times read
 * the same in the app as they do in Excel.
 */
function handleEntries_(req) {
  ensureSetUp_();
  var sheet = ss_().getSheetByName(SHEET_ENTRIES);
  var last = sheet ? sheet.getLastRow() : 0;
  if (!sheet || last < 2) return { ok: true, entries: [], total: 0 };

  var limit = Math.min(Number(req.limit) || 100, 500);
  var first = Math.max(2, last - limit + 1);
  var values = sheet.getRange(first, 1, last - first + 1, HEADERS.length).getDisplayValues();

  var entries = values.map(function (row, i) {
    var o = { _row: first + i };
    for (var c = 0; c < HEADERS.length; c++) o[HEADERS[c]] = row[c];
    return o;
  }).reverse();                       // newest first

  return { ok: true, entries: entries, total: last - 1 };
}

function handleBootstrap_() {
  ensureSetUp_();
  return { ok: true, locations: readLocations_(), progress: computeProgress_() };
}

/* =============================== Submit =============================== */

function handleSubmit_(req) {
  var entry = req.entry || {};
  if (!entry.entryId) return { error: 'BAD_REQUEST', message: 'The entry has no ID.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);                       // several surveyors at once
  try {
    ensureSetUp_();
    var sheet = ss_().getSheetByName(SHEET_ENTRIES);
    if (!sheet) return { error: 'NOT_SET_UP', message: 'The Entries tab could not be created.' };

    // A retry must never add a second row.
    if (findEntryRow_(sheet, entry.entryId)) {
      return { ok: true, duplicate: true, message: 'This entry was already saved.' };
    }

    var links = savePhotos_(entry);
    var isListed = entry.locationType === 'Listed';
    var visit = parseDateTime_(entry.visitDate, entry.visitTime);

    var row = [
      entry.entryId,
      new Date(),                                   // Submitted at — the real time
      visit, visit,                                 // Date of visit, Time of visit
      entry.surveyWeek || '',
      entry.surveyorName || '',
      isListed ? 'Listed' : 'Additional',
      isListed ? Number(entry.gvpNo) : '',
      isListed ? (entry.locality || '') : (entry.placeName || ''),
      isListed ? (entry.ward || '') : '',
      isListed ? (entry.zone || '') : '',
      num_(entry.lat), num_(entry.lng),
      isListed ? (entry.pointShifted || '') : '',
      isListed && entry.pointShifted === 'Yes' ? num_(entry.newLat) : '',
      isListed && entry.pointShifted === 'Yes' ? num_(entry.newLng) : '',
      entry.wasteAccumulation || '',
      entry.wasteBurning || '',
      entry.cctvInstalled || '',
      entry.cctvInstalled === 'Yes' ? (entry.cctvWorking || '') : '',
      entry.visibleChange || '',
      entry.correctiveAction || '',
      entry.observations || '',
      links[0] || '', links[1] || '', links[2] || '', links[3] || '', links[4] || ''
    ];

    sheet.appendRow(row);
    var r = sheet.getLastRow();
    sheet.getRange(r, 2).setNumberFormat('dd-mm-yyyy hh:mm:ss');
    sheet.getRange(r, 3).setNumberFormat('dd-mm-yyyy');
    sheet.getRange(r, 4).setNumberFormat('hh:mm AM/PM');

    rebuildProgress_();
    return { ok: true, row: r, photos: links.length };
  } finally {
    lock.releaseLock();
  }
}

function findEntryRow_(sheet, entryId) {
  if (sheet.getLastRow() < 2) return 0;
  var ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(entryId)) return i + 2;
  return 0;
}

function num_(v) {
  if (v === '' || v === null || v === undefined) return '';
  var n = Number(v);
  return isNaN(n) ? '' : n;
}

/** '2026-12-27' + '19:42' -> a real date-time value in the sheet. */
function parseDateTime_(dateStr, timeStr) {
  var d = String(dateStr || '').split('-');
  var t = String(timeStr || '00:00').split(':');
  if (d.length !== 3) return new Date();
  return new Date(Number(d[0]), Number(d[1]) - 1, Number(d[2]), Number(t[0]) || 0, Number(t[1]) || 0, 0);
}

/**
 * Photos go to the Drive folder, named
 * 2026-12-27_1942_GVP026_1.jpg (ADD in place of the number for extra points).
 */
function savePhotos_(entry) {
  var photos = entry.photos || [];
  if (!photos.length) return [];
  var folder = photoFolder_();
  var stamp = String(entry.visitDate || '') + '_' + String(entry.visitTime || '00:00').replace(':', '');
  var tag = entry.locationType === 'Listed' && entry.gvpNo ? 'GVP' + padNo_(entry.gvpNo) : 'ADD';

  return photos.slice(0, 5).map(function (p, i) {
    var base64 = String(p.dataUrl || '').split(',')[1];
    if (!base64) return '';
    var blob = Utilities.newBlob(Utilities.base64Decode(base64), 'image/jpeg',
      stamp + '_' + tag + '_' + (i + 1) + '.jpg');
    var file = folder.createFile(blob);
    file.setDescription('GVP survey entry ' + entry.entryId + ' · ' + (entry.surveyorName || ''));
    return file.getUrl();
  });
}

/** the photos folder, made on the first photo if it is not there yet. */
function photoFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('PHOTO_FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* deleted — make a new one */ }
  }
  var folder = DriveApp.createFolder('GVP Survey Photos');
  props.setProperty('PHOTO_FOLDER_ID', folder.getId());
  return folder;
}

function padNo_(n) {
  var s = String(Number(n));
  while (s.length < 3) s = '0' + s;
  return s;
}

/* ====================== Handy menu inside the sheet ==================== */

function onOpen() {
  // Only runs when the script was created from inside the sheet.
  try {
    SpreadsheetApp.getUi().createMenu('GVP Survey')
      .addItem('Rebuild Progress tab', 'rebuildProgress')
      .addItem('Set up / repair sheets', 'setUp')
      .addToUi();
  } catch (e) {}
}

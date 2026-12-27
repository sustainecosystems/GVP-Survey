/**
 * GVP survey backend — EVERYTHING IN ONE FILE.
 *
 * Paste this whole file into Code.gs in the Apps Script editor, replacing
 * what is there, then redeploy. It builds the sheet tabs by itself.
 */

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


/**
 * Annex A — the 144 survey locations, used once to fill the Locations tab.
 * After that, edit that tab in the sheet; the form reads it from there, so
 * SustainEco can add, change or remove points without a developer.
 */
var LOCATIONS_SEED = [
  {no:1, locality:"Mundka", ward:"Nangloi", zone:"Narela Zone", lat:28.682761, lng:77.039477, type:"Industrial"},
  {no:2, locality:"Mundka", ward:"Nangloi", zone:"Narela Zone", lat:28.683889, lng:77.039556, type:"Industrial"},
  {no:3, locality:"Mundka", ward:"Nangloi", zone:"Narela Zone", lat:28.682518, lng:77.040626, type:"Industrial"},
  {no:4, locality:"Mundka", ward:"Nangloi", zone:"Narela Zone", lat:28.682521, lng:77.034712, type:"Industrial"},
  {no:5, locality:"Nangloi", ward:"Nangloi", zone:"Narela Zone", lat:28.682201, lng:77.062266, type:"Roadside"},
  {no:6, locality:"Nangloi", ward:"Nangloi", zone:"Narela Zone", lat:28.682691, lng:77.059767, type:"Roadside"},
  {no:7, locality:"Nangloi", ward:"Nangloi", zone:"Narela Zone", lat:28.682606, lng:77.05987, type:"Roadside"},
  {no:8, locality:"Nangloi", ward:"Nangloi", zone:"Narela Zone", lat:28.68251, lng:77.059509, type:"Roadside"},
  {no:9, locality:"Mundka", ward:"Nangloi", zone:"Narela Zone", lat:28.682501, lng:77.044136, type:"Roadside"},
  {no:10, locality:"Nangloi", ward:"Nangloi", zone:"Narela Zone", lat:28.682631, lng:77.046644, type:"Roadside"},
  {no:11, locality:"Nangloi", ward:"Nangloi", zone:"Narela Zone", lat:28.682454, lng:77.059753, type:"Roadside"},
  {no:12, locality:"Nangloi", ward:"Nangloi", zone:"Narela Zone", lat:28.682427, lng:77.060051, type:"Roadside"},
  {no:13, locality:"Nangloi", ward:"Nangloi", zone:"Narela Zone", lat:28.682392, lng:77.063048, type:"Roadside"},
  {no:14, locality:"Nangloi", ward:"Nangloi", zone:"Narela Zone", lat:28.682861, lng:77.059769, type:"Roadside"},
  {no:15, locality:"Bawana", ward:"Bawana", zone:"Narela Zone", lat:28.805031, lng:77.048632, type:"Roadside"},
  {no:16, locality:"Bawana", ward:"Bawana", zone:"Narela Zone", lat:28.807316, lng:77.05063, type:"Market (Street vending zone)"},
  {no:17, locality:"Bawana", ward:"Bawana", zone:"Narela Zone", lat:28.80626, lng:77.048891, type:"Industrial"},
  {no:18, locality:"Sector 6, JJ Cluster Colony, Bawana", ward:"Bawana", zone:"Narela Zone", lat:28.807251, lng:77.050278, type:"Residential"},
  {no:19, locality:"JJ Cluster Colony, Bawana", ward:"Bawana", zone:"Narela Zone", lat:28.808257, lng:77.052065, type:"Residential"},
  {no:20, locality:"Bawana", ward:"Bawana", zone:"Narela Zone", lat:28.796324, lng:77.049392, type:"Industrial"},
  {no:21, locality:"Bawana", ward:"Bawana", zone:"Narela Zone", lat:28.793328, lng:77.053169, type:"Market (Street vending zone)"},
  {no:22, locality:"Bawana", ward:"Bawana", zone:"Narela Zone", lat:28.793935, lng:77.052245, type:"Market (Street vending zone)"},
  {no:23, locality:"Bawana", ward:"Bawana", zone:"Narela Zone", lat:28.800914, lng:77.048466, type:"Roadside"},
  {no:24, locality:"Bawana", ward:"Bawana", zone:"Narela Zone", lat:28.805378, lng:77.048444, type:"Roadside"},
  {no:25, locality:"Bawana", ward:"Bawana", zone:"Narela Zone", lat:28.805436, lng:77.048111, type:"Roadside"},
  {no:26, locality:"Mundka", ward:"Mundka", zone:"Narela Zone", lat:28.682057, lng:77.041375, type:"Industrial"},
  {no:27, locality:"Mundka", ward:"Mundka", zone:"Narela Zone", lat:28.681988, lng:77.042062, type:"Industrial"},
  {no:28, locality:"Mundka", ward:"Mundka", zone:"Narela Zone", lat:28.681843, lng:77.042846, type:"Industrial"},
  {no:29, locality:"Mundka", ward:"Mundka", zone:"Narela Zone", lat:28.682105, lng:77.043064, type:"Industrial"},
  {no:30, locality:"Mundka", ward:"Mundka", zone:"Narela Zone", lat:28.681512, lng:77.04327, type:"Industrial"},
  {no:31, locality:"Mundka", ward:"Mundka", zone:"Narela Zone", lat:28.680996, lng:77.033008, type:"Industrial"},
  {no:32, locality:"Mundka", ward:"Mundka", zone:"Narela Zone", lat:28.672721, lng:77.032896, type:"Industrial"},
  {no:33, locality:"Mundka", ward:"Mundka", zone:"Narela Zone", lat:28.667152, lng:77.034976, type:"Industrial"},
  {no:34, locality:"Mundka", ward:"Mundka", zone:"Narela Zone", lat:28.666682, lng:77.035508, type:"Industrial"},
  {no:35, locality:"Mundka", ward:"Mundka", zone:"Narela Zone", lat:28.666492, lng:77.035323, type:"Industrial"},
  {no:36, locality:"Mundka", ward:"Mundka", zone:"Narela Zone", lat:28.664178, lng:77.035287, type:"Industrial"},
  {no:37, locality:"Palam", ward:"Raj Nagar", zone:"Najafgarh Zone", lat:28.578792, lng:77.084979, type:"Residential"},
  {no:38, locality:"Palam", ward:"Raj Nagar", zone:"Najafgarh Zone", lat:28.580848, lng:77.085303, type:"Residential"},
  {no:39, locality:"Palam", ward:"Raj Nagar", zone:"Najafgarh Zone", lat:28.5799, lng:77.08534, type:"Residential"},
  {no:40, locality:"Palam", ward:"Raj Nagar", zone:"Najafgarh Zone", lat:28.574649, lng:77.078954, type:"Residential"},
  {no:41, locality:"Palam", ward:"Raj Nagar", zone:"Najafgarh Zone", lat:28.574682, lng:77.077467, type:"Residential"},
  {no:42, locality:"Palam", ward:"Raj Nagar", zone:"Najafgarh Zone", lat:28.579211, lng:77.078467, type:"Residential"},
  {no:43, locality:"Palam", ward:"Raj Nagar", zone:"Najafgarh Zone", lat:28.579617, lng:77.080698, type:"Residential"},
  {no:44, locality:"Palam", ward:"Raj Nagar", zone:"Najafgarh Zone", lat:28.582546, lng:77.085318, type:"Roadside"},
  {no:45, locality:"Palam", ward:"Raj Nagar", zone:"Najafgarh Zone", lat:28.582098, lng:77.085354, type:"Residential"},
  {no:46, locality:"Narela", ward:"Holambi Kalan", zone:"Narela Zone", lat:28.851329, lng:77.102015, type:"Residential"},
  {no:47, locality:"Narela", ward:"Holambi Kalan", zone:"Narela Zone", lat:28.852214, lng:77.097939, type:"Roadside"},
  {no:48, locality:"Narela", ward:"Holambi Kalan", zone:"Narela Zone", lat:28.851646, lng:77.10173, type:"Roadside"},
  {no:49, locality:"Narela", ward:"Holambi Kalan", zone:"Narela Zone", lat:28.850964, lng:77.101417, type:"Roadside"},
  {no:50, locality:"Narela", ward:"Holambi Kalan", zone:"Narela Zone", lat:28.850169, lng:77.101656, type:"Roadside"},
  {no:51, locality:"Narela", ward:"Holambi Kalan", zone:"Narela Zone", lat:28.851184, lng:77.104763, type:"Market (Street vending zone)"},
  {no:52, locality:"Narela", ward:"Holambi Kalan", zone:"Narela Zone", lat:28.851192, lng:77.104767, type:"Market (Street vending zone)"},
  {no:53, locality:"Narela", ward:"Holambi Kalan", zone:"Narela Zone", lat:28.851268, lng:77.105046, type:"Market (Street vending zone)"},
  {no:54, locality:"Wazirpur Industrial Area", ward:"Keshav Puram", zone:"Keshavpuram Zone", lat:28.697888, lng:77.159275, type:"Industrial"},
  {no:55, locality:"Wazirpur Industrial Area", ward:"Keshav Puram", zone:"Keshavpuram Zone", lat:28.698055, lng:77.160218, type:"Industrial"},
  {no:56, locality:"Wazirpur Industrial Area", ward:"Keshav Puram", zone:"Keshavpuram Zone", lat:28.698387, lng:77.159069, type:"Industrial"},
  {no:57, locality:"Wazirpur Industrial Area", ward:"Keshav Puram", zone:"Keshavpuram Zone", lat:28.699725, lng:77.159559, type:"Industrial"},
  {no:58, locality:"Wazirpur Industrial Area", ward:"Keshav Puram", zone:"Keshavpuram Zone", lat:28.695827, lng:77.160068, type:"Industrial"},
  {no:59, locality:"Wazirpur Industrial Area", ward:"Keshav Puram", zone:"Keshavpuram Zone", lat:28.698275, lng:77.160197, type:"Industrial"},
  {no:60, locality:"Wazirpur Industrial Area", ward:"Keshav Puram", zone:"Keshavpuram Zone", lat:28.698872, lng:77.159944, type:"Industrial"},
  {no:61, locality:"Wazirpur Industrial Area", ward:"Keshav Puram", zone:"Keshavpuram Zone", lat:28.698967, lng:77.15983, type:"Industrial"},
  {no:62, locality:"Jhilmil", ward:"Jhilmil", zone:"Shahdara North Zone", lat:28.673849, lng:77.320198, type:"Residential"},
  {no:63, locality:"Vivek Vihar", ward:"Jhilmil", zone:"Shahdara North Zone", lat:28.670149, lng:77.322205, type:"Roadside"},
  {no:64, locality:"Jhilmil Slum", ward:"Jhilmil", zone:"Shahdara North Zone", lat:28.673559, lng:77.314136, type:"Residential"},
  {no:65, locality:"Jhilmil", ward:"Jhilmil", zone:"Shahdara North Zone", lat:28.673492, lng:77.312063, type:"Residential"},
  {no:66, locality:"Vivek Vihar", ward:"Jhilmil", zone:"Shahdara North Zone", lat:28.666434, lng:77.309273, type:"Residential"},
  {no:67, locality:"Vivek Vihar", ward:"Jhilmil", zone:"Shahdara North Zone", lat:28.665358, lng:77.314691, type:"Residential"},
  {no:68, locality:"Vivek Vihar", ward:"Jhilmil", zone:"Shahdara North Zone", lat:28.665349, lng:77.314814, type:"Commercial"},
  {no:69, locality:"Narela", ward:"Narela", zone:"Narela Zone", lat:28.85552, lng:77.089941, type:"Market (Street vending zone)"},
  {no:70, locality:"Narela", ward:"Narela", zone:"Narela Zone", lat:28.857997, lng:77.093979, type:"Market (Street vending zone)"},
  {no:71, locality:"Narela", ward:"Narela", zone:"Narela Zone", lat:28.858057, lng:77.09388, type:"Roadside"},
  {no:72, locality:"Narela", ward:"Narela", zone:"Narela Zone", lat:28.855231, lng:77.089706, type:"Market (Street vending zone)"},
  {no:73, locality:"Narela", ward:"Narela", zone:"Narela Zone", lat:28.844793, lng:77.089216, type:"Roadside"},
  {no:74, locality:"Narela", ward:"Narela", zone:"Narela Zone", lat:28.858951, lng:77.087799, type:"Market (Street vending zone)"},
  {no:75, locality:"Maharani Bagh", ward:"Sidhartha Nagar", zone:"Central Zone", lat:28.575633, lng:77.262612, type:"Roadside"},
  {no:76, locality:"Maharani Bagh", ward:"Sidhartha Nagar", zone:"Central Zone", lat:28.575838, lng:77.26302, type:"Roadside"},
  {no:77, locality:"Maharani Bagh", ward:"Sidhartha Nagar", zone:"Central Zone", lat:28.577008, lng:77.264779, type:"Roadside"},
  {no:78, locality:"Maharani Bagh", ward:"Sidhartha Nagar", zone:"Central Zone", lat:28.577499, lng:77.26571, type:"Roadside"},
  {no:79, locality:"Sarai Kale Khan", ward:"Sidhartha Nagar", zone:"Central Zone", lat:28.586091, lng:77.259366, type:"Residential"},
  {no:80, locality:"Ashok Vihar Phase 2", ward:"Ashok Vihar", zone:"Keshavpuram Zone", lat:28.696102, lng:77.173207, type:"Residential"},
  {no:81, locality:"Wazirpur Industrial Area", ward:"Ashok Vihar", zone:"Keshavpuram Zone", lat:28.701846, lng:77.170463, type:"Industrial"},
  {no:82, locality:"Wazirpur Industrial Area", ward:"Ashok Vihar", zone:"Keshavpuram Zone", lat:28.701523, lng:77.170313, type:"Industrial"},
  {no:83, locality:"Wazirpur Industrial Area", ward:"Ashok Vihar", zone:"Keshavpuram Zone", lat:28.701132, lng:77.170223, type:"Industrial"},
  {no:84, locality:"Wazirabad", ward:"Timarpur", zone:"Civil Lines Zone", lat:28.726069, lng:77.218785, type:"Market (Street vending zone)"},
  {no:85, locality:"Wazirabad", ward:"Timarpur", zone:"Civil Lines Zone", lat:28.724938, lng:77.217938, type:"Market (Street vending zone)"},
  {no:86, locality:"Wazirabad", ward:"Timarpur", zone:"Civil Lines Zone", lat:28.72543, lng:77.218335, type:"Market (Street vending zone)"},
  {no:87, locality:"Jahangirpuri", ward:"Azadpur", zone:"Civil Lines Zone", lat:28.724822, lng:77.174646, type:"Market (Street vending zone)"},
  {no:88, locality:"Jahangirpuri", ward:"Azadpur", zone:"Civil Lines Zone", lat:28.726466, lng:77.173404, type:"Market (Street vending zone)"},
  {no:89, locality:"Jahangirpuri", ward:"Azadpur", zone:"Civil Lines Zone", lat:28.723446, lng:77.164387, type:"Roadside"},
  {no:90, locality:"Saket", ward:"Said-Ul-Ajaib", zone:"South Zone", lat:28.518328, lng:77.206269, type:"Residential"},
  {no:91, locality:"Saket", ward:"Said-Ul-Ajaib", zone:"South Zone", lat:28.516862, lng:77.20462, type:"Market (Street vending zone)"},
  {no:92, locality:"Saket", ward:"Said-Ul-Ajaib", zone:"South Zone", lat:28.515588, lng:77.206765, type:"Residential"},
  {no:93, locality:"Sukhdev Vihar", ward:"Sri Niwas Puri", zone:"Central Zone", lat:28.554654, lng:77.271367, type:"Residential"},
  {no:94, locality:"NFC", ward:"Sri Niwas Puri", zone:"Central Zone", lat:28.563404, lng:77.264638, type:"Residential"},
  {no:95, locality:"Okhla", ward:"Sri Niwas Puri", zone:"Central Zone", lat:28.548813, lng:77.276161, type:"Roadside"},
  {no:96, locality:"Madanpur Khadar", ward:"Madanpur Khadar East", zone:"Central Zone", lat:28.530874, lng:77.304526, type:"Roadside"},
  {no:97, locality:"Madanpur Khadar", ward:"Madanpur Khadar East", zone:"Central Zone", lat:28.530865, lng:77.304538, type:"Residential"},
  {no:98, locality:"Madanpur Khadar", ward:"Madanpur Khadar East", zone:"Central Zone", lat:28.538344, lng:77.305294, type:"Roadside"},
  {no:99, locality:"New Ashok Nagar", ward:"New Ashok Nagar", zone:"Shahdara South Zone", lat:28.59035, lng:77.302029, type:"Roadside"},
  {no:100, locality:"New Ashok Nagar", ward:"New Ashok Nagar", zone:"Shahdara South Zone", lat:28.59069, lng:77.302049, type:"Roadside"},
  {no:101, locality:"New Ashok Nagar", ward:"New Ashok Nagar", zone:"Shahdara South Zone", lat:28.594765, lng:77.306037, type:"Commercial"},
  {no:102, locality:"Kamla Nagar", ward:"Malka Ganj", zone:"Civil Lines Zone", lat:28.671996, lng:77.203723, type:"Residential"},
  {no:103, locality:"Malka Ganj", ward:"Malka Ganj", zone:"Civil Lines Zone", lat:28.676912, lng:77.207818, type:"Market (Street vending zone)"},
  {no:104, locality:"Jahangirpuri", ward:"Adarsh Nagar", zone:"Civil Lines Zone", lat:28.719893, lng:77.167474, type:"Market (Street vending zone)"},
  {no:105, locality:"Jahangirpuri", ward:"Adarsh Nagar", zone:"Civil Lines Zone", lat:28.721622, lng:77.165867, type:"Roadside"},
  {no:106, locality:"Nangloi", ward:"Jawalapuri", zone:"Rohini Zone", lat:28.68067, lng:77.081326, type:"Roadside"},
  {no:107, locality:"Nangloi", ward:"Jawalapuri", zone:"Rohini Zone", lat:28.68157, lng:77.075096, type:"Roadside"},
  {no:108, locality:"Nangloi", ward:"Nangloi Jat", zone:"Rohini Zone", lat:28.682259, lng:77.066167, type:"Roadside"},
  {no:109, locality:"Nangloi", ward:"Nangloi Jat", zone:"Rohini Zone", lat:28.682422, lng:77.066278, type:"Roadside"},
  {no:110, locality:"Ghanta Ghar Chowk on G.T. Road", ward:"Kamla Nagar", zone:"Keshavpuram Zone", lat:28.678801, lng:77.200543, type:"Residential"},
  {no:111, locality:"Ghanta Ghar Chowk, Subzi Mandi", ward:"Kamla Nagar", zone:"Keshavpuram Zone", lat:28.67538, lng:77.201582, type:"Residential"},
  {no:112, locality:"Palam", ward:"Palam", zone:"Najafgarh Zone", lat:28.58447, lng:77.086554, type:"Residential"},
  {no:113, locality:"Palam", ward:"Palam", zone:"Najafgarh Zone", lat:28.584921, lng:77.089819, type:"Commercial"},
  {no:114, locality:"Nizamuddin East area of New Delhi", ward:"Daryaganj", zone:"Central Zone", lat:28.593078, lng:77.244426, type:"Residential"},
  {no:115, locality:"Jangpura", ward:"Daryaganj", zone:"Central Zone", lat:28.586012, lng:77.248598, type:"Commercial"},
  {no:116, locality:"Okhla", ward:"Harkesh Nagar", zone:"Central Zone", lat:28.54498, lng:77.27896, type:"Roadside"},
  {no:117, locality:"Okhla", ward:"Harkesh Nagar", zone:"Central Zone", lat:28.543724, lng:77.279656, type:"Roadside"},
  {no:118, locality:"Okhla", ward:"Sarita Vihar", zone:"Central Zone", lat:28.539305, lng:77.283447, type:"Roadside"},
  {no:119, locality:"Okhla", ward:"Sarita Vihar", zone:"Central Zone", lat:28.538058, lng:77.286345, type:"Roadside"},
  {no:120, locality:"Shaheen Bagh", ward:"Abul Fazal Enclave", zone:"Central Zone", lat:28.545979, lng:77.306695, type:"Commercial"},
  {no:121, locality:"Shaheen Bagh", ward:"Abul Fazal Enclave", zone:"Central Zone", lat:28.545998, lng:77.306694, type:"Commercial"},
  {no:122, locality:"Trilokpuri", ward:"Trilokpuri", zone:"Shahdara South Zone", lat:28.601148, lng:77.307929, type:"Residential"},
  {no:123, locality:"Maharani Bagh", ward:"Trilokpuri", zone:"Shahdara South Zone", lat:28.607778, lng:77.309327, type:"Roadside"},
  {no:124, locality:"Narela", ward:"Alipur", zone:"Narela Zone", lat:28.83584, lng:77.128263, type:"Roadside"},
  {no:125, locality:"Kalyan Vihar", ward:"Mukherjee Nagar", zone:"Civil Lines Zone", lat:28.687968, lng:77.199539, type:"Market (Street vending zone)"},
  {no:126, locality:"Jahangirpuri", ward:"Bhalswa", zone:"Civil Lines Zone", lat:28.729147, lng:77.171477, type:"Market (Street vending zone)"},
  {no:127, locality:"Nangloi", ward:"Nilothi", zone:"Narela Zone", lat:28.681928, lng:77.055288, type:"Roadside"},
  {no:128, locality:"GT Karnal Road Industrial Area", ward:"Sangam Park", zone:"Keshavpuram Zone", lat:28.700656, lng:77.183532, type:"Residential"},
  {no:129, locality:"Kalyan Vihar", ward:"Model Town", zone:"Keshavpuram Zone", lat:28.691779, lng:77.200579, type:"Market (Street vending zone)"},
  {no:130, locality:"Chandni Chowk", ward:"Chandni Chowk", zone:"City S.P. Zone", lat:28.650607, lng:77.230944, type:"Market (Street vending zone)"},
  {no:131, locality:"Chandni Chowk", ward:"Jama Masjid", zone:"City S.P. Zone", lat:28.654485, lng:77.234767, type:"Market (Street vending zone)"},
  {no:132, locality:"Chandni Chowk", ward:"Chandani Mahal", zone:"City S.P. Zone", lat:28.641112, lng:77.235521, type:"Roadside"},
  {no:133, locality:"Chandni Chowk", ward:"Ballimaran", zone:"City S.P. Zone", lat:28.654378, lng:77.218955, type:"Market (Street vending zone)"},
  {no:134, locality:"Dwarka Mor", ward:"Mohan Garden", zone:"West Zone", lat:28.619967, lng:77.030777, type:"Residential"},
  {no:135, locality:"Mohit Nagar", ward:"Kakrola", zone:"Najafgarh Zone", lat:28.60792, lng:77.034851, type:"Market (Street vending zone)"},
  {no:136, locality:"Najafgarh", ward:"Najafgarh", zone:"Najafgarh Zone", lat:28.607481, lng:76.950638, type:"Residential"},
  {no:137, locality:"Palam", ward:"Sadh Nagar", zone:"Najafgarh Zone", lat:28.585542, lng:77.089378, type:"Residential"},
  {no:138, locality:"Jangpura", ward:"Lajpat Nagar", zone:"Central Zone", lat:28.586283, lng:77.248353, type:"Commercial"},
  {no:139, locality:"Madanpur Khadar", ward:"Madanpur Khadar West", zone:"Central Zone", lat:28.533148, lng:77.298129, type:"Roadside"},
  {no:140, locality:"New Kondli", ward:"Gharoli", zone:"Shahdara South Zone", lat:28.603693, lng:77.335593, type:"Market (Street vending zone)"},
  {no:141, locality:"Preet Vihar", ward:"Preet Vihar", zone:"Shahdara South Zone", lat:28.641209, lng:77.294525, type:"Market (Street vending zone)"},
  {no:142, locality:"Geeta Colony", ward:"Krishna Nagar", zone:"Shahdara South Zone", lat:28.657856, lng:77.276612, type:"Residential"},
  {no:143, locality:"Shiv Vihar, Phase 6, Karawal Nagar", ward:"Karawal Nagar-East", zone:"Shahdara North Zone", lat:28.7191, lng:77.283345, type:"Residential"},
  {no:144, locality:"Karampura Flyover", ward:"Karam Pura", zone:"Karol Bagh Zone", lat:28.656025, lng:77.150679, type:"Roadside"}
];

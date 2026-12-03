/**
 * ============================================================
 *  API — backend for the Banana Thesis Tracker app (GitHub Pages)
 * ============================================================
 *  Put this in the SAME Apps Script project as ThesisTracker.gs,
 *  as a script file named  WebApp. (No HTML file is needed; if you
 *  added "Index" earlier, delete it.)
 *
 *  1. Deploy → New deployment → gear → Web app
 *       Execute as:       Me
 *       Who has access:   Anyone
 *     → Deploy → copy the Web app URL (ends in /exec).
 *  2. Paste that URL into config.js in the GitHub repo.
 *  3. After changing this code: Deploy → Manage deployments → pencil →
 *     Version: New version → Deploy. The URL stays the same.
 *
 *  Members sign in with their team email + password (see CFG.accounts).
 *  Every change is written to the "Activity" tab with who made it.
 * ============================================================
 */

let CURRENT_USER = '';   // set per request; used to fill "Done by"

/** Opening the API link in a browser shows a friendly page that points to the app. */
const APP_URL = 'https://feliciety02.github.io/Thesis-Tracker-Mobile/';
function doGet() {
  const html =
    '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f4f5e8;font-family:Arial,sans-serif;color:#1f3b33}' +
    '.c{background:#fff;border-radius:18px;padding:28px 24px;max-width:360px;margin:16px;text-align:center;box-shadow:0 8px 24px rgba(31,59,51,.1)}' +
    'h1{font-size:24px;margin:8px 0}p{color:#5f6f66;font-size:14px}' +
    'a{display:block;background:#1f4b3a;color:#fff;text-decoration:none;font-weight:bold;padding:14px;border-radius:12px;margin-top:16px}</style></head>' +
    '<body><div class="c"><h1>Banana Thesis Tracker</h1>' +
    '<p>The tracker server is running. This link is only the connection to the Google Sheet. Open the app to use the tracker.</p>' +
    '<a href="' + APP_URL + '" target="_top">Open the tracker app</a></div></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('Banana Thesis Tracker')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** The app sends {user, fn, args} as text/plain JSON (avoids a CORS preflight). */
function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const args0 = Array.isArray(req.args) ? req.args : [];
    const open = { authStart: authStart, authForgot: authForgot, authVerify: authVerify, authLogin: authLogin };
    if (open[req.fn]) return json_({ ok: true, data: open[req.fn].apply(null, args0) });   // sign-in steps need no token
    const acct = tokenAccount_(req.token);
    if (!acct) return json_({ ok: false, auth: true, error: 'Please sign in.' });
    if (req.fn === 'authLogout') return json_({ ok: true, data: authLogout(req.token) });
    const user = acct.tab;
    CURRENT_USER = user;
    const actions = {
      getData: getData, updateTask: updateTask, addTask: addTask, updateRevision: updateRevision,
      updateSample: updateSample, updateSupply: updateSupply, updateSupplyDetails: updateSupplyDetails, setRcpcDate: setRcpcDate,
      uploadPhoto: uploadPhoto, createSample: createSample, exportValidatedDataset: exportValidatedDataset,
      updateRevisions: updateRevisions, rescheduleTasks: rescheduleTasks,
      deleteTask: deleteTask, addSupply: addSupply, deleteSupply: deleteSupply, uploadReceipt: uploadReceipt,
      addRecord: addRecord, updateRecord: updateRecord, deleteRecord: deleteRecord, setSetting: setSetting,
      submitSamples: submitSamples, listPhotos: listPhotos, getVersion: getVersion, deleteSample: deleteSample, deletePhoto: deletePhoto,
    };
    const fn = actions[req.fn];
    if (!fn) throw new Error('Unknown action: ' + req.fn);
    const args = Array.isArray(req.args) ? req.args : [];
    if (req.fn !== 'getData' && req.fn !== 'listPhotos' && req.fn !== 'getVersion') {
      let what = req.fn;
      try { what = describe_(req.fn, args); } catch (err) {}   // described before the change (so deletes keep their names)
      const result = fn.apply(null, args);   // writes return only what changed (fast)
      try { logActivity_(user, what); } catch (err) { /* never block a save on the log */ }
      try { const auto = autoLinks_(); if (auto.length) logActivity_('Auto', 'linked updates: ' + auto.join('; ')); } catch (err) { /* linking is a bonus, never a blocker */ }
      bumpVersion_();                        // everyone else's app sees the change within seconds
      return json_({ ok: true, data: result, version: currentVersion_() });
    }
    return json_({ ok: true, data: fn.apply(null, args) });
  } catch (err) {
    const message = String((err && err.message) || err);
    if (/DriveApp\.\w+/.test(message) && /googleapis\.com\/auth\/drive/.test(message))
      return json_({ ok: false, error: 'Google Drive access is not authorized. The deployment owner must run setupPhotoFolder in the Apps Script editor and approve Drive access.' });
    return json_({ ok: false, error: message });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- activity log ---------- */
function activitySheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName('Activity');
  if (!sh) {
    sh = ss.insertSheet('Activity');
    sh.setTabColor('#588d10');
    sh.getRange(1, 1, 1, 3).setValues([['When', 'Who', 'What']])
      .setBackground('#1f4b3a').setFontColor('#ffffff').setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 150); sh.setColumnWidth(2, 90); sh.setColumnWidth(3, 560);
  }
  return sh;
}

function short_(t, n) { t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; }

function describe_(fn, a) {
  const ss = SpreadsheetApp.getActive();
  const show = v => v === true ? 'yes' : v === false ? 'no' : (v === '' || v == null ? '(blank)' : String(v));
  if (fn === 'updateTask') {
    const r = ss.getSheetByName(a[0]).getRange(Number(a[1]), 1, 1, 2).getValues()[0];
    return 'updated ' + r[0] + ' "' + short_(r[1], 50) + '": ' + a[2] + ' → ' + show(a[3]);
  }
  if (fn === 'addTask') return 'added a task for ' + a[0] + ': "' + short_(a[1] && a[1].task, 60) + '"';
  if (fn === 'updateRevision') {
    const c = ss.getSheetByName('Panel Revisions').getRange(Number(a[0]), 3).getValue();
    return 'panel item "' + short_(c, 50) + '": ' + a[1] + ' → ' + show(a[2]);
  }
  if (fn === 'updateSample') return 'sample ' + a[0] + ': ' + a[1] + ' → ' + show(a[2]);
  if (fn === 'updateRevisions') return 'marked ' + (a[0] || []).length + ' panel item(s) ' + (a[1] === 'C' ? 'complied' : a[1]) + (a[2] ? ' · done by ' + a[2] : '');
  if (fn === 'rescheduleTasks') return 'moved ' + (a[0] || []).length + ' overdue task(s) to ' + a[1];
  if (fn === 'exportValidatedDataset') return 'exported the RCPC-validated photos into class folders';
  if (fn === 'createSample') return 'started new sample ' + a[0];
  if (fn === 'deleteSample') return 'deleted sample ' + a[0] + ' and its photos (label can be used again)';
  if (fn === 'deletePhoto') return 'deleted photo ' + imageFileName_(a[0], Number(a[1]));
  if (fn === 'deleteTask') {
    const r = ss.getSheetByName(a[0]).getRange(Number(a[1]), 1, 1, 2).getValues()[0];
    return 'deleted task ' + r[0] + ' "' + short_(r[1], 50) + '"';
  }
  if (fn === 'addSupply') return 'added expense "' + short_(a[0] && a[0].item, 40) + '"';
  if (fn === 'uploadReceipt') return 'attached a receipt to "' + short_(ss.getSheetByName('Expenses').getRange(Number(a[0]), 1).getValue(), 40) + '"';
  if (fn === 'deleteSupply') return 'deleted expense "' + short_(ss.getSheetByName('Expenses').getRange(Number(a[0]), 1).getValue(), 40) + '"';
  if (fn === 'updateSupply') {
    const item = ss.getSheetByName('Expenses').getRange(Number(a[0]), 1).getValue();
    return 'expense "' + short_(item, 40) + '": ' + a[1] + ' → ' + show(a[2]);
  }
  if (fn === 'uploadPhoto') {
    const id = a[0];
    const n = Number(a[1]);
    return 'took photo ' + id + '_' + ('0' + n).slice(-2) + '.jpg (' + (CFG.photoAngles[n - 1] || 'angle ' + n) + ')';
  }
  if (fn === 'setRcpcDate') return 'set the DA RCPC submission date → ' + show(a[0]);
  if (fn === 'submitSamples') return 'marked ' + (a[0] || []).length + ' sample(s) submitted to DA RCPC on ' + show(a[1]) + ': ' + short_((a[0] || []).join(', '), 80);
  if (fn === 'setSetting') return 'set ' + ({ leafGoal: 'the leaf goal', classGoal: 'the per-class goal', defenseDate: 'the final defense date', collectionDate: 'the RCPC collection date' }[a[0]] || a[0]) + ' → ' + show(a[1]);
  if (fn === 'addRecord') return 'added to ' + RECORDS[a[0]].tab + ': "' + short_(recordLabel_(a[0], a[1]), 50) + '"';
  if (fn === 'updateRecord' || fn === 'deleteRecord') {
    const R = RECORDS[a[0]], vals = ss.getSheetByName(R.tab).getRange(Number(a[1]), 1, 1, R.fields.length).getValues()[0];
    const obj = {}; R.fields.forEach((f, i) => { obj[f[0]] = vals[i]; });
    return (fn === 'deleteRecord' ? 'deleted from ' : 'updated in ') + R.tab + ' "' + short_(recordLabel_(a[0], obj), 50) + '"' + (fn === 'updateRecord' ? ': ' + a[2] + ' → ' + show(a[3]) : '');
  }
  return fn;
}

function logActivity_(user, what) {
  const sh = activitySheet_();
  sh.insertRowAfter(1);
  sh.getRange(2, 1, 1, 3).setValues([[new Date(), user, what]]);
  sh.getRange(2, 1).setNumberFormat('mmm d, h:mm am/pm');
  if (sh.getMaxRows() > 600) sh.deleteRows(502, sh.getMaxRows() - 501); // keep the newest ~500
}

function readActivity_(tz) {
  const sh = SpreadsheetApp.getActive().getSheetByName('Activity');
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, Math.min(10, sh.getLastRow() - 1), 3).getValues()
    .filter(r => r[1])
    .map(r => ({ when: r[0] instanceof Date ? Utilities.formatDate(r[0], tz, 'MMM d, h:mm a') : String(r[0]), who: String(r[1]), what: String(r[2]) }));
}

/* ---------- helpers ---------- */
function fmtDate_(v, tz) {
  return v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : '';
}
function parseDate_(s) {
  if (!s) return '';
  const p = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!p) throw new Error('Use a valid date in YYYY-MM-DD format');
  const d = new Date(Number(p[1]), Number(p[2]) - 1, Number(p[3]));
  if (d.getFullYear() !== Number(p[1]) || d.getMonth() !== Number(p[2]) - 1 || d.getDate() !== Number(p[3]))
    throw new Error('That date does not exist');
  return d;
}
function parseLink_(formula, value) {
  const m = String(formula || '').match(/HYPERLINK\("([^"]+)"\s*[,;]\s*"([^"]*)"\)/i);
  if (m) return { url: m[1], label: m[2] };
  if (/^https?:\/\//.test(String(value))) return { url: String(value), label: 'Link' };
  return null;
}
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try { return fn(); } finally { lock.releaseLock(); }
}
/** A retry after a lost response must return the original row instead of adding a duplicate. */
function createOnce_(kind, requestId, fn) {
  if (!requestId) return fn();                 // older app versions
  requestId = String(requestId);
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(requestId)) throw new Error('Invalid create request ID');
  const props = PropertiesService.getScriptProperties(), key = 'CREATE_' + kind + '_' + requestId;
  const old = props.getProperty(key);
  if (old) return JSON.parse(old);
  const result = fn();
  try {
    props.setProperty(key, JSON.stringify(result));
    const keys = JSON.parse(props.getProperty('CREATE_KEYS') || '[]');
    keys.push(key);
    while (keys.length > 120) props.deleteProperty(keys.shift());
    props.setProperty('CREATE_KEYS', JSON.stringify(keys));
  } catch (e) { console.error('Could not remember create request ' + requestId + ': ' + e); }
  return result;
}
function sheet_(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error('Missing tab "' + name + '". Run setupTracker first.');
  return sh;
}
function memberSheet_(tab) {
  if (!CFG.members.some(m => m.tab === tab)) throw new Error('Unknown member: ' + tab);
  return sheet_(tab);
}
function suppliesTotalRow_(sh) {
  const vals = sh.getRange(3, 4, Math.max(1, sh.getLastRow() - 2), 1).getValues();
  for (let i = 0; i < vals.length; i++) if (vals[i][0] === 'TOTAL') return i + 3;
  return sh.getLastRow() + 1;
}

/* ---------- read ---------- */
function getData() {
  const ss = SpreadsheetApp.getActive();
  const tz = ss.getSpreadsheetTimeZone();

  const members = CFG.members.map(m => {
    const sh = ss.getSheetByName(m.tab);
    const tasks = [];
    if (sh && sh.getLastRow() >= 4) {
      const rng = sh.getRange(4, 1, sh.getLastRow() - 3, 10);
      const v = rng.getValues(), f = rng.getFormulas();
      v.forEach((r, i) => {
        if (!r[1]) return;
        tasks.push({
          row: i + 4, id: String(r[0]), task: String(r[1]), category: String(r[2] || ''),
          priority: String(r[3] || ''), status: String(r[4] || 'Not Started'), due: fmtDate_(r[5], tz),
          link: parseLink_(f[i][6], r[6]), notes: String(r[7] || ''), completed: fmtDate_(r[8], tz), doneBy: String(r[9] || ''),
        });
      });
    }
    return { tab: m.tab, name: m.name, role: m.role, email: m.email, color: m.color, light: m.light, prefix: m.prefix, tasks };
  });

  const revisions = [];
  const rev = ss.getSheetByName('Panel Revisions');
  if (rev && rev.getLastRow() >= 4) {
    rev.getRange(4, 1, rev.getLastRow() - 3, 9).getValues().forEach((r, i) => {
      if (!r[2]) return;
      revisions.push({
        row: i + 4, item: String(r[0]), section: String(r[1]), comment: String(r[2]), owner: String(r[3]),
        status: String(r[4] || 'NC'), page: String(r[5] || ''), signed: r[6] === true, notes: String(r[7] || ''), doneBy: String(r[8] || ''),
      });
    });
  }

  const samples = [];
  const imagesById = {};
  const smp = ss.getSheetByName('DA RCPC Samples');
  if (smp && smp.getLastRow() >= 4) {
    const srng = smp.getRange(4, 1, smp.getLastRow() - 3, 16);
    const sf = srng.getFormulas();
    srng.getValues().forEach((r, i) => {
      const sampleId = String(r[0] || '');
      if (!SAMPLE_ID_RE.test(sampleId)) {
        const base = /^↳/.test(sampleId) ? photoBase_(r[6]) : '';
        if (base) {
          const id = base.split('_')[0], angle = Number(base.split('_')[1]);
          const link = parseLink_(sf[i][13], r[13]);
          (imagesById[id] = imagesById[id] || []).push({ angle, name: String(r[6]), url: link ? link.url : '',
            capturedAt: r[2] instanceof Date ? r[2].getTime() : 0 });
        }
        return;
      }
      const fl = parseLink_(sf[i][13], r[13]);
      samples.push({
        folder: fl ? fl.url : '',
        images: [],
        angles: String(r[14] || '').split(/[^0-9]+/).filter(String).map(Number),
        gps: String(r[15] || ''),
        row: i + 4, id: String(r[0]), disease: String(r[1] || ''), date: fmtDate_(r[2], tz), site: String(r[3] || ''),
        by: String(r[4] || ''), photos: r[5] === '' ? '' : Number(r[5]), cotton: r[7] === true, bagged: r[8] === true,
        submitted: fmtDate_(r[9], tz), validated: String(r[10] || ''), notes: String(r[12] || ''),
      });
    });
    samples.forEach(s => { s.images = (imagesById[s.id] || []).sort((a, b) => a.angle - b.angle); });
  }

  const supplies = [];
  const sup = ss.getSheetByName('Expenses');
  if (sup) {
    const total = suppliesTotalRow_(sup);
    if (total > 3) {
      const srng = sup.getRange(3, 1, total - 3, 11), sfm = srng.getFormulas();
      srng.getValues().forEach((r, i) => {
        if (!r[0]) return;
        const rc = parseLink_(sfm[i][10], r[10]);
        supplies.push({
          category: String(r[8] || ''), date: fmtDate_(r[9], tz), receipt: rc ? rc.url : '',
          row: i + 3, item: String(r[0] || ''), purpose: String(r[1] || ''), qty: r[2] === '' ? '' : Number(r[2]),
          cost: r[3] === '' ? '' : Number(r[3]), assigned: String(r[5] || ''), bought: r[6] === true, notes: String(r[7] || ''),
        });
      });
    }
  }

  const lists = ss.getSheetByName('Lists');
  const classes = lists
    ? lists.getRange(2, 4, 30, 1).getValues().map(r => String(r[0])).filter(String)
    : CFG.classes;

  const dash = ss.getSheetByName('Dashboard');
  return {
    title: CFG.title,
    thesisTitle: CFG.thesisTitle,
    sheetUrl: ss.getUrl(),
    rcpcDate: dash ? fmtDate_(dash.getRange('E4').getValue(), tz) : '',
    members, revisions, samples, supplies,
    activity: readActivity_(tz),
    photoFolderUrl: photoRootUrl_(),
    receiptFolderUrl: folderUrl_('RECEIPT_FOLDER_ID'),
    exportFolderUrl: folderUrl_('EXPORT_FOLDER_ID'),
    backupFolderUrl: folderUrl_('BACKUP_FOLDER_ID'),
    photoAngles: CFG.photoAngles,
    links: Object.keys(LINKS).map(k => LINKS[k]),
    lists: { expenseCategories: CFG.expenseCategories, statuses: CFG.statuses, priorities: CFG.priorities, categories: CFG.categories, classes, revStatuses: CFG.revStatuses },
    version: currentVersion_(),
    records: readRecords_(tz),
    settings: readSettings_(),
    panel: { adviser: 'Ma\'am Charisse Barbosa', members: ['Mr. Aborde', 'Mr. Hernando', 'Ms. Yara'], defense: 'Outline Defense · Sep 22, 2026 · Accepted with major revision' },
  };
}

/* ---------- write ---------- */
function requireTaskId_(sh, row, expectedId) {
  if (!expectedId) throw new Error('This task change is from an older app version. Refresh the app and try again.');
  const actual = String(sh.getRange(row, 1).getValue() || '');
  if (!actual || !sh.getRange(row, 2).getValue()) throw new Error('That task no longer exists');
  if (actual !== String(expectedId)) throw new Error('That task was replaced. Refresh the app before editing it.');
}
function updateTask(tab, row, field, value, expectedId) {
  return withLock_(() => {
    const sh = memberSheet_(tab);
    row = Number(row);
    if (row < 4) throw new Error('Bad row');
    requireTaskId_(sh, row, expectedId);
    const taskName = String(sh.getRange(row, 2).getValue() || '');
    const col = { task: 2, category: 3, priority: 4, status: 5, due: 6, notes: 8, doneBy: 10 }[field];
    if (!col) throw new Error('Field not editable: ' + field);
    if (field === 'status' && value === 'Done' && tab === 'Fe Anne' && (sh.getRange(row, 1).getValue() === 'F-11' || /^Submit fresh, labeled samples to DA RCPC/i.test(taskName))) {
      if (CURRENT_USER && CURRENT_USER !== 'Fe Anne') throw new Error('Fe Anne handles the RCPC hand-over for the team.');
      const props = PropertiesService.getScriptProperties(), collectionDate = props.getProperty('SET_collectionDate');
      if (!collectionDate) throw new Error('Choose the collection date in DA RCPC hand-over first.');
      const samples = sheet_('DA RCPC Samples'), tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
      const today = fmtDate_(new Date(), tz), stamp = parseDate_(today);
      const plannedDue = parseDate_(collectionDate); plannedDue.setDate(plannedDue.getDate() + 1);
      if (today !== fmtDate_(plannedDue, tz)) throw new Error('This batch must be handed over the day after collection: ' + fmtDate_(plannedDue, tz));
      const rows = samples.getLastRow() >= 4 ? samples.getRange(4, 1, samples.getLastRow() - 3, 10).getValues() : [];
      let found = false;
      rows.forEach((r, i) => {
        if (!SAMPLE_ID_RE.test(String(r[0] || '')) || !(r[2] instanceof Date) || fmtDate_(r[2], tz) !== collectionDate) return;
        found = true;
        if (!r[9]) samples.getRange(i + 4, 10).setValue(stamp);
      });
      if (!found) throw new Error('No collected samples have the planned collection date.');
      props.deleteProperty('SET_collectionDate');
    }
    sh.getRange(row, col).setValue(field === 'due' ? parseDate_(value) : value);
    if (field === 'status') {
      const stamp = sh.getRange(row, 9), by = sh.getRange(row, 10);
      if (value === 'Done') {
        if (!stamp.getValue()) stamp.setValue(new Date());
        if (!by.getValue() && CURRENT_USER) by.setValue(CURRENT_USER);   // whoever marked it done
      } else { stamp.clearContent(); by.clearContent(); }
    }
    return true;
  });
}

function addTask(tab, t, requestId) {
  return withLock_(() => createOnce_('task', requestId, () => {
    const sh = memberSheet_(tab);
    if (!t || !String(t.task || '').trim()) throw new Error('Task text is required');
    const vals = sh.getRange(4, 1, CFG.maxRows, 2).getValues();
    let row = -1, max = 0;
    vals.forEach((r, i) => {
      const m = String(r[0]).match(/(\d+)$/);
      if (m) max = Math.max(max, Number(m[1]));
      if (row < 0 && !r[1]) row = i + 4;
    });
    if (row < 0) throw new Error('This tab is full (' + CFG.maxRows + ' tasks).');
    // Keep IDs increasing even when the highest numbered task was deleted and its row is reused.
    const props = PropertiesService.getScriptProperties(), seqKey = 'TASK_SEQ_' + tab;
    const next = Math.max(max, Number(props.getProperty(seqKey)) || 0) + 1;
    const id = tab.charAt(0).toUpperCase() + '-' + String(next).padStart(2, '0');
    sh.getRange(row, 1, 1, 6).setValues([[id, String(t.task).trim(), t.category || '', t.priority || 'Medium', 'Not Started', parseDate_(t.due)]]);
    sh.getRange(row, 8).setValue(t.notes || '');
    props.setProperty(seqKey, String(next));
    return { row: row, id: id, task: String(t.task).trim(), category: t.category || '', priority: t.priority || 'Medium',
             status: 'Not Started', due: t.due || '', link: null, notes: t.notes || '', completed: '' };
  }));
}

function deleteTask(tab, row, expectedId) {
  return withLock_(() => {
    const sh = memberSheet_(tab);
    row = Number(row);
    if (row < 4) throw new Error('Bad row');
    requireTaskId_(sh, row, expectedId);
    sh.getRange(row, 1, 1, 10).clearContent();  // keeps the dropdowns; the row is reused by the next new task
    return true;
  });
}

/** Bulk: set many panel items' status at once (e.g. "mark complied · done by me"). */
function updateRevisions(rows, status, doneBy) {
  if (CFG.revStatuses.indexOf(status) < 0) throw new Error('Bad status');
  return withLock_(() => {
    const sh = sheet_('Panel Revisions');
    (rows || []).map(Number).filter(r => r >= 4).forEach(r => {
      sh.getRange(r, 5).setValue(status);
      sh.getRange(r, 9).setValue(status === 'C' ? (doneBy || CURRENT_USER || '') : '');
    });
    return true;
  });
}

/** Bulk: move many tasks' due date (e.g. everything overdue to next Friday). items = [{tab,row,id}] */
function rescheduleTasks(items, iso) {
  const d = parseDate_(iso);
  if (!d) throw new Error('Pick a date');
  return withLock_(() => {
    const targets = (items || []).map(it => ({ sh: memberSheet_(it.tab), row: Number(it.row), id: it.id }));
    targets.forEach(it => { if (it.row < 4) throw new Error('Bad row'); requireTaskId_(it.sh, it.row, it.id); });
    targets.forEach(it => it.sh.getRange(it.row, 6).setValue(d));
    return true;
  });
}

function updateRevision(row, field, value) {
  return withLock_(() => {
    const sh = sheet_('Panel Revisions');
    row = Number(row);
    if (row < 4) throw new Error('Bad row');
    const col = { status: 5, page: 6, signed: 7, notes: 8, doneBy: 9 }[field];
    if (!col) throw new Error('Field not editable: ' + field);
    sh.getRange(row, col).setValue(value);
    if (field === 'status') {
      const by = sh.getRange(row, 9);
      if (value === 'C') { if (!by.getValue() && CURRENT_USER) by.setValue(CURRENT_USER); }
      else by.clearContent();
    }
    return true;
  });
}

/* ---------- samples (addressed by label, e.g. "FA-004") ---------- */
function sampleRow_(sh, id) {
  const last = Math.max(4, sh.getLastRow());
  const ids = sh.getRange(4, 1, last - 3, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return i + 4;
  return -1;
}

function imageFileName_(id, angle) { return id + '_' + ('0' + angle).slice(-2) + '.jpg'; }
function imageRowLabel_(angle) { return '↳ ' + ('0' + angle).slice(-2) + ' ' + CFG.photoAngles[angle - 1]; }
function requireSampleOwner_(id) {
  const owner = CFG.members.find(m => id.indexOf(m.prefix + '-') === 0);
  if (CURRENT_USER && (!owner || owner.tab !== CURRENT_USER)) throw new Error('Only the member who owns this sample can delete it or its photos.');
}
function requireSampleEditor_(id, allowLeader) {
  const owner = CFG.members.find(m => id.indexOf(m.prefix + '-') === 0);
  if (CURRENT_USER && (!owner || owner.tab !== CURRENT_USER && !(allowLeader && CURRENT_USER === 'Fe Anne')))
    throw new Error('Sign in as the sample owner to change this sample.');
}
function emptySampleSlot_(values) {
  // Blank template rows can contain unchecked boxes and the old Match? formula.
  return [0, 1, 2, 3, 4, 5, 6, 9, 10, 12, 13, 14, 15].every(i => values[i] === '' || values[i] == null) &&
    [7, 8].every(i => values[i] === '' || values[i] == null || values[i] === false);
}
/** Keep five identifiable image rows immediately beneath the parent sample. Safe to rerun. */
function ensureSampleImageRows_(sh, id, parentHint) {
  const parent = parentHint || sampleRow_(sh, id);
  if (parent < 4) throw new Error('Sample row not found: ' + id);
  const count = CFG.photoAngles.length;
  if (parent + count <= sh.getMaxRows() && sh.getRange(parent + 1, 1, count, 15).getValues()
      .every((r, i) => String(r[0] || '') === imageRowLabel_(i + 1) && String(r[14] || '') === String(i + 1))) return parent;
  for (let angle = 1; angle <= count; angle++) {
    const row = parent + angle, name = imageFileName_(id, angle);
    if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), row - sh.getMaxRows());
    const cells = sh.getRange(row, 1, 1, 16);
    const values = cells.getValues()[0];
    const label = imageRowLabel_(angle);
    if (String(values[0] || '') !== label || String(values[14] || '') !== String(angle)) {
      if (!emptySampleSlot_(values) && !(String(values[0] || '') === label && !values[14])) sh.insertRowsBefore(row, 1);
      const target = sh.getRange(row, 1, 1, 16);
      target.clearContent().clearDataValidations();
      sh.getRange(row, 7).setValue(name);
    }
    sh.getRange(row, 1).setValue(label);
    if (!sh.getRange(row, 7).getValue()) sh.getRange(row, 7).setValue(name);
    sh.getRange(row, 15).setNumberFormat('@').setValue(String(angle));
    sh.getRange(row, 3).setNumberFormat('mmm d, yyyy h:mm am/pm');
    sh.getRange(row, 1, 1, 16).setBackground('#f3f7ef').setFontColor('#355c43');
    sh.setRowHeight(row, 28);
  }
  return parent;
}

/** Adds a new sample row for a label the app handed out (FA-004, RJ-012, …). Safe to call twice. */
function createSample(id, date) {
  id = String(id || '').toUpperCase();
  requireSampleEditor_(id, false);
  return createSampleUnchecked_(id, date);
}
function createSampleUnchecked_(id, date) {
  const m = CFG.members.find(x => id.indexOf(x.prefix + '-') === 0);
  if (!m || !/^[A-Z]{2}-\d{3,}$/.test(id)) throw new Error('Bad sample label: ' + id);
  return withLock_(() => {
    const sh = sheet_('DA RCPC Samples');
    let row = sampleRow_(sh, id);
    if (row > 0) { ensureSampleImageRows_(sh, id); return { id: id, row: row }; }
    const vals = sh.getRange(4, 1, Math.max(1, sh.getMaxRows() - 3), 16).getValues();
    row = -1;
    for (let i = 0; i < vals.length; i++) if (emptySampleSlot_(vals[i])) { row = i + 4; break; }
    if (row < 0) { sh.insertRowsAfter(sh.getMaxRows(), 50); row = vals.length + 4; }
    sh.getRange(row, 1).setValue(id).setBackground(m.light).setFontWeight('bold').setHorizontalAlignment('center');
    sh.getRange(row, 5).setValue(m.tab);
    sh.getRange(row, 2).setDataValidation(listRule_(SpreadsheetApp.getActive(), 4));
    sh.getRange(row, 5).setDataValidation(listRule_(SpreadsheetApp.getActive(), 6));
    sh.getRange(row, 11).setDataValidation(listRule_(SpreadsheetApp.getActive(), 4));
    sh.getRange(row, 8, 1, 2).insertCheckboxes();
    sh.getRange(row, 3).setNumberFormat('mmm d, yyyy');
    sh.getRange(row, 10).setNumberFormat('mmm d, yyyy');
    // Reserving a label does not count as photographing the leaf.
    sh.getRange(row, 7).setFormulaR1C1('=IF(RC6="","",RC1&"_01.jpg … "&RC1&"_"&TEXT(RC6,"00")&".jpg")');
    sh.getRange(row, 15).setNumberFormat('@');
    ensureSampleImageRows_(sh, id);
    return { id: id, row: row };
  });
}

/** Deletes a sample: clears its row (so the label can be used again) and moves its photos to the Drive trash. */
function deleteSample(id) {
  id = String(id || '').toUpperCase();
  if (!/^[A-Z]{2}-\d{3,}$/.test(id)) throw new Error('Bad sample label: ' + id);
  requireSampleOwner_(id);
  const files = photoFilesFor_(id), folder = sampleFolder_(id, false);
  const trashed = [];
  let folderTrashed = false;
  try {
    files.forEach(f => { f.setTrashed(true); trashed.push(f); });
    if (folder) { folder.setTrashed(true); folderTrashed = true; }
    withLock_(() => {
      const sh = sheet_('DA RCPC Samples');
      const row = sampleRow_(sh, id);
      if (row < 0) return;
      ensureSampleImageRows_(sh, id);
      sh.deleteRows(row + 1, CFG.photoAngles.length);
      sh.getRange(row, 1, 1, 16).clearContent();             // checkboxes and dropdowns stay; the row is reused by the next new sample
      sh.getRange(row, 1).setBackground(null);
    });
  } catch (e) {
    if (folderTrashed) try { folder.setTrashed(false); } catch (restoreError) { console.error(restoreError); }
    trashed.forEach(f => { try { f.setTrashed(false); } catch (restoreError) { console.error(restoreError); } });
    throw e;
  }
  try {                                                       // copies made by "Export for training"
    const exp = PropertiesService.getScriptProperties().getProperty('EXPORT_FOLDER_ID');
    if (exp) {
      const subs = DriveApp.getFolderById(exp).getFolders();
      while (subs.hasNext()) { const fi = subs.next().getFiles(); while (fi.hasNext()) { const f = fi.next(); if (!f.isTrashed() && f.getName().toUpperCase().indexOf(id + '_') === 0) f.setTrashed(true); } }
    }
  } catch (e) { console.error('Could not trash exported photos for ' + id + ': ' + e); }
  return { photos: trashed.length };
}

function updateSample(id, field, value) {
  id = String(id || '').toUpperCase();
  if (!SAMPLE_ID_RE.test(id)) throw new Error('Bad sample label: ' + id);
  requireSampleEditor_(id, true);
  const col = { disease: 2, date: 3, site: 4, cotton: 8, bagged: 9, submitted: 10, validated: 11, notes: 13, gps: 16 }[field];
  if (!col) throw new Error('Field not editable: ' + field);
  if (field === 'submitted' && CURRENT_USER && CURRENT_USER !== 'Fe Anne') throw new Error('Fe Anne handles the RCPC hand-over for the team.');
  if (field === 'date' || field === 'submitted') value = parseDate_(value);
  createSampleUnchecked_(id);             // the leader can repair another member's existing sample
  return withLock_(() => {
    const sh = sheet_('DA RCPC Samples');
    sh.getRange(sampleRow_(sh, id), col).setValue(value);
    return true;
  });
}

function updateSupply(row, field, value, expectedItem) {
  return withLock_(() => {
    const sh = sheet_('Expenses');
    row = Number(row);
    if (row < 3 || row >= suppliesTotalRow_(sh) || !sh.getRange(row, 1).getValue()) throw new Error('That expense no longer exists');
    if (expectedItem && String(sh.getRange(row, 1).getValue()) !== String(expectedItem))
      throw new Error('That expense changed while this edit was waiting. Reload and edit the current item.');
    const col = { item: 1, purpose: 2, qty: 3, cost: 4, assigned: 6, bought: 7, notes: 8, category: 9, date: 10 }[field];
    if (!col) throw new Error('Field not editable: ' + field);
    if (field === 'item' && !String(value || '').trim()) throw new Error('Item name is required');
    if (field === 'qty' || field === 'cost') {
      if (value !== '' && value != null && (!isFinite(Number(value)) || Number(value) < 0))
        throw new Error('Quantity and cost cannot be negative');
    }
    sh.getRange(row, col).setValue(field === 'date' ? parseDate_(value) : value);
    return true;
  });
}

/** Save the expense editor as one change, without touching subtotal formulas or receipt links. */
function updateSupplyDetails(row, details, expectedItem) {
  row = Number(row);
  details = details || {};
  const item = String(details.item || '').trim();
  if (!item) throw new Error('Item name is required');
  const qty = details.qty === '' || details.qty == null ? '' : Number(details.qty);
  const cost = details.cost === '' || details.cost == null ? '' : Number(details.cost);
  if ((qty !== '' && (!isFinite(qty) || qty < 0)) ||
      (cost !== '' && (!isFinite(cost) || cost < 0))) throw new Error('Quantity and cost cannot be negative');
  const date = details.date ? parseDate_(details.date) : '';
  return withLock_(() => {
    const sh = sheet_('Expenses');
    if (row < 3 || row >= suppliesTotalRow_(sh) || !sh.getRange(row, 1).getValue())
      throw new Error('That expense no longer exists');
    const old = sh.getRange(row, 1, 1, 10).getValues()[0];
    if (expectedItem && String(old[0]) !== String(expectedItem))
      throw new Error('That expense changed while this edit was waiting. Reload and edit the current item.');
    const assigned = String(details.assigned || ''), category = String(details.category || '');
    if (assigned && assigned !== old[5] && assigned !== 'Team' && !CFG.members.some(m => m.tab === assigned))
      throw new Error('Choose a valid buyer');
    if (category && category !== old[8] && CFG.expenseCategories.indexOf(category) < 0)
      throw new Error('Choose a valid expense category');
    sh.getRange(row, 1, 1, 4).setValues([[item, String(details.purpose || ''), qty, cost]]);
    sh.getRange(row, 6, 1, 4).setValues([[assigned, details.bought === true,
      String(details.notes || ''), category]]);
    sh.getRange(row, 10).setValue(date);
    return true;
  });
}

function addSupply(x, requestId) {
  if (!x || !String(x.item || '').trim()) throw new Error('Item name is required');
  const qty = x.qty === '' || x.qty == null ? 1 : Number(x.qty);
  const cost = x.cost === '' || x.cost == null ? '' : Number(x.cost);
  if (!isFinite(qty) || qty < 0 || cost !== '' && (!isFinite(cost) || cost < 0))
    throw new Error('Quantity and cost cannot be negative');
  if (x.assigned && x.assigned !== 'Team' && !CFG.members.some(m => m.tab === x.assigned))
    throw new Error('Choose a valid buyer');
  if (x.category && CFG.expenseCategories.indexOf(x.category) < 0)
    throw new Error('Choose a valid expense category');
  const date = x.date ? parseDate_(x.date) : new Date();
  return withLock_(() => createOnce_('supply', requestId, () => {
    const sh = sheet_('Expenses');
    let total = suppliesTotalRow_(sh), row = -1;
    const vals = sh.getRange(3, 1, Math.max(1, total - 3), 1).getValues();
    for (let i = 0; i < vals.length; i++) if (!vals[i][0]) { row = i + 3; break; }
    if (row < 0) {                                  // no empty line left: add one above TOTAL
      sh.insertRowBefore(total);
      row = total; total++;
      sh.getRange(row, 5).setFormulaR1C1('=IF(OR(RC3="",RC4=""),"",RC3*RC4)');
      sh.getRange(row, 7).insertCheckboxes();
      sh.getRange(total, 5).setFormula('=SUM(E3:E' + (total - 1) + ')');
    }
    sh.getRange(row, 1, 1, 4).setValues([[String(x.item).trim(), x.purpose || '', qty, cost]]);
    sh.getRange(row, 6).setValue(x.assigned || '');
    sh.getRange(row, 7).setValue(x.bought === true);
    sh.getRange(row, 8).setValue(x.notes || '');
    sh.getRange(row, 9).setValue(x.category || 'Other');
    sh.getRange(row, 10).setValue(date).setNumberFormat('mmm d, yyyy');
    const tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
    return { row: row, item: String(x.item).trim(), purpose: x.purpose || '', qty: qty, cost: cost, assigned: x.assigned || '', bought: x.bought === true,
             notes: x.notes || '', category: x.category || 'Other', date: fmtDate_(sh.getRange(row, 10).getValue(), tz), receipt: '' };
  }));
}

function deleteSupply(row, expectedItem) {
  return withLock_(() => {
    const sh = sheet_('Expenses');
    row = Number(row);
    if (row < 3 || row >= suppliesTotalRow_(sh) || !sh.getRange(row, 1).getValue()) throw new Error('That expense no longer exists');
    if (expectedItem && String(sh.getRange(row, 1).getValue()) !== String(expectedItem))
      throw new Error('That expense changed while this deletion was waiting. Reload before deleting it.');
    sh.getRange(row, 1, 1, 4).clearContent();       // keeps the subtotal formula + checkbox for reuse
    sh.getRange(row, 6).clearContent();
    sh.getRange(row, 7).setValue(false);
    sh.getRange(row, 8).clearContent();
    sh.getRange(row, 9, 1, 3).clearContent();
    return true;
  });
}

function setRcpcDate(iso) {
  return withLock_(() => {
    sheet_('Dashboard').getRange('E4').setValue(parseDate_(iso));
    return true;
  });
}

/* ---------- sample photos (Google Drive) ---------- */
// Photos are saved in the team's Drive folder, inside a dedicated "DA RCPC Samples" folder,
// then one folder per member and one per leaf:
//   <team folder> / DA RCPC Samples / Fe Anne (FA) / FA-001 / FA-001_01.jpg ... FA-001_05.jpg
const PHOTO_PARENT_ID = '1Aggb0xA3w6yf6cVSRiO4CbKUK6bWH8IF';
const RCPC_FOLDER_NAME = 'DA RCPC Samples';
// Where photos used to go. Still read (so nothing is lost) and emptied by "Connect photo folder".
const OLD_PHOTO_ROOT_IDS = ['19nx98pKjnIASqs6NZ5rSo_260TY1xCAA'];
const PHOTO_EXT_RE = /\.(jpe?g|png|heic|heif|webp)$/i;
const SAMPLE_ID_RE = /^[A-Z]{2}-\d{3,}$/;
// Older versions saved everything flat in "Curated Banana Leaf Disease Dataset / DA RCPC Sample Photos".
const DATASET_FOLDER_ID = '1OxFuhfrEIChjzVFISjBL0J8yrMM2af-P';
const PHOTO_SUBFOLDER = 'DA RCPC Sample Photos';

/** The dedicated "DA RCPC Samples" folder inside the team folder (created the first time). */
function photoRoot_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('RCPC_PHOTO_FOLDER_ID');
  if (id) {
    try {
      const f = DriveApp.getFolderById(id), ps = f.getParents();
      let inTeamFolder = false; while (ps.hasNext()) if (ps.next().getId() === PHOTO_PARENT_ID) inTeamFolder = true;
      if (!f.isTrashed() && inTeamFolder) return f;
    } catch (e) {}
  }
  const f = childFolder_(DriveApp.getFolderById(PHOTO_PARENT_ID), RCPC_FOLDER_NAME, true);
  props.setProperty('RCPC_PHOTO_FOLDER_ID', f.getId());
  return f;
}
function photoFolder_() { return photoRoot_(); }
/** Link for the app; no Drive calls, so loading the app stays fast. */
function photoRootUrl_() {
  const id = PropertiesService.getScriptProperties().getProperty('RCPC_PHOTO_FOLDER_ID');
  return 'https://drive.google.com/drive/folders/' + (id || PHOTO_PARENT_ID);
}
/** Old photo roots that still exist and can be opened. */
function oldPhotoRoots_() {
  return OLD_PHOTO_ROOT_IDS.map(id => { try { const f = DriveApp.getFolderById(id); return f.isTrashed() ? null : f; } catch (e) { return null; } }).filter(Boolean);
}
/** Base name of a photo, e.g. "FA-001_02" for FA-001_02.jpg; '' if it isn't a sample photo name. */
function photoBase_(name) {
  const m = String(name).match(/^([A-Z]{2}-\d{3,})_(\d{2})\.(jpe?g|png|heic|heif|webp)$/i);
  return m ? m[1].toUpperCase() + '_' + m[2] : '';
}
function memberFolderName_(id) {
  const m = CFG.members.find(x => String(id).indexOf(x.prefix + '-') === 0);
  return m ? m.tab + ' (' + m.prefix + ')' : 'Other';
}
function childFolder_(parent, name, create) {
  const it = parent.getFoldersByName(name);
  while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) return f; }
  return create ? parent.createFolder(name) : null;
}
/** The leaf's own folder (FA-001), inside its member's folder. */
function sampleFolder_(id, create) {
  const mf = childFolder_(photoRoot_(), memberFolderName_(id), create);
  return mf ? childFolder_(mf, id, create) : null;
}
/** The old flat folder, if it exists (never created any more). */
function legacyPhotoFolder_() {
  const id = PropertiesService.getScriptProperties().getProperty('PHOTO_FOLDER_ID_V2');
  if (!id) return null;
  try { const f = DriveApp.getFolderById(id); return f.isTrashed() ? null : f; } catch (e) { return null; }
}
/** Live (not trashed) photo files for a leaf: its folder first, then any left in the old flat folder. */
function photoFilesFor_(id, angle) {
  const out = [];
  const base = angle ? id + '_' + ('0' + angle).slice(-2) : '';
  const add = f => { if (!f.isTrashed() && f.getName().toUpperCase().indexOf(id + '_') === 0 &&
    (!base || photoBase_(f.getName()) === base)) out.push(f); };
  try { const sf = sampleFolder_(id, false); if (sf) { const it = sf.getFiles(); while (it.hasNext()) add(it.next()); } } catch (e) {}
  oldPhotoRoots_().forEach(r => { try {
    const mf = childFolder_(r, memberFolderName_(id), false), sf = mf && childFolder_(mf, id, false);
    if (sf) { const it = sf.getFiles(); while (it.hasNext()) add(it.next()); }
  } catch (e) {} });
  try { const lf = legacyPhotoFolder_(); if (lf) {
    if (base) {
      // A large legacy flat folder must not be scanned for every queued upload.
      ['jpg', 'jpeg', 'png', 'heic', 'heif', 'webp'].forEach(ext => {
        const it = lf.getFilesByName(base + '.' + ext);
        while (it.hasNext()) add(it.next());
      });
    } else { const it = lf.getFiles(); while (it.hasNext()) add(it.next()); }
  } } catch (e) {}
  return out;
}
/** Moves photos from older locations (the flat folder and the old photo folder) into
 *  DA RCPC Samples / member / leaf, and updates the sheet links. Safe to run again. */
function migrateLegacyPhotos_() {
  const sh = SpreadsheetApp.getActive().getSheetByName('DA RCPC Samples');
  let moved = 0; const ids = {};
  const take = f => {
    if (f.isTrashed() || !PHOTO_EXT_RE.test(f.getName())) return;
    const base = photoBase_(f.getName()), id = base ? base.split('_')[0] : '';
    if (!id) return;
    f.moveTo(sampleFolder_(id, true)); moved++; ids[id] = 1;
  };
  const lf = legacyPhotoFolder_();
  if (lf) { const it = lf.getFiles(); while (it.hasNext()) take(it.next()); }
  oldPhotoRoots_().forEach(r => {
    const ms = r.getFolders();
    while (ms.hasNext()) {
      const mf = ms.next(); if (mf.isTrashed()) continue;
      const ls = mf.getFolders();
      while (ls.hasNext()) {
        const leaf = ls.next(); if (leaf.isTrashed()) continue;
        const it = leaf.getFiles();
        while (it.hasNext()) {
          const f = it.next();
          // a file that isn't named yet takes its leaf folder's label, so the renamer can finish it
          if (!photoBase_(f.getName()) && PHOTO_EXT_RE.test(f.getName()) && SAMPLE_ID_RE.test(leaf.getName().toUpperCase())) {
            if (f.isTrashed()) continue;
            f.moveTo(sampleFolder_(leaf.getName().toUpperCase(), true)); moved++; ids[leaf.getName().toUpperCase()] = 1;
          } else take(f);
        }
      }
    }
  });
  if (moved) try { autoRenamePhotos_(); } catch (e) {}
  if (sh) Object.keys(ids).forEach(id => { const r = sampleRow_(sh, id); if (r > 0) sh.getRange(r, 14).setFormula('=HYPERLINK("' + sampleFolder_(id, false).getUrl() + '","Open photos")'); });
  return moved;
}

/**
 * Saves one photo as  <ID>_<NN>.jpg  in the leaf's own folder (see above).
 * Retaking an angle replaces the old file. Returns only what changed for that sample.
 */
function uploadPhoto(id, angle, b64, date, capturedAt) {
  id = String(id || '').toUpperCase(); angle = Number(angle);
  requireSampleEditor_(id, false);
  if (!(angle >= 1 && angle <= CFG.photoAngles.length)) throw new Error('Angle must be 1–' + CFG.photoAngles.length);
  if (!b64 || String(b64).length < 100) throw new Error('Empty photo');
  const sh = sheet_('DA RCPC Samples');
  // Existing samples need only the upload lock. A second create lock for every
  // photo needlessly queues other phones behind the same script-wide lock.
  if (sampleRow_(sh, id) < 4) createSample(id, date);

  const timestamp = Number(capturedAt);
  const hasTimestamp = timestamp > 946684800000 && timestamp < Date.now() + 86400000;
  const captured = hasTimestamp ? new Date(Math.trunc(timestamp)) : new Date();
  const name = imageFileName_(id, angle);

  return withLock_(() => {
    const row = sampleRow_(sh, id);
    if (row < 4) throw new Error('Sample not found: ' + id);
    ensureSampleImageRows_(sh, id, row);
    const imageRow = row + angle;
    const dateRange = sh.getRange(imageRow, 3);
    const linkRange = sh.getRange(imageRow, 14);
    const savedDate = dateRange.getValue();
    const savedLink = parseLink_(linkRange.getFormulas()[0][0], linkRange.getValue());
    const savedTime = savedDate instanceof Date ? savedDate.getTime() : 0;
    if (hasTimestamp && savedLink && savedTime > captured.getTime()) return samplePhotoPatch_(sh, row, id);

    const folder = sampleFolder_(id, true);
    // The temporary name lets a retry reuse the Drive file even if the Sheet write was interrupted.
    const stagingName = name + '.upload-' + captured.getTime();
    const staged = folder.getFilesByName(stagingName);
    if (hasTimestamp && savedLink && savedTime === captured.getTime() && !staged.hasNext())
      return samplePhotoPatch_(sh, row, id);

    const previous = photoFilesFor_(id, angle);
    const file = staged.hasNext() ? staged.next() : folder.createFile(Utilities.newBlob(
      Utilities.base64Decode(String(b64).replace(/^data:image\/\w+;base64,/, '')), 'image/jpeg', stagingName));
    const cell = sh.getRange(row, 15);
    const angles = String(cell.getValue() || '').split(/[^0-9]+/).filter(String).map(Number);
    if (angles.indexOf(angle) < 0) angles.push(angle);
    angles.sort((a, b) => a - b);
    cell.setNumberFormat('@').setValue(angles.join(' '));
    sh.getRange(row, 6).setValue(angles.length);
    const dateCell = sh.getRange(row, 3);
    if (!dateCell.getValue()) dateCell.setValue(captured);
    const url = folder.getUrl();
    sh.getRange(row, 14).setFormula('=HYPERLINK("' + url + '","Open photos")');
    sh.getRange(imageRow, 7).setValue(name);
    dateRange.setValue(captured).setNumberFormat('mmm d, yyyy h:mm am/pm');
    linkRange.setFormula('=HYPERLINK("' + file.getUrl() + '","Open image")');
    SpreadsheetApp.flush();
    file.setName(name);
    previous.forEach(f => { try { f.setTrashed(true); } catch (e) { console.error(e); } });
    return samplePhotoPatch_(sh, row, id);
  });
}

function samplePhotoPatch_(sh, row, id) {
  const values = sh.getRange(row, 1, 1, 16).getValues()[0];
  const folderFormula = sh.getRange(row, 14).getFormulas()[0][0];
  const folder = parseLink_(folderFormula, values[13]);
  const imageRange = sh.getRange(row + 1, 1, CFG.photoAngles.length, 16);
  const imageValues = imageRange.getValues(), imageFormulas = imageRange.getFormulas();
  const images = imageValues.map((v, i) => {
    const link = parseLink_(imageFormulas[i][13], v[13]);
    return { angle: i + 1, name: String(v[6] || imageFileName_(id, i + 1)), url: link ? link.url : '',
      capturedAt: v[2] instanceof Date ? v[2].getTime() : 0 };
  });
  const angles = String(values[14] || '').split(/[^0-9]+/).filter(String).map(Number);
  return { angles, photos: angles.length, folder: folder ? folder.url : '',
    date: fmtDate_(values[2], SpreadsheetApp.getActive().getSpreadsheetTimeZone()), images };
}

/** Remove one uploaded view; the five labeled image rows remain ready for a retake. */
function deletePhoto(id, angle) {
  id = String(id || '').toUpperCase(); angle = Number(angle);
  if (!SAMPLE_ID_RE.test(id) || !(angle >= 1 && angle <= CFG.photoAngles.length)) throw new Error('Bad sample photo');
  requireSampleOwner_(id);
  const sh = sheet_('DA RCPC Samples');
  const row = sampleRow_(sh, id);
  if (row < 4) throw new Error('Sample not found: ' + id);
  const name = id + '_' + ('0' + angle).slice(-2);
  const files = photoFilesFor_(id).filter(f => photoBase_(f.getName()) === name);
  if (!files.length) throw new Error('Photo not found in Drive: ' + imageFileName_(id, angle));
  const trashed = [];
  try {
    files.forEach(f => { f.setTrashed(true); trashed.push(f); });
    return withLock_(() => {
      ensureSampleImageRows_(sh, id);
      const remaining = photoFilesFor_(id).map(f => photoBase_(f.getName())).filter(Boolean)
        .map(b => Number(b.split('_')[1])).filter(a => a >= 1 && a <= CFG.photoAngles.length);
      const angles = Array.from(new Set(remaining)).sort((a, b) => a - b);
      sh.getRange(row, 15).setNumberFormat('@').setValue(angles.join(' '));
      sh.getRange(row, 6).setValue(angles.length);
      sh.getRange(row + angle, 3).clearContent();
      sh.getRange(row + angle, 7).setValue(imageFileName_(id, angle));
      sh.getRange(row + angle, 14).clearContent();
      return samplePhotoPatch_(sh, row, id);
    });
  } catch (e) {
    trashed.forEach(f => { try { f.setTrashed(false); } catch (restoreError) { console.error(restoreError); } });
    throw e;
  }
}

/** Menu: Thesis Tracker → Connect photo folder. Run once; grants Drive permission. */
function setupPhotoFolder() {
  let ui = null;
  try { ui = SpreadsheetApp.getUi(); } catch (e) { /* editor run: use the execution log */ }
  let f;
  try { f = photoRoot_(); CFG.members.forEach(m => childFolder_(f, m.tab + ' (' + m.prefix + ')', true)); }
  catch (e) {
    const missingScope = /DriveApp\.\w+/.test(String(e.message || e)) && /googleapis\.com\/auth\/drive/.test(String(e.message || e));
    const title = missingScope ? 'Google Drive permission needed' : 'Could not open the photo folder';
    const message = missingScope
      ? 'This script has not been granted Google Drive access. In Project Settings, show appsscript.json. If oauthScopes is listed, replace drive.readonly with https://www.googleapis.com/auth/drive (or add that scope), keeping the other scopes. Save, run setupPhotoFolder again as the web app deployment owner, and approve Drive access.'
      : 'Make sure the account that owns this script can EDIT this folder:\nhttps://drive.google.com/drive/folders/' + PHOTO_PARENT_ID + '\n\n' + e.message;
    if (ui) ui.alert(title, message, ui.ButtonSet.OK);
    else { console.error(title + '\n' + message); throw e; }
    return;
  }
  let moved = 0; try { moved = migrateLegacyPhotos_(); } catch (e) {}
  let renamed = 0; try { renamed = autoRenamePhotos_().renamed; } catch (e) {}
  const samples = SpreadsheetApp.getActive().getSheetByName('DA RCPC Samples');
  if (samples && samples.getLastRow() >= 4) {
    const ids = samples.getRange(4, 1, samples.getLastRow() - 3, 1).getValues().map(r => String(r[0] || '')).filter(id => SAMPLE_ID_RE.test(id));
    if (ids.length) syncPhotoCounts_(ids);
  }
  ensureRenameTrigger_();
  const message = 'Photos from the app are saved in "' + RCPC_FOLDER_NAME + '", one folder per member and per leaf:\n' + f.getUrl() +
    (moved ? '\n\nMoved ' + moved + ' older photo(s) into their leaf folders.' : '') +
    (renamed ? '\nRenamed ' + renamed + ' photo(s) to their label.' : '') +
    '\n\nPhotos added by hand to a leaf folder (e.g. FA-003) are renamed to FA-003_01.jpg, _02 … every 15 minutes.' +
    '\n\nIf you changed the script, make a New version of the deployment (Deploy → Manage deployments → pencil icon → New version).';
  if (ui) ui.alert('Photo folder connected', message, ui.ButtonSet.OK);
  else console.log('Photo folder connected\n' + message);
  return f.getUrl();
}

/* ---------- auto-renamer ----------
 * Keeps every photo in DA RCPC Samples named after its leaf:  FA-003 / FA-003_01.jpg, FA-003_02.jpg …
 *  - photos dropped into a leaf folder by hand (IMG_2041.jpg, "FA-3 top.jpg") get the next free number
 *  - near-misses are fixed: "fa-003_1.JPG", "FA-003-02.jpeg", "FA-003 (3).jpg" → FA-003_01.jpg / _02 / _03
 *  - a leaf folder named "fa-3" or "FA3" is renamed to FA-003
 *  - a photo already named FA-003_02.jpg but sitting in the wrong place is moved into FA-003
 * Runs after "Connect photo folder", every 15 minutes, and from the menu. Never deletes a photo
 * (a duplicate leaf folder emptied by a merge goes to the Drive trash).
 */
function normId_(s) {
  const m = String(s).trim().match(/^([A-Za-z]{2})[-_ ]?(\d{1,4})$/);
  return m ? m[1].toUpperCase() + '-' + ('00' + Number(m[2])).slice(-Math.max(3, String(Number(m[2])).length)) : '';
}
function photoExt_(f) {
  const t = f.getMimeType(), n = f.getName().toLowerCase();
  if (/jpe?g/.test(t) || /\.jpe?g$/.test(n)) return '.jpg';
  if (/png/.test(t)) return '.png';
  if (/hei[cf]/.test(t) || /\.hei[cf]$/.test(n)) return '.heic';
  if (/webp/.test(t)) return '.webp';
  return '';
}
function autoRenamePhotos_() {
  const root = photoRoot_();
  let renamed = 0, moved = 0; const touched = {};
  const leafFolders = [];                                    // [{id, folder}]
  const ms = root.getFolders();
  while (ms.hasNext()) {
    const mf = ms.next(); if (mf.isTrashed()) continue;
    // loose photos in a member folder that already carry a label go into their leaf folder
    const loose = mf.getFiles();
    while (loose.hasNext()) { const f = loose.next(); const b = photoBase_(f.getName()); if (b && !f.isTrashed()) { f.moveTo(sampleFolder_(b.split('_')[0], true)); moved++; touched[b.split('_')[0]] = 1; } }
    const ls = mf.getFolders(), byId = {};
    while (ls.hasNext()) {
      const lf = ls.next(); if (lf.isTrashed()) continue;
      const id = normId_(lf.getName()); if (!id) continue;
      if (byId[id]) {                                        // "fa-3" next to "FA-003": merge it in, then bin the empty folder
        const keep = byId[id], fs = lf.getFiles();
        while (fs.hasNext()) { fs.next().moveTo(keep); moved++; }
        if (!lf.getFiles().hasNext() && !lf.getFolders().hasNext()) lf.setTrashed(true);
        touched[id] = 1; continue;
      }
      if (lf.getName() !== id) {
        const same = childFolder_(mf, id, false);            // a correctly named twin comes later in the list
        if (same && same.getId() !== lf.getId()) { const fs = lf.getFiles(); while (fs.hasNext()) { fs.next().moveTo(same); moved++; } if (!lf.getFiles().hasNext() && !lf.getFolders().hasNext()) lf.setTrashed(true); touched[id] = 1; continue; }
        lf.setName(id); renamed++;
      }
      byId[id] = lf;
      leafFolders.push({ id: id, folder: lf });
    }
  }
  // loose labelled photos at the top of DA RCPC Samples
  const top = root.getFiles();
  while (top.hasNext()) { const f = top.next(); const b = photoBase_(f.getName()); if (b && !f.isTrashed()) { f.moveTo(sampleFolder_(b.split('_')[0], true)); moved++; touched[b.split('_')[0]] = 1; } }

  leafFolders.forEach(({ id, folder }) => {
    const files = [], it = folder.getFiles();
    while (it.hasNext()) { const f = it.next(); if (!f.isTrashed() && photoExt_(f)) files.push(f); }
    const used = {};                                         // number -> true
    const good = [], fixable = [], unnamed = [];
    const esc = id.replace(/-/g, '[-_ ]?');
    const loose = new RegExp('^' + esc.replace(/(\d+)/, n => '0*' + Number(n)) + '\\s*[-_ (]\\s*0*(\\d{1,2})\\)?\\.\\w+$', 'i');
    files.forEach(f => {
      const n = f.getName(), base = photoBase_(n);
      if (base && base.split('_')[0] !== id) { f.moveTo(sampleFolder_(base.split('_')[0], true)); moved++; touched[base.split('_')[0]] = 1; return; }   // another leaf's photo
      if (base && base.split('_')[0] === id && n === base + photoExt_(f) && !used[+base.split('_')[1]]) { used[+base.split('_')[1]] = true; good.push(f); return; }
      const m = n.match(loose);
      if (m && +m[1] >= 1 && !used[+m[1]]) { used[+m[1]] = true; fixable.push([f, +m[1]]); return; }
      unnamed.push(f);
    });
    fixable.forEach(([f, k]) => { f.setName(id + '_' + ('0' + k).slice(-2) + photoExt_(f)); renamed++; touched[id] = 1; });
    unnamed.sort((a, b) => a.getDateCreated() - b.getDateCreated());
    let k = 1;
    unnamed.forEach(f => {
      while (used[k]) k++;
      used[k] = true;
      f.setName(id + '_' + ('0' + k).slice(-2) + photoExt_(f)); renamed++; touched[id] = 1;
    });
  });
  if (Object.keys(touched).length) syncPhotoCounts_(Object.keys(touched));
  return { renamed: renamed, moved: moved };
}
/** After renaming, the sheet shows which angles each leaf has and links its folder. */
function syncPhotoCounts_(ids) {
  const sh = SpreadsheetApp.getActive().getSheetByName('DA RCPC Samples');
  if (!sh) return;
  withLock_(() => {
    ids.forEach(id => {
      const row = sampleRow_(sh, id); if (row < 0) return;
      ensureSampleImageRows_(sh, id);
      const files = {};
      photoFilesFor_(id).forEach(f => { const b = photoBase_(f.getName()); const a = b ? Number(b.split('_')[1]) : 0; if (a >= 1 && a <= CFG.photoAngles.length && !files[a]) files[a] = f; });
      const angles = Object.keys(files).map(Number);
      angles.sort((a, b) => a - b);
      sh.getRange(row, 15).setNumberFormat('@').setValue(angles.join(' '));
      sh.getRange(row, 6).setValue(angles.length);
      for (let angle = 1; angle <= CFG.photoAngles.length; angle++) {
        const link = sh.getRange(row + angle, 14);
        if (files[angle]) {
          sh.getRange(row + angle, 7).setValue(files[angle].getName());
          link.setFormula('=HYPERLINK("' + files[angle].getUrl() + '","Open image")');
        } else {
          sh.getRange(row + angle, 7).setValue(imageFileName_(id, angle));
          link.clearContent(); sh.getRange(row + angle, 3).clearContent();
        }
      }
      const sf = sampleFolder_(id, false);
      if (sf) sh.getRange(row, 14).setFormula('=HYPERLINK("' + sf.getUrl() + '","Open photos")');
    });
  });
  bumpVersion_();
}
/** Time trigger + menu item. */
function autoRenamePhotos() { try { autoRenamePhotos_(); } catch (e) { console.warn('autoRenamePhotos: ' + e.message); } }
function autoRenamePhotosMenu() {
  const r = autoRenamePhotos_();
  SpreadsheetApp.getUi().alert('Sample photos checked',
    (r.renamed || r.moved ? 'Renamed ' + r.renamed + ' and moved ' + r.moved + ' photo(s).' : 'Every photo already has the right name.') +
    '\n\nFolder: ' + photoRoot_().getUrl(), SpreadsheetApp.getUi().ButtonSet.OK);
}
function ensureRenameTrigger_() {
  if (ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'autoRenamePhotos')) return;
  ScriptApp.newTrigger('autoRenamePhotos').timeBased().everyMinutes(15).create();
}

function folderUrl_(prop) {
  const id = PropertiesService.getScriptProperties().getProperty(prop);
  return id ? 'https://drive.google.com/drive/folders/' + id : '';
}

/* ---------- expense receipts (Google Drive) ---------- */
// Receipts stay OUT of the dataset folder: "Banana Thesis – Receipts" in the script owner's Drive, shared with the team.
function receiptFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('RECEIPT_FOLDER_ID');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const f = DriveApp.createFolder('Banana Thesis – Receipts');
  props.setProperty('RECEIPT_FOLDER_ID', f.getId());
  const me = Session.getEffectiveUser().getEmail();
  CFG.members.forEach(m => { if (m.email && m.email !== me) { try { f.addEditor(m.email); } catch (e) {} } });
  return f;
}

/** Saves a receipt photo for an expense row and links it in the Receipt column. Retaking replaces it. */
function uploadReceipt(row, b64, expectedItem, expectedDate) {
  row = Number(row);
  if (!b64 || String(b64).length < 100) throw new Error('Empty photo');
  const sh = sheet_('Expenses');
  if (row < 3 || row >= suppliesTotalRow_(sh)) throw new Error('Bad row');
  const v = sh.getRange(row, 1, 1, 10).getValues()[0];
  if (!v[0]) throw new Error('That expense no longer exists');
  const tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  if (expectedItem && String(v[0]) !== String(expectedItem) ||
      expectedDate && fmtDate_(v[9], tz) !== String(expectedDate))
    throw new Error('That expense changed since the receipt was captured. Retake or attach the receipt to the current item.');
  const day = Utilities.formatDate(v[9] instanceof Date ? v[9] : new Date(), tz, 'yyyy-MM-dd');
  const name = 'Receipt_row' + row + '_' + day + '_' + String(v[0]).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) + (v[5] ? '_' + v[5] : '') + '.jpg';
  const folder = receiptFolder_();
  const old = folder.getFiles(), previous = [];
  while (old.hasNext()) { const f = old.next(); if (f.getName().indexOf('Receipt_row' + row + '_') === 0) previous.push(f); }
  const file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(String(b64).replace(/^data:image\/\w+;base64,/, '')), 'image/jpeg', name));
  const patch = withLock_(() => {
    sh.getRange(row, 11).setFormula('=HYPERLINK("' + file.getUrl() + '","Receipt")');
    return { receipt: file.getUrl() };
  });
  previous.forEach(f => { try { f.setTrashed(true); } catch (e) { console.error(e); } });
  return patch;
}

/* ---------- dataset export for training / the paper ---------- */
/**
 * Copies the photos of every RCPC-validated sample into class folders, OUTSIDE the curated dataset folder:
 *   RCPC Validated Local Set / Black Sigatoka / FA-003_01.jpg …
 * Safe to run again: only new, retaken or re-classified photos are copied; an out-of-date copy goes to the Drive trash.
 */
function exportValidatedDataset() {
  const sh = sheet_('DA RCPC Samples');
  const props = PropertiesService.getScriptProperties();
  let root = null;
  const rid = props.getProperty('EXPORT_FOLDER_ID');
  if (rid) { try { root = DriveApp.getFolderById(rid); if (root.isTrashed()) root = null; } catch (e) { root = null; } }
  if (!root) {
    root = DriveApp.createFolder('RCPC Validated Local Set');
    props.setProperty('EXPORT_FOLDER_ID', root.getId());
    const me = Session.getEffectiveUser().getEmail();
    CFG.members.forEach(m => { if (m.email && m.email !== me) { try { root.addEditor(m.email); } catch (e) {} } });
  }
  const classes = CFG.classes.filter(c => !/unsure|unknown/i.test(c));
  const folders = {};
  classes.forEach(c => { const it = root.getFoldersByName(c); folders[c] = it.hasNext() ? it.next() : root.createFolder(c); });
  const existing = {};   // file name -> {cls, file}
  classes.forEach(c => { const it = folders[c].getFiles(); while (it.hasNext()) { const f = it.next(); if (!f.isTrashed() && photoBase_(f.getName())) existing[photoBase_(f.getName())] = { cls: c, file: f }; } });

  const last = sh.getLastRow();
  const rows = last >= 4 ? sh.getRange(4, 1, last - 3, 11).getValues() : [];
  const counts = {}; classes.forEach(c => { counts[c] = { samples: 0, images: 0 }; });
  let copied = 0;
  rows.forEach(r => {
    const id = String(r[0] || ''), cls = String(r[10] || '');
    if (!SAMPLE_ID_RE.test(id) || classes.indexOf(cls) < 0) return;
    if (!submittedOnTime_(r[2], r[9])) return;          // DA RCPC rule: submitted the day after collection, or the leaf is invalid
    const files = photoFilesFor_(id);
    const complete = CFG.photoAngles.every((_, i) => files.some(f => photoBase_(f.getName()) === id + '_' + ('0' + (i + 1)).slice(-2)));
    if (!complete) return;
    for (let n = 1; n <= CFG.photoAngles.length; n++) {
      const name = id + '_' + ('0' + n).slice(-2);
      const srcFile = files.find(f => photoBase_(f.getName()) === name);      // deleted / replaced photos are already skipped
      if (!srcFile) continue;
      counts[cls].images++;
      const have = existing[name];
      // keep the copy unless RCPC changed the class or the photo was retaken after this copy was made
      if (have && have.cls === cls && srcFile.getLastUpdated() <= have.file.getDateCreated()) continue;
      if (have) have.file.setTrashed(true);
      srcFile.makeCopy(srcFile.getName(), folders[cls]); copied++;
    }
    counts[cls].samples++;
  });
  return { folder: root.getUrl(), copied: copied, counts: counts };
}

function exportValidatedDatasetMenu() {
  const r = exportValidatedDataset();
  SpreadsheetApp.getUi().alert('Export done', 'Copied ' + r.copied + ' new or retaken photo(s).\n\n' +
    Object.keys(r.counts).map(c => c + ': ' + r.counts[c].samples + ' samples, ' + r.counts[c].images + ' images').join('\n') +
    '\n\nFolder: ' + r.folder, SpreadsheetApp.getUi().ButtonSet.OK);
}

/* ============================================================
 *  ACCOUNTS — only the emails in CFG.accounts can sign in.
 *  First time (or "Forgot password"): a 6-digit code is emailed, then the person sets a password.
 *  Sessions expire after 30 days or on logout/password reset.
 *  Passwords use versioned PBKDF2-HMAC-SHA256 records; older hashes upgrade on login.
 * ============================================================ */
function normEmail_(e) { return String(e || '').trim().toLowerCase(); }
function accountTab_(email) { return CFG.accounts[normEmail_(email)] || ''; }
function sha_(s) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
}
function legacyHashPw_(pw, salt) { let h = salt + '|' + pw; for (let i = 0; i < 300; i++) h = sha_(h + salt); return h; }
const PASSWORD_ROUNDS = 12000;
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
function pbkdf2Pw_(pw, salt, rounds) {
  const key = Utilities.newBlob(String(pw)).getBytes();
  let u = Utilities.computeHmacSha256Signature(Utilities.newBlob(salt + '\x00\x00\x00\x01').getBytes(), key);
  const out = u.map(b => b & 255);
  for (let i = 1; i < rounds; i++) {
    u = Utilities.computeHmacSha256Signature(u, key);
    for (let j = 0; j < out.length; j++) out[j] ^= u[j] & 255;
  }
  return Utilities.base64Encode(out);
}
function passwordRecord_(pw) {
  const salt = Utilities.getUuid();
  return ['pbkdf2', PASSWORD_ROUNDS, salt, pbkdf2Pw_(pw, salt, PASSWORD_ROUNDS)].join('$');
}
function verifyPw_(pw, record) {
  if (record.indexOf('pbkdf2$') === 0) {
    const parts = record.split('$'), rounds = Number(parts[1]);
    if (parts.length !== 4 || !Number.isInteger(rounds) || rounds < 1 || rounds > 100000) return false;
    return pbkdf2Pw_(pw, parts[2], rounds) === parts[3];
  }
  const parts = record.split('|');
  return parts.length === 2 && legacyHashPw_(pw, parts[0]) === parts[1];
}
function emailCode_() {
  // Utilities.getUuid uses java.util.UUID.randomUUID(), unlike Math.random().
  const limit = Math.floor(0x100000000 / 900000) * 900000;
  let n;
  do { n = parseInt(Utilities.getUuid().slice(0, 8), 16); } while (n >= limit);
  return String(100000 + n % 900000);
}
function props_() { return PropertiesService.getScriptProperties(); }
function memberName_(tab) { const m = CFG.members.find(x => x.tab === tab); return m ? m.name : tab; }

function sendCode_(email) {
  const p = props_(), key = 'CODE_' + email, old = p.getProperty(key);
  if (old && Date.now() - Number(old.split('|')[2]) < 60000) throw new Error('A code was just sent. Wait a minute before asking again.');
  const code = emailCode_();
  p.setProperty(key, [sha_(code + email), Date.now() + 15 * 60000, Date.now(), 0].join('|'));
  MailApp.sendEmail({
    to: email,
    subject: 'Your Banana Thesis Tracker code: ' + code,
    htmlBody: '<div style="font-family:Arial,sans-serif;font-size:15px">Your code is <b style="font-size:24px;letter-spacing:3px">' + code +
      '</b><br><br>It expires in 15 minutes. If you didn\'t ask for it, ignore this email.</div>',
  });
}

/** Step 1 of sign-in: is this email allowed, and does it already have a password? (No token needed.) */
function authStart(email) {
  email = normEmail_(email);
  if (!accountTab_(email)) throw new Error('This email doesn\'t have access.');
  const has = !!props_().getProperty('PW_' + email);
  if (!has) sendCode_(email);
  return { hasPassword: has, codeSent: !has };
}
function authForgot(email) {
  email = normEmail_(email);
  if (!accountTab_(email)) throw new Error('This email doesn\'t have access.');
  sendCode_(email);
  return { codeSent: true };
}
/** Code from the email + new password → signed in. Used for first-time setup and for resets. */
function authVerify(email, code, pw) {
  email = normEmail_(email);
  const tab = accountTab_(email);
  if (!tab) throw new Error('This email doesn\'t have access.');
  if (String(pw || '').length < 8) throw new Error('Use at least 8 characters for the password.');
  const p = props_(), key = 'CODE_' + email, rec = p.getProperty(key);
  if (!rec) throw new Error('Ask for a new code.');
  const [h, exp, sent, tries] = rec.split('|');
  if (Date.now() > Number(exp)) { p.deleteProperty(key); throw new Error('That code expired. Ask for a new one.'); }
  if (Number(tries) >= 5) { p.deleteProperty(key); throw new Error('Too many tries. Ask for a new code.'); }
  if (sha_(String(code).trim() + email) !== h) { p.setProperty(key, [h, exp, sent, Number(tries) + 1].join('|')); throw new Error('Wrong code.'); }
  p.deleteProperty(key);
  p.setProperty('PW_' + email, passwordRecord_(pw));
  revokeTokens_(email);                       // a reset signs out old devices
  return issueToken_(email, tab);
}
function authLogin(email, pw) {
  email = normEmail_(email);
  const tab = accountTab_(email);
  if (!tab) throw new Error('This email doesn\'t have access.');
  const p = props_(), fk = 'FAIL_' + email, fail = (p.getProperty(fk) || '0|0').split('|').map(Number);
  if (fail[0] >= 5 && Date.now() - fail[1] < 10 * 60000) throw new Error('Too many wrong passwords. Try again in 10 minutes.');
  const rec = p.getProperty('PW_' + email);
  if (!rec) throw new Error('Set your password first.');
  if (!verifyPw_(String(pw || ''), rec)) {
    p.setProperty(fk, (fail[0] >= 5 ? 1 : fail[0] + 1) + '|' + Date.now());
    Utilities.sleep(800);
    throw new Error('Wrong password.');
  }
  p.deleteProperty(fk);
  if (rec.indexOf('pbkdf2$') !== 0) p.setProperty('PW_' + email, passwordRecord_(pw));
  return issueToken_(email, tab);
}
function issueToken_(email, tab) {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  props_().setProperty('TOK_' + sha_(token), [email, tab, Date.now()].join('|'));
  return { token: token, user: tab, email: email, name: memberName_(tab) };
}
function tokenAccount_(token) {
  if (!token) return null;
  const rec = props_().getProperty('TOK_' + sha_(String(token)));
  if (!rec) return null;
  const [email, tab, issued] = rec.split('|');
  if (!Number(issued) || Date.now() - Number(issued) >= TOKEN_TTL_MS) {
    props_().deleteProperty('TOK_' + sha_(String(token)));
    return null;
  }
  return accountTab_(email) === tab ? { email: email, tab: tab } : null;   // removed from CFG.accounts → no access
}
function revokeTokens_(email) {
  const p = props_(), all = p.getProperties();
  Object.keys(all).forEach(k => { if (k.indexOf('TOK_') === 0 && all[k].split('|')[0] === email) p.deleteProperty(k); });
}
function authLogout(token) { props_().deleteProperty('TOK_' + sha_(String(token || ''))); return true; }

/** Menu: Reset someone's password (they get a new code the next time they sign in). */
function resetMemberPassword() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt('Reset a password', 'Email to reset:\n' + Object.keys(CFG.accounts).join('\n'), ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const email = normEmail_(res.getResponseText());
  if (!accountTab_(email)) { ui.alert('That email isn\'t in the account list.'); return; }
  props_().deleteProperty('PW_' + email);
  revokeTokens_(email);
  ui.alert('Done. ' + email + ' is signed out everywhere and will set a new password with an emailed code.');
}


/* ============================================================
 *  Records (Training Runs, Consultations, Final Defense), goals, RCPC hand-over, photo gallery
 * ============================================================ */
function recordSheet_(kind) {
  const R = RECORDS[kind];
  if (!R) throw new Error('Unknown list: ' + kind);
  return { R: R, sh: sheet_(R.tab) };
}
function recordLabel_(kind, o) {
  o = o || {};
  if (kind === 'training') return [o.model, o.run].filter(String).join(' · ') || 'run';
  if (kind === 'consults') return [o.with, o.topic].filter(String).join(' · ') || 'consultation';
  if (kind === 'sources') return o.name || 'source';
  if (kind === 'ng') return o.item || 'checklist item';
  return o.item || 'item';
}
function recordUsed_(R, r) { return R.fields.some((f, i) => f[0] !== 'by' && f[0] !== 'doneBy' && r[i] !== '' && r[i] !== false && r[i] !== null); }
function recordValue_(f, v) {
  if (f[2] === 'date') return parseDate_(v);
  if (f[2] === 'num') {
    if (v === '' || v == null) return '';
    const n = Number(v);
    if (!isFinite(n)) throw new Error('Enter a valid number for ' + f[0]);
    return n;
  }
  if (f[2] === 'bool') return v === true || v === 'true';
  if (f[2].indexOf('list:') === 0) { const ok = f[2].slice(5).split('|'); return ok.indexOf(v) > -1 ? v : ok[0]; }
  return String(v == null ? '' : v).slice(0, 2000);
}
function readRecords_(tz) {
  const out = {};
  Object.keys(RECORDS).forEach(kind => {
    const R = RECORDS[kind], sh = SpreadsheetApp.getActive().getSheetByName(R.tab), list = [];
    if (sh && sh.getLastRow() >= 3) {
      sh.getRange(3, 1, sh.getLastRow() - 2, R.fields.length).getValues().forEach((r, i) => {
        if (!recordUsed_(R, r)) return;
        const o = { row: i + 3 };
        R.fields.forEach((f, j) => { const v = r[j]; o[f[0]] = f[2] === 'date' ? fmtDate_(v, tz) : f[2] === 'bool' ? v === true : f[2] === 'num' ? (v === '' ? '' : Number(v)) : String(v == null ? '' : v); });
        list.push(o);
      });
    }
    out[kind] = list;
  });
  return out;
}
function addRecord(kind, obj, requestId) {
  return withLock_(() => createOnce_('record', requestId, () => {
    const { R, sh } = recordSheet_(kind);
    obj = obj || {};
    const n = R.fields.length, last = Math.max(3, sh.getLastRow());
    const vals = sh.getRange(3, 1, last - 2, n).getValues();
    let row = -1;
    for (let i = 0; i < vals.length; i++) if (!recordUsed_(R, vals[i])) { row = i + 3; break; }
    if (row < 0) { row = last + 1; if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 50); }
    const line = R.fields.map(f => f[0] === 'by' ? (CURRENT_USER || '') : f[0] === 'doneBy' ? (obj.done ? CURRENT_USER || '' : '') : recordValue_(f, obj[f[0]]));
    sh.getRange(row, 1, 1, n).setValues([line]);
    const o = { row: row };
    R.fields.forEach((f, j) => { o[f[0]] = f[2] === 'date' ? (obj[f[0]] || '') : line[j]; });
    return o;
  }));
}
function updateRecord(kind, row, field, value) {
  return withLock_(() => {
    const { R, sh } = recordSheet_(kind);
    row = Number(row);
    const col = R.fields.findIndex(f => f[0] === field);
    if (row < 3 || col < 0 || field === 'by') throw new Error('Field not editable: ' + field);
    if (!recordUsed_(R, sh.getRange(row, 1, 1, R.fields.length).getValues()[0]))
      throw new Error('That record no longer exists');
    const v = recordValue_(R.fields[col], value);
    sh.getRange(row, col + 1).setValue(v);
    const patch = {}; patch[field] = R.fields[col][2] === 'date' ? value : v;
    if (field === 'done') {
      const dc = R.fields.findIndex(f => f[0] === 'doneBy');
      if (dc > -1) { const by = v ? (CURRENT_USER || '') : ''; sh.getRange(row, dc + 1).setValue(by); patch.doneBy = by; }
    }
    return patch;
  });
}
function deleteRecord(kind, row) {
  return withLock_(() => {
    const { R, sh } = recordSheet_(kind);
    row = Number(row);
    if (row < 3) throw new Error('Bad row');
    if (!recordUsed_(R, sh.getRange(row, 1, 1, R.fields.length).getValues()[0]))
      throw new Error('That record no longer exists');
    sh.getRange(row, 1, 1, R.fields.length).clearContent();   // checkboxes stay as checkboxes
    return true;
  });
}
function readSettings_() {
  const p = PropertiesService.getScriptProperties(), o = {};
  Object.keys(SETTINGS).forEach(k => { const v = p.getProperty('SET_' + k); o[k] = v == null ? '' : SETTINGS[k] === 'number' ? Number(v) : v; });
  return o;
}
function setSetting(key, value) {
  if (!SETTINGS[key]) throw new Error('Unknown setting: ' + key);
  if (key === 'collectionDate' && CURRENT_USER && CURRENT_USER !== 'Fe Anne') throw new Error('Fe Anne sets the RCPC collection date.');
  const p = PropertiesService.getScriptProperties();
  if (value === '' || value == null) p.deleteProperty('SET_' + key);
  else if (SETTINGS[key] === 'number') { const n = Math.max(0, Math.round(Number(value))); if (!isFinite(n)) throw new Error('Not a number'); p.setProperty('SET_' + key, String(n)); }
  else { parseDate_(value); p.setProperty('SET_' + key, String(value)); }
  return readSettings_();
}
/** Hand-over day: stamp many samples "Submitted to RCPC" at once. */
function submitSamples(ids, iso) {
  const d = parseDate_(iso);
  if (!d) throw new Error('Pick a date');
  if (CURRENT_USER && CURRENT_USER !== 'Fe Anne') throw new Error('Fe Anne handles the RCPC hand-over for the team.');
  if (!Array.isArray(ids) || !ids.length) throw new Error('Select at least one collected sample');
  return withLock_(() => {
    const sh = sheet_('DA RCPC Samples'), tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
    const rows = [...new Set(ids.map(id => String(id).toUpperCase()))].map(id => {
      const row = sampleRow_(sh, id);
      if (!SAMPLE_ID_RE.test(id) || row < 4 || !(sh.getRange(row, 3).getValue() instanceof Date))
        throw new Error('Collected sample not found: ' + id);
      if (iso <= fmtDate_(sh.getRange(row, 3).getValue(), tz)) throw new Error('Submit ' + id + ' the day after collection, not on the collection day.');
      return row;
    });
    rows.forEach(row => { if (!sh.getRange(row, 10).getValue()) sh.getRange(row, 10).setValue(d); });
    return true;
  });
}
/** For the desktop gallery: every sample photo in the Drive folder, grouped by label. */
function listPhotos() {
  const out = {};
  const add = f => {
    const base = photoBase_(f.getName());
    if (!base || f.isTrashed()) return;
    const id = base.split('_')[0], angle = Number(base.split('_')[1]), list = (out[id] = out[id] || []);
    if (!list.some(p => p.angle === angle)) list.push({ angle: angle, file: f.getId() });
  };
  [photoRoot_()].concat(oldPhotoRoots_()).forEach(root => {
    const members = root.getFolders();
    while (members.hasNext()) {
      const mf = members.next(); if (mf.isTrashed()) continue;
      const leaves = mf.getFolders();
      while (leaves.hasNext()) { const lf = leaves.next(); if (lf.isTrashed()) continue; const it = lf.getFiles(); while (it.hasNext()) add(it.next()); }
    }
  });
  const old = legacyPhotoFolder_(); if (old) { const it = old.getFiles(); while (it.hasNext()) add(it.next()); }
  Object.keys(out).forEach(k => out[k].sort((a, b) => a.angle - b.angle));
  return out;
}

/* ---------- live updates: a tiny "something changed" stamp the apps check every few seconds ---------- */
function currentVersion_() { return PropertiesService.getScriptProperties().getProperty('DATA_VER') || '0'; }
function bumpVersion_() { try { PropertiesService.getScriptProperties().setProperty('DATA_VER', String(Date.now())); } catch (e) {} }
function getVersion() { return currentVersion_(); }

/** A leaf is valid only if it reached DA RCPC no later than the day after it was collected. */
function submittedOnTime_(collected, submitted) {
  if (!(collected instanceof Date) || !(submitted instanceof Date)) return false;
  const day = d => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  return day(submitted) - day(collected) <= 1;
}

/* ============================================================
 *  Linked tasks: after every change, related items update themselves.
 *  Most rules move forward. A newly collected batch reopens the RCPC hand-over task.
 * ============================================================ */
function autoLinks_() {
  const ss = SpreadsheetApp.getActive(), done = [];
  const who = CURRENT_USER || 'Auto';
  // --- read what the rules need ---
  const tasks = [];                                       // {tab,row,id,task,category,status}
  CFG.members.forEach(m => {
    const sh = ss.getSheetByName(m.tab);
    if (!sh || sh.getLastRow() < 4) return;
    sh.getRange(4, 1, sh.getLastRow() - 3, 5).getValues().forEach((r, i) => {
      if (r[1]) tasks.push({ tab: m.tab, row: i + 4, id: String(r[0]), task: String(r[1]), category: String(r[2]), status: String(r[4] || 'Not Started') });
    });
  });
  const rec = readRecords_(ss.getSpreadsheetTimeZone());
  const revSh = ss.getSheetByName('Panel Revisions');
  const revs = revSh && revSh.getLastRow() >= 4 ? revSh.getRange(4, 1, revSh.getLastRow() - 3, 7).getValues().filter(r => r[2]).map(r => ({ owner: String(r[3]), status: String(r[4] || 'NC'), page: String(r[5] || ''), signed: r[6] === true })) : [];
  const smpSh = ss.getSheetByName('DA RCPC Samples');
  const samples = smpSh && smpSh.getLastRow() >= 4 ? smpSh.getRange(4, 1, smpSh.getLastRow() - 3, 10).getValues().filter(r => SAMPLE_ID_RE.test(String(r[0] || ''))).map(r => ({ id: String(r[0]), collected: r[2], submitted: !!r[9] })) : [];
  const expSh = ss.getSheetByName('Expenses');
  let supplies = [];
  if (expSh) { const tot = suppliesTotalRow_(expSh); if (tot > 3) supplies = expSh.getRange(3, 1, tot - 3, 9).getValues().filter(r => r[0] && r[8] === 'Sample collection').map(r => r[6] === true); }

  // --- helpers that only move forward ---
  const setTask = (t, status, why) => {
    const order = { 'Not Started': 0, 'Waiting': 1, 'In Progress': 2, 'Done': 3 };
    if ((order[t.status] || 0) >= order[status]) return;
    const sh = ss.getSheetByName(t.tab);
    sh.getRange(t.row, 5).setValue(status);
    if (status === 'Done') { if (!sh.getRange(t.row, 9).getValue()) sh.getRange(t.row, 9).setValue(new Date()); if (!sh.getRange(t.row, 10).getValue()) sh.getRange(t.row, 10).setValue(who); }
    t.status = status; done.push(t.id + ' → ' + status + ' (' + why + ')');
  };
  const tasksLike = (re, tab) => tasks.filter(t => re.test(t.task) && (!tab || t.tab === tab));
  const tickRecord = (kind, re, why) => {
    const R = RECORDS[kind], sh = ss.getSheetByName(R.tab); if (!sh) return;
    const doneCol = R.fields.findIndex(f => f[0] === 'done') + 1, byCol = R.fields.findIndex(f => f[0] === 'doneBy') + 1, keyCol = R.fields.findIndex(f => f[0] === 'item') + 1;
    (rec[kind] || []).filter(x => !x.done && re.test(x.item)).forEach(x => {
      sh.getRange(x.row, doneCol).setValue(true); if (byCol) sh.getRange(x.row, byCol).setValue(who); x.done = true;
      done.push(R.tab + ': "' + short_(x.item, 40) + '" ticked (' + why + ')');
    });
  };

  // 1) Panel revisions → defense checklist + each member's "Panel Revision" tasks
  const applic = revs.filter(r => r.status !== 'NA');
  if (applic.length && applic.every(r => r.status === 'C' && r.page)) tickRecord('defense', /panel revisions complied/i, 'all panel items complied with page no.');
  if (applic.length && applic.every(r => r.status === 'C' && r.signed)) tickRecord('defense', /adviser signs the revision matrix/i, 'all panel items signed');
  CFG.members.forEach(m => {
    const mine = applic.filter(r => r.owner.indexOf(m.tab) > -1);
    if (mine.length && mine.every(r => r.status === 'C')) tasks.filter(t => t.tab === m.tab && t.category === 'Panel Revision').forEach(t => setTask(t, 'Done', 'all of ' + m.tab + '\'s panel items complied'));
  });
  // 2) Sample supplies paid → "Buy supplies"
  if (supplies.length && supplies.every(Boolean)) tasksLike(/^Buy supplies/i).forEach(t => setTask(t, 'Done', 'all sample supplies paid'));
  // 3) Samples → each member's "Collect + photograph" task, and "Submit fresh samples"
  CFG.members.forEach(m => { if (samples.some(x => x.id.indexOf(m.prefix + '-') === 0 && x.collected instanceof Date)) tasksLike(/^Collect \+ photograph your samples/i, m.tab).forEach(t => setTask(t, 'In Progress', 'first sample collected')); });
  const handover = tasks.filter(t => t.tab === 'Fe Anne' && (t.id === 'F-11' || /^Submit fresh, labeled samples/i.test(t.task)));
  const collectionDate = PropertiesService.getScriptProperties().getProperty('SET_collectionDate');
  if (collectionDate) {
    const tz = ss.getSpreadsheetTimeZone(), dueDate = parseDate_(collectionDate);
    dueDate.setDate(dueDate.getDate() + 1);
    const earliest = fmtDate_(dueDate, tz);
    handover.forEach(t => {
      const sh = ss.getSheetByName(t.tab), due = sh.getRange(t.row, 6);
      if (fmtDate_(due.getValue(), tz) !== earliest) { due.setValue(parseDate_(earliest)); done.push(t.id + ' due ' + earliest + ' (next day after collection)'); }
      if (t.status === 'Done') {
        sh.getRange(t.row, 5).setValue('Not Started'); sh.getRange(t.row, 9, 1, 2).clearContent();
        t.status = 'Not Started'; done.push(t.id + ' reopened for the next RCPC batch');
      }
    });
  } else {
    handover.forEach(t => {
      if (t.status === 'Done') return;
      const due = ss.getSheetByName(t.tab).getRange(t.row, 6);
      if (due.getValue()) { due.clearContent(); done.push(t.id + ' collection date cleared'); }
    });
  }
  // 4) Training runs → "Retrain the baseline"
  if ((rec.training || []).some(r => /baseline/i.test(r.model))) tasksLike(/^Retrain the baseline/i).forEach(t => setTask(t, 'Done', 'baseline run logged'));
  // 5) Dataset sources → Rho's sources task
  if ((rec.sources || []).length) tasksLike(/online dataset source/i).forEach(t => setTask(t, 'In Progress', 'first source logged'));
  // 6) Signed minutes consultation → NG checklist item 1 + the consultation task
  if ((rec.consults || []).some(c => /minute/i.test(c.topic + ' ' + c.feedback) && c.signed)) {
    tickRecord('ng', /Minutes of the outline defense/i, 'minutes signed by the adviser');
    tasksLike(/signing of the minutes/i).forEach(t => setTask(t, 'Done', 'minutes signed'));
  }
  // 7) NG checklist → its tasks
  const ng = rec.ng || [];
  if (ng.length && ng.some(x => x.done)) tasksLike(/NG & Grade Processing checklist|Compile the NG folder/i).forEach(t => setTask(t, 'In Progress', 'NG checklist started'));
  const folder = ng.filter(x => x.section === 'A2' || x.section === 'A1');
  if (folder.length && folder.every(x => x.done)) tasksLike(/Compile the NG folder/i).forEach(t => setTask(t, 'Done', 'NG folder complete'));
  if (ng.length && ng.every(x => x.done)) tasksLike(/NG & Grade Processing checklist/i).forEach(t => setTask(t, 'Done', 'every NG item ticked'));
  return done;
}

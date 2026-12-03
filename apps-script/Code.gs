// Coffee Corner booking backend (Google Apps Script). Free, runs on your Google account.
// Saves every booking in a Google Sheet and emails you an alert.
var TYPES = {
  desk: {name: 'Shared-space desk', h: 40, max: 4},
  day:  {name: 'Desk, full day', d: 200, max: 4},
  room: {name: 'Private room', h: 150, max: 8}
};
var HEADERS = ['Code', 'Received (Cairo)', 'Type', 'Date', 'Start', 'Hours', 'People', 'Total EGP', 'Name', 'Phone', 'Status'];

function sheet_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id).getSheets()[0];
  var ss = SpreadsheetApp.create('Coffee Corner Bookings');
  var sh = ss.getSheets()[0];
  sh.setName('Bookings');
  sh.appendRow(HEADERS);
  sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#4a0f1d').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  var rule = SpreadsheetApp.newDataValidation().requireValueInList(['New', 'Confirmed', 'Cancelled'], true).build();
  sh.getRange(2, 11, 1000, 1).setDataValidation(rule);
  sh.getRange('D:E').setNumberFormat('@');
  sh.getRange('J:J').setNumberFormat('@');
  props.setProperty('SHEET_ID', ss.getId());
  return sh;
}

// Run this once from the editor (Run > setup) to approve permissions and create the sheet.
function setup() {
  var sh = sheet_();
  Logger.log('Bookings sheet: ' + sh.getParent().getUrl());
  Logger.log('Alerts go to: ' + Session.getEffectiveUser().getEmail());
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function validate_(b) {
  var t = TYPES[b.type];
  if (!t) return 'Invalid booking type.';
  var name = String(b.name || '').replace(/[\r\n\t]+/g, ' ').trim();
  if (name.length < 2 || name.length > 60) return 'Please enter your name.';
  var phone = String(b.phone || '').replace(/[\s-]/g, '');
  if (!/^(\+20|0020|0)?1[0125]\d{8}$/.test(phone)) return 'Invalid Egyptian mobile number.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || '')) return 'Please choose a booking date.';
  var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
  if (b.date < today) return 'That date has passed, pick today or later.';
  if (!/^\d{2}:\d{2}$/.test(b.time || '') || b.time < '08:00' || b.time > '22:00') return 'The cafe is open 8 AM to midnight.';
  var people = parseInt(b.people, 10);
  if (!(people >= 1 && people <= t.max)) return 'Max ' + t.max + ' people for this booking type.';
  var hours = 0, total;
  if (b.type === 'day') { total = t.d; }
  else {
    hours = parseInt(b.hours, 10);
    if (!(hours >= 1 && hours <= 12)) return 'Hours must be between 1 and 12.';
    total = t.h * hours;
  }
  return {type: b.type, typeName: t.name, name: name, phone: phone, date: b.date, time: b.time, hours: hours, people: people, total: total};
}

// Global throttle: at most 150 bookings per hour in total (protects the Sheet and your email quota).
function throttled_() {
  var cache = CacheService.getScriptCache();
  var n = parseInt(cache.get('n') || '0', 10);
  if (n >= 150) return true;
  cache.put('n', String(n + 1), 3600);
  return false;
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return json_({ok: false, error: 'Busy, please try again in a moment.'});
  }
  try {
    var b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (b.action) return admin_(b);
    if (b.website) return json_({ok: true, booking: {id: 'CC-000000'}}); // honeypot field, bots only
    if (throttled_()) return json_({ok: false, error: 'Too many requests, please try again later.'});
    var v = validate_(b);
    if (typeof v === 'string') return json_({ok: false, error: v});
    var sh = sheet_();
    var id = 'CC-' + (100000 + Math.floor(Math.random() * 900000));
    var now = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm');
    sh.appendRow([id, now, v.typeName, v.date, v.time, v.hours || 'Full day', v.people, v.total, v.name, v.phone, 'New']);
    v.id = id;
    try {
      var to = Session.getEffectiveUser().getEmail();
      var body = ['New booking ' + id, '', v.typeName,
        'Date: ' + v.date + ' ' + v.time,
        v.hours ? 'Hours: ' + v.hours : 'Full day',
        'People: ' + v.people, 'Total: ' + v.total + ' EGP (pay at cafe)', '',
        'Name: ' + v.name, 'Phone: ' + v.phone, '',
        'Manage bookings (set Status to Confirmed or Cancelled): ' + sh.getParent().getUrl()].join('\n');
      MailApp.sendEmail({to: to, subject: 'New booking ' + id + ' - ' + v.typeName + ' ' + v.date, body: body, name: 'Coffee Corner'});
    } catch (mailErr) { /* booking is saved even if the email fails */ }
    return json_({ok: true, booking: v});
  } catch (err2) {
    return json_({ok: false, error: 'Something went wrong, please try again.'});
  } finally {
    lock.releaseLock();
  }
}


// ---------- Admin (password protected, used by admin.html on the site) ----------
function sha_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s).map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}
function secret_() {
  var p = PropertiesService.getScriptProperties();
  var s = p.getProperty('SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('SECRET', s); }
  return s;
}
function token_() {
  var exp = String(Date.now() + 12 * 3600 * 1000);
  var sig = Utilities.computeHmacSha256Signature('t' + exp, secret_()).map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
  return exp + '.' + sig;
}
function tokenOk_(t) {
  t = String(t || '');
  var i = t.indexOf('.');
  if (i < 1) return false;
  var exp = t.slice(0, i);
  if (Number(exp) < Date.now()) return false;
  return t === exp + '.' + Utilities.computeHmacSha256Signature('t' + exp, secret_()).map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}
function failsLocked_() { return parseInt(CacheService.getScriptCache().get('fails') || '0', 10) >= 10; }
function addFail_() {
  var c = CacheService.getScriptCache();
  c.put('fails', String(parseInt(c.get('fails') || '0', 10) + 1), 900);
}
function hasPw_() { return !!PropertiesService.getScriptProperties().getProperty('ADMIN_HASH'); }
function setPw_(pw) {
  var p = PropertiesService.getScriptProperties();
  var salt = Utilities.getUuid();
  p.setProperty('ADMIN_SALT', salt);
  p.setProperty('ADMIN_HASH', sha_(salt + pw));
}
function pwOk_(pw) {
  var p = PropertiesService.getScriptProperties();
  var salt = p.getProperty('ADMIN_SALT'), h = p.getProperty('ADMIN_HASH');
  return !!h && sha_(salt + String(pw || '')) === h;
}
function admin_(b) {
  var a = b.action, cache = CacheService.getScriptCache();
  if (a === 'state') return json_({ok: true, configured: hasPw_()});
  if (a === 'setup_request') {
    if (hasPw_()) return json_({ok: false, error: 'Admin password is already set.'});
    if (cache.get('setupreq')) return json_({ok: false, error: 'Please wait a minute before asking for another code.'});
    cache.put('setupreq', '1', 60);
    var code = String(100000 + Math.floor(Math.random() * 900000));
    cache.put('setupcode', sha_(code), 900);
    MailApp.sendEmail({to: Session.getEffectiveUser().getEmail(), subject: 'Coffee Corner admin setup code', body: 'Your setup code is ' + code + '. It works for 15 minutes. If you did not ask for it, ignore this email.', name: 'Coffee Corner'});
    return json_({ok: true});
  }
  if (a === 'setup') {
    if (hasPw_()) return json_({ok: false, error: 'Admin password is already set.'});
    if (failsLocked_()) return json_({ok: false, error: 'Too many attempts. Try again in 15 minutes.'});
    var pw = String(b.password || '');
    if (pw.length < 8) return json_({ok: false, error: 'Password must be at least 8 characters.'});
    var want = cache.get('setupcode');
    if (!want || sha_(String(b.code || '').trim()) !== want) { addFail_(); return json_({ok: false, error: 'Wrong or expired code.'}); }
    setPw_(pw);
    cache.remove('setupcode');
    return json_({ok: true, token: token_()});
  }
  if (a === 'login') {
    if (failsLocked_()) return json_({ok: false, error: 'Too many attempts. Try again in 15 minutes.'});
    if (!pwOk_(b.password)) { addFail_(); return json_({ok: false, error: 'Wrong password.'}); }
    return json_({ok: true, token: token_()});
  }
  if (!tokenOk_(b.token)) return json_({ok: false, error: 'auth'});
  var sh = sheet_();
  if (a === 'list') {
    var vals = sh.getDataRange().getValues(), out = [];
    for (var i = vals.length - 1; i >= 1 && out.length < 500; i--) {
      var r = vals[i];
      if (!r[0]) continue;
      out.push({id: String(r[0]), createdAt: String(r[1]), typeName: String(r[2]), date: String(r[3]), time: String(r[4]), hours: r[5] === 'Full day' ? 0 : Number(r[5]), people: Number(r[6]), total: Number(r[7]), name: String(r[8]), phone: String(r[9]), status: String(r[10] || 'New').toLowerCase()});
    }
    return json_({ok: true, bookings: out});
  }
  if (a === 'status') {
    var st = {new: 'New', confirmed: 'Confirmed', cancelled: 'Cancelled'}[String(b.status)];
    if (!st) return json_({ok: false, error: 'Bad status.'});
    var ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
    for (var j = 1; j < ids.length; j++) {
      if (String(ids[j][0]) === String(b.id)) { sh.getRange(j + 1, 11).setValue(st); return json_({ok: true}); }
    }
    return json_({ok: false, error: 'Booking not found.'});
  }
  return json_({ok: false, error: 'Unknown action.'});
}

// Forgot the admin password? Run this once from the editor, then open the admin page to set a new one.
function resetAdminPassword() {
  PropertiesService.getScriptProperties().deleteProperty('ADMIN_HASH');
}

function doGet() {
  return json_({ok: true, service: 'coffee-corner'});
}

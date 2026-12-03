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
  sh.getRange('D2:E1001').setNumberFormat('@');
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
    if (b.website) return json_({ok: true, booking: {id: 'CC-000000'}}); // honeypot field, bots only
    if (throttled_()) return json_({ok: false, error: 'Too many requests, please try again later.'});
    var v = validate_(b);
    if (typeof v === 'string') return json_({ok: false, error: v});
    var sh = sheet_();
    var id = 'CC-' + (100000 + Math.floor(Math.random() * 900000));
    var now = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm');
    sh.appendRow([id, now, v.typeName, v.date, v.time, v.hours || 'Full day', v.people, v.total, v.name, "'" + v.phone, 'New']);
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

function doGet() {
  return json_({ok: true, service: 'coffee-corner'});
}

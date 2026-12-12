'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const S = require('../lib/schedule');
const DAYS = JSON.parse(fs.readFileSync(path.join(__dirname, '../public/days.json'), 'utf8')).days;

const amman = { tz: 'Asia/Amman', lat: 31.95, lon: 35.93, method: 'mwl', offset: 0, prefs: {}, sent: {} };

// helper: UTC ms for an Amman local wall-clock (Jordan has used UTC+3 all year since 2022)
const at = (date, hm) => { const [h, m] = hm.split(':').map(Number); const [y, mo, d] = date.split('-').map(Number); return Date.UTC(y, mo - 1, d, h - 3, m); };
const types = (ev) => ev.map((e) => e.type).sort().join(',');

assert.strictEqual(S.localParts(new Date(Date.UTC(2026, 11, 14, 0, 0)), 'Asia/Amman').min, 180, 'Amman is UTC+3');
// prayer times sanity (Amman, 14 Dec 2026, UTC+3): fajr ~06:00, maghrib ~17:30
const pt = S.prayerMinutes(amman.lat, amman.lon, '2026-12-14', 'mwl', amman.tz);
console.log('Amman 2026-12-14 fajr', S.fmtMin(pt.fajr), 'maghrib', S.fmtMin(pt.maghrib));
assert(pt.fajr > 5 * 60 + 20 && pt.fajr < 6 * 60 + 30, 'fajr in range');
assert(pt.maghrib > 17 * 60 && pt.maghrib < 18 * 60, 'maghrib in range');

// Sun 13 Dec 21:00 -> eve reminder for Monday 14 Dec
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-13', '21:05'), DAYS)), 'eve');
// Mon 14 Dec: suhoor 30 min before fajr, iftar at maghrib, ask 60 min after
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-14', S.fmtMin(pt.fajr - 30)), DAYS)), 'suhoor');
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-14', S.fmtMin(pt.maghrib)), DAYS)), 'iftar');
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-14', S.fmtMin(pt.maghrib + 60)), DAYS)), 'ask');
// wird reminders on any day, default times
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-15', '08:00'), DAYS)), 'adhkar');
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-15', '20:00'), DAYS)), 'quran');
// Tue 15 Dec is not a fasting day and Wed 16 is not -> no fast notifications, no eve
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-15', '21:05'), DAYS)), '');
// Wed 16 21:00 -> eve for Thu 17
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-16', '21:05'), DAYS)), 'eve');
// already sent -> nothing
const sentDev = { ...amman, sent: { 'eve:2026-12-13': 1 } };
assert.strictEqual(types(S.dueEvents(sentDev, at('2026-12-13', '21:05'), DAYS)), '');
// too late (past the catch-up window) -> nothing
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-13', '22:30'), DAYS)), '');
// prefs off
const off = { ...amman, prefs: { eve: false } };
assert.strictEqual(types(S.dueEvents(off, at('2026-12-13', '21:05'), DAYS)), '');
// offset +1: the Monday fast moves to Tuesday 15 Dec
const plus = { ...amman, offset: 1 };
assert.strictEqual(types(S.dueEvents(plus, at('2026-12-14', '21:05'), DAYS)), 'eve');
// custom time
const custom = { ...amman, prefs: { quranTime: '13:30' } };
assert.strictEqual(types(S.dueEvents(custom, at('2026-12-15', '13:35'), DAYS)), 'quran');
// summary the day after the last fast (7 Jan) -> 8 Jan 09:00, nothing after
assert.strictEqual(types(S.dueEvents(amman, at('2027-01-08', '09:10'), DAYS)), 'summary');
assert.strictEqual(types(S.dueEvents(amman, at('2027-01-09', '09:10'), DAYS)), '');
// another time zone: New York (UTC-5), day math must follow local date
const ny = { tz: 'America/New_York', lat: 40.71, lon: -74.01, method: 'mwl', offset: 0, prefs: {}, sent: {} };
assert.strictEqual(types(S.dueEvents(ny, Date.UTC(2026, 11, 14, 2, 5), DAYS)), 'eve'); // 21:05 on 13 Dec in NY
// texts
const ev = S.dueEvents(amman, at('2026-12-13', '21:05'), DAYS)[0];
console.log(ev.payload.title, '|', ev.payload.body);
assert(ev.payload.body.includes('الاثنين'));
console.log('all schedule tests passed');

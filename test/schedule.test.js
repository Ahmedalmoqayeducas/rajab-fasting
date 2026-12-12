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

const p13 = S.prayerMinutes(amman.lat, amman.lon, '2026-12-13', 'mwl', amman.tz);
const p21 = S.prayerMinutes(amman.lat, amman.lon, '2026-12-21', 'mwl', amman.tz);
console.log('Amman 13 Dec asr', S.fmtMin(p13.asr), '| maghrib', S.fmtMin(p13.maghrib));
assert(p13.asr > 14 * 60 && p13.asr < 15 * 60 + 30, 'asr in range');

// Day before a fast (Sun 13 Dec, Monday 14 is a fast): reminder at Asr, and again at Maghrib
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-13', S.fmtMin(p13.asr)), DAYS)), 'eveAsr');
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-13', S.fmtMin(p13.maghrib)), DAYS)), 'eveMaghrib');
// no more 9 pm reminder
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-13', '21:05'), DAYS)), '');
// Mon 14 Dec: suhoor 30 min before fajr, iftar at maghrib (tomorrow is not a fast), ask 60 min after
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-14', S.fmtMin(pt.fajr - 30)), DAYS)), 'suhoor');
const iftar = S.dueEvents(amman, at('2026-12-14', S.fmtMin(pt.maghrib)), DAYS);
assert.strictEqual(types(iftar), 'iftar');
assert(!iftar[0].payload.body.includes('وغدًا'), 'no tomorrow text when tomorrow is not a fast');
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-14', S.fmtMin(pt.maghrib + 60)), DAYS)), 'ask');
// Mon 21 Dec and Tue 22 Dec are both fasts: Asr reminder still comes, and Maghrib is ONE merged iftar message
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-21', S.fmtMin(p21.asr)), DAYS)), 'eveAsr');
const merged = S.dueEvents(amman, at('2026-12-21', S.fmtMin(p21.maghrib)), DAYS);
assert.strictEqual(types(merged), 'iftar');
assert(merged[0].payload.body.includes('وغدًا'), 'iftar message carries the reminder for tomorrow');
// ...unless the iftar notification is switched off: then the Maghrib reminder is sent on its own
const noIftar = { ...amman, prefs: { iftar: false } };
assert.strictEqual(types(S.dueEvents(noIftar, at('2026-12-21', S.fmtMin(p21.maghrib)), DAYS)), 'eveMaghrib');
// wird reminders on any day, default times
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-15', '08:00'), DAYS)), 'adhkar');
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-15', '20:00'), DAYS)), 'quran');
// Tue 15 Dec: not a fast, and Wed 16 is not -> nothing at Asr / Maghrib
const p15 = S.prayerMinutes(amman.lat, amman.lon, '2026-12-15', 'mwl', amman.tz);
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-15', S.fmtMin(p15.asr)), DAYS)), '');
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-15', S.fmtMin(p15.maghrib)), DAYS)), '');
// Wed 16 Dec Asr -> reminder for Thu 17
const p16 = S.prayerMinutes(amman.lat, amman.lon, '2026-12-16', 'mwl', amman.tz);
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-16', S.fmtMin(p16.asr)), DAYS)), 'eveAsr');
// already sent -> nothing
const sentDev = { ...amman, sent: { 'eveAsr:2026-12-13': 1 } };
assert.strictEqual(types(S.dueEvents(sentDev, at('2026-12-13', S.fmtMin(p13.asr)), DAYS)), '');
// too late (past the catch-up window) -> nothing
assert.strictEqual(types(S.dueEvents(amman, at('2026-12-13', S.fmtMin(p13.asr + 60)), DAYS)), '');
// prefs off
const off = { ...amman, prefs: { eve: false } };
assert.strictEqual(types(S.dueEvents(off, at('2026-12-13', S.fmtMin(p13.asr)), DAYS)), '');
assert.strictEqual(types(S.dueEvents(off, at('2026-12-13', S.fmtMin(p13.maghrib)), DAYS)), '');
// offset +1 (still supported by the server): the Monday fast moves to Tuesday 15 Dec
const plus = { ...amman, offset: 1 };
const p14 = S.prayerMinutes(amman.lat, amman.lon, '2026-12-14', 'mwl', amman.tz);
assert.strictEqual(types(S.dueEvents(plus, at('2026-12-14', S.fmtMin(p14.asr)), DAYS)), 'eveAsr');
// custom time
const custom = { ...amman, prefs: { quranTime: '13:30' } };
assert.strictEqual(types(S.dueEvents(custom, at('2026-12-15', '13:35'), DAYS)), 'quran');
// summary the day after the last fast (7 Jan) -> 8 Jan 09:00, nothing after
assert.strictEqual(types(S.dueEvents(amman, at('2027-01-08', '09:10'), DAYS)), 'summary');
assert.strictEqual(types(S.dueEvents(amman, at('2027-01-09', '09:10'), DAYS)), '');
// another time zone: New York (UTC-5): Asr on Sun 13 Dec local time
const ny = { tz: 'America/New_York', lat: 40.71, lon: -74.01, method: 'mwl', offset: 0, prefs: {}, sent: {} };
const pny = S.prayerMinutes(ny.lat, ny.lon, '2026-12-13', 'mwl', ny.tz);
assert.strictEqual(types(S.dueEvents(ny, Date.UTC(2026, 11, 13) + (pny.asr + 300) * 60000, DAYS)), 'eveAsr');
// texts
const ev = S.dueEvents(amman, at('2026-12-13', S.fmtMin(p13.asr)), DAYS)[0];
console.log(ev.payload.title, '|', ev.payload.body);
assert(ev.payload.body.includes('الاثنين'));
const ev2 = S.dueEvents(amman, at('2026-12-13', S.fmtMin(p13.maghrib)), DAYS)[0];
console.log(ev2.payload.title, '|', ev2.payload.body);
console.log('merged iftar |', merged[0].payload.body);
// absolute times used by the client countdown agree with the minute-based ones
const abs = S.prayerTimesAbs(amman.lat, amman.lon, '2026-12-14', 'mwl');
assert(abs.fajr < abs.maghrib);
assert.strictEqual(S.localParts(new Date(abs.maghrib), amman.tz).min, pt.maghrib);
assert.strictEqual(S.localParts(new Date(abs.fajr), amman.tz).min, pt.fajr);
console.log('all schedule tests passed');

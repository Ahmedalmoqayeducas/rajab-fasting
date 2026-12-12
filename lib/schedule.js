'use strict';
// Decides which notifications are due for a device at a given moment.
// Pure functions (no I/O) so they are easy to test.
const adhan = require('adhan');

const METHODS = { mwl: 'MuslimWorldLeague', egypt: 'Egyptian', makkah: 'UmmAlQura' };
const DEFAULT_PREFS = {
  eve: true, suhoor: true, iftar: true, ask: true, quran: true, adhkar: true,
  quranTime: '20:00', adhkarTime: '08:00',
};
const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const TYPE_LABEL = { mon: 'صيام الاثنين', thu: 'صيام الخميس', white: 'من الأيام البيض' };

// ---- time helpers -------------------------------------------------------
const fmtCache = new Map();
function formatter(tz) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    fmtCache.set(tz, f);
  }
  return f;
}

/** Local calendar date (YYYY-MM-DD) and minutes-since-midnight in a time zone. */
function localParts(date, tz) {
  const p = {};
  for (const x of formatter(tz).formatToParts(date)) p[x.type] = x.value;
  return { date: `${p.year}-${p.month}-${p.day}`, min: ((+p.hour) % 24) * 60 + (+p.minute) };
}

function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function weekdayName(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

function fmtMin(min) {
  const h = String(Math.floor(min / 60)).padStart(2, '0');
  const m = String(min % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function parseHM(s, fallback) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s || '');
  return m ? (+m[1]) * 60 + (+m[2]) : fallback;
}

// ---- prayer times -------------------------------------------------------
const prayerCache = new Map();
function prayerMinutes(lat, lon, dateStr, method, tz) {
  const key = `${lat.toFixed(2)}|${lon.toFixed(2)}|${dateStr}|${method}|${tz}`;
  let v = prayerCache.get(key);
  if (v) return v;
  const [y, m, d] = dateStr.split('-').map(Number);
  const params = adhan.CalculationMethod[METHODS[method] || METHODS.mwl]();
  const t = new adhan.PrayerTimes(new adhan.Coordinates(lat, lon), new Date(y, m - 1, d), params);
  const toMin = (dt) => {
    if (!dt || isNaN(dt)) return null;
    const p = localParts(dt, tz);
    return p.date === dateStr ? p.min : null;
  };
  v = { fajr: toMin(t.fajr), asr: toMin(t.asr), maghrib: toMin(t.maghrib) };
  if (prayerCache.size > 5000) prayerCache.clear();
  prayerCache.set(key, v);
  return v;
}

/** Absolute times (epoch ms) of Fajr and Maghrib for a calendar date at a location. */
function prayerTimesAbs(lat, lon, dateStr, method) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const params = adhan.CalculationMethod[METHODS[method] || METHODS.mwl]();
  const t = new adhan.PrayerTimes(new adhan.Coordinates(lat, lon), new Date(y, m - 1, d), params);
  return { fajr: t.fajr.getTime(), maghrib: t.maghrib.getTime() };
}

// ---- fasting days -------------------------------------------------------
/** Map of effective local date -> day info, after applying the device's day offset. */
function effectiveDays(days, offset) {
  const m = new Map();
  for (const d of days) m.set(addDays(d.date, offset || 0), d);
  return m;
}

// ---- notification texts -------------------------------------------------
function message(type, ctx) {
  switch (type) {
    case 'eveAsr':
      return {
        title: 'غدًا يوم صيام 🌙',
        body: `غدًا ${weekdayName(ctx.tomorrow)} (${ctx.tomorrowDay.hijri}) — ${TYPE_LABEL[ctx.tomorrowDay.type]}. استعدّ ونوِ الصيام.`,
        url: '/',
      };
    case 'eveMaghrib':
      return {
        title: 'غدًا صيام — نويت؟ 🌙',
        body: `غدًا ${weekdayName(ctx.tomorrow)} (${ctx.tomorrowDay.hijri}) — ${TYPE_LABEL[ctx.tomorrowDay.type]}. انوِ الصيام من الليلة وتسحّر.`,
        url: '/',
      };
    case 'suhoor':
      return {
        title: 'وقت السحور 🌙',
        body: `الفجر الساعة ${fmtMin(ctx.fajr)} — تسحّروا فإن في السحور بركة.`,
        url: '/',
      };
    case 'iftar':
      return {
        title: 'حان وقت الإفطار 🌇',
        body: 'ذهب الظمأ وابتلّت العروق وثبت الأجر إن شاء الله. تقبّل الله صيامك.' +
          (ctx.tomorrowDay ? ` وغدًا أيضًا صيام (${TYPE_LABEL[ctx.tomorrowDay.type]}): انوِ وتسحّر.` : ''),
        url: '/',
      };
    case 'ask':
      return {
        title: 'هل صمت اليوم؟',
        body: 'أجب بضغطة واحدة، وشاهد كم صائمًا معك اليوم.',
        url: '/?a=ask',
      };
    case 'quran':
      return {
        title: 'وردك من القرآن 📖',
        body: 'اقرأ ما تيسّر لك اليوم. أحبّ الأعمال إلى الله أدومها وإن قلّ.',
        url: '/?a=wird',
      };
    case 'adhkar':
      return {
        title: 'أذكار اليوم',
        body: 'سبّح، واستغفر، وصلِّ على النبي ﷺ — دقيقة من وقتك تكفي.',
        url: '/?a=wird',
      };
    case 'summary':
      return {
        title: 'ملخص رجب جاهز ✨',
        body: 'افتح التطبيق لترى كم يومًا صمت. تقبّل الله منك.',
        url: '/?a=summary',
      };
    default:
      return { title: 'تذكير', body: '', url: '/' };
  }
}

// ---- main ---------------------------------------------------------------
const WINDOW = 45; // minutes: how late a missed notification may still be sent

/**
 * Returns the notifications due *now* for one device that were not sent yet.
 * dev: { tz, lat, lon, method, offset, prefs, sent }
 */
function dueEvents(dev, nowMs, days) {
  const prefs = { ...DEFAULT_PREFS, ...(dev.prefs || {}) };
  const sent = dev.sent || {};
  const { date: L, min: nowMin } = localParts(new Date(nowMs), dev.tz);
  const eff = effectiveDays(days, dev.offset);
  const dates = [...eff.keys()].sort();
  const last = dates[dates.length - 1];
  const summaryDate = addDays(last, 1);
  const out = [];

  const add = (type, target, win, ctx) => {
    if (target == null) return;
    if (nowMin < target || nowMin >= target + win) return;
    const key = `${type}:${L}`;
    if (sent[key]) return;
    out.push({ type, key, payload: { ...message(type, ctx || {}), tag: type } });
  };

  if (L > summaryDate) return out;
  if (L === summaryDate) { add('summary', 9 * 60, 360); return out; }

  const today = eff.get(L);
  const tomorrow = addDays(L, 1);
  const tomorrowDay = eff.get(tomorrow);
  const pt = prayerMinutes(dev.lat, dev.lon, L, dev.method, dev.tz);
  if (today) {
    if (prefs.suhoor && pt.fajr != null) add('suhoor', pt.fajr - 30, WINDOW, { fajr: pt.fajr });
    // if tomorrow is a fasting day too, the iftar message also carries the reminder
    if (prefs.iftar && pt.maghrib != null) add('iftar', pt.maghrib, WINDOW, { tomorrowDay: prefs.eve ? tomorrowDay : null });
    if (prefs.ask && pt.maghrib != null) add('ask', pt.maghrib + 60, 120);
  }
  // day before a fast: reminder at Asr and again at Maghrib
  if (prefs.eve && tomorrowDay) {
    const ctx = { tomorrow, tomorrowDay };
    if (pt.asr != null) add('eveAsr', pt.asr, WINDOW, ctx);
    if (pt.maghrib != null && !(today && prefs.iftar)) add('eveMaghrib', pt.maghrib, WINDOW, ctx);
  }
  if (prefs.quran) add('quran', parseHM(prefs.quranTime, 20 * 60), WINDOW);
  if (prefs.adhkar) add('adhkar', parseHM(prefs.adhkarTime, 8 * 60), WINDOW);
  return out;
}

module.exports = {
  METHODS, DEFAULT_PREFS, localParts, addDays, weekdayName, fmtMin, parseHM,
  prayerMinutes, prayerTimesAbs, effectiveDays, message, dueEvents,
};

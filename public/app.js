'use strict';
(() => {
  // ---------------------------------------------------------------- constants
  const LS_KEY = 'rajab.v1';
  const LS_STATS = 'rajab.stats';
  const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const TYPE_LABEL = { mon: 'صيام الاثنين', thu: 'صيام الخميس', white: 'من الأيام البيض' };
  // Short, sound adhkar that are commonly counted. Old ids (salawat, istighfar, hamd, hawqala) are kept
  // so counts saved by earlier versions still show up.
  const ADHKAR_GROUPS = [
    { title: 'التسبيح والتحميد والتكبير', items: [
      { id: 'subhan', label: 'سبحان الله', text: 'سبحان الله' },
      { id: 'hamd', label: 'الحمد لله', text: 'الحمد لله' },
      { id: 'akbar', label: 'الله أكبر', text: 'الله أكبر' },
      { id: 'tahlil', label: 'لا إله إلا الله', text: 'لا إله إلا الله' },
      { id: 'hawqala', label: 'لا حول ولا قوة إلا بالله', text: 'لا حول ولا قوة إلا بالله' },
      { id: 'subhan_bihamdih', label: 'سبحان الله وبحمده', text: 'سبحان الله وبحمده' },
      { id: 'subhan_azim', label: 'سبحان الله العظيم', text: 'سبحان الله العظيم' },
      { id: 'subhan_both', label: 'سبحان الله وبحمده، سبحان الله العظيم', text: 'سبحان الله وبحمده، سبحان الله العظيم' },
      { id: 'four', label: 'سبحان الله والحمد لله ولا إله إلا الله والله أكبر', text: 'سبحان الله، والحمد لله، ولا إله إلا الله، والله أكبر' },
      { id: 'tahlil_full', label: 'لا إله إلا الله وحده لا شريك له…', text: 'لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير' },
    ] },
    { title: 'الاستغفار والتوبة', items: [
      { id: 'istighfar', label: 'أستغفر الله', text: 'أستغفر الله' },
      { id: 'istighfar_tawba', label: 'أستغفر الله العظيم وأتوب إليه', text: 'أستغفر الله العظيم وأتوب إليه' },
      { id: 'rabbi_ighfir', label: 'رب اغفر لي وتب عليّ…', text: 'رَبِّ اغفر لي وتب عليَّ إنك أنت التواب الرحيم' },
      { id: 'yunus', label: 'لا إله إلا أنت سبحانك…', text: 'لا إله إلا أنت سبحانك إني كنت من الظالمين' },
      { id: 'kaffara', label: 'سبحانك اللهم وبحمدك…', text: 'سبحانك اللهم وبحمدك، أشهد أن لا إله إلا أنت، أستغفرك وأتوب إليك' },
    ] },
    { title: 'الصلاة على النبي ﷺ', items: [
      { id: 'salawat', label: 'اللهم صلِّ وسلِّم وبارك على نبينا محمد', text: 'اللهم صلِّ وسلِّم وبارك على نبينا محمد' },
      { id: 'salla', label: 'صلى الله عليه وسلم', text: 'صلى الله عليه وسلم' },
    ] },
    { title: 'الدعاء والتوكل', items: [
      { id: 'hasbuna', label: 'حسبنا الله ونعم الوكيل', text: 'حسبنا الله ونعم الوكيل' },
      { id: 'hasbi', label: 'حسبي الله لا إله إلا هو…', text: 'حسبي الله لا إله إلا هو، عليه توكلت وهو رب العرش العظيم' },
      { id: 'afuw', label: 'اللهم إنك عفو تحب العفو…', text: 'اللهم إنك عفوٌّ تحب العفو فاعفُ عني' },
      { id: 'hasana', label: 'ربنا آتنا في الدنيا حسنة…', text: 'ربنا آتنا في الدنيا حسنة وفي الآخرة حسنة وقنا عذاب النار' },
      { id: 'muqallib', label: 'يا مقلّب القلوب ثبّت قلبي…', text: 'يا مقلِّب القلوب ثبِّت قلبي على دينك' },
      { id: 'radeet', label: 'رضيت بالله ربًا…', text: 'رضيتُ بالله ربًّا وبالإسلام دينًا وبمحمدٍ ﷺ نبيًّا' },
    ] },
  ];
  const ALL_ADHKAR = ADHKAR_GROUPS.flatMap((g) => g.items);
  const FIRST_CHIPS = ['subhan_bihamdih', 'hamd', 'tahlil', 'akbar', 'hawqala', 'istighfar_tawba', 'salawat'];
  const DEFAULT_DHIKR = 'subhan_bihamdih'; // shown before "show all"
  const CITIES = [
    ['القدس', 31.77, 35.21], ['غزة', 31.50, 34.47], ['رام الله', 31.90, 35.20], ['نابلس', 32.22, 35.25], ['الخليل', 31.53, 35.10],
    ['عمّان', 31.95, 35.93], ['إربد', 32.56, 35.85], ['الزرقاء', 32.07, 36.09], ['العقبة', 29.53, 35.01],
    ['بيروت', 33.89, 35.50], ['دمشق', 33.51, 36.28], ['حلب', 36.20, 37.13], ['بغداد', 33.32, 44.37],
    ['القاهرة', 30.04, 31.24], ['الإسكندرية', 31.20, 29.92], ['الخرطوم', 15.50, 32.56],
    ['مكة المكرمة', 21.39, 39.86], ['المدينة المنورة', 24.47, 39.61], ['الرياض', 24.71, 46.68], ['جدة', 21.49, 39.19], ['الدمام', 26.42, 50.09],
    ['الكويت', 29.38, 47.98], ['الدوحة', 25.29, 51.53], ['المنامة', 26.23, 50.59], ['دبي', 25.20, 55.27], ['أبوظبي', 24.45, 54.38], ['مسقط', 23.59, 58.38], ['صنعاء', 15.37, 44.19],
    ['طرابلس (ليبيا)', 32.89, 13.19], ['تونس', 36.81, 10.18], ['الجزائر', 36.75, 3.06], ['الرباط', 34.02, -6.84], ['الدار البيضاء', 33.57, -7.59],
    ['إسطنبول', 41.01, 28.98], ['لندن', 51.51, -0.13], ['باريس', 48.86, 2.35], ['برلين', 52.52, 13.40], ['نيويورك', 40.71, -74.01],
  ];
  const DEFAULT_PREFS = { eve: true, suhoor: true, iftar: true, ask: true, quran: true, adhkar: true, quranTime: '20:00', adhkarTime: '08:00' };
  const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } })();

  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const pushOK = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  const $ = (s, r = document) => r.querySelector(s);

  // ---------------------------------------------------------------- state
  function uid() {
    const a = new Uint8Array(20);
    crypto.getRandomValues(a);
    return Array.from(a, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 32);
  }
  const fresh = () => ({
    deviceId: uid(), history: {}, wird: {}, pending: {}, onboarded: false, notif: false,
    loc: null, method: 'mwl', offset: 0, prefs: { ...DEFAULT_PREFS }, dhikr: 'subhan_bihamdih', custom: [],
  });
  let S;
  try {
    const saved = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
    S = saved ? { ...fresh(), ...saved } : fresh();
  } catch { S = fresh(); }
  S.prefs = { ...DEFAULT_PREFS, ...(S.prefs || {}) };
  S.method = 'mwl'; // fixed: no user setting for the calculation method
  S.offset = 0;     // fixed: the fasting days follow the schedule in days.json
  const save = () => { try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch { /* private mode */ } };
  save();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  let stats = {};
  try { stats = JSON.parse(localStorage.getItem(LS_STATS) || '{}'); } catch { stats = {}; }
  let DAYS = [];

  // ---------------------------------------------------------------- date helpers
  const pad = (n) => String(n).padStart(2, '0');
  const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  function addDays(s, n) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
  }
  function weekday(s) { const [y, m, d] = s.split('-').map(Number); return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; }
  const ddmm = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
  function diffDays(a, b) { // b - a
    const f = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
    return Math.round((f(b) - f(a)) / 86400000);
  }
  const effDays = () => DAYS.map((d) => ({ ...d, id: d.date, local: addDays(d.date, S.offset || 0) }));

  // ---------------------------------------------------------------- network
  async function api(path, body) {
    const res = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
    if (!res.ok) { const e = new Error('http ' + res.status); e.status = res.status; throw e; }
    return res.json();
  }

  async function loadStats() {
    try {
      const r = await api('/api/stats');
      stats = r.counts || {};
      localStorage.setItem(LS_STATS, JSON.stringify(stats));
    } catch { /* offline: keep the cached numbers */ }
    renderCounts();
  }

  async function flushVotes() {
    for (const [id, st] of Object.entries(S.pending)) {
      try {
        const r = await api('/api/vote', { deviceId: S.deviceId, day: id, status: st });
        if (S.pending[id] === st) delete S.pending[id];
        if (typeof r.count === 'number') stats[id] = r.count;
      } catch (e) {
        if (e.status === 400) delete S.pending[id]; else break; // keep for later when offline
      }
    }
    save();
    renderCounts();
  }

  function vote(id, st) {
    S.history[id] = st;
    S.pending[id] = st;
    save();
    render();
    flushVotes();
  }

  // ---------------------------------------------------------------- push
  const b64 = (s) => {
    const p = '='.repeat((4 - (s.length % 4)) % 4);
    const raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  };
  const r2 = (n) => Math.round(n * 100) / 100; // ~1 km precision is enough and more private

  async function getSub(create) {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub && create) {
      const { vapidPublicKey } = await api('/api/config');
      const opts = { userVisibleOnly: true, applicationServerKey: b64(vapidPublicKey) };
      try { sub = await reg.pushManager.subscribe(opts); }
      catch (e) { // stale subscription from another key
        const old = await reg.pushManager.getSubscription();
        if (old) await old.unsubscribe();
        sub = await reg.pushManager.subscribe(opts);
      }
    }
    return sub;
  }

  async function syncDevice() {
    if (!S.notif || !S.loc || !pushOK) return;
    try {
      const sub = await getSub(false);
      if (!sub) return;
      await api('/api/device', {
        deviceId: S.deviceId, subscription: sub.toJSON(),
        lat: r2(S.loc.lat), lon: r2(S.loc.lon), tz: TZ,
        method: S.method, offset: S.offset, prefs: S.prefs,
      });
    } catch { /* will retry on next open */ }
  }
  let syncTimer;
  const scheduleSync = () => { clearTimeout(syncTimer); syncTimer = setTimeout(syncDevice, 700); };

  async function enableNotifications() {
    if (!pushOK) throw new Error('unsupported');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('denied');
    await getSub(true);
    S.notif = true;
    save();
    await syncDevice();
  }

  async function disableNotifications() {
    try {
      const sub = await getSub(false);
      if (sub) await sub.unsubscribe();
      await api('/api/device', { deviceId: S.deviceId, subscription: null });
    } catch { /* ignore */ }
    S.notif = false;
    save();
  }

  // ---------------------------------------------------------------- rendering
  function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  // ---- iftar / suhoor countdown ----------------------------------------------------
  const LS_TIMES = 'rajab.times';
  let timesCache = {};
  try { timesCache = JSON.parse(localStorage.getItem(LS_TIMES) || '{}'); } catch { timesCache = {}; }
  const locKey = () => (S.loc ? `${r2(S.loc.lat)},${r2(S.loc.lon)}` : '');
  const timesFor = (d) => (timesCache.key === locKey() && timesCache.times && timesCache.times[d]) || null;
  const hhmm = (ms) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const fmtHMS = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`; };

  async function ensureTimes() {
    if (!S.loc) return;
    const t = todayStr(), tm = addDays(t, 1);
    if (timesFor(t) && timesFor(tm)) return;
    try {
      const r = await api('/api/times', { deviceId: S.deviceId, lat: r2(S.loc.lat), lon: r2(S.loc.lon), dates: [t, tm] });
      const keep = timesCache.key === locKey() ? (timesCache.times || {}) : {};
      timesCache = { key: locKey(), times: { ...keep, ...r.times } };
      for (const k of Object.keys(timesCache.times)) if (k < addDays(t, -1)) delete timesCache.times[k];
      localStorage.setItem(LS_TIMES, JSON.stringify(timesCache));
      renderHero();
    } catch { /* offline: use what is cached */ }
  }

  // What are we counting down to right now? (null = nothing to show)
  function cdState() {
    if (!S.loc) return null;
    const t = todayStr(), tm = addDays(t, 1), now = Date.now();
    const eff = effDays();
    const todayFast = eff.some((d) => d.local === t), tomFast = eff.some((d) => d.local === tm);
    const T0 = timesFor(t), T1 = timesFor(tm);
    if (todayFast && T0) {
      if (now < T0.fajr) return { kind: 'fajr', target: T0.fajr, label: 'باقي على الفجر (بداية الإمساك)', sub: `الفجر الساعة ${hhmm(T0.fajr)}` };
      if (now < T0.maghrib) return { kind: 'iftar', target: T0.maghrib, start: T0.fajr, label: 'باقي على الإفطار', sub: `الإفطار الساعة ${hhmm(T0.maghrib)}` };
    }
    if (tomFast && T0 && T1 && now >= T0.maghrib) return { kind: 'fajr', target: T1.fajr, label: 'غدًا صيام — باقي على الفجر', sub: `تسحّر قبل ${hhmm(T1.fajr)}` };
    return null;
  }

  function cdBlock() {
    const st = cdState();
    if (!st) return '';
    const now = Date.now();
    const pct = st.start ? Math.min(100, Math.max(0, ((now - st.start) / (st.target - st.start)) * 100)) : 0;
    return `<div class="cd" id="cd" data-key="${st.kind}:${st.target}"><span class="cd-l">${st.label}</span>
      <b class="cd-t" id="cdT">${fmtHMS(Math.max(0, st.target - now))}</b>
      ${st.start ? `<i class="cd-bar"><u id="cdB" style="width:${pct}%"></u></i>` : ''}
      <span class="cd-s">${st.sub}</span></div>`;
  }

  function updateCountdown() {
    const el = $('#cd');
    if (!el) return;
    const st = cdState();
    if (!st || el.dataset.key !== `${st.kind}:${st.target}`) { renderHero(); return; } // moved on to the next phase
    const now = Date.now();
    $('#cdT').textContent = fmtHMS(Math.max(0, st.target - now));
    const b = $('#cdB');
    if (b && st.start) b.style.width = `${Math.min(100, Math.max(0, ((now - st.start) / (st.target - st.start)) * 100))}%`;
  }

  function renderHero() {
    const t = todayStr();
    const eff = effDays();
    const today = eff.find((d) => d.local === t);
    const next = eff.find((d) => d.local > t);
    const last = eff[eff.length - 1];
    let h = '';
    if (today) {
      const ans = S.history[today.id];
      h += `<div class="hero-top"><span class="pill">${TYPE_LABEL[today.type]}</span><span>${weekday(t)} ${today.hijri}</span></div>`;
      h += cdBlock();
      if (!S.loc) h += `<button class="link" data-act="onboard" data-step="2">📍 حدّد مدينتك لعرض العدّ التنازلي للإفطار</button>`;
      if (!ans) {
        h += `<h2>هل صمت اليوم؟</h2>
          <div class="answers">
            <button class="ans yes" data-act="vote" data-day="${today.id}" data-st="fast">نعم، صمت ✅</button>
            <button class="ans no" data-act="vote" data-day="${today.id}" data-st="no">لا</button>
            <button class="ans ex" data-act="vote" data-day="${today.id}" data-st="excuse">كان لدي عذر قوي<small>مرض، حادث…</small></button>
          </div>`;
      } else {
        const msg = { fast: 'تقبّل الله صيامك 🤍', no: 'لا بأس، الله يعينك على القادم 🤍', excuse: 'شفاك الله وعافاك، والله يعلم عذرك 🤍' }[ans];
        h += `<h2>${msg}</h2><button class="link" data-act="openDay" data-id="${today.id}">تغيير إجابتي</button>`;
      }
      h += `<div class="count"><b id="heroCount" data-day="${today.id}">${countText(today.id)}</b><span>صائم معك اليوم</span></div>`;
    } else if (next) {
      const n = diffDays(t, next.local);
      const when = n === 1 ? 'غدًا' : n === 2 ? 'بعد يومين' : `بعد ${n} أيام`;
      h += `<div class="hero-top"><span class="pill">الصيام القادم</span><span>${TYPE_LABEL[next.type]}</span></div>
        <h2>${weekday(next.local)} ${next.hijri}</h2>
        <p class="sub">${when} — ${ddmm(next.local)}</p>${cdBlock()}`;
    } else {
      h += `<div class="hero-top"><span class="pill">ملخص رجب</span></div>
        <h2>انتهت أيام الصيام المقترحة</h2><p class="sub">تقبّل الله منك، شاهد ملخصك بالأسفل.</p>`;
    }
    $('#hero').innerHTML = h;

    // yesterday still unanswered?
    const y = eff.find((d) => d.local === addDays(t, -1));
    let b = '';
    if (y && !S.history[y.id]) {
      b += `<div class="banner"><p>أمس (${weekday(y.local)} ${y.hijri}) كان يوم صيام. هل صمت؟</p>
        <div class="mini">
          <button class="chipbtn" data-act="vote" data-day="${y.id}" data-st="fast">صمت</button>
          <button class="chipbtn" data-act="vote" data-day="${y.id}" data-st="no">لا</button>
          <button class="chipbtn" data-act="vote" data-day="${y.id}" data-st="excuse">عذر</button>
        </div></div>`;
    }
    if (!S.notif && last && t <= last.local) {
      b += `<div class="banner soft"><p>🔔 فعّل التذكيرات ليصلك تنبيه السحور والإفطار والأوراد.</p>
        <button class="chipbtn solid" data-act="onboard" data-step="3">تفعيل</button></div>`;
    }
    $('#banners').innerHTML = b;
  }

  const countText = (id) => (stats[id] === undefined ? '…' : String(stats[id]));

  function renderCounts() {
    const hc = $('#heroCount');
    if (hc) hc.textContent = countText(hc.dataset.day);
    renderChart();
  }

  function wirdToday() { const t = todayStr(); return (S.wird[t] ||= {}); }

  const customList = () => (Array.isArray(S.custom) ? S.custom : []);
  const allDhikr = () => [...ALL_ADHKAR, ...customList().map((c) => ({ id: c.id, label: c.text, text: c.text }))];
  const curDhikr = () => allDhikr().find((d) => d.id === S.dhikr) || ALL_ADHKAR[0];
  const countOf = (id) => wirdToday()[id] || 0;
  const adhkarTotal = () => allDhikr().reduce((n, d) => n + countOf(d.id), 0);
  let showAllDhikr = false;

  function chipHtml(d) {
    const c = countOf(d.id);
    return `<button class="dchip ${d.id === S.dhikr ? 'on' : ''}" data-act="pickDhikr" data-id="${esc(d.id)}">${esc(d.label)}${c ? ` <b>${c}</b>` : ''}</button>`;
  }

  function renderWird() {
    const d = curDhikr();
    const c = countOf(d.id);
    let h = `<div class="card-head"><h3>الأذكار</h3><span class="muted">اليوم: <b id="dTotal">${adhkarTotal()}</b> · رجب: <b id="mTotal">${num(monthTotal())}</b></span></div>`;
    h += `<p class="dtext ${d.text.length > 38 ? 'long' : ''}" id="dText">${esc(d.text)}</p>
      <div class="ring" id="ring"><button class="tap" data-act="tapMain" aria-label="عدّ"><span id="cnt">${c}</span><small>اضغط للعدّ</small></button></div>
      <div class="row2 slim"><button class="btn ghost" data-act="undoMain">تراجع −1</button><button class="btn ghost" data-act="resetMain">تصفير</button></div>
      <h4 class="pick">اختر الذكر</h4><div class="dchips" id="dChips">`;
    if (showAllDhikr) {
      for (const g of ADHKAR_GROUPS) h += `<p class="gtitle">${g.title}</p><div class="dchips">${g.items.map(chipHtml).join('')}</div>`;
      const cl = customList();
      h += `<p class="gtitle">أذكاري</p><div class="dchips">${cl.map((x) => chipHtml({ id: x.id, label: x.text })).join('')}<button class="dchip add" data-act="addDhikr">+ ذكر آخر</button></div>`;
      h += '</div>';
      h += `<button class="link dark" data-act="lessDhikr">إخفاء</button>`;
    } else {
      h += FIRST_CHIPS.map((id) => chipHtml(ALL_ADHKAR.find((x) => x.id === id))).join('');
      const sel = allDhikr().find((x) => x.id === S.dhikr);
      if (sel && !FIRST_CHIPS.includes(sel.id)) h += chipHtml(sel);
      h += '</div>';
      h += `<button class="btn ghost wide" data-act="moreDhikr">كل الأذكار (${allDhikr().length}) ▾</button>`;
    }
    const q = (wirdToday().quran || 0) >= 1;
    h += `<div class="quranrow ${q ? 'done' : ''}"><button class="check" data-act="toggleQuran" aria-pressed="${q}" aria-label="تم">${q ? '✓' : ''}</button>
      <span class="wi">📖</span><b>ورد من القرآن (ما تيسّر لك)</b></div>`;
    $('#wird').innerHTML = h;
    updateRing();
  }

  // ring fills towards each 100; it starts over after every 100
  function updateRing() {
    const ring = $('#ring');
    if (!ring) return;
    const c = countOf(curDhikr().id);
    ring.style.setProperty('--p', c === 0 ? 0 : ((c - 1) % 100) + 1);
  }

  function tapMain() {
    const d = curDhikr();
    const w = wirdToday();
    w[d.id] = (w[d.id] || 0) + 1;
    save();
    const c = w[d.id];
    $('#cnt').textContent = c;
    $('#dTotal').textContent = adhkarTotal();
    $('#mTotal').textContent = num(monthTotal());
    scheduleAdhkarSync();
    updateRing();
    const chip = $(`.dchip[data-id="${d.id}"]`);
    if (chip) chip.outerHTML = chipHtml(d);
    if (navigator.vibrate) navigator.vibrate(c % 100 === 0 ? [80, 50, 80] : c % 33 === 0 ? [30, 30, 30] : 8);
  }

  function addDhikrSheet() {
    const cl = customList();
    openSheet(`<div class="sheet-head"><h3>ذكر آخر</h3><button class="icon-btn" data-act="closeSheet" aria-label="إغلاق">✕</button></div>
      <p class="muted">اكتب الذكر أو الدعاء الذي تريد عدّه.</p>
      <input type="text" id="newDhikr" maxlength="80" placeholder="مثال: لا إله إلا الله الملك الحق المبين" class="txt">
      <button class="btn wide" data-act="saveDhikr">إضافة</button>
      ${cl.length ? `<h4 class="pick">أذكاري</h4>${cl.map((x) => `<div class="srow"><span>${esc(x.text)}</span><button class="icon-btn" data-act="delDhikr" data-id="${esc(x.id)}" aria-label="حذف">🗑</button></div>`).join('')}` : ''}`, 'addDhikr');
  }

  // ---- anonymous adhkar leaderboard ----------------------------------------------------------
  let boardScope = 'month';
  let board = null;
  try { board = JSON.parse(localStorage.getItem('rajab.board') || 'null'); } catch { board = null; }
  const num = (n) => Number(n || 0).toLocaleString('en');
  function monthTotal() { return Object.keys(S.wird).reduce((n, d) => n + dayTotal(d), 0); }
  const dayTotal = (date) => Object.entries(S.wird[date] || {}).reduce((n, [k, v]) => (k === 'quran' ? n : n + (+v || 0)), 0);

  let adhkarTimer;
  const scheduleAdhkarSync = () => { clearTimeout(adhkarTimer); adhkarTimer = setTimeout(syncAdhkar, 4000); };

  // Send each recent day's total (absolute number, so retrying is always safe)
  async function syncAdhkar() {
    S.synced ||= {};
    const t = todayStr();
    const days = [...new Set([...Object.keys(S.wird), ...Object.keys(S.synced)])].filter((d) => d <= t && d >= '2026-12-01').sort().reverse();
    for (const d of days) {
      const tot = dayTotal(d);
      if (tot === (S.synced[d] || 0)) continue;
      try { await api('/api/adhkar', { deviceId: S.deviceId, date: d, total: tot }); S.synced[d] = tot; save(); }
      catch (e) { if (e.status === 400) { S.synced[d] = tot; save(); } else break; } // offline: try again later
    }
    loadBoard();
  }

  async function loadBoard() {
    try {
      board = await api('/api/board', { deviceId: S.deviceId, date: todayStr() });
      localStorage.setItem('rajab.board', JSON.stringify(board));
    } catch { /* offline: keep the last numbers */ }
    renderBoard();
  }

  function renderBoard() {
    const el = $('#board');
    if (!el) return;
    const b = board && board[boardScope];
    const word = boardScope === 'today' ? 'اليوم' : 'في رجب';
    let h = `<div class="card-head"><h3>لوحة الأذكار 📊</h3></div>
      <div class="seg"><button data-act="boardScope" data-s="today" class="${boardScope === 'today' ? 'on' : ''}">اليوم</button><button data-act="boardScope" data-s="month" class="${boardScope === 'month' ? 'on' : ''}">رجب كله</button></div>`;
    if (!b) {
      h += '<p class="muted center">جاري التحميل…</p>';
    } else {
      const mine = boardScope === 'today' ? dayTotal(todayStr()) : Math.max(b.mine, monthTotal());
      const top = Math.max(b.top, mine);
      const lead = b.rank === 1 && mine >= b.top;
      if (b.rank) {
        h += `<div class="rank ${lead ? 'lead' : ''}"><span class="rl">ترتيبك ${word}</span><b>${num(b.rank)}</b>${lead ? '<span class="rl">أنت في المقدمة 👑</span>' : ''}</div>`;
      } else {
        h += `<p class="muted center">ابدأ العدّ ليظهر ترتيبك.</p>`;
      }
      const pct = top > 0 ? Math.min(100, Math.round((mine / top) * 100)) : 0;
      h += `<div class="tiles">
          <div class="tile me"><small>أذكارك</small><b>${num(mine)}</b></div>
          <div class="tile"><small>👑 الأعلى</small><b>${num(top)}</b></div>
        </div>
        <i class="cmp"><u style="width:${pct}%"></u></i>`;
      if (b.rank && !lead && top > mine) h += `<p class="gap">باقي ${num(top - mine)} ذكر للّحاق بالأول</p>`;
    }
    h += '<p class="muted small center">الترتيب مجهول بدون أسماء، وللتحفيز فقط. اجعل عملك خالصًا لله.</p>';
    el.innerHTML = h;
  }

  function renderJourney() {
    const t = todayStr();
    const eff = effDays();
    const last = eff[eff.length - 1];
    const finished = last && t > last.local;
    const passed = eff.filter((d) => d.local <= t);
    const fasted = eff.filter((d) => S.history[d.id] === 'fast').length;
    const excused = eff.filter((d) => S.history[d.id] === 'excuse').length;
    let h = `<div class="card-head"><h3>${finished ? 'ملخص رجب ✨' : 'رحلتي في رجب'}</h3></div>`;
    h += `<p class="big"><b>${fasted}</b> ${fasted === 1 ? 'يوم' : 'أيام'} صمتُها <span class="muted">من أصل ${passed.length} ${finished ? 'يومًا' : 'مضت'}</span></p>`;
    if (excused) h += `<p class="muted">و ${excused} ${excused === 1 ? 'يوم' : 'أيام'} كان لك فيها عذر</p>`;
    h += '<div class="chips">';
    for (const d of eff) {
      const st = S.history[d.id];
      const future = d.local > t;
      const cls = st ? st : future ? 'future' : 'open';
      const icon = { fast: '✓', no: '–', excuse: '♥' }[st] || '';
      h += `<button class="chip ${cls}" ${future ? 'disabled' : `data-act="openDay" data-id="${d.id}"`} aria-label="${weekday(d.local)} ${d.hijri}">
        <span class="cw">${weekday(d.local)}</span><b>${ddmm(d.local)}</b><span class="ci">${icon}</span></button>`;
    }
    h += '</div>';
    h += `<div class="legend"><span><i class="d fast"></i>صمت</span><span><i class="d excuse"></i>عذر</span><span><i class="d no"></i>لم أصم</span><span><i class="d open"></i>بلا إجابة</span></div>`;
    if (fasted > 0) h += `<button class="btn ghost wide" data-act="share">شارك إنجازك 📤</button>`;
    $('#journey').innerHTML = h;
    return finished;
  }

  function renderChart() {
    const t = todayStr();
    const eff = effDays();
    const max = Math.max(1, ...eff.map((d) => stats[d.id] || 0));
    let h = `<div class="card-head"><h3>عدد الصائمين كل يوم</h3></div><div class="bars">`;
    let prevMonth = '';
    for (const d of eff) {
      const n = stats[d.id] || 0;
      const cls = d.local === t ? 'today' : d.local > t ? 'future' : '';
      const hgt = Math.max(n ? 6 : 2, Math.round((n / max) * 100));
      const month = d.local.slice(5, 7);
      const label = month !== prevMonth ? ddmm(d.local) : d.local.slice(8, 10); // full date only when the month changes
      prevMonth = month;
      h += `<div class="bar-col ${cls}"><span class="bn">${d.local > t ? '' : n}</span>
        <div class="bt"><div class="bf" style="height:${hgt}%"></div></div><span class="bl">${label}</span></div>`;
    }
    h += '</div>';
    $('#chart').innerHTML = h;
  }

  function render() {
    renderHero();
    renderWird();
    renderBoard();
    renderJourney();
    renderChart();
  }

  // ---------------------------------------------------------------- sheets
  const sheet = $('#sheet');
  const sheetBody = $('#sheetBody');
  let sheetMode = '';
  function openSheet(html, mode) {
    sheetMode = mode || '';
    sheetBody.innerHTML = html;
    sheet.hidden = false;
    document.body.classList.add('lock');
    sheetBody.scrollTop = 0;
  }
  function closeSheet() {
    sheet.hidden = true;
    document.body.classList.remove('lock');
    sheetMode = '';
    sheetBody.innerHTML = '';
    render();
  }

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => { el.hidden = true; }, 3200);
  }

  function openDay(id) {
    const d = effDays().find((x) => x.id === id);
    if (!d) return;
    const cur = S.history[id];
    const btn = (st, label) => `<button class="ans ${st === 'fast' ? 'yes' : st === 'no' ? 'no' : 'ex'} ${cur === st ? 'sel' : ''}" data-act="voteClose" data-day="${id}" data-st="${st}">${label}</button>`;
    openSheet(`<h3>${weekday(d.local)} ${d.hijri} <span class="muted">(${ddmm(d.local)})</span></h3>
      <p class="muted">هل صمت هذا اليوم؟</p>
      <div class="answers">${btn('fast', 'نعم، صمت ✅')}${btn('no', 'لا')}${btn('excuse', 'كان لدي عذر قوي')}</div>
      <button class="btn ghost wide" data-act="closeSheet">إغلاق</button>`, 'day');
  }

  // ---- settings
  const toggleRow = (key, label, timeKey) => `<label class="srow"><span>${label}</span>
    ${timeKey ? `<input type="time" data-pref="${timeKey}" value="${S.prefs[timeKey]}">` : ''}
    <input type="checkbox" data-pref="${key}" ${S.prefs[key] ? 'checked' : ''}></label>`;

  function cityOptions() {
    const cur = S.loc && S.loc.label;
    return `<option value="">— اختر مدينتك —</option>` +
      CITIES.map((c, i) => `<option value="${i}" ${cur === c[0] ? 'selected' : ''}>${c[0]}</option>`).join('') +
      (S.loc && S.loc.label === 'موقعي الحالي' ? '<option value="gps" selected>موقعي الحالي</option>' : '');
  }

  function openSettings() {
    const perm = pushOK ? Notification.permission : 'unsupported';
    openSheet(`<div class="sheet-head"><h3>الإعدادات</h3><button class="icon-btn" data-act="closeSheet" aria-label="إغلاق">✕</button></div>
      <div class="group"><h4>الإشعارات</h4>
        <p class="muted">${S.notif ? 'مفعّلة على هذا الجهاز ✅' : 'غير مفعّلة'}</p>
        ${S.notif
          ? `<div class="row2"><button class="btn ghost" data-act="testPush">إشعار تجريبي</button><button class="btn ghost" data-act="disableNotif">إيقاف</button></div>`
          : `<button class="btn wide" data-act="onboard" data-step="3">تفعيل الإشعارات</button>`}
        ${perm === 'denied' ? '<p class="warn">الإشعارات محظورة من إعدادات المتصفح لهذا الموقع.</p>' : ''}
      </div>
      <div class="group"><h4>ماذا أذكّرك به؟</h4>
        ${toggleRow('eve', 'تذكير اليوم الذي قبل الصيام (العصر والمغرب)')}
        ${toggleRow('suhoor', 'وقت السحور')}
        ${toggleRow('iftar', 'وقت الإفطار')}
        ${toggleRow('ask', 'سؤال: هل صمت اليوم؟')}
        ${toggleRow('quran', 'ورد القرآن', 'quranTime')}
        ${toggleRow('adhkar', 'الأذكار', 'adhkarTime')}
      </div>
      <div class="group"><h4>المدينة (لأوقات السحور والإفطار)</h4>
        <select data-set="city">${cityOptions()}</select>
        <button class="btn ghost wide" data-act="useLocation">📍 استخدم موقعي</button>
        <p class="muted" id="cityNow">${cityLine()}</p>
      </div>
      <p class="muted small">يُرسل للخادم فقط: رقم عشوائي مجهول، موقع تقريبي (بدقة نحو 1 كم) لحساب الأوقات، وتفضيلات الإشعارات، ومجموع أذكارك اليومي لعرض الترتيب. لا أسماء ولا حسابات.</p>
      <button class="btn wide" data-act="settingsOk">موافق</button>`, 'settings');
  }

  const cityLine = () => (S.loc ? `المدينة الحالية: ${esc(S.loc.label)} ✓` : 'لم تُحدَّد المدينة بعد');
  function updateCityLine() { const el = $('#cityNow'); if (el) el.textContent = S.loc ? `المدينة الحالية: ${S.loc.label} ✓` : 'لم تُحدَّد المدينة بعد'; }

  // ---- onboarding
  function installBlock() {
    if (standalone) return '';
    if (deferredInstall) return `<button class="btn ghost wide" data-act="install">📲 ثبّت التطبيق على جهازك</button>`;
    if (isIOS) return '';
    return '<p class="muted">لتثبيته: من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</p>';
  }

  function onboard(step) {
    if (step === 1) {
      openSheet(`<div class="onb"><div class="big-moon">🌙</div><h2>مرحبًا بك</h2>
        <ul class="plain">
          <li>تذكير بالسحور والإفطار في أيام صيام رجب.</li>
          <li>سؤال بسيط كل مساء: <b>هل صمت اليوم؟</b> وترى عدد الصائمين معك.</li>
          <li>وردك اليومي: القرآن والأذكار في مكان واحد.</li>
        </ul>
        <p class="muted">بدون حساب وبدون أي بيانات شخصية.</p>
        <button class="btn wide" data-act="onboard" data-step="2">ابدأ</button></div>`, 'onb');
    } else if (step === 2) {
      openSheet(`<div class="onb"><div class="big-moon">📍</div><h2>أين تسكن؟</h2>
        <p class="muted">نحتاج مدينتك فقط لحساب وقت السحور والإفطار بدقة.</p>
        <button class="btn wide" data-act="useLocation" data-next="3">استخدم موقعي</button>
        <p class="muted center">أو اختر مدينتك</p>
        <select data-set="city" data-next="3">${cityOptions()}</select>
        ${S.loc ? `<p class="ok">المدينة: ${esc(S.loc.label)} ✓</p>` : ''}
        <button class="btn wide" data-act="onboard" data-step="3" ${S.loc ? '' : 'disabled'}>موافق</button>
        <button class="link" data-act="onboard" data-step="3">تخطّي الآن</button></div>`, 'onb');
    } else {
      let body;
      if (S.notif) {
        body = `<p class="ok">الإشعارات مفعّلة ✅</p>${installBlock()}<button class="btn wide" data-act="finishOnboard">تمّ</button>`;
      } else if (isIOS && !standalone) {
        body = `<p>على الآيفون لازم تضيف الموقع للشاشة الرئيسية أولًا:</p>
          <ol class="steps"><li>اضغط زر المشاركة <b>⎋</b> أسفل Safari.</li><li>اختر <b>«إضافة إلى الشاشة الرئيسية»</b>.</li><li>افتح التطبيق من الأيقونة الجديدة، ثم فعّل الإشعارات من ⚙️.</li></ol>
          <p class="muted small">يتطلب iOS 16.4 أو أحدث.</p><button class="btn wide" data-act="finishOnboard">فهمت</button>`;
      } else if (!pushOK) {
        body = `<p class="warn">هذا المتصفح لا يدعم الإشعارات. جرّب Chrome أو Safari الحديث.</p><button class="btn wide" data-act="finishOnboard">متابعة بدون إشعارات</button>`;
      } else if (Notification.permission === 'denied') {
        body = `<p class="warn">الإشعارات محظورة لهذا الموقع. افتح إعدادات المتصفح ← إعدادات الموقع ← الإشعارات، وفعّلها ثم عد.</p><button class="btn wide" data-act="finishOnboard">إغلاق</button>`;
      } else {
        body = `<button class="btn wide" data-act="enableNotif">تفعيل الإشعارات 🔔</button>${installBlock()}<button class="link" data-act="finishOnboard">لاحقًا</button>`;
      }
      openSheet(`<div class="onb"><div class="big-moon">🔔</div><h2>التذكيرات</h2>
        <p class="muted">سنذكّرك بالسحور والإفطار والأوراد في أوقاتها.${S.loc ? '' : ' (اختر مدينتك أولًا من ⚙️ ليعمل التذكير.)'}</p>${body}</div>`, 'onb');
    }
  }

  function finishOnboard() { S.onboarded = true; save(); closeSheet(); }

  // ---------------------------------------------------------------- actions
  let deferredInstall = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });

  function setLocation(loc) { S.loc = loc; save(); scheduleSync(); ensureTimes(); }

  function useLocation(next) {
    if (!navigator.geolocation) { toast('المتصفح لا يدعم تحديد الموقع، اختر مدينتك'); return; }
    toast('جاري تحديد الموقع…');
    navigator.geolocation.getCurrentPosition(
      (p) => { setLocation({ lat: p.coords.latitude, lon: p.coords.longitude, label: 'موقعي الحالي' }); toast('تم تحديد موقعك ✅'); if (next) onboard(2); else { updateCityLine(); const sel = $('[data-set="city"]'); if (sel) sel.innerHTML = cityOptions(); } },
      () => toast('تعذّر تحديد الموقع، اختر مدينتك من القائمة'),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 3600000 }
    );
  }

  async function share() {
    const fasted = effDays().filter((d) => S.history[d.id] === 'fast').length;
    const text = `صمتُ ${fasted} ${fasted === 1 ? 'يومًا' : 'أيامًا'} في رجب بإذن الله 🌙 وأنت؟`;
    const url = location.origin;
    try {
      if (navigator.share) { await navigator.share({ text, url }); return; }
    } catch { return; }
    window.open(`https://wa.me/?text=${encodeURIComponent(text + '\n' + url)}`, '_blank', 'noopener');
  }

  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) {
      if (e.target === sheet && sheetMode !== 'onb') closeSheet();
      return;
    }
    const d = el.dataset;
    switch (d.act) {
      case 'vote': vote(d.day, d.st); break;
      case 'voteClose': S.history[d.day] = d.st; S.pending[d.day] = d.st; save(); closeSheet(); flushVotes(); break;
      case 'openDay': openDay(d.id); break;
      case 'tapMain': tapMain(); break;
      case 'undoMain': { const w = wirdToday(); const id = curDhikr().id; w[id] = Math.max(0, (w[id] || 0) - 1); save(); renderWird(); scheduleAdhkarSync(); break; }
      case 'resetMain': { wirdToday()[curDhikr().id] = 0; save(); renderWird(); scheduleAdhkarSync(); break; }
      case 'boardScope': boardScope = d.s; renderBoard(); break;
      case 'pickDhikr': S.dhikr = d.id; save(); renderWird(); break;
      case 'moreDhikr': showAllDhikr = true; renderWird(); break;
      case 'lessDhikr': showAllDhikr = false; renderWird(); break;
      case 'toggleQuran': { const w = wirdToday(); w.quran = w.quran ? 0 : 1; save(); renderWird(); break; }
      case 'addDhikr': addDhikrSheet(); break;
      case 'saveDhikr': {
        const input = $('#newDhikr'); const text = (input.value || '').trim().slice(0, 80);
        if (!text) { toast('اكتب الذكر أولًا'); break; }
        if (customList().length >= 12) { toast('وصلت للحد الأقصى من الأذكار الخاصة'); break; }
        const id = 'c' + Date.now().toString(36);
        S.custom = [...customList(), { id, text }]; S.dhikr = id; save(); showAllDhikr = true; closeSheet(); break;
      }
      case 'delDhikr': {
        S.custom = customList().filter((x) => x.id !== d.id);
        if (S.dhikr === d.id) S.dhikr = DEFAULT_DHIKR;
        save(); addDhikrSheet(); break;
      }
      case 'closeSheet': closeSheet(); break;
      case 'settingsOk': closeSheet(); toast('تم الحفظ ✅'); break;
      case 'settings': openSettings(); break;
      case 'onboard': onboard(+d.step); break;
      case 'finishOnboard': finishOnboard(); break;
      case 'useLocation': useLocation(d.next); break;
      case 'install':
        if (deferredInstall) { deferredInstall.prompt(); await deferredInstall.userChoice.catch(() => {}); deferredInstall = null; onboard(3); }
        break;
      case 'enableNotif':
        try {
          await enableNotifications();
          toast('تم تفعيل الإشعارات ✅');
        } catch (err) {
          toast(err.message === 'denied' ? 'لم يتم السماح بالإشعارات' : 'تعذّر تفعيل الإشعارات');
        }
        onboard(3);
        break;
      case 'disableNotif': await disableNotifications(); openSettings(); break;
      case 'testPush':
        try { await api('/api/test', { deviceId: S.deviceId }); toast('أُرسل إشعار تجريبي'); }
        catch (err) { toast(err.status === 429 ? 'انتظر قليلًا ثم أعد المحاولة' : 'تعذّر الإرسال'); }
        break;
      case 'share': share(); break;
    }
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.pref) {
      const k = el.dataset.pref;
      S.prefs[k] = el.type === 'checkbox' ? el.checked : el.value;
      save(); scheduleSync();
    } else if (el.dataset.set === 'city') {
      if (el.value !== '' && el.value !== 'gps') {
        const c = CITIES[+el.value];
        setLocation({ lat: c[1], lon: c[2], label: c[0] });
        toast(`المدينة: ${c[0]}`);
        if (el.dataset.next) onboard(2); // stay on this step and show the "موافق" button
        else updateCityLine();
      }
    }
  });

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden && sheetMode !== 'onb') closeSheet(); });

  // ---------------------------------------------------------------- deep links from notifications
  function handleDeepLink(a) {
    const target = { ask: '#hero', wird: '#wird', summary: '#journey' }[a];
    const el = target && $(target);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------------------------------------------------------------- start
  async function start() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
      navigator.serviceWorker.addEventListener('message', (e) => {
        if (e.data && e.data.go) { const u = new URL(e.data.go, location.origin); handleDeepLink(u.searchParams.get('a')); render(); loadStats(); }
      });
    }
    try { DAYS = (await api('/days.json')).days; }
    catch { $('#hero').innerHTML = '<h2>تعذّر تحميل الجدول</h2><p class="sub">تأكد من الاتصال بالإنترنت وأعد المحاولة.</p>'; return; }

    // prune old wird entries
    const cutoff = addDays(todayStr(), -45);
    for (const k of Object.keys(S.wird)) if (k < cutoff) delete S.wird[k];

    render();
    loadStats();
    flushVotes();
    ensureTimes();
    syncAdhkar();
    setInterval(() => { if (document.visibilityState === 'visible') updateCountdown(); }, 1000);

    // keep notification state honest
    if (S.notif && pushOK) {
      if (Notification.permission !== 'granted') { S.notif = false; save(); render(); }
      else { try { await getSub(true); } catch { /* ignore */ } syncDevice(); }
    }

    if (!S.onboarded) onboard(1);
    else handleDeepLink(new URLSearchParams(location.search).get('a'));
    if (location.search) history.replaceState(null, '', location.pathname);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') { ensureTimes(); if (sheet.hidden) render(); loadStats(); flushVotes(); syncAdhkar(); }
    });
    addEventListener('online', () => { loadStats(); flushVotes(); syncDevice(); syncAdhkar(); });
    setInterval(() => { if (document.visibilityState === 'visible') { loadStats(); loadBoard(); } }, 30000);
  }
  start();
})();

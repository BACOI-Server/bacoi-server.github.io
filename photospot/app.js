/* TapAngle v3 — cinematic 3D globe photo-spot map + live worldwide discovery
   (MapLibre GL JS · SunCalc · Wikipedia/Wikimedia GeoSearch · OpenStreetMap Overpass — all free, no API key) */
(function () {
  'use strict';

  const D = window.TAPANGLE;
  const CORE = D.langs.map(l => l.code);
  const CORE_SET = new Set(CORE);
  const SPOTS = D.spots;
  const SPOT_BY_ID = {};
  SPOTS.forEach(s => { SPOT_BY_ID[s.id] = s; });

  const LS_LANG = 'tapangle.lang';
  const LS_MANUAL = 'tapangle.manual';
  const LS_OTHER = 'tapangle.other';
  const LS_RARE_HIDE = 'tapangle.rareHidden';

  const $ = sel => document.querySelector(sel);
  const esc = str => String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const U = key => D.ui[key][lang];
  const wait = ms => new Promise(r => setTimeout(r, ms));

  // ----------------------------------------------------------------- state
  let lang = 'ko';
  let manualChosen = false;
  let rareInfo = null;          // browser language outside the 16 core languages {code, native}
  let rareDismissed = false;
  let otherExpanded = false;
  let activeId = null;
  let map = null;
  let mapReady = false;
  let introDone = false;
  let spinning = false;
  let spinRAF = 0;
  let wantSpin = false;
  let geoResult = null;
  let geoResolved = false;
  let geoUsed = false;
  let introSeq = 0;
  let userLoc = null;
  let userMarker = null;
  let suggestedOnce = false;
  const markers = new Map();
  let lastContext = { type: 'world' };   // 'world' | 'city' | 'near' | 'intent'
  let activeList = [];                   // ordered spot ids for prev/next inside the card
  let activeIntent = null;               // null | 'now' | 'light' | 'night' | 'near'
  let intentCycle = 0;
  const deepSpotId = readDeepSpot();

  // ==================================================== v3 live discovery state
  const LS_CACHE3 = 'tapangle.cache.v3';
  const DYN_TTL = 24 * 3600 * 1000;
  const DYN = new Map();           // dynamic spot id -> unified spot object
  const dynMarkers = new Map();    // dynamic spot id -> maplibregl.Marker
  // v4: country representative photo spots (globe view, zoom < 5) — one pin per country, flag badge, never clustered
  const CSPOT = new Map();
  const cpinMarkers = new Map();
  const COUNTRY = (typeof window.TAPANGLE_COUNTRY !== 'undefined' && Array.isArray(window.TAPANGLE_COUNTRY)) ? window.TAPANGLE_COUNTRY : [];
  let lastVisAt = 0;
  const GLOBE_D = { h: 0.735, w: 0.88 };  // target globe diameter vs viewport height / width (steering: 72~82% of height)
  const GLOBE_MAX_LAT = 62;                // MapLibre globe inflates/breaks beyond ~68° — soft-clamped with spring-back on moveend
  const GLOBE_K = 393;                     // rendered globe diameter = GLOBE_K * 2^(zoom - 1.5)  (calibrated in v4 QA)
  const DIS = {
    timer: 0, ctrl: null, run: 0, loading: false, state: 'idle', wikiOk: null, osmOk: null,
    lastWiki: [], lastOsm: [], lastSeed: [], t0: 0,
    wikiLoading: false, osmLoading: false, tWiki: 0, tOsm: 0, startedAt: 0, osmCoolLogged: 0, center: null
  };
  let statusState = 'idle';
  let statusN = 0;
  let lastCanvasGesture = -1e9;
  let pendingDeepDyn = null;
  let dynCache = (() => { try { const o = JSON.parse(localStorage.getItem(LS_CACHE3) || '{}'); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; } })();

  function cacheGet(key) {
    const e = dynCache[key];
    if (!e) return null;
    if (Date.now() - e.t > DYN_TTL) { delete dynCache[key]; return null; }
    return e.v;
  }
  function cacheSet(key, v) {
    dynCache[key] = { t: Date.now(), v: v };
    const keys = Object.keys(dynCache);
    if (keys.length > 90) {
      keys.sort((a, b) => dynCache[a].t - dynCache[b].t);
      keys.slice(0, keys.length - 80).forEach(k => { delete dynCache[k]; });
    }
    try { localStorage.setItem(LS_CACHE3, JSON.stringify(dynCache)); } catch (e) { /* quota — memory cache keeps working */ }
  }
  function getSpot(id) { return SPOT_BY_ID[id] || DYN.get(id) || CSPOT.get(id) || V5D.lod.byId.get(id) || null; }
  function dynList() { return Array.from(DYN.values()); }
  function wrapLng(l) { return ((l + 180) % 360 + 360) % 360 - 180; }

  // ----------------------------------------------------------- language io
  function normalizeCore(code) {
    if (!code) return null;
    const c = String(code).toLowerCase();
    if (CORE_SET.has(c)) return c;
    const base = c.split('-')[0];
    if (CORE_SET.has(base)) return base;
    if (c === 'zh-tw' || c === 'zh-hk' || c === 'zh-hant' || c === 'zh-mo') return 'zh';
    return null;
  }
  function findWorldLang(code) {
    if (!code) return null;
    const c = String(code).toLowerCase();
    let hit = D.worldLangs.find(([k]) => k.toLowerCase() === c);
    if (hit) return { code: hit[0], native: hit[1] };
    const base = c.split('-')[0];
    hit = D.worldLangs.find(([k]) => k.toLowerCase() === base);
    if (hit) return { code: hit[0], native: hit[1] };
    return null;
  }
  function nativeNameOf(code) {
    const w = findWorldLang(code);
    if (w) return w.native;
    try {
      const dn = new Intl.DisplayNames([code], { type: 'language' });
      const n = dn.of(code);
      if (n) return n.charAt(0).toUpperCase() + n.slice(1);
    } catch (e) { /* ignore */ }
    return String(code).toUpperCase();
  }
  function readSavedOther() {
    try { return JSON.parse(localStorage.getItem(LS_OTHER) || 'null'); } catch (e) { return null; }
  }
  function detectInitialLang() {
    const params = new URLSearchParams(location.search);
    const qp = params.get('lang');
    if (qp) {
      const n = normalizeCore(qp);
      if (n) { manualChosen = true; lang = n; return; }
    }
    let saved = null;
    try { saved = localStorage.getItem(LS_LANG); } catch (e) { /* ignore */ }
    if (saved && CORE_SET.has(saved)) {
      lang = saved;
      try { manualChosen = localStorage.getItem(LS_MANUAL) === '1'; } catch (e) { /* ignore */ }
      return;
    }
    const savedOther = readSavedOther();
    if (savedOther && savedOther.code) {
      lang = 'en';
      rareInfo = { code: savedOther.code, native: savedOther.native || nativeNameOf(savedOther.code) };
    } else {
      const list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];
      for (const raw of list) {
        const n = normalizeCore(raw);
        if (n) { lang = n; return; }
      }
      lang = 'en';
      const primary = list[0] || 'en';
      const w = findWorldLang(primary);
      rareInfo = w ? { code: w.code, native: w.native } : { code: String(primary).split('-')[0], native: nativeNameOf(String(primary).split('-')[0]) };
    }
    try { rareDismissed = localStorage.getItem(LS_RARE_HIDE) === '1'; } catch (e) { /* ignore */ }
  }
  function gTranslateUrl(code) {
    const u = location.origin + location.pathname;
    return 'https://translate.google.com/translate?sl=en&tl=' + encodeURIComponent(code) + '&u=' + encodeURIComponent(u);
  }
  function chooseOther(code, native) {
    try {
      localStorage.setItem(LS_OTHER, JSON.stringify({ code, native }));
      localStorage.removeItem(LS_LANG);
      localStorage.removeItem(LS_MANUAL);
    } catch (e) { /* ignore */ }
    location.href = 'https://translate.google.com/translate?sl=en&tl=' + encodeURIComponent(code) + '&u=' + encodeURIComponent(location.href);
  }
  function setLang(code, opts) {
    if (!CORE_SET.has(code)) return;
    const save = !opts || opts.save !== false;
    lang = code;
    if (save) {
      manualChosen = true;
      rareDismissed = true;
      rareInfo = null;
      try {
        localStorage.setItem(LS_LANG, code);
        localStorage.setItem(LS_MANUAL, '1');
        localStorage.removeItem(LS_OTHER);
        localStorage.setItem(LS_RARE_HIDE, '1');
      } catch (e) { /* ignore */ }
    }
    hideSuggest();
    applyLang();
    closeLangMenu();
  }
  function applyLang() {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $('#introTag').textContent = U('tagline');
    const meta = D.langs.find(l => l.code === lang);
    $('#langLabel').textContent = meta ? meta.native : lang.toUpperCase();
    $('#btnLocate').title = U('locate'); $('#btnLocate').setAttribute('aria-label', U('locate'));
    $('#btnGlobe').title = U('globe'); $('#btnGlobe').setAttribute('aria-label', U('globe'));
    $('#langSearch').placeholder = U('searchPh');
    $('#otherLabel').textContent = U('otherLang');
    $('#sheetClose').setAttribute('aria-label', U('close'));
    $('#btnGoogleText').textContent = U('directions');
    $('#btnShare').title = U('share'); $('#btnShare').setAttribute('aria-label', U('share'));
    $('#sponsorTag').textContent = U('sponsor');
    $('#btnKr').textContent = 'NAVER · KAKAO';
    $('#sheetClose').setAttribute('aria-label', U('close'));
    markers.forEach((m, id) => {
      const sp = SPOT_BY_ID[id];
      const btn = m.getElement();
      const lbl = btn.querySelector('.pin-label');
      if (lbl) lbl.textContent = sp.i18n[lang].n;
      btn.setAttribute('aria-label', sp.i18n[lang].n);
    });
    if (userMarker) {
      const l = userMarker.getElement().querySelector('.me-label');
      if (l) l.textContent = U('you');
    }
    renderLangMenu($('#langSearch').value || '');
    if (activeId) renderSheet(activeId);
    renderIntentBar();
    renderStrip();
    renderRareChip();
    paintStatus();
    try { syncCountryLang(); } catch (e) { /* ignore */ }
    try { updateSpinBtn(); } catch (e) { /* ignore */ }
    try { if (lvlNow) updateLevelBadge(lvlNow); } catch (e) { /* ignore */ }
    if (mapReady) scheduleDiscovery(0);
    document.title = 'TapAngle · ' + U('tagline');
  }

  // ----------------------------------------------------------- intent chips
  const INTENTS = [
    { id: 'now', icon: '✨', key: 'intentNow' },
    { id: 'light', icon: '🌅', key: 'intentLight' },
    { id: 'night', icon: '🌃', key: 'intentNight' },
    { id: 'near', icon: '📍', key: 'intentNear' }
  ];
  function renderIntentBar() {
    const bar = $('#intentBar');
    if (!bar) return;
    bar.innerHTML = '';
    INTENTS.forEach(it => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'intent-chip' + (activeIntent === it.id ? ' on' : '');
      b.dataset.intent = it.id;
      b.setAttribute('aria-pressed', activeIntent === it.id ? 'true' : 'false');
      b.innerHTML = '<span class="ic" aria-hidden="true">' + it.icon + '</span><span>' + esc(U(it.key)) + '</span>';
      b.addEventListener('click', () => onIntentClick(it.id));
      bar.appendChild(b);
    });
  }
  function localHourAt(lng) {
    const now = new Date();
    const utc = now.getUTCHours() + now.getUTCMinutes() / 60;
    return ((utc + lng / 15) % 24 + 24) % 24;
  }
  function clockHours(clock) {
    const p = String(clock).split(':');
    return Number(p[0]) + Number(p[1] || 0) / 60;
  }
  function circDist(a, b) {
    const d = Math.abs(a - b) % 24;
    return Math.min(d, 24 - d);
  }
  function intentSpots(intent) {
    let list = [];
    const pool = SPOTS.concat(dynList());   // v3: curated + live Wikipedia/OSM spots on screen
    let bounds = null;
    try { bounds = map ? map.getBounds() : null; } catch (e) { bounds = null; }
    const inView = s => { if (!bounds) return false; try { return bounds.contains([s.lng, s.lat]); } catch (e) { return false; } };
    const center = map ? map.getCenter() : null;
    if (intent === 'light') list = pool.filter(s => s.time === 'sunrise' || s.time === 'sunset' || s.time === 'golden');
    else if (intent === 'night') list = pool.filter(s => s.time === 'night' || s.time === 'blue');
    else if (intent === 'now') {
      const scored = pool.filter(s => s.i18n || s.time !== 'day').map(s => ({ s: s, d: circDist(clockHours(s.clock), localHourAt(s.lng)) }));
      scored.sort((a, b) => a.d - b.d);
      let take = scored.filter(x => x.d <= 2.5);
      if (take.length < 3) take = scored.slice(0, 4);
      return take.slice(0, 6).map(x => x.s);
    }
    // v3: spots in the current view first, then nearest to the screen centre, then featured
    list = list.slice().sort((a, b) => {
      const va = inView(a) ? 1 : 0, vb = inView(b) ? 1 : 0;
      if (va !== vb) return vb - va;
      if (center) {
        const da = haversine(center.lat, center.lng, a.lat, a.lng), db = haversine(center.lat, center.lng, b.lat, b.lng);
        if (Math.abs(da - db) > 0.05) return da - db;
      }
      return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
    });
    return list;
  }
  function onIntentClick(intent) {
    if (intent === 'near') {
      activeIntent = 'near';
      renderIntentBar();
      locateAndGo();
      return;
    }
    const list = intentSpots(intent);
    if (!list.length) return;
    const n = Math.min(list.length, 24);
    if (activeIntent === intent) intentCycle = (intentCycle + 1) % n; else intentCycle = 0;
    activeIntent = intent;
    const ids = list.slice(0, n).map(s => s.id);
    lastContext = { type: 'intent', intent: intent, ids: ids };
    renderIntentBar();
    renderStrip();
    try { updatePinVisibility(); } catch (e) { /* ignore */ }
    openSpot(list[intentCycle].id, { fly: true, list: ids });
  }
  function renderRareChip() {
    const chip = $('#rareChip');
    if (!rareInfo || rareDismissed) { chip.hidden = true; return; }
    chip.hidden = false;
    $('#rareText').textContent = U('translateIn').replace('{lang}', rareInfo.native) + ' (' + rareInfo.code + ')';
    $('#rareLink').href = gTranslateUrl(rareInfo.code);
  }

  // ------------------------------------------------------------ language UI
  function renderLangMenu(filter) {
    const q = String(filter || '').trim().toLowerCase();
    const list = $('#langList');
    list.innerHTML = '';
    const coreMatches = D.langs.filter(l => !q || l.native.toLowerCase().includes(q) || l.label.toLowerCase().includes(q) || l.code.includes(q));
    coreMatches.forEach(l => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lang-item' + (l.code === lang ? ' on' : '');
      b.setAttribute('role', 'option');
      b.innerHTML = '<span>' + esc(l.native) + '</span><span class="' + (l.code === lang ? 'li-check' : 'li-code') + '">' + (l.code === lang ? '✓' : l.code.toUpperCase()) + '</span>';
      b.addEventListener('click', () => setLang(l.code, { save: true }));
      list.appendChild(b);
    });
    if (!coreMatches.length && !q) {
      const d = document.createElement('div'); d.className = 'lang-empty'; d.textContent = '—'; list.appendChild(d);
    }
    // world languages (Google Translate for any language outside the 16)
    const world = $('#worldList');
    const wm = D.worldLangs.filter(([code, native]) => !CORE_SET.has(code) && (!q || native.toLowerCase().includes(q) || code.toLowerCase().includes(q)));
    world.innerHTML = '';
    wm.forEach(([code, native]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'world-item';
      b.innerHTML = '<span>' + esc(native) + '</span><small>' + esc(code) + ' ↗</small>';
      b.addEventListener('click', () => chooseOther(code, native));
      world.appendChild(b);
    });
    if (q && !wm.length && !coreMatches.length) {
      const d = document.createElement('div'); d.className = 'lang-empty'; d.textContent = '—'; world.appendChild(d);
    }
    const showWorld = q ? (wm.length > 0) : otherExpanded;
    world.hidden = !showWorld;
    if (q) $('#otherLabel').textContent = U('otherLang');
  }
  function openLangMenu() {
    $('#langMenu').hidden = false;
    $('#btnLang').setAttribute('aria-expanded', 'true');
    $('#langSearch').value = '';
    renderLangMenu('');
    setTimeout(() => { try { $('#langSearch').focus(); } catch (e) { /* ignore */ } }, 30);
  }
  function closeLangMenu() {
    $('#langMenu').hidden = true;
    $('#btnLang').setAttribute('aria-expanded', 'false');
  }

  // ------------------------------------------------------------- suggestion
  function hideSuggest() { $('#suggestChip').hidden = true; }
  function maybeSuggestLang(country) {
    if (manualChosen || suggestedOnce) return;
    const byCountry = { KR: 'ko', JP: 'ja', FR: 'fr', US: 'en', GB: 'en', IT: 'it', TH: 'th' };
    const target = byCountry[country];
    if (!target || target === lang) return;
    suggestedOnce = true;
    const native = D.langs.find(l => l.code === target).native;
    const chip = $('#suggestChip');
    chip.textContent = U('suggest').replace('{lang}', native);
    chip.hidden = false;
    chip.onclick = () => { hideSuggest(); setLang(target, { save: true }); };
    clearTimeout(chip._t);
    chip._t = setTimeout(hideSuggest, 15000);
  }
  const COUNTRY_BOX = {
    KR: [33.0, 124.0, 38.8, 130.0],
    JP: [24.0, 128.0, 46.0, 146.0],
    FR: [41.2, -5.3, 51.2, 9.7],
    US: [24.0, -125.5, 49.5, -66.0],
    GB: [49.8, -8.8, 61.0, 2.1],
    IT: [36.5, 6.5, 47.2, 18.7],
    TH: [5.5, 97.2, 20.6, 105.8]
  };
  function countryAt(lat, lng) {
    for (const c of Object.keys(COUNTRY_BOX)) {
      const b = COUNTRY_BOX[c];
      if (lat >= b[0] && lat <= b[2] && lng >= b[1] && lng <= b[3]) return c;
    }
    return null;
  }

  // ------------------------------------------------------------------ utils
  function haversine(la1, lo1, la2, lo2) {
    const R = 6371.0088;
    const toR = Math.PI / 180;
    const dLa = (la2 - la1) * toR, dLo = (lo2 - lo1) * toR;
    const a = Math.sin(dLa / 2) ** 2 + Math.cos(la1 * toR) * Math.cos(la2 * toR) * Math.sin(dLo / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  function angularDeg(la1, lo1, la2, lo2) { return haversine(la1, lo1, la2, lo2) / 111.195; }
  function normBearing(az) { return ((az + 180) % 360) - 180; }
  function fmtDist(km) {
    if (km < 1) return Math.max(10, Math.round(km * 1000 / 10) * 10) + ' m';
    return (km < 10 ? km.toFixed(1) : Math.round(km)) + ' km';
  }
  let toastTimer = 0;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
  }
  function readDeepSpot() {
    try {
      const id = new URLSearchParams(location.search).get('spot');
      return id && SPOT_BY_ID[id] ? id : null;
    } catch (e) { return null; }
  }
  function readDeepLL() {
    try {
      const p = new URLSearchParams(location.search);
      const ll = (p.get('ll') || '').split(',');
      if (ll.length !== 2) return null;
      const lat = parseFloat(ll[0]), lng = parseFloat(ll[1]);
      if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 89 || Math.abs(lng) > 180) return null;
      const z = parseFloat(p.get('z') || '');
      pendingDeepDyn = p.get('did') || null;
      return { lat: lat, lng: lng, z: (isFinite(z) ? Math.max(2, Math.min(18, z)) : 15.5) };
    } catch (e) { return null; }
  }

  // ============================================== v3: sun + dynamic spot helpers
  function sunTimesAt(lat, lng) {
    if (typeof SunCalc === 'undefined') return { valid: false };
    let t = null;
    try { t = SunCalc.getTimes(new Date(), lat, lng); } catch (e) { t = null; }
    if (!t || !t.sunrise || !t.sunset || !isFinite(t.sunrise.getTime()) || !isFinite(t.sunset.getTime())) return { valid: false };
    const azOf = date => { try { const p = SunCalc.getPosition(date, lat, lng); return (((p.azimuth * 180 / Math.PI) + 180) % 360 + 360) % 360; } catch (e) { return 180; } };
    return {
      valid: true, t: t,
      srAz: azOf(new Date(t.sunrise.getTime() + 60000)),
      ssAz: azOf(new Date(t.sunset.getTime() - 60000)),
      nowAz: azOf(new Date())
    };
  }
  function fmtClock(date, lng) {
    if (!date || !isFinite(date.getTime())) return '--:--';
    const d = new Date(date.getTime() + (lng / 15) * 3600000);
    return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
  }
  function dirName(az) {
    const idx = Math.round((((az % 360) + 360) % 360) / 45) % 8;
    return (D.dirs[lang] || D.dirs.en)[idx];
  }
  const CAT_EMOJI = {
    viewpoint: '🔭', attraction: '📸', artwork: '🎨', museum: '🏛️', cafe: '☕', park: '🌳', bridge: '🌉', tower: '🗼',
    lighthouse: '🏮', castle: '🏰', monument: '🗽', historic: '🏺', gate: '⛩️', peak: '⛰️', beach: '🏖️', cliff: '🌊',
    market: '🛍️', temple: '⛩️', church: '⛪', lake: '🏞️', waterfall: '💦', island: '🏝️', square: '⛲', village: '🏘️', port: '⚓',
    garden: '🌷', valley: '🏞️', landmark: '📸'
  };
  const CAT_TIME = {
    viewpoint: 'golden', peak: 'golden', beach: 'golden', cliff: 'golden', park: 'golden', landmark: 'golden', village: 'golden',
    port: 'golden', square: 'golden', lake: 'golden', waterfall: 'golden', island: 'golden', market: 'golden', garden: 'golden', valley: 'golden',
    bridge: 'blue', tower: 'blue', lighthouse: 'blue', castle: 'blue', monument: 'blue', artwork: 'blue', church: 'blue', temple: 'blue', gate: 'blue',
    cafe: 'day', museum: 'day', historic: 'day'
  };
  const CAT_RE = [
    ['beach', /beach|해수욕장|해변|plage|playa|spiaggia|strand|пляж|plaj|หาด|bãi biển|pantai|समुद्र तट/i],
    ['lighthouse', /lighthouse|등대/i],
    ['bridge', /bridge|교량|다리|brücke|pont\b|puente|ponte|мост|köprü|สะพาน|cầu |jembatan/i],
    ['castle', /castle|fortress|palace|성곽|궁궐|城郭|château|schloss|castillo|castello|замок|saray|cung điện/i],
    ['church', /church|cathedral|basilica|성당|교회|教会|église|cathédrale|iglesia|kirche|церковь|kilise|โบสถ์|nhà thờ|gereja/i],
    ['temple', /temple|shrine|사찰|사원|신사|신궁|神社|寺|templo|храм|\bwat\b|chùa|pura|मंदिर/i],
    ['museum', /museum|박물관|미술관|博物館|musée|museo|музей|müze|พิพิธภัณฑ์|bảo tàng/i],
    ['market', /market|시장|市場|marché|mercado|markt|рынок|pazar|ตลาด|chợ|pasar/i],
    ['waterfall', /waterfall|폭포|滝|cascade|catarata|cascata|водопад|şelale|น้ำตก|thác|air terjun/i],
    ['lake', /lake|호수|湖|lac\b|lago|озеро|göl|ทะเลสาบ|hồ|danau/i],
    ['island', /island|섬\b|島|île|isla|isola|остров|เกาะ|đảo|pulau/i],
    ['garden', /garden|정원|庭園|jardin|jardín|giardino|сад|bahçe|สวน|công viên|taman/i],
    ['park', /park|공원|公園|parque|parco|парк|vườn hoa/i],
    ['square', /square|plaza|광장|広場|piazza|platz|площадь|meydan|จัตุรัส|quảng trường|alun-alun/i],
    ['monument', /monument|memorial|statue|석탑|기념비|기념관|紀念|monumento|монумент|anıt|อนุสาวรีย์|đài tưởng niệm|monumen/i],
    ['tower', /tower|전망대|タワー|\btour\b|torre|turm|башня|kule|หอ|cột|menara|observatory|천문대/i],
    ['port', /harbor|harbour|\bport\b|항구|어항|港口|puerto|porto|hafen|гавань|liman|ท่าเรือ|cảng biển|pelabuhan/i],
    ['valley', /valley|계곡|渓谷|vallée|valle|долина|vadi|หุบเขา|thung lũng|lembah/i],
    ['peak', /mountain|peak|summit|\bmt\.|산\b|봉\b|岳|\bmont\b|montaña|berg|гора|dağ|ภูเขา|núi|gunung/i],
    ['village', /village|마을|村|hameau|pueblo|dorf|деревня|köy|หมู่บ้าน|làng|desa/i]
  ];
  function guessCat(text) {
    for (const pair of CAT_RE) if (pair[1].test(text)) return pair[0];
    return 'attraction';
  }
  function osmCat(t) {
    if (t.tourism === 'viewpoint') return 'viewpoint';
    if (t.tourism === 'artwork') return 'artwork';
    if (t.tourism === 'museum' || t.tourism === 'gallery') return 'museum';
    if (t.tourism === 'attraction') return 'attraction';
    if (t.amenity === 'cafe') return 'cafe';
    if (t.amenity === 'marketplace') return 'market';
    if (t.leisure === 'park' || t.leisure === 'garden') return 'park';
    if (t.man_made === 'bridge') return 'bridge';
    if (t.man_made === 'tower') return 'tower';
    if (t.man_made === 'lighthouse') return 'lighthouse';
    if (t.natural === 'peak') return 'peak';
    if (t.natural === 'beach') return 'beach';
    if (t.natural === 'cliff') return 'cliff';
    if (t.historic === 'castle' || t.historic === 'fort') return 'castle';
    if (t.historic === 'city_gate') return 'gate';
    if (t.historic === 'monument') return 'monument';
    if (t.historic) return 'historic';
    return null;
  }
  function finalizeDyn(d) {
    if (d._fin) return d;
    d._fin = true;
    if (!d.time) d.time = CAT_TIME[d.cat] || 'golden';
    if (!d.emoji) d.emoji = CAT_EMOJI[d.cat] || '📸';
    const sun = sunTimesAt(d.lat, d.lng);
    d.sun = sun;
    if (!sun.valid) { d.clock = '12:00'; d.az = 180; d.noSun = true; return d; }
    const t = sun.t;
    if (d.time === 'sunrise') { d.clock = fmtClock(t.sunrise, d.lng); d.az = sun.srAz; }
    else if (d.time === 'golden') { d.clock = fmtClock(t.sunset, d.lng); d.az = sun.ssAz; }
    else if (d.time === 'blue' || d.time === 'night') { d.clock = fmtClock(t.sunset, d.lng); d.az = sun.ssAz; }
    else { d.time = 'day'; d.clock = fmtClock(t.solarNoon, d.lng); d.az = sun.nowAz; }
    return d;
  }
  function dynTip(d) {
    const sun = d.sun && d.sun.valid ? d.sun : sunTimesAt(d.lat, d.lng);
    if (!sun.valid) return U('noSun');
    const t = sun.t;
    const sr = fmtClock(t.sunrise, d.lng), ss = fmtClock(t.sunset, d.lng);
    const gh = fmtClock(t.goldenHour, d.lng), ghEnd = fmtClock(t.goldenHourEnd, d.lng), dusk = fmtClock(t.dusk, d.lng);
    const dss = Math.round(sun.ssAz) + '°', dssDir = dirName(sun.ssAz);
    const dsr = Math.round(sun.srAz) + '°', dsrDir = dirName(sun.srAz);
    if (d.time === 'golden') return U('tipGolden').replace('{a}', gh).replace('{b}', ss).replace('{d}', String(Math.round(sun.ssAz))).replace('{dir}', dssDir);
    if (d.time === 'sunrise') return U('tipGolden').replace('{a}', sr).replace('{b}', ghEnd).replace('{d}', String(Math.round(sun.srAz))).replace('{dir}', dsrDir);
    if (d.time === 'blue') return U('tipBlue').replace('{t}', ss).replace('{a}', ss).replace('{b}', dusk).replace('{d}', String(Math.round(sun.ssAz))).replace('{dir}', dssDir);
    if (d.time === 'night') return U('tipNight').replace('{t}', ss).replace('{a}', ss).replace('{b}', dusk).replace('{d}', String(Math.round(sun.ssAz))).replace('{dir}', dssDir);
    return U('tipDay').replace('{r}', sr).replace('{s}', ss).replace('{d}', String(Math.round(sun.nowAz))).replace('{dir}', dirName(sun.nowAz));
  }

  // ============================================== v3: free sources (Wikipedia / OSM Overpass)
  const WP_BAD = /station|metro|subway|railway|railroad|university|college|school|academy|kindergarten|district|municipality|county|province|prefecture|\bward\b|borough|township|subdistrict|administrative|arrondissement|company|corporation|broadcasting|television|newspaper|political party|organization|agency|association|airport|air base|bus terminal|football club|baseball club|olympics|championship|disambiguation|list of|lists of|hospital|clinic|police|fire station|prison|apartment|skyscraper|residential|research institute|laboratory|battle|siege|rebellion|revolution|commune|empire|treaty|massacre|dynasty|expedition|power station|capital|city in|city of|town in|village of|\bcity\b|ancient city|former city|roman city|predecessor of|festival|metropolis|역$|철도역|지하철|전철|우체국|교육지원청|경찰서|시청|군청|구청|법원|세무서|검찰|우정|학교|대학교|대학|고등학교|중학교|초등학교|행정구역|자치구|병원|소방서|아파트|기업|은행|방송|정당|협회|공항|동음이의|목록|사건|전투|전쟁|반란|혁명|왕조|연구소|연구원|수도|의 도시|전신|일보|신문|축제|고대 도시|옛 도시|大学|大學|学校|學校|行政|鉄道|駅$|университет|школ|станция|вокзал|битва|война|революция/i;
  const WP_BAD_SUFFIX = /(?:시|군|구|부|도|읍|면|동|시청|군청|구청)$/;
  const WP_BAD_IMG = /replace_this_image|location_map|locator|flag_of|symbol|pictogram|logo|icon|seal|emblem|coat_of_arms|blank|commons-logo|question_book|wiki|map_|_map|diagram|chart|skyscraper/i;
  function wpGood(title, desc) {
    const t = String(title || ''), d = String(desc || '');
    if (WP_BAD.test(t) || WP_BAD.test(d)) return false;
    if (t.length <= 14 && WP_BAD_SUFFIX.test(t)) return false;
    return true;
  }
  function isAbortErr(err) {
    if (!err) return false;
    return err.name === 'AbortError' || err.message === 'aborted' || /abort/i.test(String(err.message || ''));
  }

  function fetchJson(url, opts, timeoutMs, outerSignal) {
    return new Promise((resolve, reject) => {
      if (outerSignal && outerSignal.aborted) { reject(new Error('aborted')); return; }
      const ctrl = new AbortController();
      let settled = false;
      let timer = 0;
      const onOuter = () => { try { ctrl.abort(); } catch (e) { /* ignore */ } done(reject, new Error('aborted')); };
      function done(fn, v) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (outerSignal) outerSignal.removeEventListener('abort', onOuter);
        fn(v);
      }
      if (outerSignal) outerSignal.addEventListener('abort', onOuter, { once: true });
      timer = setTimeout(() => { try { ctrl.abort(); } catch (e) { /* ignore */ } done(reject, new Error('timeout')); }, timeoutMs || 8000);
      fetch(url, Object.assign({}, opts || {}, { signal: ctrl.signal }))
        .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(j => done(resolve, j))
        .catch(err => done(reject, err));
    });
  }

  function queryWikiLang(lg, lat, lng, radius, signal) {
    const params = new URLSearchParams({
      action: 'query', format: 'json', origin: '*', generator: 'geosearch',
      ggscoord: lat.toFixed(5) + '|' + lng.toFixed(5), ggsradius: String(Math.round(radius)), ggslimit: '50', ggsnamespace: '0',
      prop: 'coordinates|pageimages|description|extracts', exintro: '1', explaintext: '1', exsentences: '1', exlimit: '20',
      piprop: 'thumbnail|name', pithumbsize: '320', pilimit: 'max'
    });
    const url = 'https://' + lg + '.wikipedia.org/w/api.php?' + params.toString();
    return fetchJson(url, { method: 'GET', mode: 'cors' }, 7000, signal).then(j => {
      return (j && j.query && j.query.pages) ? Object.keys(j.query.pages).map(k => j.query.pages[k]) : [];
    });
  }
  function wikiItem(lg, p, qlat, qlng, rM, zoom, idx) {
    const c = (p.coordinates && p.coordinates[0]) || null;
    if (!c || typeof c.lat !== 'number') return null;
    const title = String(p.title || '');
    const desc = String(p.description || '').trim();
    const extract = String(p.extract || '').replace(/\s+/g, ' ').trim();
    if (!wpGood(title, desc)) return null;
    const file = p.pageimage || '';
    const th = (p.thumbnail && p.thumbnail.source) ? String(p.thumbnail.source) : null;
    const okThumb = !!(th && !WP_BAD_IMG.test(file || th));
    const dM = haversine(qlat, qlng, c.lat, c.lon) * 1000;
    const cat = guessCat(title + ' ' + desc + ' ' + extract.slice(0, 90));
    const walk = zoom >= 13 && dM <= 800;
    const score = (okThumb ? 4 : 0) + (desc ? 0.6 : 0) - (dM / Math.max(1, rM)) * 2.5 - idx * 0.02;
    return {
      id: 'w:' + lg + ':' + p.pageid, src: 'wiki', pageid: p.pageid,
      lat: c.lat, lng: c.lon, name: title, desc: desc || extract, extract: extract,
      thumb: okThumb ? th.split('?')[0] : null, thumbFile: file || null,
      link: 'https://' + lg + '.wikipedia.org/w/index.php?curid=' + p.pageid,
      cat: cat, emoji: CAT_EMOJI[cat] || '📸', time: CAT_TIME[cat] || 'golden',
      kind: walk ? 'walk' : 'landmark', zoom: walk ? 16.4 : 15.6, featured: !walk,
      distM: dM, score: score
    };
  }
  function fetchWiki(center, radius, pts, zoom, signal) {
    const langs2 = lang === 'en' ? ['en'] : [lang, 'en'];
    const jobs = [];
    langs2.forEach((lg, li) => {
      const centers = li === 0 ? pts : [pts[0]];
      centers.forEach(pt => jobs.push(queryWikiLang(lg, pt.lat, pt.lng, radius, signal).then(pages => ({ lg: lg, pt: pt, pages: pages }))));
    });
    return Promise.allSettled(jobs).then(results => {
      let anyOk = false, lastErr = null;
      const items = [];
      results.forEach(r => {
        if (r.status !== 'fulfilled') { lastErr = r.reason; return; }
        anyOk = true;
        const g = r.value;
        g.pages.forEach((p, i) => {
          const it = wikiItem(g.lg, p, g.pt.lat, g.pt.lng, radius, zoom, i);
          if (it && !items.some(o => haversine(o.lat, o.lng, it.lat, it.lng) * 1000 < 85)) items.push(it);
        });
      });
      if (!anyOk) throw (lastErr || new Error('wiki failed'));
      items.sort((a, b) => b.score - a.score);
      return items.slice(0, 16);
    });
  }

  const OP_EPS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass.private.coffee/api/interpreter'
  ];
  // v3.1: Overpass is a background bonus only — pins and the status pill never wait for it.
  // A mirror that times out / 504s rests for 5 minutes; one whole pass gives up after 4 s.
  const OP_COOLDOWN_MS = 5 * 60 * 1000;
  const OP_DEADLINE_MS = 4000;
  const OP_MIRROR_TIMEOUT_MS = 3200;
  const OP_HEDGE_MS = 800;
  const opState = OP_EPS.map(() => ({ until: 0 }));
  function overpassQuery(q, outerSignal) {
    return new Promise((resolve, reject) => {
      const now = Date.now();
      const live = OP_EPS.map((u, i) => i).filter(i => opState[i].until <= now).sort((a, b) => a - b);
      if (!live.length) { reject(new Error('overpass cooling')); return; }
      let done = false, launched = 0, failed = 0, winner = -1;
      let lastErr = null;
      const inflight = [], timers = [];
      const onOuter = () => finish(reject, new Error('aborted'), false);
      function finish(fn, v, allCool) {
        if (done) return;
        done = true;
        timers.forEach(clearTimeout);
        inflight.forEach(e => {
          if (e.i === winner && !allCool) return;
          opState[e.i].until = Math.max(opState[e.i].until, Date.now() + (allCool ? OP_COOLDOWN_MS : 20000));
          try { e.ctrl.abort(); } catch (err) { /* ignore */ }
        });
        if (outerSignal) outerSignal.removeEventListener('abort', onOuter);
        fn(v);
      }
      if (outerSignal) outerSignal.addEventListener('abort', onOuter, { once: true });
      function fail(i, err) {
        if (done) return;
        lastErr = err || lastErr;
        opState[i].until = Date.now() + OP_COOLDOWN_MS;
        failed++;
        if (failed >= live.length) { finish(reject, lastErr || new Error('overpass failed'), false); return; }
        launch();   // move to the next mirror at once instead of waiting for the hedge timer
      }
      function launch() {
        if (done || launched >= live.length) return;
        const ei = live[launched++];
        const ctrl = new AbortController();
        const rec = { i: ei, ctrl: ctrl, ok: false };
        inflight.push(rec);
        const to = setTimeout(() => { try { ctrl.abort(); } catch (e) { /* ignore */ } fail(ei, new Error('timeout')); }, OP_MIRROR_TIMEOUT_MS);
        fetch(OP_EPS[ei] + '?data=' + encodeURIComponent(q), { method: 'GET', signal: ctrl.signal })
          .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .then(j => {
            clearTimeout(to);
            if (done) return;
            if (j && Array.isArray(j.elements)) { rec.ok = true; opState[ei].until = 0; winner = ei; finish(resolve, j, false); }
            else fail(ei, new Error('bad overpass payload'));
          })
          .catch(err => { clearTimeout(to); if (!done) fail(ei, err); });
      }
      launch();
      for (let k = 1; k < live.length; k++) {
        timers.push(setTimeout(() => { if (!done && launched <= k) launch(); }, k * OP_HEDGE_MS));
      }
      timers.push(setTimeout(() => { finish(reject, lastErr || new Error('overpass timeout'), true); }, OP_DEADLINE_MS));
    });
  }
  const OV_WALK = '[out:json][timeout:6];(nwr["tourism"~"viewpoint|attraction|artwork|museum"](around:{r},{lat},{lng});nwr["historic"](around:{r},{lat},{lng});nwr["leisure"~"park|garden"](around:{r},{lat},{lng});nwr["amenity"~"cafe|marketplace"](around:{r},{lat},{lng});nwr["man_made"~"bridge|tower|lighthouse"](around:{r},{lat},{lng});nwr["natural"~"peak|beach|cliff"](around:{r},{lat},{lng}););out center 130;';
  const OV_LAND = '[out:json][timeout:7];(nwr["tourism"~"attraction|viewpoint|museum"](around:{r},{lat},{lng});nwr["historic"~"castle|fort|ruins|city_gate|monument|archaeological_site"](around:{r},{lat},{lng});nwr["natural"~"peak|beach|cliff"](around:{r},{lat},{lng});nwr["man_made"~"lighthouse|tower"](around:{r},{lat},{lng});nwr["leisure"~"park|garden"]["name"](around:{r},{lat},{lng}););out center 110;';
  function overpassItems(json, center, rM, kind) {
    const els = (json && json.elements) || [];
    const cap = kind === 'walk'
      ? { cafe: 4, park: 4, historic: 5, viewpoint: 5, artwork: 3, attraction: 4, bridge: 2, tower: 2, lighthouse: 2, castle: 2, monument: 2, gate: 2, peak: 2, beach: 2, cliff: 2, museum: 2, market: 2 }
      : { attraction: 8, viewpoint: 4, museum: 3, historic: 4, castle: 3, monument: 3, gate: 2, peak: 3, beach: 3, cliff: 2, lighthouse: 2, tower: 2, park: 3, artwork: 2, market: 1 };
    const maxN = kind === 'walk' ? 20 : 15;
    const out = [];
    for (const el of els) {
      const t = el.tags || {};
      const lat = el.lat != null ? el.lat : (el.center && el.center.lat);
      const lng = el.lon != null ? el.lon : (el.center && el.center.lon);
      if (lat == null || lng == null) continue;
      const cat = osmCat(t);
      if (!cat) continue;
      const name = t['name:' + lang] || (lang !== 'en' ? t['name:en'] : null) || t.name || null;
      if (!name) continue;
      const dM = haversine(center.lat, center.lng, lat, lng) * 1000;
      let s = 0;
      if (t.wikidata) s += 4;
      if (t.wikipedia) s += 4;
      if (t.tourism === 'attraction') s += 3;
      if (t.tourism === 'viewpoint') s += 1.6;
      if (t.tourism === 'museum') s += 1;
      if (t.tourism === 'artwork') s += 1.2;
      if (t.historic === 'castle' || t.historic === 'fort' || t.historic === 'ruins' || t.historic === 'city_gate' || t.historic === 'monument' || t.historic === 'archaeological_site') s += 2.6;
      else if (t.historic) s += 1.4;
      if (t.natural === 'beach') s += 2.6; else if (t.natural === 'peak' || t.natural === 'cliff') s += 2;
      if (t.man_made === 'lighthouse') s += 2.2; else if (t.man_made === 'tower') s += 1.2;
      if (t.leisure === 'park' || t.leisure === 'garden') s += 1.2;
      if (t.amenity === 'marketplace') s += 2;
      if (t.amenity === 'cafe') s += 0.8;
      s -= (dM / Math.max(1, rM)) * 2.4;
      out.push({
        id: 'o:' + el.type[0] + el.id, src: 'osm', lat: lat, lng: lng, name: String(name).slice(0, 70), desc: '',
        thumb: null, link: 'https://www.openstreetmap.org/' + el.type + '/' + el.id, cat: cat, emoji: CAT_EMOJI[cat] || '📸',
        time: CAT_TIME[cat] || 'golden', kind: kind, zoom: kind === 'walk' ? 16.4 : 15.6, featured: kind === 'landmark',
        distM: dM, score: s
      });
    }
    out.sort((a, b) => b.score - a.score);
    const used = {}, picked = [];
    for (const it of out) {
      const c = cap[it.cat] == null ? 3 : cap[it.cat];
      if ((used[it.cat] || 0) >= c) continue;
      used[it.cat] = (used[it.cat] || 0) + 1;
      picked.push(it);
      if (picked.length >= maxN) break;
    }
    return picked;
  }
  function fetchOverpass(center, radius, kind, signal) {
    const q = (kind === 'walk' ? OV_WALK : OV_LAND).replace(/\{r\}/g, String(Math.round(radius))).replace(/\{lat\}/g, center.lat.toFixed(5)).replace(/\{lng\}/g, center.lng.toFixed(5));
    return overpassQuery(q, signal).then(j => overpassItems(j, center, radius, kind));
  }

  // ============================================== v3: dynamic pins + status + discovery run
  function dynMatchesIntent(d) {
    if (!activeIntent || activeIntent === 'near') return true;
    if (activeIntent === 'light') return d.time === 'golden' || d.time === 'sunrise' || d.time === 'sunset';
    if (activeIntent === 'night') return d.time === 'blue' || d.time === 'night';
    if (activeIntent === 'now') return d.time !== 'day' && circDist(clockHours(d.clock), localHourAt(d.lng)) <= 2.5;
    return true;
  }
  function dynRank(d, z) {
    let s = d.score || 0;
    if (activeId === d.id) s += 1000;
    s += d.src === 'wiki' ? 30 : 10;
    if (d.thumb) s += 20;
    if (d.kind === 'landmark') s += 10;
    if (activeIntent && dynMatchesIntent(d)) s += 15;
    s -= (d.distM || 0) * (z >= 13 ? 0.0015 : z >= 8 ? 0.00002 : 0.000004);
    return s;
  }
  function createDynMarker(it) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'dpin ' + (it.thumb ? 'dpin-photo' : 'dpin-badge') + (it.kind === 'landmark' ? ' dpin-landmark' : '');
    el.dataset.id = it.id;
    el.dataset.time = it.time || 'golden';
    el.innerHTML =
      '<span class="dpin-kind" aria-hidden="true">★</span>' +
      '<span class="dpin-inner">' +
        '<span class="dpin-frame">' +
          (it.thumb ? '<img src="' + esc(it.thumb) + '" alt="" width="96" height="96" decoding="async" fetchpriority="high">' : '') +
          '<span class="dpin-emoji" aria-hidden="true">' + (it.emoji || '📸') + '</span>' +
        '</span>' +
        '<span class="dpin-label"></span>' +
      '</span>';
    const lbl = el.querySelector('.dpin-label');
    if (lbl) lbl.textContent = it.name || '';
    el.setAttribute('aria-label', it.name || '');
    const im = el.querySelector('img');
    if (im) im.addEventListener('error', () => { el.classList.add('dpin-noimg'); });
    el.addEventListener('click', e => {
      e.stopPropagation();
      openSpot(it.id, { fly: true });
    });
    const mk = new maplibregl.Marker({ element: el, anchor: 'center', offset: [0, 0] }).setLngLat([it.lng, it.lat]).addTo(map);
    dynMarkers.set(it.id, mk);
  }
  function syncDynMarker(it) {
    const mk = dynMarkers.get(it.id);
    if (!mk) return;
    const el = mk.getElement();
    el.dataset.time = it.time || 'golden';
    el.classList.toggle('dpin-landmark', it.kind === 'landmark');
    const lbl = el.querySelector('.dpin-label');
    if (lbl) lbl.textContent = it.name || '';
    el.setAttribute('aria-label', it.name || '');
  }
  function updateAttrib() {
    const el = document.querySelector('.attrib');
    if (!el) return;
    el.textContent = 'Map © Esri · Photos © Wikimedia (CC) · Places © GeoNames (CC BY 4.0) · Borders © Natural Earth · TapAngle';
  }
  function paintStatus() {
    const el = document.querySelector('#statusPill');
    if (!el) return;
    if (!statusState || statusState === 'idle') { el.hidden = true; return; }
    el.hidden = false;
    el.classList.toggle('is-loading', statusState === 'loading');
    let txt = '';
    if (statusState === 'loading') txt = '🔍 ' + U('exploring');
    else if (statusState === 'found') txt = '📍 ' + U('foundHere').replace('{n}', String(statusN));
    else if (statusState === 'none') txt = '📍 ' + U('noSpotsHere');
    else if (statusState === 'zoom') txt = '🔎 ' + U('zoomForSpots');
    el.textContent = txt;
  }
  function setStatus(state, n) {
    statusState = state;
    if (n != null) statusN = n;
    paintStatus();
  }
  function clearDynAll() {
    if (activeId && !SPOT_BY_ID[activeId]) closeSpot();
    dynMarkers.forEach(mk => { try { mk.remove(); } catch (e) { /* ignore */ } });
    dynMarkers.clear();
    DYN.clear();
    updateAttrib();
  }
  // v3.1 streaming discovery — phase 0 world presets (0 ms) → phase 1 Wikipedia (≈0.3–0.8 s) → phase 2 Overpass (background, ≤4 s)
  function seedName(s) {
    const n = s.n || {};
    return n[lang] || n.en || s.id;
  }
  function buildSeedItems(center, z) {
    const src = (typeof window.TAPANGLE_SEED !== 'undefined' && Array.isArray(window.TAPANGLE_SEED)) ? window.TAPANGLE_SEED : [];
    if (!src.length) return [];
    let bounds = null;
    try { bounds = map.getBounds(); } catch (e) { bounds = null; }
    const pad = z >= 13 ? 0.25 : 0.7;
    const out = [];
    for (const s of src) {
      if (!s || typeof s.lat !== 'number' || typeof s.lng !== 'number') continue;
      if (bounds) {
        try {
          const sw = bounds.getSouthWest(), ne = bounds.getNorthEast();
          const dLat = Math.max(0.02, (ne.lat - sw.lat) * pad), dLng = Math.max(0.02, (ne.lng - sw.lng) * pad);
          const inLat = s.lat >= sw.lat - dLat && s.lat <= ne.lat + dLat;
          const lng = wrapLng(s.lng);
          const inLng = [lng, lng + 360, lng - 360].some(v => v >= sw.lng - dLng && v <= ne.lng + dLng);
          if (!inLat || !inLng) continue;
        } catch (e) { /* ignore bounds trouble */ }
      }
      const cat = s.cat || 'attraction';
      const dM = haversine(center.lat, center.lng, s.lat, s.lng) * 1000;
      out.push({
        id: 'seed:' + s.id, src: 'seed', lat: s.lat, lng: s.lng, name: seedName(s),
        desc: (s.d && (s.d[lang] || s.d.en)) || '', thumb: s.thumb || null, photo: s.photo || null,
        link: 'https://www.google.com/maps/search/?api=1&query=' + s.lat.toFixed(5) + ',' + s.lng.toFixed(5),
        cat: cat, emoji: CAT_EMOJI[cat] || '📸', time: s.time || CAT_TIME[cat] || 'golden',
        kind: 'landmark', zoom: s.zoom || 15.4, featured: true, distM: dM, score: s.score == null ? 12 : s.score
      });
    }
    out.sort((a, b) => a.distM - b.distM);
    return out;
  }
  function applyDynamic() {
    if (!mapReady) return;
    const z = map.getZoom();
    if (z < 5) return;
    const wiki = DIS.lastWiki || [], osm = DIS.lastOsm || [], seed = DIS.lastSeed || [];
    const items = [];
    const nearC = (lat, lng, m) => SPOTS.some(s => haversine(s.lat, s.lng, lat, lng) * 1000 < m);
    // richer sources first: a Wikipedia article replaces the bundled preset sitting on the same spot
    const cand = wiki.concat(osm, seed);
    for (const c of cand) {
      if (!c || typeof c.lat !== 'number') continue;
      const m = c.src === 'wiki' ? 150 : c.src === 'osm' ? 110 : 90;
      if (nearC(c.lat, c.lng, m)) continue;
      if (items.some(p => haversine(p.lat, p.lng, c.lat, c.lng) * 1000 < 75)) continue;
      // a richer live item already covers this preset spot (same landmark, slightly different coordinate)
      if (c.src === 'seed' && items.some(p => p.src !== 'seed' && haversine(p.lat, p.lng, c.lat, c.lng) * 1000 < 260)) continue;
      items.push(c);
    }
    // keep the open dynamic spot on the map even if the newer query is a narrower walk ring
    if (activeId && !SPOT_BY_ID[activeId] && DYN.has(activeId) && !items.some(i => i.id === activeId)) items.unshift(DYN.get(activeId));
    const keep = {};
    items.forEach(i => { keep[i.id] = true; finalizeDyn(i); });
    dynMarkers.forEach((mk, id) => {
      if (!keep[id]) { try { mk.remove(); } catch (e) { /* ignore */ } dynMarkers.delete(id); }
    });
    DYN.clear();
    items.forEach(i => {
      DYN.set(i.id, i);
      if (!dynMarkers.has(i.id)) createDynMarker(i);
      else syncDynMarker(i);
    });
    updateAttrib();
    try { updatePinVisibility(); } catch (e) { /* ignore */ }
    if (DYN.size > 0) setStatus('found', DYN.size);
    else if (!DIS.loading && !DIS.wikiLoading && DIS.state && DIS.state !== 'idle' && DIS.state !== 'zoom') setStatus('none', 0);
    if (lastContext.type === 'area') renderStrip();
    if (pendingDeepDyn && DYN.has(pendingDeepDyn)) { const id = pendingDeepDyn; pendingDeepDyn = null; openSpot(id, { fly: false }); }
  }
  function scheduleDiscovery(delay) {
    clearTimeout(DIS.timer);
    // v3.1: a quick drag cancels the previous in-flight discovery the moment the map stops
    if (DIS.ctrl) {
      try { DIS.ctrl.abort(); } catch (e) { /* ignore */ }
      DIS.ctrl = null;
      DIS.run++;
      DIS.wikiLoading = false; DIS.osmLoading = false; DIS.loading = false;
    }
    DIS.pending = true;
    DIS.timer = setTimeout(() => { DIS.pending = false; runDiscovery(); }, delay == null ? 200 : delay);
  }
  // v3.1: render the bundled presets the instant the map stops — before the 200 ms debounce and any network
  function previewSeeds() {
    if (!mapReady || !map) return;
    const z = map.getZoom();
    if (z < 5) return;
    const c = map.getCenter();
    const center = { lat: c.lat, lng: c.lng };
    const far = !DIS.center || haversine(DIS.center.lat, DIS.center.lng, center.lat, center.lng) > 2;
    if (far) { DIS.lastWiki = []; DIS.lastOsm = []; }
    DIS.center = center;
    DIS.lastSeed = buildSeedItems(center, z);
    DIS.loading = true; DIS.wikiLoading = true; DIS.state = 'loading';
    applyDynamic();
    if (DYN.size === 0) setStatus('loading');
  }
  function finishStatus(run) {
    if (run !== DIS.run) return;
    if (DYN.size > 0) { DIS.state = 'found'; setStatus('found', DYN.size); }
    else { DIS.state = 'none'; setStatus('none', 0); }
  }
  function osmBackfill(center, rad, kind, sig, run, cacheKey, t0) {
    return fetchOverpass(center, rad, kind, sig).then(list => {
      if (run !== DIS.run) return;
      DIS.lastOsm = list; DIS.osmOk = true; DIS.osmLoading = false;
      DIS.tOsm = Math.round(performance.now() - t0);
      cacheSet(cacheKey, list);
      applyDynamic();
      if (!DIS.wikiLoading) finishStatus(run);
    }).catch(err => {
      if (run !== DIS.run) return;
      DIS.osmOk = false; DIS.osmLoading = false;
      DIS.tOsm = Math.round(performance.now() - t0);
      if (!isAbortErr(err)) {
        const cooling = /cooling/.test(String((err && err.message) || ''));
        if (cooling) {
          if (!DIS.osmCoolLogged) { DIS.osmCoolLogged = 1; if (window.console) console.warn('[TapAngle osm]', 'all mirrors cooling — skipped'); }
        } else if (window.console) console.warn('[TapAngle osm]', err && err.message);
      }
      if (!DIS.wikiLoading && DYN.size === 0) finishStatus(run);
    });
  }
  async function runDiscovery() {
    if (!mapReady || !map) return;
    const z = map.getZoom();
    if (z < 5) {
      if (DIS.ctrl) { try { DIS.ctrl.abort(); } catch (e) { /* ignore */ } DIS.ctrl = null; }
      DIS.run++;
      DIS.loading = false; DIS.wikiLoading = false; DIS.osmLoading = false; DIS.state = 'zoom';
      DIS.lastWiki = []; DIS.lastOsm = []; DIS.lastSeed = [];
      clearDynAll();
      setStatus(z < 4.5 ? 'zoom' : 'idle');
      return;
    }
    if (DIS.ctrl) { try { DIS.ctrl.abort(); } catch (e) { /* ignore */ } }
    const ctrl = new AbortController();
    DIS.ctrl = ctrl;
    const sig = ctrl.signal;
    const run = ++DIS.run;
    const center = { lat: map.getCenter().lat, lng: map.getCenter().lng };
    DIS.center = center;
    // ---- phase 0 (sync, 0 ms network): bundled world presets
    DIS.lastSeed = buildSeedItems(center, z);
    DIS.tWiki = 0; DIS.tOsm = 0; DIS.startedAt = performance.now();
    if (z < 8) {
      // wide city/region view: presets only — zero network
      DIS.lastWiki = []; DIS.lastOsm = [];
      DIS.wikiOk = null; DIS.osmOk = null;
      DIS.wikiLoading = false; DIS.osmLoading = false; DIS.loading = false;
      DIS.t0 = 0;
      applyDynamic();
      if (DYN.size > 0) { DIS.state = 'found'; setStatus('found', DYN.size); }
      else { DIS.state = 'zoom'; setStatus('zoom'); }
      return;
    }
    let bounds = null;
    try { bounds = map.getBounds(); } catch (e) { bounds = null; }
    let halfM = 3000;
    if (bounds) {
      try {
        const ne = bounds.getNorthEast();
        halfM = haversine(center.lat, center.lng, Math.max(-85, Math.min(85, ne.lat)), ne.lng) * 1000;
      } catch (e) { halfM = 3000; }
    }
    if (!isFinite(halfM) || halfM <= 0) halfM = 3000;
    const kind = z >= 13 ? 'walk' : 'landmark';
    const wikiR = Math.round(Math.max(800, Math.min(10000, halfM)));
    const osmR = kind === 'walk' ? (z >= 16 ? 400 : z >= 14 ? 500 : 600) : Math.round(Math.max(2000, Math.min(5000, halfM)));
    const pts = [{ lat: center.lat, lng: center.lng }];
    if (kind === 'landmark' && halfM > 15000 && bounds) {
      try {
        const ne = bounds.getNorthEast();
        const dLat = (ne.lat - center.lat) * 0.6;
        const dLng = Math.max(-60, Math.min(60, (ne.lng - center.lng) * 0.6));
        pts.push({ lat: Math.max(-85, Math.min(85, center.lat + dLat)), lng: wrapLng(center.lng + dLng) });
        pts.push({ lat: Math.max(-85, Math.min(85, center.lat - dLat)), lng: wrapLng(center.lng - dLng) });
      } catch (e) { /* ignore */ }
    }
    const cdec = z >= 13 ? 3 : 2;
    const cell = center.lat.toFixed(cdec) + ',' + wrapLng(center.lng).toFixed(cdec);
    const kWiki = 'w|' + lang + '|' + cell + '|' + Math.round(wikiR / 500) + '|' + pts.length;
    const kOsm = 'o|' + lang + '|' + cell + '|' + kind + '|' + osmR;
    const cw = cacheGet(kWiki), co = cacheGet(kOsm);
    DIS.lastWiki = cw || [];
    DIS.lastOsm = co || [];
    DIS.wikiOk = cw ? true : null;
    DIS.osmOk = co ? true : null;
    DIS.wikiLoading = !cw;
    DIS.osmLoading = !co;
    DIS.loading = DIS.wikiLoading;
    DIS.state = DIS.wikiLoading ? 'loading' : 'found';
    const t0 = performance.now();
    if (cw && co) {
      DIS.loading = false; DIS.wikiLoading = false; DIS.osmLoading = false;
      applyDynamic();
      DIS.state = DYN.size ? 'found' : 'none';
      setStatus(DYN.size ? 'found' : 'none', DYN.size);
      return;
    }
    // whatever we already have (presets / cached wiki / cached OSM) renders before any network wait
    applyDynamic();
    if (DYN.size > 0) { DIS.state = 'found'; setStatus('found', DYN.size); }
    else if (DIS.wikiLoading || DIS.osmLoading) setStatus('loading');
    else setStatus('none', 0);
    if (!cw) {
      // phase 1 — Wikipedia / Wikimedia GeoSearch streams in first (typically 0.3–0.8 s)
      fetchWiki(center, wikiR, pts, z, sig).then(list => {
        if (run !== DIS.run) return;
        DIS.lastWiki = list; DIS.wikiOk = true;
        DIS.wikiLoading = false; DIS.loading = false;
        DIS.tWiki = Math.round(performance.now() - t0);
        DIS.t0 = DIS.tWiki;
        cacheSet(kWiki, list);
        applyDynamic();
        if (DYN.size > 0 || !DIS.osmLoading) finishStatus(run);
      }).catch(err => {
        if (run !== DIS.run) return;
        DIS.wikiOk = false; DIS.wikiLoading = false; DIS.loading = false;
        DIS.tWiki = Math.round(performance.now() - t0);
        DIS.t0 = DIS.tWiki;
        if (!isAbortErr(err) && window.console) console.warn('[TapAngle wiki]', err && err.message);
        if (!DIS.osmLoading || DYN.size > 0) finishStatus(run);
      });
    }
    if (!co) {
      // phase 2 — Overpass enriches in the background (max 4 s, failed mirrors rest 5 min); never awaited
      osmBackfill(center, osmR, kind, sig, run, kOsm, t0);
    }
  }

  // ============================================== v4: country representative pins (globe view)
  const FALLBACK_CC = {
    KR: '한국', JP: '일본', CN: '중국', TW: '대만', TH: '태국', VN: '베트남', SG: '싱가포르', ID: '인도네시아', MY: '말레이시아',
    IN: '인도', NP: '네팔', AE: '아랍에미리트', TR: '튀르키예', JO: '요르단', EG: '이집트', MA: '모로코', ZA: '남아프리카 공화국',
    KE: '케냐', GR: '그리스', IT: '이탈리아', ES: '스페인', FR: '프랑스', GB: '영국', DE: '독일', CH: '스위스', NO: '노르웨이',
    IS: '아이슬란드', RU: '러시아', PT: '포르투갈', NL: '네덜란드', US: '미국', CA: '캐나다', MX: '멕시코', BR: '브라질', PE: '페루', AU: '호주', NZ: '뉴질랜드'
  };
  function countryLabel(cc) {
    try {
      if (typeof Intl !== 'undefined' && Intl.DisplayNames) {
        const n = new Intl.DisplayNames([lang], { type: 'region' }).of(cc);
        if (n && n !== cc && n.length <= 22) return n;
      }
    } catch (e) { /* ignore */ }
    return FALLBACK_CC[cc] || cc;
  }
  function buildCountrySpots() {
    COUNTRY.forEach(c => {
      const sp = buildCountrySpotV5(curatedToV5(c));
      CSPOT.set(sp.id, sp);
      if (!cpinMarkers.has(sp.id) && map) createCountryMarkerV5(curatedToV5(c), sp);
    });
    if (!V5D.call.length) V5D.call = COUNTRY.map(curatedToV5);
  }
  function syncCountryLang() {
    const list = V5D.call.length ? V5D.call : COUNTRY.map(curatedToV5);
    list.forEach(c => {
      const sp = CSPOT.get('c:' + c.cc); if (!sp) return;
      sp.name = (lang === 'ko' && c.name_ko) ? c.name_ko : c.name;
      sp.countryName = countryLabel(c.cc);
      const mk = cpinMarkers.get(sp.id); if (!mk) return;
      const el = mk.getElement();
      const lab = el.querySelector('.cpin-cc'); if (lab) lab.textContent = sp.countryName;
      const al = (c.flag ? c.flag + ' ' : '') + sp.countryName + ' · ' + sp.name;
      el.setAttribute('aria-label', al); el.title = al;
    });
  }
  function createCountryMarkers() {
    if (!map) return;
    const list = V5D.call.length ? V5D.call : COUNTRY.map(curatedToV5);
    list.forEach(c => { const sp = CSPOT.get('c:' + c.cc); if (sp) createCountryMarkerV5(c, sp); });
  }

  // -------------------------------------------------------------------- map
  const SAT = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const SKY = {
    'sky-color': '#030916', 'horizon-color': '#3f7fd9', 'fog-color': '#03060d',
    'sky-horizon-blend': 0.45, 'horizon-fog-blend': 0.4, 'fog-ground-blend': 0.92, 'atmosphere-blend': 1.0
  };
  // dark vector basemap (OpenFreeMap, free, no API key) — crisp at every zoom, no imagery seams
  const DARK_STYLE_URL = 'style-dark.json';
  // satellite fallback/toggle (Esri World Imagery)
  const SAT_STYLE = {
    version: 8,
    projection: { type: 'globe' },
    sky: SKY,
    sources: { sat: { type: 'raster', tiles: [SAT], tileSize: 256, maxzoom: 19, attribution: 'Esri, Maxar, Earthstar Geographics' } },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': 'rgba(0,0,0,0)' } },
      { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-brightness-max': 0.86, 'raster-saturation': -0.22, 'raster-contrast': 0.08, 'raster-fade-duration': 350 } }
    ]
  };
  let baseMode = 'sat';        // 'sat' (default, cinematic imagery) | 'dark' (clean vector)
  let darkStyleJson = null;

  const GLOBE_CENTER = [16, 12];   // v4: 12°N keeps the north-pole tile seam behind the horizon while Europe/Africa/Asia stay centred
  // v4: globe fills min(78% of height, 92% of width) and sits at the exact viewport centre (no padding)
  function globeDiam() {
    const w = window.innerWidth, h = window.innerHeight;
    const portraitTablet = w >= 600 && h > w;     // 768×1024 등 세로 태블릿은 폭을 조금 더 쓴다
    return Math.min(GLOBE_D.h * h, (portraitTablet ? 0.92 : GLOBE_D.w) * w);
  }
  function globeZoom() {
    const D = globeDiam();
    const z = 1.5 + Math.log2(Math.max(120, D) / GLOBE_K);
    return Math.max(1.0, Math.min(3.6, z));
  }
  function zeroPad() { try { map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); } catch (e) { /* ignore */ } }
  function updateSpinBtn() {
    const b = $('#btnSpin');
    if (!b) return;
    b.classList.toggle('is-on', !!spinning);
    b.setAttribute('aria-pressed', spinning ? 'true' : 'false');
    b.title = U('spin') || 'Auto rotate';
    b.setAttribute('aria-label', U('spin') || 'Auto rotate');
  }
  function initMap() {
    map = new maplibregl.Map({
      container: 'map',
      style: SAT_STYLE,
      center: GLOBE_CENTER,
      zoom: globeZoom(),
      pitch: 0,
      bearing: 0,
      minZoom: 0.8,
      maxZoom: 18,
      maxPitch: 68,
      attributionControl: false,
      fadeDuration: 150,
      dragRotate: true,
      touchPitch: true,
      renderWorldCopies: true
    });
    window.__tapangle = {
      map: map, spots: SPOTS, openSpot: openSpot, closeSpot: closeSpot, setLang: setLang,
      goToUser: goToUser, goToWorld: goToWorld, refreshPins: updatePinVisibility,
      goArea: goArea, discoverNow: runDiscovery,
      countryPins: () => Array.from(document.querySelectorAll('.cpin')).map(e => ({
        id: e.dataset.id, cc: e.dataset.cc, tier: e.dataset.tier || '1', shown: !e.classList.contains('cpin-hidden'),
        label: (e.querySelector('.cpin-cc') || {}).textContent || '',
        flag: (e.querySelector('.cpin-flag') || {}).getAttribute ? e.querySelector('.cpin-flag').getAttribute('alt') : '',
        ox: parseFloat(e.style.getPropertyValue('--cx')) || 0, oy: parseFloat(e.style.getPropertyValue('--cy')) || 0
      })),
      stopSpin: () => { stopSpin(); wantSpin = false; updateSpinBtn(); },
      startSpin: () => { wantSpin = true; startSpin(); updateSpinBtn(); },
      getDyn: () => dynList().map(d => ({
        id: d.id, src: d.src, name: d.name, lat: d.lat, lng: d.lng, thumb: d.thumb || null, desc: d.desc || '',
        time: d.time, clock: d.clock, az: Math.round(d.az || 0), kind: d.kind, cat: d.cat, link: d.link, score: Math.round(d.score || 0)
      })),
      dynStats: () => {
        const all = [...document.querySelectorAll('.dpin')];
        const shown = all.filter(e => !e.classList.contains('dpin-hidden'));
        const imgs = [...document.querySelectorAll('.dpin img')];
        const sp = document.querySelector('#statusPill');
        return {
          runId: DIS.run, scheduled: !!DIS.pending, total: DYN.size, shown: shown.length, photoShown: shown.filter(e => e.classList.contains('dpin-photo')).length,
          imgTotal: imgs.length, imgLoaded: imgs.filter(i => i.naturalWidth > 0).length,
          wiki: (DIS.lastWiki || []).length, osm: (DIS.lastOsm || []).length, seed: (DIS.lastSeed || []).length,
          loading: !!DIS.loading, state: DIS.state, wikiOk: DIS.wikiOk, osmOk: DIS.osmOk, tookMs: DIS.t0 || 0,
          wikiLoading: !!DIS.wikiLoading, osmLoading: !!DIS.osmLoading, wikiMs: DIS.tWiki || 0, osmMs: DIS.tOsm || 0,
          status: sp ? sp.textContent : '', statusHidden: sp ? sp.hidden : true
        };
      },
      sunAt: (lat, lng) => {
        const s = sunTimesAt(lat, lng);
        if (!s.valid) return { valid: false };
        return {
          valid: true, sunrise: fmtClock(s.t.sunrise, lng), sunset: fmtClock(s.t.sunset, lng),
          golden: [fmtClock(s.t.goldenHour, lng), fmtClock(s.t.sunset, lng)],
          blue: [fmtClock(s.t.sunset, lng), fmtClock(s.t.dusk, lng)],
          srAz: Math.round(s.srAz), ssAz: Math.round(s.ssAz), nowAz: Math.round(s.nowAz)
        };
      },
      v5: () => {
        const L = V5D.lod;
        const cps = [...document.querySelectorAll('.cpin')];
        const shown = cps.filter(e => !e.classList.contains('cpin-hidden'));
        const m = map;
        return {
          level: lvlNow, countries: V5D.cbycc.size, callSize: V5D.call.length,
          pins: cps.length, pinsShown: shown.length,
          tiers: { t1: cps.filter(e => e.dataset.tier === '1').length, t2: cps.filter(e => e.dataset.tier === '2').length, t3: cps.filter(e => e.dataset.tier === '3').length },
          pinsImages: [...document.querySelectorAll('.cpin-frame img:first-child, .cpin-flagpic, .cpin-flag')].filter(i => i.complete && i.naturalWidth > 0).length,
          pinImgsTotal: document.querySelectorAll('.cpin-frame img:first-child, .cpin-flagpic, .cpin-flag').length,
          photoPins: document.querySelectorAll('.cpin-frame > img:first-child').length,
          photosLoaded: [...document.querySelectorAll('.cpin-frame > img:first-child')].filter(i => i.complete && i.naturalWidth > 0).length,
          flagOnlyPins: cps.filter(e => !e.querySelector('.cpin-frame > img:first-child')).length,
          flagBadges: document.querySelectorAll('.cpin .cpin-flag').length,
          lodTotal: L.items.length, lodShown: L.shown, lodLoading: !!L.loading, lodMarkers: L.markers.size,
          l2: V5D.l2Stats || null, l2CC: V5D.l2CC || null,
          lodByCC: (() => { const m = {}; L.items.forEach(x => { if (!x.cc) return; const mk = L.markers.get(x.id); if (mk && !mk.getElement().classList.contains('dpin-hidden')) m[x.cc] = (m[x.cc] || 0) + 1; }); return m; })(),
          lodAllocByCC: (() => { const m = {}; L.items.forEach(x => { if (!x.cc) return; m[x.cc] = (m[x.cc] || 0) + 1; }); return m; })(),
          badgeText: (document.querySelector('#lvlBadge') || {}).textContent || '',
          lodItems: L.items.slice(0, 90).map(x => ({ id: x.id, name: x.name, level: x.level, distM: x.distM != null ? Math.round(x.distM) : null, thumb: !!x.thumb, photo: !!x.photo, cc: x.cc || null, lat: x.lat, lng: x.lng, desc: (x.desc || '').slice(0, 40), link: x.link || '', credit: x.credit || '', kind: x.kind })),
          borders: (() => { try { return !!m.getSource('v5-borders'); } catch (e) { return false; } })(),
          borderLayers: (() => { try { return ['v5-border-line', 'v5-border-hl', 'v5-country-fill'].map(id => !!m.getLayer(id)); } catch (e) { return []; } })(),
          bordersData: V5D.borderDataKey, hl: V5D.hoverCC || activeCC(),
          tilesLoaded: V5D.tileCache.size, citiesLoaded: V5D.cityCache.size,
          atmo: { ok: atmoState.ok, cx: Math.round(atmoState.cx), cy: Math.round(atmoState.cy), r: Math.round(atmoState.r) },
          atmoVars: (() => { const cs = getComputedStyle(document.documentElement); return [cs.getPropertyValue('--globe-d').trim(), cs.getPropertyValue('--globe-cx').trim(), cs.getPropertyValue('--globe-cy').trim()]; })(),
          worldView: document.body.classList.contains('world-view'), noFit: document.body.classList.contains('atmo-nofit'), zoomLabels: document.body.classList.contains('cpin-zoomlabels'),
          lastLayoutMs: V5D.lastLayoutMs || null
        };
      }
    };
    map.on('load', onMapLoad);
    // v5: keep the atmosphere ring glued to the rendered globe disc on every frame; lock pitch in globe view
    map.on('render', () => { if (mapReady && map.getZoom() < 4.6) { try { syncAtmo(); } catch (e) { /* ignore */ } } });
    map.on('style.load', () => { try { addBorderLayers(); } catch (e) { /* ignore */ } });
    map.on('move', () => { if (mapReady && map.getZoom() < 4.5 && map.getPitch() > 0.01) { try { map.setPitch(0); } catch (e) { /* ignore */ } } });
    map.on('mousemove', hoverCountryAt);
    map.getCanvas().addEventListener('mouseleave', () => { try { setHoverCC(null); } catch (e) { /* ignore */ } });
    map.on('move', updatePinVisibility);
    // v4: MapLibre blends mercator↔globe over a projection transition — re-run the country layout when it settles
    map.on('projectiontransition', () => { try { updatePinVisibility(true); } catch (e) { /* ignore */ } });
    map.on('idle', () => { try { if (mapReady) updatePinVisibility(true); if (mapReady && lvlNow === 2) updateLevelBadge(2); } catch (e) { /* ignore */ } });
    map.on('movestart', () => {
      // v3.1: the moment the map starts moving again, drop the previous area's in-flight discovery
      if (DIS.ctrl) { try { DIS.ctrl.abort(); } catch (e) { /* ignore */ } DIS.ctrl = null; DIS.run++; }
    });
    map.on('moveend', onMoveEnd);
    map.on('click', () => { if (activeId) closeSpot(); });
    map.on('error', e => { if (window.console) console.warn('[TapAngle map]', e && e.error ? e.error.message : e); });

    ['pointerdown', 'wheel', 'touchstart'].forEach(ev => {
      map.getCanvas().addEventListener(ev, () => {
        lastCanvasGesture = performance.now();
        if (spinning) { stopSpin(); wantSpin = false; updateSpinBtn(); }
        if (!introDone && !geoResolved) { skipIntro(); }
      }, { passive: true });
    });
    map.on('dragstart', () => { if (spinning) { stopSpin(); wantSpin = false; updateSpinBtn(); } });
    window.addEventListener('resize', () => { if (map) { map.resize(); updatePinVisibility(true); } });
  }

  function onMapLoad() {
    mapReady = true;
    createMarkers();
    createCountryMarkers();
    updatePinVisibility(true);
    runIntro();
    loadDarkStyle();
  }
  function loadDarkStyle() {
    fetch(DARK_STYLE_URL, { cache: 'force-cache' })
      .then(r => r.json())
      .then(st => { darkStyleJson = st; })
      .catch(err => { if (window.console) console.warn('[TapAngle] dark style unavailable, keeping satellite', err && err.message); });
  }
  function applyBaseStyle() {
    if (!map) return;
    const st = baseMode === 'sat' ? SAT_STYLE : (darkStyleJson || SAT_STYLE);
    if (baseMode === 'dark' && !darkStyleJson) return;
    map.setStyle(st, { diff: baseMode === 'sat' ? false : true });
    map.once('styledata', () => { try { addBorderLayers(); } catch (e) { /* ignore */ } updatePinVisibility(); });
  }
  function toggleBase() {
    baseMode = baseMode === 'dark' ? 'sat' : 'dark';
    document.documentElement.setAttribute('data-base', baseMode);
    if (baseMode === 'dark' && !darkStyleJson) {
      // style JSON still loading — switch as soon as it arrives
      fetch(DARK_STYLE_URL).then(r => r.json()).then(st => { darkStyleJson = st; applyBaseStyle(); }).catch(() => {});
    } else {
      applyBaseStyle();
    }
    const b = $('#btnBase');
    if (b) {
      b.classList.toggle('is-on', baseMode === 'dark');
      b.title = baseMode === 'dark' ? 'Satellite' : 'Minimal map';
      b.setAttribute('aria-label', b.title);
    }
  }

  function createMarkers() {
    SPOTS.forEach(s => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'pin';
      el.dataset.id = s.id;
      el.innerHTML =
        '<span class="pin-inner">' +
          '<span class="pin-frame"><img src="' + s.thumb + '" alt="" width="420" height="420" decoding="async"></span>' +
          '<span class="pin-label">' + esc(s.i18n[lang].n) + '</span>' +
        '</span>' +
        (s.sponsor ? '<span class="pin-sponsor-dot" aria-hidden="true">★</span>' : '');
      el.addEventListener('click', e => { e.stopPropagation(); openSpot(s.id, { fly: true }); });
      const m = new maplibregl.Marker({ element: el, anchor: 'center', offset: [0, -6] })
        .setLngLat([s.lng, s.lat]).addTo(map);
      markers.set(s.id, m);
    });
  }

  function updatePinVisibility(force) {
    if (!mapReady) return;
    const nowMs = performance.now();
    if (spinning && force !== true && nowMs - lastVisAt < 110) return;   // light throttled refresh while auto-spinning
    lastVisAt = nowMs;
    const z = map.getZoom();
    const world = z < 4.5;                   // v5: globe (L1 · country representatives) below z4.5
    document.body.classList.toggle('world-view', world);
    const showAll = !world && z >= 4.6;
    // v5: pyramid level badge + lazy data loading
    try {
      const lv = levelFor(z);
      if (lv !== lvlNow) { lvlNow = lv; updateLevelBadge(lv); scheduleLod(0); }
      if (z >= 4.4) ensureV5Mid();
      if (z >= 4.2 && !V5D.borders50) loadBorders50();
      if (z < 4.2 && V5D.borderDataKey === '50' && V5D.borders) refreshBorderSource();
    } catch (e) { /* ignore */ }
    const c = map.getCenter();
    const w = window.innerWidth, h = window.innerHeight;
    if (world) { try { syncAtmo(); } catch (e) { /* ignore */ } }
    let ps = 0.86;
    if (z >= 14) ps = 0.92;
    else if (z >= 10) ps = 0.82;
    else if (z >= 7) ps = 0.76;
    else if (z >= 4.5) ps = 0.8;
    else ps = 0.9;
    document.documentElement.style.setProperty('--ps', ps.toFixed(3));
    const useOcclusion = z < 5.2 && map.transform && typeof map.transform.isLocationOccluded === 'function';
    // how far (in degrees) the current view reaches — used to drop far-side / world-copy pins
    let viewCap = 90;
    if (z >= 4) {
      let m = 0;
      try {
        const b = map.getBounds();
        [b.getNorthWest(), b.getSouthEast(), b.getNorthEast(), b.getSouthWest()].forEach(p => {
          if (p && isFinite(p.lat) && isFinite(p.lng)) m = Math.max(m, angularDeg(c.lat, c.lng, p.lat, p.lng));
        });
      } catch (e) { /* ignore */ }
      if (!m) m = 90 / Math.pow(2, Math.max(0, z - 4));
      viewCap = Math.min(90, m * 1.25 + 1.5);
    }
    const cand = [];
    const sepNeeded = z < 2.6 ? 24 : z < 3.4 ? 14 : 0;
    const chosen = [];
    markers.forEach((m, id) => {
      const s = SPOT_BY_ID[id];
      let show = world ? false : (showAll || s.featured);
      const ll = new maplibregl.LngLat(s.lng, s.lat);
      if (show) {
        if (useOcclusion && map.transform.isLocationOccluded(ll) && id !== activeId) show = false;
        else {
          const p = map.project([s.lng, s.lat]);
          if (z < 4) {
            const padX = Math.round(92 * ps) / 2 + 8, padY = Math.round(92 * ps) / 2 + 6;
            if (p.x < padX || p.x > w - padX || p.y < padY || p.y > h - padY - 40) show = false;
          } else if (p.x < -130 || p.x > w + 130 || p.y < -130 || p.y > h + 130) {
            show = false;
          }
          if (show && angularDeg(c.lat, c.lng, s.lat, s.lng) > viewCap) show = false;
        }
      }
      if (show && sepNeeded && id !== activeId) {
        if (chosen.some(o => angularDeg(o.lat, o.lng, s.lat, s.lng) < sepNeeded)) show = false;
        else chosen.push(s);
      }
      if (activeId === id) show = true;
      cand.push({ id: id, s: s, show: show, p: map.project([s.lng, s.lat]) });
    });
    // screen-space declutter: keep the airy look instead of stacking photo frames
    const size = Math.round(92 * ps) + 4;
    const boxW = size + 30;
    const boxH = size + 36;
    const placed = [];
    const hiddenNear = {};
    const clusters = {};
    cand.sort((a, b) => (b.id === activeId ? 1 : 0) - (a.id === activeId ? 1 : 0) || (b.s.sponsor ? 1 : 0) - (a.s.sponsor ? 1 : 0) || (b.s.featured ? 1 : 0) - (a.s.featured ? 1 : 0));
    cand.forEach(item => {
      let show = item.show;
      if (show) {
        const r = { x1: item.p.x - boxW / 2, x2: item.p.x + boxW / 2, y1: item.p.y - size / 2, y2: item.p.y + boxH / 2 };
        for (const q of placed) {
          if (r.x1 < q.x2 - 4 && r.x2 > q.x1 + 4 && r.y1 < q.y2 - 4 && r.y2 > q.y1 + 4) { show = false; break; }
        }
        if (show) placed.push({ id: item.id, x: item.p.x, y: item.p.y, r: r });
      }
      if (!show) hiddenNear[item.id] = item.p;
      markers.get(item.id).getElement().classList.toggle('pin-hidden', !show);
    });
    // "+N" hint on a pin that absorbed nearby hidden spots
    Object.keys(hiddenNear).forEach(hid => {
      let best = null, bestD = 1e9;
      placed.forEach(pl => {
        const d = Math.hypot(pl.x - hiddenNear[hid].x, pl.y - hiddenNear[hid].y);
        if (d < bestD) { bestD = d; best = pl; }
      });
      if (best && bestD < boxW * 1.25) clusters[best.id] = (clusters[best.id] || 0) + 1;
    });
    // ---- v4: country representative pins on the globe — one per country, fanned out when close, never '+N' hidden
    if (world && cpinMarkers.size) { try { layoutCountryPinsV5(w, h); } catch (e) { /* ignore */ } }
    else if (!world && cpinMarkers.size) cpinMarkers.forEach(mk => mk.getElement().classList.add('cpin-hidden'));
    // ---- v3: dynamic pins (Wikimedia / OSM) — intent filter, declutter, cap
    const dynOn = z >= 5 && DYN.size > 0;
    const ds = z >= 15 ? 50 : z >= 13 ? 42 : 36;
    document.documentElement.style.setProperty('--dpsz', ds + 'px');
    document.body.classList.toggle('dyn-compact', z < 15);
    if (dynOn) {
      const dynSorted = dynList().sort((a, b) => dynRank(b, z) - dynRank(a, z));
      const dPlaced = [];
      const dCap = z >= 15 ? 14 : z >= 13 ? 16 : 12;
      let dShown = 0;
      for (const d of dynSorted) {
        let show = true;
        const p = map.project([d.lng, d.lat]);
        if (p.x < -40 || p.x > w + 40 || p.y < 28 || p.y > h + 40) show = false;
        if (show && activeIntent && !dynMatchesIntent(d)) show = false;
        if (show && d.id !== activeId && dShown >= dCap) show = false;
        if (show) {
          const bw = z < 15 ? ds + 8 : ds + 26, bh = z < 15 ? ds + 8 : ds + 30;
          const r = { x1: p.x - bw / 2, x2: p.x + bw / 2, y1: p.y - ds / 2 - 4, y2: p.y + bh - ds / 2 };
          for (const q of placed) { if (r.x1 < q.r.x2 + 2 && r.x2 > q.r.x1 - 2 && r.y1 < q.r.y2 + 2 && r.y2 > q.r.y1 - 2) { show = false; break; } }
          if (show) {
            for (const q of dPlaced) { if (r.x1 < q.x2 + 2 && r.x2 > q.x1 - 2 && r.y1 < q.y2 + 2 && r.y2 > q.y1 - 2) { show = false; break; } }
          }
          if (show) { dPlaced.push(r); dShown++; }
        }
        if (d.id === activeId) show = true;
        const mk = dynMarkers.get(d.id);
        if (mk) mk.getElement().classList.toggle('dpin-hidden', !show);
      }
    } else {
      dynMarkers.forEach(mk => mk.getElement().classList.add('dpin-hidden'));
    }
    // ---- v5: LOD pins (L2–L5) — photo pins when a CC thumb exists, clean category badge otherwise
    try { applyLodVisibility(w, h, z, placed); } catch (err) { if (window.console) console.warn('[TapAngle lod-vis]', err && err.message); }
    // hide the 'you' dot when a spot pin sits right on top of it
    if (userMarker && userLoc) {
      const up = map.project([userLoc.lng, userLoc.lat]);
      const overlapping = placed.some(pl => Math.hypot(pl.x - up.x, pl.y - up.y) < Math.round(92 * ps) * 0.75);
      userMarker.getElement().classList.toggle('me-hidden', overlapping);
    }
    markers.forEach((mk, id) => {
      const el = mk.getElement();
      const badge = el.querySelector('.pin-cluster');
      const n = clusters[id] || 0;
      if (!badge && n > 0) {
        const b = document.createElement('span');
        b.className = 'pin-cluster';
        b.setAttribute('aria-hidden', 'true');
        b.textContent = n > 9 ? '+9' : '+' + n;
        const inner = el.querySelector('.pin-frame');
        if (inner) inner.appendChild(b);
      } else if (badge) {
        if (n > 0) { badge.textContent = n > 9 ? '+9' : '+' + n; badge.hidden = false; }
        else badge.hidden = true;
      }
    });
  }

  // ------------------------------------------------------------- spin / intro
  const SPIN_OFF = (() => {
    try {
      const q = new URLSearchParams(location.search).get('spin');
      if (q === '0') return true;
      return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) { return false; }
  })();
  function startSpin() {
    if (spinning || !map || SPIN_OFF) return;
    spinning = true;
    updateSpinBtn();
    let last = performance.now();
    const step = now => {
      if (!spinning) return;
      const dt = Math.min(64, now - last) / 16.7;
      last = now;
      const c = map.getCenter();
      let lon = c.lng + 0.055 * dt;          // v4: slow, calm idle rotation (~3.3°/s · ~110 s per turn)
      if (lon > 180) lon -= 360;
      map.setCenter([lon, c.lat]);
      spinRAF = requestAnimationFrame(step);
    };
    spinRAF = requestAnimationFrame(step);
  }
  function stopSpin() {
    spinning = false;
    cancelAnimationFrame(spinRAF);
    updateSpinBtn();
  }
  function onMoveEnd() {
    // v5.1: 면적 비율 배지 — 이동이 끝나고 타일이 자리 잡은 뒤 중심 국가로 다시 갱신
    setTimeout(() => { try { if (map && levelFor(map.getZoom()) === 2) updateLevelBadge(2); } catch (e) { /* ignore */ } }, 420);
    // v4: after the mercator→globe blend finishes, re-check the front-hemisphere country pins once more
    if (map && map.getZoom() < 5) {
      setTimeout(() => { try { if (map && map.getZoom() < 5) updatePinVisibility(true); } catch (e) { /* ignore */ } }, 350);
      setTimeout(() => { try { if (map && map.getZoom() < 5) updatePinVisibility(true); } catch (e) { /* ignore */ } }, 950);
    }
    // v4: keep the globe view inside the latitude range where MapLibre's globe projection stays a clean sphere
    try {
      if (map && map.getZoom() < 5 && Math.abs(map.getCenter().lat) > GLOBE_MAX_LAT) {
        const c = map.getCenter();
        map.easeTo({ center: [c.lng, Math.sign(c.lat) * GLOBE_MAX_LAT], zoom: map.getZoom(), duration: 550, essential: true });
      }
    } catch (e) { /* ignore */ }
    try { previewSeeds(); } catch (err) { if (window.console) console.error('preview', err && err.message); }
    try { updatePinVisibility(); } catch (err) { if (window.console) console.error('pinUpdate', err && err.message); }
    try { scheduleLod(140); } catch (e) { /* ignore */ }
    // user-driven move (drag / wheel / pinch) → the bottom strip follows this area
    try {
      if (performance.now() - lastCanvasGesture < 4500 && !activeId && map.getZoom() >= 8) {
        lastContext = { type: 'area' };
        renderStrip();
      }
    } catch (e) { /* ignore */ }
    scheduleDiscovery(200);
    if (wantSpin && !activeId && lastContext.type === 'world') startSpin();
  }
  function hideIntro() {
    document.body.classList.remove('intro-active');
    const el = $('#intro');
    el.classList.add('hide');
    setTimeout(() => { el.style.display = 'none'; }, 800);
  }
  function skipIntro() {
    if (introDone) return;
    introDone = true; introSeq++;
    stopSpin(); hideIntro();
    lastContext = { type: 'world' };
    activeIntent = null; renderIntentBar();
    wantSpin = true;
    renderStrip();
    startSpin();
  }
  async function locateAndGo() {
    if (userLoc) { goToUser(userLoc, false); return; }
    try {
      const pos = await getUserLocation(8000);
      goToUser(pos, false);
    } catch (err) {
      activeIntent = null; renderIntentBar();
      toast(U('geoDenied'));
    }
  }
  function getUserLocation(timeout) {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) { reject(new Error('unsupported')); return; }
      navigator.geolocation.getCurrentPosition(
        p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }),
        err => reject(err),
        { enableHighAccuracy: false, timeout: timeout || 6000, maximumAge: 300000 }
      );
    });
  }
  function runIntro() {
    const dll = readDeepLL();
    if (dll) {
      introDone = true; hideIntro(); stopSpin(); wantSpin = false;
      lastContext = { type: 'area' };
      map.jumpTo({ center: [dll.lng, dll.lat], zoom: dll.z, pitch: 0, bearing: 0 });
      renderStrip();
      scheduleDiscovery(200);
      if (pendingDeepDyn && CSPOT.has(pendingDeepDyn)) { const cid = pendingDeepDyn; pendingDeepDyn = null; openSpot(cid, { fly: false }); }
      return;
    }
    if (deepSpotId) {
      introDone = true; hideIntro();
      const s = SPOT_BY_ID[deepSpotId];
      lastContext = { type: 'city', city: s.city };
      map.jumpTo({ center: [s.lng, s.lat], zoom: Math.max(2.2, s.zoom - 4), pitch: 20, bearing: 0 });
      openSpot(deepSpotId, { fly: true });
      return;
    }
    const seq = ++introSeq;
    startSpin();
    const t0 = performance.now();
    geoResolved = false; geoResult = null;
    getUserLocation(6000).then(pos => {
      geoResult = pos; geoResolved = true;
      if (introDone && !geoUsed && !activeId) {
        // permission granted after the fallback flight began — still zoom to the user once
        geoUsed = true;
        goToUser(pos, false);
      }
    }).catch(() => { geoResolved = true; geoResult = null; });
    const tick = () => {
      if (seq !== introSeq || introDone) return;
      const el = performance.now() - t0;
      if ((geoResolved && el >= 1500) || el >= 3000) { finishIntro(); return; }
      setTimeout(tick, 100);
    };
    setTimeout(tick, 100);
  }
  function finishIntro() {
    if (introDone) return;
    introDone = true;
    stopSpin();
    hideIntro();
    if (geoResult) goToUser(geoResult, true);
    else goToDefaultRegion();
  }

  // ------------------------------------------------------------ navigation
  function flyToCity(cityId) {
    const c = D.cities[cityId];
    if (!c) return goToWorld();
    lastContext = { type: 'city', city: cityId };
    activeIntent = null; renderIntentBar();
    wantSpin = false; stopSpin();
    zeroPad();
    map.flyTo({
      center: [c.lng, c.lat], zoom: c.zoom, pitch: c.pitch == null ? 50 : c.pitch, bearing: c.bearing || 0,
      speed: 0.7, curve: 1.7, maxDuration: 3200, essential: true
    });
    renderStrip();
  }
  function goToWorld() {
    lastContext = { type: 'world' };
    activeIntent = null; renderIntentBar();
    wantSpin = !SPIN_OFF;
    if (activeId) closeSpot();
    zeroPad();
    map.flyTo({ center: GLOBE_CENTER, zoom: globeZoom(), pitch: 0, bearing: 0, speed: 0.9, curve: 1.42, maxDuration: 2200, essential: true });
    renderStrip();
    updateSpinBtn();
  }
  // v3: jump straight to any place on Earth — live discovery runs on moveend
  function goArea(lat, lng, zoom) {
    if (!mapReady || !map) return;
    introDone = true; introSeq++;
    stopSpin(); wantSpin = false;
    hideIntro();
    if (activeId) closeSpot();
    lastContext = { type: 'area' };
    activeIntent = null; renderIntentBar();
    zeroPad();
    map.jumpTo({ center: [lng, lat], zoom: zoom == null ? 15 : zoom, pitch: 0, bearing: 0 });
    renderStrip();
    scheduleDiscovery(200);
  }
  function pickDefaultCity() {
    let tz = '';
    try { tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || '').toLowerCase(); } catch (e) { /* ignore */ }
    if (tz) {
      const rules = [
        ['seoul', 'yeongdeok'], ['tokyo', 'tokyo'], ['shanghai', 'seoul'], ['hong_kong', 'seoul'], ['taipei', 'seoul'],
        ['singapore', 'bangkok'], ['kuala_lumpur', 'bangkok'], ['manila', 'bangkok'], ['bangkok', 'bangkok'], ['ho_chi_minh', 'bangkok'],
        ['saigon', 'bangkok'], ['jakarta', 'bangkok'], ['kolkata', 'bangkok'], ['calcutta', 'bangkok'], ['dhaka', 'bangkok'],
        ['kathmandu', 'bangkok'], ['london', 'london'], ['dublin', 'london'], ['lisbon', 'london'], ['paris', 'paris'], ['berlin', 'paris'],
        ['madrid', 'paris'], ['amsterdam', 'paris'], ['brussels', 'paris'], ['zurich', 'paris'], ['vienna', 'paris'], ['stockholm', 'paris'],
        ['oslo', 'paris'], ['copenhagen', 'paris'], ['warsaw', 'paris'], ['prague', 'paris'], ['rome', 'rome'], ['athens', 'rome'],
        ['istanbul', 'rome'], ['moscow', 'paris'], ['kyiv', 'paris'], ['new_york', 'newyork'], ['chicago', 'newyork'], ['denver', 'newyork'],
        ['los_angeles', 'newyork'], ['toronto', 'newyork'], ['vancouver', 'newyork'], ['mexico_city', 'newyork'], ['sao_paulo', 'newyork'],
        ['bogota', 'newyork'], ['lima', 'newyork'], ['buenos_aires', 'newyork']
      ];
      for (const [k, v] of rules) if (tz.indexOf(k) !== -1) return v;
      if (tz.indexOf('australia') === 0 || tz.indexOf('pacific') === 0) return 'bangkok';
      if (tz.indexOf('africa') === 0) return 'london';
    }
    const byLang = { ko: 'yeongdeok', ja: 'tokyo', zh: 'seoul', th: 'bangkok', vi: 'bangkok', id: 'bangkok', hi: 'bangkok', fr: 'paris', de: 'paris', es: 'newyork', pt: 'london', it: 'rome', ru: 'paris', tr: 'rome', ar: 'paris', en: 'london' };
    return byLang[lang] || 'yeongdeok';
  }
  function goToDefaultRegion() {
    const city = pickDefaultCity();
    if (city) flyToCity(city); else goToWorld();
  }

  function placeUserMarker(coords) {
    if (!userMarker) {
      const el = document.createElement('div');
      el.className = 'me-dot-wrap';
      el.innerHTML = '<div class="me-dot"></div><div class="me-label"></div>';
      userMarker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([coords.lng, coords.lat]).addTo(map);
    } else {
      userMarker.setLngLat([coords.lng, coords.lat]);
    }
    const l = userMarker.getElement().querySelector('.me-label');
    if (l) l.textContent = U('you');
  }
  function goToUser(coords, fromIntro) {
    if (!mapReady) return;
    geoUsed = true;
    userLoc = coords;
    stopSpin(); wantSpin = false;
    if (activeId) closeSpot();
    zeroPad();
    placeUserMarker(coords);
    const sorted = SPOTS.map(s => ({ s, d: haversine(coords.lat, coords.lng, s.lat, s.lng) })).sort((a, b) => a.d - b.d);
    const nearCut = sorted.filter(x => x.d <= 400).slice(0, 5);
    lastContext = { type: 'near', items: nearCut.length ? nearCut : sorted.slice(0, 1) };
    activeIntent = 'near'; renderIntentBar();
    renderStrip();
    const cc = countryAt(coords.lat, coords.lng);
    if (cc) maybeSuggestLang(cc);
    // fly into the closest photo spot so the first screen already shows a best shot near me
    const near = sorted[0];
    const d = near.d;
    if (d <= 120) {
      const z = Math.max(12.6, Math.min(near.s.zoom, 14.6));
      map.flyTo({ center: [near.s.lng, near.s.lat], zoom: z, pitch: 56, bearing: normBearing(near.s.az), speed: 0.85, curve: 1.6, maxDuration: 2800, essential: true });
    } else {
      // v3: away from the 17 curated spots → land on the user and let live discovery fill the map
      lastContext = { type: 'area' };
      renderStrip();
      map.flyTo({ center: [coords.lng, coords.lat], zoom: 14.2, pitch: 45, bearing: 0, speed: 0.85, curve: 1.6, maxDuration: 2800, essential: true });
    }
  }

  // --------------------------------------------------------------- strip UI
  function cardEl(spot, distKm) {
    const b = document.createElement('button');
    b.type = 'button';
    if (spot.src) {
      // v3 dynamic card (Wikimedia / OpenStreetMap)
      b.className = 'spot-card spot-card-dyn';
      const credit = spot.src === 'wiki' ? 'Wikimedia CC' : spot.src === 'seed' ? 'TapAngle Pick' : 'OSM';
      b.innerHTML =
        (spot.thumb ? '<img loading="lazy" decoding="async" src="' + esc(spot.thumb) + '" alt="">' : '<span class="sc-ph" aria-hidden="true">' + esc(spot.emoji || '📸') + '</span>') +
        '<span class="sc-grad"></span>' +
        '<span class="sc-credit' + (spot.src === 'wiki' ? ' is-photo' : '') + '">' + esc(credit) + '</span>' +
        (distKm != null ? '<span class="sc-dist">' + esc(fmtDist(distKm)) + '</span>' : '') +
        '<span class="sc-name">' + esc(spot.name || '') + '</span>' +
        '<span class="sc-time">' + D.timeIcon[spot.time] + ' ' + esc(D.timeNames[spot.time][lang]) + '</span>';
      b.addEventListener('click', () => openSpot(spot.id, { fly: true }));
      return b;
    }
    b.className = 'spot-card';
    const L = spot.i18n[lang];
    const credit = spot.credit === 'photo' ? U('photo') : U('ai');
    b.innerHTML =
      '<img loading="lazy" decoding="async" src="' + spot.thumb + '" alt="">' +
      '<span class="sc-grad"></span>' +
      '<span class="sc-credit' + (spot.credit === 'photo' ? ' is-photo' : '') + '">' + esc(credit) + '</span>' +
      (distKm != null ? '<span class="sc-dist">' + esc(fmtDist(distKm)) + '</span>' : '') +
      '<span class="sc-name">' + esc(L.n) + '</span>' +
      '<span class="sc-time">' + D.timeIcon[spot.time] + ' ' + esc(D.timeNames[spot.time][lang]) + '</span>';
    b.addEventListener('click', () => openSpot(spot.id, { fly: true }));
    return b;
  }
  // v3: what to show in the strip for the area currently on screen
  function areaItems() {
    const out = [];
    let bounds = null;
    try { bounds = map.getBounds(); } catch (e) { bounds = null; }
    const inB = s => { if (!bounds) return true; try { return bounds.contains([s.lng, s.lat]); } catch (e) { return true; } };
    const dyns = dynList().filter(d => inB(d) && (!activeIntent || dynMatchesIntent(d)));
    dyns.sort((a, b) => dynRank(b, map.getZoom()) - dynRank(a, map.getZoom()));
    dyns.slice(0, 10).forEach(d => out.push({ s: d }));
    let cur = SPOTS.filter(s => inB(s));
    if (activeIntent === 'light') cur = cur.filter(s => s.time === 'sunrise' || s.time === 'sunset' || s.time === 'golden');
    else if (activeIntent === 'night') cur = cur.filter(s => s.time === 'night' || s.time === 'blue');
    else if (activeIntent === 'now') cur = cur.filter(s => circDist(clockHours(s.clock), localHourAt(s.lng)) <= 2.5);
    cur.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    cur.slice(0, 8).forEach(s => out.push({ s: s }));
    return out;
  }
  function renderStrip() {
    const strip = $('#strip');
    if (!strip) return;
    const track = $('#stripTrack');
    const title = $('#stripTitle');
    track.innerHTML = '';
    let items = [];
    let titleText = U('topPicks');
    if (lastContext.type === 'city') {
      const citySpots = SPOTS.filter(s => s.city === lastContext.city);
      items = (citySpots.length >= 3 ? citySpots : SPOTS.filter(s => s.featured)).map(s => ({ s, d: null }));
      if (citySpots.length < 3) titleText = U('topPicks');
    } else if (lastContext.type === 'near') {
      items = lastContext.items.map(x => ({ s: x.s, d: x.d }));
      titleText = U('nearYou');
    } else if (lastContext.type === 'intent') {
      items = lastContext.ids.map(id => getSpot(id)).filter(Boolean).map(s => ({ s: s, d: userLoc ? haversine(userLoc.lat, userLoc.lng, s.lat, s.lng) : null }));
      const meta = INTENTS.find(i => i.id === lastContext.intent);
      titleText = meta ? U(meta.key) : U('topPicks');
    } else if (lastContext.type === 'area') {
      items = areaItems();
      titleText = U('areaTitle');
      if (!items.length) { items = SPOTS.filter(s => s.featured).map(s => ({ s, d: null })); titleText = U('topPicks'); }
    } else {
      items = SPOTS.filter(s => s.featured).map(s => ({ s, d: null }));
    }
    if (userLoc) {
      items = items.map(it => ({ s: it.s, d: haversine(userLoc.lat, userLoc.lng, it.s.lat, it.s.lng) }))
        .sort((a, b) => a.d - b.d);
    }
    title.textContent = titleText;
    items.forEach(it => track.appendChild(cardEl(it.s, it.d)));
    $('#dock').classList.toggle('hide', !!activeId);
  }

  // ------------------------------------------------------------- sheet (card)
  function sheetPadding() {
    const h = window.innerHeight, w = window.innerWidth;
    if (w <= 560) return { top: 64, bottom: Math.round(h * 0.5), left: 0, right: 0 };
    return { top: 64, bottom: Math.round(Math.min(h * 0.48, 370)), left: 0, right: 0 };
  }
  function renderSheet(id) {
    const s = getSpot(id);
    if (!s) return;
    if (s.src) { renderDynSheet(s); return; }
    $('#sheetDyn').hidden = true;
    $('#sheetDyn').innerHTML = '';
    $('#sheetSource').hidden = true;
    $('#sheetLens').style.display = '';
    $('#sheetPhoto').classList.remove('no-photo');
    const L = s.i18n[lang];
    const img = $('#sheetImg');
    if (img.getAttribute('src') !== s.photo) img.src = s.photo;
    img.alt = L.n;
    const credit = $('#sheetCredit');
    credit.textContent = s.credit === 'photo' ? U('photo') : U('ai');
    credit.classList.toggle('is-photo', s.credit === 'photo');
    $('#sheetName').textContent = L.n;
    $('#sheetTimePill').innerHTML = '<span>' + D.timeIcon[s.time] + ' ' + esc(D.timeNames[s.time][lang]) + '</span> <bdi>' + esc(s.clock) + '</bdi>';
    $('#sheetArrow').style.transform = 'rotate(' + s.az + 'deg)';
    const idx = Math.round(((s.az % 360) + 360) % 360 / 45) % 8;
    $('#sheetDir').textContent = D.dirs[lang][idx];
    const lensBox = $('#sheetLens');
    lensBox.innerHTML = '';
    ['0.5×', '1×', '3×'].forEach(l => {
      const sp = document.createElement('span');
      sp.className = 'lens' + (s.lens.indexOf(l) !== -1 ? ' on' : '');
      sp.textContent = l;
      lensBox.appendChild(sp);
    });
    const distEl = $('#sheetDist');
    if (userLoc) {
      distEl.hidden = false;
      distEl.textContent = '📍 ' + fmtDist(haversine(userLoc.lat, userLoc.lng, s.lat, s.lng));
    } else {
      distEl.hidden = true;
    }
    $('#sheetTip').textContent = L.t;
    $('#btnGoogle').href = 'https://www.google.com/maps/dir/?api=1&destination=' + s.lat + ',' + s.lng;
    const isKR = s.country === 'KR';
    $('#btnKr').hidden = !isKR;
    $('#krRow').hidden = true;
    $('#linkNaver').href = 'https://map.naver.com/p/search/' + encodeURIComponent(s.koName);
    $('#linkKakao').href = 'https://map.kakao.com/link/to/' + encodeURIComponent(s.koName) + ',' + s.lat + ',' + s.lng;
    const sponsor = $('#sponsorChip');
    if (s.city === 'yeongdeok') {
      sponsor.hidden = false;
      sponsor.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('이오대게 하저점');
    } else {
      sponsor.hidden = true;
    }
    const multi = activeList.length > 1;
    const i = activeList.indexOf(id);
    $('#sheetIdx').textContent = multi && i >= 0 ? (i + 1) + ' / ' + activeList.length : '';
    $('#sheetPrev').hidden = !multi;
    $('#sheetNext').hidden = !multi;
  }
  // v3: card for a live-discovered spot (Wikimedia / OpenStreetMap) — sun times + direction + distance + directions
  function renderDynSheet(d) {
    const img = $('#sheetImg');
    const ph = $('#sheetPh');
    const photo = $('#sheetPhoto');
    const pic = d.photo || d.thumb;
    if (pic) {
      if (img.getAttribute('src') !== pic) img.src = pic;
      img.alt = d.name || '';
      photo.classList.remove('no-photo');
    } else {
      img.removeAttribute('src');
      img.alt = '';
      ph.textContent = d.emoji || '📸';
      photo.classList.add('no-photo');
    }
    const credit = $('#sheetCredit');
    credit.textContent = d.src === 'wiki' ? 'Wikimedia · CC' : d.src === 'seed' ? 'TapAngle Pick' : d.src === 'country' ? (d.credit || 'TapAngle Pick') : d.src === 'lod' ? (d.credit || (pic ? 'Wikimedia · CC' : U5('geoCredit'))) : 'OpenStreetMap';
    credit.classList.toggle('is-photo', d.src === 'wiki' || (d.src === 'lod' && !!pic) || (d.src === 'country' && /Wikimedia/.test(d.credit || '')));
    $('#sheetName').textContent = d.name || '';
    $('#sheetTimePill').innerHTML = '<span>' + D.timeIcon[d.time] + ' ' + esc(D.timeNames[d.time][lang]) + '</span> <bdi>' + esc(d.clock) + '</bdi>';
    const az = ((d.az || 0) % 360 + 360) % 360;
    $('#sheetArrow').style.transform = 'rotate(' + Math.round(az) + 'deg)';
    $('#sheetDir').textContent = dirName(az) + ' ' + Math.round(az) + '°';
    $('#sheetLens').style.display = 'none';
    const distEl = $('#sheetDist');
    if (userLoc) {
      distEl.hidden = false;
      distEl.textContent = '📍 ' + fmtDist(haversine(userLoc.lat, userLoc.lng, d.lat, d.lng));
    } else distEl.hidden = true;
    const sun = d.sun && d.sun.valid ? d.sun : sunTimesAt(d.lat, d.lng);
    const srcLabel = d.src === 'wiki' ? 'Wikimedia · CC' : d.src === 'seed' ? '★ ' + esc(U('topPicks'))
      : d.src === 'country' ? '<img class="pill-flag" src="assets/flags/' + String(d.cc || '').toLowerCase() + '.svg" alt="' + esc(d.flag || '') + '">' + esc((d.flag ? d.flag + ' ' : '') + (d.countryName || ''))
      : d.src === 'lod' ? '<b>L' + (d.level || 2) + '</b> · ' + esc(U5(levelKey(d.level || 2))) + (d.level === 2 && d.cc ? ' · ' + esc(d.cc + ' ' + ratioText(areaRatio(d.cc))) : '')
      : 'OpenStreetMap';
    const kindBadge = '<span class="pill pill-kind' + (d.kind === 'walk' ? ' is-walk' : '') + '">' + (d.kind === 'walk' ? '🚶 ' + esc(U('walk')) : '🏛 ' + esc(U('landmark'))) + '</span>' +
      '<span class="pill pill-src">' + srcLabel + '</span>';
    let sunHtml = '';
    if (sun.valid) {
      const t = sun.t;
      const sr = fmtClock(t.sunrise, d.lng), ss = fmtClock(t.sunset, d.lng);
      const gh = fmtClock(t.goldenHour, d.lng), dusk = fmtClock(t.dusk, d.lng);
      const ghLabel = U('goldenHour').split('{a}')[0].trim();
      const bhLabel = U('blueHour').split('{a}')[0].trim();
      sunHtml =
        '<div class="dyn-sun">' +
          '<div class="sun-cell" data-k="sunrise"><span class="sk">🌅 ' + esc(D.timeNames.sunrise[lang]) + '</span><b>' + sr + '</b><span class="sun-arrow" style="transform:rotate(' + Math.round(sun.srAz) + 'deg)">➤</span><small>' + Math.round(sun.srAz) + '° ' + esc(dirName(sun.srAz)) + '</small></div>' +
          '<div class="sun-cell" data-k="sunset"><span class="sk">🌇 ' + esc(D.timeNames.sunset[lang]) + '</span><b>' + ss + '</b><span class="sun-arrow" style="transform:rotate(' + Math.round(sun.ssAz) + 'deg)">➤</span><small>' + Math.round(sun.ssAz) + '° ' + esc(dirName(sun.ssAz)) + '</small></div>' +
          '<div class="sun-cell wide" data-k="golden"><span class="sk">✨ ' + esc(ghLabel) + '</span><b>' + gh + '–' + ss + '</b></div>' +
          '<div class="sun-cell wide" data-k="blue"><span class="sk">🌆 ' + esc(bhLabel) + '</span><b>' + ss + '–' + dusk + '</b></div>' +
        '</div>';
    } else {
      sunHtml = '<div class="dyn-sun"><div class="sun-cell wide"><span class="sk">🌅 ' + esc(U('noSun')) + '</span></div></div>';
    }
    const extra = $('#sheetDyn');
    extra.innerHTML =
      '<div class="dyn-badges">' + kindBadge + '</div>' +
      sunHtml +
      (d.desc ? '<p class="dyn-desc">' + esc(d.desc) + '</p>' : '');
    extra.hidden = false;
    $('#sheetTip').textContent = dynTip(d);
    $('#btnGoogle').href = 'https://www.google.com/maps/dir/?api=1&destination=' + d.lat + ',' + d.lng;
    const isKR = d.lat >= 33.0 && d.lat <= 38.8 && d.lng >= 124.0 && d.lng <= 130.0;
    $('#btnKr').hidden = !isKR;
    $('#krRow').hidden = true;
    $('#linkNaver').href = 'https://map.naver.com/p/search/' + encodeURIComponent(d.name || '');
    $('#linkKakao').href = 'https://map.kakao.com/link/to/' + encodeURIComponent(d.name || '') + ',' + d.lat + ',' + d.lng;
    $('#sponsorChip').hidden = true;
    const src = $('#sheetSource');
    if (d.src === 'seed' || ((d.src === 'country' || d.src === 'lod') && !d.link)) {
      src.hidden = true;
      src.removeAttribute('href');
    } else {
      src.hidden = false;
      src.href = d.link || '#';
      src.textContent = U('sourceLink') + ' · ' + (d.src === 'wiki' ? 'Wikimedia' : (d.src === 'lod' || d.src === 'country') ? 'Wikipedia' : 'OpenStreetMap (ODbL)') + ' ↗';
      src.target = '_blank';
    }
    const multi = activeList.length > 1;
    const i = activeList.indexOf(d.id);
    $('#sheetIdx').textContent = multi && i >= 0 ? (i + 1) + ' / ' + activeList.length : '';
    $('#sheetPrev').hidden = !multi;
    $('#sheetNext').hidden = !multi;
  }
  function listForSpot(spot, provided) {
    if (provided && provided.length > 1 && provided.indexOf(spot.id) !== -1) return provided.slice();
    if (spot.src === 'lod') {
      const l = V5D.lod.items.map(d => d.id);
      if (l.indexOf(spot.id) !== -1) return l;
      return [spot.id];
    }
    if (spot.src) {
      const l = dynList().sort((a, b) => dynRank(b, map.getZoom()) - dynRank(a, map.getZoom())).map(d => d.id).slice(0, 20);
      return l.indexOf(spot.id) !== -1 ? l : [spot.id];
    }
    if (lastContext.type === 'city') {
      const l = SPOTS.filter(s => s.city === lastContext.city).map(s => s.id);
      if (l.indexOf(spot.id) !== -1) return l;
    }
    if (lastContext.type === 'near') {
      const l = lastContext.items.map(x => x.s.id);
      if (l.indexOf(spot.id) !== -1) return l;
    }
    if (lastContext.type === 'intent') {
      const l = lastContext.ids.slice();
      if (l.indexOf(spot.id) !== -1) return l;
    }
    const feat = SPOTS.filter(s => s.featured).map(s => s.id);
    if (feat.indexOf(spot.id) !== -1) return feat;
    return [spot.id];
  }
  function stepSpot(delta) {
    if (!activeId || activeList.length < 2) return;
    const i = activeList.indexOf(activeId);
    if (i === -1) return;
    const len = activeList.length;
    let nid = null;
    for (let k = 1; k <= len; k++) {
      const cand = activeList[(i + delta * k + len * 2) % len];
      if (getSpot(cand)) { nid = cand; break; }
    }
    if (!nid) return;
    openSpot(nid, { fly: true, list: activeList });
  }
  function openSpot(id, opts) {
    const s = getSpot(id);
    if (!s) return;
    opts = opts || {};
    activeId = id;
    activeList = listForSpot(s, opts.list);
    stopSpin(); wantSpin = false;
    markers.forEach((m, k) => m.getElement().classList.toggle('active', k === id));
    dynMarkers.forEach((m, k) => m.getElement().classList.toggle('active', k === id));
    cpinMarkers.forEach((m, k) => m.getElement().classList.toggle('active', k === id));
    renderSheet(id);
    try { if (s.src && !s.photo && !s.thumb) enrichPhoto(s); } catch (e) { /* ignore */ }
    try { applyHighlight(); } catch (e) { /* ignore */ }
    const sheet = $('#sheet');
    sheet.hidden = false;
    // make sure the opening transition plays
    void sheet.offsetWidth;
    sheet.classList.add('open');
    $('#dock').classList.add('hide');
    if (opts.fly !== false) {
      if (s.src) {
        map.flyTo({
          center: [s.lng, s.lat], zoom: s.zoom || (s.kind === 'walk' ? 16.4 : 15.6), pitch: 55, bearing: normBearing(s.az || 0),
          padding: sheetPadding(), speed: 0.8, curve: 1.5, maxDuration: 2400, essential: true
        });
      } else {
        map.flyTo({
          center: [s.lng, s.lat], zoom: s.zoom, pitch: 58, bearing: normBearing(s.az),
          padding: sheetPadding(), speed: 0.8, curve: 1.5, maxDuration: 2400, essential: true
        });
      }
    }
    try {
      const url = new URL(location.href);
      if (s.src) {
        url.searchParams.delete('spot');
        url.searchParams.set('ll', s.lat.toFixed(5) + ',' + s.lng.toFixed(5));
        url.searchParams.set('z', map.getZoom().toFixed(1));
        url.searchParams.set('did', s.id);
      } else {
        url.searchParams.set('spot', id);
        url.searchParams.delete('ll'); url.searchParams.delete('z'); url.searchParams.delete('did');
      }
      url.searchParams.set('lang', lang);
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch (e) { /* ignore */ }
  }
  function closeSpot() {
    if (!activeId) return;
    activeId = null;
    markers.forEach(m => m.getElement().classList.remove('active'));
    dynMarkers.forEach(m => m.getElement().classList.remove('active'));
    cpinMarkers.forEach(m => m.getElement().classList.remove('active'));
    try { applyHighlight(); } catch (e) { /* ignore */ }
    zeroPad();
    const sheet = $('#sheet');
    sheet.classList.remove('open');
    setTimeout(() => { if (!activeId) sheet.hidden = true; }, 480);
    try {
      const url = new URL(location.href);
      url.searchParams.delete('spot');
      url.searchParams.delete('ll'); url.searchParams.delete('z'); url.searchParams.delete('did');
      if (url.searchParams.get('lang') === lang) url.searchParams.delete('lang');
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch (e) { /* ignore */ }
    $('#dock').classList.remove('hide');
    renderStrip();
  }
  function shareActive() {
    const s = getSpot(activeId);
    if (!s) return;
    let url, name, text;
    if (s.src) {
      const u = new URL(location.origin + location.pathname);
      u.searchParams.set('ll', s.lat.toFixed(5) + ',' + s.lng.toFixed(5));
      u.searchParams.set('z', '15.5');
      u.searchParams.set('lang', lang);
      u.searchParams.set('did', s.id);
      url = u.toString();
      name = s.name || '';
      text = s.desc || name;
    } else {
      const L = s.i18n[lang];
      url = location.origin + location.pathname + '?spot=' + s.id + '&lang=' + lang;
      name = L.n;
      text = L.t;
    }
    const done = () => toast(U('copied'));
    if (navigator.share) {
      navigator.share({ title: 'TapAngle · ' + name, text: text, url }).catch(err => {
        if (err && err.name === 'AbortError') return;
        copyText(url, done);
      });
      return;
    }
    copyText(url, done);
  }
  function copyText(text, cb) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(cb).catch(() => legacyCopy(text, cb));
    } else legacyCopy(text, cb);
  }
  function legacyCopy(text, cb) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); cb();
    } catch (e) { /* ignore */ }
  }

  // ----------------------------------------------------------------- events
  function bindUI() {
    $('#btnLang').addEventListener('click', e => {
      e.stopPropagation();
      if ($('#langMenu').hidden) openLangMenu(); else closeLangMenu();
    });
    document.addEventListener('click', e => {
      if (!$('#langMenu').hidden && !e.target.closest('.lang-wrap')) closeLangMenu();
    });
    $('#langSearch').addEventListener('input', e => renderLangMenu(e.target.value));
    $('#btnOther').addEventListener('click', () => {
      otherExpanded = !otherExpanded;
      renderLangMenu($('#langSearch').value || '');
      if (otherExpanded) { try { $('#langSearch').focus(); } catch (e) { /* ignore */ } }
    });
    $('#btnBase').addEventListener('click', toggleBase);
    $('#btnSpin').addEventListener('click', e => {
      e.stopPropagation();
      if (!map || !mapReady) return;
      if (map.getZoom() >= 5) { goToWorld(); return; }
      if (spinning) { stopSpin(); wantSpin = false; } else { wantSpin = true; startSpin(); }
      updateSpinBtn();
    });
    $('#btnGlobe').addEventListener('click', () => { stopSpin(); goToWorld(); });
    $('#brandHome').addEventListener('click', () => { stopSpin(); goToWorld(); });
    $('#intro').addEventListener('click', skipIntro);
    $('#btnLocate').addEventListener('click', locateAndGo);
    $('#sheetClose').addEventListener('click', closeSpot);
    $('#sheetPrev').addEventListener('click', () => stepSpot(-1));
    $('#sheetNext').addEventListener('click', () => stepSpot(1));
    $('#btnShare').addEventListener('click', shareActive);
    $('#btnKr').addEventListener('click', () => { const r = $('#krRow'); r.hidden = !r.hidden; });
    $('#rareClose').addEventListener('click', () => {
      rareDismissed = true;
      try { localStorage.setItem(LS_RARE_HIDE, '1'); } catch (e) { /* ignore */ }
      renderRareChip();
    });
    $('#rareLink').addEventListener('click', () => {
      if (rareInfo) { try { localStorage.setItem(LS_OTHER, JSON.stringify(rareInfo)); } catch (e) { /* ignore */ } }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (!$('#langMenu').hidden) closeLangMenu();
        else if (activeId) closeSpot();
      } else if (activeId && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (!$('#langMenu').hidden) return;
        e.preventDefault();
        stepSpot(e.key === 'ArrowRight' ? 1 : -1);
      }
    });
    // swipe the photo: left/right = prev/next spot, down = dismiss
    const ph = $('#sheetPhoto');
    const sheet = $('#sheet');
    let sX = 0, sY = 0, dx = 0, dy = 0, dragging = false, dragMode = '';
    ph.addEventListener('touchstart', e => {
      if (!activeId) return;
      dragging = true; sX = e.touches[0].clientX; sY = e.touches[0].clientY; dx = 0; dy = 0; dragMode = '';
    }, { passive: true });
    ph.addEventListener('touchmove', e => {
      if (!dragging) return;
      dx = e.touches[0].clientX - sX; dy = e.touches[0].clientY - sY;
      if (!dragMode && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) dragMode = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (dragMode === 'y' && dy > 0 && window.innerWidth <= 560) {
        sheet.style.transition = 'none';
        sheet.style.transform = 'translateY(' + dy + 'px)';
      }
    }, { passive: true });
    ph.addEventListener('touchend', () => {
      if (!dragging) return;
      dragging = false;
      sheet.style.transition = ''; sheet.style.transform = '';
      if (dragMode === 'x' && Math.abs(dx) > 48) { stepSpot(dx < 0 ? 1 : -1); return; }
      if (dragMode === 'y' && dy > 90 && window.innerWidth <= 560) closeSpot();
    });
  }

  // ============================================================ v5: 251-country globe + 5-level zoom pyramid + borders
  const V5 = window.TAPANGLE_V5 || { ui: {} };
  const U5 = key => { const m = V5.ui[key]; return (m && (m[lang] || m.en)) || key; };
  const V5D = {
    countries: null, call: [], cbycc: new Map(),
    admin1: null, citiesIdx: null, cityById: null, top600: null, top600ByCC: {},
    cityCache: new Map(), tileCache: new Map(), tileLoading: new Set(), cityLoading: new Set(), tileIndex: null,
    borders: null, borders50: null, borders50Loading: false, borderDataKey: '',
    hoverCC: null,
    lod: { level: 0, items: [], byId: new Map(), markers: new Map(), timer: 0, loading: false, shown: 0 },
    livePhoto: new Map()
  };
  let lvlNow = 0;
  let v5BasePromise = null, v5MidPromise = null;
  let atmoState = { ok: false, cx: 0, cy: 0, r: 0 };

  function jget(url) {
    return fetch(url).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  function levelFor(z) { return z < 4.5 ? 1 : z < 6.8 ? 2 : z < 9.5 ? 3 : z < 12.5 ? 4 : 5; }
  function levelKey(l) { return 'lvl' + l; }
  function updateLevelBadge(l) {
    const el = $('#lvlBadge');
    if (!el) return;
    el.dataset.lvl = String(l);
    el.hidden = false;
    let extra = '';
    let aria = 'L' + l + ' · ' + U5(levelKey(l));
    if (l === 2) {
      // v5.1: 국가별 면적 비율 배지 (한국 1.0× 기준 · 16개국어)
      const cc = l2BadgeCC();
      if (cc) {
        const r = areaRatio(cc);
        const scaled = r > 1.05;
        extra = '<i aria-hidden="true"></i><span class="lvl-ratio" data-cc="' + esc(cc) + '">' + esc(cc + ' ' + ratioText(r)) + (scaled ? ' · ' + esc(U5('lvl2Scale')) : '') + '</span>';
        aria += ' · ' + cc + ' ' + ratioText(r) + (scaled ? ' · ' + U5('lvl2Scale') : '');
      }
    }
    el.innerHTML = '<b>L' + l + '</b><i aria-hidden="true"></i><span>' + esc(U5(levelKey(l))) + '</span>' + extra + (V5D.lod.loading ? '<em class="lvl-spin" aria-hidden="true"></em>' : '');
    el.setAttribute('aria-label', aria);
  }
  function centerCountryCC() {
    try {
      if (map && mapReady) {
        const fs = map.queryRenderedFeatures(map.project(map.getCenter()), { layers: ['v5-country-fill'] });
        if (fs && fs.length && fs[0].properties && fs[0].properties.iso) return String(fs[0].properties.iso);
      }
    } catch (e) { /* ignore */ }
    return null;
  }
  function l2BadgeCC() {
    if (V5D.hoverCC) return V5D.hoverCC;
    return centerCountryCC() || V5D.l2CC || null;
  }

  // ------------------------------------------------------------ data loading
  function ensureV5Base() {
    if (v5BasePromise) return v5BasePromise;
    v5BasePromise = Promise.all([
      jget('data/v4/country_all.json').then(j => { mergeCountriesV5(j); }).catch(e => { if (window.console) console.warn('[TapAngle v5] country_all', e && e.message); }),
      jget('data/borders.geojson').then(j => { V5D.borders = j; addBorderLayers(); }).catch(e => { if (window.console) console.warn('[TapAngle v5] borders', e && e.message); })
    ]).then(() => { try { updatePinVisibility(true); } catch (e) { /* ignore */ } });
    return v5BasePromise;
  }
  function ensureV5Mid() {
    if (v5MidPromise) return v5MidPromise;
    v5MidPromise = Promise.all([
      jget('data/v4/index_cities.json').then(j => {
        V5D.citiesIdx = j.cities;
        V5D.cityById = {};
        j.cities.forEach(c => { V5D.cityById[c.id] = c; });
      }),
      jget('data/v4/world_top600.json').then(j => { V5D.top600 = j.spots; }),
      jget('data/v4/country_admin1.json').then(j => { V5D.admin1 = j.c; }),
      jget('data/tiles/index.json').then(j => { V5D.tileIndex = {}; j.forEach(id => { V5D.tileIndex[id] = 1; }); }).catch(() => { V5D.tileIndex = null; })
    ]).then(() => {
      const bycc = {};
      if (V5D.top600) V5D.top600.forEach(s => { const c = V5D.cityById && V5D.cityById[s.city_id]; const cc = c ? c.country : ''; if (cc) { (bycc[cc] = bycc[cc] || []).push(s); } });
      V5D.top600ByCC = bycc;
      scheduleLod(0);
    }).catch(e => { if (window.console) console.warn('[TapAngle v5] mid data', e && e.message); v5MidPromise = null; });
    return v5MidPromise;
  }
  function loadBorders50() {
    if (V5D.borders50 || V5D.borders50Loading) return;
    V5D.borders50Loading = true;
    jget('data/borders_50m.geojson').then(j => {
      V5D.borders50 = j;
      V5D.borders50Loading = false;
      refreshBorderSource();
    }).catch(e => { V5D.borders50Loading = false; if (window.console) console.warn('[TapAngle v5] borders50', e && e.message); });
  }

  // ------------------------------------------------------------ country spots (251)
  function curatedToV5(c) {
    return { cc: c.cc, flag: c.flag, tier: 1, lat: c.lat, lng: c.lng, name: c.en, name_ko: c.ko, cat: c.cat || 'attraction', time: c.time || 'golden', zoom: c.zoom || 12.8, thumb: c.thumb, photo: c.photo || '', credit: c.credit || 'TapAngle Pick', desc: '', wiki: '', n: 0, a1: 0, area: 0 };
  }
  function buildCountrySpotV5(c) {
    const id = 'c:' + c.cc;
    const cat = c.cat || 'attraction';
    const nm = (lang === 'ko' && c.name_ko) ? c.name_ko : c.name;
    return finalizeDyn({
      id: id, src: 'country', cc: c.cc, flag: c.flag || '', lat: c.lat, lng: c.lng,
      names: { ko: c.name_ko || c.name, en: c.name }, name: nm, nameKo: c.name_ko || '', nameEn: c.name,
      desc: c.desc || '', thumb: c.thumb || '', photo: c.photo || '', credit: c.credit || '', link: c.wiki || '',
      cat: cat, emoji: CAT_EMOJI[cat] || '📸', time: c.time || CAT_TIME[cat] || 'golden',
      kind: 'landmark', zoom: c.zoom || 12.8, featured: true, distM: 0, score: 900,
      countryName: countryLabel(c.cc), tier: c.tier || 1
    });
  }
  function countryFlagSrc(cc) { return 'assets/flags/' + String(cc || '').toLowerCase() + '.svg'; }
  function createCountryMarkerV5(c, sp) {
    if (!map || cpinMarkers.has(sp.id)) return;
    const tier = c.tier || 1;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'cpin cpin-t' + tier + ' cpin-hidden';
    el.dataset.cc = c.cc; el.dataset.id = sp.id; el.dataset.time = sp.time; el.dataset.tier = String(tier);
    const al = (c.flag ? c.flag + ' ' : '') + sp.countryName + ' · ' + sp.name;
    el.setAttribute('aria-label', al); el.title = al;
    const flag = countryFlagSrc(c.cc);
    const noFlag = c.cc === 'AN';
    if (tier === 1) {
      el.innerHTML =
        '<span class="cpin-dot" aria-hidden="true"></span>' +
        '<span class="cpin-shift"><span class="cpin-inner">' +
          '<span class="cpin-frame">' +
            '<img src="' + esc(sp.thumb) + '" alt="" width="96" height="96" decoding="async" fetchpriority="high">' +
            '<img class="cpin-flag" src="' + flag + '" alt="' + esc(c.flag || '') + '" width="24" height="17">' +
          '</span>' +
          '<span class="cpin-label"><span class="cpin-cc"></span></span>' +
        '</span></span>';
    } else if (tier === 2) {
      el.innerHTML =
        '<span class="cpin-dot" aria-hidden="true"></span>' +
        '<span class="cpin-shift"><span class="cpin-inner">' +
          '<span class="cpin-frame">' +
            '<img src="' + esc(sp.thumb || sp.photo || '') + '" alt="" width="72" height="72" decoding="async" loading="lazy">' +
            '<img class="cpin-flag" src="' + flag + '" alt="' + esc(c.flag || '') + '" width="20" height="14">' +
          '</span>' +
          '<span class="cpin-label"><span class="cpin-cc"></span></span>' +
        '</span></span>';
    } else {
      // v5.2 — tier 3: real-photo round pin + small flag badge (never flag-only)
      el.innerHTML =
        '<span class="cpin-dot" aria-hidden="true"></span>' +
        '<span class="cpin-shift"><span class="cpin-inner">' +
          '<span class="cpin-frame">' +
            '<img src="' + esc(sp.thumb || sp.photo || '') + '" alt="" width="64" height="64" decoding="async" loading="lazy">' +
            (noFlag ? '<b class="cpin-flag cpin-ccflag" aria-hidden="true">AN</b>' : '<img class="cpin-flag" src="' + flag + '" alt="' + esc(c.flag || '') + '" width="13" height="10">') +
          '</span>' +
          '<span class="cpin-label"><span class="cpin-cc"></span></span>' +
        '</span></span>';
    }
    const ccEl = el.querySelector('.cpin-cc');
    if (ccEl) ccEl.textContent = sp.countryName;
    const fimg = el.querySelector('.cpin-flag, .cpin-flagpic');
    if (fimg) fimg.addEventListener('error', () => { el.classList.add('cpin-noflag'); });
    el.addEventListener('click', e => { e.stopPropagation(); openSpot(sp.id, { fly: true }); });
    el.addEventListener('pointerenter', () => { el.classList.add('is-top'); setHoverCC(c.cc); });
    el.addEventListener('pointerleave', () => { el.classList.remove('is-top'); setHoverCC(null); });
    const mk = new maplibregl.Marker({ element: el, anchor: 'center', offset: [0, 0] }).setLngLat([c.lng, c.lat]).addTo(map);
    const clip = ensureCpinClip();
    if (clip) clip.appendChild(el);
    cpinMarkers.set(sp.id, mk);
  }
  function mergeCountriesV5(j) {
    if (!j || !Array.isArray(j.countries)) return;
    V5D.countries = j.countries;
    V5D.cbycc.clear();
    j.countries.forEach(c => { V5D.cbycc.set(c.cc, c); });
    V5D.call = j.countries.slice().sort((a, b) => ((a.tier || 1) - (b.tier || 1)) || ((b.n || 0) - (a.n || 0)));
    j.countries.forEach(c => {
      const sp = buildCountrySpotV5(c);
      CSPOT.set(sp.id, sp);
      if (map && !cpinMarkers.has(sp.id)) createCountryMarkerV5(c, sp);
    });
    syncCountryLang();
  }

  // ------------------------------------------------------------ globe layout (all 251 countries · true lat/lng · inside the globe disc)
  function ensureCpinClip() {
    if (!map) return null;
    let c = document.getElementById('cpinClip');
    if (!c) {
      c = document.createElement('div');
      c.id = 'cpinClip';
      c.className = 'cpin-clip';
      map.getContainer().appendChild(c);
    }
    return c;
  }
  // v5.1 — 지구본 대표 핀: 방사형 밀어내기(repulsion) 완전 제거.
  //  · 핀은 각 국가의 실제 위도·경도(자기 자리)에만 그린다 (--cx/--cy = 0 · 겹침 허용, hover/탭 시 z-index 9000)
  //  · 전면 반구(dot > 0.16) + 지구본 구체 원(cx, cy, r) 안쪽만 표시, 가장자리는 부드럽게 페이드아웃
  //  · 컨테이너(#cpinClip)에 clip-path: circle(r at cx cy) → 어떤 회전·드래그에서도 구체 밖으로 1px도 못 나감
  //  · 251개국 전원 보존: 지구를 돌려 앞면으로 오면 그 자리에서 그대로 표시
  function layoutCountryPinsV5(w, h) {
    const list = V5D.call.length ? V5D.call : COUNTRY.map(curatedToV5);
    if (!list.length) return;
    const d0 = atmoState.ok ? { cx: atmoState.cx, cy: atmoState.cy, r: atmoState.r } : globeDiscNow();
    if (!d0) {
      // 구체 원을 못 잡은 순간에는 핀을 그리지 않음 (우주 밖 표출 0 보장)
      cpinMarkers.forEach(mk => mk.getElement().classList.add('cpin-hidden'));
      return;
    }
    const cx = d0.cx, cy = d0.cy, r = d0.r;
    const DOT_MIN = 0.16;                               // 전면 반구: cos θ > 0.16
    // v5.2 — 반대편(뒷면) 유령 핀 제거: 화면상 거리 |sin θ| 만으로는 앞·뒤를 구분할 수 없어(정투영),
    //   지구본 중심(카메라가 보는 지점)과의 실제 구면 내적(cos θ, 부호 있음)으로 전면 반구만 표시한다.
    const ctr = map.getCenter();
    const D2R = Math.PI / 180;
    const sinC = Math.sin(ctr.lat * D2R), cosC = Math.cos(ctr.lat * D2R);
    const SIN_MAX = Math.sqrt(1 - DOT_MIN * DOT_MIN);  // 0.987
    const t0 = performance.now();
    let shown = 0;
    for (const cn of list) {
      const id = 'c:' + cn.cc;
      const mk = cpinMarkers.get(id);
      if (!mk) continue;
      const el = mk.getElement();
      const tier = cn.tier || 1;
      let show = true, cpo = 1;
      let p = null;
      try { p = map.project([cn.lng, cn.lat]); } catch (e) { p = null; }
      if (!p || !isFinite(p.x) || !isFinite(p.y)) show = false;
      if (show) {
        const phi = (cn.lat || 0) * D2R;
        const cosAng = sinC * Math.sin(phi) + cosC * Math.cos(phi) * Math.cos(((cn.lng || 0) - ctr.lng) * D2R);
        if (cosAng <= DOT_MIN) show = false;            // 뒷면(cos θ < 0) · 지평선 근처 제외
      }
      if (show) {
        const d = Math.hypot(p.x - cx, p.y - cy);
        const sinTh = Math.min(1, d / r);
        if (sinTh > SIN_MAX) show = false;
        if (show) {
          // 핀 자체(사진 원 + 그림자)가 구체 원 안에 들어오는 위치까지만. 가장자리는 페이드아웃.
          const half = tier === 1 ? 40 : tier === 2 ? 34 : 27;   // 사진 원의 모서리(대각)까지 구체 원 안에 들어오도록
          const edge = r - half;
          if (d > edge) show = false;
          else {
            const fadeStart = edge - Math.max(26, r * 0.12);
            cpo = d <= fadeStart ? 1 : Math.max(0, Math.min(1, (edge - d) / Math.max(1, edge - fadeStart)));
            if (cpo < 0.06) show = false;
          }
        }
      }
      el.classList.toggle('cpin-hidden', !show);
      if (show) { el.style.setProperty('--cpo', cpo.toFixed(2)); shown++; }
      else el.style.removeProperty('--cpo');
      // 자기 자리 고정 — 밀어내기 오프셋 없음
      el.style.setProperty('--cx', '0px');
      el.style.setProperty('--cy', '0px');
    }
    V5D.lastLayoutMs = Math.round((performance.now() - t0) * 10) / 10;
    V5D.cpinShown = shown;
    document.body.classList.toggle('cpin-zoomlabels', !!map && map.getZoom() >= 3.45);
  }

  // ------------------------------------------------------------ atmosphere ring synced to the rendered globe disc (every frame)
  function destPoint(lat, lng, brg, dd) {
    const R = Math.PI / 180;
    const d = dd * R, br = brg * R, la1 = lat * R, lo1 = lng * R;
    const la2 = Math.asin(Math.max(-1, Math.min(1, Math.sin(la1) * Math.cos(d) + Math.cos(la1) * Math.sin(d) * Math.cos(br))));
    const lo2 = lo1 + Math.atan2(Math.sin(br) * Math.sin(d) * Math.cos(la1), Math.cos(d) - Math.sin(la1) * Math.sin(la2));
    return [lo2 / R, la2 / R];
  }
  function globeDiscNow() {
    if (!map || !mapReady) return null;
    const z = map.getZoom();
    if (z >= 5.0) return null;
    const c = map.getCenter();
    let p0;
    try { p0 = map.project([c.lng, c.lat]); } catch (e) { return null; }
    if (!p0 || !isFinite(p0.x) || !isFinite(p0.y)) return null;
    const TH = [60, 66, 72, 76, 79, 82, 85, 88];
    const BR = [0, 45, 90, 135, 180, 225, 270, 315];
    const sil = [];
    for (const b of BR) {
      let best = null, bestR = 0;
      for (const th of TH) {
        let q = null;
        try { q = map.project(destPoint(c.lat, c.lng, b, th)); } catch (e) { continue; }
        if (!q || !isFinite(q.x) || !isFinite(q.y)) continue;
        const r = Math.hypot(q.x - p0.x, q.y - p0.y);
        if (r > bestR) { bestR = r; best = q; }
      }
      if (best && bestR > 20) sil.push(best);
    }
    if (sil.length < 6) return null;
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0, sz = 0;
    const n = sil.length;
    for (const q of sil) { const x = q.x, y = q.y, zz = x * x + y * y; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sxz += x * zz; syz += y * zz; sz += zz; }
    const M = [[sxx, sxy, sx, sxz], [sxy, syy, sy, syz], [sx, sy, n, sz]];
    for (let i = 0; i < 3; i++) {
      const piv = M[i][i];
      if (Math.abs(piv) < 1e-9) return null;
      for (let j = i; j < 4; j++) M[i][j] /= piv;
      for (let k = 0; k < 3; k++) { if (k !== i) { const f = M[k][i]; for (let j = i; j < 4; j++) M[k][j] -= f * M[i][j]; } }
    }
    const A = M[0][3], B = M[1][3], C = M[2][3];
    const cx = A / 2, cy = B / 2, rr = C + cx * cx + cy * cy;
    if (!isFinite(rr) || rr <= 0) return null;
    const r = Math.sqrt(rr);
    if (r < 60 || r > Math.max(window.innerWidth, window.innerHeight) * 3) return null;
    let bad = 0;
    for (const q of sil) { const d = Math.hypot(q.x - cx, q.y - cy); if (Math.abs(d - r) > r * 0.14) bad++; }
    if (bad > 2) return null;
    return { cx: cx, cy: cy, r: r };
  }
  function syncAtmo() {
    if (!mapReady || !map) return;
    const z = map.getZoom();
    const world = z < 4.5;
    document.body.classList.toggle('world-view', world);
    if (!world) return;
    const d = globeDiscNow();
    const root = document.documentElement.style;
    if (!d) { document.body.classList.add('atmo-nofit'); atmoState.ok = false; return; }
    document.body.classList.remove('atmo-nofit');
    atmoState = { ok: true, cx: d.cx, cy: d.cy, r: d.r };
    root.setProperty('--globe-cx', d.cx.toFixed(1) + 'px');
    root.setProperty('--globe-cy', d.cy.toFixed(1) + 'px');
    root.setProperty('--globe-d', (d.r * 2).toFixed(1) + 'px');
  }

  // ------------------------------------------------------------ country borders (Natural Earth, local geojson)
  function currentBorderData() {
    if (map && map.getZoom && map.getZoom() >= 4.2 && V5D.borders50) return V5D.borders50;
    return V5D.borders || null;
  }
  function firstSymbolLayerId() {
    try {
      const layers = map.getStyle().layers || [];
      for (const l of layers) { if (l.type === 'symbol') return l.id; }
    } catch (e) { /* ignore */ }
    return undefined;
  }
  function addBorderLayers() {
    if (!map || !mapReady) return;
    const data = currentBorderData();
    if (!data) return;
    try {
      if (!map.getSource('v5-borders')) map.addSource('v5-borders', { type: 'geojson', data: data });
      V5D.borderDataKey = data === V5D.borders50 ? '50' : '110';
      if (!map.getSource('v5-hl')) map.addSource('v5-hl', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      const before = firstSymbolLayerId();
      if (!map.getLayer('v5-country-fill')) map.addLayer({ id: 'v5-country-fill', type: 'fill', source: 'v5-borders', paint: { 'fill-color': '#8fcaff', 'fill-opacity': 0.001 } }, before);
      if (!map.getLayer('v5-border-line')) map.addLayer({
        id: 'v5-border-line', type: 'line', source: 'v5-borders',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': 'rgba(196, 228, 255, 0.62)',
          'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.7, 3.5, 0.9, 5, 1.1, 7, 1.35, 10, 1.75, 14, 2.15],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 1, 0.95, 6, 0.86, 12, 0.66],
          'line-blur': 0.15
        }
      }, before);
      if (!map.getLayer('v5-border-hl')) map.addLayer({
        id: 'v5-border-hl', type: 'line', source: 'v5-hl',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': 'rgba(232, 246, 255, 0.96)', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.5, 5, 2.0, 10, 2.6], 'line-blur': 0.15 }
      }, before);
      applyHighlight();
    } catch (e) { /* style not ready */ }
  }
  function refreshBorderSource() {
    if (!map || !mapReady) return;
    const data = currentBorderData();
    if (!data) return;
    try {
      const src = map.getSource('v5-borders');
      const key = data === V5D.borders50 ? '50' : '110';
      if (src) { if (V5D.borderDataKey !== key) { src.setData(data); V5D.borderDataKey = key; } }
      else addBorderLayers();
      applyHighlight();
    } catch (e) { /* ignore */ }
  }
  function activeCC() {
    if (!activeId) return null;
    const s = getSpot(activeId);
    if (!s) return null;
    if (s.cc) return s.cc;
    if (s.country) return s.country;
    return null;
  }
  function setHoverCC(cc) {
    if (V5D.hoverCC === cc) return;
    V5D.hoverCC = cc;
    applyHighlight();
    if (lvlNow === 2) { try { updateLevelBadge(2); } catch (e) { /* ignore */ } }
  }
  function applyHighlight() {
    if (!map || !mapReady) return;
    try {
      const src = map.getSource('v5-hl');
      if (!src) return;
      const cc = V5D.hoverCC || activeCC();
      const feats = [];
      if (cc) {
        const data = V5D.borders50 || V5D.borders;
        if (data) { for (const f of data.features) { if (f.properties && f.properties.iso === cc) feats.push(f); } }
      }
      src.setData({ type: 'FeatureCollection', features: feats });
    } catch (e) { /* ignore */ }
  }
  function hoverCountryAt(e) {
    if (!map || !mapReady) return;
    const z = map.getZoom();
    if (z > 9.5) { setHoverCC(null); return; }
    try {
      const fs = map.queryRenderedFeatures(e.point, { layers: ['v5-country-fill'] });
      const cc = (fs && fs.length && fs[0].properties) ? (fs[0].properties.iso || '') : '';
      setHoverCC(cc || null);
      map.getCanvas().style.cursor = cc ? 'pointer' : '';
    } catch (err) { /* ignore */ }
  }

  // ------------------------------------------------------------ LOD data helpers
  const GEO_CAT = { CA: 'castle', HI: 'historic', RE: 'temple', CU: 'museum', LM: 'tower', MT: 'peak', WA: 'waterfall', CO: 'beach', PK: 'park' };
  function geoRefineCat(g, name) {
    const t = String(name || '');
    if (/bridge|viaduct|pont\b|puente\b/i.test(t)) return 'bridge';
    if (/lighthouse|phare|faro\b/i.test(t)) return 'lighthouse';
    if (/church|cathedral|basilica|chapel|mosque|masjid|abbey|monastery|kirche/i.test(t)) return 'church';
    if (/temple|shrine|pagoda|\bwat\b|stupa/i.test(t)) return 'temple';
    if (/lake\b|\bloch\b|\blac\b/i.test(t)) return 'lake';
    if (/falls\b|waterfall/i.test(t)) return 'waterfall';
    if (/beach/i.test(t)) return 'beach';
    if (/island|\bisle\b|atoll|reef/i.test(t)) return 'island';
    if (/museum|gallery/i.test(t)) return 'museum';
    if (/palace|citadel|kremlin|fortress|\bfort\b|castle/i.test(t)) return 'castle';
    if (/tower|spire|obelisk/i.test(t)) return 'tower';
    if (/mountain|\bmt\.?\b|peak|volcano|summit/i.test(t)) return 'peak';
    if (/park|reserve|garden/i.test(t)) return 'park';
    if (/ruin|archaeolog|ancient|monument|memorial|tomb|pyramid/i.test(t)) return 'historic';
    return GEO_CAT[g] || 'landmark';
  }
  function tileIdAt(lat, lng) {
    const s = Math.floor(lat / 5) * 5, w = Math.floor(lng / 5) * 5;
    const ns = s < 0 ? 'S' + String(Math.abs(s)).padStart(2, '0') : 'N' + String(s).padStart(2, '0');
    const ew = w < 0 ? 'W' + String(Math.abs(w)).padStart(3, '0') : 'E' + String(w).padStart(3, '0');
    return ns + ew;
  }
  function tileIdsForBounds(b) {
    let s = Math.max(-89, b.getSouth()), n = Math.min(89, b.getNorth());
    const spanL = Math.abs(b.getEast() - b.getWest());
    const padLat = Math.min(3, Math.max(0, n - s) * 0.12), padLng = Math.min(3, spanL * 0.12);
    s -= padLat; n += padLat;
    let w = b.getWest() - padLng, e = b.getEast() + padLng;
    if (spanL >= 359) { w = -180; e = 180; }
    const ids = [];
    const a = Math.floor(s / 5) * 5, bt = Math.floor((n - 0.0001) / 5) * 5;
    const l0 = Math.floor(w / 5) * 5, l1 = Math.floor((e - 0.0001) / 5) * 5;
    for (let la = a; la <= bt; la += 5) {
      for (let lo = l0; lo <= l1; lo += 5) {
        ids.push(tileIdAt(la + 0.01, (((lo + 0.01) + 180) % 360 + 360) % 360 - 180));
        if (ids.length > 40) return Array.from(new Set(ids));
      }
    }
    return Array.from(new Set(ids));
  }
  function ensureTile(id) {
    if (V5D.tileCache.has(id)) return true;
    if (V5D.tileIndex && !V5D.tileIndex[id]) { V5D.tileCache.set(id, { t: Date.now(), id: id, spots: [], missing: true }); return true; }
    if (V5D.tileLoading.has(id)) return false;
    V5D.tileLoading.add(id);
    jget('data/tiles/' + id + '.json').then(j => {
      const spots = (j && Array.isArray(j.s)) ? j.s.map((a, i) => ({ i: i, name: a[0], lat: a[1], lng: a[2], gcat: a[3], cc: a[4] })) : [];
      V5D.tileCache.set(id, { t: Date.now(), id: id, spots: spots });
    }).catch(() => { V5D.tileCache.set(id, { t: Date.now(), id: id, spots: [], missing: true }); })
      .then(() => { V5D.tileLoading.delete(id); scheduleLod(40); });
    return false;
  }
  function ensureCity(id) {
    if (V5D.cityCache.has(id)) return true;
    if (V5D.cityLoading.has(id)) return false;
    V5D.cityLoading.add(id);
    jget('data/v4/cities/' + id + '.json').then(j => {
      V5D.cityCache.set(id, { t: Date.now(), spots: (j && j.spots) || [] });
    }).catch(() => { V5D.cityCache.set(id, { t: Date.now(), spots: [] }); })
      .then(() => { V5D.cityLoading.delete(id); scheduleLod(40); });
    return false;
  }
  function scheduleLod(delay) {
    clearTimeout(V5D.lod.timer);
    V5D.lod.timer = setTimeout(() => { try { computeLod(); } catch (e) { if (window.console) console.warn('[TapAngle lod]', e && e.message); } }, delay == null ? 140 : delay);
  }
  function boundsBox(b) {
    let w = b.getWest(), e = b.getEast();
    if (e < w) e += 360;
    return { s: b.getSouth(), n: b.getNorth(), w: w, e: e };
  }
  function inBox(lat, lng, box, pad) {
    const p = pad || 0;
    const dLat = Math.abs(box.n - box.s) * p, dLng = Math.abs(box.e - box.w) * p;
    if (lat < box.s - dLat || lat > box.n + dLat) return false;
    let lo = lng;
    while (lo < box.w - dLng) lo += 360;
    while (lo > box.e + dLng + 360) lo -= 360;
    if (lo > box.e + dLng && lo - 360 >= box.w - dLng) lo -= 360;
    return lo >= box.w - dLng && lo <= box.e + dLng;
  }
  function metersPerPx(z, lat) {
    return 40075016.7 * Math.max(0.08, Math.cos(lat * Math.PI / 180)) / (512 * Math.pow(2, z));
  }
  function citiesInView(b) {
    if (!V5D.citiesIdx) return [];
    const box = boundsBox(b);
    const out = [];
    for (const c of V5D.citiesIdx) {
      const padKm = (c.bbox_km || 10) + 2;
      const dLat = padKm / 111, dLng = padKm / (111 * Math.max(0.2, Math.cos(c.lat * Math.PI / 180)));
      if (c.lat < box.s - dLat || c.lat > box.n + dLat) continue;
      let lo = c.lng;
      while (lo < box.w - 180) lo += 360;
      while (lo > box.w + 180) lo -= 360;
      if (lo < box.w - dLng || lo > box.e + dLng) continue;
      out.push(c);
    }
    out.sort((a, b) => b.n - a.n);
    return out;
  }
  function ticketMeta(cc) {
    const c = V5D.cbycc.get(cc);
    const a = V5D.admin1 && V5D.admin1[cc];
    return { a1: (c && c.a1) || (a && a.a1) || 1, area: (c && c.area) || 0, n: (c && c.n) || (a && a.n) || 0 };
  }
  // ------------------------------------------------------------ v5.1: area-ratio quota (한국 100,210 km² = 1.0×)
  //  출처: photospot/data/country_area.js (251개국 · mledoze/CIA + GeoNames 보완)
  const AREA_TBL = (window.TAPANGLE_AREA && window.TAPANGLE_AREA.a) || {};
  const AREA_BASE = (window.TAPANGLE_AREA && window.TAPANGLE_AREA.base) || 100210;
  const L2_KR_MAX = 18;                       // z>=5.9 에서의 한국(1.0×) 상한
  const L2_HARD_D = 160, L2_HARD_M = 60;      // 국가별 동시 표출 상한 (데스크톱/모바일)
  const L2_GLOBAL_D = 260, L2_GLOBAL_M = 70;  // 한 화면 전체 동시 표출 상한
  function areaKm2(cc) { const v = AREA_TBL[cc]; return (typeof v === 'number' && v > 0) ? v : 0; }
  function areaRatio(cc) { const v = areaKm2(cc); return v > 0 ? Math.max(1, v / AREA_BASE) : 1; }
  function ratioText(r) { return (Math.round(r * 10) / 10).toFixed(1) + '×'; }
  function l2BaseKR(z) {
    // z<=5.2: 8  (JP 3.8× → 30 · DE 3.6× → 28 · FR 5.5× → 44) · z>=5.9: 18 (KR 1.0× → 18)
    if (z <= 5.2) return 8;
    if (z >= 5.9) return L2_KR_MAX;
    return Math.round(8 + (L2_KR_MAX - 8) * (z - 5.2) / 0.7);
  }
  function l2Quota(cc, z) {
    const r = areaRatio(cc);
    const base = l2BaseKR(z);
    return { ratio: r, base: base, raw: Math.round(base * r), soft: Math.round(base * Math.min(r, Math.sqrt(r) * 6)) };
  }
  // 화면 전체 상한 배분: 국가당 최소 1, 나머지는 (수요 남은량^1.5 × √ratio) 비례
  //  → 면적 비율이 큰 나라가 같은 화면에서 확연히 더 받고, 한 나라가 독식하지는 않음
  function l2Alloc(demands, weights, total) {
    const n = demands.length, alloc = new Array(n).fill(0);
    if (!n) return alloc;
    for (let i = 0; i < n; i++) if (demands[i] > 0) alloc[i] = 1;
    const used = alloc.reduce((s, v) => s + v, 0);
    if (used > total) {
      const ord = demands.map((d, i) => i).sort((a, b) => weights[b] - weights[a]);
      const out = new Array(n).fill(0);
      ord.slice(0, total).forEach(i => { out[i] = 1; });
      return out;
    }
    let remain = total - used, guard = 0;
    while (remain > 0 && guard++ < 48) {
      let sumW = 0;
      for (let i = 0; i < n; i++) { const w = Math.max(0, demands[i] - alloc[i]); if (w > 0) sumW += Math.pow(w, 1.5) * weights[i]; }
      if (sumW <= 0) break;
      let added = 0;
      const fr = [];
      for (let i = 0; i < n; i++) {
        const want = Math.max(0, demands[i] - alloc[i]);
        if (want <= 0) continue;
        const share = remain * Math.pow(want, 1.5) * weights[i] / sumW;
        const f = Math.min(want, Math.floor(share));
        alloc[i] += f; added += f;
        fr.push([i, share - f, want - f]);
      }
      remain -= added;
      if (remain > 0) {
        fr.sort((a, b) => b[1] - a[1]);
        let any = false;
        for (const t of fr) { if (remain <= 0) break; if (t[2] > 0) { alloc[t[0]]++; remain--; any = true; } }
        if (!any) break;
      }
    }
    return alloc;
  }
  // 공간 분산 선택: ① 모든 admin1 최소 1곳(46px 간격 우선) ② 46px 간격으로 목표 수까지 충전 (그리드 해시)
  function l2SpreadPick(cands, demand, w, h) {
    const chosen = [], grid = new Map();
    const CELL = 46, R = 46;
    const sc = (c) => { try { const p = map.project([c.lng, c.lat]); return (p && isFinite(p.x) && isFinite(p.y)) ? [p.x, p.y] : null; } catch (e) { return null; } };
    const inView = (x, y) => !(x < -20 || x > w + 20 || y < 20 || y > h + 10);
    const near = (x, y) => {
      const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
      for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
        const arr = grid.get(gx + ',' + gy);
        if (!arr) continue;
        for (const q of arr) { const dx = q[0] - x, dy = q[1] - y; if (dx * dx + dy * dy < R * R) return true; }
      }
      return false;
    };
    const add = (c, x, y) => {
      c._px = x; c._py = y;
      chosen.push(c);
      const k = Math.floor(x / CELL) + ',' + Math.floor(y / CELL);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push([x, y]);
    };
    const order = [], byA1 = new Map();
    for (const c of cands) {
      if (!byA1.has(c.a1)) { byA1.set(c.a1, []); order.push(c.a1); }
      byA1.get(c.a1).push(c);
    }
    // phase 1 — 모든 admin1(시·도) 최소 1곳: 46px 간격을 지킬 수 있는 후보가 있으면 그 시·도의 대표로 채택
    //  (서울·인천·경기처럼 붙어 있어 화면상 겹치는 시·도는 무리해서 겹쳐 그리지 않고 다음 후보/다음 시·도로 넘어감)
    for (const a1 of order) {
      if (chosen.length >= demand) break;
      const arr = byA1.get(a1);
      for (const c of arr) {
        const p = sc(c); if (!p || !inView(p[0], p[1])) continue;
        if (!near(p[0], p[1])) { add(c, p[0], p[1]); break; }
      }
    }
    // phase 2 — 46px 간격 유지하며 목표까지 충전
    for (const c of cands) {
      if (chosen.length >= demand) break;
      if (c._px != null) continue;
      const p = sc(c); if (!p || !inView(p[0], p[1])) continue;
      if (near(p[0], p[1])) continue;
      add(c, p[0], p[1]);
    }
    return chosen;
  }
  const LOD_BAD = /shootings?|mid-air|collision|disaster|theft|riots?|massacre|bombing|crash|murder|kidnap|protest|election|treaty|hostage|battle|assassination|explosion|accident|incident|church of christ|kingdom hall|westboro|bureau|prison|cemetery|hospital|high school|university|etched in stone|memorial to|\bwar\b/i;
  function finishLodItems(raws) {
    const items = [];
    const seen = new Set();
    for (const r of raws) {
      const id = 'lod:' + r.key;
      if (seen.has(id)) continue;
      seen.add(id);
      if (r.level === 2 && LOD_BAD.test(r.name || '')) continue;
      const it = Object.assign({}, r, { id: id, src: 'lod' });
      if (!it.cat) it.cat = geoRefineCat(it.geoCat, it.name);
      if (!it.emoji) it.emoji = CAT_EMOJI[it.cat] || '📸';
      if (!it.time) it.time = CAT_TIME[it.cat] || 'golden';
      if (!it.photo && it.thumb) it.photo = it.thumb;
      const lp = V5D.livePhoto.get(id);
      if (lp) {
        if (!it.photo) it.photo = lp.thumb;
        if (!it.thumb) it.thumb = lp.thumb;
        if (!it.desc && lp.desc) it.desc = lp.desc;
        if ((!it.credit || it.src === 'lod') && lp) it.credit = 'Wikimedia · CC';
        if (!it.link && lp.pageid) it.link = 'https://en.wikipedia.org/?curid=' + lp.pageid;
      }
      if (!it.credit) it.credit = it.thumb ? (it.thumb.indexOf('assets/') === 0 ? 'TapAngle Pick' : 'Wikimedia · CC') : '';
      finalizeDyn(it);
      items.push(it);
    }
    return items;
  }
  function lodApply(items) {
    const L = V5D.lod;
    const keep = new Map();
    items.forEach(it => keep.set(it.id, it));
    L.markers.forEach((mk, id) => { if (!keep.has(id)) { try { mk.remove(); } catch (e) { /* ignore */ } L.markers.delete(id); } });
    L.items = items;
    L.byId = keep;
    L.items.forEach(it => { if (!L.markers.has(it.id)) createLodMarker(it); else syncLodMarker(it); });
    L.loading = false;
    updateLevelBadge(lvlNow);
    updatePinVisibility();
  }
  function createLodMarker(it) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'dpin lpin ' + (it.thumb ? 'dpin-photo' : 'dpin-badge') + (it.kind === 'landmark' ? ' dpin-landmark' : '');
    el.dataset.id = it.id; el.dataset.time = it.time || 'golden'; el.dataset.lvl = String(it.level || lvlNow);
    if ((it.level || 0) >= 5) el.classList.add('lpin-lab');
    const hasDist = it.distM != null && (it.level || 0) >= 4;
    el.innerHTML =
      '<span class="dpin-kind" aria-hidden="true">★</span>' +
      (hasDist ? '<span class="lpin-dist">' + esc(fmtDist(it.distM / 1000)) + '</span>' : '') +
      '<span class="dpin-inner">' +
        '<span class="dpin-frame">' +
          (it.thumb ? '<img src="' + esc(it.thumb) + '" alt="" width="96" height="96" decoding="async" loading="lazy">' : '') +
          '<span class="dpin-emoji" aria-hidden="true">' + (it.emoji || '📸') + '</span>' +
        '</span>' +
        '<span class="dpin-label"></span>' +
      '</span>';
    const lbl = el.querySelector('.dpin-label');
    if (lbl) lbl.textContent = it.name || '';
    el.setAttribute('aria-label', it.name || '');
    const im = el.querySelector('img');
    if (im) im.addEventListener('error', () => { el.classList.add('dpin-noimg'); });
    el.addEventListener('click', e => { e.stopPropagation(); openSpot(it.id, { fly: true, list: V5D.lod.items.map(x => x.id) }); });
    el.addEventListener('pointerenter', () => { if (it.cc) setHoverCC(it.cc); });
    el.addEventListener('pointerleave', () => { if (it.cc) setHoverCC(null); });
    const mk = new maplibregl.Marker({ element: el, anchor: 'center', offset: [0, 0] }).setLngLat([it.lng, it.lat]).addTo(map);
    V5D.lod.markers.set(it.id, mk);
  }
  function syncLodMarker(it) {
    const mk = V5D.lod.markers.get(it.id);
    if (!mk) return;
    const el = mk.getElement();
    el.dataset.time = it.time || 'golden';
    el.classList.toggle('dpin-landmark', it.kind === 'landmark');
    el.classList.toggle('lpin-lab', (it.level || 0) >= 5);
    const lbl = el.querySelector('.dpin-label');
    if (lbl) lbl.textContent = it.name || '';
    const dis = el.querySelector('.lpin-dist');
    if (dis) dis.textContent = (it.distM != null && (it.level || 0) >= 4) ? fmtDist(it.distM / 1000) : '';
    if (it.thumb && !el.classList.contains('dpin-photo')) {
      el.classList.remove('dpin-badge'); el.classList.add('dpin-photo'); el.classList.remove('dpin-noimg');
      const frame = el.querySelector('.dpin-frame');
      if (frame && !frame.querySelector('img')) {
        const im = document.createElement('img');
        im.src = it.thumb; im.alt = ''; im.width = 96; im.height = 96; im.loading = 'lazy'; im.decoding = 'async';
        im.addEventListener('error', () => el.classList.add('dpin-noimg'));
        frame.insertBefore(im, frame.firstChild);
      }
    }
  }
  function coveredByDyn(d, dlist) {
    for (const o of dlist) { if (o && Math.abs(o.lat - d.lat) < 0.003 && Math.abs(o.lng - d.lng) < 0.003 && haversine(o.lat, o.lng, d.lat, d.lng) * 1000 < 130) return true; }
    return false;
  }
  function coveredByCurated(d) {
    for (const s of SPOTS) { if (Math.abs(s.lat - d.lat) < 0.003 && Math.abs(s.lng - d.lng) < 0.003 && haversine(s.lat, s.lng, d.lat, d.lng) * 1000 < 220) return true; }
    return false;
  }
  function lodRank(d, z) {
    let s = d.score || 0;
    if (activeId === d.id) s += 2000;
    if (d.thumb) s += 15;
    if ((d.level || 0) >= 4) s -= (d.distM || 0) * ((d.level || 0) >= 5 ? 0.012 : 0.002);
    return s;
  }
  function applyLodVisibility(w, h, z, placed) {
    const L = V5D.lod;
    if (!L.items.length) {
      if (L.markers.size) L.markers.forEach(mk => mk.getElement().classList.add('dpin-hidden'));
      L.shown = 0;
      return;
    }
    const mobile = w <= 560;
    const dCap = lvlNow === 2 ? (mobile ? 72 : 240) : lvlNow === 3 ? (mobile ? 34 : 60) : lvlNow === 4 ? (mobile ? 16 : 28) : (mobile ? 12 : 18);
    const ds = z >= 15 ? 50 : z >= 13 ? 42 : 36;
    const sorted = L.items.slice().sort((a, b) => lodRank(b, z) - lodRank(a, z));
    const dPlaced = [];
    const dlist = DYN.size ? dynList() : [];
    let shown = 0;
    for (const d of sorted) {
      let show = true;
      const p = map.project([d.lng, d.lat]);
      if (p.x < -40 || p.x > w + 40 || p.y < 28 || p.y > h + 40) show = false;
      if (show && activeIntent && !dynMatchesIntent(d)) show = false;
      if (show && d.id !== activeId) {
        if (coveredByDyn(d, dlist) || coveredByCurated(d)) show = false;
      }
      if (show && d.id !== activeId && shown >= dCap) show = false;
      if (show) {
        const bw = z < 15 ? ds + 8 : ds + 26, bh = z < 15 ? ds + 8 : ds + 30;
        const r = { x1: p.x - bw / 2, x2: p.x + bw / 2, y1: p.y - ds / 2 - 4, y2: p.y + bh - ds / 2 };
        for (const q of placed) { if (r.x1 < q.r.x2 + 2 && r.x2 > q.r.x1 - 2 && r.y1 < q.r.y2 + 2 && r.y2 > q.r.y1 - 2) { show = false; break; } }
        if (show) for (const q of dPlaced) { if (r.x1 < q.x2 + 2 && r.x2 > q.x1 - 2 && r.y1 < q.y2 + 2 && r.y2 > q.y1 - 2) { show = false; break; } }
        if (show) { dPlaced.push(r); shown++; }
      }
      if (d.id === activeId) show = true;
      const mk = L.markers.get(d.id);
      if (mk) mk.getElement().classList.toggle('dpin-hidden', !show);
    }
    L.shown = shown;
  }

  // ------------------------------------------------------------ LOD compute per level
  function computeLod() {
    if (!mapReady || !map) return;
    const z = map.getZoom();
    const lv = levelFor(z);
    const L = V5D.lod;
    if (lv !== lvlNow) { lvlNow = lv; updateLevelBadge(lv); }
    if (lv === 1) { if (L.items.length || L.markers.size) lodApply([]); else { L.loading = false; } return; }
    if (!V5D.admin1 || !V5D.top600 || !V5D.citiesIdx) {
      L.loading = true; updateLevelBadge(lv);
      ensureV5Mid();
      return;
    }
    let b;
    try { b = map.getBounds(); } catch (e) { return; }
    const box = boundsBox(b);
    const center = map.getCenter();
    let missing = 0;
    if (lv >= 3) {
      const cities = citiesInView(b);
      cities.slice(0, 8).forEach(c => { if (!V5D.cityCache.has(c.id)) { if (!ensureCity(c.id)) missing++; } });
      const tids = tileIdsForBounds(b);
      tids.forEach(t => { if (!V5D.tileCache.has(t)) { if (!ensureTile(t)) missing++; } });
      if (missing) { L.loading = true; updateLevelBadge(lv); return; }
    }
    let raws = [];
    if (lv === 2) raws = lodL2(z, box, center);
    else if (lv === 3) raws = lodL3(z, box, center);
    else if (lv === 4) raws = lodL4(z, box, center);
    else raws = lodL5(z, box, center);
    lodApply(finishLodItems(raws));
  }

  function lodL2(z, box, center) {
    // v5.1 — 국토 면적 비율 쿼터 (한국 100,210 km² = 1.0×)
    //   rawQuota  = round(base(z) × ratio)                  → 목표 쿼터
    //   softQuota = round(base(z) × min(ratio, √ratio×6))   → 화면 동시 표출 상한
    //   국가별 cap = min(하드상한, softQuota), 수요 = min(cap, 보유 후보)
    //   후보 = country_admin1.json p (admin1 라운드로빈) + world_top600 CC 사진 스팟
    const mobile = window.innerWidth <= 560;
    const wpx = window.innerWidth, hpx = window.innerHeight;
    const globalCap = mobile ? L2_GLOBAL_M : L2_GLOBAL_D;
    const base = l2BaseKR(z);
    const groups = {};
    const g = cc => (groups[cc] = groups[cc] || { pool: [], ccSpots: [] });
    // 1) 면적비례 풀(p) — 이미 admin1 라운드로빈 순서 (모든 시·도 1곳 → 2번째 → …)
    for (const cc in V5D.admin1) {
      const a = V5D.admin1[cc];
      if (!a) continue;
      if (a.p && a.p.length) {
        const e = g(cc);
        for (const r of a.p) {
          if (inBox(r[1], r[2], box, 0.1)) e.pool.push(r);
        }
      } else if (a.r) {
        const e = g(cc);
        for (const r of a.r) {
          if (inBox(r[2], r[3], box, 0.1)) e.pool.push([r[1], r[2], r[3], r[4], r[0] || '0']);
        }
      }
    }
    // 2) world_top600 CC 사진 스팟
    for (const cc in V5D.top600ByCC) {
      for (const s of V5D.top600ByCC[cc]) {
        if (inBox(s.lat, s.lng, box, 0.1)) g(cc).ccSpots.push(s);
      }
    }
    // 3) 국가별 후보 목록 — 풀 순서 유지(라운드로빈) + 28km 내 CC 스팟은 사진 스팟으로 업그레이드
    const out = [];
    for (const cc in groups) {
      const e = groups[cc];
      if (!e.pool.length && !e.ccSpots.length) continue;
      const q = l2Quota(cc, z);
      const cap = Math.min(mobile ? L2_HARD_M : L2_HARD_D, q.soft);
      const used = [];
      const dup = (lat, lng, m) => {
        for (const u of used) {
          if (Math.abs(u[0] - lat) < 0.3 && Math.abs(u[1] - lng) < 0.5 && haversine(u[0], u[1], lat, lng) * 1000 < m) return true;
        }
        return false;
      };
      const cands = [];
      const ccUsed = new Array(e.ccSpots.length).fill(false);
      for (const row of e.pool) {
        const nm = row[0], la = row[1], lo = row[2], gcat = row[3], code = row[4] || '0';
        if (dup(la, lo, 18)) continue;
        let bi = -1, bd = 1e9;
        for (let i = 0; i < e.ccSpots.length; i++) {
          if (ccUsed[i]) continue;
          const s = e.ccSpots[i];
          const d = haversine(la, lo, s.lat, s.lng) * 1000;
          if (d <= 28000 && d < bd) { bd = d; bi = i; }
        }
        if (bi >= 0) {
          ccUsed[bi] = true;
          const s = e.ccSpots[bi];
          used.push([s.lat, s.lng]);
          cands.push({ key: 't:' + s.id, cc: cc, a1: code, name: s.name, name_ko: s.name_ko || '', lat: s.lat, lng: s.lng, cat: s.cat || 'landmark', thumb: s.thumb || '', wiki: s.wiki_url || '', desc: s.desc_short || '', credit: s.src === 'curated' ? 'TapAngle Pick' : 'Wikimedia · CC', score: 232, level: 2, kind: 'landmark' });
        } else {
          used.push([la, lo]);
          cands.push({ key: 'p:' + cc + ':' + la.toFixed(2) + ',' + lo.toFixed(2), cc: cc, a1: code, name: nm, lat: la, lng: lo, geoCat: gcat, wiki: '', desc: '', score: 210, level: 2, kind: 'landmark' });
        }
      }
      for (let i = 0; i < e.ccSpots.length; i++) {
        if (ccUsed[i]) continue;
        const s = e.ccSpots[i];
        if (dup(s.lat, s.lng, 18)) continue;
        let code = '0', bd = 1e9;
        for (const row of e.pool) {
          const d = haversine(row[1], row[2], s.lat, s.lng);
          if (d < bd) { bd = d; code = row[4] || '0'; }
        }
        used.push([s.lat, s.lng]);
        cands.push({ key: 't:' + s.id, cc: cc, a1: code, name: s.name, name_ko: s.name_ko || '', lat: s.lat, lng: s.lng, cat: s.cat || 'landmark', thumb: s.thumb || '', wiki: s.wiki_url || '', desc: s.desc_short || '', credit: s.src === 'curated' ? 'TapAngle Pick' : 'Wikimedia · CC', score: 130, level: 2, kind: 'landmark' });
      }
      if (!cands.length) continue;
      // 실제 화면 안(viewport) 후보만 수요로 인정 — 화면 밖(경계 10% 패드) 후보로 상한을 낭비하지 않음
      let inViewN = 0;
      for (const c of cands) {
        try { const p = map.project([c.lng, c.lat]); if (p && isFinite(p.x) && isFinite(p.y) && p.x >= -20 && p.x <= wpx + 20 && p.y >= 20 && p.y <= hpx + 10) inViewN++; } catch (e) { /* ignore */ }
      }
      const demand = Math.min(cap, inViewN);
      if (demand > 0) out.push({ cc: cc, ratio: q.ratio, raw: q.raw, soft: q.soft, cap: cap, avail: inViewN, demand: demand, cands: cands });
    }
    if (!out.length) { V5D.l2CC = null; V5D.l2Stats = { base: base, countries: 0, demand: 0, allocated: 0, shown: 0 }; return []; }
    // 4) 한 화면 전체 상한 배분 (국가당 최소 1 · 수요^1.5 × √ratio 비례)
    const alloc = l2Alloc(out.map(o => o.demand), out.map(o => Math.sqrt(o.ratio)), globalCap);
    const selected = [];
    let primary = null, primaryN = -1;
    out.forEach((o, i) => {
      const take = alloc[i];
      o.alloc = take;
      if (take <= 0) return;
      const sel = l2SpreadPick(o.cands, take, wpx, hpx);
      o.picked = sel.length;
      if (sel.length > primaryN || (sel.length === primaryN && o.ratio > (primary ? primary.ratio : 0))) { primary = o; primaryN = sel.length; }
      for (const c of sel) { delete c._px; delete c._py; selected.push(c); }
    });
    selected.sort((a, b) => b.score - a.score);
    V5D.l2CC = centerCountryCC() || (primary ? primary.cc : null);
    V5D.l2Stats = {
      base: base, globalCap: globalCap, countries: out.length,
      demand: out.reduce((s, o) => s + o.demand, 0), allocated: alloc.reduce((s, v) => s + v, 0),
      picked: out.reduce((s, o) => s + (o.picked || 0), 0), items: selected.length,
      primary: primary ? { cc: primary.cc, ratio: Math.round(primary.ratio * 10) / 10, raw: primary.raw, soft: primary.soft, cap: primary.cap, avail: primary.avail, demand: primary.demand, alloc: primary.alloc, picked: primary.picked } : null,
      top: out.map(o => ({ cc: o.cc, ratio: Math.round(o.ratio * 10) / 10, raw: o.raw, soft: o.soft, cap: o.cap, avail: o.avail, demand: o.demand, alloc: o.alloc, picked: o.picked || 0 })).sort((a, b) => b.alloc - a.alloc).slice(0, 14)
    };
    return selected;
  }

  function citySpotRaw(c, s, level) {
    return {
      key: 'c:' + s.id, cc: c.country, name: s.name, name_ko: s.name_ko || '', lat: s.lat, lng: s.lng, cat: s.cat || 'landmark',
      thumb: s.thumb || '', wiki: s.wiki_url || '', desc: s.desc_short || '',
      credit: s.thumb ? ((s.src === 'curated' || (s.thumb || '').indexOf('assets/') === 0) ? 'TapAngle Pick' : 'Wikimedia · CC') : 'TapAngle Pick',
      score: 150 + (s.thumb ? 25 : 0) + (s.src === 'curated' ? 15 : 0), level: level, kind: 'landmark', city: c.id
    };
  }
  function tileSpotRaw(tid, t, s, level) {
    return {
      key: 'g:' + tid + ':' + s.i, cc: s.cc, name: s.name, lat: s.lat, lng: s.lng, geoCat: s.gcat, thumb: '', wiki: '', desc: '',
      score: (GEO_CAT[s.gcat] ? 3 : 1) * 4 + (s.gcat === 'CA' || s.gcat === 'HI' ? 8 : 0), level: level, kind: 'landmark'
    };
  }

  function lodL3(z, box, center) {
    const mobile = window.innerWidth <= 560;
    const globalCap = mobile ? 34 : 60;           // v5.1: 화면 밀도에 맞춰 확대 (v5: 24/44)
    const cities = citiesInView(map.getBounds()).slice(0, 8);
    const mpp = metersPerPx(z, center.lat);
    const minM = Math.max(300, mpp * 20);
    const items = [];
    const placedLL = [];
    const dup = (lat, lng, m) => placedLL.some(u => haversine(u[0], u[1], lat, lng) * 1000 < m);
    const take = it => { placedLL.push([it.lat, it.lng]); items.push(it); };
    const pools = [];
    for (const c of cities) {
      const cc = V5D.cityCache.get(c.id);
      if (!cc) continue;
      const spots = cc.spots.filter(s => inBox(s.lat, s.lng, box, 0.05));
      const sorted = spots.slice().sort((a, b) => ((b.thumb ? 1 : 0) - (a.thumb ? 1 : 0)) || ((b.src === 'curated' ? 1 : 0) - (a.src === 'curated' ? 1 : 0)));
      const pick = [];
      for (const s of sorted) {
        if (pick.length >= 14) break;
        if (pick.some(p => haversine(p.lat, p.lng, s.lat, s.lng) * 1000 < minM)) continue;
        pick.push(s);
      }
      if (pick.length) pools.push(pick.map(s => citySpotRaw(c, s, 3)));
    }
    let more = true;
    while (more && items.length < globalCap) {
      more = false;
      for (const pool of pools) {
        if (!pool.length) continue;
        const it = pool.shift();
        if (dup(it.lat, it.lng, minM * 0.6)) continue;
        take(it);
        if (items.length >= globalCap) break;
        more = true;
      }
    }
    if (items.length < globalCap) {
      const tids = tileIdsForBounds(map.getBounds());
      const tiles = tids.map(t => V5D.tileCache.get(t)).filter(Boolean);
      const cand = [];
      for (const t of tiles) for (const s of t.spots) { if (inBox(s.lat, s.lng, box, 0.05)) cand.push(tileSpotRaw(t.id, t, s, 3)); }
      cand.sort((a, b) => (b.score - haversine(center.lat, center.lng, b.lat, b.lng) * 6) - (a.score - haversine(center.lat, center.lng, a.lat, a.lng) * 6));
      for (const it of cand) {
        if (items.length >= globalCap) break;
        if (dup(it.lat, it.lng, minM)) continue;
        take(it);
      }
    }
    return items;
  }

  function lodL4(z, box, center) {
    const mobile = window.innerWidth <= 560;
    const cap = mobile ? 14 : 22;               // v5.1: 9/13 → 14/22
    const mpp = metersPerPx(z, center.lat);
    const minM = Math.max(220, mpp * 30);
    const items = [];
    const placedLL = [];
    const dup = (lat, lng, m) => placedLL.some(u => haversine(u[0], u[1], lat, lng) * 1000 < m);
    const cand = [];
    // city spots inside view (CC thumbnails first)
    const cities = citiesInView(map.getBounds()).slice(0, 4);
    for (const c of cities) {
      const cc = V5D.cityCache.get(c.id);
      if (!cc) continue;
      for (const s of cc.spots) {
        if (!inBox(s.lat, s.lng, box, 0.04)) continue;
        const r = citySpotRaw(c, s, 4);
        const dist = haversine(center.lat, center.lng, s.lat, s.lng) * 1000;
        r.distM = dist; r.score += 60;
        if (dist < 900) r.kind = 'walk';
        cand.push(r);
      }
    }
    // tile spots inside view
    const tids = tileIdsForBounds(map.getBounds());
    const tiles = tids.map(t => V5D.tileCache.get(t)).filter(Boolean);
    for (const t of tiles) for (const s of t.spots) {
      if (!inBox(s.lat, s.lng, box, 0.04)) continue;
      const r = tileSpotRaw(t.id, t, s, 4);
      const dist = haversine(center.lat, center.lng, s.lat, s.lng) * 1000;
      r.distM = dist;
      r.score = r.score * 6 - Math.min(120, dist * 0.02);
      if (dist < 900) r.kind = 'walk';
      cand.push(r);
    }
    cand.sort((a, b) => b.score - a.score);
    for (const it of cand) {
      if (items.length >= cap) break;
      if (dup(it.lat, it.lng, minM)) continue;
      placedLL.push([it.lat, it.lng]); items.push(it);
    }
    return items;
  }

  function lodL5(z, box, center) {
    const mobile = window.innerWidth <= 560;
    const cap = mobile ? 10 : 14;               // v5.1: 8/10 → 10/14
    const wpx = window.innerWidth, hpx = window.innerHeight;
    const mpp = metersPerPx(z, center.lat);
    const diagM = mpp * Math.hypot(wpx, hpx) / 2;
    const radiusM = Math.max(350, Math.min(3200, diagM * 0.85));
    const minM = Math.max(45, mpp * 26);
    const items = [];
    const placedLL = [];
    const dup = (lat, lng, m) => placedLL.some(u => haversine(u[0], u[1], lat, lng) * 1000 < m);
    const cand = [];
    const cities = citiesInView(map.getBounds()).slice(0, 3);
    for (const c of cities) {
      const cc = V5D.cityCache.get(c.id);
      if (!cc) continue;
      for (const s of cc.spots) {
        const dist = haversine(center.lat, center.lng, s.lat, s.lng) * 1000;
        if (dist > radiusM) continue;
        const r = citySpotRaw(c, s, 5);
        r.distM = dist; r.kind = dist < 1200 ? 'walk' : 'landmark';
        cand.push(r);
      }
    }
    const tids = tileIdsForBounds(map.getBounds());
    const tiles = tids.map(t => V5D.tileCache.get(t)).filter(Boolean);
    for (const t of tiles) for (const s of t.spots) {
      const dist = haversine(center.lat, center.lng, s.lat, s.lng) * 1000;
      if (dist > radiusM) continue;
      const r = tileSpotRaw(t.id, t, s, 5);
      r.distM = dist; r.kind = dist < 1200 ? 'walk' : 'landmark';
      cand.push(r);
    }
    // nearest first (photo spots get a small head start so the card has a real picture)
    cand.sort((a, b) => (a.distM - (a.thumb ? 60 : 0)) - (b.distM - (b.thumb ? 60 : 0)));
    for (const it of cand) {
      if (items.length >= cap) break;
      if (dup(it.lat, it.lng, minM)) continue;
      placedLL.push([it.lat, it.lng]); items.push(it);
    }
    return items;
  }

  // ------------------------------------------------------------ live Wikipedia photo for spots without a bundled thumbnail
  function pickWikiPhoto(j) {
    const pages = (j && j.query && j.query.pages) ? Object.keys(j.query.pages).map(k => j.query.pages[k]) : [];
    const cands = [];
    for (const p of pages) {
      const title = String(p.title || '');
      const desc = String(p.description || '').trim();
      if (!wpGood(title, desc)) continue;
      const th = (p.thumbnail && p.thumbnail.source) ? String(p.thumbnail.source) : '';
      const file = p.pageimage || '';
      if (!th || WP_BAD_IMG.test(file || th)) continue;
      const c = (p.coordinates && p.coordinates[0]) || null;
      cands.push({ title: title, desc: desc, thumb: th.split('?')[0], pageid: p.pageid, lat: c ? c.lat : null, lng: c ? c.lon : null });
    }
    return cands.length ? cands[0] : null;
  }
  function fetchWikiThumbNear(lat, lng, radiusM) {
    const langs2 = lang === 'en' ? ['en'] : [lang, 'en'];
    const tryOne = lg => {
      const params = new URLSearchParams({
        action: 'query', format: 'json', origin: '*', generator: 'geosearch',
        ggscoord: lat.toFixed(5) + '|' + lng.toFixed(5), ggsradius: String(Math.round(radiusM)), ggslimit: '10', ggsnamespace: '0',
        prop: 'pageimages|description|coordinates', piprop: 'thumbnail|name', pithumbsize: '960', pilimit: 'max'
      });
      return fetchJson('https://' + lg + '.wikipedia.org/w/api.php?' + params.toString(), { method: 'GET', mode: 'cors' }, 6000, null);
    };
    return tryOne(langs2[0]).then(j => {
      const hit = pickWikiPhoto(j);
      if (hit || langs2.length < 2) return hit;
      return tryOne('en').then(j2 => pickWikiPhoto(j2));
    }).catch(() => null);
  }
  function applyLivePhoto(spot, hit) {
    if (!spot || !hit) return;
    if (!spot.photo) spot.photo = hit.thumb;
    if (!spot.thumb) spot.thumb = hit.thumb;
    if (!spot.credit || spot.src === 'lod') spot.credit = 'Wikimedia · CC';
    if (!spot.desc && hit.desc) spot.desc = hit.desc;
    if (!spot.link && hit.pageid) spot.link = 'https://en.wikipedia.org/?curid=' + hit.pageid;
    V5D.livePhoto.set(spot.id, hit);
    if (spot.src === 'lod') { const mk = V5D.lod.markers.get(spot.id); if (mk) syncLodMarker(spot); }
    if (activeId === spot.id) renderSheet(spot.id);
  }
  function enrichPhoto(spot) {
    if (!spot || spot._enriching || spot.photo || spot.thumb) return;
    const old = cacheGet('ph:' + spot.id);
    if (old) { applyLivePhoto(spot, old); return; }
    spot._enriching = true;
    const rM = spot.src === 'lod' ? (spot.level >= 5 ? 450 : spot.level >= 4 ? 1200 : 3000) : 8000;
    fetchWikiThumbNear(spot.lat, spot.lng, rM).then(hit => {
      spot._enriching = false;
      if (!hit) return;
      cacheSet('ph:' + spot.id, hit);
      applyLivePhoto(spot, hit);
    }).catch(() => { spot._enriching = false; });
  }

  // -------------------------------------------------------------------- boot
  function boot() {
    document.body.classList.add('intro-active');
    detectInitialLang();
    buildCountrySpots();
    bindUI();
    applyLang();
    if (!window.maplibregl) {
      // extremely unlikely: vendor script blocked
      $('#introTag').textContent = 'TapAngle';
      return;
    }
    initMap();
    try { ensureV5Base(); } catch (e) { /* ignore */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

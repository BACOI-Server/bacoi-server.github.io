/* TapAngle v2 — cinematic 3D globe photo-spot map (MapLibre GL JS, no API key) */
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
    if (intent === 'light') list = SPOTS.filter(s => s.time === 'sunrise' || s.time === 'sunset' || s.time === 'golden');
    else if (intent === 'night') list = SPOTS.filter(s => s.time === 'night' || s.time === 'blue');
    else if (intent === 'now') {
      const scored = SPOTS.map(s => ({ s: s, d: circDist(clockHours(s.clock), localHourAt(s.lng)) }));
      scored.sort((a, b) => a.d - b.d);
      let take = scored.filter(x => x.d <= 2.5);
      if (take.length < 3) take = scored.slice(0, 4);
      return take.slice(0, 6).map(x => x.s);
    }
    if (userLoc) {
      list = list.slice().sort((a, b) => haversine(userLoc.lat, userLoc.lng, a.lat, a.lng) - haversine(userLoc.lat, userLoc.lng, b.lat, b.lng));
    } else {
      list = list.slice().sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    }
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
    if (activeIntent === intent) intentCycle = (intentCycle + 1) % list.length; else intentCycle = 0;
    activeIntent = intent;
    const ids = list.map(s => s.id);
    lastContext = { type: 'intent', intent: intent, ids: ids };
    renderIntentBar();
    renderStrip();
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

  // -------------------------------------------------------------------- map
  const SAT = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const SKY = {
    'sky-color': '#071226', 'horizon-color': '#28527f', 'fog-color': '#04060c',
    'sky-horizon-blend': 0.55, 'horizon-fog-blend': 0.55, 'fog-ground-blend': 0.9, 'atmosphere-blend': 0.85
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
      { id: 'bg', type: 'background', paint: { 'background-color': '#04060c' } },
      { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-brightness-max': 0.86, 'raster-saturation': -0.22, 'raster-contrast': 0.08, 'raster-fade-duration': 350 } }
    ]
  };
  let baseMode = 'sat';        // 'sat' (default, cinematic imagery) | 'dark' (clean vector)
  let darkStyleJson = null;

  const GLOBE_CENTER = [16, 22];
  function globeZoom() {
    const w = window.innerWidth, h = window.innerHeight;
    const R = Math.min(0.40 * h, 0.44 * w) * 1.0;
    const z = 1.5 + Math.log2(Math.max(120, R) / 214);
    return Math.max(0.9, Math.min(3.1, z));
  }
  function dockPad() {
    const d = document.querySelector('#dock');
    const dh = d ? d.offsetHeight : 160;
    return { top: 64, bottom: Math.min(dh + 26, Math.round(window.innerHeight * 0.42)), left: 0, right: 0 };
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
    window.__tapangle = { map: map, spots: SPOTS, openSpot: openSpot, closeSpot: closeSpot, setLang: setLang, goToUser: goToUser, goToWorld: goToWorld, refreshPins: updatePinVisibility };
    map.on('load', onMapLoad);
    map.on('move', updatePinVisibility);
    map.on('moveend', onMoveEnd);
    map.on('click', () => { if (activeId) closeSpot(); });
    map.on('error', e => { if (window.console) console.warn('[TapAngle map]', e && e.error ? e.error.message : e); });

    ['pointerdown', 'wheel', 'touchstart'].forEach(ev => {
      map.getCanvas().addEventListener(ev, () => {
        if (spinning) { stopSpin(); wantSpin = false; }
        if (!introDone && !geoResolved) { skipIntro(); }
      }, { passive: true });
    });
    window.addEventListener('resize', () => { if (map) map.resize(); });
  }

  function onMapLoad() {
    mapReady = true;
    createMarkers();
    updatePinVisibility();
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
    map.once('styledata', () => { updatePinVisibility(); });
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

  function updatePinVisibility() {
    if (!mapReady) return;
    const z = map.getZoom();
    const showAll = z >= 4.6;
    const c = map.getCenter();
    const w = window.innerWidth, h = window.innerHeight;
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
      let show = showAll || s.featured;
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
    let last = performance.now();
    const step = now => {
      if (!spinning) return;
      const dt = Math.min(64, now - last) / 16.7;
      last = now;
      const c = map.getCenter();
      let lon = c.lng + 0.16 * dt;
      if (lon > 180) lon -= 360;
      map.setCenter([lon, c.lat]);
      spinRAF = requestAnimationFrame(step);
    };
    spinRAF = requestAnimationFrame(step);
  }
  function stopSpin() {
    spinning = false;
    cancelAnimationFrame(spinRAF);
  }
  function onMoveEnd() {
    try { updatePinVisibility(); } catch (err) { if (window.console) console.error('pinUpdate', err && err.message); }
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
    wantSpin = false;
    map.flyTo({
      center: [c.lng, c.lat], zoom: c.zoom, pitch: c.pitch == null ? 50 : c.pitch, bearing: c.bearing || 0,
      speed: 0.7, curve: 1.7, maxDuration: 3200, essential: true
    });
    renderStrip();
  }
  function goToWorld() {
    lastContext = { type: 'world' };
    activeIntent = null; renderIntentBar();
    wantSpin = true;
    if (activeId) closeSpot();
    map.flyTo({ center: GLOBE_CENTER, zoom: globeZoom(), pitch: 0, bearing: 0, speed: 0.8, curve: 1.5, maxDuration: 2400, essential: true, padding: dockPad() });
    renderStrip();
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
    } else if (d < 400) {
      map.flyTo({ center: [near.s.lng, near.s.lat], zoom: 11.2, pitch: 52, bearing: normBearing(near.s.az), speed: 0.85, curve: 1.6, maxDuration: 2800, essential: true });
    } else {
      map.flyTo({ center: [coords.lng, coords.lat], zoom: 4.3, pitch: 45, bearing: 0, speed: 0.85, curve: 1.6, maxDuration: 2900, essential: true });
    }
  }

  // --------------------------------------------------------------- strip UI
  function cardEl(spot, distKm) {
    const b = document.createElement('button');
    b.type = 'button';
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
      items = lastContext.ids.map(id => ({ s: SPOT_BY_ID[id], d: userLoc ? haversine(userLoc.lat, userLoc.lng, SPOT_BY_ID[id].lat, SPOT_BY_ID[id].lng) : null }));
      const meta = INTENTS.find(i => i.id === lastContext.intent);
      titleText = meta ? U(meta.key) : U('topPicks');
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
    const s = SPOT_BY_ID[id];
    if (!s) return;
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
  function listForSpot(spot, provided) {
    if (provided && provided.length > 1 && provided.indexOf(spot.id) !== -1) return provided.slice();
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
    const nid = activeList[(i + delta + activeList.length) % activeList.length];
    openSpot(nid, { fly: true, list: activeList });
  }
  function openSpot(id, opts) {
    const s = SPOT_BY_ID[id];
    if (!s) return;
    opts = opts || {};
    activeId = id;
    activeList = listForSpot(s, opts.list);
    stopSpin(); wantSpin = false;
    markers.forEach((m, k) => m.getElement().classList.toggle('active', k === id));
    renderSheet(id);
    const sheet = $('#sheet');
    sheet.hidden = false;
    // make sure the opening transition plays
    void sheet.offsetWidth;
    sheet.classList.add('open');
    $('#dock').classList.add('hide');
    if (opts.fly !== false) {
      map.flyTo({
        center: [s.lng, s.lat], zoom: s.zoom, pitch: 58, bearing: normBearing(s.az),
        padding: sheetPadding(), speed: 0.8, curve: 1.5, maxDuration: 2400, essential: true
      });
    }
    try {
      const url = new URL(location.href);
      url.searchParams.set('spot', id);
      url.searchParams.set('lang', lang);
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch (e) { /* ignore */ }
  }
  function closeSpot() {
    if (!activeId) return;
    activeId = null;
    markers.forEach(m => m.getElement().classList.remove('active'));
    const sheet = $('#sheet');
    sheet.classList.remove('open');
    setTimeout(() => { if (!activeId) sheet.hidden = true; }, 480);
    try {
      const url = new URL(location.href);
      url.searchParams.delete('spot');
      if (url.searchParams.get('lang') === lang) url.searchParams.delete('lang');
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch (e) { /* ignore */ }
    $('#dock').classList.remove('hide');
    renderStrip();
  }
  function shareActive() {
    const s = SPOT_BY_ID[activeId];
    if (!s) return;
    const L = s.i18n[lang];
    const url = location.origin + location.pathname + '?spot=' + s.id + '&lang=' + lang;
    const done = () => toast(U('copied'));
    if (navigator.share) {
      navigator.share({ title: 'TapAngle · ' + L.n, text: L.t, url }).catch(err => {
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

  // -------------------------------------------------------------------- boot
  function boot() {
    document.body.classList.add('intro-active');
    detectInitialLang();
    bindUI();
    applyLang();
    if (!window.maplibregl) {
      // extremely unlikely: vendor script blocked
      $('#introTag').textContent = 'TapAngle';
      return;
    }
    initMap();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

/* SpotAngle — 전 세계 포토스팟 & 촬영 각도 가이드 (MVP)
   zero-cost stack: Leaflet + OpenStreetMap/CARTO tiles, static spots.json */
(function () {
  'use strict';

  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  var CONTACT = 'bacoi.io001@gmail.com';
  var PHONE = '054-732-8454';

  /* ───────── i18n UI strings ───────── */
  var I18N = {
    ko: {
      pageTitle: 'SpotAngle 스팟앵글 — 전 세계 포토스팟 & 촬영 각도 가이드',
      metaDesc: '어디에 서서 어느 방향으로 몇 배로 담을까. 영덕 12곳을 포함한 전 세계 33개 포토스팟의 정확한 좌표, 추천 방위·앵글, 시간대, 렌즈 배율, 구도 팁을 지도에서 확인하세요.',
      brandSub: 'Photo Spot Angles',
      worldBtn: '전 세계 보기',
      worldBtnShort: '전 세계',
      btnSat: '위성', btnMap: '지도',
      nearBtn: '내 위치 주변 찾기',
      heroT1: '전 세계 포토스팟 &',
      heroT2: '촬영 각도 가이드',
      heroSub: '정확히 서는 위치, 추천 방위·앵글, 시간대, 렌즈 배율까지 — 지도에서 스팟을 골라 그대로 따라 찍으세요.',
      statSpots: '포토스팟', statCities: '도시', statCountries: '국가', statFree: '무료 지도',
      listAll: '전 세계 포토스팟', listSuffix: ' 포토스팟', listCount: '곳',
      hint: '지도의 빈 곳을 클릭하면 가장 가까운 포토스팟 Top 3를 찾아 드려요',
      nearClickTitle: '클릭한 지점 주변 Top 3', nearMeTitle: '내 위치 주변 Top 3',
      nearClickedAt: '클릭 좌표', nearAccuracy: 'GPS 정확도 ±{m}m',
      ago: '이동', go: '길찾기', naver: '네이버지도', kakao: '카카오맵', google: 'Google Maps',
      reportPoint: '이 좌표 제보하기', reportSpot: '이 포토스팟 정보 수정 · 제보하기', reportNew: '새 포토스팟 제보하기',
      close: '닫기', retry: '다시 시도',
      infoStand: '정확히 서는 위치', infoDir: '추천 방위 · 앵글', infoTime: '추천 시간대',
      infoLens: '렌즈 · 배율', infoTip: '구도 팁', infoCaution: '주의점',
      tilt: '앵글', fov: '화각 ≈ 60°',
      lblParking: '주차', lblDiff: '난이도', lblCoords: '좌표 (Google Maps 검증)',
      coordSrc: '2026-12-24 지오코딩',
      sponsorTitle: '주변 맛집 · 스폰서', sponsorOwnTag: '공식 스폰서', sponsorFlag: '스폰서',
      sponsorFrom: '이 스팟에서 약 {d}', sponsorCall: '전화 예약', sponsorMenu: '대게 코스 · 오션뷰',
      sponsorEmpty: '이 지역의 주변 맛집 · 스폰서 자리가 비어 있습니다.', sponsorInquire: '제휴 문의 →',
      geoDenied: '위치 권한이 거부되었습니다',
      geoHelpDenied: '브라우저 주소창 왼쪽의 자물쇠(또는 ⓘ) 아이콘 → <b>위치</b> → <b>허용</b>으로 바꾼 뒤 다시 눌러 주세요. 아이폰은 설정 &gt; 개인정보 보호 및 보안 &gt; 위치 서비스에서 사용 중인 브라우저의 위치를 켜 주세요.',
      geoTimeout: '위치를 확인하지 못했습니다 (시간 초과)',
      geoHelpTimeout: '실외에서 잠시 후 다시 시도하거나, 지도를 클릭해 가까운 포토스팟을 찾아 보세요.',
      geoUnavailable: '지금은 위치를 사용할 수 없습니다',
      geoHelpUnavailable: '기기의 위치 서비스가 꺼져 있거나 신호가 약합니다. 위치 서비스를 켠 뒤 다시 시도해 주세요.',
      geoUnsupported: '이 브라우저는 위치 기능을 지원하지 않습니다',
      geoHelpUnsupported: '지도를 클릭하면 클릭한 지점에서 가장 가까운 포토스팟 Top 3를 찾아 드립니다.',
      noMap: '지도 스크립트를 불러오지 못했습니다. 네트워크를 확인한 뒤 새로고침해 주세요.',
      loadFail: '데이터(spots.json)를 불러오지 못했습니다. GitHub Pages 주소로 접속해 주세요.',
      footerAboutTitle: 'SpotAngle 소개',
      footerAbout: 'SpotAngle(스팟앵글)은 어디에 서서, 어느 방향으로, 몇 배로 담을지 알려 주는 전 세계 포토스팟 지도입니다. 영덕 12곳을 포함해 9개 도시 33곳의 실제 좌표와 촬영 각도를 수록했고, 도시를 계속 늘려 갑니다.',
      footerRegionsTitle: '수록 지역',
      footerRulesTitle: '원칙 · 확장 · 제휴',
      footerRules: [
        '좌표: Google Maps 지오코딩 2026-12-24 검증',
        '사진: 자체 촬영 사진 + 자체 제작 SVG 구도 가이드만 사용 (타인 사진 무단 수집 0건)',
        '지도 타일: Esri World Street Map(다크 필터) · World Imagery 위성 — API 키·과금 0원 (© Esri, © OpenStreetMap)',
        '확장: spots.json에 국가·도시·좌표·촬영 정보를 추가하면 어느 도시든 자동 표시',
        '제보·제휴: bacoi.io001@gmail.com'
      ],
      footerBottom: '© 2026 SpotAngle · BACOI · 지도 데이터 © OpenStreetMap contributors, © CARTO · 촬영 팁은 현장 상황(날씨·통제·일몰 시각)에 따라 달라질 수 있습니다.',
      mailSubjectSpot: '[SpotAngle] 포토스팟 제보·수정 — ',
      mailSubjectPoint: '[SpotAngle] 좌표 제보 — ',
      mailBodySpot: '포토스팟 제보 / 수정 요청\n\n스팟: {name} ({id})\n좌표: {lat}, {lng}\n지도: {gmap}\n\n· 제보 내용: \n· 추천 방위 / 시간대: \n· 참고 사진·링크: \n',
      mailBodyPoint: '새 포토스팟 좌표 제보\n\n좌표: {lat}, {lng}\n지도: {gmap}\n\n· 스팟 이름: \n· 정확히 서는 위치: \n· 추천 방위 / 시간대 / 배율: \n· 참고 사진·링크: \n',
      time: { sunrise: '일출', golden: '골든아워', blue: '블루아워', night: '야간', day: '낮', all: '사계절' },
      tiltL: { eye: '아이레벨', low: '로우앵글', high: '하이앵글' },
      diffL: { 1: '쉬움', 2: '보통', 3: '어려움' },
      parkL: { free: '무료 주차', public: '공영 주차장', paid: '유료 주차', street: '노상 주차', transit: '대중교통' }
    },
    en: {
      pageTitle: 'SpotAngle — Worldwide photo spots & shooting-angle guide',
      metaDesc: 'Where to stand, which way to face, how wide to shoot. Exact coordinates, compass direction, best time, lens and composition tips for 33 photo spots worldwide, including 12 in Yeongdeok, Korea.',
      brandSub: 'Photo Spot Angles',
      worldBtn: 'World view',
      worldBtnShort: 'World',
      btnSat: 'Satellite', btnMap: 'Map',
      nearBtn: 'Find spots near me',
      heroT1: 'Photo spots &',
      heroT2: 'shooting-angle guide',
      heroSub: 'Exact standing spot, compass direction, best time and lens — pick a spot on the map and shoot it just like this.',
      statSpots: 'photo spots', statCities: 'cities', statCountries: 'countries', statFree: 'free map',
      listAll: 'All photo spots', listSuffix: ' photo spots', listCount: ' spots',
      hint: 'Tap anywhere on the map to find the 3 nearest photo spots',
      nearClickTitle: 'Nearest 3 to your tap', nearMeTitle: 'Nearest 3 to you',
      nearClickedAt: 'Tapped point', nearAccuracy: 'GPS accuracy ±{m}m',
      ago: 'Go', go: 'Directions', naver: 'Naver Map', kakao: 'Kakao Map', google: 'Google Maps',
      reportPoint: 'Suggest this point', reportSpot: 'Report or correct this spot', reportNew: 'Suggest a new photo spot',
      close: 'Close', retry: 'Try again',
      infoStand: 'Where to stand', infoDir: 'Direction · angle', infoTime: 'Best time',
      infoLens: 'Lens / zoom', infoTip: 'Composition tip', infoCaution: 'Watch out',
      tilt: 'Tilt', fov: 'Field of view ≈ 60°',
      lblParking: 'Parking', lblDiff: 'Difficulty', lblCoords: 'Coordinates (Google Maps verified)',
      coordSrc: 'geocoded 2026-12-24',
      sponsorTitle: 'Nearby eats · Sponsor', sponsorOwnTag: 'Official sponsor', sponsorFlag: 'SPONSOR',
      sponsorFrom: 'about {d} from this spot', sponsorCall: 'Call to book', sponsorMenu: 'Crab course · Ocean view',
      sponsorEmpty: 'The nearby-eats / sponsor slot for this area is open.', sponsorInquire: 'Inquire →',
      geoDenied: 'Location permission was denied',
      geoHelpDenied: 'Open the lock (or ⓘ) icon left of the address bar → <b>Location</b> → <b>Allow</b>, then try again. On iPhone: Settings &gt; Privacy &amp; Security &gt; Location Services → enable it for your browser.',
      geoTimeout: 'Could not get your location (timed out)',
      geoHelpTimeout: 'Try again outdoors in a moment, or tap the map to find the nearest photo spots.',
      geoUnavailable: 'Location is unavailable right now',
      geoHelpUnavailable: 'Location services are off or the signal is weak. Turn them on and try again.',
      geoUnsupported: 'This browser does not support location',
      geoHelpUnsupported: 'Tap the map to find the 3 nearest photo spots to the tapped point.',
      noMap: 'The map script could not load. Check your network and reload.',
      loadFail: 'Could not load data (spots.json). Please open the GitHub Pages URL.',
      footerAboutTitle: 'About SpotAngle',
      footerAbout: 'SpotAngle is a worldwide photo-spot map that tells you where to stand, which way to face and how wide to shoot. It covers 33 spots in 9 cities with verified coordinates and shooting angles, including 12 in Yeongdeok — and keeps growing.',
      footerRegionsTitle: 'Cities covered',
      footerRulesTitle: 'Principles · Growth · Partnership',
      footerRules: [
        'Coordinates: geocoded with Google Maps, verified 2026-12-24',
        'Photos: own photography + original SVG composition guides only (no scraped third-party photos)',
        'Map tiles: Esri World Street Map (dark filter) · World Imagery satellite — no API key, zero cost (© Esri, © OpenStreetMap)',
        'Growth: add country, city, coordinates and tip data to spots.json to publish any new city',
        'Reports & partnerships: bacoi.io001@gmail.com'
      ],
      footerBottom: '© 2026 SpotAngle · BACOI · Map data © OpenStreetMap contributors, © CARTO · Tips depend on on-site conditions (weather, closures, sunset time).',
      mailSubjectSpot: '[SpotAngle] Photo spot report — ',
      mailSubjectPoint: '[SpotAngle] Coordinate suggestion — ',
      mailBodySpot: 'Photo spot report / correction\n\nSpot: {name} ({id})\nCoordinates: {lat}, {lng}\nMap: {gmap}\n\n· What to report: \n· Suggested direction / time: \n· Reference photo / link: \n',
      mailBodyPoint: 'New photo spot coordinate suggestion\n\nCoordinates: {lat}, {lng}\nMap: {gmap}\n\n· Spot name: \n· Where exactly to stand: \n· Direction / time / lens: \n· Reference photo / link: \n',
      time: { sunrise: 'Sunrise', golden: 'Golden hour', blue: 'Blue hour', night: 'Night', day: 'Daytime', all: 'All seasons' },
      tiltL: { eye: 'eye level', low: 'low angle', high: 'high angle' },
      diffL: { 1: 'Easy', 2: 'Moderate', 3: 'Hard' },
      parkL: { free: 'Free parking', public: 'Public parking', paid: 'Paid parking', street: 'Street parking', transit: 'Public transit' }
    }
  };

  var KO16 = ['북', '북북동', '북동', '동북동', '동', '동남동', '남동', '남남동', '남', '남남서', '남서', '서남서', '서', '서북서', '북서', '북북서'];
  var EN16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  var KO8 = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
  var EN8 = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

  var TIME_THEME = {
    sunrise: { s1: '#0f1c3a', s2: '#a4435c', s3: '#ff9a63', sea: '#152c4a', ground: '#0c1a2b', orb: '#ffd27a', star: 0 },
    golden: { s1: '#162a4e', s2: '#b5683f', s3: '#ffc06b', sea: '#1a3550', ground: '#11233a', orb: '#ffe2a6', star: 0 },
    blue: { s1: '#071228', s2: '#1f4478', s3: '#4c82c6', sea: '#0f2440', ground: '#0a182a', orb: '#e3eeff', star: 8 },
    night: { s1: '#04070f', s2: '#0c1938', s3: '#1b3160', sea: '#081120', ground: '#050b14', orb: '#eef2ff', star: 26 },
    day: { s1: '#0d2e54', s2: '#3378b8', s3: '#93cdf0', sea: '#164566', ground: '#0f3350', orb: '#fff6cf', star: 0 },
    all: { s1: '#123659', s2: '#448ecb', s3: '#a2d7f2', sea: '#1a4b6a', ground: '#113a52', orb: '#fff6cf', star: 0 }
  };

  var state = {
    lang: 'ko', data: null, spots: [], byId: {}, cities: {}, countries: {},
    city: 'yeongdeok', map: null, markers: {}, markerLayer: null,
    mapLayer: null, satLayer: null, activeLayerKind: 'map', layerMode: 'auto',
    activeSpot: null, clickMarker: null, meMarker: null,
    lastNear: null, geoHelp: null, mapReady: false
  };

  /* ───────── helpers ───────── */
  function t(k) { return I18N[state.lang][k]; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function hash(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) { h = ((h << 5) + h + str.charCodeAt(i)) >>> 0; }
    return h >>> 0;
  }
  function byId(id) { return state.byId[id]; }
  function city(id) { return state.cities[id]; }
  function countryName(s) { return state.countries[s.country][state.lang]; }
  function spotName(s) { return s[state.lang].name; }
  function spotShort(s) { return s[state.lang].short; }
  function sponsorSpot() { return state.byId['yd-ioedaege']; }

  function haversine(a, b) {
    var R = 6371.0088, toR = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
    var la1 = a.lat * toR, la2 = b.lat * toR;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function bearing(a, b) {
    var toR = Math.PI / 180;
    var y = Math.sin((b.lng - a.lng) * toR) * Math.cos(b.lat * toR);
    var x = Math.cos(a.lat * toR) * Math.sin(b.lat * toR) - Math.sin(a.lat * toR) * Math.cos(b.lat * toR) * Math.cos((b.lng - a.lng) * toR);
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }
  function compass16(deg) { return (state.lang === 'ko' ? KO16 : EN16)[Math.round(deg / 22.5) % 16]; }
  function compass8(deg) { return (state.lang === 'ko' ? KO8 : EN8)[Math.round(deg / 45) % 8]; }
  function fmtDist(km) {
    if (km < 1) return { num: String(Math.max(1, Math.round(km * 1000))), unit: 'm' };
    if (km < 10) return { num: km.toFixed(1), unit: 'km' };
    return { num: Math.round(km).toLocaleString('en-US'), unit: 'km' };
  }
  function distStr(km) { var d = fmtDist(km); return d.num + ' ' + d.unit; }
  function shortDist(km) { var d = fmtDist(km); return d.num + d.unit; }

  function setMeta(name, content) {
    var el = document.querySelector('meta[name="' + name + '"]');
    if (el) el.setAttribute('content', content);
    var og = document.querySelector('meta[property="' + name + '"]');
    if (og) og.setAttribute('content', content);
  }

  /* ───────── SVG: viewfinder composition guide ───────── */
  function viewfinderSVG(spot) {
    var h = hash(spot.id);
    var seed = (h % 99991) + 7;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    var az = spot.azimuth;
    var th = TIME_THEME[spot.times[0]] || TIME_THEME.day;
    var hy = spot.tilt === 'low' ? 134 : (spot.tilt === 'high' ? 72 : 102);
    var gid = 'vg-' + spot.id;
    var sunX = 160 + Math.sin(az * Math.PI / 180) * 92;
    var prim = spot.times[0];
    var orbY = prim === 'sunrise' ? hy - 9 : prim === 'golden' ? hy - 30 : prim === 'blue' ? hy - 14 : prim === 'night' ? Math.max(26, hy - 54) : Math.max(24, hy - 58);
    var orbR = prim === 'sunrise' ? 15 : prim === 'night' ? 8 : 11;
    var parts = [];

    parts.push('<svg class="vf" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="' + esc(spotName(spot)) + ' viewfinder guide">');
    parts.push('<defs>');
    parts.push('<linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + th.s1 + '"/><stop offset="0.55" stop-color="' + th.s2 + '"/><stop offset="1" stop-color="' + th.s3 + '"/></linearGradient>');
    parts.push('<linearGradient id="' + gid + '-sea" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + th.sea + '"/><stop offset="1" stop-color="' + th.ground + '"/></linearGradient>');
    parts.push('<radialGradient id="' + gid + '-glow"><stop offset="0" stop-color="' + th.orb + '" stop-opacity=".55"/><stop offset="1" stop-color="' + th.orb + '" stop-opacity="0"/></radialGradient>');
    parts.push('</defs>');
    // sky
    parts.push('<rect x="0" y="0" width="320" height="' + hy + '" fill="url(#' + gid + ')"/>');
    // stars
    for (var i = 0; i < th.star; i++) {
      var sx = (rnd() * 320).toFixed(1), sy = (rnd() * (hy - 12) + 4).toFixed(1), sr = (rnd() * 0.9 + 0.5).toFixed(1);
      parts.push('<circle cx="' + sx + '" cy="' + sy + '" r="' + sr + '" fill="#fff" opacity="' + (0.35 + rnd() * 0.5).toFixed(2) + '"/>');
    }
    // orb glow + orb
    parts.push('<circle cx="' + sunX.toFixed(1) + '" cy="' + orbY.toFixed(1) + '" r="' + (orbR * 3.4).toFixed(1) + '" fill="url(#' + gid + '-glow)"/>');
    parts.push('<circle cx="' + sunX.toFixed(1) + '" cy="' + orbY.toFixed(1) + '" r="' + orbR + '" fill="' + th.orb + '" opacity=".95"/>');
    if (prim === 'night') {
      parts.push('<circle cx="' + (sunX + 4).toFixed(1) + '" cy="' + (orbY - 2).toFixed(1) + '" r="' + (orbR - 1) + '" fill="' + th.s1 + '" opacity=".9"/>');
    }
    // clouds (subtle)
    for (var c = 0; c < 3; c++) {
      var cx = rnd() * 320, cy = 16 + rnd() * Math.max(10, hy - 46), cw = 34 + rnd() * 46;
      parts.push('<ellipse cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" rx="' + cw.toFixed(1) + '" ry="' + (4 + rnd() * 5).toFixed(1) + '" fill="#fff" opacity=".07"/>');
    }
    // sea / ground
    parts.push('<rect x="0" y="' + hy + '" width="320" height="' + (200 - hy) + '" fill="url(#' + gid + '-sea)"/>');
    parts.push('<line x1="0" y1="' + hy + '" x2="320" y2="' + hy + '" stroke="rgba(255,255,255,.55)" stroke-width="1"/>');
    // waves
    for (var w = 0; w < 5; w++) {
      var wy = hy + 8 + w * ((200 - hy) / 6), wx = rnd() * 160, wlen = 40 + rnd() * 70;
      parts.push('<path d="M' + wx.toFixed(0) + ' ' + wy.toFixed(0) + ' q ' + (wlen / 4).toFixed(0) + ' -4 ' + (wlen / 2).toFixed(0) + ' 0 t ' + (wlen / 2).toFixed(0) + ' 0" fill="none" stroke="#fff" stroke-opacity=".15" stroke-width="1.2"/>');
    }
    // horizon reflection of orb
    parts.push('<rect x="' + (sunX - orbR * 0.7).toFixed(1) + '" y="' + hy + '" width="' + (orbR * 1.4).toFixed(1) + '" height="' + Math.min(34, 200 - hy) + '" fill="' + th.orb + '" opacity=".10"/>');

    // subject silhouette on rule-of-thirds column
    var fx = [106, 160, 214][(h >>> 3) % 3];
    var kind = (h >>> 5) % 4;
    var sil = 'rgba(6,12,22,.9)';
    parts.push('<g>');
    if (kind === 0) { // spire / tower
      parts.push('<path d="M' + (fx - 20) + ' ' + hy + ' L' + (fx - 8) + ' ' + (hy - 40) + ' L' + (fx - 3) + ' ' + (hy - 66) + ' L' + fx + ' ' + (hy - 92) + ' L' + (fx + 3) + ' ' + (hy - 66) + ' L' + (fx + 8) + ' ' + (hy - 40) + ' L' + (fx + 20) + ' ' + hy + ' Z" fill="' + sil + '"/>');
      parts.push('<rect x="' + (fx - 12) + '" y="' + (hy - 14) + '" width="24" height="14" fill="' + sil + '"/>');
    } else if (kind === 1) { // bridge
      parts.push('<path d="M' + (fx - 62) + ' ' + hy + ' L' + (fx - 62) + ' ' + (hy - 20) + ' L' + (fx + 62) + ' ' + (hy - 20) + ' L' + (fx + 62) + ' ' + hy + '" fill="none" stroke="' + sil + '" stroke-width="3"/>');
      parts.push('<rect x="' + (fx - 34) + '" y="' + (hy - 58) + '" width="8" height="58" fill="' + sil + '"/>');
      parts.push('<rect x="' + (fx + 26) + '" y="' + (hy - 58) + '" width="8" height="58" fill="' + sil + '"/>');
      parts.push('<path d="M' + (fx - 30) + ' ' + (hy - 52) + ' Q ' + fx + ' ' + (hy - 30) + ' ' + (fx + 26) + ' ' + (hy - 52) + '" fill="none" stroke="' + sil + '" stroke-width="2.5"/>');
    } else if (kind === 2) { // stepped building blocks
      parts.push('<rect x="' + (fx - 30) + '" y="' + (hy - 34) + '" width="18" height="34" fill="' + sil + '"/>');
      parts.push('<rect x="' + (fx - 10) + '" y="' + (hy - 54) + '" width="22" height="54" fill="' + sil + '"/>');
      parts.push('<rect x="' + (fx + 14) + '" y="' + (hy - 26) + '" width="16" height="26" fill="' + sil + '"/>');
    } else { // hill + lighthouse
      parts.push('<path d="M' + (fx - 46) + ' ' + hy + ' Q ' + (fx - 12) + ' ' + (hy - 34) + ' ' + (fx + 16) + ' ' + (hy - 22) + ' Q ' + (fx + 34) + ' ' + (hy - 14) + ' ' + (fx + 50) + ' ' + hy + ' Z" fill="' + sil + '"/>');
      parts.push('<rect x="' + (fx - 2) + '" y="' + (hy - 52) + '" width="7" height="30" fill="' + sil + '"/>');
      parts.push('<rect x="' + (fx - 5) + '" y="' + (hy - 60) + '" width="13" height="9" fill="' + sil + '"/>');
    }
    parts.push('</g>');

    // rule-of-thirds grid
    parts.push('<g stroke="rgba(255,255,255,.26)" stroke-width="1" stroke-dasharray="4 4">' +
      '<line x1="106.7" y1="0" x2="106.7" y2="200"/><line x1="213.3" y1="0" x2="213.3" y2="200"/>' +
      '<line x1="0" y1="66.7" x2="320" y2="66.7"/><line x1="0" y1="133.3" x2="320" y2="133.3"/></g>');

    // focus bracket at rule-of-thirds intersection nearest subject
    var focusX = fx, focusY = Math.max(18, hy - 60);
    parts.push('<g stroke="#ff7a59" stroke-width="1.8" fill="none" opacity=".95">' +
      '<path d="M' + (focusX - 16) + ' ' + (focusY - 9) + ' v-7 h7 M' + (focusX + 16) + ' ' + (focusY - 9) + ' v-7 h-7 M' + (focusX - 16) + ' ' + (focusY + 9) + ' v7 h7 M' + (focusX + 16) + ' ' + (focusY + 9) + ' v7 h-7"/></g>');

    // viewfinder corner brackets
    parts.push('<g stroke="#fff" stroke-opacity=".85" stroke-width="2" fill="none" stroke-linecap="round">' +
      '<path d="M8 24 V8 H24"/><path d="M296 8 H312 V24"/><path d="M312 176 V192 H296"/><path d="M24 192 H8 V176"/></g>');

    // lens text bottom-left
    parts.push('<text x="16" y="185" font-size="10.5" font-weight="700" fill="rgba(255,255,255,.92)" stroke="rgba(0,0,0,.55)" stroke-width="3" paint-order="stroke">' + esc(spot.lens) + '</text>');

    // mini compass top-right
    var rad = az * Math.PI / 180;
    parts.push('<g class="vf-compass" transform="translate(286,39)">' +
      '<circle r="20" fill="rgba(8,12,18,.62)" stroke="rgba(255,255,255,.35)" stroke-width="1"/>' +
      '<text x="0" y="-11.5" text-anchor="middle" font-size="6.5" font-weight="800" fill="#ff9a78">N</text>' +
      '<text x="12" y="2.5" text-anchor="middle" font-size="6" font-weight="700" fill="rgba(255,255,255,.7)">E</text>' +
      '<text x="0" y="15.5" text-anchor="middle" font-size="6" font-weight="700" fill="rgba(255,255,255,.7)">S</text>' +
      '<text x="-12" y="2.5" text-anchor="middle" font-size="6" font-weight="700" fill="rgba(255,255,255,.7)">W</text>' +
      '<line x1="0" y1="0" x2="' + (16 * Math.sin(rad)).toFixed(1) + '" y2="' + (-16 * Math.cos(rad)).toFixed(1) + '" stroke="#ff7a59" stroke-width="2.6" stroke-linecap="round"/>' +
      '<circle cx="' + (16 * Math.sin(rad)).toFixed(1) + '" cy="' + (-16 * Math.cos(rad)).toFixed(1) + '" r="2.4" fill="#fff"/>' +
      '<circle r="1.8" fill="#fff"/></g>');

    parts.push('</svg>');
    return parts.join('');
  }

  /* ───────── SVG: compass / FOV diagram ───────── */
  function compassSVG(az) {
    var ticks = '';
    for (var i = 0; i < 24; i++) {
      var a = i * 15 * Math.PI / 180, major = i % 6 === 0;
      var r1 = 38, r2 = major ? 33.5 : 35.8;
      ticks += '<line class="c-tick' + (major ? ' major' : '') + '" x1="' + (50 + r1 * Math.sin(a)).toFixed(1) + '" y1="' + (50 - r1 * Math.cos(a)).toFixed(1) + '" x2="' + (50 + r2 * Math.sin(a)).toFixed(1) + '" y2="' + (50 - r2 * Math.cos(a)).toFixed(1) + '"/>';
    }
    return '<svg class="compass" viewBox="0 0 100 100" role="img" aria-label="azimuth ' + az + ' degrees">' +
      '<circle class="c-ring" cx="50" cy="50" r="38"/>' + ticks +
      '<text class="c-n" x="50" y="6.8">N</text>' +
      '<text class="c-l" x="93.5" y="53">E</text>' +
      '<text class="c-l" x="50" y="98.5">S</text>' +
      '<text class="c-l" x="6.5" y="53">W</text>' +
      '<g transform="rotate(' + az + ' 50 50)">' +
      '<path class="c-fov" d="M50 50 L32.2 16.5 A38 38 0 0 1 67.8 16.5 Z"/>' +
      '<line class="c-needle" x1="50" y1="50" x2="50" y2="14"/>' +
      '<circle class="c-tip" cx="50" cy="14" r="3.2"/>' +
      '</g>' +
      '<circle cx="50" cy="50" r="11.5" fill="#0b1018" stroke="rgba(255,255,255,.8)" stroke-width="1.2"/>' +
      '<text class="c-deg" x="50" y="53">' + az + '°</text>' +
      '</svg>';
  }

  /* ───────── map links / mailto ───────── */
  function naverLink(s) { return 'https://map.naver.com/p/search/' + encodeURIComponent(s.lat + ',' + s.lng); }
  function kakaoLink(s) { return 'https://map.kakao.com/link/map/' + encodeURIComponent(spotName(s)) + ',' + s.lat + ',' + s.lng; }
  function googleLink(s) { return 'https://www.google.com/maps/search/?api=1&query=' + s.lat + ',' + s.lng; }
  function googleDirLink(s, origin) {
    var u = 'https://www.google.com/maps/dir/?api=1&destination=' + s.lat + ',' + s.lng;
    if (origin) u += '&origin=' + origin.lat + ',' + origin.lng;
    return u;
  }
  function mapLinksHTML(s, origin) {
    return '<a class="link-btn naver" href="' + naverLink(s) + '" target="_blank" rel="noopener">' + esc(t('naver')) + '</a>' +
      '<a class="link-btn kakao" href="' + kakaoLink(s) + '" target="_blank" rel="noopener">' + esc(t('kakao')) + '</a>' +
      '<a class="link-btn gmap" href="' + googleLink(s) + '" target="_blank" rel="noopener">' + esc(t('google')) + '</a>' +
      '<a class="link-btn" href="' + googleDirLink(s, origin) + '" target="_blank" rel="noopener">🧭 ' + esc(t('go')) + '</a>';
  }
  function mailtoSpot(s) {
    var body = t('mailBodySpot').replace('{name}', spotName(s)).replace('{id}', s.id).replace('{lat}', s.lat).replace('{lng}', s.lng).replace('{gmap}', googleLink(s));
    return 'mailto:' + CONTACT + '?subject=' + encodeURIComponent(t('mailSubjectSpot') + spotName(s)) + '&body=' + encodeURIComponent(body);
  }
  function mailtoPoint(o) {
    var g = 'https://www.google.com/maps/search/?api=1&query=' + o.lat.toFixed(6) + ',' + o.lng.toFixed(6);
    var body = t('mailBodyPoint').replace('{lat}', o.lat.toFixed(6)).replace('{lng}', o.lng.toFixed(6)).replace('{gmap}', g);
    return 'mailto:' + CONTACT + '?subject=' + encodeURIComponent(t('mailSubjectPoint') + o.lat.toFixed(5) + ', ' + o.lng.toFixed(5)) + '&body=' + encodeURIComponent(body);
  }

  /* ───────── header / chips / hero ───────── */
  function updateHeroStats() {
    var el = $('#heroStats');
    if (!el || !state.data) return;
    var cityCount = state.data.meta.cities.length - 1;
    var countryCount = Object.keys(state.countries).length;
    el.innerHTML = '<span class="stat"><b>' + state.spots.length + '</b> ' + esc(t('statSpots')) + '</span>' +
      '<span class="stat"><b>' + cityCount + '</b> ' + esc(t('statCities')) + '</span>' +
      '<span class="stat"><b>' + countryCount + '</b> ' + esc(t('statCountries')) + '</span>' +
      '<span class="stat"><b>₩0</b> ' + esc(t('statFree')) + '</span>';
  }

  function renderChips() {
    var wrap = $('#chips');
    wrap.innerHTML = '';
    state.data.meta.cities.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (state.city === c.id ? ' active' : '');
      b.setAttribute('data-city', c.id);
      if (c.id === 'world') {
        b.innerHTML = '<span class="globe">🌍</span><span>' + esc(c[state.lang]) + '</span><span class="cnt">' + state.spots.length + '</span>';
      } else {
        var n = state.spots.filter(function (s) { return s.cityId === c.id; }).length;
        b.innerHTML = '<i class="dot" style="--c:' + c.color + '"></i><span>' + esc(c[state.lang]) + '</span><span class="cnt">' + n + '</span>';
      }
      b.addEventListener('click', function () { selectCity(c.id); });
      wrap.appendChild(b);
    });
    updateWorldBtn();
  }

  function updateWorldBtn() {
    var wb = $('#worldBtn');
    if (!wb) return;
    var world = state.city === 'world';
    wb.classList.toggle('active', world);
    wb.innerHTML = '<span class="globe">🌍</span><span class="label-long">' + esc(world ? t('worldBtnShort') : t('worldBtn')) + '</span>';
  }

  /* ───────── map ───────── */
  function cityColor(id) { return (state.cities[id] || {}).color || '#ff7a59'; }

  function markerIcon(spot) {
    var html = '<div class="pin" style="--c:' + cityColor(spot.cityId) + '" data-pin="' + spot.id + '">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M3 8.5 5.5 6h3L10 4h4l1.5 2h3L21 8.5V18a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18Z"/>' +
      '<circle cx="12" cy="13" r="3.2"/></svg></div>';
    return L.divIcon({ className: 'sa-pin-wrap', html: html, iconSize: [30, 30], iconAnchor: [15, 15], tooltipAnchor: [0, -17] });
  }

  function renderMarkers() {
    if (!state.map || !window.L) return;
    if (state.markerLayer) state.markerLayer.clearLayers();
    else state.markerLayer = L.layerGroup().addTo(state.map);
    state.markers = {};
    state.spots.forEach(function (s) {
      var m = L.marker([s.lat, s.lng], { icon: markerIcon(s), riseOnHover: true, keyboard: false });
      m.bindTooltip(spotName(s), { direction: 'top', className: 'pin-label', opacity: 1, offset: [0, -4] });
      m.on('click', function (e) { if (e && e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent); openSpot(s.id); });
      m.addTo(state.markerLayer);
      state.markers[s.id] = m;
    });
    highlightPin(state.activeSpot);
  }

  function highlightPin(id) {
    $$('.pin.active').forEach(function (el) { el.classList.remove('active'); });
    if (id && state.markers[id]) {
      var m = state.markers[id];
      var el = m.getElement();
      if (el) { var p = el.querySelector('.pin'); if (p) p.classList.add('active'); }
    }
  }

  function initMap() {
    if (!window.L) { showToast(t('noMap')); return; }
    state.map = L.map('map', { zoomControl: false, minZoom: 1, maxZoom: 19, zoomSnap: 0.5, worldCopyJump: false });
    state.map.setView([36.43, 129.40], 10);
    state.map.attributionControl.setPrefix(false);
    state.mapLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19, minZoom: 1, className: 'street-tiles',
      attribution: 'Tiles &copy; <a href="https://www.esri.com/" target="_blank" rel="noopener">Esri</a> — Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    });
    state.satLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19, minZoom: 1, className: 'sat-tiles',
      attribution: 'Imagery &copy; <a href="https://www.esri.com/" target="_blank" rel="noopener">Esri</a>, Maxar, Earthstar Geographics'
    });
    applyLayer('map');
    L.control.zoom({ position: 'bottomright' }).addTo(state.map);
    state.map.on('click', onMapClick);
    state.map.on('zoomend', function () {
      if (state.layerMode === 'auto' && state.map) applyLayer(state.map.getZoom() >= 14 ? 'sat' : 'map');
    });
    state.map.on('dragstart zoomstart', function () {
      var hint = $('#mapHint'); if (hint) hint.classList.add('hide');
    });
    var lb = $('#layerBtn');
    if (lb) lb.addEventListener('click', function () {
      state.layerMode = state.activeLayerKind === 'sat' ? 'map' : 'sat';
      applyLayer(state.layerMode);
    });
    state.mapReady = true;
    renderMarkers();
    setTimeout(function () { if (state.map) state.map.invalidateSize(); }, 250);
  }

  function applyLayer(kind) {
    if (!state.map || !state.mapLayer || !state.satLayer) return;
    kind = kind === 'sat' ? 'sat' : 'map';
    if (kind === 'sat') {
      if (state.map.hasLayer(state.mapLayer)) state.map.removeLayer(state.mapLayer);
      if (!state.map.hasLayer(state.satLayer)) state.satLayer.addTo(state.map);
    } else {
      if (state.map.hasLayer(state.satLayer)) state.map.removeLayer(state.satLayer);
      if (!state.map.hasLayer(state.mapLayer)) state.mapLayer.addTo(state.map);
    }
    state.activeLayerKind = kind;
    updateLayerBtn();
  }
  function updateLayerBtn() {
    var b = $('#layerBtn'); if (!b) return;
    var sat = state.activeLayerKind === 'sat';
    b.innerHTML = sat ? ('🗺 <span>' + esc(t('btnMap')) + '</span>') : ('🛰 <span>' + esc(t('btnSat')) + '</span>');
    b.setAttribute('aria-pressed', sat ? 'true' : 'false');
  }

  function focusCity(id, opts) {
    opts = opts || {};
    state.city = id;
    state.layerMode = 'auto';
    state.activeSpot = null;
    clearClickMarker();
    hideNear();
    $$('#chips .chip').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-city') === id); });
    updateWorldBtn();
    renderList();
    if (state.map) {
      if (id === 'world') {
        applyLayer('map');
        var all = L.latLngBounds(state.spots.map(function (s) { return [s.lat, s.lng]; })).pad(0.12);
        state.map.flyToBounds(all, { padding: [26, 26], maxZoom: 3, duration: 0.9 });
      } else {
        var c = city(id);
        var pts = state.spots.filter(function (s) { return s.cityId === id; }).map(function (s) { return [s.lat, s.lng]; });
        if (pts.length === 1) state.map.flyTo(pts[0], c.zoom + 1, { duration: 0.8 });
        else if (pts.length) state.map.flyToBounds(L.latLngBounds(pts).pad(0.22), { maxZoom: c.zoom + 1.5, duration: 0.85 });
        else state.map.flyTo(c.center, c.zoom, { duration: 0.8 });
      }
    }
  }
  function selectCity(id) { focusCity(id); }

  function clearClickMarker() {
    if (state.clickMarker && state.map) { state.map.removeLayer(state.clickMarker); state.clickMarker = null; }
  }
  function hideNear() {
    var p = $('#nearPanel'); if (p) { p.hidden = true; p.innerHTML = ''; }
    state.lastNear = null; state.geoHelp = null;
    var hint = $('#mapHint'); if (hint) hint.classList.remove('hide');
  }

  function onMapClick(e) {
    if (!e || !e.latlng) return;
    var o = { lat: e.latlng.lat, lng: e.latlng.lng };
    state.geoHelp = null;
    clearClickMarker();
    if (window.L) {
      state.clickMarker = L.marker([o.lat, o.lng], {
        icon: L.divIcon({ className: 'sa-click-wrap', html: '<div class="click-ring"></div>', iconSize: [26, 26], iconAnchor: [13, 13] }),
        interactive: false, zIndexOffset: 900
      }).addTo(state.map);
    }
    var hint = $('#mapHint'); if (hint) hint.classList.add('hide');
    showNear(o, 'click');
  }

  /* ───────── near panel ───────── */
  function nearestTo(origin, n) {
    return state.spots.map(function (s) {
      return { s: s, km: haversine(origin, s), br: bearing(origin, s) };
    }).sort(function (a, b) { return a.km - b.km; }).slice(0, n);
  }

  function showNear(origin, kind, meta) {
    state.lastNear = { origin: origin, kind: kind, meta: meta || {} };
    state.geoHelp = null;
    var panel = $('#nearPanel');
    var top = nearestTo(origin, 3);
    var html = '<div class="near-head"><div class="near-title">' + esc(kind === 'me' ? t('nearMeTitle') : t('nearClickTitle')) +
      '<small>' + (kind === 'me'
        ? (meta && meta.accuracy ? esc(t('nearAccuracy').replace('{m}', Math.round(meta.accuracy))) : '') + ' · ' + origin.lat.toFixed(4) + ', ' + origin.lng.toFixed(4)
        : t('nearClickedAt') + ' ' + origin.lat.toFixed(4) + ', ' + origin.lng.toFixed(4)) +
      '</small></div><button type="button" class="icon-btn" data-action="close-near" aria-label="' + esc(t('close')) + '">✕</button></div>';
    top.forEach(function (x, i) {
      var d = fmtDist(x.km);
      html += '<div class="near-item" data-spot="' + x.s.id + '" role="button" tabindex="0">' +
        '<div class="near-rank">' + (i + 1) + '</div>' +
        '<div><div class="near-name">' + esc(spotName(x.s)) + '</div>' +
        '<div class="near-sub">' + esc(city(x.s.cityId)[state.lang]) + ' · ' + esc(compass16(x.br)) + ' ' + Math.round(x.br) + '° · ' + esc(x.s[state.lang].dir) + '</div>' +
        '<div class="near-links">' +
        '<a href="' + googleDirLink(x.s, origin) + '" target="_blank" rel="noopener">🧭 ' + esc(t('go')) + '</a>' +
        '<a href="' + naverLink(x.s) + '" target="_blank" rel="noopener">' + esc(t('naver')) + '</a>' +
        '<a href="' + kakaoLink(x.s) + '" target="_blank" rel="noopener">' + esc(t('kakao')) + '</a>' +
        '</div></div>' +
        '<div class="near-dist">' + esc(d.num) + '<small>' + esc(d.unit) + ' · ' + esc(compass16(x.br)) + '</small></div>' +
        '</div>';
    });
    html += '<div class="near-foot"><span class="note">' + (state.lang === 'ko' ? '스팟을 누르면 정확한 위치·방위·배율이 열립니다' : 'Tap a spot for exact position, angle and lens') + '</span>';
    if (kind === 'click') html += '<a class="near-report" href="' + mailtoPoint(origin) + '">📸 ' + esc(t('reportPoint')) + '</a>';
    html += '</div>';
    panel.innerHTML = html;
    panel.hidden = false;
    bindNearPanel();
  }

  function showGeoHelp(code) {
    state.geoHelp = code;
    state.lastNear = null;
    var panel = $('#nearPanel');
    var title = code === 'denied' ? t('geoDenied') : code === 'timeout' ? t('geoTimeout') : code === 'unavailable' ? t('geoUnavailable') : t('geoUnsupported');
    var help = code === 'denied' ? t('geoHelpDenied') : code === 'timeout' ? t('geoHelpTimeout') : code === 'unavailable' ? t('geoHelpUnavailable') : t('geoHelpUnsupported');
    panel.innerHTML = '<div class="near-head"><div class="near-title">📍 ' + esc(title) + '</div>' +
      '<button type="button" class="icon-btn" data-action="close-near" aria-label="' + esc(t('close')) + '">✕</button></div>' +
      '<div class="geo-help">' + help + '</div>' +
      '<div class="near-foot"><span class="note">' + (state.lang === 'ko' ? '지도를 클릭해도 가까운 스팟을 찾을 수 있어요' : 'You can also tap the map to find nearby spots') + '</span>' +
      '<button type="button" class="near-report" data-action="retry">📍 ' + esc(t('retry')) + '</button></div>';
    panel.hidden = false;
    bindNearPanel();
    showToast(title);
  }

  function bindNearPanel() {
    var panel = $('#nearPanel');
    panel.onclick = function (e) {
      var act = e.target.closest('[data-action]');
      if (act) {
        var a = act.getAttribute('data-action');
        if (a === 'close-near') hideNear();
        else if (a === 'retry') locate();
        return;
      }
      if (e.target.closest('a')) return;
      var item = e.target.closest('.near-item');
      if (item) openSpot(item.getAttribute('data-spot'));
    };
    panel.onkeydown = function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var item = e.target.closest('.near-item');
      if (item) { e.preventDefault(); openSpot(item.getAttribute('data-spot')); }
    };
  }

  function locate() {
    if (!('geolocation' in navigator)) { showGeoHelp('unsupported'); return; }
    var btn = $('#nearBtn');
    if (btn) { btn.classList.add('loading'); btn.innerHTML = '📡 <span>' + (state.lang === 'ko' ? '위치 확인 중…' : 'Locating…') + '</span>'; }
    navigator.geolocation.getCurrentPosition(function (pos) {
      if (btn) btn.classList.remove('loading');
      updateNearBtn();
      var c = pos.coords, o = { lat: c.latitude, lng: c.longitude };
      if (state.map && window.L) {
        if (state.meMarker) state.map.removeLayer(state.meMarker);
        state.meMarker = L.marker([o.lat, o.lng], {
          icon: L.divIcon({ className: 'sa-me-wrap', html: '<div class="me-dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }),
          interactive: false, zIndexOffset: 1000
        }).addTo(state.map);
        clearClickMarker();
        state.map.flyTo([o.lat, o.lng], 11, { duration: 0.9 });
      }
      var hint = $('#mapHint'); if (hint) hint.classList.add('hide');
      showNear(o, 'me', { accuracy: c.accuracy });
    }, function (err) {
      if (btn) btn.classList.remove('loading');
      updateNearBtn();
      var code = err && err.code === 1 ? 'denied' : err && err.code === 3 ? 'timeout' : 'unavailable';
      showGeoHelp(code);
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }

  function updateNearBtn() {
    var btn = $('#nearBtn');
    if (btn) { btn.classList.remove('loading'); btn.innerHTML = '📍 <span>' + esc(t('nearBtn')) + '</span>'; }
  }

  /* ───────── list / cards ───────── */
  function renderList() {
    var list = state.spots.filter(function (s) { return state.city === 'world' || s.cityId === state.city; });
    var cardsEl = $('#cards');
    var titleEl = $('#listTitle'), metaEl = $('#listMeta');
    if (state.city === 'world') {
      titleEl.textContent = t('listAll');
    } else {
      titleEl.textContent = city(state.city)[state.lang] + t('listSuffix');
    }
    metaEl.textContent = list.length + t('listCount');
    if (!list.length) {
      cardsEl.innerHTML = '<div class="empty">' + (state.lang === 'ko' ? '이 도시의 포토스팟이 아직 없습니다. 첫 제보를 보내 주세요!' : 'No spots in this city yet. Send the first suggestion!') + '</div>';
      return;
    }
    cardsEl.innerHTML = list.map(cardHTML).join('');
  }

  function cardHTML(s) {
    var c = city(s.cityId);
    var visual = s.photo
      ? '<img src="' + esc(s.photo) + '" alt="' + esc(spotName(s)) + '" loading="lazy">'
      : viewfinderSVG(s);
    var times = s.times.slice(0, 3).map(function (k) { return t('time')[k]; }).join(' · ');
    return '<article class="card" data-id="' + s.id + '" role="button" tabindex="0" aria-label="' + esc(spotName(s)) + '">' +
      '<div class="card-visual">' + visual +
      '<span class="city-tag"><i class="dot" style="--c:' + c.color + '"></i>' + esc(c[state.lang]) + ' · ' + esc(countryName(s)) + '</span>' +
      (s.sponsor ? '<span class="sponsor-flag">' + esc(state.lang === 'ko' ? '스폰서' : 'SPONSOR') + '</span>' : '') +
      '<span class="az-badge">' + esc(compass8(s.azimuth)) + ' ' + s.azimuth + '°</span>' +
      '</div>' +
      '<div class="card-body">' +
      '<h3>' + esc(spotName(s)) + '</h3>' +
      '<p class="short">' + esc(spotShort(s)) + '</p>' +
      '<div class="card-meta"><span>🕒 ' + esc(times) + '</span><span>🔭 ' + esc(s.lens) + '</span></div>' +
      '<span class="card-more">' + (state.lang === 'ko' ? '방위 · 구도 자세히 보기' : 'See angle & composition') + ' →</span>' +
      '</div></article>';
  }

  /* ───────── detail sheet ───────── */
  function diffDots(n) {
    var out = '';
    for (var i = 1; i <= 3; i++) out += '<span class="' + (i <= n ? 'dot-on' : 'dot-off') + '"></span>';
    return out;
  }

  function sponsorHTML(s) {
    var sp = sponsorSpot();
    var lang = state.lang;
    var km = haversine(s, sp);
    var spName = lang === 'ko' ? '이오대게 하저점' : 'Iodaege Hajeo';
    if (s.sponsor) {
      return '<div class="sponsor"><div class="sponsor-head"><span class="sponsor-tag">★ ' + esc(t('sponsorOwnTag')) + '</span><span class="sponsor-tag" style="color:#c9d4e2">' + esc(t('sponsorMenu')) + '</span></div>' +
        '<h3>' + esc(spName) + '</h3>' +
        '<p>' + (lang === 'ko' ? '경북 영덕군 강구면 영덕대게로 451, 1층 · 통창 오션뷰 대게 코스 · 매장 앞 무료 주차' : '451 Yeongdeokdaege-ro, Ganggu-myeon, Yeongdeok · ocean-view crab course · free parking in front') + '</p>' +
        '<div class="links">' +
        '<a class="link-btn tel" href="tel:' + PHONE + '">☎ ' + PHONE + '</a>' +
        '<a class="link-btn naver" href="' + naverLink(sp) + '" target="_blank" rel="noopener">' + esc(t('naver')) + '</a>' +
        '<a class="link-btn kakao" href="' + kakaoLink(sp) + '" target="_blank" rel="noopener">' + esc(t('kakao')) + '</a>' +
        '<a class="link-btn gmap" href="' + googleLink(sp) + '" target="_blank" rel="noopener">' + esc(t('google')) + '</a>' +
        '</div>' +
        '<div class="mini-gallery">' +
        '<img src="assets/photos/ioedaege-daege.jpg" alt="' + esc(lang === 'ko' ? '대게찜 한 상' : 'Steamed crab table') + '" loading="lazy">' +
        '<img src="assets/photos/ioedaege-terrace.jpg" alt="' + esc(lang === 'ko' ? '오션뷰 테라스' : 'Ocean-view terrace') + '" loading="lazy">' +
        '</div></div>';
    }
    if (s.cityId === 'yeongdeok') {
      return '<div class="sponsor"><div class="sponsor-head"><span class="sponsor-tag">🍽 ' + esc(t('sponsorTitle')) + '</span><span class="sponsor-tag" style="color:#c9d4e2">' + esc(t('sponsorFrom').replace('{d}', shortDist(km))) + '</span></div>' +
        '<h3>' + esc(spName) + '</h3>' +
        '<p>' + (lang === 'ko' ? '영덕대게로 451, 1층 · 바다 보며 즐기는 대게 코스 · 매장 앞 무료 주차' : '451 Yeongdeokdaege-ro · ocean-view crab course · free parking in front') + '</p>' +
        '<div class="links">' +
        '<a class="link-btn tel" href="tel:' + PHONE + '">☎ ' + PHONE + '</a>' +
        '<a class="link-btn naver" href="' + naverLink(sp) + '" target="_blank" rel="noopener">' + esc(t('naver')) + '</a>' +
        '<a class="link-btn gmap" href="' + googleLink(sp) + '" target="_blank" rel="noopener">' + esc(t('google')) + '</a>' +
        '</div></div>';
    }
    return '<div class="sponsor-empty"><p>🍽 ' + esc(t('sponsorTitle')) + ' — ' + esc(t('sponsorEmpty')) + '</p>' +
      '<a href="mailto:' + CONTACT + '?subject=' + encodeURIComponent('[SpotAngle] Sponsor inquiry — ' + city(s.cityId).en) + '">' + esc(t('sponsorInquire')) + '</a></div>';
  }

  function openSpot(id) {
    var s = byId(id);
    if (!s) return;
    state.activeSpot = id;
    highlightPin(id);
    var lang = state.lang, c = city(s.cityId), Ls = s[lang];
    var modal = $('#modal');
    var visual = s.photo
      ? '<img src="' + esc(s.photo) + '" alt="' + esc(Ls.name) + '">'
      : viewfinderSVG(s);
    var timesList = s.times.map(function (k) { return t('time')[k]; }).join(' · ');
    var html = '<div class="modal-backdrop" data-close="1"></div>' +
      '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(Ls.name) + '">' +
      '<div class="sheet-visual">' + visual +
      '<button type="button" class="sheet-close" data-close="1" aria-label="' + esc(t('close')) + '">✕</button>' +
      '<div class="sheet-kicker"><span class="pill">' + esc(c[lang]) + ' · ' + esc(countryName(s)) + '</span>' +
      '<span class="pill">' + esc(Ls.dir) + '</span><span class="pill">' + s.azimuth + '°</span></div>' +
      '</div>' +
      '<div class="sheet-body">' +
      '<h2>' + esc(Ls.name) + '</h2>' +
      '<p class="short">' + esc(Ls.short) + '</p>' +
      '<div class="info-grid">' +
      '<div class="info span2"><div class="lbl">📍 ' + esc(t('infoStand')) + '</div><div class="val">' + esc(Ls.stand) + '</div></div>' +
      '<div class="info dir"><div><div class="lbl">🧭 ' + esc(t('infoDir')) + '</div><div class="val">' + esc(Ls.dir) +
      '<br><span style="color:var(--muted);font-size:12px">' + esc(t('tilt')) + ': ' + esc(t('tiltL')[s.tilt]) + ' · ' + esc(t('fov')) + '</span></div></div>' +
      compassSVG(s.azimuth) + '</div>' +
      '<div class="info"><div class="lbl">🕒 ' + esc(t('infoTime')) + '</div><div class="val">' + esc(timesList) + '</div></div>' +
      '<div class="info"><div class="lbl">🔭 ' + esc(t('infoLens')) + '</div><div class="val"><b>' + esc(s.lens) + '</b><br>' + esc(Ls.lensTip) + '</div></div>' +
      '<div class="info span2"><div class="lbl">🖼 ' + esc(t('infoTip')) + '</div><div class="val">' + esc(Ls.tip) + '</div></div>' +
      '<div class="info span2"><div class="lbl">⚠️ ' + esc(t('infoCaution')) + '</div><div class="val">' + esc(Ls.caution) + '</div></div>' +
      '</div>' +
      '<div class="facts">' +
      '<div class="fact"><span class="lbl">🚗 ' + esc(t('lblParking')) + '</span><span class="val">' + esc(t('parkL')[s.parking]) + '</span></div>' +
      '<div class="fact"><span class="lbl">⚡ ' + esc(t('lblDiff')) + '</span><span class="val dots">' + diffDots(s.difficulty) + ' ' + esc(t('diffL')[s.difficulty]) + '</span></div>' +
      '</div>' +
      '<div class="links">' + mapLinksHTML(s, null) + '</div>' +
      '<div class="coord-line"><span>' + esc(t('lblCoords')) + ': ' + s.lat.toFixed(5) + ', ' + s.lng.toFixed(5) + '</span><span>' + esc(t('coordSrc')) + '</span></div>' +
      sponsorHTML(s) +
      '<a class="report-btn" href="' + mailtoSpot(s) + '">📸 ' + esc(t('reportSpot')) + '</a>' +
      '</div></div>';
    modal.innerHTML = html;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    var sheet = modal.querySelector('.sheet');
    if (sheet) sheet.scrollTop = 0;
    modal.onclick = function (e) {
      if (e.target.closest('[data-close]')) closeModal();
    };
    // move the map toward the spot: zoom in to a satellite-detail level if currently far out
    if (state.map) {
      if (state.map.getZoom() < 13) state.map.flyTo([s.lat, s.lng], 14, { duration: 0.9 });
      else if (!state.map.getBounds().contains([s.lat, s.lng])) state.map.panTo([s.lat, s.lng], { animate: true });
    }
  }

  function closeModal() {
    var modal = $('#modal');
    modal.hidden = true;
    modal.innerHTML = '';
    document.body.style.overflow = '';
    state.activeSpot = null;
    highlightPin(null);
  }

  /* ───────── language ───────── */
  function setLang(lang, opts) {
    opts = opts || {};
    state.lang = lang === 'en' ? 'en' : 'ko';
    try { localStorage.setItem('sa_lang', state.lang); } catch (e) {}
    document.documentElement.lang = state.lang;
    document.title = t('pageTitle');
    setMeta('description', t('metaDesc'));
    setMeta('og:title', t('pageTitle'));
    setMeta('og:description', t('metaDesc'));
    setMeta('twitter:title', t('pageTitle'));
    setMeta('twitter:description', t('metaDesc'));
    $$('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      if (k === 'heroT1') el.textContent = t('heroT1');
      else if (k === 'heroT2') el.textContent = t('heroT2');
      else el.textContent = t(k);
    });
    $$('#langToggle button').forEach(function (b) {
      var on = b.getAttribute('data-lang') === state.lang;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (state.data) {
      updateHeroStats();
      renderChips();
      renderList();
      renderFooter();
      updateNearBtn();
      updateLayerBtn();
      renderMarkers();
      if (state.lastNear) showNear(state.lastNear.origin, state.lastNear.kind, state.lastNear.meta);
      else if (state.geoHelp) showGeoHelp(state.geoHelp);
      var modal = $('#modal');
      if (!modal.hidden && state.activeSpot) openSpot(state.activeSpot);
    }
  }

  function renderFooter() {
    var el = $('#footerGrid'); if (!el || !state.data) return;
    var regions = state.data.meta.cities.filter(function (c) { return c.id !== 'world'; }).map(function (c) {
      var n = state.spots.filter(function (s) { return s.cityId === c.id; }).length;
      return '<span class="foot-badge"><i class="dot" style="display:inline-block;width:6px;height:6px;border-radius:50%;background:' + c.color + ';margin-right:5px"></i>' + esc(c[state.lang]) + ' ' + n + '</span>';
    }).join('');
    var rules = t('footerRules').map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('');
    el.innerHTML =
      '<div class="foot-col"><h4>' + esc(t('footerAboutTitle')) + '</h4><p>' + esc(t('footerAbout')) + '</p></div>' +
      '<div class="foot-col"><h4>' + esc(t('footerRegionsTitle')) + '</h4><div class="foot-badges">' + regions + '</div></div>' +
      '<div class="foot-col"><h4>' + esc(t('footerRulesTitle')) + '</h4><ul>' + rules + '</ul></div>';
    var fb = $('#footerBottom'); if (fb) fb.textContent = t('footerBottom');
  }

  /* ───────── toast ───────── */
  var toastTimer = null;
  function showToast(msg) {
    var el = $('#toast'); if (!el) return;
    el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2800);
  }

  /* ───────── init ───────── */
  function bindStatic() {
    $('#worldBtn').addEventListener('click', function () { selectCity('world'); });
    $('#nearBtn').addEventListener('click', locate);
    $$('#langToggle button').forEach(function (b) {
      b.addEventListener('click', function () { if (b.getAttribute('data-lang') !== state.lang) setLang(b.getAttribute('data-lang')); });
    });
    var cards = $('#cards');
    cards.addEventListener('click', function (e) {
      var card = e.target.closest('.card'); if (card) openSpot(card.getAttribute('data-id'));
    });
    cards.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest('.card'); if (card) { e.preventDefault(); openSpot(card.getAttribute('data-id')); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var modal = $('#modal');
        if (!modal.hidden) closeModal();
      }
    });
  }

  function init() {
    var saved = null;
    try { saved = localStorage.getItem('sa_lang'); } catch (e) {}
    var urlLang = null;
    try { urlLang = new URLSearchParams(location.search).get('lang'); } catch (e) {}
    state.lang = (urlLang === 'en' || (urlLang !== 'ko' && saved === 'en')) ? 'en' : 'ko';
    bindStatic();

    fetch('spots.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (data) {
      state.data = data;
      state.spots = data.spots;
      data.meta.cities.forEach(function (c) { state.cities[c.id] = c; });
      state.countries = data.meta.countries;
      data.spots.forEach(function (s) { state.byId[s.id] = s; });
      updateNearBtn();
      setLang(state.lang, { initial: true });
      initMap();
      setMeta('og:url', location.href);
    }).catch(function (err) {
      console.error(err);
      var c = $('#cards');
      if (c) c.innerHTML = '<div class="empty">' + esc(t('loadFail')) + '</div>';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

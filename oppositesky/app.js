/* OppositeSky — your sky and the sky on the other side of the world, right now.
 * Pure client-side. SunCalc (BSD-2) for astronomy · Open-Meteo (CC BY 4.0) for live weather · GeoNames cities15000 (CC BY 4.0).
 */
(function () {
'use strict';

/* =========================================================================
 * 1. i18n
 * ========================================================================= */
const SUPPORTED = ['ko','en','ja','zh','es','fr','de','hi','pt','ar','it','th','vi','id','ru','tr'];
const LANG_NAMES = {ko:'한국어',en:'English',ja:'日本語',zh:'中文',es:'Español',fr:'Français',de:'Deutsch',hi:'हिन्दी',pt:'Português',ar:'العربية',it:'Italiano',th:'ไทย',vi:'Tiếng Việt',id:'Bahasa Indonesia',ru:'Русский',tr:'Türkçe'};
const EN_NAMES = {ko:'Korean',en:'English',ja:'Japanese',zh:'Chinese',es:'Spanish',fr:'French',de:'German',hi:'Hindi',pt:'Portuguese',ar:'Arabic',it:'Italian',th:'Thai',vi:'Vietnamese',id:'Indonesian',ru:'Russian',tr:'Turkish'};

const I18N = {
ko:{tagline:'지금 내 하늘과, 지구 반대편의 하늘.',twin:'12시간 차 도시',antipode:'정반대편',useLocation:'내 위치',swap:'다른 짝 바꾸기',saveCard:'공유 카드 저장',fromAntipode:'정반대점에서 {km} km',sunrise:'일출',sunset:'일몰',langTitle:'언어',langSearch:'언어 검색…',langMore:'세계의 더 많은 언어 · Google 번역으로 열기',close:'닫기',locating:'위치 확인 중…',locDenied:'위치 권한이 없어 시간대 기준 도시로 보여요',locError:'위치를 가져오지 못했어요',cardSaved:'공유 카드를 저장했어요',shareTitle:'오늘의 두 하늘',suggest:'{lang}로 보기',translateTo:'{lang}(으)로 번역',noResults:'검색 결과 없음'},
en:{tagline:'Your sky and the sky on the other side of the world, right now.',twin:'12 hours apart',antipode:'Exact opposite',useLocation:'My location',swap:'Switch pair',saveCard:'Save card',fromAntipode:'{km} km from the exact opposite point',sunrise:'Sunrise',sunset:'Sunset',langTitle:'Language',langSearch:'Search languages…',langMore:'More world languages · Open in Google Translate',close:'Close',locating:'Locating…',locDenied:'Location off — showing your time-zone city',locError:"Couldn't get your location",cardSaved:'Card saved',shareTitle:"Today's two skies",suggest:'View in {lang}',translateTo:'Translate to {lang}',noResults:'No results'},
ja:{tagline:'いまの私の空と、地球の裏側の空。',twin:'12時間差の街',antipode:'正反対の地点',useLocation:'現在地',swap:'ペアを切替',saveCard:'カード保存',fromAntipode:'正反対の地点から {km} km',sunrise:'日の出',sunset:'日の入り',langTitle:'言語',langSearch:'言語を検索…',langMore:'その他の言語 · Google 翻訳で開く',close:'閉じる',locating:'位置情報を確認中…',locDenied:'位置情報がないためタイムゾーンの都市を表示しています',locError:'位置情報を取得できませんでした',cardSaved:'カードを保存しました',shareTitle:'今日の二つの空',suggest:'{lang}で見る',translateTo:'{lang}に翻訳',noResults:'該当なし'},
zh:{tagline:'此刻，我的天空与地球另一端的天空。',twin:'相差12小时的城市',antipode:'正对面',useLocation:'我的位置',swap:'换个配对',saveCard:'保存卡片',fromAntipode:'距正对点 {km} km',sunrise:'日出',sunset:'日落',langTitle:'语言',langSearch:'搜索语言…',langMore:'更多世界语言 · 用 Google 翻译打开',close:'关闭',locating:'正在定位…',locDenied:'未获位置权限，显示时区城市',locError:'无法获取位置',cardSaved:'已保存卡片',shareTitle:'今日的两片天空',suggest:'以 {lang} 查看',translateTo:'翻译为 {lang}',noResults:'无结果'},
es:{tagline:'Tu cielo y el cielo del otro lado del mundo, ahora mismo.',twin:'A 12 horas de distancia',antipode:'Punto opuesto',useLocation:'Mi ubicación',swap:'Cambiar pareja',saveCard:'Guardar tarjeta',fromAntipode:'A {km} km del punto opuesto',sunrise:'Amanecer',sunset:'Atardecer',langTitle:'Idioma',langSearch:'Buscar idioma…',langMore:'Más idiomas del mundo · Abrir en Google Traductor',close:'Cerrar',locating:'Ubicando…',locDenied:'Sin ubicación: mostrando tu ciudad por zona horaria',locError:'No se pudo obtener la ubicación',cardSaved:'Tarjeta guardada',shareTitle:'Los dos cielos de hoy',suggest:'Ver en {lang}',translateTo:'Traducir a {lang}',noResults:'Sin resultados'},
fr:{tagline:"Votre ciel et celui de l'autre côté du monde, maintenant.",twin:"À 12 heures d'écart",antipode:'Point opposé',useLocation:'Ma position',swap:'Changer de paire',saveCard:'Enregistrer la carte',fromAntipode:'À {km} km du point opposé',sunrise:'Lever du soleil',sunset:'Coucher du soleil',langTitle:'Langue',langSearch:'Rechercher une langue…',langMore:'Plus de langues · Ouvrir dans Google Traduction',close:'Fermer',locating:'Localisation…',locDenied:'Sans position : ville de votre fuseau horaire',locError:'Position introuvable',cardSaved:'Carte enregistrée',shareTitle:'Les deux ciels du jour',suggest:'Voir en {lang}',translateTo:'Traduire en {lang}',noResults:'Aucun résultat'},
de:{tagline:'Dein Himmel und der Himmel auf der anderen Seite der Erde – jetzt.',twin:'12 Stunden entfernt',antipode:'Gegenpunkt',useLocation:'Mein Standort',swap:'Paar wechseln',saveCard:'Karte speichern',fromAntipode:'{km} km vom Gegenpunkt',sunrise:'Sonnenaufgang',sunset:'Sonnenuntergang',langTitle:'Sprache',langSearch:'Sprache suchen…',langMore:'Weitere Sprachen · In Google Translate öffnen',close:'Schließen',locating:'Standort wird ermittelt…',locDenied:'Kein Standort: Zeige Stadt deiner Zeitzone',locError:'Standort nicht verfügbar',cardSaved:'Karte gespeichert',shareTitle:'Die zwei Himmel von heute',suggest:'Auf {lang} ansehen',translateTo:'Auf {lang} übersetzen',noResults:'Keine Treffer'},
hi:{tagline:'अभी आपका आसमान और दुनिया के दूसरी ओर का आसमान।',twin:'12 घंटे दूर शहर',antipode:'बिल्कुल विपरीत',useLocation:'मेरी जगह',swap:'जोड़ी बदलें',saveCard:'कार्ड सेव करें',fromAntipode:'विपरीत बिंदु से {km} किमी',sunrise:'सूर्योदय',sunset:'सूर्यास्त',langTitle:'भाषा',langSearch:'भाषा खोजें…',langMore:'और भाषाएँ · Google अनुवाद में खोलें',close:'बंद करें',locating:'स्थान खोजा जा रहा है…',locDenied:'स्थान अनुमति नहीं — समय क्षेत्र का शहर दिखाया जा रहा है',locError:'स्थान नहीं मिला',cardSaved:'कार्ड सेव हो गया',shareTitle:'आज के दो आसमान',suggest:'{lang} में देखें',translateTo:'{lang} में अनुवाद करें',noResults:'कोई परिणाम नहीं'},
pt:{tagline:'O seu céu e o céu do outro lado do mundo, agora.',twin:'12 horas de diferença',antipode:'Ponto oposto',useLocation:'Minha localização',swap:'Trocar par',saveCard:'Salvar cartão',fromAntipode:'A {km} km do ponto oposto',sunrise:'Nascer do sol',sunset:'Pôr do sol',langTitle:'Idioma',langSearch:'Buscar idioma…',langMore:'Mais idiomas · Abrir no Google Tradutor',close:'Fechar',locating:'Localizando…',locDenied:'Sem localização: mostrando a cidade do seu fuso horário',locError:'Não foi possível obter a localização',cardSaved:'Cartão salvo',shareTitle:'Os dois céus de hoje',suggest:'Ver em {lang}',translateTo:'Traduzir para {lang}',noResults:'Sem resultados'},
ar:{tagline:'سماؤك وسماء الجهة الأخرى من الأرض، الآن.',twin:'مدينة بفارق 12 ساعة',antipode:'النقطة المقابلة تمامًا',useLocation:'موقعي',swap:'تبديل الزوج',saveCard:'حفظ البطاقة',fromAntipode:'{km} كم من النقطة المقابلة',sunrise:'الشروق',sunset:'الغروب',langTitle:'اللغة',langSearch:'ابحث عن لغة…',langMore:'المزيد من اللغات · افتح في ترجمة Google',close:'إغلاق',locating:'جارٍ تحديد الموقع…',locDenied:'بدون موقع: عرض مدينة منطقتك الزمنية',locError:'تعذّر تحديد الموقع',cardSaved:'تم حفظ البطاقة',shareTitle:'سماوان اليوم',suggest:'العرض بـ {lang}',translateTo:'الترجمة إلى {lang}',noResults:'لا نتائج'},
it:{tagline:"Il tuo cielo e il cielo dall'altra parte del mondo, adesso.",twin:'A 12 ore di distanza',antipode:'Punto opposto',useLocation:'La mia posizione',swap:'Cambia coppia',saveCard:'Salva scheda',fromAntipode:'A {km} km dal punto opposto',sunrise:'Alba',sunset:'Tramonto',langTitle:'Lingua',langSearch:'Cerca lingua…',langMore:'Altre lingue · Apri in Google Traduttore',close:'Chiudi',locating:'Localizzazione…',locDenied:'Senza posizione: mostro la città del tuo fuso orario',locError:'Posizione non disponibile',cardSaved:'Scheda salvata',shareTitle:'I due cieli di oggi',suggest:'Vedi in {lang}',translateTo:'Traduci in {lang}',noResults:'Nessun risultato'},
th:{tagline:'ท้องฟ้าของคุณกับท้องฟ้าอีกฟากของโลก ตอนนี้',twin:'ต่างกัน 12 ชั่วโมง',antipode:'ตรงข้ามโลก',useLocation:'ตำแหน่งของฉัน',swap:'เปลี่ยนคู่',saveCard:'บันทึกการ์ด',fromAntipode:'ห่างจากจุดตรงข้าม {km} กม.',sunrise:'อาทิตย์ขึ้น',sunset:'อาทิตย์ตก',langTitle:'ภาษา',langSearch:'ค้นหาภาษา…',langMore:'ภาษาอื่นๆ · เปิดใน Google Translate',close:'ปิด',locating:'กำลังหาตำแหน่ง…',locDenied:'ไม่ได้ตำแหน่ง: แสดงเมืองตามเขตเวลา',locError:'หาตำแหน่งไม่สำเร็จ',cardSaved:'บันทึกการ์ดแล้ว',shareTitle:'สองท้องฟ้าของวันนี้',suggest:'ดูเป็นภาษา {lang}',translateTo:'แปลเป็น {lang}',noResults:'ไม่พบผลลัพธ์'},
vi:{tagline:'Bầu trời của bạn và bầu trời phía bên kia Trái Đất, ngay lúc này.',twin:'Cách nhau 12 giờ',antipode:'Đối diện Trái Đất',useLocation:'Vị trí của tôi',swap:'Đổi cặp',saveCard:'Lưu thẻ',fromAntipode:'Cách điểm đối diện {km} km',sunrise:'Mặt trời mọc',sunset:'Mặt trời lặn',langTitle:'Ngôn ngữ',langSearch:'Tìm ngôn ngữ…',langMore:'Thêm ngôn ngữ · Mở bằng Google Dịch',close:'Đóng',locating:'Đang định vị…',locDenied:'Không có vị trí: đang hiển thị thành phố theo múi giờ',locError:'Không lấy được vị trí',cardSaved:'Đã lưu thẻ',shareTitle:'Hai bầu trời hôm nay',suggest:'Xem bằng {lang}',translateTo:'Dịch sang {lang}',noResults:'Không có kết quả'},
id:{tagline:'Langitmu dan langit di sisi lain Bumi, saat ini juga.',twin:'Selisih 12 jam',antipode:'Titik berlawanan',useLocation:'Lokasi saya',swap:'Ganti pasangan',saveCard:'Simpan kartu',fromAntipode:'{km} km dari titik berlawanan',sunrise:'Matahari terbit',sunset:'Matahari terbenam',langTitle:'Bahasa',langSearch:'Cari bahasa…',langMore:'Bahasa lainnya · Buka di Google Translate',close:'Tutup',locating:'Mencari lokasi…',locDenied:'Tanpa lokasi: menampilkan kota zona waktu Anda',locError:'Lokasi tidak tersedia',cardSaved:'Kartu disimpan',shareTitle:'Dua langit hari ini',suggest:'Lihat dalam {lang}',translateTo:'Terjemahkan ke {lang}',noResults:'Tidak ada hasil'},
ru:{tagline:'Ваше небо и небо по другую сторону Земли — прямо сейчас.',twin:'Разница 12 часов',antipode:'Противоположная точка',useLocation:'Моё место',swap:'Другая пара',saveCard:'Сохранить карточку',fromAntipode:'В {km} км от противоположной точки',sunrise:'Восход',sunset:'Закат',langTitle:'Язык',langSearch:'Поиск языка…',langMore:'Больше языков · Открыть в Google Переводе',close:'Закрыть',locating:'Определяем местоположение…',locDenied:'Без геолокации: город вашего часового пояса',locError:'Не удалось определить местоположение',cardSaved:'Карточка сохранена',shareTitle:'Два неба сегодня',suggest:'Открыть на {lang}',translateTo:'Перевести на {lang}',noResults:'Ничего не найдено'},
tr:{tagline:'Şu an senin gökyüzün ve dünyanın öbür ucundaki gökyüzü.',twin:'12 saat farkla',antipode:'Tam karşı nokta',useLocation:'Konumum',swap:'Eşi değiştir',saveCard:'Kartı kaydet',fromAntipode:'Karşı noktadan {km} km',sunrise:'Gün doğumu',sunset:'Gün batımı',langTitle:'Dil',langSearch:'Dil ara…',langMore:'Daha fazla dil · Google Çeviri\'de aç',close:'Kapat',locating:'Konum bulunuyor…',locDenied:'Konum yok: saat diliminizdeki şehir gösteriliyor',locError:'Konum alınamadı',cardSaved:'Kart kaydedildi',shareTitle:'Bugünün iki gökyüzü',suggest:'{lang} dilinde gör',translateTo:'{lang} diline çevir',noResults:'Sonuç yok'}
};

/* Languages outside the 16 → 1-tap Google Translate of this page */
const RARE = [
['bn','বাংলা','Bengali'],['ur','اردو','Urdu'],['sw','Kiswahili','Swahili'],['uk','Українська','Ukrainian'],['pl','Polski','Polish'],['nl','Nederlands','Dutch'],['el','Ελληνικά','Greek'],['cs','Čeština','Czech'],['sv','Svenska','Swedish'],['he','עברית','Hebrew'],['fil','Filipino','Filipino'],['my','မြန်မာဘာသာ','Burmese'],['ta','தமிழ்','Tamil'],['te','తెలుగు','Telugu'],['mr','मराठी','Marathi'],['gu','ગુજરાતી','Gujarati'],['kn','ಕನ್ನಡ','Kannada'],['ml','മലയാളം','Malayalam'],['pa','ਪੰਜਾਬੀ','Punjabi'],['si','සිංහල','Sinhala'],['km','ភាសាខ្មែរ','Khmer'],['lo','ລາວ','Lao'],['ne','नेपाली','Nepali'],['fa','فارسی','Persian'],['hu','Magyar','Hungarian'],['ro','Română','Romanian'],['bg','Български','Bulgarian'],['hr','Hrvatski','Croatian'],['sr','Српски','Serbian'],['sk','Slovenčina','Slovak'],['da','Dansk','Danish'],['fi','Suomi','Finnish'],['no','Norsk','Norwegian'],['ca','Català','Catalan'],['eu','Euskara','Basque'],['gl','Galego','Galician'],['mn','Монгол','Mongolian'],['kk','Қазақша','Kazakh'],['uz',"Oʻzbekcha",'Uzbek'],['az','Azərbaycanca','Azerbaijani'],['ka','ქართული','Georgian'],['hy','Հայերեն','Armenian'],['am','አማርኛ','Amharic'],['ha','Hausa','Hausa'],['yo','Yorùbá','Yoruba'],['ig','Igbo','Igbo'],['zu','isiZulu','Zulu'],['af','Afrikaans','Afrikaans'],['so','Soomaali','Somali'],['rw','Kinyarwanda','Kinyarwanda'],['mg','Malagasy','Malagasy'],['ht','Kreyòl ayisyen','Haitian Creole'],['qu','Runasimi','Quechua'],['gn',"Avañe'ẽ",'Guarani'],['mi','Te Reo Māori','Maori'],['haw','ʻŌlelo Hawaiʻi','Hawaiian'],['sm','Gagana Samoa','Samoan'],['to','Lea faka-Tonga','Tongan'],['fj','Vosa Vakaviti','Fijian'],['lb','Lëtzebuergesch','Luxembourgish'],['is','Íslenska','Icelandic'],['ga','Gaeilge','Irish'],['cy','Cymraeg','Welsh'],['gd','Gàidhlig','Scottish Gaelic'],['mt','Malti','Maltese'],['mk','Македонски','Macedonian'],['sq','Shqip','Albanian'],['bs','Bosanski','Bosnian'],['sl','Slovenščina','Slovenian'],['lv','Latviešu','Latvian'],['lt','Lietuvių','Lithuanian'],['et','Eesti','Estonian'],['tt','Татарча','Tatar'],['ba','Башҡортса','Bashkir'],['be','Беларуская','Belarusian'],['ky','Кыргызча','Kyrgyz'],['tg','Тоҷикӣ','Tajik'],['tk','Türkmençe','Turkmen'],['ps','پښتو','Pashto'],['sd','سنڌي','Sindhi'],['or','ଓଡ଼ିଆ','Odia'],['as','অসমীয়া','Assamese'],['bh','भोजपुरी','Bhojpuri']
];

/* country → most likely UI language (for the after-GPS suggestion chip) */
const CC2LANG = {KR:'ko',JP:'ja',CN:'zh',TW:'zh',HK:'zh',MO:'zh',ES:'es',MX:'es',AR:'es',CO:'es',PE:'es',CL:'es',VE:'es',EC:'es',GT:'es',CU:'es',BO:'es',DO:'es',HN:'es',PY:'es',SV:'es',NI:'es',CR:'es',PA:'es',UY:'es',PR:'es',FR:'fr',MC:'fr',BE:'fr',DE:'de',AT:'de',CH:'de',LI:'de',IN:'hi',BR:'pt',PT:'pt',AO:'pt',MZ:'pt',SA:'ar',EG:'ar',AE:'ar',DZ:'ar',MA:'ar',IQ:'ar',JO:'ar',KW:'ar',QA:'ar',BH:'ar',OM:'ar',YE:'ar',LB:'ar',SY:'ar',LY:'ar',TN:'ar',SD:'ar',IT:'it',SM:'it',TH:'th',VN:'vi',ID:'id',RU:'ru',BY:'ru',TR:'tr',CY:'tr'};

/* =========================================================================
 * 2. small utilities
 * ========================================================================= */
const $ = (s) => document.querySelector(s);
const MINUS = '\u2212';
const TAU = Math.PI * 2;
const R_EARTH = 6371.0088;
const FONT = '-apple-system,"SF Pro Display","Segoe UI",Roboto,"Helvetica Neue","Noto Sans KR","Noto Sans JP","Noto Sans SC","Noto Sans Thai","Noto Sans Arabic",Arial,sans-serif';

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, k) { return a + (b - a) * k; }
function lerpC(a, b, k) { return [lerp(a[0],b[0],k), lerp(a[1],b[1],k), lerp(a[2],b[2],k)]; }
function rgb(c, a) { return a === undefined ? 'rgb(' + (c[0]|0) + ',' + (c[1]|0) + ',' + (c[2]|0) + ')' : 'rgba(' + (c[0]|0) + ',' + (c[1]|0) + ',' + (c[2]|0) + ',' + a + ')'; }
function wrapLng(l) { return ((l + 540) % 360) - 180; }
function round2(v) { return Math.round(v * 100) / 100; }
function hav(lat1, lng1, lat2, lng2) {
  const p1 = lat1 * Math.PI / 180, p2 = lat2 * Math.PI / 180;
  const dp = p2 - p1, dl = (lng2 - lng1) * Math.PI / 180;
  const h = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}
function mulberry32(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function strSeed(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/* =========================================================================
 * 3. state
 * ========================================================================= */
const state = {
  lang: 'en', manualLang: false, hashLang: null, unsupportedLocale: null, unsupportedName: null,
  cities: [], me: null, other: null, mode: 'twin', idx: { twin: 0, anti: 0 },
  twinList: [], antiList: [], antipode: null, distKm: 0, diffMin: null,
  weatherA: null, weatherB: null, sceneA: null, sceneB: null,
  visible: true, _now: null, suggestLang: null, ready: false, gpsCity: null
};

function now() { return state._now || new Date(); }

function t(key, vars) {
  let s = (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || key;
  if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
  return s;
}

/* ---- Intl caches ---- */
const hmCache = new Map(), minCache = new Map(), offCache = new Map(), dateCache = new Map(), regionCache = {};
function hmFmt(tz, lang) {
  const k = tz + '|' + lang; let f = hmCache.get(k);
  if (!f) { f = new Intl.DateTimeFormat(lang, { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', numberingSystem: 'latn' }); hmCache.set(k, f); }
  return f;
}
function hmStr(d, tz, lang) {
  try {
    const p = hmFmt(tz, lang).formatToParts(d); let h = '', m = '';
    for (const x of p) { if (x.type === 'hour') h = x.value; else if (x.type === 'minute') m = x.value; }
    if (h === '24') h = '00';
    return h + ':' + m;
  } catch (e) { return '--:--'; }
}
function minFmt(tz) {
  let f = minCache.get(tz);
  if (!f) { f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', numberingSystem: 'latn' }); minCache.set(tz, f); }
  return f;
}
function minutesOfDay(d, tz) {
  try {
    const p = minFmt(tz).formatToParts(d); let h = 0, m = 0;
    for (const x of p) { if (x.type === 'hour') h = +x.value; else if (x.type === 'minute') m = +x.value; }
    if (h === 24) h = 0;
    return h * 60 + m;
  } catch (e) { return -1; }
}
function dateStr(d, tz) {
  try {
    const f = (function () { let f = dateCache.get(tz); if (!f) { f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }); dateCache.set(tz, f); } return f; })();
    const p = f.formatToParts(d); let y = '', mo = '', da = '';
    for (const x of p) { if (x.type === 'year') y = x.value; else if (x.type === 'month') mo = x.value; else if (x.type === 'day') da = x.value; }
    return mo + '/' + da;
  } catch (e) { return ''; }
}
function offsetFmt(tz) {
  let f = offCache.get(tz);
  if (!f) { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }); offCache.set(tz, f); }
  return f;
}
function tzOffsetMin(d, tz) {
  try {
    const p = offsetFmt(tz).formatToParts(d); const s = (p.find(x => x.type === 'timeZoneName') || {}).value || 'GMT';
    if (s === 'GMT' || s === 'UTC') return 0;
    const m = s.match(/GMT([+\u2212-])(\d{1,2})(?::?(\d{2}))?/);
    if (!m) return null;
    const sign = m[1] === '+' ? 1 : -1;
    return sign * (parseInt(m[2], 10) * 60 + (m[3] ? parseInt(m[3], 10) : 0));
  } catch (e) { return null; }
}
function regionName(cc) {
  try {
    const lang = state.lang;
    if (!regionCache[lang]) regionCache[lang] = new Intl.DisplayNames([lang], { type: 'region' });
    return regionCache[lang].of(cc) || cc;
  } catch (e) { return cc; }
}

/* =========================================================================
 * 4. weather icon SVGs (DOM) + WMO mapping
 * ========================================================================= */
const WX = {
  SUN: '<circle cx="12" cy="12" r="4.4" fill="#ffd166"/><g stroke="#ffd166" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></g>',
  MOON: '<path d="M15.4 3.4a8.7 8.7 0 1 0 5.3 13.1 7.1 7.1 0 0 1-5.3-13.1z" fill="#e8eeff"/>',
  CLOUD: 'M6.6 18.4h10.8a3.9 3.9 0 0 0 .5-7.7 5.5 5.5 0 0 0-10.6 1.3 3.25 3.25 0 0 0-.7 6.4z'
};
function wxKind(code, isDay) {
  if (code == null) return isDay ? 'partly-d' : 'partly-n';
  if (code === 0) return isDay ? 'sun' : 'moon';
  if (code === 1 || code === 2) return isDay ? 'partly-d' : 'partly-n';
  if (code === 3) return 'cloud';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'thunder';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  return isDay ? 'partly-d' : 'partly-n';
}
function wxIcon(code, isDay) {
  const k = wxKind(code, isDay);
  switch (k) {
    case 'sun': return '<svg viewBox="0 0 24 24">' + WX.SUN + '</svg>';
    case 'moon': return '<svg viewBox="0 0 24 24">' + WX.MOON + '</svg>';
    case 'partly-d': return '<svg viewBox="0 0 24 24"><circle cx="8.6" cy="7.8" r="3.1" fill="#ffd166"/><g stroke="#ffd166" stroke-width="1.5" stroke-linecap="round"><path d="M8.6 2.7v1.4M3.5 7.8h1.4M4.9 4.2l1 1M12.3 4.2l-1 1"/></g><path d="' + WX.CLOUD + '" fill="#eef2fc"/></svg>';
    case 'partly-n': return '<svg viewBox="0 0 24 24"><path d="M9.6 3.1a5.3 5.3 0 1 0 3.8 8.6 4.3 4.3 0 0 1-3.8-8.6z" fill="#e8eeff"/><path d="' + WX.CLOUD + '" fill="#eef2fc"/></svg>';
    case 'cloud': return '<svg viewBox="0 0 24 24"><path d="' + WX.CLOUD + '" fill="#e3e9f8"/></svg>';
    case 'fog': return '<svg viewBox="0 0 24 24"><path d="' + WX.CLOUD + '" fill="#dfe6f7" transform="translate(0,-1.7)"/><g stroke="#dfe6f7" stroke-width="1.8" stroke-linecap="round"><path d="M7.4 20.1h9.2M9 22.1h6"/></g></svg>';
    case 'rain': return '<svg viewBox="0 0 24 24"><path d="' + WX.CLOUD + '" fill="#d6dff3" transform="translate(0,-1.3)"/><g stroke="#8fc4ff" stroke-width="1.8" stroke-linecap="round"><path d="M8.4 18.7l-.7 1.9M12.2 18.7l-.7 1.9M16 18.7l-.7 1.9"/></g></svg>';
    case 'snow': return '<svg viewBox="0 0 24 24"><path d="' + WX.CLOUD + '" fill="#dfe6f7" transform="translate(0,-1.5)"/><g fill="#f2f7ff"><circle cx="8.4" cy="20.2" r="1.15"/><circle cx="12" cy="20.2" r="1.15"/><circle cx="15.6" cy="20.2" r="1.15"/><circle cx="10.2" cy="22.4" r="1"/><circle cx="13.8" cy="22.4" r="1"/></g></svg>';
    case 'thunder': return '<svg viewBox="0 0 24 24"><path d="' + WX.CLOUD + '" fill="#cfd8ee" transform="translate(0,-1.6)"/><path d="M12.9 13.4l-3 4.4h2.5l-1.2 3.9 3.9-5.2h-2.6z" fill="#ffd166"/></svg>';
  }
  return '';
}
function precipKind(code) {
  if (code == null) return 0;
  if (code >= 95) return 3;
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 2;
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 1;
  return 0;
}
function rainIntensity(code) {
  if (code == null) return 0;
  if (code >= 95 || code === 65 || code === 67 || code === 82) return 1;
  if (code === 63 || code === 81 || code === 66 || code === 64) return 0.75;
  if (code === 56 || code === 57 || code === 55) return 0.62;
  return 0.48;
}

/* =========================================================================
 * 5. cities + pair matching
 * ========================================================================= */
const FALLBACK_CITIES = [
  ['Seoul','KR',37.566,126.978,'Asia/Seoul',9975200],['Busan','KR',35.102,129.04,'Asia/Seoul',3678550],
  ['Tokyo','JP',35.689,139.692,'Asia/Tokyo',8336599],['Osaka','JP',34.693,135.502,'Asia/Tokyo',2592413],
  ['Beijing','CN',39.907,116.397,'Asia/Shanghai',18960744],['Shanghai','CN',31.222,121.458,'Asia/Shanghai',24874500],
  ['New York','US',40.714,-74.006,'America/New_York',8804190],['Los Angeles','US',34.052,-118.244,'America/Los_Angeles',3898747],
  ['London','GB',51.509,-0.126,'Europe/London',8961989],['Paris','FR',48.853,2.349,'Europe/Paris',2138551],
  ['Madrid','ES',40.416,-3.703,'Europe/Madrid',3255944],['Berlin','DE',52.524,13.411,'Europe/Berlin',3426354],
  ['Sydney','AU',-33.868,151.207,'Australia/Sydney',4627345],['Singapore','SG',1.29,103.85,'Asia/Singapore',5638700],
  ['Maldonado','UY',-34.898,-54.95,'America/Montevideo',102000],['Montevideo','UY',-34.903,-56.188,'America/Montevideo',1270737],
  ['Buenos Aires','AR',-34.613,-58.377,'America/Argentina/Buenos_Aires',2891082],['São Paulo','BR',-23.548,-46.636,'America/Sao_Paulo',10021295],
  ['Delhi','IN',28.652,77.231,'Asia/Kolkata',10927986],['Bangkok','TH',13.754,100.501,'Asia/Bangkok',5104476],
  ['Jakarta','ID',-6.215,106.845,'Asia/Jakarta',8540121],['Moscow','RU',55.752,37.616,'Europe/Moscow',10381222],
  ['Istanbul','TR',41.014,28.95,'Europe/Istanbul',11815614],['Cairo','EG',30.063,31.25,'Africa/Cairo',7734614]
];

async function loadCities() {
  try {
    const r = await fetch('cities.json', { cache: 'force-cache' });
    if (!r.ok) throw new Error('cities ' + r.status);
    const j = await r.json();
    if (Array.isArray(j) && j.length > 100) return j;
    throw new Error('cities empty');
  } catch (e) {
    console.warn('cities.json unavailable, using fallback', e);
    return FALLBACK_CITIES;
  }
}

function findNearestCity(lat, lng, list) {
  let best = null, bd = 1e12;
  const arr = list || state.cities;
  for (let i = 0; i < arr.length; i++) { const c = arr[i]; const d = hav(lat, lng, c[2], c[3]); if (d < bd) { bd = d; best = c; } }
  return best;
}
function cityInTz(tz) {
  let best = null;
  for (const c of state.cities) { if (c[4] === tz && (!best || c[5] > best[5])) best = c; }
  return best;
}

function recomputePair() {
  const d = now();
  const A = { lat: -state.me.lat, lng: wrapLng(state.me.lng + 180) };
  state.antipode = A;
  const myMin = minutesOfDay(d, state.me.tz);
  const twin = [], anti = [];
  for (let i = 0; i < state.cities.length; i++) {
    const c = state.cities[i];
    const dist = hav(A.lat, A.lng, c[2], c[3]);
    anti.push({ c, dist });
    if (myMin < 0) continue;
    const m = minutesOfDay(d, c[4]); if (m < 0) continue;
    let dm = Math.abs(m - myMin) % 1440; dm = Math.min(dm, 1440 - dm);
    if (dm === 720) twin.push({ c, dist, score: dist - Math.log10(c[5] + 1) * 40 });
  }
  anti.sort((a, b) => a.dist - b.dist);
  twin.sort((a, b) => a.score - b.score);
  // de-dupe by city name+cc (each list separately)
  const seenA = new Set();
  state.antiList = anti.filter(x => { const k = x.c[0] + '|' + x.c[1]; if (seenA.has(k)) return false; seenA.add(k); return true; }).slice(0, 24);
  const seenT = new Set();
  state.twinList = twin.filter(x => { const k = x.c[0] + '|' + x.c[1]; if (seenT.has(k)) return false; seenT.add(k); return true; }).slice(0, 24);
  if (!state.twinList.length) state.twinList = state.antiList.slice(0, 24);
}

function pickOther() {
  const list = state.mode === 'twin' ? state.twinList : state.antiList;
  const arr = list.length ? list : state.antiList;
  const i = ((state.idx[state.mode] || 0) % arr.length + arr.length) % arr.length;
  return arr[i];
}
function sameCity(a, b) { return a && b && a.name === b.name && a.cc === b.cc; }

function applyPick() {
  const pick = pickOther();
  const d = now();
  state.other = { name: pick.c[0], cc: pick.c[1], lat: pick.c[2], lng: pick.c[3], tz: pick.c[4], pop: pick.c[5] };
  state.distKm = pick.dist;
  const offM = tzOffsetMin(d, state.me.tz), offO = tzOffsetMin(d, state.other.tz);
  state.diffMin = (offM != null && offO != null) ? (offO - offM) : null;
  // refresh tz-offset-derived things if the day/DST changed later (handled on scene refresh)
}

function swapPair() {
  if (!state.other) return;
  const cur = state.other;
  state.mode = state.mode === 'twin' ? 'anti' : 'twin';
  let list = state.mode === 'twin' ? state.twinList : state.antiList;
  if (!list.length) list = state.antiList;
  let idx = state.idx[state.mode] || 0;
  let tries = 0;
  while (tries < list.length && sameCity({ name: list[idx % list.length].c[0], cc: list[idx % list.length].c[1] }, cur)) { idx++; tries++; }
  state.idx[state.mode] = idx % list.length;
  applyPick();
  updateHash();
  computeScenes();
  renderInfo();
  fetchWeather();
}

/* =========================================================================
 * 6. weather (Open-Meteo, free non-commercial) + cache
 * ========================================================================= */
function pickWeather(o) {
  if (!o || !o.current) return null;
  const c = o.current, dly = o.daily || {};
  if (c.temperature_2m == null) return null;
  return {
    ok: true, temp: c.temperature_2m, code: c.weather_code == null ? null : c.weather_code,
    cloud: clamp((c.cloud_cover == null ? 0 : c.cloud_cover) / 100, 0, 1), precip: c.precipitation || 0,
    isDay: c.is_day == null ? true : !!c.is_day,
    sunrise: (dly.sunrise && dly.sunrise[0] || '').slice(11, 16), sunset: (dly.sunset && dly.sunset[0] || '').slice(11, 16)
  };
}
let weatherSeq = 0;
async function fetchWeather() {
  if (!state.me || !state.other) return;
  const seq = ++weatherSeq;
  const la = round2(state.me.lat), lo = round2(state.me.lng), lb = round2(state.other.lat), lob = round2(state.other.lng);
  const key = la + ',' + lo + '|' + lb + ',' + lob;
  try {
    const cached = JSON.parse(sessionStorage.getItem('os_wx') || 'null');
    if (cached && cached.key === key && Date.now() - cached.t < 600000 && cached.a && cached.b) {
      state.weatherA = cached.a; state.weatherB = cached.b;
      applyWeatherToScenes(); return;
    }
  } catch (e) {}
  const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + la + ',' + lb + '&longitude=' + lo + ',' + lob +
    '&current=temperature_2m,is_day,weather_code,cloud_cover,precipitation&daily=sunrise,sunset&timezone=auto&forecast_days=1';
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error('open-meteo ' + r.status);
    const j = await r.json();
    const arr = Array.isArray(j) ? j : [j];
    if (seq !== weatherSeq) return;
    const a = pickWeather(arr[0]), b = pickWeather(arr[1]);
    state.weatherA = a; state.weatherB = b; state.weatherErr = !a && !b;
    try { sessionStorage.setItem('os_wx', JSON.stringify({ key, t: Date.now(), a, b })); } catch (e) {}
    applyWeatherToScenes();
  } catch (e) {
    if (seq !== weatherSeq) return;
    console.warn('weather fetch failed', e);
    state.weatherA = null; state.weatherB = null; state.weatherErr = true;
    applyWeatherToScenes();
  }
}
function applyWeatherToScenes() {
  computeScenes();
  renderInfo();
}

/* =========================================================================
 * 7. sky scene computation (SunCalc)
 * ========================================================================= */
const SKY_STOPS = [
  [-90, [4, 8, 23], [8, 18, 52], [11, 22, 64]],
  [-18, [6, 14, 40], [13, 26, 74], [24, 40, 104]],
  [-12, [8, 16, 50], [26, 40, 102], [52, 64, 128]],
  [-6, [13, 26, 69], [61, 79, 158], [140, 106, 168]],
  [-3, [27, 42, 94], [130, 74, 130], [232, 132, 106]],
  [0, [27, 42, 94], [199, 99, 140], [246, 160, 95]],
  [3, [35, 64, 142], [217, 118, 106], [255, 176, 107]],
  [8, [35, 64, 142], [255, 154, 90], [255, 208, 138]],
  [15, [30, 111, 217], [114, 177, 235], [191, 224, 255]],
  [35, [24, 101, 214], [86, 152, 236], [168, 212, 254]],
  [90, [26, 111, 220], [143, 199, 255], [201, 230, 255]]
];
function skyColors(alt) {
  const n = SKY_STOPS.length;
  if (alt <= SKY_STOPS[0][0]) return { top: SKY_STOPS[0][1], mid: SKY_STOPS[0][2], bot: SKY_STOPS[0][3] };
  if (alt >= SKY_STOPS[n - 1][0]) return { top: SKY_STOPS[n - 1][1], mid: SKY_STOPS[n - 1][2], bot: SKY_STOPS[n - 1][3] };
  for (let i = 0; i < n - 1; i++) {
    const s0 = SKY_STOPS[i], s1 = SKY_STOPS[i + 1];
    if (alt >= s0[0] && alt <= s1[0]) {
      const k = (alt - s0[0]) / (s1[0] - s0[0]);
      return { top: lerpC(s0[1], s1[1], k), mid: lerpC(s0[2], s1[2], k), bot: lerpC(s0[3], s1[3], k) };
    }
  }
}
const CLOUD_STOPS = [[-18, [62, 74, 122]], [-9, [112, 114, 172]], [-3, [206, 141, 166]], [2, [255, 206, 190]], [12, [255, 255, 255]]];
function cloudColor(alt) {
  if (alt <= CLOUD_STOPS[0][0]) return CLOUD_STOPS[0][1];
  const n = CLOUD_STOPS.length;
  if (alt >= CLOUD_STOPS[n - 1][0]) return CLOUD_STOPS[n - 1][1];
  for (let i = 0; i < n - 1; i++) { const a = CLOUD_STOPS[i], b = CLOUD_STOPS[i + 1]; if (alt >= a[0] && alt <= b[0]) return lerpC(a[1], b[1], (alt - a[0]) / (b[0] - a[0])); }
  return CLOUD_STOPS[n - 1][1];
}
function starFactor(alt) {
  if (alt <= -16) return 1;
  if (alt >= -3) return 0;
  if (alt > -8) return 0.3 * (-3 - alt) / 5;
  if (alt > -14) return lerp(0.3, 0.72, (-8 - alt) / 6);
  return lerp(0.72, 1, clamp((-14 - alt) / 2, 0, 1));
}
function fmtSunTime(dt, tz) {
  if (!dt || isNaN(dt.getTime && dt.getTime())) return '';
  return hmStr(dt, tz, state.lang);
}
function makeScene(city, w) {
  const d = now();
  let sunAlt = 0, sunAz = 180, moonAlt = 0, moonAz = 180, moonFrac = 0, moonPhase = 0;
  let rows = {};
  try {
    const sp = SunCalc.getPosition(d, city.lat, city.lng);
    const mp = SunCalc.getMoonPosition(d, city.lat, city.lng);
    const mi = SunCalc.getMoonIllumination(d);
    rows = SunCalc.getTimes(d, city.lat, city.lng);
    sunAlt = sp.altitude * 180 / Math.PI;
    sunAz = ((sp.azimuth * 180 / Math.PI) + 180 + 360) % 360;
    moonAlt = mp.altitude * 180 / Math.PI;
    moonAz = ((mp.azimuth * 180 / Math.PI) + 180 + 360) % 360;
    moonFrac = mi.fraction; moonPhase = mi.phase;
  } catch (e) {}
  const seed = strSeed(city.name + '|' + city.cc + '|' + Number(city.lat).toFixed(2));
  const rnd = mulberry32(seed ^ 0x9e3779b9);
  const stars = []; for (let i = 0; i < 120; i++) stars.push({ x: rnd(), y: Math.pow(rnd(), 0.85), r: 0.55 + Math.pow(rnd(), 3) * 1.9, ph: rnd() * TAU, sp: 0.5 + rnd() * 2.4 });
  const rain = []; for (let i = 0; i < 170; i++) rain.push({ x: rnd(), y: rnd(), len: 0.018 + rnd() * 0.03, sp: 0.75 + rnd() * 0.55 });
  const snow = []; for (let i = 0; i < 110; i++) snow.push({ x: rnd(), y: rnd(), r: 1 + rnd() * 2.1, sp: 0.025 + rnd() * 0.045, ph: rnd() * TAU, sw: 0.008 + rnd() * 0.018 });
  const ok = !!(w && w.ok);
  return {
    lat: city.lat, lng: city.lng, seed,
    sunAlt, sunAz, moonAlt, moonAz, moonFrac, moonPhase, stars, rain, snow,
    cloud: ok ? clamp(w.cloud, 0, 1) : 0, code: ok ? w.code : null,
    isDay: ok ? w.isDay : sunAlt > 0,
    sunrise: (ok && w.sunrise) || fmtSunTime(rows.sunrise, city.tz || 'UTC'),
    sunset: (ok && w.sunset) || fmtSunTime(rows.sunset, city.tz || 'UTC'),
    cloudSprites: null
  };
}

/* =========================================================================
 * 8. canvas sky engine
 * ========================================================================= */
const canvas = $('#sky'), ctx = canvas.getContext('2d');
const view = { W: 0, H: 0, dpr: 1, landscape: false, rectA: null, rectB: null };
const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
let spriteCache = new Map();

function cloudSprite(w, h, sc, layer, cover, cc) {
  const key = Math.ceil(w) + 'x' + Math.ceil(h) + '|' + sc.seed + '|' + layer + '|' + Math.round(cover * 12) + '|' + Math.round(cc[0]) + ',' + Math.round(cc[1]) + ',' + Math.round(cc[2]);
  let cv = spriteCache.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = Math.max(2, Math.ceil(w)); cv.height = Math.max(2, Math.ceil(h));
  const g = cv.getContext('2d');
  const rnd = mulberry32((sc.seed * 31 + layer * 9973 + 17) >>> 0);
  const specs = [
    { n: 8, rMin: 0.10, rMax: 0.19, yMin: 0.06, yMax: 0.30, a: 0.55 },
    { n: 7, rMin: 0.07, rMax: 0.13, yMin: 0.22, yMax: 0.48, a: 0.50 },
    { n: 10, rMin: 0.045, rMax: 0.09, yMin: 0.40, yMax: 0.66, a: 0.42 }
  ][layer];
  const n = Math.max(1, Math.round(specs.n * Math.min(1, cover * 1.25)));
  const hz = cv.height * 0.72;
  const cw = cv.width;
  for (let i = 0; i < n; i++) {
    const bx = rnd() * cw;
    const by = hz - cv.height * (specs.yMin + rnd() * (specs.yMax - specs.yMin));
    const r = Math.min(cv.width, cv.height) * (specs.rMin + rnd() * (specs.rMax - specs.rMin));
    const parts = [[-r * 0.55, 0, r * 0.74], [r * 0.55, 0, r * 0.72], [0, -r * 0.18, r]];
    for (const p of parts) {
      for (const shift of [-cw, 0, cw]) {
        const px = bx + p[0] + shift, py = by + p[1], rr = p[2];
        const gr = g.createRadialGradient(px, py, 0, px, py, rr);
        gr.addColorStop(0, 'rgba(' + (cc[0] | 0) + ',' + (cc[1] | 0) + ',' + (cc[2] | 0) + ',' + specs.a + ')');
        gr.addColorStop(0.55, 'rgba(' + (cc[0] | 0) + ',' + (cc[1] | 0) + ',' + (cc[2] | 0) + ',' + (specs.a * 0.5) + ')');
        gr.addColorStop(1, 'rgba(' + (cc[0] | 0) + ',' + (cc[1] | 0) + ',' + (cc[2] | 0) + ',0)');
        g.fillStyle = gr; g.beginPath(); g.arc(px, py, rr, 0, TAU); g.fill();
      }
    }
  }
  if (spriteCache.size > 26) { const first = spriteCache.keys().next().value; spriteCache.delete(first); }
  spriteCache.set(key, cv);
  return cv;
}
function buildCloudSprites(w, h, sc, cacheIt) {
  const arr = [null, null, null];
  const cover = sc.cloud;
  if (cover <= 0.01) return arr;
  const cc = cloudColor(sc.sunAlt);
  for (let i = 0; i < 3; i++) {
    if (cover <= i * 0.10) continue;
    if (cacheIt) arr[i] = cloudSprite(w, h, sc, i, cover, cc);
    else {
      // temporary uncached build
      const old = spriteCache; spriteCache = new Map();
      arr[i] = cloudSprite(w, h, sc, i, cover, cc);
      const tmp = spriteCache; spriteCache = old; for (const k of tmp.keys()) old.delete(k);
    }
  }
  return arr;
}
function prepareScenes() {
  const W = view.W, H = view.H;
  view.landscape = window.matchMedia('(min-aspect-ratio: 1/1)').matches;
  view.rectA = view.landscape ? { x: 0, y: 0, w: W / 2, h: H } : { x: 0, y: 0, w: W, h: H / 2 };
  view.rectB = view.landscape ? { x: W / 2, y: 0, w: W / 2, h: H } : { x: 0, y: H / 2, w: W, h: H / 2 };
  for (const pair of [[state.sceneA, view.rectA], [state.sceneB, view.rectB]]) {
    const sc = pair[0], rect = pair[1];
    if (!sc) continue;
    sc.cloudSprites = buildCloudSprites(rect.w, rect.h, sc, true);
    sc.spW = rect.w; sc.spH = rect.h;
  }
}

const HORIZON = 0.72;
function celestialXY(rect, alt, az, lat) {
  const w = rect.w, h = rect.h;
  let dx = (az - 180) / 260;
  if (lat < 0) dx = -dx;
  const xf = clamp(0.5 + dx, 0.075, 0.915);
  const k = clamp(alt, 0, 90) / 90;
  const yf = HORIZON - 0.60 * Math.pow(k, 0.85);
  return [rect.x + w * xf, rect.y + h * yf];
}

function moonLitPath(c, cx, cy, r, phase) {
  phase = ((phase % 1) + 1) % 1;
  const a = Math.cos(phase * TAU) * r;
  c.beginPath();
  if (phase <= 0.5) {
    c.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, false);
    if (a >= 0) c.ellipse(cx, cy, Math.max(a, 0.0001), r, 0, Math.PI / 2, -Math.PI / 2, true);
    else c.ellipse(cx, cy, Math.max(-a, 0.0001), r, 0, Math.PI / 2, Math.PI * 1.5, false);
  } else {
    c.arc(cx, cy, r, Math.PI / 2, Math.PI * 1.5, false);
    if (a < 0) c.ellipse(cx, cy, Math.max(-a, 0.0001), r, 0, Math.PI * 1.5, Math.PI * 2.5, false);
    else c.ellipse(cx, cy, Math.max(a, 0.0001), r, 0, Math.PI * 1.5, Math.PI * 0.5, true);
  }
  c.closePath();
}
function drawMoon(c, x, y, r, phase, alpha, halo) {
  if (halo) {
    const g = c.createRadialGradient(x, y, r * 0.5, x, y, r * 4.6);
    g.addColorStop(0, 'rgba(198,212,255,' + (0.30 * alpha) + ')');
    g.addColorStop(0.5, 'rgba(198,212,255,' + (0.10 * alpha) + ')');
    g.addColorStop(1, 'rgba(198,212,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 4.6, 0, TAU); c.fill();
  }
  c.save();
  c.globalAlpha = alpha;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = 'rgba(140,160,208,0.16)'; c.fill();
  moonLitPath(c, x, y, r, phase);
  const lg = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r * 1.1);
  lg.addColorStop(0, '#ffffff'); lg.addColorStop(1, '#d5dff8');
  c.fillStyle = lg; c.fill();
  c.restore();
}
function drawHill(c, x0, w, baseY, amp, freq, phase, color, bottomY) {
  const bot = bottomY || (baseY + amp * 3 + 10);
  c.beginPath();
  c.moveTo(x0, bot);
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const y = baseY - amp * (0.45 + 0.55 * Math.sin(u * freq * TAU + phase)) - amp * 0.35 * Math.sin(u * freq * 2.7 * TAU + phase * 1.9);
    c.lineTo(x0 + u * w, y);
  }
  c.lineTo(x0 + w, bot);
  c.closePath(); c.fillStyle = color; c.fill();
}

function drawSky(c, rect, sc, time, isCard) {
  const x0 = rect.x, y0 = rect.y, w = rect.w, h = rect.h;
  const hz = y0 + h * HORIZON;
  const col = skyColors(sc.sunAlt);
  const S = Math.min(w, h) / 390; // visual scale (main phone half ≈ 390)
  c.save();
  c.beginPath(); c.rect(x0, y0, w, h); c.clip();

  /* 1 — gradient */
  const g = c.createLinearGradient(0, y0, 0, y0 + h);
  g.addColorStop(0, rgb(col.top));
  g.addColorStop(0.55, rgb(col.mid));
  g.addColorStop(0.82, rgb(col.bot));
  g.addColorStop(1, rgb(lerpC(col.bot, col.mid, 0.15)));
  c.fillStyle = g; c.fillRect(x0, y0, w, h);

  /* 1b — twilight horizon glow */
  if (sc.sunAlt > -14 && sc.sunAlt < 6) {
    const [sx] = celestialXY(rect, 0, sc.sunAz, sc.lat);
    const k = clamp(1 - Math.abs(sc.sunAlt + 3.5) / 10, 0, 1);
    const glow = lerpC([255, 170, 96], [255, 120, 80], clamp(-sc.sunAlt / 8, 0, 1));
    const rg = c.createRadialGradient(sx, hz, h * 0.02, sx, hz, h * 0.62);
    rg.addColorStop(0, rgb(glow, 0.42 * k));
    rg.addColorStop(0.45, rgb(glow, 0.18 * k));
    rg.addColorStop(1, rgb(glow, 0));
    c.fillStyle = rg; c.fillRect(x0, y0, w, h);
  }

  /* 2 — stars */
  const sf = starFactor(sc.sunAlt);
  if (sf > 0.01) {
    c.save();
    c.beginPath(); c.rect(x0, y0, w, h * HORIZON); c.clip();
    const n = Math.ceil(sc.stars.length * sf);
    for (let i = 0; i < n; i++) {
      const p = sc.stars[i];
      const tw = 0.55 + 0.45 * Math.pow(0.5 + 0.5 * Math.sin(time * p.sp + p.ph), 2);
      const a = clamp(tw * sf, 0, 1);
      c.fillStyle = 'rgba(236,242,255,' + a.toFixed(3) + ')';
      c.beginPath(); c.arc(x0 + p.x * w, y0 + p.y * h * HORIZON, p.r * S, 0, TAU); c.fill();
    }
    c.restore();
  }

  /* 3 — sun */
  if (sc.sunAlt > -1) {
    const [sx, sy] = celestialXY(rect, sc.sunAlt, sc.sunAz, sc.lat);
    const R = Math.min(w, h) * 0.040;
    const warm = clamp(sc.sunAlt / 12, 0, 1);
    const scol = lerpC([255, 150, 86], [255, 248, 230], warm);
    const hr = R * 9;
    const hg = c.createRadialGradient(sx, sy, R * 0.4, sx, sy, hr);
    hg.addColorStop(0, rgb(scol, 0.62));
    hg.addColorStop(0.35, rgb(scol, 0.24));
    hg.addColorStop(1, rgb(scol, 0));
    c.fillStyle = hg; c.beginPath(); c.arc(sx, sy, hr, 0, TAU); c.fill();
    if (sc.sunAlt > -0.4) {
      c.beginPath(); c.arc(sx, sy, R * (0.92 + 0.14 * warm), 0, TAU);
      c.fillStyle = rgb(scol, clamp((sc.sunAlt + 0.4) / 1.4, 0.4, 1)); c.fill();
    }
  }

  /* 4 — moon */
  if (sc.moonAlt > -4) {
    const [mx, my] = celestialXY(rect, Math.max(sc.moonAlt, 0), sc.moonAz, sc.lat);
    const R = Math.min(w, h) * 0.036;
    const dayFade = sc.sunAlt > 6 ? 0.42 : sc.sunAlt > -2 ? lerp(0.95, 0.42, clamp(sc.sunAlt / 8, 0, 1)) : 1;
    const alpha = dayFade * clamp((sc.moonAlt + 4) / 5, 0, 1);
    if (sc.moonAlt > 0 && alpha > 0.02) drawMoon(c, mx, my, R, sc.moonPhase, alpha, true);
  }

  /* 5 — clouds */
  if (sc.cloud > 0.01 && sc.cloudSprites && sc.spW !== undefined && Math.abs(sc.spW - w) < 1.5) {
    const sp = sc.cloudSprites, a = sc.cloud;
    const ga = [0.95, 0.9, 0.95];
    const speed = [0.004, 0.007, 0.012];
    for (let i = 0; i < 3; i++) {
      if (!sp[i]) continue;
      const off = ((time * speed[i] * w) % w + w) % w;
      c.globalAlpha = ga[i] * (0.55 + 0.45 * a);
      c.drawImage(sp[i], x0 - off, y0, w, h);
      c.drawImage(sp[i], x0 - off + w, y0, w, h);
    }
    c.globalAlpha = 1;
  }

  /* 6 — fog */
  const kind = precipKind(sc.code);
  if (sc.code === 45 || sc.code === 48) {
    const fg = c.createLinearGradient(0, y0 + h * 0.30, 0, hz);
    fg.addColorStop(0, 'rgba(214,222,240,0)');
    fg.addColorStop(0.55, 'rgba(214,222,240,0.28)');
    fg.addColorStop(1, 'rgba(226,233,248,0.46)');
    c.fillStyle = fg; c.fillRect(x0, y0 + h * 0.30, w, hz - (y0 + h * 0.30) + 2);
  }

  /* 7 — horizon haze + ground */
  const haze = c.createLinearGradient(0, hz - h * 0.09, 0, hz);
  haze.addColorStop(0, rgb(col.bot, 0));
  haze.addColorStop(1, rgb(col.bot, 0.55));
  c.fillStyle = haze; c.fillRect(x0, hz - h * 0.09, w, h * 0.09 + 1);
  const far = lerpC(col.bot, [5, 8, 22], 0.72);
  const near = lerpC(col.bot, [3, 5, 14], 0.93);
  drawHill(c, x0, w, hz + 1, h * 0.038, 1.15, (sc.seed % 1000) * 0.0021, rgb(far), y0 + h + 20);
  drawHill(c, x0, w, hz + h * 0.055, h * 0.028, 1.9, (sc.seed % 1000) * 0.0037 + 1.7, rgb(near), y0 + h + 20);

  /* 8 — precipitation */
  if (kind === 1 || kind === 3) {
    const inten = kind === 3 ? 1 : rainIntensity(sc.code);
    const n = Math.round(sc.rain.length * inten);
    c.strokeStyle = 'rgba(190,216,255,0.5)';
    c.lineWidth = Math.max(0.8, w / 620);
    c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const p = sc.rain[i];
      const yy = (p.y + time * p.sp * 0.55) % 1;
      const px = x0 + p.x * w - yy * w * 0.04;
      const py = y0 + yy * h * 1.04;
      c.beginPath(); c.moveTo(px, py); c.lineTo(px - w * 0.012, py + p.len * h); c.stroke();
    }
  }
  if (kind === 2) {
    c.fillStyle = 'rgba(240,246,255,0.86)';
    for (let i = 0; i < sc.snow.length; i++) {
      const p = sc.snow[i];
      const yy = (p.y + time * p.sp) % 1;
      const px = x0 + (p.x + Math.sin(time * 0.7 + p.ph) * p.sw) * w;
      const py = y0 + yy * h * 1.02;
      c.beginPath(); c.arc(px, py, p.r * clamp(S, 0.8, 2.6), 0, TAU); c.fill();
    }
  }
  if (kind === 3) {
    const ph = ((time * 0.21 + (sc.seed % 97) / 97) % 1 + 1) % 1;
    if (ph < 0.018) { c.fillStyle = 'rgba(235,240,255,' + (0.30 * (1 - ph / 0.018)).toFixed(3) + ')'; c.fillRect(x0, y0, w, h); }
  }

  /* 9 — top vignette for text legibility */
  const vg = c.createLinearGradient(0, y0, 0, y0 + h * 0.42);
  vg.addColorStop(0, 'rgba(3,5,16,0.26)');
  vg.addColorStop(1, 'rgba(3,5,16,0)');
  c.fillStyle = vg; c.fillRect(x0, y0, w, h * 0.42);

  c.restore();
}

function drawFrame(time) {
  const W = view.W, H = view.H;
  if (!state.sceneA || !state.sceneB || !view.rectA) return;
  ctx.clearRect(0, 0, W, H);
  drawSky(ctx, view.rectA, state.sceneA, time, false);
  drawSky(ctx, view.rectB, state.sceneB, time, false);
  // seam
  ctx.save();
  if (view.landscape) {
    const x = W / 2;
    const gg = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
    gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(0.5, 'rgba(255,255,255,0.10)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gg; ctx.fillRect(x - 16, 0, 32, H);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x - 0.5, 0, 1, H);
  } else {
    const y = H / 2;
    const gg = ctx.createLinearGradient(0, y - 16, 0, y + 16);
    gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(0.5, 'rgba(255,255,255,0.10)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gg; ctx.fillRect(0, y - 16, W, 32);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(0, y - 0.5, W, 1);
  }
  ctx.restore();
}

/* ---- resize & animation loop ---- */
let rafId = 0, startT = 0, lastDraw = 0;
function resize() {
  const W = window.innerWidth, H = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.W = W; view.H = H; view.dpr = dpr;
  canvas.width = Math.max(2, Math.round(W * dpr)); canvas.height = Math.max(2, Math.round(H * dpr));
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  prepareScenes();
  drawFrame(0);
}
function loop(ts) {
  if (!state.visible) { rafId = 0; return; }
  if (ts - lastDraw >= 33) { lastDraw = ts; drawFrame((ts - startT) / 1000); }
  rafId = requestAnimationFrame(loop);
}
function startLoop() {
  cancelAnimationFrame(rafId); rafId = 0;
  if (!state.ready) return;
  if (mqReduce.matches) { drawFrame(0); return; }
  startT = performance.now(); lastDraw = 0;
  rafId = requestAnimationFrame(loop);
}

/* =========================================================================
 * 9. share card (1080 × 1920)
 * ========================================================================= */
function cText(c, txt, x, y, font, alpha, align) {
  c.font = font; c.globalAlpha = alpha; c.textAlign = align || 'center'; c.textBaseline = 'alphabetic';
  c.fillStyle = '#fff'; c.fillText(txt, x, y); c.globalAlpha = 1;
}
function drawWxGlyph(c, x, y, s, code, isDay) {
  const k = wxKind(code, isDay);
  c.save(); c.translate(x, y);
  const sun = (dx, dy, r) => {
    c.beginPath(); c.arc(dx, dy, r, 0, TAU); c.fillStyle = '#ffd166'; c.fill();
    c.strokeStyle = '#ffd166'; c.lineWidth = s * 0.07; c.lineCap = 'round';
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; c.beginPath(); c.moveTo(dx + Math.cos(a) * r * 1.38, dy + Math.sin(a) * r * 1.38); c.lineTo(dx + Math.cos(a) * r * 1.85, dy + Math.sin(a) * r * 1.85); c.stroke(); }
  };
  const moon = (dx, dy, r) => {
    drawMoon(c, dx, dy, r, 0.16, 1, false);
  };
  const cloud = (dx, dy, w, color) => {
    const h = w * 0.6;
    c.fillStyle = color; c.beginPath();
    c.arc(dx - w * 0.30, dy + h * 0.06, w * 0.25, 0, TAU);
    c.arc(dx - w * 0.02, dy - h * 0.10, w * 0.33, 0, TAU);
    c.arc(dx + w * 0.27, dy + h * 0.03, w * 0.26, 0, TAU);
    c.rect(dx - w * 0.535, dy + h * 0.04, w * 1.03, h * 0.29);
    c.fill();
  };
  switch (k) {
    case 'sun': sun(0, 0, s * 0.25); break;
    case 'moon': moon(0, 0, s * 0.32); break;
    case 'partly-d': sun(-s * 0.17, -s * 0.18, s * 0.15); cloud(s * 0.07, s * 0.10, s * 0.80, '#eef2fc'); break;
    case 'partly-n': moon(-s * 0.17, -s * 0.17, s * 0.18); cloud(s * 0.07, s * 0.10, s * 0.80, '#eef2fc'); break;
    case 'cloud': cloud(0, 0, s * 0.86, '#e3e9f8'); break;
    case 'fog':
      cloud(0, -s * 0.10, s * 0.80, '#dfe6f7');
      c.strokeStyle = '#dfe6f7'; c.lineWidth = s * 0.075; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-s * 0.30, s * 0.22); c.lineTo(s * 0.30, s * 0.22); c.moveTo(-s * 0.20, s * 0.36); c.lineTo(s * 0.20, s * 0.36); c.stroke();
      break;
    case 'rain':
      cloud(0, -s * 0.08, s * 0.80, '#d6dff3');
      c.strokeStyle = '#8fc4ff'; c.lineWidth = s * 0.07; c.lineCap = 'round';
      for (const dx of [-0.2, 0, 0.2]) { c.beginPath(); c.moveTo(dx * s, s * 0.16); c.lineTo(dx * s - s * 0.04, s * 0.36); c.stroke(); }
      break;
    case 'snow':
      cloud(0, -s * 0.08, s * 0.80, '#dfe6f7');
      c.fillStyle = '#f2f7ff';
      for (const dx of [-0.2, 0, 0.2]) { c.beginPath(); c.arc(dx * s, s * 0.27, s * 0.055, 0, TAU); c.fill(); }
      break;
    case 'thunder':
      cloud(0, -s * 0.08, s * 0.80, '#cfd8ee');
      c.fillStyle = '#ffd166'; c.beginPath();
      c.moveTo(s * 0.04, -s * 0.02); c.lineTo(-s * 0.09, s * 0.19); c.lineTo(s * 0.0, s * 0.19); c.lineTo(-s * 0.05, s * 0.40); c.lineTo(s * 0.12, s * 0.13); c.lineTo(s * 0.03, s * 0.13); c.closePath(); c.fill();
      break;
  }
  c.restore();
}
function cardHalfText(c, top, city, sc, weather){
  const cx = 540;
  const off = top ? 0 : 960;
  c.save();
  c.shadowColor = 'rgba(0,0,20,0.5)'; c.shadowBlur = 26; c.shadowOffsetY = 4;
  // scrim
  const sg = c.createLinearGradient(0, off, 0, off + 430);
  sg.addColorStop(0, 'rgba(3,5,16,0.42)'); sg.addColorStop(1, 'rgba(3,5,16,0)');
  c.fillStyle = sg; c.fillRect(0, off, 1080, 430);
  if (top) {
    c.font = '600 27px ' + FONT; c.textAlign = 'center'; c.globalAlpha = 0.82; c.fillStyle = '#fff';
    try { c.letterSpacing = '9px'; } catch (e) {}
    c.fillText('OPPOSITESKY', cx + 4, 122);
    try { c.letterSpacing = '0px'; } catch (e) {}
    c.globalAlpha = 1;
  }
  const nameY = off + (top ? 232 : 142);
  cText(c, city.name, cx, nameY, '600 58px ' + FONT, 0.98);
  cText(c, regionName(city.cc), cx, nameY + 46, '500 27px ' + FONT, 0.74);
  const d = now();
  cText(c, hmStr(d, city.tz, state.lang), cx, nameY + 222, '200 170px ' + FONT, 1);
  // weather line: glyph + temp
  const hasW = weather && weather.ok;
  const tempTxt = hasW ? Math.round(weather.temp) + '°C' : '—';
  c.font = '500 46px ' + FONT;
  const tw = c.measureText(tempTxt).width;
  const gs = 56, gap = 12, total = gs + gap + tw, sx = cx - total / 2;
  drawWxGlyph(c, sx + gs / 2, nameY + 300 - gs * 0.18, gs, hasW ? weather.code : null, sc.isDay);
  cText(c, tempTxt, sx + gs + gap, nameY + 300, '500 46px ' + FONT, 0.98, 'left');
  // sun line
  const rise = sc.sunrise ? '↑ ' + sc.sunrise : '', set = sc.sunset ? '↓ ' + sc.sunset : '';
  cText(c, (rise + '      ' + set).trim(), cx, nameY + 366, '500 28px ' + FONT, 0.8);
  c.restore();
}
function renderCard() {
  const CW = 1080, CH = 1920;
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  const c = cv.getContext('2d');
  const rA = { x: 0, y: 0, w: CW, h: CH / 2 }, rB = { x: 0, y: CH / 2, w: CW, h: CH / 2 };
  const scA = Object.assign({}, state.sceneA), scB = Object.assign({}, state.sceneB);
  scA.cloudSprites = buildCloudSprites(rA.w, rA.h, scA, false); scA.spW = rA.w; scA.spH = rA.h;
  scB.cloudSprites = buildCloudSprites(rB.w, rB.h, scB, false); scB.spW = rB.w; scB.spH = rB.h;
  drawSky(c, rA, scA, 0, true);
  drawSky(c, rB, scB, 0, true);
  // seam line
  c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(0, CH / 2 - 1, CW, 2);

  cardHalfText(c, true, state.me, scA, state.weatherA);
  cardHalfText(c, false, state.other, scB, state.weatherB);

  // seam pill
  const km = fmtKm(state.distKm);
  const l1 = fmtDiff(state.diffMin) + '  ·  ' + km + ' km';
  const l2 = t('fromAntipode', { km: km });
  c.save();
  c.font = '600 34px ' + FONT;
  const w1 = c.measureText(l1).width;
  c.font = '500 24px ' + FONT;
  const w2 = c.measureText(l2).width;
  const pw = Math.max(w1, w2) + 84, ph = 118, px = CW / 2 - pw / 2, py = CH / 2 - ph / 2;
  c.beginPath();
  if (c.roundRect) c.roundRect(px, py, pw, ph, ph / 2); else c.rect(px, py, pw, ph);
  c.fillStyle = 'rgba(6,10,26,0.66)'; c.fill();
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.30)'; c.stroke();
  c.shadowColor = 'rgba(0,0,20,0.5)'; c.shadowBlur = 16; c.shadowOffsetY = 2;
  cText(c, l1, CW / 2, CH / 2 - 8, '600 34px ' + FONT, 1);
  cText(c, l2, CW / 2, CH / 2 + 32, '500 24px ' + FONT, 0.82);
  c.restore();

  // footer
  c.save();
  c.shadowColor = 'rgba(0,0,20,0.6)'; c.shadowBlur = 14;
  cText(c, 'OppositeSky · bacoi-server.github.io/oppositesky', CW / 2, 1856, '500 23px ' + FONT, 0.66);
  cText(c, 'Weather data by Open-Meteo.com · City data: GeoNames (CC BY 4.0)', CW / 2, 1889, '400 19px ' + FONT, 0.52);
  c.restore();
  return cv;
}
function cardFileName() {
  const clean = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return 'oppositesky-' + clean(state.me.name) + '-' + clean(state.other.name) + '.png';
}
let cardBusy = false;
function saveCard() {
  if (cardBusy || !state.sceneA || !state.sceneB) return;
  cardBusy = true;
  let cv;
  try { cv = renderCard(); } catch (e) { console.error(e); cardBusy = false; toast(t('locError')); return; }
  cv.toBlob(async function (blob) {
    cardBusy = false;
    if (!blob) { toast(t('locError')); return; }
    const fname = cardFileName();
    try {
      const file = new File([blob], fname, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
        try { await navigator.share({ files: [file], title: t('shareTitle'), text: t('shareTitle') }); toast(t('cardSaved')); return; }
        catch (e) { if (e && e.name === 'AbortError') return; }
      }
    } catch (e) {}
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = fname; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 8000);
    toast(t('cardSaved'));
  }, 'image/png');
}

/* =========================================================================
 * 10. format helpers
 * ========================================================================= */
function fmtKm(km) { if (km < 10) return km.toFixed(1); return Math.round(km).toLocaleString('en-US'); }
function fmtDiff(m) {
  if (m == null) return '—';
  const a = Math.abs(m), h = Math.floor(a / 60), mm = a % 60;
  const sign = m < 0 ? MINUS : (m > 0 ? '+' : '');
  if (h === 0 && mm === 0) return '0h';
  return sign + h + 'h' + (mm ? (mm < 10 ? '0' + mm : mm) + 'm' : '');
}

/* =========================================================================
 * 11. DOM rendering
 * ========================================================================= */
function applyStaticTexts() {
  $('#tagline').textContent = t('tagline');
  $('#lblLoc').textContent = t('useLocation');
  $('#lblSwap').textContent = t('swap');
  $('#lblCard').textContent = t('saveCard');
  $('#langCode').textContent = state.lang.toUpperCase();
  $('#langClose').setAttribute('aria-label', t('close'));
  $('#btnLoc').setAttribute('aria-label', t('useLocation'));
  $('#btnSwap').setAttribute('aria-label', t('swap'));
  $('#btnCard').setAttribute('aria-label', t('saveCard'));
  $('#langTitle').textContent = t('langTitle');
  $('#langSearch').placeholder = t('langSearch');
  $('#langMoreTitle').textContent = t('langMore');
}
function panelSide(side) {
  const isA = side === 'A';
  const city = isA ? state.me : state.other;
  const w = isA ? state.weatherA : state.weatherB;
  const sc = isA ? state.sceneA : state.sceneB;
  const p = side.toLowerCase();
  if (!city) return;
  $('#' + p + 'Name').textContent = city.name;
  $('#' + p + 'CC').textContent = regionName(city.cc);
  const iconEl = $('#' + p + 'Icon'), tempEl = $('#' + p + 'Temp');
  if (w && w.ok) {
    const isDay = w.isDay;
    iconEl.innerHTML = wxIcon(w.code, isDay);
    tempEl.textContent = Math.round(w.temp) + '°';
  } else {
    iconEl.innerHTML = wxIcon(null, sc ? sc.isDay : true);
    tempEl.textContent = '—';
  }
  const riseEl = $('#' + p + 'Rise'), setEl = $('#' + p + 'Set');
  const r = sc ? sc.sunrise : '', s = sc ? sc.sunset : '';
  riseEl.innerHTML = r ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V6M6.5 11.5L12 6l5.5 5.5"/></svg>' + r : '';
  setEl.innerHTML = s ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v13M6.5 12.5L12 18l5.5-5.5"/></svg>' + s : '';
  riseEl.title = t('sunrise') + ' ' + r;
  setEl.title = t('sunset') + ' ' + s;
}
function updateClocks() {
  if (!state.me || !state.other) return;
  const d = now(), lang = state.lang;
  $('#aTime').textContent = hmStr(d, state.me.tz, lang);
  $('#bTime').textContent = hmStr(d, state.other.tz, lang);
  const dA = dateStr(d, state.me.tz), dB = dateStr(d, state.other.tz);
  const bDay = $('#bDay');
  if (dB && dA && dB !== dA) { bDay.hidden = false; bDay.textContent = dB; } else { bDay.hidden = true; }
}
const ICO_CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.6"/><path d="M12 7.4V12l3 1.9"/></svg>';
const ICO_GLOBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4c2.5 2.4 3.8 5.3 3.8 8.6s-1.3 6.2-3.8 8.6c-2.5-2.4-3.8-5.3-3.8-8.6S9.5 5.8 12 3.4z"/></svg>';
function updateBadge() {
  const el = $('#badge');
  const km = fmtKm(state.distKm);
  const icon = state.mode === 'twin' ? ICO_CLOCK : ICO_GLOBE;
  el.innerHTML = icon + '<span>' + fmtDiff(state.diffMin) + '</span><span class="sep">·</span><span>' + km + ' km</span>';
  const label = (state.mode === 'twin' ? t('twin') : t('antipode')) + ' · ' + t('fromAntipode', { km: km }) + ' · ' + fmtDiff(state.diffMin);
  el.title = label; el.setAttribute('aria-label', label);
}
function renderInfo() {
  if (!state.me || !state.other) return;
  document.title = state.me.name + ' ↔ ' + state.other.name + ' — OppositeSky · ' + t(state.mode === 'twin' ? 'twin' : 'antipode');
  panelSide('A'); panelSide('B');
  updateClocks();
  updateBadge();
  updateSuggestion();
}
function updateSuggestion() {
  const sug = $('#sugChip'), tr = $('#transChip');
  if (state.suggestLang && state.suggestLang !== state.lang && !state.manualLang && LANG_NAMES[state.suggestLang]) {
    sug.textContent = t('suggest', { lang: LANG_NAMES[state.suggestLang] });
    sug.classList.add('show'); sug.dataset.lang = state.suggestLang;
  } else { sug.classList.remove('show'); delete sug.dataset.lang; }
  if (state.unsupportedLocale && !state.manualLang && !state.hashLang) {
    tr.textContent = t('translateTo', { lang: state.unsupportedName || state.unsupportedLocale });
    tr.classList.add('show');
  } else tr.classList.remove('show');
}

/* ---- toast ---- */
let toastTimer = 0;
function toast(msg, ms) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer);
  if (ms !== 0) toastTimer = setTimeout(() => el.classList.remove('show'), ms || 2600);
}
function hideToast() { clearTimeout(toastTimer); $('#toast').classList.remove('show'); }

/* =========================================================================
 * 12. language UI
 * ========================================================================= */
function nativeLangName(code) {
  try {
    let n = new Intl.DisplayNames([code], { type: 'language' }).of(code) || code;
    return n.charAt(0).toUpperCase() + n.slice(1);
  } catch (e) { return code; }
}
function detectLang() {
  try {
    const saved = localStorage.getItem('os_lang');
    if (saved && SUPPORTED.includes(saved)) { state.manualLang = true; return saved; }
  } catch (e) {}
  const list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];
  for (const l of list) {
    const b = String(l).toLowerCase().split('-')[0];
    if (SUPPORTED.includes(b)) return b;
  }
  const prim = String(list[0] || 'en').toLowerCase().split('-')[0];
  if (prim && prim !== 'zh' && prim.length >= 2) {
    state.unsupportedLocale = prim;
    state.unsupportedName = nativeLangName(prim);
  }
  return 'en';
}
function applyLangDir() {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
}
function setLang(code, manual) {
  if (!SUPPORTED.includes(code)) return;
  state.lang = code;
  if (manual) {
    try { localStorage.setItem('os_lang', code); } catch (e) {}
    state.manualLang = true; state.suggestLang = null;
  }
  applyLangDir();
  applyStaticTexts();
  if (state.me && state.other) {
    // sunrise/sunset strings may need re-format if from SunCalc fallback
    if (state.sceneA && state.sceneB && !(state.weatherA && state.weatherA.ok)) refreshScenes();
    renderInfo();
  }
  buildLangList();
  updateHash();
}
function publicUrl() { return location.origin + location.pathname; }
function gtranslateUrl(code) {
  return 'https://translate.google.com/translate?sl=auto&tl=' + encodeURIComponent(code) + '&u=' + encodeURIComponent(publicUrl());
}
let langListBuilt = false;
function buildLangList() {
  const listEl = $('#langList'), rareEl = $('#rareList');
  if (!langListBuilt) {
    listEl.innerHTML = SUPPORTED.map(code =>
      '<button type="button" class="lang-item" data-code="' + code + '" data-q="' + (LANG_NAMES[code] + ' ' + EN_NAMES[code] + ' ' + code).toLowerCase() + '">' +
      '<span class="li-l"><span class="li-native">' + LANG_NAMES[code] + '</span><small>' + EN_NAMES[code] + '</small></span></button>').join('') +
      '<div class="empty" id="langEmpty" hidden></div>';
    rareEl.innerHTML = RARE.map(function (r) {
      return '<button type="button" class="lang-item" data-rare="' + r[0] + '" data-q="' + (r[1] + ' ' + r[2] + ' ' + r[0]).toLowerCase() + '">' +
        '<span class="li-l"><span class="li-native">' + r[1] + '</span><small>' + r[2] + '</small></span><small>↗</small></button>';
    }).join('');
    listEl.addEventListener('click', function (e) {
      const b = e.target.closest('.lang-item'); if (!b || !b.dataset.code) return;
      setLang(b.dataset.code, true); closeModal();
    });
    rareEl.addEventListener('click', function (e) {
      const b = e.target.closest('.lang-item'); if (!b || !b.dataset.rare) return;
      window.open(gtranslateUrl(b.dataset.rare), '_blank', 'noopener');
    });
    langListBuilt = true;
  }
  listEl.querySelectorAll('.lang-item').forEach(function (b) { b.classList.toggle('active', b.dataset.code === state.lang); });
  $('#langTitle').textContent = t('langTitle');
  $('#langSearch').placeholder = t('langSearch');
  $('#langMoreTitle').textContent = t('langMore');
  $('#langClose').setAttribute('aria-label', t('close'));
  filterLangs($('#langSearch').value);
}
function filterLangs(qRaw) {
  const q = String(qRaw || '').trim().toLowerCase();
  let sN = 0, rN = 0;
  document.querySelectorAll('#langList .lang-item').forEach(function (b) { const ok = !q || b.dataset.q.indexOf(q) !== -1; b.hidden = !ok; if (ok) sN++; });
  document.querySelectorAll('#rareList .lang-item').forEach(function (b) { const ok = !q || b.dataset.q.indexOf(q) !== -1; b.hidden = !ok; if (ok) rN++; });
  const emp = $('#langEmpty'); if (emp) { emp.hidden = (sN + rN) > 0; emp.textContent = t('noResults'); }
  $('#langMoreTitle').hidden = rN === 0;
  $('#rareList').hidden = rN === 0;
}
function openModal() {
  $('#langModal').hidden = false;
  $('#langSearch').value = '';
  filterLangs('');
  setTimeout(function () { try { $('#langSearch').focus(); } catch (e) {} }, 60);
}
function closeModal() { $('#langModal').hidden = true; }

/* =========================================================================
 * 13. location + hash
 * ========================================================================= */
function parseHash() {
  const out = {};
  try {
    const h = (location.hash || '').replace(/^#/, '');
    if (!h) return out;
    h.split('&').forEach(function (kv) {
      const i = kv.indexOf('='); if (i < 0) return;
      out[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
    });
  } catch (e) {}
  return out;
}
function updateHash() {
  if (!state.me) return;
  const h = 'p=' + round2(state.me.lat) + ',' + round2(state.me.lng) + '&m=' + (state.mode === 'twin' ? 'twin' : 'anti') + '&l=' + state.lang;
  try { history.replaceState(null, '', location.pathname + location.search + '#' + h); } catch (e) {}
}
function resolveInitialMe(hash) {
  if (hash.p) {
    const parts = String(hash.p).split(',').map(Number);
    if (parts.length === 2 && isFinite(parts[0]) && isFinite(parts[1]) && Math.abs(parts[0]) <= 90 && Math.abs(parts[1]) <= 180) {
      const lat = round2(parts[0]), lng = round2(parts[1]);
      const c = findNearestCity(lat, lng);
      if (c) return { name: c[0], cc: c[1], lat: lat, lng: lng, tz: c[4], pop: c[5], src: 'hash' };
    }
  }
  let tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  let c = tz ? cityInTz(tz) : null;
  if (!c) c = cityInTz('Asia/Seoul') || state.cities[0];
  return { name: c[0], cc: c[1], lat: c[2], lng: c[3], tz: c[4], pop: c[5], src: 'tz' };
}
function useMyLocation() {
  if (!navigator.geolocation) { toast(t('locError')); return; }
  toast(t('locating'), 0);
  let done = false;
  const finish = function (msg, ms) { if (done) return; done = true; if (msg) toast(msg, ms || 2600); else hideToast(); };
  try {
    navigator.geolocation.getCurrentPosition(function (pos) {
      const lat = round2(pos.coords.latitude), lng = round2(pos.coords.longitude);
      const c = findNearestCity(lat, lng);
      if (!c) { finish(t('locError')); return; }
      state.me = { name: c[0], cc: c[1], lat: lat, lng: lng, tz: c[4], pop: c[5], src: 'gps' };
      state.gpsCity = c;
      const l = CC2LANG[c[1]];
      state.suggestLang = (!state.manualLang && l && l !== state.lang) ? l : null;
      state.idx = { twin: 0, anti: 0 };
      recomputePair(); applyPick(); updateHash();
      computeScenes(); renderInfo();
      fetchWeather();
      finish('');
    }, function (err) {
      finish(t(err && err.code === 1 ? 'locDenied' : 'locError'), 3400);
    }, { enableHighAccuracy: false, timeout: 9000, maximumAge: 600000 });
  } catch (e) { finish(t('locError')); }
}

/* =========================================================================
 * 14. scenes lifecycle
 * ========================================================================= */
function computeScenes() {
  if (!state.me || !state.other) return;
  state.sceneA = makeScene({ lat: state.me.lat, lng: state.me.lng, name: state.me.name, cc: state.me.cc, tz: state.me.tz }, state.weatherA);
  state.sceneB = makeScene({ lat: state.other.lat, lng: state.other.lng, name: state.other.name, cc: state.other.cc, tz: state.other.tz }, state.weatherB);
  prepareScenes();
  drawFrame(0);
}
function refreshScenes() {
  if (!state.me || !state.other) return;
  computeScenes();
  // DST / day rollover safety: re-check diff
  const d = now();
  const offM = tzOffsetMin(d, state.me.tz), offO = tzOffsetMin(d, state.other.tz);
  if (offM != null && offO != null) state.diffMin = offO - offM;
  panelSide('A'); panelSide('B'); updateBadge(); updateClocks();
}

/* =========================================================================
 * 15. events + boot
 * ========================================================================= */
function bind() {
  $('#btnLoc').addEventListener('click', useMyLocation);
  $('#btnSwap').addEventListener('click', swapPair);
  $('#btnCard').addEventListener('click', saveCard);
  $('#langBtn').addEventListener('click', openModal);
  $('#langClose').addEventListener('click', closeModal);
  $('#langModal').addEventListener('click', function (e) { if (e.target === $('#langModal')) closeModal(); });
  $('#langSearch').addEventListener('input', function (e) { filterLangs(e.target.value); });
  $('#sugChip').addEventListener('click', function () {
    const l = this.dataset.lang; if (!l) return;
    setLang(l, true); renderInfo();
  });
  $('#transChip').addEventListener('click', function () {
    if (state.unsupportedLocale) window.open(gtranslateUrl(state.unsupportedLocale), '_blank', 'noopener');
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#langModal').hidden) closeModal(); });
  let rt = 0;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { resize(); }, 80); });
  window.addEventListener('orientationchange', function () { setTimeout(resize, 220); });
  document.addEventListener('visibilitychange', function () {
    state.visible = !document.hidden;
    if (state.visible) { refreshScenes(); fetchWeather(); startLoop(); }
    else { cancelAnimationFrame(rafId); rafId = 0; }
  });
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', function () { startLoop(); });
}

async function boot() {
  bind();
  const hash = parseHash();
  state.hashLang = (hash.l && SUPPORTED.includes(hash.l)) ? hash.l : null;
  let lang = detectLang();
  if (state.hashLang && !state.manualLang) lang = state.hashLang;
  state.lang = lang;
  applyLangDir();
  applyStaticTexts();
  state.cities = await loadCities();
  state.me = resolveInitialMe(hash);
  state.mode = hash.m === 'anti' ? 'anti' : 'twin';
  recomputePair();
  applyPick();
  updateHash();
  state.ready = true;
  computeScenes();
  resize();
  renderInfo();
  buildLangList();
  fetchWeather();
  startLoop();
  // timers
  setInterval(updateClocks, 1000);
  setInterval(refreshScenes, 60000);
  setInterval(function () { if (state.visible) fetchWeather(); }, 600000);
}

/* debug / QA hooks (harmless) */
window.__OS = {
  state: state, view: view, renderCard: renderCard,
  setTime: function (ts) { state._now = ts ? new Date(ts) : null; refreshScenes(); renderInfo(); drawFrame(0); if (!mqReduce.matches) startLoop(); },
  draw: function (tm) { drawFrame(tm || 0); },
  refresh: function () { refreshScenes(); },
  ready: function () { return !!(state.me && state.other); }
};

boot();

})();

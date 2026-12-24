/* TapAngle v3.1 — world preset photo spots (45 landmarks, 0 ms / no-network seed layer).
   id · lat · lng · cat · time · names (en + ko). Coordinates: public landmark coordinates (WGS84).
   Rendered instantly on moveend at zoom >= 5; richer Wikipedia / OSM items replace them as they arrive. */
window.TAPANGLE_SEED = [
  /* ── Europe (13) ── */
  { id: "sagrada", lat: 41.40363, lng: 2.17436, cat: "church", time: "golden", n: { en: "Sagrada Família", ko: "사그라다 파밀리아" } },
  { id: "louvre", lat: 48.86061, lng: 2.33764, cat: "museum", time: "blue", n: { en: "Louvre Museum", ko: "루브르 박물관" } },
  { id: "notre-dame", lat: 48.85297, lng: 2.34990, cat: "church", time: "golden", n: { en: "Notre-Dame de Paris", ko: "노트르담 대성당" } },
  { id: "sacre-coeur", lat: 48.88670, lng: 2.34310, cat: "church", time: "sunrise", n: { en: "Sacré-Cœur", ko: "사크레쾨르 대성당" } },
  { id: "arc-triomphe", lat: 48.87379, lng: 2.29500, cat: "monument", time: "blue", n: { en: "Arc de Triomphe", ko: "개선문" } },
  { id: "brandenburg", lat: 52.51627, lng: 13.37770, cat: "gate", time: "blue", n: { en: "Brandenburg Gate", ko: "브란덴부르크 문" } },
  { id: "neuschwanstein", lat: 47.55760, lng: 10.74980, cat: "castle", time: "golden", n: { en: "Neuschwanstein Castle", ko: "노이슈반슈타인 성" } },
  { id: "trevi", lat: 41.90093, lng: 12.48330, cat: "artwork", time: "blue", n: { en: "Trevi Fountain", ko: "트레비 분수" } },
  { id: "duomo-milano", lat: 45.46416, lng: 9.19162, cat: "church", time: "golden", n: { en: "Duomo di Milano", ko: "밀라노 대성당" } },
  { id: "rialto", lat: 45.43800, lng: 12.33590, cat: "bridge", time: "golden", n: { en: "Rialto Bridge", ko: "리알토 다리" } },
  { id: "oia-santorini", lat: 36.46180, lng: 25.37530, cat: "village", time: "sunset", n: { en: "Oia, Santorini", ko: "산토리니 오이아" } },
  { id: "parthenon", lat: 37.97153, lng: 23.72673, cat: "historic", time: "golden", n: { en: "Parthenon", ko: "파르테논 신전" } },
  { id: "big-ben", lat: 51.50073, lng: -0.12463, cat: "tower", time: "blue", n: { en: "Big Ben", ko: "빅벤" } },
  /* ── North America (8) ── */
  { id: "times-square", lat: 40.75800, lng: -73.98554, cat: "square", time: "night", n: { en: "Times Square", ko: "타임스퀘어" } },
  { id: "central-park", lat: 40.77400, lng: -73.97090, cat: "park", time: "golden", n: { en: "Central Park", ko: "센트럴 파크" } },
  { id: "statue-liberty", lat: 40.68925, lng: -74.04450, cat: "monument", time: "sunrise", n: { en: "Statue of Liberty", ko: "자유의 여신상" } },
  { id: "empire-state", lat: 40.74844, lng: -73.98566, cat: "tower", time: "blue", n: { en: "Empire State Building", ko: "엠파이어 스테이트 빌딩" } },
  { id: "golden-gate", lat: 37.81992, lng: -122.47826, cat: "bridge", time: "golden", n: { en: "Golden Gate Bridge", ko: "금문교" } },
  { id: "hollywood", lat: 34.13412, lng: -118.32155, cat: "viewpoint", time: "golden", n: { en: "Hollywood Sign", ko: "할리우드 사인" } },
  { id: "grand-canyon", lat: 36.06160, lng: -112.10760, cat: "viewpoint", time: "sunrise", n: { en: "Grand Canyon · Mather Point", ko: "그랜드 캐니언" } },
  { id: "niagara", lat: 43.09621, lng: -79.03774, cat: "waterfall", time: "blue", n: { en: "Niagara Falls", ko: "나이아가라 폭포" } },
  /* ── South America (3) ── */
  { id: "christ-redeemer", lat: -22.95192, lng: -43.21049, cat: "monument", time: "golden", n: { en: "Christ the Redeemer", ko: "구세주 그리스도 상" } },
  { id: "machu-picchu", lat: -13.16314, lng: -72.54513, cat: "historic", time: "sunrise", n: { en: "Machu Picchu", ko: "마추픽추" } },
  { id: "iguazu-falls", lat: -25.69530, lng: -54.43670, cat: "waterfall", time: "golden", n: { en: "Iguazu Falls", ko: "이과수 폭포" } },
  /* ── Oceania (3) ── */
  { id: "sydney-opera", lat: -33.85678, lng: 151.21530, cat: "attraction", time: "golden", n: { en: "Sydney Opera House", ko: "시드니 오페라 하우스" } },
  { id: "sydney-harbour-bridge", lat: -33.85231, lng: 151.21079, cat: "bridge", time: "golden", n: { en: "Sydney Harbour Bridge", ko: "시드니 하버 브리지" } },
  { id: "uluru", lat: -25.34440, lng: 131.03690, cat: "peak", time: "sunrise", n: { en: "Uluru", ko: "울루루" } },
  /* ── Middle East (4) ── */
  { id: "burj-khalifa", lat: 25.19720, lng: 55.27440, cat: "tower", time: "night", n: { en: "Burj Khalifa", ko: "부르즈 할리파" } },
  { id: "petra", lat: 30.32220, lng: 35.45160, cat: "historic", time: "sunrise", n: { en: "Petra", ko: "페트라" } },
  { id: "giza-pyramids", lat: 29.97920, lng: 31.13420, cat: "monument", time: "golden", n: { en: "Pyramids of Giza", ko: "기자 피라미드" } },
  { id: "hagia-sophia", lat: 41.00860, lng: 28.98020, cat: "historic", time: "golden", n: { en: "Hagia Sophia", ko: "아야 소피아" } },
  /* ── Southeast Asia (4) ── */
  { id: "angkor-wat", lat: 13.41250, lng: 103.86698, cat: "temple", time: "sunrise", n: { en: "Angkor Wat", ko: "앙코르 와트" } },
  { id: "ha-long-bay", lat: 20.91010, lng: 107.18390, cat: "island", time: "golden", n: { en: "Ha Long Bay", ko: "하롱베이" } },
  { id: "borobudur", lat: -7.60790, lng: 110.20380, cat: "temple", time: "sunrise", n: { en: "Borobudur", ko: "보로부두르" } },
  { id: "marina-bay-sands", lat: 1.28340, lng: 103.86070, cat: "tower", time: "night", n: { en: "Marina Bay Sands", ko: "마리나 베이 샌즈" } },
  /* ── East Asia (10) ── */
  { id: "namsan-tower", lat: 37.55120, lng: 126.98820, cat: "tower", time: "night", n: { en: "N Seoul Tower", ko: "남산서울타워" } },
  { id: "bukhon", lat: 37.58260, lng: 126.98300, cat: "village", time: "golden", n: { en: "Bukchon Hanok Village", ko: "북촌한옥마을" } },
  { id: "haeundae", lat: 35.15860, lng: 129.16030, cat: "beach", time: "golden", n: { en: "Haeundae Beach", ko: "해운대해수욕장" } },
  { id: "tokyo-tower", lat: 35.65858, lng: 139.74543, cat: "tower", time: "night", n: { en: "Tokyo Tower", ko: "도쿄 타워" } },
  { id: "tokyo-skytree", lat: 35.71006, lng: 139.81070, cat: "tower", time: "blue", n: { en: "Tokyo Skytree", ko: "도쿄 스카이트리" } },
  { id: "meiji-jingu", lat: 35.67640, lng: 139.69930, cat: "temple", time: "golden", n: { en: "Meiji Jingu", ko: "메이지 신궁" } },
  { id: "fushimi-inari", lat: 34.96714, lng: 135.77267, cat: "temple", time: "golden", n: { en: "Fushimi Inari Taisha", ko: "후시미 이나리 신사" } },
  { id: "kinkakuji", lat: 35.03937, lng: 135.72924, cat: "temple", time: "golden", n: { en: "Kinkaku-ji", ko: "금각사" } },
  { id: "victoria-peak", lat: 22.27590, lng: 114.14550, cat: "viewpoint", time: "blue", n: { en: "Victoria Peak", ko: "빅토리아 피크" } },
  { id: "great-wall", lat: 40.43190, lng: 116.57040, cat: "historic", time: "golden", n: { en: "Great Wall · Mutianyu", ko: "만리장성 무톈위" } }
];

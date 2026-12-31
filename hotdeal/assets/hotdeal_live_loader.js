/*!
 * hotdeal_live_loader.js — 오늘핫딜 v12 「실시간 쿠팡 특가」 로더 (v1.2.0 · 2026-12-31)
 *   v12: 카테고리 매핑 보완 — 가전·디지털(appliance-digital)·홈·인테리어(home-interior) 칩 추가,
 *        의자·행거·드레스룸·서랍장·와이파이 증폭기·TV·이어폰·건전지·전기요·멀티탭·핫팩·케이크 등 오분류 해소.
 *
 *   의존성 없는 바닐라 JS(ES5 문법). 브라우저에서는 window.HotdealLive, Node/번들러에서는 module.exports.
 *
 *   역할
 *     1) 쿠팡 파트너스 공식 Open API 스냅샷 JSON(30분마다 갱신, cron 7,37 * * * *)을 fetch
 *        · 1순위 raw.githubusercontent.com/yoseph1676-commits/hotdeal-live-data/main/coupang_live.json
 *          (CDN 5분 캐시 회피용 5분 버킷 타임스탬프 ?t=Math.floor(Date.now()/300000) 자동 부착)
 *        · 2순위 같은 출처(same-origin) 미러 ./coupang_live.json
 *        · 3순위 페이지에 심어 둔 인라인 스냅샷 <script id="hotdeal-live-inline"> (선택)
 *        · 모두 실패하면 기존 정적 카드를 건드리지 않고 상태만 'fallback'으로 바꾼다.
 *     2) 파싱·검증 → 블랙리스트 제외 → 중복 제거 → 여행·나들이 분리(isTravelOrEvent 우선, 기본 노출 제외) → v9 카테고리 체계로 매핑
 *     3) 카드 HTML 렌더(가격·기준 시각·로켓/무료배송 배지·대가성 문구·rel="sponsored noopener")
 *     4) 상태 바(기준 시각·건수·다시 불러오기) 렌더, document 에 'hotdeal:live' CustomEvent 발행
 *
 *   페이지 쪽 DOM 계약(권장)
 *     <section id="live-block"> ... <div id="live-status" class="live-status" data-state="loading"></div>
 *       ... <div class="deals" id="deals-grid"> [정적 카드들 = 폴백] </div> </section>
 *     HotdealLive.mount({ grid: '#deals-grid', statusEl: '#live-status' });
 *
 *   ⚠️ 보안 원칙
 *     - 모든 문자열은 escapeHtml 로만 HTML 에 넣는다(상품명에 < > & " ' 가 있어도 안전).
 *     - 상품 링크는 https + *.coupang.com 만 허용, 이미지는 https + *.coupangcdn.com / *.coupang.com 만 허용.
 *       그 밖의 스킴·호스트는 해당 상품을 버리거나(링크) 이미지만 뺀다(이미지).
 *     - 가격·랭크 숫자는 Number.isFinite 검사를 통과한 정수만 표시한다(지어낸 숫자 금지).
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.HotdealLive = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.2.0.20261231';

  // ── 기본 설정 ───────────────────────────────────────────────────────────
  var DEFAULT_SOURCES = [
    'https://raw.githubusercontent.com/yoseph1676-commits/hotdeal-live-data/main/coupang_live.json',
    './coupang_live.json',
    '#hotdeal-live-inline'
  ];
  var DEFAULT_TIMEOUT_MS = 5000;
  var CACHE_BUCKET_MS = 300000; // 5분 버킷 — raw.githubusercontent.com CDN max-age=300 회피용

  // 저작권 경고 상세페이지와 연결됐던 상품 코드(v9에서 제외된 5건) — 항상 필터
  var DEFAULT_BLACKLIST = ['H7aO0nE2', 'f4wVmEPw', 'XUT3k074', 'TSuOqaSc', 'vbruPvwf'];

  var DEFAULT_DISCLOSURE = '이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.';

  var CATEGORY_LABEL = {
    'laundry-cleaning': '세제·청소',
    'daily-essentials': '욕실·생활',
    'meal-noodles': '간편식·라면',
    'coffee-drinks': '커피·음료',
    'fresh-produce': '과일·신선식품',
    'protein-health': '단백질·건강',
    'appliance-digital': '가전·디지털',
    'home-interior': '홈·인테리어',
    'travel-nature': '여행·나들이'
  };
  var CATEGORY_ORDER = ['laundry-cleaning', 'daily-essentials', 'meal-noodles', 'coffee-drinks', 'fresh-produce', 'protein-health', 'appliance-digital', 'home-interior', 'travel-nature'];
  var TRAVEL_CATEGORY = 'travel-nature';

  // ── 여행·나들이 판정 휴리스틱(스냅샷에 isTravelOrEvent 플래그가 없을 때만 사용) ──
  var TRAVEL_NAME_RE = /리조트|콘도|호텔|펜션|입장권|이용권|종일권|아쿠아리움|체크인|숙박|글램핑|캠핑|워터파크|스키|리프트|놀이공원|테마파크|티켓|투어|크루즈|항공|렌터카/;
  var TRAVEL_ID_RE = /^100000\d{8}$/;

  // ── v10 카테고리 분류 규칙 — 위에서부터 먼저 맞는 규칙이 이긴다.
  //    (_scripts/audit_build.py 의 RULES 와 같은 순서·같은 패턴; verify_loader.py 가 대조한다.) ──
  var RULES = [
    // v12: 가전·디지털 — TV·이어폰·와이파이 증폭기·건전지·전기요·멀티탭·주방가전은 '욕실·생활'이 아니라 이 칩으로.
    { id: 'appliance-digital', tag: 'appliance', re: /커피머신|머신|그라인더|쿠커|계란찜기|에어프라이어|전자레인지|밥솥|토스터|믹서기|블렌더|청소기|공기청정기|가습기|제습기|선풍기|냉장고|세탁기|건조기|텔레비전|티비|\btv\b|모니터|키보드|마우스|공유기|증폭기|와이파이|스마트워치|스피커|이어폰|헤드폰|충전기|케이블|멀티탭|콘센트|어댑터|건전지|배터리|전기요|전기장판|히터|열풍기|히팅건|온풍기|스마트홈|조명|램프|usb|드라이기|고데기|면도기|체중계|정수기/ },
    // v12: 홈·인테리어 — 의자·행거·드레스룸·서랍장 등 가구·수납은 '욕실·생활'이 아니라 이 칩으로.
    { id: 'home-interior', tag: 'furniture-home', re: /의자|체어|행거|드레스룸|서랍|수납|선반|책상|테이블|식탁|침대|매트리스|소파|장롱|옷장|커튼|러그|카펫|매트|화장대|거울|스툴|벤치|파티션|행잉|신발장|방석|이불|베개|도어락/ },
    // v12: 베이커리·간식(케이크·빵)은 뷰티(크림)보다 먼저 잡는다.
    { id: 'meal-noodles', tag: 'snack-bakery', re: /케이크|빵|베이커리|도넛|와플/ },
    { id: 'daily-essentials', tag: 'beauty-bath', re: /앰플|세럼|크림|로션|토너|에센스|클렌징|팩폼|샴푸|린스|트리트먼트|바디워시|비누|립테라피|립밤|멀티밤|선크림|자외선|마스크팩|미스트|네일|염모|새치|헤어|면봉|입욕제|향수|데오드란트|치약|칫솔|가글|물티슈|화장지|롤화장지/ },
    { id: 'laundry-cleaning', tag: 'kitchen-cleaning', re: /세제|세정제|세탁|유연제|표백|락스|배수구|청소|소독|수세미|스펀지|행주|키친타[월올]|종이호일|호일|매직랩|크린랩|롤백|프레스앤씰|위생장갑|고무장갑|주방저울|클리너|걸레|빗자루|종이컵/ },
    { id: 'coffee-drinks', tag: 'drink', re: /두유|이온음료|탄산|콜라|사이다|주스|음료|커피|라떼|아메리카노|모카|원두|콜드브루|커피믹스|녹차|홍차|보리차|생수|샘물|탄산수/ },
    { id: 'protein-health', tag: 'protein-supplement', re: /닭|연어|삼겹살|목살|소고기|돼지고기|한우|돈육|계란|달걀|대란|구운란|특란|단백질|프로틴|쉐이크|비타민|유산균|프로바이오|오메가|마그네슘|칼슘|아연|홍삼|영양제|건강기능|락토핏|밀크씨슬|글루타치온|철분|엽산|크레아틴/ },
    { id: 'fresh-produce', tag: 'fresh', re: /대파|양파|마늘|감자|고구마|(^|\s)무(\s|$)|콩나물|버섯|딸기|감귤|사과|포도|키위|바나나|수박|참외|토마토|오이|양배추|상추|시금치|브로콜리|당근|파프리카|샐러드|채소|과일|쌀|우유|치즈|요거트|레몬|아보카도|블루베리|망고|복숭아|자두|체리|석류|단감|연근|생강/ },
    { id: 'meal-noodles', tag: 'meal', re: /라면|사발면|컵라면|우동|국수|파스타|스파게티|짜장|짜파게티|만두|떡|햄|소시지|프랑크|스팸|참치|통조림|즉석밥|사골|곰탕|카레|고추장|된장|간장|소스|참기름|들기름|초코파이|과자|스낵|쿠키|초콜릿|캔디|젤리|도시락|동그랑땡|김치|김자반|전장김|조미김|밀키트|볶음밥|핫도그|피자|치킨|너겟|돈까스|어묵|맛살|냉동/ },
    // v12: 겨울 생활잡화(핫팩·손난로·박스테이프)는 '욕실·생활'의 생활잡화로 — 원본 가전디지털 분류로 새지 않게.
    { id: 'daily-essentials', tag: 'living-goods', re: /핫팩|손난로|박스테이프|포장테이프/ }
  ];

  var RAW_DEFAULT = {
    '식품': 'fresh-produce',
    '생활용품': 'laundry-cleaning',
    '뷰티': 'daily-essentials',
    '출산/유아동': 'daily-essentials',
    '가전디지털': 'appliance-digital',
    '골드박스': 'daily-essentials'
  };

  // ── 작은 유틸 ──────────────────────────────────────────────────────────
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function trimStr(v) {
    return typeof v === 'string' ? v.trim() : '';
  }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function toInt(v) {
    if (typeof v === 'number' && isFinite(v)) return Math.floor(v);
    if (typeof v === 'string' && /^\d+$/.test(v.trim())) return parseInt(v.trim(), 10);
    return NaN;
  }

  function parseUrl(url) {
    try { return new URL(String(url)); } catch (e) { return null; }
  }

  // 상품 링크: https + coupang.com(서브도메인 포함)만 허용
  function isSafeDealUrl(url) {
    var u = parseUrl(url);
    if (!u || u.protocol !== 'https:') return false;
    var h = u.hostname.toLowerCase();
    return h === 'coupang.com' || /(^|\.)coupang\.com$/.test(h);
  }

  // 이미지: https + coupangcdn.com / coupang.com 만 허용
  function isSafeImageUrl(url) {
    var u = parseUrl(url);
    if (!u || u.protocol !== 'https:') return false;
    var h = u.hostname.toLowerCase();
    return /(^|\.)coupangcdn\.com$/.test(h) || h === 'coupang.com' || /(^|\.)coupang\.com$/.test(h);
  }

  function queryParam(url, key) {
    var u = parseUrl(url);
    if (!u) return '';
    return u.searchParams.get(key) || '';
  }

  // ── 기준 시각 표기 ─────────────────────────────────────────────────────
  // "2026-12-31 12:42 KST" → { full, date:'2026-12-31', time:'12:42 KST', short:'12:42 KST' }
  function parseUpdatedAt(s) {
    var raw = trimStr(s);
    var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?:\s*(KST))?/.exec(raw);
    if (!m) {
      return { full: raw || '기준 시각 미상', date: '', time: '', short: raw ? raw : '기준 시각 미상', parsed: false, ms: NaN };
    }
    var date = m[1] + '-' + m[2] + '-' + m[3];
    var time = m[4] + ':' + m[5] + (m[6] ? ' KST' : '');
    // KST(UTC+9) 로 해석한 절대 시각 — 낡은 스냅샷 판정에 사용
    var ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 9, +m[5]);
    return { full: date + ' ' + time, date: date, time: time, short: time, parsed: true, ms: ms };
  }

  // 스냅샷이 staleAfterHours 보다 오래되면 true (2시간 주기 × 3회 = 6시간 기준)
  function isStale(updatedAt, nowMs, staleAfterHours) {
    var p = parseUpdatedAt(updatedAt);
    if (!p.parsed || !isFinite(p.ms)) return false;
    var limit = (staleAfterHours == null ? 6 : staleAfterHours) * 3600 * 1000;
    var now = (typeof nowMs === 'number' && isFinite(nowMs)) ? nowMs : Date.now();
    return (now - p.ms) > limit;
  }

  function formatUpdatedLabel(updatedAt) {
    var p = parseUpdatedAt(updatedAt);
    return p.parsed ? p.full + ' 기준' : p.full;
  }

  function formatPrice(n) {
    var v = toInt(n);
    if (!isFinite(v) || v <= 0) return ''; // 0·음수·비숫자는 표시하지 않는다(지어낸 가격 금지)
    // toLocaleString 은 환경에 따라 차이가 날 수 있어 직접 천단위 구분
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
  }

  // ── 검증·정규화 ────────────────────────────────────────────────────────
  // 스냅샷 항목 1개 → 내부 표준 객체. 필수 값이 잘못되면 null.
  function normalizeItem(raw, index, group) {
    if (!raw || typeof raw !== 'object') return null;
    var productId = raw.productId;
    if (typeof productId === 'number' && !isFinite(productId)) productId = null;
    var pidStr = productId == null ? '' : String(productId).trim();
    if (!pidStr || !/^[A-Za-z0-9_-]{4,40}$/.test(pidStr)) return null;

    var name = trimStr(raw.productName);
    if (!name) return null;

    var price = toInt(raw.productPrice);
    if (!isFinite(price) || price <= 0 || price >= 100000000) return null;

    var url = trimStr(raw.productUrl);
    if (!isSafeDealUrl(url)) return null;

    var image = trimStr(raw.productImage);
    if (image && !isSafeImageUrl(image)) image = ''; // 이미지만 빼고 상품은 유지

    var rank = toInt(raw.rank);

    return {
      productId: pidStr,
      productName: name,
      productPrice: price,
      productUrl: url,
      productImage: image,
      isRocket: raw.isRocket === true,
      isFreeShipping: raw.isFreeShipping === true,
      isTravelOrEvent: typeof raw.isTravelOrEvent === 'boolean' ? raw.isTravelOrEvent : null,
      rank: isFinite(rank) && rank > 0 ? rank : null,
      source: trimStr(raw.source) || '',
      rawCategory: trimStr(raw.category) || '',
      group: group || '',
      index: index,
      pageKey: queryParam(url, 'pageKey') || pidStr,
      itemId: queryParam(url, 'itemId') || '',
      // 추가 필드가 생기면 블랙리스트 대상 id 로도 검사
      extraIds: [raw.id, raw.code, raw.slug, raw.sku, raw.productCode].filter(function (v) { return v != null && v !== ''; }).map(String)
    };
  }

  // ── 여행·나들이 판정 ───────────────────────────────────────────────────
  function travelReasons(item) {
    var reasons = [];
    if (/\/AFFTDP(?:\?|$|\/)/i.test(item.productUrl)) reasons.push('link_afftdp');
    var img = item.productImage || '';
    if (/travel_reactor|travelSeller/.test(img)) reasons.push('image_travel_reactor');
    if (TRAVEL_ID_RE.test(item.productId)) reasons.push('product_id_100000xxxxxxxx');
    if (TRAVEL_NAME_RE.test(item.productName)) reasons.push('name_keyword');
    return reasons;
  }

  // 플래그(isTravelOrEvent)가 있으면 그 값을 따르고, 없으면 4신호 OR 휴리스틱.
  function resolveTravel(item) {
    if (typeof item.isTravelOrEvent === 'boolean') {
      return { value: item.isTravelOrEvent, source: 'flag', reasons: travelReasons(item) };
    }
    var reasons = travelReasons(item);
    return { value: reasons.length > 0, source: 'heuristic', reasons: reasons };
  }

  // ── 블랙리스트 ─────────────────────────────────────────────────────────
  function isBlacklisted(item, blacklist) {
    var list = blacklist && blacklist.length ? blacklist : DEFAULT_BLACKLIST;
    if (!list || !list.length) return false;
    var ids = [item.productId].concat(item.extraIds || []).map(String);
    var urlTokens = String(item.productUrl || '').split(/[/?#&=]+/);
    for (var i = 0; i < list.length; i++) {
      var token = String(list[i]);
      if (!token) continue;
      if (ids.indexOf(token) !== -1) return true;
      if (urlTokens.indexOf(token) !== -1) return true;
    }
    return false;
  }

  // ── 중복 키 ────────────────────────────────────────────────────────────
  // 같은 URL(또는 같은 pageKey+itemId)만 중복으로 본다.
  // pageKey 가 같고 itemId 가 다르면 같은 상품 페이지의 다른 옵션 → 기본은 둘 다 유지.
  function dedupeKey(item, byPageKey) {
    if (byPageKey) return item.pageKey;
    return item.itemId ? item.pageKey + ':' + item.itemId : item.pageKey + ':' + item.productId;
  }

  // ── 카테고리 분류 ──────────────────────────────────────────────────────
  function classifyCategory(item, isTravel) {
    if (isTravel) return { id: TRAVEL_CATEGORY, label: CATEGORY_LABEL[TRAVEL_CATEGORY], rule: 'travel' };
    var name = item.productName.toLowerCase();
    for (var i = 0; i < RULES.length; i++) {
      if (RULES[i].re.test(name)) {
        return { id: RULES[i].id, label: CATEGORY_LABEL[RULES[i].id], rule: RULES[i].tag };
      }
    }
    var id = RAW_DEFAULT[item.rawCategory] || 'daily-essentials';
    return { id: id, label: CATEGORY_LABEL[id], rule: 'raw-default:' + (item.rawCategory || '') };
  }

  // ── 스냅샷 → 거래 목록 ─────────────────────────────────────────────────
  // snapshot: 0-coupang_live_1231.json 스키마 그대로
  //   { updatedAt, disclosure, goldbox:[...], bestcategories:{카테고리:[...]} }
  //   (미래 호환: items:[...] 배열이 있으면 그것도 읽는다)
  function buildDeals(snapshot, options) {
    options = options || {};
    var blacklist = options.blacklist || DEFAULT_BLACKLIST;
    var dedupeByPageKey = options.dedupeByPageKey === true;
    var result = {
      ok: false,
      updatedAt: '',
      updatedLabel: '',
      updated: null,
      disclosure: trimStr(snapshot && snapshot.disclosure) || DEFAULT_DISCLOSURE,
      living: [],
      travel: [],
      dropped: { invalid: [], blacklisted: [], duplicates: [] },
      counts: { total: 0, living: 0, travel: 0, byCategory: {}, byRawCategory: {} }
    };
    if (!snapshot || typeof snapshot !== 'object') return result;

    result.updatedAt = trimStr(snapshot.updatedAt);
    result.updated = parseUpdatedAt(result.updatedAt);
    result.updatedLabel = formatUpdatedLabel(result.updatedAt);

    var rows = [];
    var i, j;
    if (Array.isArray(snapshot.goldbox)) {
      for (i = 0; i < snapshot.goldbox.length; i++) rows.push({ raw: snapshot.goldbox[i], group: 'goldbox' });
    }
    if (snapshot.bestcategories && typeof snapshot.bestcategories === 'object' && !Array.isArray(snapshot.bestcategories)) {
      var cats = Object.keys(snapshot.bestcategories);
      for (i = 0; i < cats.length; i++) {
        var arr = snapshot.bestcategories[cats[i]];
        if (!Array.isArray(arr)) continue;
        for (j = 0; j < arr.length; j++) rows.push({ raw: arr[j], group: 'bestcategories:' + cats[i] });
      }
    }
    if (Array.isArray(snapshot.items)) {
      for (i = 0; i < snapshot.items.length; i++) rows.push({ raw: snapshot.items[i], group: 'items' });
    }

    var seen = {};
    var idSeen = {};
    for (i = 0; i < rows.length; i++) {
      var item = normalizeItem(rows[i].raw, i, rows[i].group);
      if (!item) {
        result.dropped.invalid.push({ index: i, group: rows[i].group, reason: 'required-field' });
        continue;
      }
      if (isBlacklisted(item, blacklist)) {
        result.dropped.blacklisted.push({ productId: item.productId, productName: item.productName });
        continue;
      }
      var key = dedupeKey(item, dedupeByPageKey);
      if (seen[key]) {
        result.dropped.duplicates.push({ key: key, productId: item.productId, productName: item.productName, kept: seen[key] });
        continue;
      }
      seen[key] = item.productId;

      var travel = resolveTravel(item);
      var cat = classifyCategory(item, travel.value);
      item.isTravel = travel.value;
      item.travelSource = travel.source;
      item.travelReasons = travel.reasons;
      item.category = cat.id;
      item.categoryLabel = cat.label;
      item.categoryRule = cat.rule;
      item.dedupeKey = key;
      // DOM id: 같은 productId 가 옵션(itemId)만 다른 경우가 있어(예: 매직캔 리필 2옵션) 중복 id 를 피한다
      var baseDomId = 'live-' + item.productId;
      item.domId = baseDomId;
      if (idSeen[baseDomId]) item.domId = baseDomId + '-' + (item.itemId || item.index);
      idSeen[baseDomId] = (idSeen[baseDomId] || 0) + 1;

      if (travel.value) result.travel.push(item); else result.living.push(item);

      result.counts.byCategory[cat.id] = (result.counts.byCategory[cat.id] || 0) + 1;
      var rc = item.rawCategory || '미분류';
      result.counts.byRawCategory[rc] = (result.counts.byRawCategory[rc] || 0) + 1;
    }

    // 표시 번호: 생활 특가 L01…, 여행·나들이 T01…
    for (i = 0; i < result.living.length; i++) result.living[i].no = 'L' + pad2(i + 1);
    for (i = 0; i < result.travel.length; i++) result.travel[i].no = 'T' + pad2(i + 1);

    result.counts.total = result.living.length + result.travel.length;
    result.counts.living = result.living.length;
    result.counts.travel = result.travel.length;
    result.ok = result.counts.total > 0;
    return result;
  }

  // ── 렌더링(문자열) ─────────────────────────────────────────────────────
  var COPY_ICON = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V6a2 2 0 0 1 2-2h9"></path></svg>';

  function rankLabel(item) {
    if (item.group === 'goldbox') return item.rank ? '골드박스 ' + item.rank + '위' : '골드박스';
    if (item.group.indexOf('bestcategories:') === 0) {
      var cat = item.rawCategory || item.group.slice('bestcategories:'.length);
      return cat + ' 인기 ' + (item.rank ? item.rank + '위' : '');
    }
    return item.rawCategory || '쿠팡';
  }

  function renderBadges(item) {
    var out = [];
    if (item.isRocket) out.push('<li class="live-badge live-badge--rocket">로켓배송</li>');
    if (item.isFreeShipping) out.push('<li class="live-badge live-badge--free">무료배송</li>');
    return out.length ? '<ul class="live-badges" aria-label="배송 배지">' + out.join('') + '</ul>' : '';
  }

  function renderCard(item, ctx) {
    ctx = ctx || {};
    var updated = ctx.updated || parseUpdatedAt(ctx.updatedAt);
    var timeShort = updated && updated.parsed ? updated.time : '';
    var disclosure = ctx.disclosure || DEFAULT_DISCLOSURE;
    var id = item.domId || ('live-' + item.productId);
    var nameEsc = escapeHtml(item.productName);
    var qParts = [
      item.productName, item.categoryLabel, item.rawCategory, '쿠팡 파트너스 쿠팡',
      item.isRocket ? '로켓배송' : '', item.isFreeShipping ? '무료배송' : '',
      item.isTravel ? '여행 나들이 입장권 숙박' : '', item.no
    ];
    var q = qParts.join(' ').toLowerCase().replace(/\s+/g, ' ').trim();

    var media;
    if (item.productImage) {
      media = '<div class="deal__media"><img class="deal__img" src="' + escapeHtml(item.productImage) + '" alt="' + nameEsc +
        ' 상품 이미지" width="1000" height="1000" loading="lazy" decoding="async" data-live-img="1"></div>';
    } else {
      media = '<div class="deal__media deal__media--icon"><span class="deal__icon-tile" aria-hidden="true">HOTDEAL</span></div>';
    }

    var priceNote = (timeShort ? timeShort + ' 기준 · ' : '') + '가격 변동 가능';

    return '' +
      '<article class="deal deal--coupang deal--live' + (item.isTravel ? ' deal--travel' : '') + '"' +
        ' id="' + escapeHtml(id) + '"' +
        ' data-cat="' + escapeHtml(item.category) + '"' +
        ' data-provider="coupang"' +
        ' data-live="1"' +
        ' data-travel="' + (item.isTravel ? '1' : '0') + '"' +
        ' data-q="' + escapeHtml(q) + '"' +
        ' data-product-id="' + escapeHtml(item.productId) + '"' +
        ' data-price="' + item.productPrice + '"' +
        ' data-rank="' + (item.rank == null ? '' : item.rank) + '"' +
        ' data-source="' + escapeHtml(item.source) + '"' +
        ' aria-labelledby="' + escapeHtml(id + '-name') + '">\n' +
        '  ' + media + '\n' +
        '  <div class="deal__body">\n' +
        '    <div class="deal__top">\n' +
        '      <span class="tag tag--cat">' + escapeHtml(item.categoryLabel) + '</span>\n' +
        '      <span class="tag tag--coupang"><span class="prov-dot prov-dot--coupang" aria-hidden="true"></span>쿠팡 파트너스</span>\n' +
        '      <span class="tag tag--live">실시간</span>\n' +
        '      <span class="deal__no" aria-hidden="true">' + escapeHtml(item.no || '') + '</span>\n' +
        '      <button type="button" class="deal__copy" data-copy-id="' + escapeHtml(id) + '" aria-label="' + nameEsc + ' — 카드 링크 복사">' + COPY_ICON + '<span class="deal__copy-t">링크 복사</span></button>\n' +
        '    </div>\n' +
        '    <h3 class="deal__name" id="' + escapeHtml(id + '-name') + '">' + nameEsc + '</h3>\n' +
        '    <p class="deal__tagline">' + escapeHtml(rankLabel(item)) + '</p>\n' +
        '    <div class="deal__price deal__price--live">\n' +
        '      <strong class="deal__price-value">' + escapeHtml(formatPrice(item.productPrice)) + '</strong>\n' +
        '      <span class="deal__price-note">' + escapeHtml(priceNote) + '</span>\n' +
        '    </div>\n' +
        '    ' + renderBadges(item) + '\n' +
        '    <a class="btn btn--cta btn--coupang" href="' + escapeHtml(item.productUrl) + '" target="_blank" rel="sponsored noopener" aria-label="' + nameEsc + ' — 쿠팡에서 확인하기 (새 창)">쿠팡에서 확인하기 <span class="btn__arrow" aria-hidden="true">↗</span></a>\n' +
        '    <p class="deal__disc">' + escapeHtml(disclosure) + '</p>\n' +
        '  </div>\n' +
        '</article>';
  }

  function renderCards(deals, ctx) {
    var parts = [];
    var i;
    for (i = 0; i < deals.living.length; i++) parts.push(renderCard(deals.living[i], ctx));
    for (i = 0; i < deals.travel.length; i++) parts.push(renderCard(deals.travel[i], ctx));
    return parts.join('\n');
  }

  // 상태 바 안쪽 HTML (statusEl.innerHTML 에 넣는다)
  // state: 'loading' | 'live' | 'fallback' | 'error'
  function renderStatus(state, info) {
    info = info || {};
    var title = '실시간 쿠팡 특가';
    var body;
    if (state === 'loading') {
      body = '<span class="live-status__dot" aria-hidden="true"></span>' +
        '<strong class="live-status__title">' + title + '</strong>' +
        '<span class="live-status__note">불러오는 중…</span>';
    } else if (state === 'live') {
      var counts = info.counts || {};
      body = '<span class="live-status__dot" aria-hidden="true"></span>' +
        '<strong class="live-status__title">' + title + '</strong>' +
        '<span class="live-status__time">' + escapeHtml(info.updatedLabel || '기준 시각 미상') + '</span>' +
        '<span class="live-status__sep" aria-hidden="true">·</span>' +
        '<span class="live-status__note">가격 변동 가능 · 30분마다 자동 갱신' + (info.stale ? ' · 갱신이 늦어지고 있어요' : '') + '</span>' +
        '<span class="live-status__counts">생활 특가 ' + (counts.living || 0) + ' · 여행·나들이 ' + (counts.travel || 0) + '</span>' +
        (info.showSource && info.sourceLabel ? '<span class="live-status__source">출처: ' + escapeHtml(info.sourceLabel) + '</span>' : '') +
        '<button type="button" class="live-status__retry" hidden>다시 불러오기</button>';
    } else {
      var msg = info.message || '실시간 목록을 불러오지 못해 저장된 목록을 보여드려요.';
      body = '<span class="live-status__dot" aria-hidden="true"></span>' +
        '<strong class="live-status__title">' + title + '</strong>' +
        '<span class="live-status__note">' + escapeHtml(msg) + '</span>' +
        '<button type="button" class="live-status__retry">다시 불러오기</button>';
    }
    return body;
  }

  // ── 불러오기 ───────────────────────────────────────────────────────────
  function readInlineSource(id) {
    if (typeof document === 'undefined') throw new Error('inline source needs DOM');
    var el = document.getElementById(id);
    if (!el) throw new Error('inline source not found: #' + id);
    return JSON.parse(el.textContent || '');
  }

  function fetchWithTimeout(url, timeoutMs) {
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs) : null;
    var opts = { method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store' };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(url, opts).then(function (res) {
      if (timer) clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }, function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  // CDN 5분 캐시 회피: 5분 단위 버킷 타임스탬프를 URL 에 붙인다. (http/https 소스에만)
  function withCacheBucket(url, nowMs) {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return url;
    var now = typeof nowMs === 'number' && isFinite(nowMs) ? nowMs : Date.now();
    var bucket = Math.floor(now / CACHE_BUCKET_MS);
    return url + (url.indexOf('?') === -1 ? '?' : '&') + 't=' + bucket;
  }

  // sources 를 위에서부터 차례로 시도. 성공하면 { snapshot, source, label } 반환.
  function fetchSnapshot(sources, timeoutMs) {
    var list = sources && sources.length ? sources : DEFAULT_SOURCES;
    var limit = timeoutMs || DEFAULT_TIMEOUT_MS;
    var errors = [];
    var idx = 0;

    function tryNext() {
      if (idx >= list.length) {
        var e = new Error('all sources failed');
        e.errors = errors;
        return Promise.reject(e);
      }
      var src = list[idx++];
      var label = (typeof src === 'string' && src.charAt(0) === '#') ? 'inline' : String(src).replace(/^https?:\/\//, '').split('/')[0];
      if (typeof src === 'string' && src.charAt(0) === '#') {
        return Promise.resolve().then(function () {
          return { snapshot: readInlineSource(src.slice(1)), source: src, label: 'inline' };
        }).catch(function (err) {
          errors.push({ source: src, error: String(err && err.message || err) });
          return tryNext();
        });
      }
      var fetchUrl = withCacheBucket(src);
      return fetchWithTimeout(fetchUrl, limit).then(function (snapshot) {
        return { snapshot: snapshot, source: src, label: label };
      }, function (err) {
        errors.push({ source: String(src).replace(/^https?:\/\//, '').split('/')[0], error: String(err && err.message || err) });
        return tryNext();
      });
    }
    return tryNext();
  }

  // ── 마운트(페이지에 붙이기) ─────────────────────────────────────────────
  // options:
  //   grid       : 카드가 들어갈 컨테이너 선택자 (기본 '#deals-grid')
  //   statusEl   : 상태 바 요소 선택자 (기본 '#live-status')
  //   replace    : 라이브 성공 시 그리드에서 치울 정적 카드 선택자
  //                (기본 '.deal--coupang:not(.deal--live)' — v9 정적 쿠팡 카드)
  //   sources, timeoutMs, blacklist, dedupeByPageKey, disclosureFallback
  //   onState    : function(state, info) 콜백(선택)
  // 반환: Promise<{state:'live'|'fallback'|'skipped', deals, source, errors}>
  function mount(options) {
    options = options || {};
    var grid = typeof options.grid === 'string' ? document.querySelector(options.grid) : options.grid;
    var statusEl = typeof options.statusEl === 'string' ? document.querySelector(options.statusEl) : options.statusEl;
    if (!grid) return Promise.resolve({ state: 'skipped', reason: 'no-grid' });

    function setStatus(state, info) {
      if (statusEl) {
        statusEl.setAttribute('data-state', state);
        statusEl.innerHTML = renderStatus(state, info);
        var retry = statusEl.querySelector('.live-status__retry');
        if (retry) {
          retry.addEventListener('click', function () { run(); });
        }
        if (state === 'live') {
          statusEl.setAttribute('data-updated-at', info.updatedAt || '');
          statusEl.setAttribute('data-count-living', String((info.counts && info.counts.living) || 0));
          statusEl.setAttribute('data-count-travel', String((info.counts && info.counts.travel) || 0));
          statusEl.setAttribute('data-stale', info.stale ? '1' : '0');
        }
      }
      if (typeof options.onState === 'function') options.onState(state, info);
    }

    function emit(state, info) {
      try {
        document.dispatchEvent(new CustomEvent('hotdeal:live', { detail: { state: state, info: info } }));
      } catch (e) { /* CustomEvent 없는 구형 환경 무시 */ }
    }

    function attachImageFallback(root) {
      var imgs = root.querySelectorAll ? root.querySelectorAll('img[data-live-img]') : [];
      Array.prototype.forEach.call(imgs, function (img) {
        img.addEventListener('error', function () {
          var media = img.parentNode;
          img.style.display = 'none';
          if (media) media.classList.add('deal__media--noimg');
        });
      });
    }

    function run() {
      setStatus('loading', {});
      return fetchSnapshot(options.sources, options.timeoutMs).then(function (got) {
        var deals = buildDeals(got.snapshot, options);
        if (!deals.ok) throw new Error('snapshot has no valid items');
        deals.disclosure = deals.disclosure || options.disclosureFallback || DEFAULT_DISCLOSURE;

        // ① 먼저 라이브 카드 조각을 만든 뒤(실패 시 정적 카드를 건드리지 않도록)
        var holder = document.createElement('div');
        holder.innerHTML = renderCards(deals, { updated: deals.updated, updatedAt: deals.updatedAt, disclosure: deals.disclosure });
        var frag = document.createDocumentFragment();
        while (holder.firstChild) {
          var node = holder.firstChild;
          holder.removeChild(node);
          if (node.nodeType === 1) frag.appendChild(node);
        }
        if (!frag.firstChild) throw new Error('render produced no cards');

        // ② 정적 폴백 카드·이전 라이브 카드 치우고 → ③ 라이브 카드를 그리드 맨 위에 삽입
        var replace = options.replace || '.deal--coupang:not(.deal--live)';
        var olds = grid.querySelectorAll(replace + ', .deal--live');
        Array.prototype.forEach.call(olds, function (el) { if (el.parentNode) el.parentNode.removeChild(el); });
        grid.insertBefore(frag, grid.firstChild);
        attachImageFallback(grid);

        var info = {
          updatedAt: deals.updatedAt,
          updatedLabel: deals.updatedLabel,
          counts: deals.counts,
          disclosure: deals.disclosure,
          source: got.source,
          sourceLabel: got.label,
          showSource: options.showSource === true,
          stale: isStale(deals.updatedAt, Date.now(), options.staleAfterHours == null ? 6 : options.staleAfterHours),
          dropped: deals.dropped
        };
        setStatus('live', info);
        emit('live', info);
        return { state: 'live', deals: deals, source: got.source, errors: [] };
      }).catch(function (err) {
        var info = {
          message: '실시간 목록을 불러오지 못해 저장된 목록을 보여드려요.',
          errors: (err && err.errors) || [{ error: String(err && err.message || err) }]
        };
        setStatus('fallback', info);
        emit('fallback', info);
        return { state: 'fallback', deals: null, source: null, errors: info.errors };
      });
    }

    return run();
  }

  return {
    VERSION: VERSION,
    DEFAULT_SOURCES: DEFAULT_SOURCES,
    DEFAULT_BLACKLIST: DEFAULT_BLACKLIST,
    DEFAULT_DISCLOSURE: DEFAULT_DISCLOSURE,
    CATEGORY_LABEL: CATEGORY_LABEL,
    CATEGORY_ORDER: CATEGORY_ORDER,
    TRAVEL_CATEGORY: TRAVEL_CATEGORY,
    // pure helpers (테스트용 공개)
    escapeHtml: escapeHtml,
    isSafeDealUrl: isSafeDealUrl,
    isSafeImageUrl: isSafeImageUrl,
    parseUpdatedAt: parseUpdatedAt,
    isStale: isStale,
    formatUpdatedLabel: formatUpdatedLabel,
    formatPrice: formatPrice,
    normalizeItem: normalizeItem,
    travelReasons: travelReasons,
    resolveTravel: resolveTravel,
    isBlacklisted: isBlacklisted,
    dedupeKey: dedupeKey,
    classifyCategory: classifyCategory,
    buildDeals: buildDeals,
    rankLabel: rankLabel,
    renderCard: renderCard,
    renderCards: renderCards,
    renderStatus: renderStatus,
    parseSnapshotText: function (text) { return JSON.parse(text); },
    withCacheBucket: withCacheBucket,
    fetchSnapshot: fetchSnapshot,
    mount: mount
  };
});

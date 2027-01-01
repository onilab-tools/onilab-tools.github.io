/* 오늘핫딜 v14 — 히어로 동적 날짜·오늘의 TOP 3·라이브 카드 순위 리본/단위 단가/골드박스 배지·모바일 스티키 카테고리 칩
   (아래 v12/v13 설명은 그대로 유지) 오늘핫딜 v12 — 상단 내비·카테고리 칩 페이드 힌트 + 실제 조회수 배지(외부 공개 카운터, 같은 기기 KST 하루 1회 hit)
   + 메인 허브 실시간 검색·카테고리(세부 포함)·플랫폼 필터 + 번호 바로 찾기(25·025·#25·25번)
   + 카드 '링크 복사'(#deal-XX) + #deal-XX 앵커 하이라이트 (바닐라 JS, 의존성 없음)
   + v12: 연말연시(2026.12.31~2027.01.03 KST) 은은한 새해 테마 자동 복귀 · 기한 한정 카드(연말 홈파티) KST 날짜 자동 숨김
          · 가전·디지털 / 홈·인테리어 칩 건수·표시 처리 (v11 ?notrack=1 로직 100% 유지) */
(function () {
  'use strict';

  // ---- v5: 실제 조회수 배지 — 무료 공개 카운터(Abacus)에서 오늘(KST)·누적 값을 직접 불러온다.
  //   · 운영 네임스페이스 onilab-hotdeal / 검수는 onilab-hotdeal-test (HTML data-views-ns로 주입)
  //   · 오늘 키 = pv-YYYY-MM-DD (방문자 시각의 KST 날짜), 누적 키 = pv-total
  //   · 같은 기기·브라우저(localStorage, 불가 시 sessionStorage 폴백)에서는 KST 하루 한 번만 +1(hit).
  //     탭을 새로 열거나 브라우저를 껐다 켜도 같은 날에는 다시 세지 않고 get으로 현재 값만 읽는다.
  //   · v11: URL ?notrack=1(또는 localStorage hotdeal:notrack=1)이면 hit 없이 get만으로 숫자만 표시(관리·검수 제외). ?notrack=0이면 해제.
  //   · 실패·차단·오프라인·타임아웃이면 숫자를 지어내지 않고 '—'로 둔다(가짜 숫자 금지).
  (function viewsCounter() {
    var el = document.getElementById('site-views');
    if (!el || typeof fetch !== 'function') return;
    var ns = el.getAttribute('data-views-ns');
    var api = el.getAttribute('data-views-api');
    if (!ns || !api) return;
    var todayEl = el.querySelector('[data-views-today]');
    var totalEl = el.querySelector('[data-views-total]');
    var TIMEOUT_MS = 7000;
    var FLAG_PREFIX = 'hotdeal:view-counted:';

    function pad2(n) { return (n < 10 ? '0' : '') + n; }

    // KST(UTC+9) 기준 오늘 날짜 YYYY-MM-DD
    function kstDay() {
      var d = new Date(Date.now() + 9 * 60 * 60 * 1000);
      return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
    }

    function flagKey(day) { return FLAG_PREFIX + day; }
    // v5.1: 같은 기기·브라우저에서는 KST 하루 1번만 hit — localStorage 우선(탭 새로 열기·브라우저 재시작에도 유지),
    //   localStorage를 쓸 수 없는 환경(차단·프라이빗 등)에서는 sessionStorage로 폴백.
    function storeGet(kind, key) {
      try {
        var st = window[kind];
        return st ? st.getItem(key) : null;
      } catch (e) { return null; }
    }
    function storeSet(kind, key) {
      try {
        var st = window[kind];
        if (!st) return false;
        st.setItem(key, '1');
        return st.getItem(key) === '1';
      } catch (e) { return false; }
    }
    function alreadyCounted(day) {
      var key = flagKey(day);
      if (storeGet('localStorage', key) === '1') return true;
      return storeGet('sessionStorage', key) === '1';
    }
    function markCounted(day) {
      var key = flagKey(day);
      if (storeSet('localStorage', key)) {
        storeSet('sessionStorage', key);
        return;
      }
      storeSet('sessionStorage', key); // localStorage 불가 환경 폴백
    }

    // ---- v11: ?notrack=1 — 관리·검수 접속은 조회수에서 제외(hit 대신 get만 호출)
    //   · URL에 notrack=1이 있으면 localStorage 'hotdeal:notrack'='1' 저장 → 이후 같은 브라우저 방문도 계속 제외
    //   · notrack=0이면 플래그 해제(일반 방문자 동작으로 복귀)
    //   · 일반 방문자는 이전과 100% 동일: 같은 기기 KST 하루 1회만 hit
    var NOTRACK_KEY = 'hotdeal:notrack';
    function queryNotrack() {
      var m = /[?&]notrack=([^&#]*)/.exec(window.location.search || '');
      if (!m) return null;
      try { return decodeURIComponent(m[1]).toLowerCase(); } catch (e) { return m[1].toLowerCase(); }
    }
    function readNotrackFlag() {
      try { return window.localStorage.getItem(NOTRACK_KEY) === '1'; } catch (e) { return false; }
    }
    function writeNotrackFlag(on) {
      try {
        if (on) window.localStorage.setItem(NOTRACK_KEY, '1');
        else window.localStorage.removeItem(NOTRACK_KEY);
      } catch (e) { /* localStorage 불가 환경: URL 파라미터만으로 현재 페이지 제외 */ }
    }
    var notrackParam = queryNotrack();
    if (notrackParam === '1' || notrackParam === 'true') writeNotrackFlag(true);
    else if (notrackParam === '0' || notrackParam === 'false') writeNotrackFlag(false);
    var notrack = notrackParam === '1' || notrackParam === 'true' || readNotrackFlag();
    if (notrack) el.setAttribute('data-views-notrack', '1');
    // v13: 채널·클릭 추적 모듈도 같은 notrack 판정을 쓰도록 html 에 남긴다('1' 이면 어떤 hit 도 금지)
    document.documentElement.setAttribute('data-hd-notrack', notrack ? '1' : '0');

    function readCounter(url) {
      var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS) : null;
      var opts = { method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store' };
      if (ctrl) opts.signal = ctrl.signal;
      return fetch(url, opts).then(function (res) {
        if (timer) clearTimeout(timer);
        if (res.status === 404) return { ok: true, value: 0 }; // 아직 기록이 없는 키 = 0회 (서비스 오류가 아님)
        if (!res.ok) throw new Error('counter HTTP ' + res.status);
        return res.json().then(function (body) {
          if (!body || typeof body.value !== 'number' || !isFinite(body.value) || body.value < 0) {
            throw new Error('counter bad payload');
          }
          return { ok: true, value: Math.floor(body.value) };
        });
      }, function (err) {
        if (timer) clearTimeout(timer);
        throw err;
      });
    }

    function fmt(n) {
      try { return Number(n).toLocaleString('ko-KR'); } catch (e) { return String(n); }
    }

    function show(today, total) {
      if (todayEl) todayEl.textContent = fmt(today);
      if (totalEl) totalEl.textContent = fmt(total);
      el.classList.remove('is-unavailable');
      el.setAttribute('data-views-state', 'ready');
      el.setAttribute('data-views-day', kstDay());
    }

    function fail() {
      // 실패 시 숫자를 지어내지 않는다 — 초기 상태 그대로 '—'
      if (todayEl) todayEl.textContent = '—';
      if (totalEl) totalEl.textContent = '—';
      el.classList.add('is-unavailable');
      el.setAttribute('data-views-state', 'unavailable');
    }

    var day = kstDay();
    var counted = alreadyCounted(day);
    var verb = (notrack || counted) ? 'get' : 'hit';
    var todayUrl = api + '/' + verb + '/' + encodeURIComponent(ns) + '/pv-' + day;
    var totalUrl = api + '/' + verb + '/' + encodeURIComponent(ns) + '/pv-total';

    Promise.all([readCounter(todayUrl), readCounter(totalUrl)]).then(function (res) {
      if (!notrack && !counted) markCounted(day);
      show(res[0].value, res[1].value);
    }).catch(fail);
  })();

  // ---- v12.1: 연말연시 새해 테마 — KST 2026-12-31 ~ 2027-01-03 에만 켜지고 2027-01-04 00:00 KST 에 자동으로 평소 톤 복귀
  //   · <html class="is-newyear"> 로 CSS 의 헤더·히어로(딥 미드나잇 + 샴페인 골드)가 켜진다. 카드·가격·버튼·툴바는 건드리지 않는다.
  //   · 히어로 상단에 한 줄 인사 배지 + 골드 폭죽 버스트·별빛 SVG 를 이 시기에만 붙이고, 지나면 붙이지 않는다(팝업·오버레이·소리 없음).
  //   · prefers-reduced-motion 에서는 CSS 가 반짝임을 정지한다.
  (function seasonalTheme() {
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    var kd = new Date(Date.now() + 9 * 60 * 60 * 1000);
    var today = kd.getUTCFullYear() + '-' + p2(kd.getUTCMonth() + 1) + '-' + p2(kd.getUTCDate());
    var START = '2026-12-31', END = '2027-01-03';
    var root = document.documentElement;
    var on = today >= START && today <= END;
    root.classList.toggle('is-newyear', on);
    root.setAttribute('data-newyear', on ? '1' : '0');
    if (!on) return;
    var hero = document.querySelector('.hero');
    if (!hero) return;
    var copy = hero.querySelector('.hero__copy') || hero.querySelector('.wrap');
    if (copy && !document.getElementById('ny-badge')) {
      var row = document.createElement('p');
      row.className = 'ny-badge-row';
      row.id = 'ny-badge';
      var pill = document.createElement('span');
      pill.className = 'ny-badge';
      pill.textContent = '🥂 2027 새해 복 많이 받으세요 · 2026.12.31 ~ 2027.01.03';
      row.appendChild(pill);
      copy.insertBefore(row, copy.firstChild);
    }
    if (!hero.querySelector('.ny-sparkles')) {
      var NS = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'ny-sparkles');
      svg.setAttribute('viewBox', '0 0 520 200');
      svg.setAttribute('preserveAspectRatio', 'xMaxYMid meet');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      function mk(tag, attrs, parent) {
        var el = document.createElementNS(NS, tag);
        for (var k in attrs) el.setAttribute(k, attrs[k]);
        (parent || svg).appendChild(el);
        return el;
      }
      // 별빛 라인 — 우하단에서 좌상단으로 흐르는 얇은 골드 아크
      mk('path', { d: 'M252 182 C 324 166 402 132 506 40', 'class': 'ny-line' });
      // 메인 폭죽 버스트 — 중심 (392, 104), 14갈래 골드 광선 + 광선 끝 별 점
      var g1 = mk('g', { 'class': 'ny-burst ny-burst--main' });
      var CX = 392, CY = 104, rays = 14, i, a, inner, outer, tx, ty;
      mk('circle', { cx: CX, cy: CY, r: 3.4, 'class': 'ny-core' }, g1);
      for (i = 0; i < rays; i++) {
        a = (Math.PI * 2 * i) / rays - Math.PI / 2;
        inner = 17;
        outer = (i % 2 === 0) ? 66 : 48;
        mk('line', {
          x1: (CX + Math.cos(a) * inner).toFixed(1), y1: (CY + Math.sin(a) * inner).toFixed(1),
          x2: (CX + Math.cos(a) * outer).toFixed(1), y2: (CY + Math.sin(a) * outer).toFixed(1),
          'class': 'ray'
        }, g1);
        tx = CX + Math.cos(a) * (outer + 10); ty = CY + Math.sin(a) * (outer + 10);
        mk('circle', { cx: tx.toFixed(1), cy: ty.toFixed(1), r: (i % 2 === 0) ? 2.3 : 1.5, 'class': 'dot' }, g1);
      }
      // 작은 폭죽 버스트 — 우상단 (492, 34), 8갈래
      var g2 = mk('g', { 'class': 'ny-burst ny-burst--small' });
      for (i = 0; i < 8; i++) {
        a = (Math.PI * 2 * i) / 8 - Math.PI / 2;
        mk('line', {
          x1: (492 + Math.cos(a) * 6).toFixed(1), y1: (34 + Math.sin(a) * 6).toFixed(1),
          x2: (492 + Math.cos(a) * 26).toFixed(1), y2: (34 + Math.sin(a) * 26).toFixed(1),
          'class': 'ray'
        }, g2);
      }
      // 4각 별빛 스파클
      var SP = 'M12 0C12.9 7 17 11.1 24 12C17 12.9 12.9 17 12 24C11.1 17 7 12.9 0 12C7 11.1 11.1 7 12 0Z';
      var stars = [[282, 92, 0.95], [462, 132, 0.85], [508, 78, 0.62], [336, 152, 0.58], [246, 130, 0.55], [432, 56, 0.5], [494, 160, 0.52]];
      for (i = 0; i < stars.length; i++) {
        mk('path', {
          d: SP, 'class': 'sp',
          transform: 'translate(' + stars[i][0] + ' ' + stars[i][1] + ') scale(' + stars[i][2] + ')'
        });
      }
      hero.insertBefore(svg, hero.firstChild);
    }
  })();

  // ---- 카테고리 칩 가로 스크롤: 우측 끝까지 스크롤하면 페이드 힌트를 끈다
  var chipWraps = Array.prototype.slice.call(document.querySelectorAll('.chips-wrap'));
  chipWraps.forEach(function (wrap) {
    var sc = wrap.querySelector('.chips');
    if (!sc) return;
    var updateChipFade = function () {
      var atEnd = sc.scrollLeft + sc.clientWidth >= sc.scrollWidth - 2;
      wrap.classList.toggle('is-end', atEnd);
    };
    sc.addEventListener('scroll', updateChipFade, { passive: true });
    window.addEventListener('resize', updateChipFade);
    updateChipFade();
  });

  // ---- v9: 빠른 바로가기 칩 가로 스크롤 — 우측 끝까지 스크롤하면 페이드 힌트를 끈다
  var quickWrap = document.querySelector('.quickbar__wrap');
  if (quickWrap) {
    var quickList = quickWrap.querySelector('.quickbar__list');
    if (quickList) {
      var updateQuickFade = function () {
        var atEnd = quickList.scrollLeft + quickList.clientWidth >= quickList.scrollWidth - 2;
        quickWrap.classList.toggle('is-end', atEnd);
      };
      quickList.addEventListener('scroll', updateQuickFade, { passive: true });
      window.addEventListener('resize', updateQuickFade);
      updateQuickFade();
    }
  }

  // ---- v9: 링크 복사 토스트 + #deal-XX 앵커 하이라이트 (메인·카테고리 페이지 공통)
  var HUB_URL = 'https://onilab-tools.github.io/hotdeal/';
  var toastEl = document.getElementById('copy-toast');
  var toastTimer = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 1900);
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text)); });
    } else {
      done(fallbackCopy(text));
    }
  }

  // v10: 라이브 로더가 나중에 끼워 넣는 카드까지 처리하도록 document 위임
  document.addEventListener('click', function (ev) {
    var btn = ev.target && ev.target.closest ? ev.target.closest('.deal__copy') : null;
    if (!btn) return;
    ev.preventDefault();
    var id = btn.getAttribute('data-copy-id');
    if (!id) return;
    var url = HUB_URL + '#' + id;
    var label = btn.querySelector('.deal__copy-t');
    copyText(url, function (ok) {
      if (ok) {
        btn.classList.add('is-copied');
        if (label) label.textContent = '복사됨!';
        showToast('링크 복사 완료 · ' + url);
        clearTimeout(btn._copyTimer);
        btn._copyTimer = setTimeout(function () {
          btn.classList.remove('is-copied');
          if (label) label.textContent = '링크 복사';
        }, 1700);
      } else {
        showToast('복사가 막혀 있어요 · 주소창에 ' + url + ' 를 입력해 주세요');
      }
    });
  });

  function flashHash() {
    var h = window.location.hash || '';
    var m = /^#(deal-\d{2}|live-[A-Za-z0-9_-]+)$/.exec(h);
    if (!m) return;
    var el = document.getElementById(m[1]);
    if (!el) return;
    el.classList.remove('is-flash');
    void el.offsetWidth; // 애니메이션 재시작
    el.classList.add('is-flash');
    try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { el.scrollIntoView(); }
    setTimeout(function () { el.classList.remove('is-flash'); }, 2400);
  }
  window.addEventListener('hashchange', flashHash);
  if (window.location.hash) window.setTimeout(flashHash, 80);

  // ---- v13: 유입 채널·제휴 아웃바운드 클릭 추적(무쿠키·개인정보 0) + 관리자용 읽기 전용 통계(?stats=1)
  //   · 유입 채널: ?src=(tistory|threads|instagram|search|direct) 우선 → 없으면 document.referrer 자동 판별
  //       - 같은 세션(sessionStorage 'hotdeal:src-sent')에는 1번만 집계
  //       - Abacus onilab-hotdeal: src-YYYY-MM-DD-{channel} · src-total-{channel}
  //   · 제휴 클릭: document 위임 — 쿠팡(*.coupang.com) / 토스(toss.shopping·*.toss.im) 링크 클릭 시
  //       - click-YYYY-MM-DD-{coupang|toss} · click-total-{coupang|toss} · 카드 안이면 item-{dealId}(카드 id 또는 data-deal-id)
  //       - Abacus /hit 는 GET 만 지원(POST 는 308) → fetch(keepalive) GET 로 비차단 전송
  //   · ?notrack=1 또는 localStorage 'hotdeal:notrack'==='1' 이면 어떤 hit 도 보내지 않는다(v11 규칙 그대로)
  //   · ?stats=1 이면 상단에 읽기 전용 요약 카드(조회·채널별 조회·플랫폼 클릭·전환율, 상품별 클릭은 버튼으로)를 띄운다 — get 만 사용
  (function v13Tracking() {
    var el = document.getElementById('site-views');
    if (!el || typeof fetch !== 'function') return;
    var ns = el.getAttribute('data-views-ns');
    var api = el.getAttribute('data-views-api');
    if (!ns || !api) return;

    var NOTRACK_KEY = 'hotdeal:notrack';
    var SRC_SENT_KEY = 'hotdeal:src-sent';
    var TIMEOUT_MS = 7000;
    var CHANNELS = ['tistory', 'threads', 'instagram', 'search', 'direct'];
    var CHANNEL_LABEL = { tistory: '티스토리', threads: '스레드', instagram: '인스타그램', search: '검색', direct: '직접·기타' };
    var CHANNEL_DOT = { tistory: '#e8590c', threads: '#0a1730', instagram: '#c2255c', search: '#2f6bff', direct: '#8a9bb5' };

    function pad2(n) { return (n < 10 ? '0' : '') + n; }

    // KST(UTC+9) 기준 오늘 날짜 YYYY-MM-DD
    function kstDay() {
      var d = new Date(Date.now() + 9 * 60 * 60 * 1000);
      return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
    }

    function queryParam(name) {
      var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(window.location.search || '');
      if (!m) return null;
      try { return decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (e) { return m[1]; }
    }

    function delay(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

    // v11 규칙과 같은 기준 — viewsCounter 가 html[data-hd-notrack] 에 계산 결과를 남긴다.
    function isNotrack() {
      var flag = document.documentElement.getAttribute('data-hd-notrack');
      if (flag === '1') return true;
      if (flag === '0') return false;
      var v = queryParam('notrack');
      v = v ? v.toLowerCase() : '';
      if (v === '1' || v === 'true') return true;
      if (v === '0' || v === 'false') return false;
      try { return window.localStorage.getItem(NOTRACK_KEY) === '1'; } catch (e) { return false; }
    }

    // ---- Abacus 공개 카운터 읽기(get) — 404 는 아직 기록 없는 키 = 0회(서비스 오류 아님). 실패는 throw.
    //      429(레이트리밋: IP당 30회/10초)면 Retry-After 만큼 기다려 retries 번까지 다시 읽는다.
    function abacusGet(key, retries) {
      var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS) : null;
      var opts = { method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store' };
      if (ctrl) opts.signal = ctrl.signal;
      var url = api + '/get/' + encodeURIComponent(ns) + '/' + encodeURIComponent(key);
      return fetch(url, opts).then(function (res) {
        if (timer) clearTimeout(timer);
        if (res.status === 404) return 0;
        if (res.status === 429) {
          var wait = 3;
          try { var ra = parseInt(res.headers.get('Retry-After'), 10); if (ra > 0 && ra <= 15) wait = ra; } catch (e) {}
          if (retries > 0) return delay(wait * 1000).then(function () { return abacusGet(key, retries - 1); });
          throw new Error('counter HTTP 429');
        }
        if (!res.ok) throw new Error('counter HTTP ' + res.status);
        return res.json().then(function (body) {
          if (!body || typeof body.value !== 'number' || !isFinite(body.value) || body.value < 0) throw new Error('counter bad payload');
          return Math.floor(body.value);
        });
      }, function (err) {
        if (timer) clearTimeout(timer);
        throw err;
      });
    }

    // ---- Abacus hit — 결과값은 쓰지 않고, 실패해도 조용히 넘어간다(페이지 동작·콘솔 에러 0).
    function abacusHit(key) {
      if (isNotrack()) return; // ?notrack=1 → 절대 hit 금지
      if (!/^[A-Za-z0-9_.-]{3,64}$/.test(key)) return; // Abacus 키 규칙
      try {
        var url = api + '/hit/' + encodeURIComponent(ns) + '/' + encodeURIComponent(key);
        var p = fetch(url, { method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store', keepalive: true });
        if (p && typeof p.then === 'function') p.then(function () {}, function () {});
      } catch (e) { /* 추적 실패가 페이지를 막지 않는다 */ }
    }

    // ---- 1) 유입 채널 추적 — ?src= 우선, 없으면 document.referrer 자동 판별
    function channelFromSrc(raw) {
      if (!raw) return null;
      var v = String(raw).toLowerCase().replace(/^\s+|\s+$/g, '');
      if (v === 'insta' || v === 'ig') v = 'instagram';
      else if (v === 'thread' || v === 'threads.net' || v === 'threads.com') v = 'threads';
      else if (v === 'tistory.com' || v === 'blog') v = 'tistory';
      else if (v === 'naver' || v === 'google' || v === 'daum' || v === 'bing') v = 'search';
      return CHANNELS.indexOf(v) !== -1 ? v : null;
    }

    function channelFromReferrer(ref) {
      if (!ref) return 'direct';
      var host = '';
      try { host = new URL(ref).hostname.toLowerCase(); } catch (e) { return 'direct'; }
      if (!host) return 'direct';
      var here = String(window.location.hostname || '').toLowerCase();
      if (host === here || host === 'onilab-tools.github.io') return 'direct'; // 사이트 안 이동은 새 유입이 아님
      if (host === 'tistory.com' || /\.tistory\.com$/.test(host)) return 'tistory';
      if (host === 'threads.com' || /\.threads\.com$/.test(host) || host === 'threads.net' || /\.threads\.net$/.test(host)) return 'threads';
      if (host === 'instagram.com' || /\.instagram\.com$/.test(host)) return 'instagram';
      if (host === 'naver.com' || /\.naver\.com$/.test(host)) return 'search';
      if (host === 'daum.net' || /\.daum\.net$/.test(host) || host === 'bing.com' || /\.bing\.com$/.test(host)) return 'search';
      if (/(^|\.)google\.[a-z]{2,}(\.[a-z]{2,})?$/.test(host)) return 'search';
      return 'direct';
    }

    function trackSource() {
      if (isNotrack()) return; // notrack 이면 채널 집계도 하지 않는다
      try { if (window.sessionStorage.getItem(SRC_SENT_KEY)) return; } catch (e) { /* sessionStorage 불가 환경은 계속 */ }
      var ch = channelFromSrc(queryParam('src')) || channelFromReferrer(document.referrer) || 'direct';
      try { window.sessionStorage.setItem(SRC_SENT_KEY, ch); } catch (e) {}
      var day = kstDay();
      abacusHit('src-' + day + '-' + ch);
      abacusHit('src-total-' + ch);
    }
    trackSource();

    // ---- 2) 제휴 아웃바운드 클릭 추적 — document 위임(라이브 로더가 나중에 넣는 카드까지 포함)
    //       실제 페이지의 토스 링크는 toss.shopping(예: https://toss.shopping/_m/...) 이라 toss.shopping 도 포함한다.
    function platformFromHref(href) {
      var u;
      try { u = new URL(href, window.location.href); } catch (e) { return null; }
      if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
      var h = u.hostname.toLowerCase();
      if (h === 'coupang.com' || /\.coupang\.com$/.test(h)) return 'coupang';
      if (h === 'toss.im' || /\.toss\.im$/.test(h) || h === 'toss.shopping' || /\.toss\.shopping$/.test(h)) return 'toss';
      return null;
    }

    function closestDealId(node) {
      while (node && node !== document) {
        if (node.nodeType === 1) {
          if (node.hasAttribute('data-deal-id')) return node.getAttribute('data-deal-id');
          if (node.classList && node.classList.contains('deal') && node.id) return node.id;
        }
        node = node.parentNode;
      }
      return null;
    }

    function trackOutboundClick(ev) {
      var node = ev.target;
      var a = null;
      while (node && node !== document) {
        if (node.nodeType === 1 && node.tagName === 'A' && node.getAttribute('href')) { a = node; break; }
        node = node.parentNode;
      }
      if (!a) return;
      var platform = platformFromHref(a.getAttribute('href'));
      if (!platform) return;
      if (isNotrack()) return; // ?notrack=1 → 절대 hit 금지
      var day = kstDay();
      abacusHit('click-' + day + '-' + platform);
      abacusHit('click-total-' + platform);
      var id = closestDealId(a);
      if (id) abacusHit('item-' + id);
    }

    document.addEventListener('click', trackOutboundClick, true);
    document.addEventListener('auxclick', function (ev) { if (ev.button === 1) trackOutboundClick(ev); }, true);

    // ---- 3) 관리자용 통계(?stats=1) — get 만 사용하는 읽기 전용 요약 카드
    function mountStats() {
      var main = document.querySelector('main');
      if (!main || document.getElementById('hd-stats')) return;
      var day = kstDay();
      var notrack = isNotrack();

      var css = [
        '.hdstats-wrap{margin-top:18px}',
        '.hdstats{background:#fff;border:1px solid var(--line-strong,#c3d1e6);border-left:5px solid var(--blue,#1b54e0);border-radius:18px;box-shadow:0 26px 60px -50px rgba(13,38,92,.6);padding:18px 22px 20px;color:var(--ink,#0a1730)}',
        '.hdstats__head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px}',
        '.hdstats__title{margin:0;font-family:var(--serif,Georgia,serif);font-size:1.2rem;font-weight:800;letter-spacing:-.02em;color:var(--ink,#0a1730);line-height:1.35}',
        '.hdstats__pill{display:inline-block;margin-left:6px;vertical-align:middle;padding:2px 9px;border-radius:999px;background:var(--blue-tint,#eaf2ff);color:var(--blue-deep,#0f3aa8);font-family:var(--sans,sans-serif);font-size:.68rem;font-weight:800;letter-spacing:.02em}',
        '.hdstats__sub{margin:4px 0 0;font-size:.76rem;color:var(--muted,#5a6b85);line-height:1.55}',
        '.hdstats__sub strong{color:var(--ink,#0a1730)}',
        '.hdstats__btn{appearance:none;border:1.5px solid var(--line-strong,#c3d1e6);background:#fff;color:var(--blue-deep,#0f3aa8);font-size:.78rem;font-weight:800;border-radius:999px;padding:6px 14px;cursor:pointer;white-space:nowrap;line-height:1.4}',
        '.hdstats__btn:hover{background:var(--blue-tint,#eaf2ff)}',
        '.hdstats__btn[disabled]{opacity:.55;cursor:default}',
        '.hdstats__kpis{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin:0 0 12px}',
        '.hdstats__kpi{background:var(--paper-soft,#f5f8fd);border:1px solid var(--line,#dde5f1);border-radius:12px;padding:9px 11px;min-width:0}',
        '.hdstats__kpi-k{display:block;font-size:.68rem;font-weight:700;color:var(--muted,#5a6b85);line-height:1.35;word-break:keep-all}',
        '.hdstats__kpi-v{display:block;margin-top:2px;font-size:1.28rem;font-weight:800;color:var(--ink,#0a1730);line-height:1.2;font-variant-numeric:tabular-nums;letter-spacing:-.02em}',
        '.hdstats__kpi--accent{background:var(--blue-tint,#eaf2ff);border-color:#c9dbff}',
        '.hdstats__kpi--accent .hdstats__kpi-v{color:var(--blue-deep,#0f3aa8)}',
        '.hdstats__cols{display:grid;grid-template-columns:1.05fr 1fr;gap:12px}',
        '.hdstats__block{border:1px solid var(--line,#dde5f1);border-radius:14px;padding:12px 14px;min-width:0}',
        '.hdstats__block--items{margin-top:12px}',
        '.hdstats__block h3{margin:0 0 8px;font-size:.86rem;font-weight:800;color:var(--ink,#0a1730);letter-spacing:-.01em}',
        '.hdstats__hint{margin-left:4px;font-size:.66rem;font-weight:700;color:var(--muted,#5a6b85)}',
        '.hdstats__block-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}',
        '.hdstats__block-head h3{margin:0}',
        '.hdstats__tbl{width:100%;border-collapse:collapse;font-size:.82rem;font-variant-numeric:tabular-nums}',
        '.hdstats__tbl th,.hdstats__tbl td{padding:6px 4px;border-bottom:1px dashed var(--line,#dde5f1);text-align:right;white-space:nowrap}',
        '.hdstats__tbl thead th{font-size:.68rem;font-weight:800;color:var(--muted,#5a6b85);border-bottom:1px solid var(--line-strong,#c3d1e6)}',
        '.hdstats__tbl th:first-child,.hdstats__tbl td:first-child{text-align:left;padding-left:0}',
        '.hdstats__tbl tbody th{font-weight:700;color:var(--text,#1e2b42)}',
        '.hdstats__tbl tbody td{font-weight:800;color:var(--ink,#0a1730)}',
        '.hdstats__tbl tbody tr:last-child th,.hdstats__tbl tbody tr:last-child td{border-bottom:0}',
        '.hdstats__tbl .is-null{color:var(--muted,#5a6b85);font-weight:600}',
        '.hdstats__dot{display:inline-block;width:7px;height:7px;border-radius:2px;margin-right:6px;vertical-align:1px}',
        '.hdstats__note{margin:8px 0 0;font-size:.7rem;color:var(--muted,#5a6b85);line-height:1.55}',
        '.hdstats__msg{margin:8px 0 0;font-size:.74rem;color:var(--muted,#5a6b85);line-height:1.55}',
        '.hdstats__items{margin:6px 0 0;padding:0;list-style:none;display:grid;gap:2px}',
        '.hdstats__item{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:8px;align-items:baseline;font-size:.8rem;padding:4px 0;border-bottom:1px dashed var(--line,#dde5f1)}',
        '.hdstats__item:last-child{border-bottom:0}',
        '.hdstats__rank{font-weight:800;color:var(--blue,#1b54e0);font-variant-numeric:tabular-nums}',
        '.hdstats__item-n{color:var(--text,#1e2b42);text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}',
        '.hdstats__item-n:hover{text-decoration:underline}',
        '.hdstats__item-c{font-weight:800;color:var(--ink,#0a1730);font-variant-numeric:tabular-nums;white-space:nowrap}',
        '@media (max-width:900px){.hdstats__kpis{grid-template-columns:repeat(3,minmax(0,1fr))}.hdstats__cols{grid-template-columns:1fr}}',
        '@media (max-width:560px){.hdstats{padding:14px 14px 16px}.hdstats__kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.hdstats__tbl{font-size:.78rem}.hdstats__tbl th,.hdstats__tbl td{padding:5px 3px}}'
      ].join('\n');
      var styleEl = document.createElement('style');
      styleEl.id = 'hd-stats-style';
      styleEl.textContent = css;
      document.head.appendChild(styleEl);

      var chRows = '';
      for (var c = 0; c < CHANNELS.length; c++) {
        var ch = CHANNELS[c];
        chRows += '<tr><th scope="row"><span class="hdstats__dot" style="background:' + CHANNEL_DOT[ch] + '" aria-hidden="true"></span>' + CHANNEL_LABEL[ch] + '</th>' +
          '<td data-hdst-val="src-today-' + ch + '">—</td><td data-hdst-val="src-total-' + ch + '">—</td></tr>';
      }

      var wrapEl = document.createElement('div');
      wrapEl.className = 'wrap hdstats-wrap';
      wrapEl.innerHTML =
        '<section class="hdstats" id="hd-stats" role="region" aria-labelledby="hd-stats-title" data-stats-state="loading">' +
          '<div class="hdstats__head">' +
            '<div>' +
              '<h2 class="hdstats__title" id="hd-stats-title">오늘핫딜 통계 <span class="hdstats__pill">관리자 읽기 전용</span></h2>' +
              '<p class="hdstats__sub">기준 <strong>' + day + '</strong> (KST) · Abacus 공개 카운터 <code>get</code> 값만 읽습니다 · <span data-hdst-note="mode">' + (notrack ? 'notrack 모드 — hit 없음' : '일반 모드 — 이 접속이 조회수에 포함될 수 있음') + '</span></p>' +
            '</div>' +
            '<button type="button" class="hdstats__btn" data-hdst-btn="refresh">새로고침</button>' +
          '</div>' +
          '<div class="hdstats__kpis">' +
            '<div class="hdstats__kpi"><span class="hdstats__kpi-k">오늘 조회수</span><span class="hdstats__kpi-v" data-hdst-val="pv-today">—</span></div>' +
            '<div class="hdstats__kpi"><span class="hdstats__kpi-k">누적 조회수</span><span class="hdstats__kpi-v" data-hdst-val="pv-total">—</span></div>' +
            '<div class="hdstats__kpi"><span class="hdstats__kpi-k">오늘 클릭 (쿠팡+토스)</span><span class="hdstats__kpi-v" data-hdst-val="click-today">—</span></div>' +
            '<div class="hdstats__kpi"><span class="hdstats__kpi-k">누적 클릭 (쿠팡+토스)</span><span class="hdstats__kpi-v" data-hdst-val="click-total">—</span></div>' +
            '<div class="hdstats__kpi hdstats__kpi--accent"><span class="hdstats__kpi-k">오늘 전환율 (클릭÷조회)</span><span class="hdstats__kpi-v" data-hdst-val="conv-today">—</span></div>' +
            '<div class="hdstats__kpi hdstats__kpi--accent"><span class="hdstats__kpi-k">누적 전환율 (클릭÷조회)</span><span class="hdstats__kpi-v" data-hdst-val="conv-total">—</span></div>' +
          '</div>' +
          '<div class="hdstats__cols">' +
            '<div class="hdstats__block">' +
              '<h3>유입 채널별 조회수 <span class="hdstats__hint">세션당 1회</span></h3>' +
              '<table class="hdstats__tbl"><thead><tr><th scope="col">채널</th><th scope="col">오늘</th><th scope="col">누적</th></tr></thead><tbody>' + chRows + '</tbody></table>' +
            '</div>' +
            '<div class="hdstats__block">' +
              '<h3>제휴 클릭 · 전환</h3>' +
              '<table class="hdstats__tbl"><thead><tr><th scope="col">플랫폼</th><th scope="col">오늘 클릭</th><th scope="col">누적 클릭</th><th scope="col">오늘 전환</th><th scope="col">누적 전환</th></tr></thead><tbody>' +
                '<tr><th scope="row"><span class="hdstats__dot" style="background:#d9480f" aria-hidden="true"></span>쿠팡</th><td data-hdst-val="click-today-coupang">—</td><td data-hdst-val="click-total-coupang">—</td><td data-hdst-val="conv-today-coupang">—</td><td data-hdst-val="conv-total-coupang">—</td></tr>' +
                '<tr><th scope="row"><span class="hdstats__dot" style="background:#1b54e0" aria-hidden="true"></span>토스</th><td data-hdst-val="click-today-toss">—</td><td data-hdst-val="click-total-toss">—</td><td data-hdst-val="conv-today-toss">—</td><td data-hdst-val="conv-total-toss">—</td></tr>' +
              '</tbody></table>' +
              '<p class="hdstats__note">전환율 = 클릭 ÷ 조회수(오늘 클릭÷오늘 조회수, 누적 클릭÷누적 조회수). 조회수는 기기·브라우저당 하루 1회, 채널 조회는 세션당 1회 집계라 참고 지표입니다.</p>' +
            '</div>' +
          '</div>' +
          '<div class="hdstats__block hdstats__block--items">' +
            '<div class="hdstats__block-head"><h3>상품별 누적 클릭 상위</h3><button type="button" class="hdstats__btn" data-hdst-btn="load-items">상품별 클릭 불러오기</button></div>' +
            '<p class="hdstats__msg" data-hdst-msg="items" role="status" aria-live="polite">버튼을 누르면 이 페이지의 상품 카드마다 <code>item-{id}</code> 카운터를 get으로 하나씩 읽습니다(카드 수만큼 요청 · 약 0.4초 간격).</p>' +
            '<ol class="hdstats__items" data-hdst-list="items"></ol>' +
          '</div>' +
        '</section>';

      main.insertBefore(wrapEl, main.firstChild);
      var panel = wrapEl.querySelector('#hd-stats');

      var baseKeys = ['pv-' + day, 'pv-total'];
      for (var k = 0; k < CHANNELS.length; k++) baseKeys.push('src-' + day + '-' + CHANNELS[k], 'src-total-' + CHANNELS[k]);
      baseKeys.push('click-' + day + '-coupang', 'click-total-coupang', 'click-' + day + '-toss', 'click-total-toss');

      function fmt(n) { try { return Number(n).toLocaleString('ko-KR'); } catch (e) { return String(n); } }
      function sum2(a, b) { return (a == null || b == null) ? null : a + b; }
      function pct(click, view) {
        if (click == null || view == null || view <= 0) return null;
        return (Math.round((click / view) * 1000) / 10).toFixed(1) + '%';
      }
      function setNum(key, v) {
        var node = panel.querySelector('[data-hdst-val="' + key + '"]');
        if (!node) return;
        if (v == null) { node.textContent = '—'; node.classList.add('is-null'); }
        else { node.textContent = fmt(v); node.classList.remove('is-null'); }
      }
      function setStr(key, s) {
        var node = panel.querySelector('[data-hdst-val="' + key + '"]');
        if (!node) return;
        if (s == null) { node.textContent = '—'; node.classList.add('is-null'); }
        else { node.textContent = s; node.classList.remove('is-null'); }
      }
      function esc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      }

      var loadSeq = 0;
      function loadBase() {
        var seq = ++loadSeq;
        var btn = panel.querySelector('[data-hdst-btn="refresh"]');
        if (btn) btn.disabled = true;
        var jobs = baseKeys.map(function (key) {
          return abacusGet(key, 0).then(function (v) { return v; }, function () { return null; });
        });
        Promise.all(jobs).then(function (vals) {
          if (seq !== loadSeq) return; // 늦게 온 이전 응답은 버린다
          var v = {};
          for (var i = 0; i < baseKeys.length; i++) v[baseKeys[i]] = vals[i];
          var pvT = v['pv-' + day], pvAll = v['pv-total'];
          var cqT = v['click-' + day + '-coupang'], cqAll = v['click-total-coupang'];
          var tsT = v['click-' + day + '-toss'], tsAll = v['click-total-toss'];
          var cT = sum2(cqT, tsT), cAll = sum2(cqAll, tsAll);
          setNum('pv-today', pvT); setNum('pv-total', pvAll);
          setNum('click-today', cT); setNum('click-total', cAll);
          setStr('conv-today', pct(cT, pvT)); setStr('conv-total', pct(cAll, pvAll));
          for (var c2 = 0; c2 < CHANNELS.length; c2++) {
            var chn = CHANNELS[c2];
            setNum('src-today-' + chn, v['src-' + day + '-' + chn]);
            setNum('src-total-' + chn, v['src-total-' + chn]);
          }
          setNum('click-today-coupang', cqT); setNum('click-total-coupang', cqAll);
          setNum('click-today-toss', tsT); setNum('click-total-toss', tsAll);
          setStr('conv-today-coupang', pct(cqT, pvT)); setStr('conv-total-coupang', pct(cqAll, pvAll));
          setStr('conv-today-toss', pct(tsT, pvT)); setStr('conv-total-toss', pct(tsAll, pvAll));
          panel.setAttribute('data-stats-state', 'ready');
          panel.setAttribute('data-stats-day', day);
          if (btn) btn.disabled = false;
        }, function () { if (btn) btn.disabled = false; });
      }

      function collectItems() {
        var cards = document.querySelectorAll('.deal[id]');
        var seen = {}, out = [];
        Array.prototype.forEach.call(cards, function (card) {
          var id = card.getAttribute('data-deal-id') || card.id || '';
          if (!id || seen[id]) return;
          if (!/^[A-Za-z0-9_-]{1,59}$/.test(id)) return; // item-{id} 가 Abacus 키 규칙(3~64자, A-Za-z0-9_.-)을 만족하도록
          seen[id] = 1;
          var nameEl = card.querySelector('.deal__name');
          var noEl = card.querySelector('.deal__no');
          out.push({
            id: id,
            name: nameEl ? String(nameEl.textContent || '').replace(/\s+/g, ' ').trim() : id,
            no: noEl ? String(noEl.textContent || '').replace(/\s+/g, ' ').trim() : ''
          });
        });
        return out;
      }

      var itemsRunning = false;
      function loadItems() {
        if (itemsRunning) return;
        var btn = panel.querySelector('[data-hdst-btn="load-items"]');
        var msg = panel.querySelector('[data-hdst-msg="items"]');
        var listEl = panel.querySelector('[data-hdst-list="items"]');
        var items = collectItems();
        if (!items.length) { msg.textContent = '이 페이지에는 상품 카드가 없습니다.'; return; }
        itemsRunning = true;
        if (btn) btn.disabled = true;
        listEl.innerHTML = '';
        panel.removeAttribute('data-items-state');
        var results = [], idx = 0, started = Date.now();
        var total = items.length;
        msg.textContent = '0 / ' + total + ' 읽는 중… (약 ' + Math.ceil(total * 0.42) + '초)';
        function finish() {
          itemsRunning = false;
          if (btn) btn.disabled = false;
          var hits = [], failed = 0;
          for (var i = 0; i < results.length; i++) {
            if (results[i].v == null) failed++;
            else if (results[i].v > 0) hits.push(results[i]);
          }
          hits.sort(function (a, b) { return b.v - a.v; });
          if (!hits.length) {
            msg.textContent = total + '개 상품 모두 누적 클릭 0회' + (failed ? ' · 읽기 실패 ' + failed + '건' : '') + ' — 클릭이 쌓이면 여기에 표시됩니다.';
            panel.setAttribute('data-items-state', 'ready');
            return;
          }
          var top = hits.slice(0, 10), html = '';
          for (var j = 0; j < top.length; j++) {
            var it = top[j].it;
            var label = (it.no ? it.no + ' · ' : '') + it.name;
            html += '<li class="hdstats__item"><span class="hdstats__rank">' + (j + 1) + '</span>' +
              '<a class="hdstats__item-n" href="#' + esc(it.id) + '" title="' + esc(label) + '">' + esc(label) + '</a>' +
              '<span class="hdstats__item-c">' + fmt(top[j].v) + '클릭</span></li>';
          }
          listEl.innerHTML = html;
          var secs = Math.round((Date.now() - started) / 100) / 10;
          msg.textContent = '누적 클릭이 있는 상품 ' + hits.length + '개 / 전체 ' + total + '개' + (failed ? ' · 읽기 실패 ' + failed + '건' : '') + ' · 상위 ' + top.length + '개 · ' + secs + '초';
          panel.setAttribute('data-items-state', 'ready');
        }
        function step() {
          if (idx >= total) { finish(); return; }
          var it = items[idx];
          abacusGet('item-' + it.id, 1).then(function (val) { results.push({ it: it, v: val }); }, function () { results.push({ it: it, v: null }); }).then(function () {
            idx++;
            msg.textContent = idx + ' / ' + total + ' 읽는 중…';
            if (idx >= total) finish(); else setTimeout(step, 380);
          });
        }
        step();
      }

      var refreshBtn = panel.querySelector('[data-hdst-btn="refresh"]');
      if (refreshBtn) refreshBtn.addEventListener('click', loadBase);
      var itemsBtn = panel.querySelector('[data-hdst-btn="load-items"]');
      if (itemsBtn) itemsBtn.addEventListener('click', loadItems);

      loadBase();
    }

    if (queryParam('stats') === '1' || queryParam('stats') === 'true') mountStats();
  })();

  var grid = document.getElementById('deals-grid');
  if (!grid) return;

  function getCards() { return Array.prototype.slice.call(grid.querySelectorAll('.deal')); }

  // ---- v12: 기한 한정 카드 자동 숨김 (예: 연말 홈파티 ~2026-12-31)
  //   · data-expire-kst="2027-01-01" → 2026-12-31 23:59:59 KST 까지 표시, 2027-01-01 00:00 KST 부터 숨김
  //   · 카드를 지우지 않고 hidden + data-expired="1" 로만 감춰 데이터·SEO 는 그대로 둔다.
  var expiredAny = (function expireDeals() {
    var d = new Date(Date.now() + 9 * 60 * 60 * 1000);
    var today = d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
    var list = grid.querySelectorAll('[data-expire-kst]');
    var changed = false;
    Array.prototype.forEach.call(list, function (el) {
      var until = el.getAttribute('data-expire-kst');
      var expired = !!until && today >= until;
      el.hidden = expired;
      if (expired) { el.setAttribute('data-expired', '1'); changed = true; }
      else el.removeAttribute('data-expired');
    });
    document.documentElement.setAttribute('data-expire-day', today);
    return changed;
  })();

  var catChips = Array.prototype.slice.call(document.querySelectorAll('.chip[data-filter-cat]'));
  var subChips = Array.prototype.slice.call(document.querySelectorAll('.chip[data-filter-sub]'));
  var subRow = document.getElementById('sub-filter-row');
  var travelNote = document.getElementById('travel-note');
  var provChips = Array.prototype.slice.call(document.querySelectorAll('.chip[data-filter-provider]'));
  var input = document.getElementById('q');
  var clearBtn = document.getElementById('q-clear');
  var countEl = document.getElementById('result-count');
  var empty = document.getElementById('empty');
  var emptyTitle = document.getElementById('empty-title');
  var emptyDesc = document.getElementById('empty-desc');
  var resetBtn = document.getElementById('reset-filter');
  var state = { cat: 'all', sub: 'all', provider: 'all', q: '', special: null };
  var ESSENTIAL_CATS = ['laundry-cleaning', 'daily-essentials'];

  // 상단 내비의 페이지 카테고리 이름 = 필터 칩 이름.
  // '간편식·커피'만 세부 칩(간편식·라면 / 커피·음료 / 과일·신선식품)을 연다.
  // v10: '여행·나들이'(travel-nature) 칩 추가 — 기본 '전체'에서는 숨기고 이 칩에서만 보여 준다.
  var CAT_GROUP = {
    'laundry-cleaning': ['laundry-cleaning'],
    'daily-essentials': ['daily-essentials'],
    'food-coffee': ['meal-noodles', 'coffee-drinks', 'fresh-produce'],
    'protein-health': ['protein-health'],
    'appliance-digital': ['appliance-digital'],
    'home-interior': ['home-interior'],
    'travel-nature': ['travel-nature']
  };
  var SUB_LEAVES = ['meal-noodles', 'coffee-drinks', 'fresh-produce'];

  function norm(s) {
    return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  }

  // "25" · "025" · "#25" · "25번" · "#25번" → 25 (저장된 카드 번호로 바로 찾기)
  function numQuery(q) {
    var m = /^#?\s*0*(\d{1,2})\s*번?$/.exec(q);
    if (!m) return null;
    var n = parseInt(m[1], 10);
    return n > 0 ? n : null;
  }

  // v10: "L01" · "L5" · "T03" · "t3" → 실시간 카드 번호(.deal__no)로 바로 찾기
  function liveNoQuery(q) {
    var m = /^#?\s*([lt])\s*0*(\d{1,2})\s*번?$/i.exec(q);
    if (!m) return null;
    var n = parseInt(m[2], 10);
    if (n <= 0) return null;
    return m[1].toUpperCase() + pad2(n);
  }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function apply() {
    var q = norm(state.q);
    var num = q ? numQuery(q) : null;
    var liveNo = (q && num === null) ? liveNoQuery(q) : null;
    var terms = (q && num === null && liveNo === null) ? q.split(' ').filter(Boolean) : [];
    var allowed = null;
    if (state.cat !== 'all') {
      allowed = CAT_GROUP[state.cat] || null;
      if (state.cat === 'food-coffee' && state.sub !== 'all') allowed = [state.sub];
    }
    var cards = getCards();
    var pool = 0;
    var shown = 0;

    cards.forEach(function (card) {
      if (card.getAttribute('data-expired') === '1') { card.classList.add('is-hidden'); return; }
      var cat = card.getAttribute('data-cat');
      var isTravel = card.getAttribute('data-travel') === '1';
      var catOk;
      if (state.cat === 'all') {
        // 기본 '전체' = 생활 특가만 (여행·나들이는 '여행·나들이' 칩에서). 단 T번호 검색은 여행 카드도 찾아 준다.
        catOk = isTravel ? (liveNo !== null && liveNo.charAt(0) === 'T') : true;
      } else {
        catOk = !allowed || allowed.indexOf(cat) !== -1;
      }
      var provOk = state.provider === 'all' || card.getAttribute('data-provider') === state.provider;
      var specialOk = true;
      if (state.special === 'goldbox') specialOk = card.getAttribute('data-source') === 'goldbox';
      else if (state.special === 'essentials') specialOk = ESSENTIAL_CATS.indexOf(cat) !== -1;
      var qOk = true;
      if (num !== null) {
        qOk = card.id === 'deal-' + pad2(num);
      } else if (liveNo !== null) {
        var noEl = card.querySelector('.deal__no');
        qOk = !!noEl && String(noEl.textContent || '').replace(/\s+/g, '').toUpperCase() === liveNo;
      } else if (terms.length) {
        var text = card.getAttribute('data-q') || '';
        for (var i = 0; i < terms.length; i++) {
          if (text.indexOf(terms[i]) === -1) { qOk = false; break; }
        }
      }
      var ok = catOk && provOk && qOk && specialOk;
      if (catOk && specialOk) pool++;
      card.classList.toggle('is-hidden', !ok);
      if (ok) shown++;
    });

    if (countEl) countEl.textContent = pool + '개 중 ' + shown + '개 표시';
    if (empty) empty.hidden = shown !== 0;
    grid.hidden = shown === 0;
    if (clearBtn) clearBtn.hidden = !state.q;
    if (travelNote) travelNote.hidden = state.cat !== 'travel-nature';
    if (shown === 0 && emptyTitle && emptyDesc) {
      if (num !== null) {
        emptyTitle.textContent = num + '번 상품이 없습니다.';
        emptyDesc.textContent = '번호는 01~56까지 있어요. 실시간 특가는 L01·T01처럼 입력해 보세요.';
      } else if (liveNo !== null) {
        emptyTitle.textContent = liveNo + ' 번호의 실시간 상품이 없습니다.';
        emptyDesc.textContent = '실시간 번호는 L01부터, 여행·나들이는 T01부터 시작해요.';
      } else {
        emptyTitle.textContent = '조건에 맞는 상품이 없습니다.';
        emptyDesc.textContent = '검색어를 줄이거나 다른 카테고리·플랫폼을 골라 보세요.';
      }
    }
    syncQuick();
  }

  function syncSubRow() {
    var food = state.cat === 'food-coffee';
    if (subRow) subRow.hidden = !food;
    if (travelNote) travelNote.hidden = state.cat !== 'travel-nature';
  }

  function selectCat(value, keepSpecial) {
    state.cat = value;
    if (!keepSpecial) state.special = null;
    if (value !== 'food-coffee') state.sub = 'all';
    catChips.forEach(function (c) {
      var on = c.getAttribute('data-filter-cat') === value;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    subChips.forEach(function (c) {
      var on = c.getAttribute('data-filter-sub') === state.sub;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    syncSubRow();
  }

  function selectSub(value) {
    state.sub = value;
    subChips.forEach(function (c) {
      var on = c.getAttribute('data-filter-sub') === value;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function selectProvider(value, keepSpecial) {
    state.provider = value;
    if (!keepSpecial) state.special = null;
    provChips.forEach(function (c) {
      var on = c.getAttribute('data-filter-provider') === value;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function setChipN(sel, n) {
    var chip = document.querySelector(sel);
    if (!chip) return;
    var c = chip.querySelector('.chip__n');
    if (c) c.textContent = String(n);
  }
  function setAria(sel, label) {
    var chip = document.querySelector(sel);
    if (chip) chip.setAttribute('aria-label', label);
  }

  // v10→v12: 칩 건수·aria-label 을 지금 그리드의 카드(라이브+토스 정적, 기한 만료 카드 제외) 기준으로 다시 계산
  //   · 가전·디지털(appliance-digital)·홈·인테리어(home-interior) 칩은 건수가 0 이면 숨긴다(여행·나들이와 같은 방식).
  function recountChips() {
    var byCat = {};
    var tossTotal = 0, coupangLiving = 0, total = 0, travelN = 0, goldboxN = 0, essentialsN = 0;
    getCards().forEach(function (card) {
      if (card.getAttribute('data-expired') === '1') return;
      var k = card.getAttribute('data-cat') || '';
      total++;
      byCat[k] = (byCat[k] || 0) + 1;
      if (card.getAttribute('data-travel') === '1') { travelN++; return; }
      if (card.getAttribute('data-source') === 'goldbox') goldboxN++;
      if (ESSENTIAL_CATS.indexOf(k) !== -1) essentialsN++;
      if (card.getAttribute('data-provider') === 'toss') tossTotal++;
      else if (card.getAttribute('data-provider') === 'coupang') coupangLiving++;
    });
    var living = total - travelN;
    function n(k) { return byCat[k] || 0; }
    var laundry = n('laundry-cleaning');
    var daily = n('daily-essentials');
    var meal = n('meal-noodles');
    var coffee = n('coffee-drinks');
    var fresh = n('fresh-produce');
    var food = meal + coffee + fresh;
    var protein = n('protein-health');
    var appliance = n('appliance-digital');
    var home = n('home-interior');

    setChipN('.chip[data-filter-cat="all"]', living);
    setChipN('.chip[data-filter-cat="laundry-cleaning"]', laundry);
    setChipN('.chip[data-filter-cat="daily-essentials"]', daily);
    setChipN('.chip[data-filter-cat="food-coffee"]', food);
    setChipN('.chip[data-filter-cat="protein-health"]', protein);
    setChipN('.chip[data-filter-cat="appliance-digital"]', appliance);
    setChipN('.chip[data-filter-cat="home-interior"]', home);
    setChipN('.chip[data-filter-cat="travel-nature"]', travelN);

    setAria('.chip[data-filter-cat="laundry-cleaning"]', '세제·청소 ' + laundry + '개만 보기');
    setAria('.chip[data-filter-cat="daily-essentials"]', '욕실·생활 ' + daily + '개만 보기');
    setAria('.chip[data-filter-cat="food-coffee"]', '간편식·커피 ' + food + '개만 보기 (간편식·라면 ' + meal + ' + 커피·음료 ' + coffee + ' + 과일·신선식품 ' + fresh + ')');
    setAria('.chip[data-filter-cat="protein-health"]', '단백질·건강 ' + protein + '개만 보기');
    setAria('.chip[data-filter-cat="appliance-digital"]', '가전·디지털 ' + appliance + '개만 보기');
    setAria('.chip[data-filter-cat="home-interior"]', '홈·인테리어 ' + home + '개만 보기');
    setAria('.chip[data-filter-cat="travel-nature"]', '여행·나들이 ' + travelN + '개만 보기');

    setChipN('.chip[data-filter-sub="all"]', food);
    setChipN('.chip[data-filter-sub="meal-noodles"]', meal);
    setChipN('.chip[data-filter-sub="coffee-drinks"]', coffee);
    setChipN('.chip[data-filter-sub="fresh-produce"]', fresh);

    setChipN('.chip[data-filter-provider="all"]', total);
    setChipN('.chip[data-filter-provider="toss"]', tossTotal);
    setChipN('.chip[data-filter-provider="coupang"]', coupangLiving);
    setAria('.chip[data-filter-provider="all"]', '전체 ' + total + '개 보기');
    setAria('.chip[data-filter-provider="toss"]', '토스쇼핑 ' + tossTotal + '개만 보기');
    setAria('.chip[data-filter-provider="coupang"]', '쿠팡 파트너스 ' + coupangLiving + '개만 보기');

    var travelChip = document.querySelector('.chip[data-filter-cat="travel-nature"]');
    if (travelChip) travelChip.hidden = travelN === 0;
    var appChip = document.querySelector('.chip[data-filter-cat="appliance-digital"]');
    if (appChip) appChip.hidden = appliance === 0;
    var homeChip = document.querySelector('.chip[data-filter-cat="home-interior"]');
    if (homeChip) homeChip.hidden = home === 0;
    updateQuickCounts({ all: living, goldbox: goldboxN, toss: tossTotal, essentials: essentialsN });
  }

  catChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      selectCat(chip.getAttribute('data-filter-cat'));
      apply();
    });
  });

  subChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      selectSub(chip.getAttribute('data-filter-sub'));
      apply();
    });
  });

  provChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      selectProvider(chip.getAttribute('data-filter-provider'));
      apply();
    });
  });

  if (input) {
    input.addEventListener('input', function () {
      state.q = input.value;
      apply();
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      if (input) { input.value = ''; input.focus(); }
      state.q = '';
      apply();
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      state.q = '';
      if (input) { input.value = ''; input.focus(); }
      selectCat('all');
      selectProvider('all');
      apply();
    });
  }

  // "/" 로 검색창 포커스, Esc 로 검색어 지우기
  document.addEventListener('keydown', function (e) {
    var tag = document.activeElement ? document.activeElement.tagName : '';
    if (e.key === '/' && input && document.activeElement !== input && !/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) {
      e.preventDefault();
      input.focus();
    }
    if (e.key === 'Escape' && input && document.activeElement === input && input.value) {
      input.value = '';
      state.q = '';
      apply();
    }
  });

  // v10: 로더가 라이브 카드를 넣고 hotdeal:live 이벤트를 쏘면 칩 건수·필터를 다시 적용
  document.addEventListener('hotdeal:live', function (ev) {
    var d = ev.detail || {};
    v14AfterLive(d);
    if (d.state === 'live') recountChips();
    apply();
    if (d.state === 'live' && window.location.hash) window.setTimeout(flashHash, 60);
  });

  // ================================================================== v14 (2027-01-02)
  //  · 히어로 날짜·기준 시각·건수 동적 표기(하드코딩 날짜 제거)
  //  · '오늘의 TOP 3' 스트립(골드박스 1~3위: 썸네일·가격·단위 단가·바로가기 버튼)
  //  · 라이브 카드: 순위 리본(TOP 1~10)·골드박스 강조 배지·단위 단가·CTA 문구 A/B
  //  · 모바일 스티키 카테고리 칩(전체 / 쿠팡 골드박스 / 토스 / 생필품)
  //  · 추적(Abacus·?src=·?notrack=1·?stats=1·클릭)과 실시간 피드 로직은 v13 그대로 둔다.
  var dealsSection = document.getElementById('deals');
  var siteHead = document.querySelector('.site-head');
  var mquick = null;

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtWon(n) {
    var v = parseInt(n, 10);
    if (!isFinite(v) || v <= 0) return '';
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
  }

  // "2027-01-01 23:04 KST" → "1월 1일 23:04 기준"
  function fmtUpdatedKo(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(String(s || ''));
    if (!m) return '';
    return parseInt(m[2], 10) + '월 ' + parseInt(m[3], 10) + '일 ' + m[4] + ':' + m[5] + ' 기준';
  }

  // ---- 단위 단가(100g당·100mL당·1개당·1매당) — 상품명에 수량이 명시된 것만 계산한다(추정·허위 금지).
  //   · '+'(묶음·사은품) 상품명은 구성이 섞여 있어 계산하지 않는다.
  //   · 크기만 있고 개수 표기가 없는 상품(예: "핫팩 100g")은 실제 배송이 여러 개일 수 있어 계산하지 않는다.
  //   · 개수 표기가 2종 이상 섞이면(예: "100매 10팩") 계산하지 않는다.
  function unitNumber(v) {
    if (v >= 100) return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
    if (v >= 1) return (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '') + '원';
    return (Math.round(v * 100) / 100) + '원';
  }
  function calcUnitPrice(name, price) {
    if (!name || !(price > 0)) return null;
    var n = String(name).replace(/\s+/g, ' ').trim();
    if (n.indexOf('+') !== -1) return null;
    function factor(u) {
      u = u.toLowerCase();
      return (u === 'kg' || u === 'l') ? 1000 : 1;
    }
    function kindOf(u) {
      u = u.toLowerCase();
      return (u === 'kg' || u === 'g') ? 'g' : 'ml';
    }
    // 1) 크기×개수 결합: "96g12개", "50g 10개입", "100g×30개", "1L 2개"
    var combo = /(\d+(?:\.\d+)?)\s*(kg|g|ml|l)(?![a-z])\s*(?:[x×*·,]|\s)?\s*(\d{1,3})\s*(개입|개|입|매|p|포|봉|팩|롤|장)(?![a-z])/i.exec(n);
    if (combo) {
      var base = parseFloat(combo[1]) * factor(combo[2]);
      var cnt = parseInt(combo[3], 10);
      if (base > 0 && cnt > 0) {
        var per100 = price / (base * cnt) * 100;
        if (isFinite(per100) && per100 > 0) {
          return (kindOf(combo[2]) === 'g' ? '100g당 ' : '100mL당 ') + unitNumber(per100);
        }
      }
    }
    // 2) 개수만 명시: "150매" · "120매" · "100p" · "10개입"
    var countRe = /(\d{1,4})\s*(개입|개|입|매|p|포|봉|팩|롤|장)(?![a-z])/gi;
    var found = [];
    var m;
    while ((m = countRe.exec(n))) {
      found.push({ count: parseInt(m[1], 10), unit: m[2].toLowerCase() });
    }
    if (found.length === 1 && found[0].count > 0) {
      var v = price / found[0].count;
      if (isFinite(v) && v > 0) {
        return (found[0].unit === '매' ? '1매당 ' : '1개당 ') + unitNumber(v);
      }
    }
    return null;
  }

  // ---- 오늘의 TOP 3: 쿠팡 실시간 골드박스 1~3위(feed rank 기준) ----
  function topThreePicks(state) {
    if (state !== 'live') return [];
    var g = Array.prototype.slice.call(grid.querySelectorAll('.deal--live[data-source="goldbox"]'));
    g.sort(function (a, b) {
      return (parseInt(a.getAttribute('data-rank'), 10) || 999) - (parseInt(b.getAttribute('data-rank'), 10) || 999);
    });
    return g.slice(0, 3);
  }

  function bestCatName(card) {
    var tag = card.querySelector('.deal__tagline');
    var t = tag ? tag.textContent.trim() : '';
    return t.replace(/\s*인기.*$/, '').trim() || '베스트';
  }

  function renderTop3(picks, info) {
    var sec = document.getElementById('today-top3');
    var list = document.getElementById('top3-list');
    var note = document.getElementById('top3-note');
    if (!sec || !list) return;
    if (!picks || picks.length < 3) { sec.hidden = true; list.innerHTML = ''; return; }
    var html = '';
    for (var i = 0; i < picks.length; i++) {
      var card = picks[i];
      var id = card.id;
      var nameEl = card.querySelector('.deal__name');
      var name = nameEl ? nameEl.textContent.trim() : '';
      var imgEl = card.querySelector('.deal__img');
      var imgSrc = imgEl ? (imgEl.getAttribute('src') || '') : '';
      var ctaEl = card.querySelector('a.btn--cta');
      var href = ctaEl ? (ctaEl.getAttribute('href') || '') : '';
      var price = parseInt(card.getAttribute('data-price'), 10) || 0;
      var tagEl = card.querySelector('.deal__tagline');
      var tag = tagEl ? tagEl.textContent.trim() : '';
      var unit = calcUnitPrice(name, price);
      var nameEsc = escHtml(name);
      html += '' +
        '<li class="top3__item top3__item--' + (i + 1) + '">' +
          '<div class="top3__card">' +
            '<a class="top3__thumb" href="#' + escHtml(id) + '" aria-label="' + nameEsc + ' — 아래 상품 카드로 이동">' +
              (imgSrc ? '<img class="top3__img" src="' + escHtml(imgSrc) + '" alt="' + nameEsc + ' 상품 이미지" width="240" height="240" loading="eager" decoding="async" data-top3-img="1">' : '') +
              '<span class="top3__ribbon" aria-hidden="true">TOP ' + (i + 1) + '</span>' +
            '</a>' +
            '<div class="top3__body">' +
              '<p class="top3__tag">' + escHtml(tag) + '</p>' +
              '<h3 class="top3__name"><a href="#' + escHtml(id) + '">' + nameEsc + '</a></h3>' +
              '<p class="top3__price"><strong>' + escHtml(fmtWon(price)) + '</strong>' + (unit ? '<span class="top3__unit">' + escHtml(unit) + '</span>' : '') + '</p>' +
              '<a class="top3__cta" href="' + escHtml(href) + '" target="_blank" rel="sponsored noopener" data-deal-id="' + escHtml(id) + '" aria-label="' + nameEsc + ' — 오늘 특가 보기 (새 창)">오늘 특가 보기 <span aria-hidden="true">↗</span></a>' +
            '</div>' +
          '</div>' +
        '</li>';
    }
    list.innerHTML = html;
    if (note) {
      var when = fmtUpdatedKo(info && info.updatedAt);
      note.textContent = '쿠팡 실시간 골드박스 1~3위' + (when ? ' · ' + when : '');
    }
    sec.hidden = false;
    Array.prototype.forEach.call(list.querySelectorAll('img[data-top3-img]'), function (img) {
      img.addEventListener('error', function () {
        var th = img.parentNode;
        img.style.display = 'none';
        if (th) th.classList.add('top3__thumb--noimg');
      });
    });
  }

  // TOP 3 의 카드 앵커를 누르면(필터로 카드가 숨어 있지 않도록) 전체 보기로 되돌린다
  var top3Sec = document.getElementById('today-top3');
  if (top3Sec) {
    top3Sec.addEventListener('click', function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="#"]') : null;
      if (!a) return;
      if (state.q === '' && state.cat === 'all' && state.provider === 'all' && state.special === null) return;
      state.q = '';
      if (input) input.value = '';
      state.special = null;
      selectCat('all', true);
      selectProvider('all', true);
      syncQuick();
      apply();
    });
  }

  // ---- 라이브 카드 보강: 골드박스 배지·순위 리본·단위 단가·CTA 문구 ----
  function enhanceLiveCard(card, isTop) {
    if (!card || card.getAttribute('data-v14') === '1') return;
    var rank = parseInt(card.getAttribute('data-rank'), 10);
    var source = card.getAttribute('data-source') || '';
    var topRow = card.querySelector('.deal__top');
    var nameEl = card.querySelector('.deal__name');
    var name = nameEl ? nameEl.textContent.trim() : '';
    var price = parseInt(card.getAttribute('data-price'), 10) || 0;

    if (source === 'goldbox') {
      card.classList.add('deal--goldbox');
      var liveTag = topRow ? topRow.querySelector('.tag--live') : null;
      if (liveTag) {
        // 실시간 태그 자리를 골드박스 강조 배지로 바꾼다(태그 줄이 늘어나지 않게)
        liveTag.className = 'tag tag--goldbox';
        liveTag.textContent = '골드박스';
      } else if (topRow && !topRow.querySelector('.tag--goldbox')) {
        var gt = document.createElement('span');
        gt.className = 'tag tag--goldbox';
        gt.textContent = '골드박스';
        topRow.appendChild(gt);
      }
    }
    if (rank >= 1 && rank <= 10) {
      var media = card.querySelector('.deal__media');
      if (media && !media.querySelector('.deal__ribbon')) {
        var rb = document.createElement('span');
        rb.className = 'deal__ribbon' + (source === 'goldbox' ? '' : ' deal__ribbon--best');
        rb.textContent = (source === 'goldbox' ? '골드박스 TOP ' : bestCatName(card) + ' TOP ') + rank;
        media.appendChild(rb);
      }
    }
    var unit = calcUnitPrice(name, price);
    if (unit) {
      var priceBox = card.querySelector('.deal__price--live');
      var pv = priceBox ? priceBox.querySelector('.deal__price-value') : null;
      if (priceBox && pv && !priceBox.querySelector('.deal__unit')) {
        var u = document.createElement('span');
        u.className = 'deal__unit';
        u.textContent = unit;
        priceBox.insertBefore(u, pv.nextSibling);
      }
    }
    var cta = card.querySelector('a.btn--cta');
    if (cta) {
      var label = isTop ? '오늘 특가 보기' : '쿠팡에서 가격 보기';
      cta.innerHTML = label + ' <span class="btn__arrow" aria-hidden="true">↗</span>';
      cta.setAttribute('aria-label', name + ' — ' + label + ' (새 창)');
      if (isTop) cta.classList.add('btn--top3');
    }
    if (isTop) card.setAttribute('data-top3', '1');
    card.setAttribute('data-v14', '1');
  }

  function v14AfterLive(d) {
    var state = (d && d.state === 'live') ? 'live' : 'fallback';
    var picks = topThreePicks(state);
    var pickIds = {};
    for (var i = 0; i < picks.length; i++) pickIds[picks[i].id] = true;
    var liveCards = grid.querySelectorAll('.deal--live[data-live="1"]');
    Array.prototype.forEach.call(liveCards, function (card) {
      enhanceLiveCard(card, pickIds[card.id] === true);
    });
    if (state === 'live') renderTop3(picks, d.info || {});
    else {
      var sec = document.getElementById('today-top3');
      if (sec) sec.hidden = true;
    }
  }

  // ---- 히어로 메타: 오늘 날짜(KST) + 피드 기준 시각·건수 ----
  (function heroMetaV14() {
    var el = document.getElementById('hero-meta');
    if (!el) return;
    var dateEl = el.querySelector('[data-hero-date]');
    var liveEl = el.querySelector('[data-hero-live]');
    var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
    function pad2(n) { return (n < 10 ? '0' : '') + n; }
    function todayKo() {
      var d = new Date(Date.now() + 9 * 3600 * 1000);
      return d.getUTCFullYear() + '.' + pad2(d.getUTCMonth() + 1) + '.' + pad2(d.getUTCDate()) + ' (' + DAYS[d.getUTCDay()] + ')';
    }
    if (dateEl) dateEl.textContent = todayKo();
    document.addEventListener('hotdeal:live', function (ev) {
      var d = ev.detail || {};
      if (!liveEl) return;
      var cq = grid.querySelectorAll('.deal[data-provider="coupang"]:not([data-expired="1"])').length;
      var ts = grid.querySelectorAll('.deal[data-provider="toss"]:not([data-expired="1"])').length;
      var parts = [];
      if (d.state === 'live') {
        var when = fmtUpdatedKo(d.info && d.info.updatedAt);
        if (when) parts.push(when);
      } else {
        parts.push('저장 목록');
      }
      parts.push('쿠팡 ' + cq + '건 + 토스 ' + ts + '건');
      liveEl.textContent = parts.join(' · ');
      liveEl.hidden = false;
    });
  })();

  // ---- 모바일 스티키 카테고리 칩 ----
  function updateQuickCounts(counts) {
    if (!mquick) return;
    Array.prototype.forEach.call(mquick.querySelectorAll('[data-quick-n]'), function (el) {
      var k = el.getAttribute('data-quick-n');
      el.textContent = String((counts && counts[k]) || 0);
    });
    var gb = mquick.querySelector('[data-quick="goldbox"]');
    if (gb) gb.hidden = !(counts && counts.goldbox > 0);
  }

  function syncQuick() {
    if (!mquick) return;
    var active = null;
    if (state.special === 'goldbox') active = 'goldbox';
    else if (state.special === 'essentials') active = 'essentials';
    else if (state.provider === 'toss' && state.cat === 'all') active = 'toss';
    else if (state.cat === 'all' && state.provider === 'all' && state.special === null) active = 'all';
    Array.prototype.forEach.call(mquick.querySelectorAll('.mquick__chip'), function (b) {
      var on = b.getAttribute('data-quick') === active;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function applyQuick(kind) {
    state.q = '';
    if (input) input.value = '';
    state.sub = 'all';
    state.cat = 'all';
    if (kind === 'goldbox') { state.provider = 'all'; state.special = 'goldbox'; }
    else if (kind === 'essentials') { state.provider = 'all'; state.special = 'essentials'; }
    else if (kind === 'toss') { state.provider = 'toss'; state.special = null; }
    else { state.provider = 'all'; state.special = null; }
    selectCat(state.cat, true);
    selectProvider(state.provider, true);
    syncQuick();
    apply();
  }

  function buildQuickBar() {
    if (!dealsSection) return;
    mquick = document.createElement('nav');
    mquick.className = 'mquick';
    mquick.id = 'mquick';
    mquick.setAttribute('aria-label', '빠른 카테고리');
    mquick.innerHTML = '<div class="mquick__in">' +
      '<button type="button" class="mquick__chip is-active" data-quick="all" aria-pressed="true">전체 <span class="mquick__n" data-quick-n="all">0</span></button>' +
      '<button type="button" class="mquick__chip" data-quick="goldbox" aria-pressed="false">쿠팡 골드박스 <span class="mquick__n" data-quick-n="goldbox">0</span></button>' +
      '<button type="button" class="mquick__chip" data-quick="toss" aria-pressed="false">토스 <span class="mquick__n" data-quick-n="toss">0</span></button>' +
      '<button type="button" class="mquick__chip" data-quick="essentials" aria-pressed="false">생필품 <span class="mquick__n" data-quick-n="essentials">0</span></button>' +
      '</div>';
    var toolbar = document.getElementById('toolbar');
    if (toolbar && toolbar.parentNode === dealsSection) dealsSection.insertBefore(mquick, toolbar.nextSibling);
    else dealsSection.insertBefore(mquick, dealsSection.firstChild);
    Array.prototype.forEach.call(mquick.querySelectorAll('.mquick__chip'), function (btn) {
      btn.addEventListener('click', function () { applyQuick(btn.getAttribute('data-quick')); });
    });
  }

  function syncHeadHeight() {
    if (siteHead) document.documentElement.style.setProperty('--hd-head-h', Math.round(siteHead.getBoundingClientRect().height) + 'px');
  }
  buildQuickBar();
  syncHeadHeight();
  window.addEventListener('resize', syncHeadHeight);
  syncQuick();

  if (expiredAny) recountChips();
  apply();
})();

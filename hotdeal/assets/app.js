/* 오늘핫딜 v9 — 상단 내비·카테고리 칩 페이드 힌트 + 실제 조회수 배지(외부 공개 카운터, 같은 기기 KST 하루 1회 hit)
   + 메인 허브 실시간 검색·카테고리(세부 포함)·플랫폼 필터 + 번호 바로 찾기(25·025·#25·25번)
   + 카드 '링크 복사'(#deal-XX) + #deal-XX 앵커 하이라이트 (바닐라 JS, 의존성 없음) */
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

  // ---- 모바일 상단 내비: 가로 스크롤 오른쪽 끝에서 페이드 힌트를 끈다
  var navWrap = document.querySelector('.site-nav-wrap');
  var nav = navWrap ? navWrap.querySelector('.site-nav') : null;
  if (navWrap && nav) {
    var updateNavFade = function () {
      var atEnd = nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 2;
      navWrap.classList.toggle('is-end', atEnd);
    };
    nav.addEventListener('scroll', updateNavFade, { passive: true });
    window.addEventListener('resize', updateNavFade);
    updateNavFade();
  }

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

  var grid = document.getElementById('deals-grid');
  if (!grid) return;

  function getCards() { return Array.prototype.slice.call(grid.querySelectorAll('.deal')); }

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
  var state = { cat: 'all', sub: 'all', provider: 'all', q: '' };

  // 상단 내비의 페이지 카테고리 이름 = 필터 칩 이름.
  // '간편식·커피'만 세부 칩(간편식·라면 / 커피·음료 / 과일·신선식품)을 연다.
  // v10: '여행·나들이'(travel-nature) 칩 추가 — 기본 '전체'에서는 숨기고 이 칩에서만 보여 준다.
  var CAT_GROUP = {
    'laundry-cleaning': ['laundry-cleaning'],
    'daily-essentials': ['daily-essentials'],
    'food-coffee': ['meal-noodles', 'coffee-drinks', 'fresh-produce'],
    'protein-health': ['protein-health'],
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
      var ok = catOk && provOk && qOk;
      if (catOk) pool++;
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
  }

  function syncSubRow() {
    var food = state.cat === 'food-coffee';
    if (subRow) subRow.hidden = !food;
    if (travelNote) travelNote.hidden = state.cat !== 'travel-nature';
  }

  function selectCat(value) {
    state.cat = value;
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

  function selectProvider(value) {
    state.provider = value;
    provChips.forEach(function (c) {
      var on = c.getAttribute('data-filter-provider') === value;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  // v10: 라이브 로더가 성공했을 때 칩 건수·aria-label 을 실제 카드 기준으로 다시 계산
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
  function refreshCounts(info) {
    if (!info || !info.counts) return;
    var live = info.counts.byCategory || {};
    var toss = {};
    var tossTotal = 0;
    Array.prototype.forEach.call(grid.querySelectorAll('.deal[data-provider="toss"]'), function (c) {
      var k = c.getAttribute('data-cat') || '';
      toss[k] = (toss[k] || 0) + 1;
    });
    Object.keys(toss).forEach(function (k) { tossTotal += toss[k]; });
    function liveN(k) { return live[k] || 0; }
    function sumLeaves(ids) {
      var n = 0;
      ids.forEach(function (id) {
        if (id === 'travel-nature') n += liveN(id);
        else n += liveN(id) + (toss[id] || 0);
      });
      return n;
    }
    var travelN = liveN('travel-nature');
    var livingPlusToss = 0;
    Object.keys(live).forEach(function (k) { if (k !== 'travel-nature') livingPlusToss += live[k]; });
    livingPlusToss += tossTotal;
    var laundry = sumLeaves(['laundry-cleaning']);
    var daily = sumLeaves(['daily-essentials']);
    var food = sumLeaves(SUB_LEAVES);
    var protein = sumLeaves(['protein-health']);
    var provCoupang = livingPlusToss - tossTotal;

    setChipN('.chip[data-filter-cat="all"]', livingPlusToss);
    setChipN('.chip[data-filter-cat="laundry-cleaning"]', laundry);
    setChipN('.chip[data-filter-cat="daily-essentials"]', daily);
    setChipN('.chip[data-filter-cat="food-coffee"]', food);
    setChipN('.chip[data-filter-cat="protein-health"]', protein);
    setChipN('.chip[data-filter-cat="travel-nature"]', travelN);

    setAria('.chip[data-filter-cat="laundry-cleaning"]', '세제·청소 ' + laundry + '개만 보기');
    setAria('.chip[data-filter-cat="daily-essentials"]', '욕실·생활 ' + daily + '개만 보기');
    setAria('.chip[data-filter-cat="food-coffee"]', '간편식·커피 ' + food + '개만 보기 (간편식·라면 ' + sumLeaves(['meal-noodles']) + ' + 커피·음료 ' + sumLeaves(['coffee-drinks']) + ' + 과일·신선식품 ' + sumLeaves(['fresh-produce']) + ')');
    setAria('.chip[data-filter-cat="protein-health"]', '단백질·건강 ' + protein + '개만 보기');
    setAria('.chip[data-filter-cat="travel-nature"]', '여행·나들이 ' + travelN + '개만 보기');

    setChipN('.chip[data-filter-sub="all"]', food);
    setChipN('.chip[data-filter-sub="meal-noodles"]', sumLeaves(['meal-noodles']));
    setChipN('.chip[data-filter-sub="coffee-drinks"]', sumLeaves(['coffee-drinks']));
    setChipN('.chip[data-filter-sub="fresh-produce"]', sumLeaves(['fresh-produce']));

    setChipN('.chip[data-filter-provider="all"]', livingPlusToss + travelN);
    setChipN('.chip[data-filter-provider="toss"]', tossTotal);
    setChipN('.chip[data-filter-provider="coupang"]', provCoupang);
    setAria('.chip[data-filter-provider="all"]', '전체 ' + (livingPlusToss + travelN) + '개 보기');
    setAria('.chip[data-filter-provider="toss"]', '토스쇼핑 ' + tossTotal + '개만 보기');
    setAria('.chip[data-filter-provider="coupang"]', '쿠팡 파트너스 ' + provCoupang + '개만 보기');

    var travelChip = document.querySelector('.chip[data-filter-cat="travel-nature"]');
    if (travelChip) travelChip.hidden = travelN === 0;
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
    if (d.state === 'live' && d.info) refreshCounts(d.info);
    apply();
    if (d.state === 'live' && window.location.hash) window.setTimeout(flashHash, 60);
  });

  apply();
})();

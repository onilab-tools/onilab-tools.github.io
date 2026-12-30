/* 오늘핫딜 v5.1 — 상단 내비·카테고리 칩 페이드 힌트 + 실제 조회수 배지(외부 공개 카운터, 같은 기기 KST 하루 1회 hit) + 메인 허브 실시간 검색·카테고리 필터·플랫폼 필터 (바닐라 JS, 의존성 없음) */
(function () {
  'use strict';

  // ---- v5: 실제 조회수 배지 — 무료 공개 카운터(Abacus)에서 오늘(KST)·누적 값을 직접 불러온다.
  //   · 운영 네임스페이스 onilab-hotdeal / 검수는 onilab-hotdeal-test (HTML data-views-ns로 주입)
  //   · 오늘 키 = pv-YYYY-MM-DD (방문자 시각의 KST 날짜), 누적 키 = pv-total
  //   · 같은 기기·브라우저(localStorage, 불가 시 sessionStorage 폴백)에서는 KST 하루 한 번만 +1(hit).
  //     탭을 새로 열거나 브라우저를 껐다 켜도 같은 날에는 다시 세지 않고 get으로 현재 값만 읽는다.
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
    var verb = counted ? 'get' : 'hit';
    var todayUrl = api + '/' + verb + '/' + encodeURIComponent(ns) + '/pv-' + day;
    var totalUrl = api + '/' + verb + '/' + encodeURIComponent(ns) + '/pv-total';

    Promise.all([readCounter(todayUrl), readCounter(totalUrl)]).then(function (res) {
      if (!counted) markCounted(day);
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

  var grid = document.getElementById('deals-grid');
  if (!grid) return;

  var cards = Array.prototype.slice.call(grid.querySelectorAll('.deal'));
  var catChips = Array.prototype.slice.call(document.querySelectorAll('.chip[data-filter-cat]'));
  var provChips = Array.prototype.slice.call(document.querySelectorAll('.chip[data-filter-provider]'));
  var input = document.getElementById('q');
  var clearBtn = document.getElementById('q-clear');
  var countEl = document.getElementById('result-count');
  var empty = document.getElementById('empty');
  var resetBtn = document.getElementById('reset-filter');
  var total = cards.length;
  var state = { cat: 'all', provider: 'all', q: '' };

  function norm(s) {
    return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function apply() {
    var q = norm(state.q);
    var terms = q ? q.split(' ').filter(Boolean) : [];
    var shown = 0;

    cards.forEach(function (card) {
      var catOk = state.cat === 'all' || card.getAttribute('data-cat') === state.cat;
      var provOk = state.provider === 'all' || card.getAttribute('data-provider') === state.provider;
      var text = card.getAttribute('data-q') || '';
      var qOk = true;
      for (var i = 0; i < terms.length; i++) {
        if (text.indexOf(terms[i]) === -1) { qOk = false; break; }
      }
      var ok = catOk && provOk && qOk;
      card.classList.toggle('is-hidden', !ok);
      if (ok) shown++;
    });

    if (countEl) countEl.textContent = total + '개 중 ' + shown + '개 표시';
    if (empty) empty.hidden = shown !== 0;
    grid.hidden = shown === 0;
    if (clearBtn) clearBtn.hidden = !state.q;
  }

  function selectCat(value) {
    state.cat = value;
    catChips.forEach(function (c) {
      var on = c.getAttribute('data-filter-cat') === value;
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

  catChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      selectCat(chip.getAttribute('data-filter-cat'));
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

  apply();
})();

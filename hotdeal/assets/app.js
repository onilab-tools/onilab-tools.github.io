/* 오늘핫딜 v4 — 상단 내비·카테고리 칩 페이드 힌트 + 메인 허브 실시간 검색·카테고리 필터·플랫폼 필터 (바닐라 JS, 의존성 없음) */
(function () {
  'use strict';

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

/* 오늘핫딜 v10 — 실시간 쿠팡 특가 로더 부트
   · 메인 허브의 #deals-grid 위 #live-status 에 붙여, 30분마다 갱신되는 쿠팡 파트너스 공식 API 스냅샷을 불러온다.
   · 실패하면 정적 카드(v9.1 저장 목록)를 건드리지 않고 상태 바만 fallback 으로 바꾼다.
   · 5분 버킷 캐시버스터(?t=)는 hotdeal_live_loader.js 의 fetchSnapshot 이 자동으로 붙인다. */
(function () {
  'use strict';

  function boot() {
    var grid = document.getElementById('deals-grid');
    var statusEl = document.getElementById('live-status');
    if (!grid || !statusEl || !window.HotdealLive) return;

    // 스냅샷의 대가성 문구가 바뀌면 상단 고지·푸터의 쿠팡 고지도 그 문구로 맞춘다.
    document.addEventListener('hotdeal:live', function (ev) {
      var d = ev.detail || {};
      if (d.state !== 'live' || !d.info || !d.info.disclosure) return;
      Array.prototype.forEach.call(document.querySelectorAll('.disclosure__item'), function (el) {
        if (el.textContent.indexOf('쿠팡 파트너스') !== -1) el.textContent = d.info.disclosure;
      });
      Array.prototype.forEach.call(document.querySelectorAll('.foot__disc'), function (el) {
        if (el.textContent.indexOf('쿠팡 파트너스') !== -1 && el.textContent.indexOf('✱') === -1) {
          el.textContent = d.info.disclosure;
        }
      });
    });

    window.HotdealLive.mount({
      grid: '#deals-grid',
      statusEl: '#live-status',
      sources: window.HotdealLive.DEFAULT_SOURCES,
      replace: '.deal--coupang:not(.deal--live)',
      staleAfterHours: 6
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

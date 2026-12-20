// =========================================================================
// WorkOnDevice — 공통 UI 스크립트 (모바일 메뉴 · FAQ 아코디언 · 문의 이메일 복사 · 연도 표시)
// 외부 요청 없음 · 의존성 없음
// =========================================================================
(function () {
  'use strict';

  // ---- 모바일 메뉴 토글 ----
  var toggle = document.getElementById('nav-toggle');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  // ---- FAQ 아코디언: 한 번에 하나만 열리도록 ----
  var lists = document.querySelectorAll('[data-faq]');
  lists.forEach(function (list) {
    var items = list.querySelectorAll('details.faq-item');
    items.forEach(function (item) {
      item.addEventListener('toggle', function () {
        if (!item.open) return;
        items.forEach(function (other) {
          if (other !== item && other.open) other.open = false;
        });
      });
    });
  });

  // ---- 문의 이메일 복사 버튼 ----
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    var noteId = btn.getAttribute('data-copy-note');
    var note = noteId ? document.getElementById(noteId) : null;
    var label = btn.querySelector('[data-copy-label]') || btn;
    var original = label.textContent;
    var timer = null;

    function done(ok) {
      if (note) {
        note.textContent = ok
          ? '이메일 주소를 클립보드에 복사했습니다.'
          : '자동 복사가 되지 않았습니다. 주소를 길게 눌러 직접 복사해 주세요.';
        note.classList.toggle('ok', ok);
      }
      label.textContent = '복사됨';
      clearTimeout(timer);
      timer = setTimeout(function () { label.textContent = original; }, 2000);
    }

    function fallback() {
      var ok = false;
      try {
        var ta = document.createElement('textarea');
        ta.value = btn.getAttribute('data-copy') || '';
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (e) {
        ok = false;
      }
      done(ok);
    }

    btn.addEventListener('click', function () {
      var text = btn.getAttribute('data-copy') || '';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
      } else {
        fallback();
      }
    });
  });

  // ---- 연도 ----
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  document.documentElement.dataset.siteReady = 'true';
})();

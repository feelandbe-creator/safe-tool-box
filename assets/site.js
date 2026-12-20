// =========================================================================
// WorkOnDevice — 공통 UI 스크립트 (다크 모드 토글 · 모바일 메뉴 · FAQ 아코디언 · 문의 이메일 복사 · 연도 표시)
// 외부 요청 없음 · 의존성 없음
// =========================================================================
(function () {
  'use strict';

  // ---- 다크 모드 (OS 설정 자동 연동 · 상단 토글 버튼 · localStorage['wod:theme'] 유지) ----
  var THEME_KEY = 'wod:theme';
  var themeToggle = document.getElementById('theme-toggle');
  var themeMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var themeMeta = document.querySelector('meta[name="theme-color"]');

  function readStoredTheme() {
    try {
      var v = window.localStorage.getItem(THEME_KEY);
      return (v === 'dark' || v === 'light') ? v : null;
    } catch (e) {
      return null;
    }
  }

  function systemTheme() {
    return (themeMedia && themeMedia.matches) ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    var dark = theme === 'dark';
    var root = document.documentElement;
    root.dataset.theme = dark ? 'dark' : 'light';
    if (themeMeta) themeMeta.setAttribute('content', dark ? '#0f172a' : '#2563eb');
    if (!themeToggle) return;
    var ico = themeToggle.querySelector('.theme-toggle-ico');
    var txt = themeToggle.querySelector('.theme-toggle-text');
    var label = dark ? '라이트 모드로 전환' : '다크 모드로 전환';
    if (ico) ico.textContent = dark ? '☀️' : '🌙';
    if (txt) txt.textContent = dark ? '라이트' : '다크';
    themeToggle.setAttribute('aria-label', label);
    themeToggle.setAttribute('title', label);
    themeToggle.setAttribute('data-theme-state', dark ? 'dark' : 'light');
  }

  // <head> 인라인 스크립트가 이미 dataset.theme 을 정해 두었습니다. 여기서는 버튼 표시를 맞추고 이벤트를 붙입니다.
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : (document.documentElement.dataset.theme === 'light' ? 'light' : (readStoredTheme() || systemTheme())));

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { window.localStorage.setItem(THEME_KEY, next); } catch (e) { /* 저장소를 쓸 수 없는 환경에서도 이번 화면에는 적용합니다. */ }
    });
  }

  function followSystemTheme() {
    // 사용자가 직접 고른 테마(localStorage)가 있으면 OS 설정 변경으로 덮어쓰지 않습니다.
    if (readStoredTheme()) return;
    applyTheme(systemTheme());
  }
  if (themeMedia) {
    if (themeMedia.addEventListener) themeMedia.addEventListener('change', followSystemTheme);
    else if (themeMedia.addListener) themeMedia.addListener(followSystemTheme);
  }

  // 다른 탭에서 테마를 바꾼 경우 이 탭도 맞춥니다.
  window.addEventListener('storage', function (e) {
    if (e.key === THEME_KEY) applyTheme(readStoredTheme() || systemTheme());
  });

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

  // ---- 최근 사용한 도구 (localStorage 기록 · 최대 4개) ----
  var RECENT_KEY = 'wod:recent-tools';
  var TOOL_META = {
    'pdf-merge': { name: 'PDF 병합', color: 'red' },
    'pdf-mask': { name: 'PDF 개인정보 마스킹', color: 'red' },
    'pdf-watermark': { name: 'PDF 한글 워터마크', color: 'red' },
    'pdf-split': { name: 'PDF 페이지 분할', color: 'red' },
    'pdf-edit': { name: 'PDF 페이지 편집', color: 'red' },
    'hwpx-markdown': { name: 'HWPX → Markdown', color: 'teal' },
    'csv-fix': { name: 'CSV 한글 깨짐 복구', color: 'teal' },
    'text-diff': { name: '텍스트 · JSON 비교', color: 'teal' },
    'image-mask': { name: '이미지 개인정보 가리기', color: 'green' },
    'image-compress': { name: '이미지 압축 · 크기 조절', color: 'green' },
    'image-convert': { name: '이미지 포맷 변환', color: 'green' },
    'text-clean': { name: '글자수 세기 · 정리', color: 'violet' },
    'qr-generator': { name: 'QR 코드 생성기', color: 'violet' }
  };

  function isToolSlug(slug) {
    return typeof slug === 'string' && Object.prototype.hasOwnProperty.call(TOOL_META, slug);
  }

  function readRecent() {
    try {
      var raw = window.localStorage.getItem(RECENT_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      return arr.filter(isToolSlug);
    } catch (e) {
      return [];
    }
  }

  function saveRecent(list) {
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(list));
    } catch (e) {
      /* 저장소를 쓸 수 없는 환경(사생활 보호 모드 등)에서는 기록을 생략합니다. */
    }
  }

  // 도구 페이지를 열면 맨 앞에 기록 (중복 제거 · 최대 4개)
  var currentTool = document.body && document.body.getAttribute('data-tool');
  if (isToolSlug(currentTool)) {
    var recentNow = readRecent().filter(function (slug) { return slug !== currentTool; });
    recentNow.unshift(currentTool);
    saveRecent(recentNow.slice(0, 4));
  }

  // 홈: 최근 사용한 도구 칩 렌더링 (기록이 없으면 숨김)
  var recentBox = document.getElementById('recent-tools');
  var recentList = document.getElementById('recent-tools-list');

  function renderRecent() {
    if (!recentBox || !recentList) return;
    recentList.innerHTML = '';
    var items = readRecent().slice(0, 4);
    if (!items.length) {
      recentBox.hidden = true;
      return;
    }
    items.forEach(function (slug) {
      var meta = TOOL_META[slug];
      var a = document.createElement('a');
      a.className = 'recent-chip';
      a.href = slug + '.html';
      a.setAttribute('data-slug', slug);
      var dot = document.createElement('span');
      dot.className = 'recent-dot ' + meta.color;
      dot.setAttribute('aria-hidden', 'true');
      var label = document.createElement('span');
      label.textContent = meta.name;
      var go = document.createElement('span');
      go.className = 'recent-go';
      go.textContent = '→';
      go.setAttribute('aria-hidden', 'true');
      a.appendChild(dot);
      a.appendChild(label);
      a.appendChild(go);
      recentList.appendChild(a);
    });
    recentBox.hidden = false;
  }

  if (recentBox) {
    renderRecent();
    var recentClear = document.getElementById('recent-clear');
    if (recentClear) {
      recentClear.addEventListener('click', function () {
        try { window.localStorage.removeItem(RECENT_KEY); } catch (e) { /* ignore */ }
        renderRecent();
      });
    }
    // 브라우저 뒤로 가기(bfcache)로 돌아왔을 때도 최신 기록을 반영합니다.
    window.addEventListener('pageshow', function (e) { if (e.persisted) renderRecent(); });
  }

  // ---- 홈: 도구 빠른 검색 (실시간 카드 필터링) ----
  var searchInput = document.getElementById('tool-search-input');
  var searchBlocks = document.querySelectorAll('.tool-group-block');
  if (searchInput && searchBlocks.length) {
    var searchCards = Array.prototype.slice.call(document.querySelectorAll('#tools .tool-card'));
    var searchHay = searchCards.map(function (card) {
      return ((card.textContent || '') + ' ' + (card.getAttribute('data-keywords') || ''))
        .toLowerCase()
        .replace(/\s+/g, ' ');
    });
    var searchClear = document.getElementById('tool-search-clear');
    var searchStatus = document.getElementById('tool-search-status');
    var searchEmpty = document.getElementById('tool-search-empty');
    var searchTerm = document.getElementById('tool-search-term');
    var searchReset = document.getElementById('tool-search-reset');
    var searchChips = Array.prototype.slice.call(document.querySelectorAll('[data-search-chip]'));

    var runSearch = function (raw) {
      var query = String(raw == null ? searchInput.value : raw).trim();
      var tokens = query.toLowerCase().split(/[\s,]+/).filter(Boolean);
      var active = tokens.length > 0;
      var shown = 0;
      searchCards.forEach(function (card, i) {
        var hit = !active || tokens.every(function (t) { return searchHay[i].indexOf(t) !== -1; });
        card.hidden = !hit;
        if (hit) shown += 1;
      });
      Array.prototype.forEach.call(searchBlocks, function (block) {
        var any = Array.prototype.some.call(block.querySelectorAll('.tool-card'), function (c) { return !c.hidden; });
        block.hidden = !any;
      });
      if (searchClear) searchClear.hidden = !query;
      if (searchStatus) searchStatus.textContent = active ? ('‘' + query + '’ 검색 결과 ' + shown + '개') : '';
      if (searchEmpty) {
        searchEmpty.hidden = !(active && shown === 0);
        if (searchTerm) searchTerm.textContent = query;
      }
      searchChips.forEach(function (chip) {
        var on = chip.getAttribute('data-search-chip').toLowerCase() === query.toLowerCase();
        chip.classList.toggle('active', on);
        chip.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };

    var clearSearch = function () {
      searchInput.value = '';
      runSearch('');
      searchInput.focus();
    };

    searchInput.addEventListener('input', function () { runSearch(); });
    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (searchInput.value) {
          e.preventDefault();
          clearSearch();
        }
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        var first = searchCards.filter(function (c) { return !c.hidden; })[0];
        if (first) first.focus();
      }
    });
    if (searchClear) searchClear.addEventListener('click', clearSearch);
    if (searchReset) searchReset.addEventListener('click', clearSearch);
    searchChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var q = chip.getAttribute('data-search-chip') || '';
        searchInput.value = searchInput.value.trim().toLowerCase() === q.toLowerCase() ? '' : q;
        runSearch();
        searchInput.focus();
      });
    });
    runSearch('');
  }

  // ---- 연도 ----
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  document.documentElement.dataset.siteReady = 'true';
})();

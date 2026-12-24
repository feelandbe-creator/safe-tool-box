// =========================================================================
// WorkOnDevice — 공통 UI 스크립트 (화면 테마 3단 전환 · 좌측 사이드 메뉴 드로어 · FAQ 아코디언 · 문의 이메일 복사 · 연도 표시)
// 외부 요청 없음 · 의존성 없음
// =========================================================================
(function () {
  'use strict';

  // ---- 화면 테마 (시스템 · 라이트 · 다크 3단 슬라이드 세그먼트 · localStorage['wod:theme'] 유지) ----
  // 저장값: 'system'(기본) | 'light' | 'dark'. 'system'은 OS prefers-color-scheme을 실시간으로 따릅니다.
  var THEME_KEY = 'wod:theme';
  var THEME_CHOICES = ['system', 'light', 'dark'];
  var themeSwitch = document.getElementById('theme-switch');
  var themeButtons = themeSwitch ? Array.prototype.slice.call(themeSwitch.querySelectorAll('.theme-switch-btn')) : [];
  var themeMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var themeMeta = document.querySelector('meta[name="theme-color"]');

  function readStoredTheme() {
    try {
      var v = window.localStorage.getItem(THEME_KEY);
      return (v === 'light' || v === 'dark' || v === 'system') ? v : null;
    } catch (e) {
      return null;
    }
  }

  function systemTheme() {
    return (themeMedia && themeMedia.matches) ? 'dark' : 'light';
  }

  var themeChoice = readStoredTheme() || 'system';

  function applyTheme(choice) {
    if (THEME_CHOICES.indexOf(choice) === -1) choice = 'system';
    themeChoice = choice;
    var effective = choice === 'system' ? systemTheme() : choice;
    var dark = effective === 'dark';
    var root = document.documentElement;
    root.dataset.themeChoice = choice;
    root.dataset.theme = dark ? 'dark' : 'light';
    if (themeMeta) themeMeta.setAttribute('content', dark ? '#0f172a' : '#2563eb');
    themeButtons.forEach(function (btn) {
      var on = btn.getAttribute('data-theme-value') === choice;
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
      btn.setAttribute('tabindex', on ? '0' : '-1');
    });
  }

  function chooseTheme(choice, save) {
    applyTheme(choice);
    if (save) {
      try { window.localStorage.setItem(THEME_KEY, choice); } catch (e) { /* 저장소를 쓸 수 없는 환경에서도 이번 화면에는 적용합니다. */ }
    }
  }

  // <head> 인라인 스크립트가 이미 dataset.theme · dataset.themeChoice 를 정해 두었습니다. 여기서는 상태와 이벤트를 맞춥니다.
  applyTheme(document.documentElement.dataset.themeChoice || themeChoice);

  themeButtons.forEach(function (btn, idx) {
    btn.addEventListener('click', function () {
      chooseTheme(btn.getAttribute('data-theme-value'), true);
    });
    btn.addEventListener('keydown', function (e) {
      var next = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % themeButtons.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + themeButtons.length) % themeButtons.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = themeButtons.length - 1;
      if (next === -1) return;
      e.preventDefault();
      var target = themeButtons[next];
      chooseTheme(target.getAttribute('data-theme-value'), true);
      target.focus();
    });
  });

  function followSystemTheme() {
    // '시스템'을 고른 경우(또는 저장값이 없는 경우)에만 OS 설정 변경을 실시간 반영합니다.
    // 사용자가 '라이트'/'다크'를 직접 고르면 OS 설정 변경으로 덮어쓰지 않습니다.
    if (themeChoice !== 'system') return;
    applyTheme('system');
  }
  if (themeMedia) {
    if (themeMedia.addEventListener) themeMedia.addEventListener('change', followSystemTheme);
    else if (themeMedia.addListener) themeMedia.addListener(followSystemTheme);
  }

  // 다른 탭에서 테마를 바꾼 경우 이 탭도 맞춥니다.
  window.addEventListener('storage', function (e) {
    if (e.key === THEME_KEY) applyTheme(readStoredTheme() || 'system');
  });

  // ---- 좌측 사이드 메뉴 (모바일 < 960px 왼쪽 드로어) ----
  // 데스크톱(>= 960px)에서는 사이드바가 항상 보이고, 모바일에서는 헤더의 ☰ 버튼(#nav-toggle)으로
  // 왼쪽 드로어를 엽니다. 백드롭 탭 · ✕ 버튼 · Esc · 링크 이동 시 닫힙니다.
  var sidebar = document.getElementById('site-sidebar');
  var sidebarToggle = document.getElementById('nav-toggle');
  var sidebarBackdrop = document.getElementById('sidebar-backdrop');
  var sidebarClose = document.getElementById('sidebar-close');
  if (sidebar && sidebarToggle) {
    var sidebarMq = window.matchMedia ? window.matchMedia('(max-width: 959px)') : null;
    var sidebarOpen = function () { return document.body.classList.contains('sidebar-open'); };

    var setSidebar = function (open, restoreFocus) {
      document.body.classList.toggle('sidebar-open', open);
      sidebar.classList.toggle('open', open);
      sidebarToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      sidebarToggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
      if (sidebarBackdrop) sidebarBackdrop.hidden = !open;
      if (open) {
        if (sidebarClose) sidebarClose.focus();
      } else if (restoreFocus) {
        sidebarToggle.focus();
      }
    };

    sidebarToggle.addEventListener('click', function () {
      if (sidebarMq && !sidebarMq.matches) return;
      setSidebar(!sidebarOpen(), false);
    });
    if (sidebarBackdrop) {
      sidebarBackdrop.addEventListener('click', function () { setSidebar(false, true); });
    }
    if (sidebarClose) {
      sidebarClose.addEventListener('click', function () { setSidebar(false, true); });
    }
    sidebar.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a')) setSidebar(false, false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && sidebarOpen()) setSidebar(false, true);
    });
    var onSidebarMq = function () {
      if (sidebarMq && !sidebarMq.matches && sidebarOpen()) setSidebar(false, false);
    };
    if (sidebarMq) {
      if (sidebarMq.addEventListener) sidebarMq.addEventListener('change', onSidebarMq);
      else if (sidebarMq.addListener) sidebarMq.addListener(onSidebarMq);
    }
  }

  // ---- 도구 페이지 상단 탭 (도구 실행 · 사용 방법 · FAQ · 관련 도구) ----
  // 탭 바는 각 도구 페이지의 <section class="tool-tabs-bar"> 안에 있고, 패널은
  // #panel-run(도구 작업 영역) · #panel-guide · #panel-faq · #panel-related 입니다.
  // 클릭 · 키보드(← → Home End) · URL 해시(#tab=faq)로 전환하며, 숨은 패널 안의
  // 기존 앵커(#sec-ext 등)로 들어오면 해당 탭을 먼저 엽니다.
  var toolTablist = document.querySelector('.tool-tabs[role="tablist"]');
  if (toolTablist) {
    var toolTabs = Array.prototype.slice.call(toolTablist.querySelectorAll('[role="tab"]'));
    var TOOL_TAB_KEYS = ['run', 'guide', 'faq', 'related'];
    var toolTabPanels = toolTabs.map(function (tab) {
      return document.getElementById(tab.getAttribute('aria-controls'));
    });
    var toolTabActive = null;

    var setToolTab = function (key, opts) {
      if (TOOL_TAB_KEYS.indexOf(key) === -1) return;
      toolTabActive = key;
      toolTabs.forEach(function (tab, i) {
        var on = tab.getAttribute('data-tab') === key;
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        tab.setAttribute('tabindex', on ? '0' : '-1');
        if (toolTabPanels[i]) toolTabPanels[i].hidden = !on;
      });
      document.documentElement.dataset.toolTab = key;
      if (opts && opts.updateHash) {
        try {
          var base = window.location.pathname + window.location.search;
          window.history.replaceState(null, '', key === 'run' ? base : (base + '#tab=' + key));
        } catch (e) { /* 기록을 바꿀 수 없는 환경에서도 탭 전환은 그대로 동작합니다. */ }
      }
    };

    var tabKeyFromHash = function () {
      var h = window.location.hash || '';
      if (h.indexOf('#tab=') !== 0) return null;
      var k = '';
      try { k = decodeURIComponent(h.slice(5)).toLowerCase(); } catch (e) { k = h.slice(5).toLowerCase(); }
      return TOOL_TAB_KEYS.indexOf(k) !== -1 ? k : null;
    };

    var tabKeyForElement = function (el) {
      for (var i = 0; i < toolTabPanels.length; i++) {
        var p = toolTabPanels[i];
        if (p && (p === el || p.contains(el))) return toolTabs[i].getAttribute('data-tab');
      }
      return null;
    };

    var applyToolTabHash = function (initial) {
      var h = window.location.hash || '';
      if (!h || h === '#') return false;
      var key = tabKeyFromHash();
      if (key) {
        if (key !== toolTabActive) setToolTab(key, { updateHash: false });
        if (!initial) {
          var bar = document.querySelector('.tool-tabs-bar');
          if (bar && bar.scrollIntoView) bar.scrollIntoView({ block: 'start' });
        }
        return true;
      }
      // 기존 앵커(#sec-faq · #sec-ext 등)가 숨은 패널 안에 있으면 그 탭을 먼저 엽니다.
      var id = '';
      try { id = decodeURIComponent(h.slice(1)); } catch (e) { id = h.slice(1); }
      var el = id ? document.getElementById(id) : null;
      if (!el) return false;
      var elKey = tabKeyForElement(el);
      if (elKey) {
        setToolTab(elKey, { updateHash: false });
        if (initial && el.scrollIntoView) el.scrollIntoView();
      }
      return false;
    };

    toolTabs.forEach(function (tab, idx) {
      tab.addEventListener('click', function () {
        setToolTab(tab.getAttribute('data-tab'), { updateHash: true });
      });
      tab.addEventListener('keydown', function (e) {
        var next = -1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % toolTabs.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + toolTabs.length) % toolTabs.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = toolTabs.length - 1;
        if (next === -1) return;
        e.preventDefault();
        var target = toolTabs[next];
        setToolTab(target.getAttribute('data-tab'), { updateHash: true });
        target.focus();
      });
    });

    window.addEventListener('hashchange', function () { applyToolTabHash(false); });
    setToolTab('run', { updateHash: false });
    applyToolTabHash(true);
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
    'image-enhance': { name: '이미지 선명화 · 화질 보정', color: 'green' },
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

  // ---- PWA: Service Worker 등록 (오프라인 실행) ----
  // 배포 루트(workondevice.com)에서는 /sw.js 로 등록됩니다. (하위 경로 서빙에서도 같은 파일을 찾도록 site.js 위치 기준)
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      try {
        var siteScript = document.querySelector('script[src*="assets/site.js"]');
        var swUrl = siteScript && siteScript.src ? new URL('../sw.js', siteScript.src).href : '/sw.js';
        navigator.serviceWorker.register(swUrl).catch(function () { /* 등록 실패는 조용히 무시합니다. */ });
      } catch (e) { /* ignore */ }
    });
  }

  // ---- PWA: '홈 화면에 앱처럼 설치' 안내 (홈) ----
  // · beforeinstallprompt 지원 브라우저: 원클릭 설치 버튼
  // · iOS Safari 등: 공유 → 홈 화면에 추가 1줄 팁
  var installCard = document.getElementById('install-card');
  var installBtn = document.getElementById('install-btn');
  var installDesc = document.getElementById('install-desc');
  var installClose = document.getElementById('install-close');
  var deferredInstall = null;

  function isStandaloneApp() {
    var mq = window.matchMedia;
    return (mq && (mq('(display-mode: standalone)').matches || mq('(display-mode: fullscreen)').matches || mq('(display-mode: minimal-ui)').matches))
      || window.navigator.standalone === true;
  }

  function installDismissed() {
    try { return window.localStorage.getItem('wod:install-dismissed') === '1'; } catch (e) { return false; }
  }

  function showInstallCard(descText, withButton) {
    if (!installCard || isStandaloneApp() || installDismissed()) return;
    if (descText && installDesc) installDesc.textContent = descText;
    if (installBtn) installBtn.hidden = !withButton;
    installCard.hidden = false;
  }

  if (installCard) {
    if (installClose) {
      installClose.addEventListener('click', function () {
        installCard.hidden = true;
        try { window.localStorage.setItem('wod:install-dismissed', '1'); } catch (e) { /* ignore */ }
      });
    }
    if (installBtn) {
      installBtn.addEventListener('click', function () {
        if (!deferredInstall) return;
        var promptEvent = deferredInstall;
        deferredInstall = null;
        try {
          promptEvent.prompt();
          if (promptEvent.userChoice && promptEvent.userChoice.then) {
            promptEvent.userChoice.then(function (choice) {
              if (choice && choice.outcome === 'accepted') installCard.hidden = true;
            }).catch(function () { /* ignore */ });
          }
        } catch (e) { /* ignore */ }
      });
    }

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredInstall = e;
      showInstallCard('버튼 한 번으로 홈 화면에 앱처럼 설치합니다. 설치 후에는 홈 화면에서 바로 열리고, 미리 저장된 페이지는 오프라인에서도 열립니다. (최초 1회는 온라인 방문 필요)', true);
    });

    window.addEventListener('appinstalled', function () {
      deferredInstall = null;
      installCard.hidden = true;
    });

    var ua = window.navigator.userAgent || '';
    var isIOS = /iPad|iPhone|iPod/.test(ua)
      || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    if (isIOS) {
      // iOS는 beforeinstallprompt가 없으므로 공유 메뉴 안내 한 줄을 보여 줍니다.
      showInstallCard('Safari 공유 버튼 → ‘홈 화면에 추가’를 누르면 앱처럼 설치됩니다.', false);
    }
  }

  // ---- 연도 ----
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  document.documentElement.dataset.siteReady = 'true';
})();

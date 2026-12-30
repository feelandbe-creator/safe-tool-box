// =========================================================================
// WorkOnDevice — Service Worker (PWA 오프라인 실행)
// · 로컬 정적 자산(HTML 19종 · CSS · JS · 로컬 lib · 아이콘 · 가상 샘플)을 설치 시 미리 캐시합니다.
// · HTML 내비게이션은 network-first(최신 버전 우선) → 오프라인이면 캐시로 엽니다.
// · CSS·JS·lib·이미지 등 정적 자산은 cache-first + 백그라운드 갱신(stale-while-revalidate).
// · 애드센스 등 교차 출처(외부) 요청은 절대 가로채거나 캐시하지 않고 네트워크로만 보냅니다.
// =========================================================================
'use strict';

const VERSION = '20261231a';
const CACHE_PREFIX = 'workondevice-static-';
const CACHE_NAME = CACHE_PREFIX + VERSION;

// 캐시 키는 버전 쿼리(?v=...)를 뗀 경로 기준으로 저장합니다.
// (버전이 바뀌면 sw.js 자체가 갱신되어 새 CACHE_NAME으로 다시 미리 캐시합니다.)
const PRECACHE = [
  'about.html',
  'assets/apple-touch-icon.png',
  'assets/favicon.svg',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/site.js',
  'assets/styles.css',
  'contact.html',
  'csv-fix.html',
  'hwp-docx.html',
  'hwpx-markdown.html',
  'image-compress.html',
  'image-convert.html',
  'image-enhance.html',
  'image-mask.html',
  'index.html',
  'js/core.js',
  'js/hwp-docx-engine.js',
  'js/hwp-docx.js',
  'js/csv-fix.js',
  'js/hwpx-converter.js',
  'js/hwpx-markdown.js',
  'js/image-compress.js',
  'js/image-convert.js',
  'js/image-enhance.js',
  'js/image-mask.js',
  'js/pdf-mask.js',
  'js/pdf-merge.js',
  'js/pdf-pageedit.js',
  'js/pdf-split.js',
  'js/pdf-watermark.js',
  'manifest.webmanifest',
  'js/qr-encoder.js',
  'js/qr-generator.js',
  'js/text-clean.js',
  'js/text-diff.js',
  'lib/cmaps/78-EUC-H.bcmap',
  'lib/cmaps/78-EUC-V.bcmap',
  'lib/cmaps/78-H.bcmap',
  'lib/cmaps/78-RKSJ-H.bcmap',
  'lib/cmaps/78-RKSJ-V.bcmap',
  'lib/cmaps/78-V.bcmap',
  'lib/cmaps/78ms-RKSJ-H.bcmap',
  'lib/cmaps/78ms-RKSJ-V.bcmap',
  'lib/cmaps/83pv-RKSJ-H.bcmap',
  'lib/cmaps/90ms-RKSJ-H.bcmap',
  'lib/cmaps/90ms-RKSJ-V.bcmap',
  'lib/cmaps/90msp-RKSJ-H.bcmap',
  'lib/cmaps/90msp-RKSJ-V.bcmap',
  'lib/cmaps/90pv-RKSJ-H.bcmap',
  'lib/cmaps/90pv-RKSJ-V.bcmap',
  'lib/cmaps/Add-H.bcmap',
  'lib/cmaps/Add-RKSJ-H.bcmap',
  'lib/cmaps/Add-RKSJ-V.bcmap',
  'lib/cmaps/Add-V.bcmap',
  'lib/cmaps/Adobe-CNS1-0.bcmap',
  'lib/cmaps/Adobe-CNS1-1.bcmap',
  'lib/cmaps/Adobe-CNS1-2.bcmap',
  'lib/cmaps/Adobe-CNS1-3.bcmap',
  'lib/cmaps/Adobe-CNS1-4.bcmap',
  'lib/cmaps/Adobe-CNS1-5.bcmap',
  'lib/cmaps/Adobe-CNS1-6.bcmap',
  'lib/cmaps/Adobe-CNS1-UCS2.bcmap',
  'lib/cmaps/Adobe-GB1-0.bcmap',
  'lib/cmaps/Adobe-GB1-1.bcmap',
  'lib/cmaps/Adobe-GB1-2.bcmap',
  'lib/cmaps/Adobe-GB1-3.bcmap',
  'lib/cmaps/Adobe-GB1-4.bcmap',
  'lib/cmaps/Adobe-GB1-5.bcmap',
  'lib/cmaps/Adobe-GB1-UCS2.bcmap',
  'lib/cmaps/Adobe-Japan1-0.bcmap',
  'lib/cmaps/Adobe-Japan1-1.bcmap',
  'lib/cmaps/Adobe-Japan1-2.bcmap',
  'lib/cmaps/Adobe-Japan1-3.bcmap',
  'lib/cmaps/Adobe-Japan1-4.bcmap',
  'lib/cmaps/Adobe-Japan1-5.bcmap',
  'lib/cmaps/Adobe-Japan1-6.bcmap',
  'lib/cmaps/Adobe-Japan1-UCS2.bcmap',
  'lib/cmaps/Adobe-Korea1-0.bcmap',
  'lib/cmaps/Adobe-Korea1-1.bcmap',
  'lib/cmaps/Adobe-Korea1-2.bcmap',
  'lib/cmaps/Adobe-Korea1-UCS2.bcmap',
  'lib/cmaps/B5-H.bcmap',
  'lib/cmaps/B5-V.bcmap',
  'lib/cmaps/B5pc-H.bcmap',
  'lib/cmaps/B5pc-V.bcmap',
  'lib/cmaps/CNS-EUC-H.bcmap',
  'lib/cmaps/CNS-EUC-V.bcmap',
  'lib/cmaps/CNS1-H.bcmap',
  'lib/cmaps/CNS1-V.bcmap',
  'lib/cmaps/CNS2-H.bcmap',
  'lib/cmaps/CNS2-V.bcmap',
  'lib/cmaps/ETHK-B5-H.bcmap',
  'lib/cmaps/ETHK-B5-V.bcmap',
  'lib/cmaps/ETen-B5-H.bcmap',
  'lib/cmaps/ETen-B5-V.bcmap',
  'lib/cmaps/ETenms-B5-H.bcmap',
  'lib/cmaps/ETenms-B5-V.bcmap',
  'lib/cmaps/EUC-H.bcmap',
  'lib/cmaps/EUC-V.bcmap',
  'lib/cmaps/Ext-H.bcmap',
  'lib/cmaps/Ext-RKSJ-H.bcmap',
  'lib/cmaps/Ext-RKSJ-V.bcmap',
  'lib/cmaps/Ext-V.bcmap',
  'lib/cmaps/GB-EUC-H.bcmap',
  'lib/cmaps/GB-EUC-V.bcmap',
  'lib/cmaps/GB-H.bcmap',
  'lib/cmaps/GB-V.bcmap',
  'lib/cmaps/GBK-EUC-H.bcmap',
  'lib/cmaps/GBK-EUC-V.bcmap',
  'lib/cmaps/GBK2K-H.bcmap',
  'lib/cmaps/GBK2K-V.bcmap',
  'lib/cmaps/GBKp-EUC-H.bcmap',
  'lib/cmaps/GBKp-EUC-V.bcmap',
  'lib/cmaps/GBT-EUC-H.bcmap',
  'lib/cmaps/GBT-EUC-V.bcmap',
  'lib/cmaps/GBT-H.bcmap',
  'lib/cmaps/GBT-V.bcmap',
  'lib/cmaps/GBTpc-EUC-H.bcmap',
  'lib/cmaps/GBTpc-EUC-V.bcmap',
  'lib/cmaps/GBpc-EUC-H.bcmap',
  'lib/cmaps/GBpc-EUC-V.bcmap',
  'lib/cmaps/H.bcmap',
  'lib/cmaps/HKdla-B5-H.bcmap',
  'lib/cmaps/HKdla-B5-V.bcmap',
  'lib/cmaps/HKdlb-B5-H.bcmap',
  'lib/cmaps/HKdlb-B5-V.bcmap',
  'lib/cmaps/HKgccs-B5-H.bcmap',
  'lib/cmaps/HKgccs-B5-V.bcmap',
  'lib/cmaps/HKm314-B5-H.bcmap',
  'lib/cmaps/HKm314-B5-V.bcmap',
  'lib/cmaps/HKm471-B5-H.bcmap',
  'lib/cmaps/HKm471-B5-V.bcmap',
  'lib/cmaps/HKscs-B5-H.bcmap',
  'lib/cmaps/HKscs-B5-V.bcmap',
  'lib/cmaps/Hankaku.bcmap',
  'lib/cmaps/Hiragana.bcmap',
  'lib/cmaps/KSC-EUC-H.bcmap',
  'lib/cmaps/KSC-EUC-V.bcmap',
  'lib/cmaps/KSC-H.bcmap',
  'lib/cmaps/KSC-Johab-H.bcmap',
  'lib/cmaps/KSC-Johab-V.bcmap',
  'lib/cmaps/KSC-V.bcmap',
  'lib/cmaps/KSCms-UHC-H.bcmap',
  'lib/cmaps/KSCms-UHC-HW-H.bcmap',
  'lib/cmaps/KSCms-UHC-HW-V.bcmap',
  'lib/cmaps/KSCms-UHC-V.bcmap',
  'lib/cmaps/KSCpc-EUC-H.bcmap',
  'lib/cmaps/KSCpc-EUC-V.bcmap',
  'lib/cmaps/Katakana.bcmap',
  'lib/cmaps/LICENSE',
  'lib/cmaps/NWP-H.bcmap',
  'lib/cmaps/NWP-V.bcmap',
  'lib/cmaps/RKSJ-H.bcmap',
  'lib/cmaps/RKSJ-V.bcmap',
  'lib/cmaps/Roman.bcmap',
  'lib/cmaps/UniCNS-UCS2-H.bcmap',
  'lib/cmaps/UniCNS-UCS2-V.bcmap',
  'lib/cmaps/UniCNS-UTF16-H.bcmap',
  'lib/cmaps/UniCNS-UTF16-V.bcmap',
  'lib/cmaps/UniCNS-UTF32-H.bcmap',
  'lib/cmaps/UniCNS-UTF32-V.bcmap',
  'lib/cmaps/UniCNS-UTF8-H.bcmap',
  'lib/cmaps/UniCNS-UTF8-V.bcmap',
  'lib/cmaps/UniGB-UCS2-H.bcmap',
  'lib/cmaps/UniGB-UCS2-V.bcmap',
  'lib/cmaps/UniGB-UTF16-H.bcmap',
  'lib/cmaps/UniGB-UTF16-V.bcmap',
  'lib/cmaps/UniGB-UTF32-H.bcmap',
  'lib/cmaps/UniGB-UTF32-V.bcmap',
  'lib/cmaps/UniGB-UTF8-H.bcmap',
  'lib/cmaps/UniGB-UTF8-V.bcmap',
  'lib/cmaps/UniJIS-UCS2-H.bcmap',
  'lib/cmaps/UniJIS-UCS2-HW-H.bcmap',
  'lib/cmaps/UniJIS-UCS2-HW-V.bcmap',
  'lib/cmaps/UniJIS-UCS2-V.bcmap',
  'lib/cmaps/UniJIS-UTF16-H.bcmap',
  'lib/cmaps/UniJIS-UTF16-V.bcmap',
  'lib/cmaps/UniJIS-UTF32-H.bcmap',
  'lib/cmaps/UniJIS-UTF32-V.bcmap',
  'lib/cmaps/UniJIS-UTF8-H.bcmap',
  'lib/cmaps/UniJIS-UTF8-V.bcmap',
  'lib/cmaps/UniJIS2004-UTF16-H.bcmap',
  'lib/cmaps/UniJIS2004-UTF16-V.bcmap',
  'lib/cmaps/UniJIS2004-UTF32-H.bcmap',
  'lib/cmaps/UniJIS2004-UTF32-V.bcmap',
  'lib/cmaps/UniJIS2004-UTF8-H.bcmap',
  'lib/cmaps/UniJIS2004-UTF8-V.bcmap',
  'lib/cmaps/UniJISPro-UCS2-HW-V.bcmap',
  'lib/cmaps/UniJISPro-UCS2-V.bcmap',
  'lib/cmaps/UniJISPro-UTF8-V.bcmap',
  'lib/cmaps/UniJISX0213-UTF32-H.bcmap',
  'lib/cmaps/UniJISX0213-UTF32-V.bcmap',
  'lib/cmaps/UniJISX02132004-UTF32-H.bcmap',
  'lib/cmaps/UniJISX02132004-UTF32-V.bcmap',
  'lib/cmaps/UniKS-UCS2-H.bcmap',
  'lib/cmaps/UniKS-UCS2-V.bcmap',
  'lib/cmaps/UniKS-UTF16-H.bcmap',
  'lib/cmaps/UniKS-UTF16-V.bcmap',
  'lib/cmaps/UniKS-UTF32-H.bcmap',
  'lib/cmaps/UniKS-UTF32-V.bcmap',
  'lib/cmaps/UniKS-UTF8-H.bcmap',
  'lib/cmaps/UniKS-UTF8-V.bcmap',
  'lib/cmaps/V.bcmap',
  'lib/cmaps/WP-Symbol.bcmap',
  'lib/iccs/CGATS001Compat-v2-micro.icc',
  'lib/iccs/LICENSE',
  'lib/licenses/LiberationSans-SOURCE.md',
  'lib/licenses/pako-LICENSE.txt',
  'lib/licenses/pdf-lib-LICENSE.md',
  'lib/licenses/pdf-lib-standard-fonts-LICENSE.txt',
  'lib/licenses/pdf-lib-upng-LICENSE.txt',
  'lib/licenses/pdfjs-dist-LICENSE.txt',
  'lib/licenses/tslib-LICENSE.txt',
  'lib/pdf-lib.esm.min.js',
  'lib/pdf.min.js',
  'lib/pdf.worker.min.js',
  'lib/standard_fonts/FoxitDingbats.pfb',
  'lib/standard_fonts/FoxitFixed.pfb',
  'lib/standard_fonts/FoxitFixedBold.pfb',
  'lib/standard_fonts/FoxitFixedBoldItalic.pfb',
  'lib/standard_fonts/FoxitFixedItalic.pfb',
  'lib/standard_fonts/FoxitSerif.pfb',
  'lib/standard_fonts/FoxitSerifBold.pfb',
  'lib/standard_fonts/FoxitSerifBoldItalic.pfb',
  'lib/standard_fonts/FoxitSerifItalic.pfb',
  'lib/standard_fonts/FoxitSymbol.pfb',
  'lib/standard_fonts/LICENSE_FOXIT',
  'lib/standard_fonts/LICENSE_LIBERATION',
  'lib/standard_fonts/LiberationSans-Bold.ttf',
  'lib/standard_fonts/LiberationSans-BoldItalic.ttf',
  'lib/standard_fonts/LiberationSans-Italic.ttf',
  'lib/standard_fonts/LiberationSans-Regular.ttf',
  'lib/wasm/LICENSE_JBIG2',
  'lib/wasm/LICENSE_OPENJPEG',
  'lib/wasm/LICENSE_PDFJS_JBIG2',
  'lib/wasm/LICENSE_PDFJS_OPENJPEG',
  'lib/wasm/LICENSE_PDFJS_QCMS',
  'lib/wasm/LICENSE_QCMS',
  'lib/wasm/jbig2.wasm',
  'lib/wasm/jbig2_nowasm_fallback.js',
  'lib/wasm/openjpeg.wasm',
  'lib/wasm/openjpeg_nowasm_fallback.js',
  'lib/wasm/qcms_bg.wasm',
  'pdf-edit.html',
  'pdf-mask.html',
  'pdf-merge.html',
  'pdf-split.html',
  'pdf-watermark.html',
  'privacy.html',
  'qr-generator.html',
  'samples/sample-application.pdf',
  'samples/sample-id-card.png',
  'samples/sample-logo.png',
  'samples/sample-notice.pdf',
  'samples/sample-photo.jpg',
  'samples/sample-scan.jpg',
  'samples/sample.hwp',
  'samples/sample.hwpx',
  'text-clean.html',
  'text-diff.html',
  'third-party-licenses.html',
];

function scopeUrl(path) {
  return new URL(path, self.registration.scope).href;
}

function cacheKeyFor(request) {
  const u = new URL(request.url);
  u.hash = '';
  const scope = new URL(self.registration.scope);
  if (u.pathname === scope.pathname) u.pathname = scope.pathname + 'index.html';
  return u.href;
}

// 20261231a: 정적 자산 캐시 키에 버전 쿼리(?v=)를 그대로 둡니다.
//   이전에는 쿼리를 떼고 경로만으로 캐시를 찾아서, 새 배포 직후 예전 서비스 워커가
//   새 HTML이 요청한 새 버전 스크립트(?v=새 버전)에 예전 캐시의 구버전 스크립트를 돌려줄 수 있었습니다.
//   (예: PDF 마스킹 ‘가림 0곳 저장 잠금’ 이전 스크립트가 계속 실행됨)
//   미리 캐시(PRECACHE)는 버전 쿼리 없는 경로 키로 저장되므로, 현재 버전(VERSION) 요청에만
//   경로 키를 대체로 찾아오프라인을 유지하고 다른 버전 요청은 절대 캐시로 답하지 않습니다.
function plainKeyFor(request) {
  const u = new URL(request.url);
  u.search = '';
  u.hash = '';
  return u.href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE.map((p) => new Request(scopeUrl(p), { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (_) {
    return;
  }

  // 애드센스 등 외부(교차 출처) 광고 스크립트·요청: 캐시하지 않고 네트워크 전용으로 그대로 둡니다.
  if (url.origin !== self.location.origin) return;
  // 이 Service Worker의 범위 밖이거나 sw.js 자체면 가로채지 않습니다.
  if (!url.href.startsWith(self.registration.scope)) return;
  if (url.pathname.endsWith('/sw.js')) return;

  const key = cacheKeyFor(req);

  // HTML 내비게이션: network-first → 실패 시 캐시 (최신 HTML 반영 보장 + 오프라인 동작)
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(key, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.open(CACHE_NAME)
          .then((cache) => cache.match(key))
          .then((hit) => hit || caches.open(CACHE_NAME)
            .then((cache) => cache.match(scopeUrl('index.html')))
            .then((idx) => idx || new Response('오프라인 상태입니다. 한 번 이상 방문한 페이지는 오프라인에서도 열립니다.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            }))))
    );
    return;
  }

  // 정적 자산: cache-first + 백그라운드 갱신 (오프라인이면 fetch 실패를 조용히 무시)
  // · 요청한 버전 쿼리(?v=)가 이 서비스 워커의 VERSION과 다르면(더 새로운 페이지의 자산) 캐시를 쓰지 않고
  //   항상 네트워크에서 받습니다 — 새 배포 직후 첫 방문에서도 구버전 스크립트가 실행되지 않습니다.
  // · 현재 버전 요청(?v=VERSION)은 버전 키 → 없으면 미리 캐시된 경로 키 순서로 찾습니다(오프라인 유지).
  const reqVer = url.searchParams.get('v') || '';
  const staleVersion = !!reqVer && reqVer !== VERSION;
  const plainKey = plainKeyFor(req);

  const networkPromise = fetch(req)
    .then((res) => {
      if (res && res.ok && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(key, copy)).catch(() => {});
      }
      return res;
    })
    .catch(() => null);

  event.waitUntil(networkPromise);

  event.respondWith(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        if (!staleVersion) {
          const hit = await cache.match(key);
          if (hit) return hit;
          if (reqVer) {                       // 현재 버전 요청 → 미리 캐시된 경로 키로 대체(오프라인 유지)
            const plain = await cache.match(plainKey);
            if (plain) return plain;
          }
        }
        const net = await networkPromise;
        if (net) return net;
        const fallback = await cache.match(key);
        if (fallback) return fallback;
        const plainFallback = staleVersion ? null : await cache.match(plainKey);
        return plainFallback || new Response('', { status: 504, statusText: 'Offline' });
      })
  );
});

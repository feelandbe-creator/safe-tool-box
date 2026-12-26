# WorkOnDevice (workondevice.com)

**파일을 서버로 보내지 않고** 브라우저 안에서만 처리하는 한국형 웹 유틸리티 모음입니다.
정적 HTML/CSS/JS만으로 동작하므로 GitHub Pages · Cloudflare Pages에 폴더째 올리면 바로 배포됩니다.

- 사이트: https://workondevice.com (GitHub Pages · Cloudflare Proxy · SSL/TLS Full)
- 운영: WorkOnDevice · 문의: j2doc@naver.com (`contact.html`)
- 모든 도구: **100% 브라우저 내 처리 · 서버 전송 없음** · 폰트·라이브러리는 모두 로컬 번들(외부 CDN 없음)
- 광고: Google AdSense(게시자 ID `ca-pub-3366259214113977`) — 모든 HTML `<head>`에 `google-adsense-account` 메타태그와 `adsbygoogle.js` 스크립트, 루트에 `ads.txt`
- 상대 경로(`./assets/...`, `./lib/...`, `./js/...`)만 사용 → `https://<user>.github.io/<repo>/` 하위 경로에서도 그대로 동작
- 정적 자산 캐시 버스팅: 20개 HTML(19개+`404.html`)은 `assets/styles.css` 전문을 `<style id="wod-styles">` 안에 **인라인**합니다(초기 render-blocking CSS 요청을 없애 첫 레이아웃이 완성된 상태로 그려져 CLS 0). `assets/styles.css`는 원본 파일로 남고, CSS를 고치면 각 HTML의 인라인 블록도 함께 갱신합니다. `assets/site.js?v=…` · `assets/favicon.svg?v=…` · 도구 모듈 `js/*.js?v=…`와 모듈 내부 `./core.js?v=…`에는 버전 쿼리(`20261226f`)를 붙입니다. JS를 고칠 때는 19개 HTML과 `js/*.js`의 `?v=` 값을 함께 올리세요.
- **PWA (모바일 앱처럼 설치 · 오프라인 실행)**: 루트 `manifest.webmanifest`(`name`/`short_name` WorkOnDevice · `start_url: "/"` · `display: standalone` · `background_color #0f172a` · `theme_color #2563eb` · `assets/favicon.svg`(1안 벡터) + `assets/icon-192.png` · `assets/icon-512.png`(maskable 포함)) · `assets/apple-touch-icon.png`(180×180) · 루트 `sw.js`(버전 `20261226f`, HTML 19종·CSS·JS·로컬 `lib/`(pdf-lib·PDF.js·cmaps·standard_fonts·wasm·iccs)·아이콘·오프라인 HWPX 샘플(`samples/sample.hwpx`)까지 261개 파일 설치 시 미리 캐시 · HTML은 network-first, 정적 자산은 cache-first+SWR · **교차 출처 애드센스 요청은 캐시하지 않음**) · 19개 HTML `<head>`에 `manifest`·`apple-mobile-web-app-capable`·`apple-touch-icon` · `assets/site.js`에서 Service Worker 등록(실패 시 조용히 무시) 및 홈 `#install-card` 설치 안내(`beforeinstallprompt` 원클릭 버튼 / iOS Safari 공유→홈 화면에 추가 1줄 팁 · `wod:install-dismissed` 기억)
- 크롬 확장프로그램 연결: 홈 `#extensions` 섹션에 **로컬 PDF 안심 편집기**·**FocusNote** 설치 카드 2종, PDF 도구 5종 페이지(`pdf-merge` · `pdf-mask` · `pdf-watermark` · `pdf-split` · `pdf-edit`) FAQ 아래·연관 도구 위에 **로컬 PDF 안심 편집기** 설치 배너(`#sec-ext`)가 있습니다. 스토어 링크는 새 창(`target="_blank" rel="noopener noreferrer"`).
  - 로컬 PDF 안심 편집기: `https://chromewebstore.google.com/detail/kaikoiladanepcandklcjhcnljcekdnf`
  - FocusNote (포커스 노트): `https://chromewebstore.google.com/detail/flehcglpifemjioldhfknmldadenkigb`

- **좌측 사이드 메뉴(19개 페이지 공통)**: 데스크톱(`>= 960px`)에서는 헤더 아래 고정 폭 `256px` 좌측 사이드바(`#site-sidebar`)가 항상 보여 스크롤 없이 `홈 · 전체 도구` 바로 아래 `이 사이트의 장점`(아이콘 없는 텍스트 메뉴), 3개 분류(`PDF 도구` — PDF 병합·개인정보 영구 마스킹·제출용 한글 워터마크·페이지 분할 · 추출 / `문서 변환 · 편집` — PDF 페이지 편집·HWPX → Markdown 변환기·HWP·HWPX → DOCX 변환·엑셀 한글 깨짐 CSV 복구 / `이미지 · 텍스트 도구` — 이미지 개인정보 가리기·용량 줄이기 · 크기 조절·포맷 변환기·선명화 · 화질 보정·글자수 세기 · 텍스트 정리·텍스트 · JSON 비교·정리·QR 코드 생성기; 홈 카드 분류·홈 가이드 태그·각 페이지 브레드크럼·관련 도구 분류와 글자까지 동일, 분류 머리글은 하위 도구 링크 `13.5px`·굵기 `600`보다 큰 `15px`·굵기 `800` 글씨에 통일된 무채색 둥근 배경 바 — 라이트 `#f1f5f9`, 다크 `#1e293b` — 로 구분하고 색 점은 쓰지 않음) 도구 15종, 하단 `크롬 확장프로그램`·`문의`·`개인정보처리방침`으로 바로 이동합니다(`이 사이트의 장점`은 하단에 중복하지 않음). 현재 페이지 링크에 `aria-current="page"` 활성 강조(배경·글자색·굵기). 모바일(`< 960px`)에서는 본문 전체 폭을 유지하도록 왼쪽 드로어로 전환되며 헤더의 `☰` 버튼(`#nav-toggle`)으로 열고 백드롭 클릭·`✕`·`Esc`·링크 이동으로 닫힙니다(포커스 복귀·본문 스크롤 잠금). 라이트/다크 테마 대비 WCAG 4.5 이상, 본문 분기점은 사이드바 폭만큼 보정(`1336px`·`1236px`·`1076px`).
- **상단 고정 헤더 슬로건(19개 페이지 공통)**: `.site-header`의 `WorkOnDevice` 로고 바로 우측(테마 스위치 왼쪽)에 `설치·가입·업로드 없이, 내 기기 안에서 바로`를 `13px`·중간 회색(`#64748b`, 다크 `#94a3b8`)·세로 구분선(1px)으로 은은하게 배치한 `<span class="header-slogan">`(링크 아님·헤더 링크는 홈 로고 1개 유지·헤더 높이 67px 유지). `760px` 이하에서는 `display: none`으로 숨겨 모바일에서 로고·`시스템|라이트|다크` 스위치·`☰` 버튼이 겹치지 않습니다.
- **초슬림 2줄 푸터·바닥 밀착(19개 페이지 공통)**: 기존 4열 사이트맵(푸터 높이 226px)을 제거하고 1440px 기준 높이 **77px의 2줄 푸터**로 축소했습니다. **1줄** `.f-top`은 좌측 `WorkOnDevice` 로고/타이틀 + 한 줄 소개(`파일을 서버로 보내지 않고 브라우저 안에서만 처리하는 웹 도구 모음`) / 우측 필수 링크 5개(`도구별 사용법 · FAQ` → `index.html#guide` · `이 사이트의 장점` → `about.html` · `크롬 확장프로그램` → `index.html#extensions` · `문의` → `contact.html` · `개인정보처리방침` → `privacy.html`) 가로 나열. **2줄** `.site-footer-bottom`은 `© 2026 WorkOnDevice · 운영자 박정준 · 문의 j2doc@naver.com` 하나만 두고 우측 끝에 정렬합니다(12-22: 우측 문구 삭제, 1줄 로고·링크와 위아래 겹침 없음). 720px 이하에서는 로고+소개 → 링크(2줄) → 저작권 바 순으로 3줄 형태로 자연히 접힙니다(가로 넘침 0).
- **푸터 최하단 밀착(아래 빈 공간 0px)**: `body { display: flex; flex-direction: column; min-height: 100vh; min-height: 100dvh; }` + `.site-header { flex: none; }` + `main { flex: 1 0 auto; }` + `.site-footer { flex: none; margin-top: 24px; }` 구조로, 도구 실행 화면처럼 내용이 짧은 페이지에서도 검은 푸터 하단이 항상 뷰포트 바닥 이상(`footer.bottom >= window.innerHeight`)에 위치합니다(1440×1100 기준 `gapBelowFooter = 0px`, 본문을 완전히 비운 짧은 페이지 시뮬레이션에서도 0px).
- **도구 페이지 상단 탭(도구 15종 공통)**: 도구 페이지 제목·배지 바로 아래에 탭 바(`role="tablist"` — `도구 실행` · `사용 방법` · `FAQ` · `관련 도구`)를 두어, 처음에는 핵심 도구 작업 영역(`#panel-run`)만 보여 주어 긴 세로 스크롤 없이 바로 도구를 쓸 수 있습니다. `사용 방법` 탭은 사용 방법·이런 때 유용합니다·알아두면 좋은 점, `FAQ` 탭은 자주 묻는 질문, `관련 도구` 탭은 확장프로그램 배너(`#sec-ext`, PDF 도구 5종)와 함께 쓰면 좋은 도구를 보여 줍니다. 모든 패널은 DOM에 그대로 남기고 `hidden`으로만 전환해 검색·AdSense가 전체 내용을 볼 수 있습니다. 클릭·키보드(← → ↑ ↓ Home End)로 전환하고 `#tab=faq` 같은 URL 해시를 지원하며, 숨은 패널 안의 기존 앵커(`#sec-ext` 등)로 들어오면 해당 탭을 자동으로 엽니다. 라이트/다크 WCAG 대비 4.5 이상, 390px에서는 4개 탭이 한 줄에 수납됩니다(더 좁으면 가로 스크롤 컨테이너).
- **도구 드롭존(점선 박스) 크기 통일**: 모든 도구(12종)의 파일 선택 점선 박스는 `.dropzone` 하나의 스타일(`padding: 32px 24px 28px` · `min-height: 245px` · 2px dashed · 62×62 아이콘 · 제목·안내·버튼 세로 중앙)을 씁니다. PDF 도구 5종(`pdf-merge`·`pdf-mask`·`pdf-watermark`·`pdf-split`·`pdf-edit`)의 작은 가로형 `.dropzone.compact` 변형은 제거해 PDF 병합과 점선 박스 위치·크기·버튼(`PDF 선택`)·진청색 푸터 위치가 1440px에서 동일합니다(박스 1032×245px, 푸터 y=672px). 도구 제목 아래 리드 문단 `.tool-lead`는 최소 2줄 높이(`min-height: 3.3em`)를 확보해 제목 길이가 달라도 탭 바·드롭존·푸터 위치가 같습니다.
- **손가락 터치 최적화**: PDF 마스킹·이미지 가리기 캔버스는 Pointer Events + `touch-action: none`으로 손가락 드래그 영역 지정(스크롤과 겹치지 않음). PDF 병합·PDF 페이지 편집의 순서 변경은 데스크톱 HTML5 드래그 외에 손잡이(`⋮⋮`) Pointer Events 드래그(`core.js` `bindPointerReorder`)를 추가해 390px 모바일에서도 손가락으로 순서를 바꿀 수 있습니다.

## 포함된 도구 (15종)

| 분류 | 페이지 | 내용 |
|---|---|---|
| PDF 도구 | `pdf-merge.html` | PDF · JPG · PNG · WebP 병합 (순서 변경) |
| PDF 도구 | `pdf-mask.html` | PDF 개인정보 영구 마스킹 (검은 박스/모자이크 → 고해상도 이미지 평탄화, 텍스트 레이어 제거) |
| PDF 도구 | `pdf-watermark.html` | PDF 제출용 한글 대각선 워터마크 (대각선 1줄 / 2×3 반복, 투명도 조절) |
| PDF 도구 | `pdf-split.html` | PDF 페이지 분할 · 추출 (페이지 범위 입력·썸네일 선택 → 한 파일 추출 / 범위마다 / 한 장씩 분할) |
| 문서 변환 · 편집 | `pdf-edit.html` | PDF 페이지 순서 변경 · 90° 회전 · 삭제 |
| 문서 변환 · 편집 | `hwpx-markdown.html` | HWPX(한글) → Markdown 변환 (제목·굵은 글씨·표·목록·각주 유지, 복사 · .md 다운로드) |
| 문서 변환 · 편집 | `hwp-docx.html` | HWP·HWPX → DOCX 변환 (한글 HWPX·구형 HWP 5.0 → 워드 호환 OOXML, 본문·제목·표 병합 셀·이미지, 누락·단순화 항목 건수·사유 요약 카드, 한컴·MS 비공식 독립 도구) |
| 문서 변환 · 편집 | `csv-fix.html` | 엑셀 한글 깨짐 CSV 복구 (인코딩 자동 감지 → UTF-8 BOM CSV) |
| 이미지 · 텍스트 도구 | `image-mask.html` | 신분증·계약서·사진 개인정보 가리기 (검은 박스·모자이크·블러, EXIF 자동 제거) |
| 이미지 · 텍스트 도구 | `image-compress.html` | 이미지 용량 줄이기 · 크기 조절 (JPG·PNG·WebP, EXIF 제거 옵션) |
| 이미지 · 텍스트 도구 | `image-convert.html` | 이미지 포맷 변환기 (WebP ↔ PNG ↔ JPG, 품질·배경색, 일괄 변환·다운로드) |
| 이미지 · 텍스트 도구 | `image-enhance.html` | 이미지 선명화 · 화질 보정 (문서·스캔 보정·사진 선명화·2배 확대 보정·직접 조절, 전후 비교, EXIF 자동 제거, 온디바이스 방식 한계 명시) |
| 이미지 · 텍스트 도구 | `text-clean.html` | 글자수 세기 · 공백·줄바꿈·특수문자 정리 |
| 이미지 · 텍스트 도구 | `text-diff.html` | 텍스트 · JSON 줄 단위 비교(Diff) & 정리 (추가/삭제 하이라이트, JSON 검증·키 정렬) |
| 이미지 · 텍스트 도구 | `qr-generator.html` | QR 코드 생성기 (URL · 텍스트 · Wi-Fi, 크기·여백·색상, PNG · SVG 다운로드, 순수 JS 인코더) |

그 외 페이지: `index.html`(랜딩·도구 카드·도구 빠른 검색·도구별 사용법/FAQ 요약), `about.html`(소개·보안 원리), `contact.html`(문의),
`privacy.html`(개인정보처리방침), `robots.txt`, `sitemap.xml`, `ads.txt`(Google AdSense), `CNAME`(`workondevice.com`).

## 폴더 구조

```
safe-tool-box/
├─ index.html / about.html / contact.html / privacy.html
├─ pdf-merge.html · pdf-mask.html · pdf-watermark.html · pdf-split.html · pdf-edit.html
├─ hwpx-markdown.html · hwp-docx.html · csv-fix.html
├─ image-mask.html · image-compress.html · image-convert.html · image-enhance.html · text-clean.html · text-diff.html · qr-generator.html
├─ robots.txt · sitemap.xml · ads.txt · CNAME · .nojekyll
├─ assets/        styles.css · site.js (화면 테마 3단 전환·좌측 사이드 메뉴 드로어·도구 상단 탭·FAQ 아코디언·홈 도구 검색) · favicon.svg
├─ js/            core.js(공통) · pdf-*.js · image-*.js · csv-fix.js · text-clean.js
│                 text-diff.js · qr-generator.js · qr-encoder.js(자체 QR 인코더)
│                 hwpx-markdown.js(진입점) · hwpx-converter.js(원본 변환 로직, 무수정)
│                 hwp-docx.js(진입점) · hwp-docx-engine.js(HWPX·HWP 5.0 → DOCX 자체 구현 엔진)
├─ lib/           pdf-lib.esm.min.js (MIT) · pdf.min.js / pdf.worker.min.js (PDF.js, Apache-2.0)
│                 cmaps/ · standard_fonts/ · wasm/ · iccs/ · licenses/
├─ samples/       sample.hwpx · sample.hwp(구형 HWP 5.0 샘플) · sample-application.pdf · sample-notice.pdf · sample-id-card.png · sample-photo.jpg · sample-scan.jpg · sample-logo.png (도구 체험용 가상 샘플)
├─ test/          verify.py (Playwright 검증) · make_fixtures.py · samples/ · output/
├─ preview-home.png · preview-home-tools.png · preview-home-search.png · preview-home-extensions.png · preview-tool-pdf-merge.png · preview-tools.png
├─ preview-home-dark.png · preview-home-extensions-dark.png · preview-tool-dark.png (다크 모드 스크린샷)
├─ preview-sidebar-desktop.png · preview-sidebar-desktop-dark.png · preview-sidebar-about.png · preview-sidebar-mobile-open.png (좌측 사이드 메뉴 스크린샷)
├─ preview-about-desktop.png · preview-footer-desktop.png · preview-slim-footer-desktop.png · preview-slim-footer-tool.png (about 문구·초슬림 2줄 푸터 스크린샷)
├─ preview-tool-tabs-desktop.png · preview-tool-tabs-guide.png · preview-tool-tabs-dark.png · preview-tool-tabs-mobile.png (도구 상단 탭 스크린샷)
├─ preview-mobile-search-fixed.png (390px 홈 검색 '마스킹' 입력 상태 — 검색바 넘침 수정 후)
└─ README.md
```

> `lib/*.mjs`는 GitHub Pages의 MIME 타입 이슈를 피하기 위해 `.js` 확장자로 두었습니다(내용 동일).
> `.nojekyll`은 GitHub Pages의 Jekyll 처리를 건너뛰어 파일을 그대로 배포하기 위한 빈 파일입니다.

## 배포 방법

### GitHub Pages (프로젝트 페이지)

1. 이 폴더(`projects/safe-tool-box/`)의 내용을 저장소 루트(예: `safe-tool-box` 저장소 또는 `docs/` 폴더)에 올립니다.
2. 저장소 **Settings → Pages**에서 배포 브랜치/폴더를 선택합니다.
3. `https://<user>.github.io/<repo>/` 로 접속해 동작을 확인합니다.

### Cloudflare Pages

- 빌드 명령 없음, **출력 디렉터리**를 이 폴더로 지정해 업로드하면 끝입니다.

### 배포 전에 바꿀 것 (도메인 확정 시)

`sitemap.xml`과 `robots.txt`의 `https://workondevice.com` 부분과 `CNAME` 파일 내용을
연결한 개인 도메인으로 바꿔 주세요. (HTML 내부 링크는 모두 상대 경로라 수정 불필요)

### 애드센스 메모

- `about.html`, `privacy.html`, 각 도구 페이지의 사용법·활용·알아두기·FAQ(구조화 데이터 `FAQPage` 포함)가 모두 들어 있습니다.
- Google AdSense 게시자 ID `ca-pub-3366259214113977`: 모든 HTML `<head>`에 `google-adsense-account` 메타태그 + `adsbygoogle.js` 스크립트가 있고, 루트 `ads.txt`에 `google.com, pub-3366259214113977, DIRECT, f08c47fec0942fa0`가 있습니다.
- `privacy.html` 3~4항에 Google AdSense 쿠키 고지가 반영되어 있습니다.
- 광고 스크립트가 있어도 도구의 파일 처리 로직은 서버 통신을 하지 않습니다.

## 검증 방법

```bash
LD_LIBRARY_PATH=/workspace/.build-tools/sysroot/usr/lib/x86_64-linux-gnu \
PLAYWRIGHT_BROWSERS_PATH=/workspace/.build-tools/pw \
PYTHONPATH=/workspace/.build-tools/pylib \
python3 projects/safe-tool-box/test/verify.py
```

- `projects/` 폴더를 루트로 로컬 HTTP 서버를 띄워 **`/safe-tool-box/` 하위 경로**로 서빙합니다.
- 19개 페이지(홈·소개·문의·개인정보처리방침 + 도구 15종) HTTP 200 · 콘솔 에러 0 · 외부 요청 0(Google AdSense 광고 스크립트 도메인 제외) · 390px 반응형 확인
- 15개 도구 실제 동작(PDF · 이미지 · CSV · 텍스트 · HWPX→Markdown · HWP·HWPX→DOCX · QR 생성/디코딩) 및 결과물 검사
- 홈 도구 빠른 검색(키워드 필터링·빈 결과·인기 검색어 칩·Esc) · 15종 FAQ 3개 이상 · 관련 도구 링크 · 19개 페이지 390px 반응형
- 화면 테마(3단 슬라이드 세그먼트): 19개 페이지 헤더 오른쪽 끝에 이모지 없는 `시스템 | 라이트 | 다크` 알약 트랙 + 컬러 슬라이더(`.theme-switch-thumb`, `transition: transform`) · `role="radiogroup"`/`role="radio"`/`aria-checked` · 키보드 좌우 화살표·Home/End · `localStorage['wod:theme']`(`system`/`light`/`dark`, 기본 `system`) 유지 · `시스템`은 OS `prefers-color-scheme` 실시간 추적, 라이트/다크는 고정 · 18개 페이지 `:root[data-theme="dark"]` 토큰(배경 `#0f172a` · 카드 `#1e293b`) · 선택/비선택 글자 대비(WCAG 4.5 이상) · 본문·카드·FAQ·입력창·드롭존 대비 검사 · 390px 모바일 한 줄 헤더(스위치·메뉴 버튼 겹침 없음)·가로 스크롤 0 · 콘솔 에러 0
- 좌측 사이드 메뉴: 19개 페이지 데스크톱(1440px) 고정 좌측 표시·폭 240~260px·헤더 아래~화면 끝·본문 겹침 없음·상단 주요 메뉴 `홈 · 전체 도구` 바로 아래 `이 사이트의 장점`(아이콘 없음·`PDF 도구` 분류보다 위·기하 위치 검증·하단 `.side-foot` 중복 없음) + 도구 15종(3개 분류 = 홈 카드 분류·홈 가이드·브레드크럼과 동일) + 하단 안내 3개(`크롬 확장프로그램`·`문의`·`개인정보처리방침`)·대분류 머리글 3개(`PDF 도구`·`문서 변환 · 편집`·`이미지 · 텍스트 도구` · 하위 링크보다 큰 15px·굵기 800 · 색 점 0 · `::before` 없음 · 통일된 무채색 둥근 배경 바·활성 파랑과 구분 · 1440×900 스크롤 없이 수납) · 현재 페이지 링크 1개 활성(`aria-current`)·`about.html`에서 `이 사이트의 장점` 활성 강조·라이트/다크 대비(WCAG 4.5 이상) · 링크 클릭 이동 · 경계 960/959px · 390px 드로어 `☰` 열기·`✕`/`Esc`/백드롭/링크 이동 닫기·포커스 복귀·스크롤 잠금·본문 전체 폭·가로 스크롤 0
- 도구 상단 탭: 15개 도구 페이지 `role="tablist"` 탭 4개(`도구 실행`·`사용 방법`·`FAQ`·`관련 도구`) · 초기에는 `도구 실행`만 활성/표시(가이드·FAQ·관련 패널 `hidden`, 내용은 DOM 유지) · 초기 문서 높이 1400px 이하(전체 펼침 대비 800px+ 감소) · 탭 클릭 전환·`aria-selected`/`tabindex`/`#tab=…` 해시 · 키보드 ← → Home End 순환 · `#tab=faq` 해시 진입·`#sec-ext` 기존 앵커 자동 탭 열기·`hashchange`·일반 앵커(`#main`) 호환 · 14개 페이지 다크 모드 탭 대비(4.5+) · 390px 4개 탭 한 줄 수납·손가락 탭 전환·가로 스크롤 0 · 콘솔 에러 0
- 도구 드롭존 통일: 15개 도구 페이지 중 드롭존이 있는 11종(`pdf-*` 5종·`image-*` 4종·`csv-fix`·`hwpx-markdown`·`hwp-docx`)의 `.dropzone` 1440px 위치·크기(1032×245px)·패딩(32px 24px 28px)·`min-height: 245px`·icon 62×62·버튼 높이 40px 동일(PDF 5종은 리드 문단·탭 바·푸터 y=672px까지 동일), `.dropzone.compact` 규칙 제거 · PDF 5종 파일 로드 후 작업 영역 열림·드롭존 숨김(높이 0)·푸터가 작업 영역 아래에 겹침 없이 배치 · 콘솔 에러 0
- 초슬림 2줄 푸터·헤더 슬로건·바닥 밀착(12-22): 19개 페이지 모두 `.f-top` 1줄(WorkOnDevice+한 줄 소개+필수 링크 5개·우측 정렬) + `.site-footer-bottom` 2줄(저작권 바) · 기존 `.f-grid` 4열 사이트맵 0 · 1440px에서 1줄 나란히(링크 1행)·높이 75~85px(실측 77px)·패딩 12/9px·저작권 바 ≤30px · 390px에서 소개 2줄·링크 2줄 접힘·높이 ≤170px·가로 넘침 0 · 18개 페이지 1440×1100·390×844에서 페이지 끝까지 스크롤 시 `footer.bottom ≥ innerHeight`·아래 빈 공간 0px · 본문을 비운 짧은 페이지 시뮬레이션에서도 `footer.bottom == innerHeight`(body flex column·main flex-grow 1) · 헤더 슬로건 18개 페이지 로고 우측~테마 스위치 왼쪽 13px `#64748b`·세로 구분선·링크 아님·헤더 67px 유지, 다크 `#94a3b8` 대비 4.5+, 760px 이하 `display: none`, 761px 이상 겹침·넘침 0 · `about.html` h1 `오로지 당신의 디바이스 안에서만 작업합니다.`·브레드크럼·목차·`<title>` `이 사이트의 장점` · 스크린샷 `preview-about-desktop.png`·`preview-footer-desktop.png`·`preview-slim-footer-desktop.png`·`preview-slim-footer-tool.png`
- 문구 통일·푸터 저작권 우측 정렬(12-22): 19개 HTML·`js/*.js`·`manifest.webmanifest`에서 0건 표기를 `서버 전송 없음`으로 일괄 변경(잔여 0건) · `.site-footer-bottom` 우측 문구 삭제하고 저작권 1개만 우측 끝 정렬(링크 우측과 같은 선, 1줄 로고·링크와 위아래 겹침 0) · 390px에서도 한 줄 우측 정렬 · 캐시 버스팅 갱신(현재 `20261225b`) · `preview-slim-footer-desktop.png`·`preview-slim-footer-tool.png` 갱신
- 캐시 버스팅·CLS: 20개 페이지 `<style id="wod-styles">` 인라인 CSS(assets/styles.css와 동일·외부 styles.css 링크 0) · `site.js`·파비콘·도구 모듈·`core.js` 임포트의 `?v=20261226f` · 인라인 테마 초기화 스크립트(`data-theme`·`data-theme-choice`)·`#theme-switch` 포함 재확인 · CLS(PerformanceObserver layout-shift) 0.01 이하
- PWA: `manifest.webmanifest`(name·short_name·start_url·display·색상·아이콘) HTTP 200 · 아이콘 192/512/180 PNG 크기 · 19개 HTML `<head>`의 manifest·apple-mobile-web-app-capable·apple-touch-icon · `sw.js` VERSION/미리 캐시 261종(가상 샘플 8종 포함)/누락 0/외부 URL 0 · Service Worker 등록·제어(controller)·캐시 `workondevice-static-20261226f`·외부(애드센스) 캐시 0 · 설치 안내 카드(beforeinstallprompt 원클릭 버튼·닫기 저장·iOS Safari 공유 팁) · **오프라인 모드에서 14종 도구 페이지 열림 + 14종 기능 실행**(PDF 병합 다운로드·마스킹/워터마크/분할/편집 렌더·HWPX·이미지·CSV·텍스트·Diff·QR)
- 모바일 390px 손가락 터치 드래그(CDP `dispatchTouchEvent`, pointerType=touch): PDF 마스킹·이미지 가리기 영역 그리기(위치 오차 ≤ 6px·스크롤 0), PDF 병합·PDF 편집 손잡이 드래그 순서 변경(스크롤 0) · `touch-action: none`
- 크롬 확장프로그램: 홈 `#extensions` 카드 2종(제목·설명·스토어 URL 2개·새 창 링크), PDF 도구 5종 페이지 배너(`#sec-ext`, 문구·스토어 URL·FAQ 아래·연관 도구 위 위치, 비PDF 도구에는 미배치), 라이트/다크 카드·배너 대비(WCAG), 390px 카드 1열·배너 버튼 전체 폭·가로 스크롤 0
- 이미지 선명화 · 화질 보정: 프리셋 4종(문서·스캔 보정·사진 선명화·2배 확대 보정·직접 조절) 실제 픽셀 처리(레벨 보정으로 배경 밝아짐·대비/선명도 상승·2배 확대 800×600) · 슬라이더 실시간 재계산 · 전후 비교 보기(나란히·원본·보정 후) · PNG/JPG/WebP 저장·파일명 `_보정` · 결과 카드 · 한계 안내 문구를 도구 실행 패널 1회 + FAQ 1회로 정리(알아두면 좋은 점 중복 제거 · JSON-LD FAQ 문장 화면과 100% 일치) · 다크 모드 · 390px 모바일 레이아웃 · `preview-image-enhance-desktop.png` · `preview-image-enhance-mobile.png` 저장
- `preview-home.png`, `preview-workondevice-home.png`, `preview-home-tools.png`, `preview-home-search.png`, `preview-home-extensions.png`, `preview-tool-pdf-merge.png`, `preview-tools.png`, `preview-home-dark.png`, `preview-home-extensions-dark.png`, `preview-tool-dark.png`, `preview-pc-home-install-banner.png`, `preview-pc-home-no-install-banner.png`, `preview-mobile-pwa-install.png`, `preview-mobile-pwa-install-ios.png`, `preview-mobile-touch-pdf-mask.png`, `preview-footer-desktop.png`, `preview-slim-footer-desktop.png`, `preview-slim-footer-tool.png`, `preview-about-desktop.png`, `preview-sidebar-desktop.png`, `preview-sidebar-desktop-dark.png`, `preview-sidebar-about.png`, `preview-sidebar-mobile-open.png`, `preview-tool-tabs-desktop.png`, `preview-tool-tabs-guide.png`, `preview-tool-tabs-dark.png`, `preview-tool-tabs-mobile.png`, `preview-mobile-search-fixed.png` 스크린샷 갱신, `test/output/verify_report.json` 리포트 저장
- ChatGPT 점검 반영(12-24a): `text-diff` 무손실 JSON 파서(숫자 원문 토큰 보존 → `{"id":9007199254740992}` vs `{"id":9007199254740993}` 오판 수정·정밀도 안내) · PDF 마스킹 기본값 검은 박스(불투명 단색)·모자이크 시각적 가림 고지·저장 버튼 근처 이미지 평탄화(검색·복사·접근성·용량) 안내·원본 메타데이터 미복사 · `privacy.html` 재작성(파일·텍스트 / localStorage / GitHub Pages·Cloudflare / Cloudflare Web Analytics / Google AdSense 쿠키 / 이메일 문의 보관·삭제 분리, 시행일 2026-12-24) · 과장 문구 정정(`용량 제한 없음`→기기·브라우저 메모리 한계 명시, `모든 기능 오프라인`→사전 캐시 범위·최초 1회 온라인, `CSV 1초 변환` 삭제, BOM은 더블클릭 호환성 설명으로) · 가상 샘플 버튼 9개 도구(PDF 5·이미지 4) · 저장 전 확대 미리보기 모달(이미지·PDF 페이지 넘김·확대/축소·ZIP) · 다중 결과 ZIP(무압축 STORE 자체 구현, pdf-split·image-convert) · 처리 중 취소 버튼·오류 안내 보강 · 이미지 목표 용량(KB) 입력(image-compress·image-enhance) · 도구별 사례 보강(마스킹 전후 확인·CSV 복구 가능/불가·HWPX 표/각주 예시·아이폰 파일 선택/저장 위치) · `about.html`·`CREDITS_AND_RIGHTS.md` 배포 파일·버전 1:1 대조(pdf-lib 1.17.1·PDF.js 6.5.438) · 이미지 가리기 기본값 검은 박스 · 광고 구분 고지·AdSense 스크립트 유지 · 캐시 버스팅 `20261225b` · sitemap lastmod 2026-12-24
- 라이선스·출처 고지 보완(12-24b): `lib/licenses/`에 pdf-lib 1.17.1 번들 하위 의존성 4종의 공식 라이선스 원문 추가 — `pako-LICENSE.txt`(pako 1.0.11, **(MIT AND Zlib)** — 일반 코드 MIT © 2014–2017 Vitaly Puzrin·Andrei Tuputcyn, `/lib/zlib` zlib 1.2.8 포팅 코드 Zlib © 1995–2013 Jean-loup Gailly·Mark Adler·© 2014–2017 Vitaly Puzrin·Andrey Tupitsin) · `pdf-lib-upng-LICENSE.txt`(@pdf-lib/upng 1.0.1, MIT, © 2017 Photopea) · `pdf-lib-standard-fonts-LICENSE.txt`(@pdf-lib/standard-fonts 1.0.0, MIT, © 2018 Andrew Dillon) · `tslib-LICENSE.txt`(tslib 1.11.1, Apache-2.0, © Microsoft Corporation) · `LiberationSans-SOURCE.md`(Liberation Sans 1.07.4, GPL v2 + 글꼴 예외, © 2007 Red Hat, Inc., 원본 소스 `liberation-fonts-1.07.4.tar.gz` SHA-256 `ad98b749…`·업스트림 저장소·PDF.js 6.5.438 배포본 경로, 문서 삽입 예외와 글꼴 재배포 구분) · `sw.js` PRECACHE 257종(라이선스 5종 추가)·VERSION `20261225b` · `CREDITS_AND_RIGHTS.md`·`about.html`·README에서 pako `MIT` 단독 표기를 `(MIT AND Zlib)`으로 정정하고 원저작자·Zlib 조건 반영, Liberation Sans 버전·원본 소스 경로 명시, **사운드(오디오) 사용 안 함** 명시 · 캐시 버스팅 `20261225b`(18개 HTML·14개 도구 모듈·`sw.js`) · `test/verify.py`에 라이선스 파일 5종·pako `(MIT AND Zlib)`·Liberation 1.07.4 소스 경로·사운드 미사용 정적 검증 추가
- 최근 사용한 도구 섹션 삭제(12-25a): 홈의 ‘최근 사용한 도구’ 박스(`#recent-tools`·기록 지우기 버튼)와 관련 CSS·JS(localStorage 기록·칩 렌더링)를 제거해 검색창 아래에 도구 목록이 바로 이어지도록 정리 · 이전 버전이 남긴 `wod:recent-tools` 저장 키는 페이지를 열 때 자동 삭제 · `privacy.html` 기기 내 저장 표에서 `wod:recent-tools` 행 삭제(시행일 2026-12-25) · 캐시 버스팅 `20261225a`(18개 HTML·14개 도구 모듈·`sw.js`) · `test/verify.py`를 섹션 없음·저장 키 미기록·자동 정리 검증으로 교체
- PC 첫 화면 설치 안내 카드 우측 배치(12-25b): 홈 `#install-card`를 별도 줄에서 `.tools-top` 안으로 옮겨 PC(≥ 960px)에서 **좌측=검색창·인기 검색어, 우측=설치 안내 카드**가 같은 높이(78px) 같은 줄에 나란히 배치 — 카드가 `beforeinstallprompt`로 떠도 세로 공간 추가 0(1440×900 첫 화면에 도구 14종 그대로 수납) · 설치 안내 문구를 두 줄로 간결하게(`한 번 설치하면 홈 화면에서 앱처럼 열고, 오프라인에서도 열립니다.`) · 카드가 숨겨진 상태에서는 검색창이 기존처럼 자연 폭(≤560px) 우측 정렬 · 960~1279px에서는 카드가 검색창 아래 줄로 내려가 우측 정렬 · 959px 이하에서는 제목 → 검색창 → 설치 카드 순 세로 1열 전체 폭 · 캐시 버스팅 `20261225b`(18개 HTML·14개 도구 모듈·`sw.js`) · `test/verify.py`에 PC 1440×900 배너 표시/숨김·390px 배치 검증 추가
- 홈 상단 좌우 반반·웹앱 문구 변경(12-25c): ‘홈 화면에 앱처럼 설치’ → **‘홈 화면에서 앱처럼 열기(웹앱)’**, 설명 → **‘클릭 한 번으로 홈 화면에 아이콘을 만들면, 이후에는 브라우저 없이 홈 화면에서 바로 열 수 있습니다.(Progressive Web App)’**(iOS 공유 팁도 ‘홈 화면에서 앱처럼 열 수 있습니다.’로 통일) · PC(≥ 1100px) 홈 상단을 **위 한 줄 컴팩트 헤더(`TOOLS · 도구 14종  무엇을 도와드릴까요?`) + 아래 줄 좌우 반반**으로 재배치 — 좌측 절반(544px)=검색창·인기 검색어, 우측 절반의 오른쪽 끝=웹앱 카드(가로 400px로 줄여 오른쪽 끝에 붙임, 두 박스 상단·하단 1px 일치 같은 높이 85px) · 카드 설명은 줄임(clamp) 없이 3줄 전체 표시 · 설치 카드가 숨겨진 상태에서는 검색창이 본문 전체 폭(1112px) 사용 · 1099px 이하(태블릿·모바일)는 헤더 한 줄 → 검색창 → 설치 카드 세로 1열 · 1440×900 첫 화면 도구 14종 수납 유지(히어로 여백·카드 여백을 1px씩 조여 보완) · 캐시 버스팅 `20261225c`(18개 HTML·14개 도구 모듈·`sw.js` VERSION) · `test/verify.py` K-0을 새 배치(헤더 한 줄·좌우 반반·카드 400px 우측 정렬·같은 높이·설명 전체 표시)로 교체하고 1099/1100 경계 검증 추가
- 웹앱 아이콘 1안 적용(12-25d): 정준 님이 고른 1안(`icon-wod-1.png` · 블루 배경 + 흰 방패·접힌 문서 모서리 + 자물쇠 구멍)을 웹앱·파비콘·홈 화면 아이콘에 적용 — `assets/icon-512.png`(512×512) · `assets/icon-192.png`(192×192) · `assets/apple-touch-icon.png`(180×180)를 원본 1024×1024에서 Pillow `LANCZOS`로 리샘플링해 교체(전체 채움 maskable 안전 영역 안), `assets/favicon.svg`를 같은 1안의 64×64 벡터(둥근 블루 사각형 · 흰 방패와 접힌 모서리 · 블루 자물쇠)로 교체 · 헤더·푸터의 인라인 방패 체크 로고는 그대로 유지 · `manifest.webmanifest` 아이콘 목록(192/512 `any`·`maskable`, favicon.svg) 유지, `theme_color #2563eb`(아이콘 배경 #2661ed와 사실상 동일)·`background_color #0f172a` 유지 · 캐시 버스팅 `20261225d`(18개 HTML·14개 도구 모듈·`sw.js` VERSION·manifest 링크) · `test/verify.py`에 새 아이콘 디자인(픽셀 색·치수·favicon.svg 벡터) 검증 추가
- 페이지 내 로고 1안 반영(12-25e): 18개 HTML의 헤더·사이드바·푸터 `WorkOnDevice` 로고 앞 인라인 방패 체크 SVG 54곳(`<span class="logo-mark">`)을 웹앱 아이콘과 같은 1안 벡터 `assets/favicon.svg?v=20261225e` 이미지로 교체 — `.logo-mark`의 파랑 그라데이션 배경은 없애고 `border-radius: 22%`(favicon.svg `rx=14/64`와 같은 둥글기)와 그림자만 유지, `.logo-mark img { width: 100%; height: 100% }`로 헤더 42px · 모바일·사이드바 36px · 푸터 24px 어디서든 같은 벡터가 선명하게 표시됩니다. 이전 방패 체크 경로(`M12 3 4.5 6v5.2…`·`m8.8 11.8…`) 잔여 0건, 라이트·다크 모드 확인 · `CREDITS_AND_RIGHTS.md`·`about.html` 로고 출처 표기 갱신 · 캐시 버스팅 `20261225e`(18개 HTML·JS·`sw.js` VERSION) · `test/verify.py`에 정적(54곳 `img` 교체·옛 경로 0·CSS)과 브라우저(헤더·사이드바·푸터 로고 로드·크기·1안 픽셀) 검증 추가
- 뮤즈 점검 7대 항목 반영·CLS 개선(12-26a): **CLS** — `assets/styles.css` 전문을 19개 HTML `<style id="wod-styles">`에 인라인(외부 render-blocking CSS 제거, 데스크톱 CSS 지연 시 1.000 → 0) · 설치 카드(웹앱) 상태를 `<head>` 인라인 스크립트가 첫 페인트 전에 `html[data-install]`(off/ios/android/prompt)로 결정 + PC(≥1100px) 카드 높이 78px 고정·검색 영역 min-height 78px·도구 카드 min-height 86px · Android Chrome은 첫 페인트부터 카드·버튼 표시(클릭은 prompt 도착 시 자동 실행) · **마스킹 0곳 저장 잠금** — `pdf-mask`·`image-mask` 모두 가림 0곳이면 저장 버튼 `disabled` + 안내(기존 `#mask-export-note`·`#im-style-note`에 정적 문구), 강제 호출도 가드 토스트(원본 평탄화 저장 차단) · **광고 설정 점검** — `ads.txt`·AdSense 메타·async 스크립트 18개 HTML 유지(404 제외), 가짜 슬롯 0(승인 전 미노출은 정상) · **한국어 404.html** — WorkOnDevice 디자인·`noindex`·canonical `https://workondevice.com/404.html`·홈(/)과 인기 도구 9종·사이트 안내 3종 링크(루트 절대경로) · **canonical·og:url 통일** — 19개 HTML 모두 `<link rel="canonical">` 1개·`og:url` 일치 · **CSV** — ‘한글 깨짐(EUC-KR/CP949) 샘플 불러오기’(#cs-sample, 내장 CP949 바이트) + 변환 전(원본 #cs-before-text)/변환 후(UTF-8 BOM 표) 나란히 비교(.csv-compare) · **QR Wi-Fi** — 비밀번호 입력 기본 `type="password"` + 보기/숨기기 토글(#qr-password-toggle) + 페이로드 미리보기도 ‘•’로 가림 · **저작권·고지** — about.html ‘제휴·보증 고지 (공식 앱 아님)’ 섹션·contact.html ‘제휴 여부’ 행(어떤 회사·기관·서비스와도 제휴·보증·공식 앱 관계 없음), 라이선스 공개 유지, 개인 주소 노출은 기존 공개 운영 주소(세종시 고운서길7 골드프라자)만 유지. **추가 반영(같은 판)** — 마스킹 얇은 드래그: 최소 4px이면 유효 사각형(기존 6px·상대 0.012 제거), 마스킹 페이지 툴바 `position: static`으로 캔버스 가림 제거 + `.pages`/`scroll-margin` 여백 · 모바일(≤760px) 터치 영역 ≥40px(테마 스위치·검색 칩·샘플 버튼·seg·보기 토글·색상 입력·링크 버튼·체크 행, 비밀번호 입력 스타일 추가) · `--muted` #5b6b82·푸터 저작권 #94a3b8로 밝은 배경 대비 4.5 이상 · 킬링포인트 홈 `#highlights` 섹션(‘업로드 없는 제출 패키지’·‘HWPX → AI’) + 도구 카드·PDF 5종·hwpx-markdown 리드 문구. 캐시 버스팅 `20261226a`(19개 HTML·14개 도구 모듈·sw.js VERSION) · sitemap lastmod 2026-12-26 · verify.py에 12-26a 정적/브라우저 검사(인라인 CSS·404·CLS·마스킹 0곳·얇은 드래그·모바일 터치/대비·킬링포인트·CSV 비교·QR 토글·광고/제휴 고지) 추가
- 어사이드 ChatGPT 실사용성·신뢰도 점검 반영(12-26b): **도구 간 파일 이어받기(‘다음 단계로 바로 이어가기’)** — PDF 도구 5종(`pdf-merge`·`pdf-mask`·`pdf-watermark`·`pdf-split`·`pdf-edit`) 결과 카드 아래에 다음 단계 버튼을 띄우고, 누르면 결과 PDF `Blob`·파일명을 브라우저 IndexedDB(`wod-handoff` DB · `handoff` 저장소 · 30분 TTL · 1회용)에 잠깐 저장한 뒤 다음 도구를 `?handoff=1`로 열어 자동으로 불러와 첫 화면부터 이어서 작업(받은 즉시 레코드 삭제 · 주소 파라미터 제거 · `#handoff-banner` 안내 · 서버 전송 0 — `core.js` `showHandoff`/`hideHandoff`/`initHandoff`) · **PDF 마스킹 검증 리포트** — 저장 전 안내 `#mask-export-note`(`.flatten-warn`)에 ‘전 페이지를 이미지로 평탄화하므로 텍스트 검색·복사는 불가능해지고 파일 크기가 커질 수 있습니다’를 경고 배경으로 강조, 저장 후 `verifyMaskedPdf()`가 결과 PDF를 PDF.js로 다시 열어 텍스트 추출 글자 수·pdf-lib 메타데이터를 실제 확인해 결과 카드 안 `#mask-report` 박스에 `텍스트 추출: 0자 (이미지 평탄화 완료)`·`가림 영역: N곳 적용`·`메타데이터: 제거됨` 표시 · **image-mask 문구 정밀화** — 모자이크·블러 안내를 `시각적 가림(픽셀 변형)`·`EXIF/GPS 제거`로 다듬고 ‘완전한 정보 삭제를 보장하지 않습니다’·‘완전히 덮어’ 같은 표현 제거(실행 패널·사용법·알아두기·FAQ·JSON-LD·미리보기 문구) · **첫 화면 신뢰 문구** — 홈 히어로 보안 배지 옆 같은 줄(`.hero-trust` · `.hero-note`)에 ‘파일 내용은 서버로 전송하지 않습니다 (광고·방문 통계 스크립트 요청은 별도)’ 추가(히어로 133px·첫 화면 도구 14종 수납·CLS 0 유지). 캐시 버스팅 `20261226b`(19개 HTML·14개 도구 모듈·`sw.js` VERSION) · `test/verify.py`에 P 섹션(정적 + 브라우저 E2E: 히어로 문구, 병합→마스킹 handoff 실동작·1회용 확인, 마스킹 평탄화 경고·검증 리포트, 워터마크·분할·편집 패널·연쇄 handoff) 추가 · 이어받기·검증 후 샘플 스크린샷 `preview-1226b-*.png`
- 화면 좌우 고정(12-26c): 사용자 제보 “워크온디바이스의 화면이 좌우로 흔들려요” 대응 — **원인** ① 헤더 최소 폭 약 331px(로고 146 + 테마 스위치 137 + 메뉴 버튼 42 + 간격·여백) 때문에 320px 화면(아이폰 디스플레이 확대 ‘큰 텍스트’·iPhone SE 1세대)에서 11px 넘쳐 레이아웃 뷰포트가 331px로 확대되고 335~374px에서는 메뉴 버튼이 42px보다 눌렸습니다 ② iOS Safari는 16px 미만 입력창(홈 검색 13.5px·텍스트 비교/정리 13.5~14.6px·QR 입력 14px 등)을 누르면 화면을 자동 확대하고 입력을 마치면 되돌려 좌우로 밀립니다 ③ `.skip-link`의 `left:-9999px`와 닫힌 사이드바(`translateX(-100%)`)가 일부 모바일 브라우저에서 가로 스크롤 영역을 넓힐 수 있습니다 ④ `html`·`body`·`main`에 가로 잘라내기가 없었습니다 ⑤ 320px에서 CSV ‘변환 전’ 배지(`.badge-subtle` nowrap)가 카드 밖으로 25px 넘쳤습니다. **수정** `html`·`body`에 `overflow-x: clip` + `overscroll-behavior-x: none`, `.site-header`·`main`·`.site-footer`에 `max-width:100%` + `overflow-x: clip`(스크롤 컨테이너를 만들지 않아 sticky 헤더·목차 유지) · 헤더 로고 글자·테마 스위치 shrink 허용, ≤640px 간격·테마 버튼 축소, ≤400px 좌우 여백 10px·테마 버튼 여백 축소, ≤345px 로고 글자 숨김(로고 마크 36px만)으로 320px에서도 메뉴 버튼 42px 유지 · `.skip-link`를 `transform: translateY(-250%)` 숨김으로 교체 · ≤1024px(모바일 세로·가로 844·태블릿 768) 모든 입력창·선택·텍스트영역 글자 16px · CSV 배지 줄바꿈 · 긴 파일명·결과 카드에 `min-width:0`·`overflow-wrap:anywhere`·`max-width:100%`. 캐시 버스팅 `20261226e`(19개 HTML·14개 도구 모듈·sw.js VERSION) · `test/verify.py` Q 섹션 추가(19개 전 페이지 × 320·360·375·390·844×390·768·1440 가로 넘침 0·뷰포트 밖 보이는 요소 0·터치 좌우 스와이프 scrollX 0·헤더 메뉴 버튼 40px 이상·입력 글자 16px·사이드바 열림/닫힘·iOS 주소창 높이 변화·sticky 헤더/목차 유지·모바일 390 pdf-mask 결과·검증 리포트·다음 단계 패널)
- 이어받기 개인정보 보호 개선(12-26d): 도구 간 파일 이어받기(`wod-handoff`)의 임시 보관을 개인정보 최소화 방식으로 다듬음 — **보관 2분**(`HANDOFF_TTL_MS = 2 * 60 * 1000`ms, 기존 30분) · **전달마다 암호학적 난수 ID**(`crypto.randomUUID()`/`getRandomValues`)를 새로 만들어 그 탭의 `sessionStorage['wod:handoff-id']`에는 **ID만** 저장(PDF 본문·파일명은 sessionStorage에 저장하지 않음) · 다음 도구는 **ID와 대상 도구가 모두 일치하는 레코드만** 1회 꺼내고 **같은 IndexedDB 트랜잭션 안에서 즉시 삭제** · 대상 도구·ID가 다른 레코드는 읽지도 지우지 않음 · **만료 레코드·예전 고정 키(`current`) 레코드 자동 정리** — `core.js` 공통 초기화가 모든 페이지(도구 14종 + 홈·소개·문의·개인정보·404에 `js/core.js` 모듈 추가)에서 페이지 진입·화면 복귀(`visibilitychange`·`pageshow`·`focus`)·활성 페이지 주기 검사(`setInterval` 4초)로 IndexedDB에서 실제 삭제 · 저장 실패·전달 취소·파일 로드 실패 시 해당 작업의 레코드와 sessionStorage ID만 정리하고 **파일을 직접 선택하도록 안내**(`cancelPendingHandoff` · 도구 `loadFile` 성공/실패 반환) · ‘다음 단계로’ 패널 안내에 ‘최대 2분’ 명시 · `privacy.html`에 IndexedDB 임시 보관·정상 처리(즉시 삭제)·만료(약 2분)·비정상 종료 후 재접속 시 삭제 조건과 **브라우저 완전 종료 중에는 정확히 2분 시점 자동 삭제를 보장하지 않는다**는 한계를 정직하게 기재(시행일 2026-12-26) · 캐시 버스팅 `20261226e`(19개 HTML·14개 도구 모듈·`sw.js` VERSION) · `test/verify.py` R 섹션(신규 9종: 정상 전달·만료·비정상 종료·다중 탭·잘못된 대상·재실행·저장 실패·구버전 정리·네트워크 내용/파일명 미전송) 추가
- 15번째 도구·인스팅트 개선 3건(12-26e): **HWP·HWPX → DOCX 변환**(`hwp-docx.html` · `js/hwp-docx.js` · `js/hwp-docx-engine.js`, 100% 로컬) — `.hwpx`(KS X 6101 OWPML)는 본문·제목 스타일·굵게·기울임·밑줄·글자 크기·색·표(가로 `gridSpan`/세로 `vMerge` 병합)·이미지(PNG·JPG·GIF·BMP)까지 OOXML로, `.hwp`(한글 5.0 CFB 복합 파일)는 자체 CFB·레코드 파서로 텍스트·기본 표·그림 위주로 변환(암호화·배포용·DRM 문서는 안내 후 제외). **변환 요약 카드**에 문단·표·이미지 수 + 누락·단순화 항목의 정확한 건수·사유(이미지 누락/형식, 도형, 글상자, 수식, 각주·미주, 머리말·꼬리말, 다단) · 상표·제휴 안전 표기(한컴·마이크로소프트 비공식 독립 도구) · 홈 카드·사이드바·가이드·`about.html`·`sitemap.xml`·`sw.js`(PRECACHE 261종)·`README` 갱신. **인스팅트 3건** — ① `pdf-mask.html`·`image-mask.html`에서 AdSense 스크립트·광고 고지 제거(민감 파일 편집 화면, `privacy.html` 6항·홈 ‘왜 서버 전송 없음’·`about.html` 문구 정합) ② 홈 첫 화면 `.tools-top .section-head` 안에 **제출 패키지 핵심 흐름**(PDF 병합 → 개인정보 가리기 → 한글 워터마크 → 결과 확인) 스트립, 모바일(≤640px)은 설치 권유 카드보다 흐름·도구 목록이 먼저(데스크톱 1100px+ 좌우 반반 유지) ③ `hwpx-markdown.html`에도 빠지거나 단순화된 표(세로 병합)·이미지·개체를 건수·이유로 요약 안내(#hw-omit, `hwpx-converter.js` 통계 확장). ‘텍스트 · JSON 비교·정리’는 홈 카드·사이드바·가이드 분류를 ‘이미지 · 텍스트 도구’로 이동(각 그룹 4장 수 유지 → 1440×900 첫 화면 15종 수납). 캐시 버스팅 `20261226e`.
- PDF 마스킹 0곳 저장 잠금 강화·구버전 스크립트 차단(12-26f): 뮤즈 재검증에서 ‘가림 0곳 저장’이 여전히 열려 있다는 지적(옛 확인창 `가린 영역이 없습니다. 그대로 저장할까요?`) 대응 — ① **저장 버튼 잠금을 HTML 첫 상태부터**: `pdf-mask.html` `#mask-export` · `image-mask.html` `#im-export`에 정적 `disabled` · `aria-disabled="true"`를 넣고, 좌표가 유한한 숫자이고 실제 크기가 있는 가림만 세는 `countValidMasks()`로 0곳이면 저장을 잠금 · 가림이 0곳이 되면(새 파일 로드 · 전체 지우기 · 실행취소 · 가림 삭제 · 페이지 지우기) 결과 카드와 ‘다음 단계로 바로 이어가기’를 `syncMaskState()` 한 곳에서 모두 닫고 잠그며, `confirm()` 우회 경로는 없음 — 버튼의 `disabled`를 강제로 풀고 `.click()`으로 호출해도 차단 안내만 뜨고 버튼이 다시 잠김 · 가림 좌표가 0~1을 벗어나거나 크기 0인 ‘빈 가림’은 넣지 않으며, 연달아 파일을 불러올 때는 마지막 로드만 반영(`loadSeq`), 뒤로 가기(bfcache) `pageshow` 때도 다시 동기화 · ② **구버전 서비스 워커 캐시 차단**: `sw.js`가 버전 쿼리(`?v=`)를 떼고 경로 키로 캐시를 찾던 탓에 새 배포 직후 예전 서비스 워커가 새 HTML의 새 스크립트 요청에 구버전 JS(확인창이 있던 12-22f 스크립트)를 돌려줄 수 있던 문제 수정 — 캐시 키에 버전 쿼리를 유지하고 요청 버전이 `VERSION`과 다르면 캐시 없이 네트워크에서만 응답(현재 버전은 미리 캐시 경로 키로 대체해 오프라인 유지) · ③ 19개 HTML `<head>` 인라인 점검 스크립트가 페이지 버전과 `window.__WOD_JS_VERSION`(core.js)을 비교해 낡은 스크립트면 캐시 · 서비스 워커를 정리하고 1회 새로고침 · 캐시 버스팅 `20261226f`(19개 HTML · 도구 모듈 · `sw.js` VERSION) · verify.py T 섹션(0곳 저장 차단 회귀 12종+) 추가
- **장기 개선 방향(검토):** 지금은 페이지 이동(다른 HTML 문서)으로 도구를 옮겨 IndexedDB를 거치므로, 장기적으로는 단일 페이지 안에서 도구를 전환(해시 라우팅/Single Page 화면)해 **페이지 이동 없이 메모리 안에서만** 결과 Blob을 다음 도구로 넘기는 방식을 검토합니다. 그러면 임시 저장소 자체가 사라져 만료·정리 정책이 불필요해지고 개인정보 잔존 위험이 없어집니다(현재 구조는 14개 정적 HTML·검색 색인·오프라인 캐시·도구별 URL을 유지하면서 이어받기만 안전하게 하는 절충안입니다).
- 종합 점검 반영(12-22f): 모바일 360·375·390px 홈 검색바 — 검색어 미입력·입력 후 `✕` 노출 상태 모두 `scrollWidth <= clientWidth`(넘침 0) · 768~959px 태블릿 홈 제목·검색바 세로 1열(`flex-direction: column`) · 18개 HTML `<link rel="canonical">`(`https://workondevice.com/…`) · `sitemap.xml` `<lastmod>2026-12-22</lastmod>` 18건 · 비PDF 9개 페이지에서 `lib/pdf.min.js` 미로드(동적 import) + PDF 도구는 오프라인에서도 정상 동작 · `sw.js` 미리 캐시에 `samples/sample.hwpx` 추가 → 오프라인 HWPX 샘플 변환 성공 · PDF 마스킹 가림 0곳 저장 시 `confirm('가린 영역이 없습니다. 그대로 저장할까요?')` 확인(취소 시 저장 안 함) · 구 브랜드 표기 0건 · 사이드바·홈 카드·홈 가이드·브레드크럼 분류·도구명 100% 일치 · `privacy.html` 시행일 2026-12-22 · Cloudflare Web Analytics 고지 · AdSense 설정/개인정보처리방침 링크 클릭 가능 · image-enhance 한계 안내 2회(실행 패널·FAQ) + JSON-LD FAQ 화면과 일치
- 서버는 `finally`에서 종료되며 포트가 닫혔는지 확인합니다.

샘플 파일은 `test/make_fixtures.py`로 다시 만들 수 있습니다.

## 로컬 처리 원칙 (요약)

- 파일 읽기: File API → 이 탭의 메모리
- PDF: pdf-lib(로컬 번들) + PDF.js(로컬 worker·cmaps·wasm)
- 이미지·CSV·텍스트: Canvas API · TextDecoder/TextEncoder · 순수 JS
- QR 코드: 자체 순수 JavaScript 인코더(qr-encoder.js, ISO/IEC 18004 · 버전 1~10 · L/M/Q/H)
- 텍스트·JSON 비교: 자체 LCS 줄 단위 Diff · JSON.parse 검증·키 정렬 (순수 JS)
- HWPX: `hwpx-converter.js`(외부 라이브러리 0개, 브라우저 내장 `DecompressionStream`으로 ZIP 해제)
- HWP·HWPX → DOCX: `hwp-docx-engine.js`(외부 라이브러리 0개 — OWPML XML 파서·CFB 복합 파일 판독기·HWP 5.0 레코드 파서·OOXML 빌더 자체 구현, `DecompressionStream`으로 deflate-raw 해제, DOCX는 `core.js` ZIP(STORE))
- 결과 저장: Blob URL 다운로드 (사용자의 다운로드 폴더로만 저장)
- 도구의 외부 통신: 없음(파일 처리 중 서버 요청 0). 웹사이트 표시 글꼴은 시스템 글꼴만 쓰며(PDF 렌더링용 표준 글꼴 데이터는 로컬 `lib/standard_fonts/`), 사운드(오디오) 자산은 사용하지 않습니다. 페이지에는 광고 표시를 위한 Google AdSense 스크립트와 쿠키를 쓰지 않는 Cloudflare Web Analytics 방문 통계 스크립트만 외부에서 불러옵니다.

## 오픈소스 라이선스

- **pdf-lib** — MIT (`lib/licenses/pdf-lib-LICENSE.md`) · 1.17.1
- **PDF.js (pdfjs-dist)** — Apache-2.0 (`lib/licenses/pdfjs-dist-LICENSE.txt`) · 6.5.438 (build 0a4153349)
- **pako** — **(MIT AND Zlib)** (`lib/licenses/pako-LICENSE.txt`) · 1.0.11, pdf-lib 내 번들 — 일반 코드 MIT(© 2014–2017 Vitaly Puzrin·Andrei Tuputcyn), `/lib/zlib` zlib 1.2.8 포팅 코드 Zlib(© 1995–2013 Jean-loup Gailly·Mark Adler·© 2014–2017 Vitaly Puzrin·Andrey Tupitsin)
- 하위 내장 컴포넌트: tslib 1.11.1(Apache-2.0, © Microsoft Corporation, `lib/licenses/tslib-LICENSE.txt`) · @pdf-lib/standard-fonts 1.0.0(MIT, © 2018 Andrew Dillon, `lib/licenses/pdf-lib-standard-fonts-LICENSE.txt`) · @pdf-lib/upng 1.0.1(MIT, © 2017 Photopea, `lib/licenses/pdf-lib-upng-LICENSE.txt`) · Adobe CMap(`lib/cmaps/LICENSE`) · Foxit 표준 폰트(`lib/standard_fonts/LICENSE_FOXIT`) · **Liberation Sans 1.07.4**(GPL v2 + Liberation 글꼴 예외, © 2007 Red Hat, Inc., `lib/standard_fonts/LICENSE_LIBERATION` — 원본 소스 `liberation-fonts-1.07.4.tar.gz`(SHA-256 `ad98b749…`), 업스트림 https://github.com/liberationfonts/liberation-1.7-fonts, 상세 `lib/licenses/LiberationSans-SOURCE.md`) · WASM 디코더(`lib/wasm/LICENSE_*`) · ICC 프로파일(`lib/iccs/LICENSE`, CC0 1.0)
- **사운드(오디오)** — 사용 안 함(외부 음원·오디오 자산 없음)
- **HWPX → Markdown 변환 로직** — `feelandbe-creator/hwpx-markdown-converter` 원본 로직을 그대로 사용
- **HWP·HWPX → DOCX 변환 엔진** — `js/hwp-docx-engine.js`·`js/hwp-docx.js` 자체 구현(외부 라이브러리·복사한 코드 없음 · 공개 형식 문서 기준)

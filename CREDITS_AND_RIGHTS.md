# WorkOnDevice — 배포 파일 · 라이선스 · 권리 대조표

최종 대조: 2026-12-31 (캐시 버스팅 `20261231f` · 라이브러리 대조 2026-12-29, 2026-12-31 재확인)
대상: `workondevice.com` (GitHub `feelandbe-creator/safe-tool-box`, GitHub Pages + Cloudflare)
방법: 이 저장소에 **실제로 배포되는 파일**을 열어 버전 문자열·라이선스 고지·포함된 파일 목록을 직접 확인하고, `about.html`의 라이선스 표 및 `lib/` 안의 라이선스 전문과 1:1 대조했습니다.

---

## 1. 오픈소스 라이브러리 (배포 파일과 1:1 대조)

| 구성 요소 | 배포 파일 | 실제 버전 (파일에서 확인) | SHA-256 (앞 16자) | 라이선스 | 출처 | 라이선스 전문 위치 |
|---|---|---|---|---|---|---|
| **pdf-lib** | `lib/pdf-lib.esm.min.js` (525,149 B · 머리말에 MIT 고지 추가) | **1.17.1** (npm `pdf-lib-1.17.1.tgz`에서 설치한 ESM 브라우저 번들) | `99629f45a2359786` | MIT | https://github.com/Hopding/pdf-lib | `lib/licenses/pdf-lib-LICENSE.md` |
| **PDF.js (pdfjs-dist)** | `lib/pdf.min.js` (474,284 B) | **6.5.438** · build `0a4153349` (`pdfjsVersion = 6.5.438`, `pdfjsBuild = 0a4153349`) | `3a88402882cfa3e7` | Apache-2.0 | https://github.com/mozilla/pdf.js | `lib/licenses/pdfjs-dist-LICENSE.txt` |
| **PDF.js 워커** | `lib/pdf.worker.min.js` (1,271,915 B) | **6.5.438** · build `0a4153349` | `1e64c8240e54735e` | Apache-2.0 | https://github.com/mozilla/pdf.js | `lib/licenses/pdfjs-dist-LICENSE.txt` |

### 라이브러리 번들·폴더에 함께 들어 있는 하위 구성요소

| 하위 구성요소 | 포함 위치 | 라이선스 | 확인 근거 |
|---|---|---|---|
| tslib **1.11.1** | `lib/pdf-lib.esm.min.js` 내 번들 | Apache-2.0 (© Microsoft Corporation) | `lib/licenses/tslib-LICENSE.txt` · 파일 머리말 "Copyright (c) Microsoft Corporation… Apache License, Version 2.0" |
| pako **1.0.11** (zlib inflate/deflate) | `lib/pdf-lib.esm.min.js` 내 번들 | **(MIT AND Zlib)** — 일반 코드 MIT(© 2014–2017 Vitaly Puzrin·Andrei Tuputcyn), `/lib/zlib` 포팅 코드 Zlib(© 1995–2013 Jean-loup Gailly·Mark Adler, © 2014–2017 Vitaly Puzrin·Andrey Tupitsin; zlib 1.2.8 기반) | `lib/licenses/pako-LICENSE.txt` · npm `pako@1.0.11` `"license": "(MIT AND Zlib)"` · 번들 내 `pako deflate/inflate (from Nodeca project)` |
| @pdf-lib/standard-fonts **1.0.0** (Helvetica 등 표준 글꼴 메트릭) | `lib/pdf-lib.esm.min.js` 내 번들 | MIT (© 2018 Andrew Dillon) | `lib/licenses/pdf-lib-standard-fonts-LICENSE.txt` · npm `pdf-lib@1.17.1` 의존성 `^1.0.0` · 번들 내 `StandardFonts`·`Helvetica` |
| @pdf-lib/upng **1.0.1** (PNG/APNG 디코더·인코더) | `lib/pdf-lib.esm.min.js` 내 번들 | MIT (© 2017 Photopea — UPNG.js 포크) | `lib/licenses/pdf-lib-upng-LICENSE.txt` · npm `pdf-lib@1.17.1` 의존성 `^1.0.1` |
| Adobe CMap 리소스 | `lib/cmaps/` (169개 파일) | BSD 계열 (Adobe Systems Incorporated, 1990–2009) | `lib/cmaps/LICENSE` |
| Foxit 표준 글꼴 (`FoxitFixed*`, `FoxitSerif*`, `FoxitSymbol`, `FoxitDingbats`) | `lib/standard_fonts/` (10개 `.pfb`) | BSD-3-Clause (PDFium Authors) | `lib/standard_fonts/LICENSE_FOXIT` |
| Liberation Sans **1.07.4** (`LiberationSans-*`) | `lib/standard_fonts/` (4개 `.ttf`, 135~162 KB) | GPL v2 + Liberation 글꼴 예외 (© 2007 Red Hat, Inc.) | `lib/standard_fonts/LICENSE_LIBERATION` · 대응 소스 직접 제공 `lib/sources/fonts-liberation_1.07.4.orig.tar.gz` · 안내 `lib/licenses/LiberationSans-SOURCE.md` |
| WASM 디코더: jbig2 (PDFium), openjpeg (BSD-2), qcms (MIT) | `lib/wasm/` (`jbig2.wasm` · `openjpeg.wasm` · `qcms_bg.wasm` 및 `*_nowasm_fallback.js`) | 각 파일 머리말 라이선스 | `lib/wasm/LICENSE_JBIG2`, `LICENSE_OPENJPEG`, `LICENSE_QCMS`, `LICENSE_PDFJS_*` |
| ICC 프로파일 (`CGATS001Compat-v2-micro.icc`) | `lib/iccs/` | CC0 1.0 | `lib/iccs/LICENSE` |

> `about.html`의 라이선스 표는 위 표의 주 항목(pdf-lib 1.17.1 · PDF.js 6.5.438 · pako 1.0.11 · 자체 구현 HWPX·Canvas·QR·Diff·JSON 파서·ZIP·로고·아이콘·샘플)과 문구·버전이 일치하며, 각주에 하위 구성요소(tslib, @pdf-lib/standard-fonts·upng, pako, Adobe CMap, Foxit·Liberation, WASM 디코더, ICC 프로파일)의 라이선스 파일 경로와 사운드 미사용을 명시했습니다.

### pdf-lib 번들 하위 구성요소 라이선스 원문 (`lib/licenses/`)

pdf-lib 1.17.1(`lib/pdf-lib.esm.min.js`) 안에 함께 번들된 4종의 공식 LICENSE 원문을 각각의 npm 패키지에서 확인해 개별 파일로 포함했습니다.

| 파일 | 대상 | 라이선스 | 저작권자 | 원문 출처 |
|---|---|---|---|---|
| `lib/licenses/pako-LICENSE.txt` | pako 1.0.11 | (MIT AND Zlib) | MIT: © 2014–2017 Vitaly Puzrin, Andrei Tuputcyn / Zlib(`lib/zlib`): © 1995–2013 Jean-loup Gailly, Mark Adler · © 2014–2017 Vitaly Puzrin, Andrey Tupitsin | npm `pako@1.0.11` `LICENSE` + `lib/zlib/README` (github.com/nodeca/pako) |
| `lib/licenses/pdf-lib-upng-LICENSE.txt` | @pdf-lib/upng 1.0.1 | MIT | © 2017 Photopea | npm `@pdf-lib/upng@1.0.1` `LICENSE` (github.com/Hopding/upng — UPNG.js 포크) |
| `lib/licenses/pdf-lib-standard-fonts-LICENSE.txt` | @pdf-lib/standard-fonts 1.0.0 | MIT | © 2018 Andrew Dillon | npm `@pdf-lib/standard-fonts@1.0.0` `LICENSE.md` (github.com/Hopding/standard-fonts) |
| `lib/licenses/tslib-LICENSE.txt` | tslib 1.11.1 | Apache-2.0 | © Microsoft Corporation | npm `tslib@1.11.1` `LICENSE.txt`·`CopyrightNotice.txt` (github.com/Microsoft/tslib) |

- **`pako` 라이선스 표기 정정**: pako 1.0.11은 npm 메타데이터의 라이선스가 **`(MIT AND Zlib)`**입니다. 일반 코드는 MIT(© 2014–2017 Vitaly Puzrin, Andrei Tuputcyn), `lib/zlib` 폴더(zlib 1.2.8을 JavaScript로 포팅한 부분)는 Zlib 라이선스(© 1995–2013 Jean-loup Gailly, Mark Adler · © 2014–2017 Vitaly Puzrin, Andrey Tupitsin, 조건 3개: 출처 미허위 표시·변경본 표시·고지 유지)입니다. 이 문서와 `about.html`의 표기도 `MIT` 단독이 아니라 **`(MIT AND Zlib)`**으로 적고 원저작자와 Zlib 조건을 함께 밝힙니다.
- 위 4개 라이선스 파일은 `sw.js` `PRECACHE`에도 포함되어 오프라인에서도 함께 제공됩니다.

### Liberation Sans 1.07.4 — 버전·대응 소스 직접 제공·글꼴 예외

- **배포 파일**: `lib/standard_fonts/LiberationSans-{Regular,Bold,Italic,BoldItalic}.ttf` (139,512 / 137,052 / 162,036 / 135,124 B) — pdfjs-dist 6.5.438 `standard_fonts/`의 파일과 SHA-256까지 바이트 단위로 동일하며, name 테이블은 4개 모두 **Version 1.07.4**, 저작권은 `Copyright (c) 2007 Red Hat, Inc. All rights reserved. LIBERATION is a trademark of Red Hat, Inc.`입니다.
- **라이선스**: **GNU GPL v2 + Liberation 글꼴 예외(Liberation Font Exception)** — 전문 `lib/standard_fonts/LICENSE_LIBERATION` (1.07.4 소스 배포본의 `License.txt` + `COPYING` 원문 그대로). Liberation 2.00 이상의 SIL OFL 1.1이 아닙니다.
- **버전 확인 경로**: PDF.js 6.5.438 `external/standard_fonts/README.md`가 "the unmodified upstream release of Liberation Sans 1.07.4"로 명시하며, 글꼴 name 테이블의 `Version 1.07.4`와 일치합니다.
- **대응 소스 직접 제공 (GPL v2 제3조 · 2026-12-29 완료)**: 수정하지 않은 1.07.4 업스트림 바이너리이므로 대응 소스는 1.07.4 원본 소스 배포본 그대로입니다. 업스트림에서 새로 내려받아 대조한 아카이브를 **같은 사이트의 `lib/sources/`**에 두고 직접 내려받을 수 있게 제공합니다.
  - **자체 제공 파일**: `lib/sources/fonts-liberation_1.07.4.orig.tar.gz` — https://workondevice.com/lib/sources/fonts-liberation_1.07.4.orig.tar.gz · **2,937,949 B** · SHA-256 `ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406` (= `liberation-fonts-1.07.4.tar.gz` 업스트림 배포본을 그대로 보존한 Debian 소스 아카이브와 바이트 단위로 동일)
  - **아카이브 내용**(최상위 `liberation-fonts-1.07.4/`): FontForge 원본 소스 `.sfd` 16개(`src/LiberationSans-{Regular,Bold,Italic,BoldItalic}.sfd` — 배포 TTF 4종의 대응 원본, `LiberationSansNarrow-*`·`LiberationSerif-*`·`LiberationMono-*` 포함) · 빌드 파일 `Makefile`(`VER = 1.07.4`)·`scripts/fontexport.pe`·`scripts/sfd2ttf.pe`·`scripts/ttf2sfd.pe` · 라이선스 원문 `License.txt`(Liberation 라이선스·예외)·`COPYING`(GPL v2 전문) · `AUTHORS`·`README`·`ChangeLog`·`TODO`
  - **검증(2026-12-29)**: Debian 소스 아카이브에서 새로 내려받은 파일과 크기·SHA-256 일치 · `License.txt` + `COPYING`이 `lib/standard_fonts/LICENSE_LIBERATION`과 같은 전문(구분선과 안내 한 줄만 추가) · `.sfd` 4개 헤더 `Version: 1.07.4` · 배포 TTF 4개의 글리프 이름 681개가 모두 대응 `.sfd`에 존재 · 커밋·푸시 후 라이브 URL에서 HTTP 200 · 2,937,949 B · SHA-256 일치 확인. (FontForge가 없는 환경이라 `.sfd`→TTF 재빌드 비교는 하지 않음)
  - **업스트림 참고 링크**: Debian 소스 아카이브 https://deb.debian.org/debian/pool/main/f/fonts-liberation/fonts-liberation_1.07.4.orig.tar.gz · 업스트림 저장소(1.07 계열) https://github.com/liberationfonts/liberation-1.7-fonts · 1.07.4 릴리스 커밋 `dbeb786b4ede1eaec2ec5cb8d3b75d21641e2a35` (저장소 기본 브랜치는 이후 1.07.5로 갱신됨) · PDF.js 6.5.438 배포본 https://github.com/mozilla/pdf.js/tree/0a4153349dc473ba950fc17941c5ca7eda43c1de/external/standard_fonts · 라이선스 안내 https://fedoraproject.org/wiki/Licensing:LiberationFontLicense
  - 상세 안내문: `lib/licenses/LiberationSans-SOURCE.md`
- **문서 삽입 예외와 재배포의 구분**: 글꼴 예외 (a)는 이 글꼴을 사용해 만든 문서에 글꼴을 삽입해도 그 문서가 GPL v2 적용 대상이 되지 않는다는 뜻이며(사용자가 이 도구로 만든 PDF는 글꼴 때문에 GPL이 되지 않음), 사이트가 글꼴 파일 자체를 `lib/standard_fonts/`에 두고 **재배포**하는 것까지 면제하지는 않습니다. 그래서 라이선스 전문·저작권 고지·원본 소스 경로를 함께 제공하며, WorkOnDevice는 글꼴 파일을 수정하지 않았습니다.

---

## 2. 사이트 관리 코드 — 기존 제작 설명과 증빙 확인

> 아래 자체 제작·복제 없음 표기는 기존 제작자의 설명이며 독립 창작·권리 귀속·비침해 확인을 뜻하지 않습니다. 코드가 로컬 파일에 존재하거나 외부 라이브러리 의존성이 없다는 사실은 복제 여부의 증명이 아닙니다. 작성/생성 이력, 참고 출처, 원본 및 이용조건 확인이 필요합니다. 이 제한은 아래 §2~§4와 요약의 기존 단정보다 우선합니다.

| 구성 요소 | 배포 파일 | 내용 | 권리 |
|---|---|---|---|
| HWPX → Markdown 변환기 | `js/hwpx-converter.js`, `js/hwpx-markdown.js` | HWPX(ZIP+XML) 해제는 브라우저 내장 `DecompressionStream`, XML 분석은 `DOMParser`로 직접 구현. 표(colSpan 빈 칸 채움·셀 `<br>`·파이프 이스케이프), 각주(`[^N]`·`[^N]: …`), 제목·굵게·목록 규칙 자체 설계. | WorkOnDevice 자체 제작 |
| HWP·HWPX → DOCX 변환 엔진 | `js/hwp-docx-engine.js`, `js/hwp-docx.js` | `.hwpx`(KS X 6101 OWPML ZIP+XML)와 `.hwp`(한글 5.0 CFB 복합 파일)를 공개 형식 문서를 바탕으로 직접 파싱해 워드 호환 OOXML(`.docx`)로 변환. ZIP·스트림 압축 해제는 브라우저 내장 `DecompressionStream`(deflate-raw), ZIP 쓰기는 `core.js`의 자체 STORE 구현을 재사용. 외부 라이브러리·복사한 코드 없음. 한컴(Hancom)·마이크로소프트(Microsoft)와 제휴·보증 관계가 없는 독립 도구(상표는 각 사 소유). | WorkOnDevice 자체 제작 |
| 텍스트 · JSON 비교(Diff) & 정리 | `js/text-diff.js` | LCS 표 기반 줄 단위 비교, JSON 키 정렬, **숫자 원문 토큰을 보존하는 자체 무손실 JSON 파서**(`Number.MAX_SAFE_INTEGER` 초과 정수도 정확히 비교). | WorkOnDevice 자체 제작 |
| QR 코드 생성기 | `js/qr-encoder.js`, `js/qr-generator.js` | ISO/IEC 18004 표준 규격의 리드–솔로몬 오류 정정·모듈 배치를 직접 구현. 외부 QR 라이브러리·복사한 코드 없음. | WorkOnDevice 자체 제작 |
| ZIP 묶기(STORE) · CRC-32 | `js/core.js` (`buildZipBlob`, `downloadZip`) | 표준 ZIP(PKZIP) 로컬 헤더·중앙 디렉터리·EOCD를 직접 작성(무압축 STORE, UTF-8 파일명 플래그 0x0800). 외부 ZIP 라이브러리 없음. | WorkOnDevice 자체 제작 |
| 저장 전 확대 미리보기 · 진행 취소 · 오류 안내 | `js/core.js` (`openPreviewModal`, `showBusy`/`throwIfBusyCancelled`, `friendlyError`) | 이미지 `<img>`·PDF는 로컬 PDF.js 캔버스로 렌더링하는 자체 모달. | WorkOnDevice 자체 제작 |
| 이미지 가리기·압축·변환·화질 보정 | `js/image-mask.js`, `js/image-compress.js`, `js/image-convert.js`, `js/image-enhance.js` | Canvas API·순수 JS 픽셀 연산(언샵 마스크, 레벨 보정). 목표 용량 자동 맞춤(품질 이진 탐색·크기 축소) 자체 구현. | WorkOnDevice 자체 제작 |
| CSV 인코딩 복구 · 글자수 세기 | `js/csv-fix.js`, `js/text-clean.js` | 브라우저 내장 `TextDecoder`·`TextEncoder` 사용, 변환 규칙 자체 구현. | WorkOnDevice 자체 제작 |
| PDF 도구 화면 로직 | `js/pdf-merge.js`, `js/pdf-split.js`, `js/pdf-mask.js`, `js/pdf-watermark.js`, `js/pdf-pageedit.js` | pdf-lib·PDF.js API를 호출하는 자체 작성 코드. | WorkOnDevice 자체 제작 |
| 사이트 공통 스크립트 · 스타일 | `assets/site.js`, `assets/styles.css` | 테마 3단 전환, 사이드바, 상단 탭, 검색, PWA 등 자체 작성. | WorkOnDevice 자체 제작 |

---

## 3. 아이콘 · 로고 · 이미지 · 글꼴

| 항목 | 파일 | 출처 · 권리 |
|---|---|---|
| 로고(헤더·사이드바·푸터) | 21개 HTML의 `.logo-mark` 안 `assets/favicon.svg` 이미지(5-B1 자체 코드 SVG) | WorkOnDevice 자체 코드 SVG 5-B1 클래식 밸런스(단일 흰 문서·대형 자물쇠, 도형 9개, 플랫 컬러) — 파비콘과 같은 파일, 외부 이미지·AI 생성물·아이콘 세트 사용 없음 |
| 파비콘 | `assets/favicon.svg` | WorkOnDevice 자체 코드 SVG 5-B1(64×64, 도형 9개: rect 5·path 4, 그라디언트·외부 이미지 없음) — 2026-12-31 이전 1안(AI 생성 시안 기반)에서 교체 |
| PWA 아이콘 | `assets/icon-192.png`, `assets/icon-512.png`, `assets/apple-touch-icon.png` | 위 5-B1 `assets/favicon.svg`를 Chromium으로 2048×2048 렌더 → `#2563eb` 전면 배경 합성 → Pillow `LANCZOS`로 512·192·180px 축소 (`work/wod-logo-5b1/render_icons.py`) |
| 도구 카드·사이드바 아이콘 | 21개 HTML 내 인라인 SVG 151개 인스턴스 · 고유 SVG 34종 · 고유 기본 도형 92종 | WorkOnDevice 자체 제작 — 자산별 제작 방식·원본 경로·제작일(개별 일자 기록 없음)은 `docs/asset-provenance.md` |
| 웹사이트 글꼴 | 없음 (외부 웹폰트 미로드) | 방문 기기의 시스템 글꼴 스택(`Pretendard`, `Apple SD Gothic Neo`, `Noto Sans KR`, `Malgun Gothic` 등) 사용 |
| PDF 워터마크 글자 | 저장 시에만 방문 기기의 시스템 한글 글꼴로 캔버스에 그림 | 별도 폰트 파일 배포 없음 |
| 가상 샘플 파일 | `samples/sample-application.pdf`, `sample-notice.pdf`, `sample-id-card.png`, `sample-photo.jpg`, `sample-scan.jpg`, `sample-logo.png`, `sample.hwpx`, `sample.hwp` | WorkOnDevice 자체 제작. 모든 이름·번호·금액·기관은 **가상**이며 실제 개인정보·실제 기관과 무관. (`work/make_site_samples.py`·`work/hwpd/gen_samples.py`로 생성) |
| 미리보기 스크린샷 | `preview-*.png` (저장소 루트, 사이트 배포에는 직접 쓰이지 않는 기록용) | WorkOnDevice 화면 캡처 |
| 사운드(오디오) | 없음 | **사용 안 함** — 외부 음원·배경음악·효과음·오디오 라이브러리 0건 (5절 참고) |

### 제작·확인 기록 위치 (2026-12-29 정리)

로고·파비콘·PWA 아이콘·도구 아이콘·가상 샘플 파일의 제작·확인 기록은 아래에 보존되어 있습니다. `about.html` 라이선스 표의 두 행과 `third-party-licenses.html`의 미해소 출처 표기는 이 기록을 가리키도록 `제작·확인 기록: CREDITS_AND_RIGHTS.md §3`으로 정리했습니다.

| 항목 | 제작·확인 기록 (작업 공간 `/workspace` 기준) |
|---|---|
| 로고·파비콘 5-B1(자체 코드 SVG) | 2026-12-31 작업: 후보 3종(5-B1·5-B2·5-B3) 중 운영자 선택 `work/wod-logo-original-v4/option-5b1-balanced.svg`(1,501 B · SHA-256 `931a5f07…fcc8939`, 생성기 `gen_svgs.py`·후보 기록 `MANIFEST.md`·검증 `verify_svgs.py`) → `assets/favicon.svg`로 바이트 동일 배치 · 이전 1안(2026-12-25 AI 생성 `attachments/2026-12-25/icon-wod-1.png`·`bffbb7e`·`work/live_1225d/`·`work/live_verify_1225d.py`)은 2026-12-31 교체로 배포에서 제외하고 기록만 보존 |
| PWA 아이콘 (`icon-512.png`·`icon-192.png`·`apple-touch-icon.png`) | 2026-12-31: 5-B1 `assets/favicon.svg`를 Chromium(Playwright)으로 2048×2048 렌더한 마스터(`work/wod-logo-5b1/master-2048-fullbleed.png`, 53,946 B)를 Pillow `LANCZOS`로 512·192·180px 축소(`work/wod-logo-5b1/render_icons.py`) · 이전 1안 원본 1024×1024 리샘플(2026-12-25, `assets/icon-512.png` 평균 차이 0.0 확인 2026-12-29)은 2026-12-31 교체로 배포 제외 · `work/make_pwa_icons.py`는 그보다 이전 아이콘용이라 현재와 무관 |
| 도구 카드·사이드바 아이콘 | 각 HTML 내 인라인 SVG(외부 아이콘 세트 미사용). 기본 도형 92종을 Lucide v1.96.0·Feather 4.29.2와 대조해 정확 일치 0건 — 아래 2026-12-29 모방·복제 전수 점검 기록 |
| 가상 샘플 파일 (PDF 2종·이미지 4종) | `work/make_site_samples.py`(2026-12-24 10:04 생성) — 모든 이름·번호·금액·기관은 가상 |
| HWPX 샘플 `samples/sample.hwpx` | 원본 `work/hwpx-src/sample/sample.hwpx`와 SHA-256 일치(`8a2555ce…5df1d2`, 2026-12-19 생성분) |
| HWP 샘플 `samples/sample.hwp` | `work/hwpd/gen_samples.py`로 생성, `work/hwpd/sample.hwp`와 SHA-256 일치(`5e12d0ad…ed1ce`) — 2026-12-29 반영 · 제목·본문·표(가로 병합) 구조의 가상 문서 |

> 위 `work/…` 경로는 이 사이트 제작에 쓴 작업 공간(비공개)의 기록이며 공개 저장소에는 포함되지 않습니다. 2026-12-29 모방·복제 전수 점검에서 로고·아이콘·샘플이 외부 사이트 예시·이미지와 일치하는 항목은 찾지 못했으나, 이는 독립 창작·권리 귀속의 법적 확정이 아닙니다.

---

## 4. 문구 · 콘텐츠 · 상표

- 기존 제작 기록은 설명·사용 방법·FAQ를 새로 작성했다고 설명합니다. 모든 경쟁 사이트와의 유사성 및 작성 이력은 독립 검증되지 않았습니다. 사실 관계(엑셀 BOM·데이터 가져오기, JSON.parse 정밀도 등)는 공개 문서와 자체 시험 결과를 근거로 정리했습니다.
- 도구의 기능 아이디어(PDF 병합·마스킹·워터마크 등)는 일반적인 기능이며, 화면·코드·문구·아이콘은 자체 구현입니다.
- `WorkOnDevice`는 이 사이트의 브랜드명입니다. 상표 출원·충돌 조사는 별도로 진행하지 않았습니다.
- 이전 브랜드(`세이프 로컬 툴` / `Safe Local Tool` / `safelocaltool.com`)는 2026-12-20에 중단·제거했으며, 현재 배포 파일에 남아 있지 않습니다.
- 크롬 확장프로그램 이름은 2026-12-30 운영자 결정으로 바꿨습니다(구 이름 → **`FocusOnDevice`(집중 모드 · 웹페이지 메모)**). 같은 이름의 다른 확장프로그램이 이미 웹스토어에 있어 혼동을 피하려는 것입니다. Chrome 웹스토어 확장 ID(`flehcglpifemjioldhfknmldadenkigb`)와 사이트 URL 경로는 그대로 유지하며, 확장 소스·스토어 패키지는 v1.1.0으로 올렸습니다. 저장 키(`fn_*`)도 유지해 기존 사용자의 메모·설정이 그대로 남습니다.

---

## 4-1. 제3자 서비스·기관과의 관계 (제휴·보증·공식 앱 아님)

- WorkOnDevice는 개인 운영자가 만든, **어떤 회사·기관·서비스와도 제휴·보증 관계가 없는 독립 도구**입니다. 이 사이트에서 이름이 언급되거나 파일 형식·기능이 관련된 **어떤 회사·기관·서비스와도 제휴·보증·공식 앱 관계가 없습니다** — Google(AdSense·Chrome 웹스토어), GitHub, Cloudflare, NAVER(메일), 한글과컴퓨터(HWP·HWPX), Microsoft(Excel·Word), Adobe(PDF), Mozilla(PDF.js), OpenAI(ChatGPT), Anthropic(Claude), Notion, Obsidian, 각국 정부·공공기관 등.
- 서비스·제품 이름과 상표는 각 권리자의 소유이며 기능 설명을 위해 사실대로 언급할 목적으로만 사용합니다. ChatGPT는 OpenAI의, Claude는 Anthropic의, Notion은 Notion Labs의, Obsidian은 Obsidian의 상표 또는 등록상표입니다. 크롬 확장프로그램(『로컬 PDF 안심 편집기』·『FocusOnDevice』)은 WorkOnDevice가 직접 제작해 Chrome 웹스토어에 게시하는 독립 앱이며 Google 또는 다른 회사의 공식 앱이 아닙니다.
- 공개 고지 위치: `about.html`의 `#notice`("제휴·보증 고지 (공식 앱 아님)") 섹션, `index.html`의 `#why`(안심 원리) 섹션 문단, `contact.html`의 "제휴 여부" 행.
- 개인정보 최소화: `about.html`·`privacy.html`에는 운영자 이름(`박정준`)과 공개 문의 이메일(`j2doc@naver.com`)만 표시하며 주소·전화번호는 싣지 않습니다. `contact.html`에는 2026-12-19에 정한 공개 운영 주소(`세종시 고운서길7 골드프라자`, 상세 호수 없음)만 표시합니다.

---

## 5. 사운드(오디오) — 사용 안 함

- WorkOnDevice는 **별도 외부 음원·오디오 자산을 사용하지 않습니다(사운드 미사용)**. 배경음악·효과음·알림음·음성 파일이 없고, 외부 음원 서비스나 오디오 라이브러리도 불러오지 않습니다.
- 배포 HTML·CSS·JS(`js/*.js`·`assets/site.js`)에 `<audio>` 요소, `new Audio()`, `AudioContext`, `.mp3`·`.wav`·`.ogg`·`.m4a` 자산이 0건임을 확인했습니다. (도구의 알림은 화면 문구·토스트로만 합니다.)

---

## 6. 대조·검증 명령

```bash
# 버전 문자열 확인
grep -o "pdfjsVersion = [0-9.]*" lib/pdf.min.js
grep -o "pdfjsBuild = [0-9a-f]*" lib/pdf.min.js
# 라이선스 전문 존재 확인 (lib/licenses/ — pdf-lib 1.17.1 · PDF.js 6.5.438 · pako 1.0.11 · @pdf-lib/upng 1.0.1 · @pdf-lib/standard-fonts 1.0.0 · tslib 1.11.1 · LiberationSans 1.07.4 원본 소스 안내)
ls lib/licenses lib/cmaps/LICENSE lib/standard_fonts/LICENSE_* lib/wasm/LICENSE_* lib/iccs/LICENSE
# Liberation Sans 1.07.4 대응 소스(같은 사이트 직접 제공) 크기·SHA-256·내부 파일
tar -tzf lib/sources/fonts-liberation_1.07.4.orig.tar.gz | head -20
sha256sum lib/sources/fonts-liberation_1.07.4.orig.tar.gz
# pako (MIT AND Zlib)·LiberationSans 원본 소스·사운드 미사용 표기 확인
grep -n "MIT AND Zlib\|1.07.4\|사용 안 함" CREDITS_AND_RIGHTS.md about.html | head -20
# 자체 검증(19개 페이지 + 404 + 15종 도구 + 오프라인 + 라이선스/문구 검사)
python3 test/verify.py
```

---

## 7. 제3자 라이선스 고지 페이지 (2026-12-29, W-02)

- 사용자에게 공개하는 라이선스 고지 페이지: **`/third-party-licenses.html`** (`https://workondevice.com/third-party-licenses.html`) — `sitemap.xml` 포함, `noindex` 없음, 20개 HTML 푸터의 6번째 링크 `오픈소스·제3자 라이선스`로 연결, 서비스 워커 `PRECACHE` 포함(오프라인 열람 가능).
- 페이지에는 실제로 배포 중인 제3자 구성요소 **13항목**(pdf-lib 1.17.1 · PDF.js 6.5.438 본체/워커 · tslib 1.11.1 · pako 1.0.11 (MIT AND Zlib) · @pdf-lib/standard-fonts 1.0.0 · @pdf-lib/upng 1.0.1 · Adobe CMap · Foxit 표준 글꼴 · Liberation Sans 1.07.4 · JBIG2 WASM · OpenJPEG WASM · qcms WASM · ICC 프로파일)의 **이름·버전·배포 파일·저작권자·출처·라이선스**와 **라이선스 전문 16종**(`lib/licenses/`·`lib/cmaps/`·`lib/standard_fonts/`·`lib/wasm/`·`lib/iccs/` 원문 그대로)을 실었습니다.
- **자체 구현(제3자 아님)**: ZIP(STORE)·CRC-32(JSZip 등 미사용), HWPX 변환기, HWP·HWPX→DOCX 엔진, QR 인코더, Diff·무손실 JSON 파서, 이미지 도구, 로고·아이콘·가상 샘플. 외부 웹폰트·CDN·아이콘 세트·오디오 없음.
- **배포 파일 머리말 대조(2026-12-29)**
  - `lib/pdf-lib.esm.min.js`: 맨 위에 pdf-lib 1.17.1 **MIT 저작권·허가 전문**(`Copyright (c) 2019 Andrew Dillon`)과 번들 내장 구성요소(tslib·pako·@pdf-lib/standard-fonts·@pdf-lib/upng) 목록을 추가했습니다. 바로 아래 기존 tslib의 **Apache-2.0 고지**(`Copyright (c) Microsoft Corporation`)는 원본 그대로 유지됩니다. 번들 코드 본문(`export{…}`)은 변경하지 않았으며 SHA-256·크기가 바뀌었습니다(위 1절 표).
  - `lib/pdf.min.js`·`lib/pdf.worker.min.js`: 머리말 `@licstart` 블록에 **Apache-2.0 고지 + `Copyright 2024 Mozilla Foundation`**이 원본 그대로 남아 있음을 확인했습니다.
  - 폴더별 라이선스 원문 파일(`lib/cmaps/LICENSE`, `lib/standard_fonts/LICENSE_FOXIT`·`LICENSE_LIBERATION`, `lib/wasm/LICENSE_*`, `lib/iccs/LICENSE`, `lib/licenses/*`)은 그대로 유지·배포되며 `/third-party-licenses.html`에서도 열람할 수 있습니다.
- `about.html` 라이선스 섹션과 `README.md`·`sw.js`·`sitemap.xml`을 새 페이지와 맞췄습니다.

## 8. 대조·검증 명령 (2026-12-29 추가)

```bash
# pdf-lib 머리말 MIT 고지 · PDF.js Apache-2.0 고지 · 번들 코드 본문 유지
head -c 1200 lib/pdf-lib.esm.min.js
head -c 400 lib/pdf.min.js; head -c 400 lib/pdf.worker.min.js
grep -c "export{" lib/pdf-lib.esm.min.js
# 라이선스 페이지 구성요소·전문
grep -o '<details class="lic-details">' third-party-licenses.html | wc -l
```

## 추가 검토 — 2026-12-29

QR코드는 일본 및 여러 나라에서 DENSO WAVE INCORPORATED의 등록상표입니다. 상표권자의 안내: https://www.qrcode.com/ko/faq.html

이 안내는 DENSO WAVE 공식 FAQ의 권고를 반영한 것으로, 별도 사용료가 필요하다는 뜻이 아닙니다. `qr-generator.html`과 `third-party-licenses.html`에 표시합니다. (2026-12-31 `20261231d`: `qr-generator.html` 본문 하단·푸터 바로 위에도 같은 상표 안내를 병기했습니다.)

Liberation Sans 1.07.4 대응 소스는 2026-12-29에 **같은 사이트 `lib/sources/`에서 직접 제공**하도록 조치했습니다 — `lib/sources/fonts-liberation_1.07.4.orig.tar.gz` (2,937,949 B · SHA-256 `ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406`, FontForge `.sfd` 원본 소스·`Makefile`·`scripts/`·`License.txt`·`COPYING` 포함). Debian 소스 아카이브·업스트림 저장소 링크는 외부 참고용으로 함께 두며, 라이브 다운로드(HTTP 200·크기·SHA-256 일치)로 확인했습니다(`lib/licenses/LiberationSans-SOURCE.md` §3·§5). 기존 표의 버전/해시/제작 설명은 이전 작업 기록이며 이번 추가 검토에서 모든 바이너리를 재검증한 것은 아닙니다. 자체 코드·샘플·아이콘도 창작 원본과 참조/생성 이력 보존이 필요합니다. WorkOnDevice 명칭과 로고의 공식 등록부 유사상표 조사는 미완료입니다.

## 추가 검토 — 2026-12-29 모방·복제 전수 점검 (캐시 버스팅 `20261229b`)

- **대조 대상**: iLovePDF·Smallpdf·PDF24 Tools·Allinpdf·TinyPNG·Squoosh·iLoveIMG·Convertio·Diffchecker·TextCompare·QR Code Generator(Bitly)와 한국 HWP/CSV/텍스트 도구 사이트(유즈킷·DocMoa·Kitbly·fileplet·hwpx.io·tomdnow·Pyeol·리다 ReadaSoft·HanOpen·데이터공방·다이나믹랩스·칼큐·툴즈·kakaoCalc·CountWords·다플·로베린 등).
- **문구 대조**: 대형 경쟁사 16개 페이지와 12자 이상 한국어 연속 일치 0건(‘서버로 전송되지 않습니다’ 같은 일반 안내 문구 제외). 한국 도구 사이트와는 ‘UTF-8(BOM 없음)’, ‘한글에서 파일 → 다른 이름으로 저장 → HWPX’, ‘파일은 브라우저 안에서만 처리’ 같은 일반 안내 표현만 겹쳤고 고유 설명문 일치 없음. 다만 이 대조는 웹 검색 시점에 공개된 페이지를 상대로 한 것으로, 작성 이력·독립 창작 여부를 증명하지 않습니다(위 2절 제한과 같음).
- **화면·색 대조**: iLovePDF(빨강 #e5322d·상단 내비·6열 카드), Smallpdf(흰 배경·#0055ff), PDF24(주황·양 캐릭터), Allinpdf(원형 컬러 그리드), Convertio(체커보드 드롭존·빨강/하늘색), Diffchecker(청록 #12a594·#f7f9f8), TextCompare(#1a4fb0·코드 편집기), QR Code Generator(하늘색 #00bfff), TinyPNG(사진 배경·판다), Squoosh(분홍 블롭)와 WorkOnDevice(좌측 256px 사이드바·#f2f5fa 배경·#2563eb 파랑·자체 선 SVG 아이콘·자체 드롭존)가 겹치지 않음.
- **아이콘·샘플 대조**: HTML 내 인라인 SVG 기본 도형 92종을 Lucide v1.96.0·Feather 4.29.2 아이콘과 대조해 정확 일치 0건. 로고·PWA 아이콘은 `assets/favicon.svg` 시안을 쓰며, `samples/*`(PDF 2종·이미지 4종·HWPX·HWP)는 모두 ‘가상·샘플’ 표기가 있는 체험용 파일로, 외부 사이트의 예시·이미지와 일치하는 항목을 찾지 못했습니다.
- **변경 (애매 항목을 우리 문구·표기로 정리)**
  1. 홈 히어로 헤드라인: `파일은 내 컴퓨터를 떠나지 않습니다.` → `올리지 않고, 내 브라우저에서 끝냅니다.` (같은 문장이 타 사이트들의 소제목·설명에 그대로 쓰이고 있어 교체)
  2. 헤더 슬로건(21개 페이지): `설치·가입·업로드 없이, 내 기기 안에서 바로` → 새 헤더 슬로건으로 교체(‘설치·가입·업로드 없이’ 조합이 타 한국 도구 사이트의 안내 문구와 겹침). 현행 문구는 `파일은 어디에도 올리지 않고, 작업은 이 기기에서만`(2026-12-31c 확정)
  3. 상표 안내 보강: PDF 도구 5종(`pdf-merge`·`pdf-split`·`pdf-edit`·`pdf-watermark`·`pdf-mask`) ‘알아두면 좋은 점’ 첫 항목에 Adobe·Acrobat·PDF 상표·독립 도구 안내, `csv-fix.html`에 Microsoft·Excel 안내, `hwpx-markdown.html`에 한글과컴퓨터·OpenAI·Anthropic·Notion·Obsidian·GitHub 안내, `about.html` 제휴·보증 고지에 상표 권리자 목록, `third-party-licenses.html`에 일반 상표 고지 추가.
  4. `test/verify.py`의 헤더 슬로건·홈 헤드라인 검사를 새 문구로 갱신.
- **유지**: 기능·규격·URL 경로·15종 도구명·색 조합·레이아웃·아이콘·샘플·라이브러리와 라이선스 16종 전문(버전·해시·파일 수는 현재 배포 파일과 일치 확인). `RIGHTS_INVENTORY.csv`는 기준 커밋 `9a074d7` 시점 스냅샷으로 그대로 둠.
- **한계**: 이 기록은 공개 화면·배포 파일 대조이며 독립 표절 감정·법률 검토가 아닙니다. 웹 검색·열람 시점의 공개 화면을 기준으로 했습니다.

## 추가 검토 — 2026-12-29c (영어 섹션 라벨 한국어화 · 상표·비제휴 고지 마무리 · 제작 기록 위치)

- **영어 병기 섹션 라벨 한국어화**: 홈(`index.html`)의 섹션 라벨 5개를 한국어만 남겼습니다 — 도구 15종 · WorkOnDevice만의 강점 · 크롬 확장프로그램 · 안심 원리 · 사용법과 자주 묻는 질문. 전 21개 HTML에서 영어 병기 섹션 라벨 0건.
- **상표·비제휴 고지**: `about.html` `#notice` 목록에 OpenAI(ChatGPT)·Anthropic(Claude)·Notion·Obsidian을 추가하고 ChatGPT·Claude·Notion·Obsidian 상표 문장을 보완했습니다. `index.html` `#why`(안심 원리) 섹션에 "어떤 회사·기관·서비스와도 제휴·보증 관계가 없는 독립 도구" 문단을 추가했고 `about.html` 소개 문단에도 같은 표현을 넣었습니다. `qr-generator.html`의 DENSO WAVE INCORPORATED 등록상표 안내(기존)는 그대로 유지합니다.
- **제작 기록 위치**: §3에 "제작·확인 기록 위치 (2026-12-29 정리)" 표를 추가하고, `about.html` 라이선스 표의 로고·아이콘·샘플 두 행과 `third-party-licenses.html`의 미해소 출처 표기를 `제작·확인 기록: CREDITS_AND_RIGHTS.md §3`으로 정리했습니다.
- **조사 항목(조사 시점 변경 없음 → 2026-12-30 개명)**: 확장프로그램 동명 확인(같은 이름의 다른 Chrome 확장프로그램 존재)과 운영자 실명·개인 이메일 노출 축소는 후보만 조사해 보고했고, 조사 시점에는 사이트·확장프로그램 이름과 운영자 표기를 바꾸지 않았습니다. 이어 2026-12-30 운영자 결정으로 확장프로그램 이름만 `FocusOnDevice (집중 모드 · 웹페이지 메모)`로 변경했습니다(운영자 표기·URL 경로·확장 ID·저장 키는 유지).
- **유지**: 홈 헤드라인·헤더 슬로건·홈 히어로 `.hero-note`("(광고·방문 통계 스크립트 요청은 별도)")·라이선스 16종·Liberation Sans 대응 소스와 SHA-256·마스킹 페이지 광고 스크립트 제외·모자이크 한계 고지.

## 추가 검토 — 2026-12-31 (캐시 버스팅 `20261231d` · 모바일 완성도 P0~P2 + 권리 보완)

- **문서**: [docs/asset-provenance.md](docs/asset-provenance.md)(로고·아이콘·샘플 제작 기록) · [docs/license-audit-2026-12-31.md](docs/license-audit-2026-12-31.md)(라이선스 최종 대조표) · [docs/trademark-wording-audit-2026-12-31.md](docs/trademark-wording-audit-2026-12-31.md)(상표 사용 문구 점검) · [docs/trademark-registry-check-2026-12-31.md](docs/trademark-registry-check-2026-12-31.md)(KIPRIS·USPTO·WIPO 직접 조회 기록).
- **자산 제작 기록**: 인라인 SVG 아이콘 151개 인스턴스 · 고유 SVG 34종 · 고유 기본 도형 92종(전부 HTML 안에 직접 작성한 stroke SVG · 출처 불명확 0건) · 로고/파비콘/PWA 아이콘 4파일(2026-12-25 AI 이미지 생성 시안 3종 중 운영자 선택 1안을 바탕으로 파비콘은 자체 SVG로 작성, PNG 3종은 Pillow LANCZOS 리샘플) · 가상 샘플 8종(`work/make_site_samples.py`·`work/hwpx-src`·`work/hwpd/gen_samples.py`). 개별 아이콘 작성 일자만 `기록 없음`.
- **라이선스 대조**: third-party-licenses.html 구성요소 13/13 · 라이선스 전문 16종 · 누락 0건(위 1~7절과 동일, 2026-12-31 재확인).
- **상표 사용 문구**: 제휴 아님 문구(about `#notice` · index `#why` · contact "제휴 여부")와 도구 페이지 상표 안내(PDF 5종 · csv-fix · hwpx-markdown · hwp-docx · qr-generator) 유지. 새 문구는 `qr-generator.html` 본문 하단 DENSO WAVE 고지뿐.
- **상표 등록부 직접 조회(2026-12-31)**: KIPRIS 국내 상표 — WORKONDEVICE 0건 · FOCUSONDEVICE 0건 · LOCAL PDF SHIELD 3건(동일 명칭 없음) / USPTO — WORKONDEVICE·FOCUSONDEVICE "No results found" · LOCAL PDF SHIELD는 단어 포함 14,474건(구문 일치 분리 불가) / WIPO Global Brand Database "Match exact expression" — 세 명칭 모두 "No results found!". 화면 없이 보낸 요청(영문 KIPRIS 502 · KIPRIS Plus API 인증키 필요 · USPTO AWS WAF · WIPO altcha)은 막힌 사실을 문서에 분리 기록. **법적 판단·등록 가능성 의견 아님.**
- **확장프로그램 표기 순서 통일(운영자 승인 지시)**: 영문 이름 우선 `<영문 이름> (<한글 설명>)` 형식으로 홈 카드·PDF 도구 5종 배너·about·README를 통일 — `Local PDF Shield (로컬 PDF 안심 편집기)` · `FocusOnDevice (집중 모드 · 웹페이지 메모)`. 확장 ID·스토어 링크·`data-ext` 값은 그대로. (크롬 웹스토어에 제출된 확장 이름 자체는 바꾸지 않았습니다 — PDF 확장 manifest 이름은 `로컬 PDF 안심 편집기 (Local PDF Shield)` 순서 그대로입니다.)
- **바뀌지 않은 것**: 푸터의 운영자 실명·문의 메일(`© 2026 WorkOnDevice · 운영자 박정준 · 문의 j2doc@naver.com`)은 이번 작업에서 임의로 삭제·수정하지 않았습니다(축소 후보안 3안은 [docs/footer-exposure-options-2026-12-31.md](docs/footer-exposure-options-2026-12-31.md)에 정리만 함).
- **바뀌지 않은 것(유지 확인)**: PDF 마스킹·이미지 가리기 0곳 저장 잠금(이번에 잠긴 버튼을 무채색 회색으로 더 분명히 표시 + 짧은 안내 문구 추가) · 마스킹 자동 검증 · 로컬 처리 고지 · 샘플 즉시 시험 · 한국어 제출 흐름 · HWP/HWPX·CSV 한국 특화 도구 · 라이선스 고지·출처 기록.

## 추가 검토 — 2026-12-31c (상단 헤더 문구 확정 `파일은 어디에도 올리지 않고, 작업은 이 기기에서만`)

- **헤더 슬로건 전면 교체**: 운영자 확정 문구 `파일은 어디에도 올리지 않고, 작업은 이 기기에서만`으로 21개 HTML(index·about·contact·privacy·404·third-party-licenses + 도구 15종)의 `<span class="header-slogan">`을 일괄 교체. 마크업은 `<span class="slogan-line">파일은 어디에도 올리지 않고,</span> <span class="slogan-line">작업은 이 기기에서만</span>` 두 조각.
- **PC(761px 이상)**: 로고 오른쪽·테마 스위치 왼쪽 한 줄 — `13px`·중간 회색(`#64748b`, 다크 `#94a3b8`)·세로 구분선 1px·헤더 높이 67px 유지. 768px에서도 테마 스위치와 겹침 0·말줄임 0.
- **모바일(760px 이하)**: 종전 `display: none` 숨김을 없애고 헤더 두 번째 줄(`order: 4`·`flex: 1 0 100%`·가운데 정렬·위쪽 구분선·`11.5px` 굵기 700)에 권장 줄바꿈 `파일은 어디에도 올리지 않고,` / `작업은 이 기기에서만` 두 줄로 표시. 320·390px에서 로고·`시스템|라이트|다크` 스위치·`☰` 버튼과 겹침 0, 헤더 높이 108px(`--header-h: 108px`, `scroll-padding-top: calc(var(--header-h) + 17px)`). 다크 모드 구분선 색 `#334155` 유지.
- **문구 정합(광고·분석 예외 고지와 분리)**: `privacy.html` 요약·본문에 `파일은 어디에도 올리지 않고, 작업은 이용자 기기에서만 이루어집니다` 문장과 2항 ‘전송 여부’의 `(어떤 외부 서버에도 업로드하지 않음)`을 보강. 광고·방문 통계 예외 안내(`광고·방문 통계·호스팅(GitHub Pages/Cloudflare)·이메일 문의(j2doc@naver.com)의 정보 처리는 아래에서 별도로 안내합니다`, 6항 광고·쿠키 절, 17개 페이지 AdSense·마스킹 2페이지 광고 제외)는 그대로 유지. 홈 헤드라인 `올리지 않고, 내 브라우저에서 끝냅니다.`·`about.html` `오로지 당신의 디바이스 안에서만 작업합니다.`·`.hero-note`(“광고·방문 통계 스크립트 요청은 별도”)는 새 문구와 어긋나지 않아 유지.
- **검증**: `test/verify.py` 상수 `HEADER_SLOGAN`을 새 문구로 갱신, 데스크톱 한 줄·모바일 두 줄(`slogan_mobile_ok`)·헤더 경계(760/761px)·390px 다크/라이트 18개 페이지 헤더 검사를 갱신하고 ZS-1~ZS-8(정적 21개 HTML 옛 문구 0건, privacy 분리, PC 1440, 모바일 390·320) 추가. 캐시 버스팅 `20261231d`.
- **바뀌지 않은 것**: 도메인(`workondevice.com`)·AdSense 게시자·계정·결제·푸터 운영자 실명/문의 메일·URL 경로·도구명·라이선스.

## 추가 검토 — 2026-12-31d (모바일 상단 문구 숨김 · 슬림 헤더 복원)

- **모바일(760px 이하) 헤더 슬로건 숨김**: 운영자 지시(상단 문구 수정 지시서 3번 "모바일에서는 이 문구를 표시하지 마세요. … 로고·메뉴만 남기세요")에 따라 `assets/styles.css`를 `@media (max-width: 760px) { .header-slogan { display: none; } }`로 되돌리고, 12-31c에 추가했던 모바일 두 번째 줄 슬로건 규칙(`order: 4`·`flex: 1 0 100%`·`11.5px` 굵기 700)과 `--header-h: 108px`·`scroll-padding-top` 보정을 제거했습니다. 모바일 헤더는 로고·테마 스위치·`☰` 메뉴만 한 줄이며 실측 높이는 65px(`--header-h: 67px`·`scroll-padding-top: 84px`)입니다.
- **PC(761px 이상)**: 확정 문구 `파일은 어디에도 올리지 않고, 작업은 이 기기에서만` 한 줄(로고 오른쪽·테마 스위치 왼쪽·`13px` 중간 회색·세로 구분선·헤더 67px)은 변경 없이 유지합니다.
- **문구 정합(광고·분석 예외 고지와 분리)**: `privacy.html`의 파일 처리 약속(`파일은 어디에도 올리지 않고, 작업은 이용자 기기에서만 이루어집니다`)과 광고·방문 통계 예외 고지 분리, `about.html`·홈 문구는 그대로 유지합니다(변경 없음).
- **검증**: `test/verify.py`의 모바일 슬로건 검사를 `slogan_mobile_hidden_ok`(display:none·폭·높이 0·헤더 64~67px·`--header-h: 67px`·`scroll-padding-top: 84px`·로고·테마 스위치·☰ 한 줄·겹침 0)로 교체하고 390px 다크/라이트 18개 페이지 헤더·390px 초슬림 푸터·760/761px 경계·리뉴얼 모바일 홈·ZB-1·ZS-1(모바일 숨김 규칙·인라인 CSS 일치 포함)·ZS-6·ZS-7을 갱신했습니다. 캐시 버스팅 `20261231d`.
- **바뀌지 않은 것**: 도메인(`workondevice.com`)·AdSense 게시자·계정·결제·푸터 운영자 실명/문의 메일·URL 경로·도구명·라이선스.

## 추가 검토 — 2026-12-31f (PWA 설치 배너 넘침 수정 — 레이아웃만 변경)

- **수정 내용**: PC(≥1100px) 홈에서 '홈 화면에서 앱처럼 열기(웹앱)' 배너가 우측 절반(최대 400px)의 고정 높이 78px 박스에 들어가 제목·설명이 위아래로 넘치고 제출 흐름(`2 개인정보 가리기`)과 겹치던 문제를 검색 행 아래 전폭 배너(자연 높이)로 내려 해결했습니다. PC에서 iOS 전용 안내 문구가 함께 표시되던 CSS 우선순위 문제도 고쳤습니다.
- **캐시 버스팅 `20261231f`**: 21개 HTML 인라인 CSS·`assets/styles.css`·`js/*.js`·`sw.js` VERSION 갱신.
- **바뀌지 않은 것**: 도메인·AdSense·계정·결제·푸터 운영자 실명/문의 메일·URL 경로·도구명·라이선스·문구(제목·설명·버튼)·로고.

## 추가 검토 — 2026-12-31e (로고 5-B1 교체 — 100% 자체 코드 SVG)

- **로고 교체**: 운영자(정준 님)가 2026-12-31 후보 3종 중 고른 **5-B1 클래식 밸런스**(단일 흰 문서 + 대형 자물쇠, 64×64 뷰박스, 도형 9개: `rect` 5·`path` 4, 플랫 컬러 `#2563eb`·`#ffffff`·`#dbeafe`·`#1d4ed8`, 그라디언트·외부 이미지·AI 생성물 미사용)를 `assets/favicon.svg`로 바이트 그대로 배치했습니다(1,501 B · SHA-256 `931a5f07e1c4ce0e903ea7a9c0640ced7fdbcdcf6f3211a5d8af99606fcc8939` · 후보 원본 `work/wod-logo-original-v4/option-5b1-balanced.svg`와 일치). 이전 2026-12-25 AI 이미지 생성 시안 1안 기반 아이콘은 배포에서 내렸습니다.
- **파생 아이콘 3종**: `assets/icon-512.png`(512×512 · 13,898 B) · `assets/icon-192.png`(192×192 · 5,267 B) · `assets/apple-touch-icon.png`(180×180 · 5,029 B)을 5-B1 SVG에서 다시 렌더했습니다(Chromium 2048px 벡터 렌더 → `#2563eb` 전면 배경 합성 → Pillow `LANCZOS`). 헤더·사이드바·푸터 `.logo-mark`는 `assets/favicon.svg` 이미지라 마크업 변경 없이 새 디자인이 반영됩니다.
- **캐시 버스팅 `20261231f`**: 21개 HTML·`js/*.js`·`sw.js` VERSION·`assets/styles.css`(인라인 CSS 재동기화) · `assets/styles.css`의 `.logo-mark` 주석을 5-B1로 갱신 · 레이아웃 규칙(PC 헤더 슬로건 한 줄·모바일 숨김 `20261231d`)은 변경 없음.
- **권리·출처 문서**: [docs/asset-provenance.md](docs/asset-provenance.md) §1(파일 표 해시·제작 방식), [docs/source-evidence-followup-2026-12-31.md](docs/source-evidence-followup-2026-12-31.md)(5-B1 행 추가, 이전 1안은 '이전·교체됨'으로 보존), `third-party-licenses.html` 문구를 5-B1로 정리했습니다.
- **단정하지 않는 것**: 이 기록은 배포 아이콘의 제작 방식이 자체 코드 SVG로 바뀌었다는 사실 확인입니다. 권리 분쟁 소지가 완전히 해소됐다거나 법적으로 안전하다는 판단이 아니며, 상표 등록부 조회의 부분 유사 후보와 이전 AI 생성 시안의 이용 조건 `미확인` 상태는 그대로 남아 있습니다.
- **바뀌지 않은 것**: 도메인(`workondevice.com`)·AdSense 게시자·계정·결제·푸터 운영자 실명/문의 메일·URL 경로·도구명·라이선스·레이아웃.


## 20270102a — 도구 페이지 고유 콘텐츠 보강

- 도구 15종 페이지의 사용 방법·실제 상황·결과 확인 항목·주의점·FAQ 문장을 새로 작성했습니다(외부 문장 인용 없음, 자체 작성).
- 새로 넣은 문장·구조화 데이터 모두 자체 작성이며, 기존 라이선스 표와 출처 기록(제3자 라이선스 16종·Liberation Sans 대응 소스·자산 제작 기록)은 바꾸지 않았습니다.
- 캐시 버스팅 20270102a · test/verify.py 정적 검사(20270102a 절) 추가.

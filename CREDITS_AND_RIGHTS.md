# WorkOnDevice — 배포 파일 · 라이선스 · 권리 대조표

최종 대조: 2026-12-24 (캐시 버스팅 `20261224a`)
대상: `workondevice.com` (GitHub `feelandbe-creator/safe-tool-box`, GitHub Pages + Cloudflare)
방법: 이 저장소에 **실제로 배포되는 파일**을 열어 버전 문자열·라이선스 고지·포함된 파일 목록을 직접 확인하고, `about.html`의 라이선스 표 및 `lib/` 안의 라이선스 전문과 1:1 대조했습니다.

---

## 1. 오픈소스 라이브러리 (배포 파일과 1:1 대조)

| 구성 요소 | 배포 파일 | 실제 버전 (파일에서 확인) | SHA-256 (앞 16자) | 라이선스 | 출처 | 라이선스 전문 위치 |
|---|---|---|---|---|---|---|
| **pdf-lib** | `lib/pdf-lib.esm.min.js` (523,374 B) | **1.17.1** (npm `pdf-lib-1.17.1.tgz`에서 설치한 ESM 브라우저 번들) | `e58dd9b7973ff564` | MIT | https://github.com/Hopding/pdf-lib | `lib/licenses/pdf-lib-LICENSE.md` |
| **PDF.js (pdfjs-dist)** | `lib/pdf.min.js` (474,284 B) | **6.5.438** · build `0a4153349` (`pdfjsVersion = 6.5.438`, `pdfjsBuild = 0a4153349`) | `3a88402882cfa3e7` | Apache-2.0 | https://github.com/mozilla/pdf.js | `lib/licenses/pdfjs-dist-LICENSE.txt` |
| **PDF.js 워커** | `lib/pdf.worker.min.js` (1,271,915 B) | **6.5.438** · build `0a4153349` | `1e64c8240e54735e` | Apache-2.0 | https://github.com/mozilla/pdf.js | `lib/licenses/pdfjs-dist-LICENSE.txt` |

### 라이브러리 번들·폴더에 함께 들어 있는 하위 구성요소

| 하위 구성요소 | 포함 위치 | 라이선스 | 확인 근거 |
|---|---|---|---|
| tslib | `lib/pdf-lib.esm.min.js` 내 번들 | Apache-2.0 | 파일 머리말 "Copyright (c) Microsoft Corporation… Apache License, Version 2.0" |
| pako (zlib inflate/deflate) | `lib/pdf-lib.esm.min.js` 내 번들 | MIT | 번들 내 `pako`·`inflate` 식별자 |
| @pdf-lib/standard-fonts (Helvetica 등 표준 글꼴 메트릭) | `lib/pdf-lib.esm.min.js` 내 번들 | MIT | npm `pdf-lib@1.17.1` 의존성 · 번들 내 `StandardFonts`·`Helvetica` |
| @pdf-lib/upng | `lib/pdf-lib.esm.min.js` 내 번들 | MIT | npm `pdf-lib@1.17.1` 의존성 (`@pdf-lib/upng` 1.0.x) |
| Adobe CMap 리소스 | `lib/cmaps/` (169개 파일) | BSD 계열 (Adobe Systems Incorporated, 1990–2009) | `lib/cmaps/LICENSE` |
| Foxit 표준 글꼴 (`FoxitFixed*`, `FoxitSerif*`, `FoxitSymbol`, `FoxitDingbats`) | `lib/standard_fonts/` (10개 `.pfb`) | BSD-3-Clause (PDFium Authors) | `lib/standard_fonts/LICENSE_FOXIT` |
| Liberation 표준 글꼴 (`LiberationSans-*`) | `lib/standard_fonts/` (4개 `.ttf`) | GPL v2 + 글꼴 예외(Embedding Exception) | `lib/standard_fonts/LICENSE_LIBERATION` |
| WASM 디코더: jbig2 (PDFium), openjpeg (BSD-2), qcms (MIT) | `lib/wasm/` (`jbig2.wasm` · `openjpeg.wasm` · `qcms_bg.wasm` 및 `*_nowasm_fallback.js`) | 각 파일 머리말 라이선스 | `lib/wasm/LICENSE_JBIG2`, `LICENSE_OPENJPEG`, `LICENSE_QCMS`, `LICENSE_PDFJS_*` |
| ICC 프로파일 (`CGATS001Compat-v2-micro.icc`) | `lib/iccs/` | CC0 1.0 | `lib/iccs/LICENSE` |

> `about.html`의 라이선스 표(7행)는 위 표의 주 항목(pdf-lib 1.17.1 · PDF.js 6.5.438 · 자체 구현 HWPX·Canvas·QR·Diff·JSON 파서·ZIP·로고·아이콘·샘플)과 문구·버전이 일치하며, 각주에 하위 구성요소(tslib, @pdf-lib/standard-fonts·upng, Adobe CMap, Foxit·Liberation, WASM 디코더, ICC 프로파일)의 라이선스 파일 경로를 명시했습니다.

---

## 2. 자체 구현 (외부 라이브러리·복사한 코드 없음)

| 구성 요소 | 배포 파일 | 내용 | 권리 |
|---|---|---|---|
| HWPX → Markdown 변환기 | `js/hwpx-converter.js`, `js/hwpx-markdown.js` | HWPX(ZIP+XML) 해제는 브라우저 내장 `DecompressionStream`, XML 분석은 `DOMParser`로 직접 구현. 표(colSpan 빈 칸 채움·셀 `<br>`·파이프 이스케이프), 각주(`[^N]`·`[^N]: …`), 제목·굵게·목록 규칙 자체 설계. | WorkOnDevice 자체 제작 |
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
| 로고(방패 체크) · 파비콘 | `assets/favicon.svg`, HTML 내 인라인 SVG | WorkOnDevice 자체 제작 (외부 아이콘 세트·이미지 사용 없음) |
| PWA 아이콘 | `assets/icon-192.png`, `assets/icon-512.png`, `assets/apple-touch-icon.png` | 자체 로고 SVG에서 `work/make_pwa_icons.py`로 생성 |
| 도구 카드·사이드바 아이콘 | 18개 HTML 내 인라인 SVG | WorkOnDevice 자체 제작 |
| 웹사이트 글꼴 | 없음 (외부 웹폰트 미로드) | 방문 기기의 시스템 글꼴 스택(`Pretendard`, `Apple SD Gothic Neo`, `Noto Sans KR`, `Malgun Gothic` 등) 사용 |
| PDF 워터마크 글자 | 저장 시에만 방문 기기의 시스템 한글 글꼴로 캔버스에 그림 | 별도 폰트 파일 배포 없음 |
| 가상 샘플 파일 | `samples/sample-application.pdf`, `sample-notice.pdf`, `sample-id-card.png`, `sample-photo.jpg`, `sample-scan.jpg`, `sample-logo.png`, `sample.hwpx` | WorkOnDevice 자체 제작. 모든 이름·번호·금액·기관은 **가상**이며 실제 개인정보·실제 기관과 무관. (`work/make_site_samples.py`로 생성) |
| 미리보기 스크린샷 | `preview-*.png` (저장소 루트, 사이트 배포에는 직접 쓰이지 않는 기록용) | WorkOnDevice 화면 캡처 |

---

## 4. 문구 · 콘텐츠 · 상표

- 사이트의 모든 설명·사용 방법·FAQ 문구는 WorkOnDevice를 위해 새로 작성했으며, 경쟁 사이트의 문장을 복사한 부분은 없습니다. 사실 관계(엑셀 BOM·데이터 가져오기, JSON.parse 정밀도 등)는 공개 문서와 자체 시험 결과를 근거로 정리했습니다.
- 도구의 기능 아이디어(PDF 병합·마스킹·워터마크 등)는 일반적인 기능이며, 화면·코드·문구·아이콘은 자체 구현입니다.
- `WorkOnDevice`는 이 사이트의 브랜드명입니다. 상표 출원·충돌 조사는 별도로 진행하지 않았습니다.
- 이전 브랜드(`세이프 로컬 툴` / `Safe Local Tool` / `safelocaltool.com`)는 2026-12-20에 중단·제거했으며, 현재 배포 파일에 남아 있지 않습니다.

---

## 5. 대조·검증 명령

```bash
# 버전 문자열 확인
grep -o "pdfjsVersion = [0-9.]*" lib/pdf.min.js
grep -o "pdfjsBuild = [0-9a-f]*" lib/pdf.min.js
# 라이선스 전문 존재 확인
ls lib/licenses lib/cmaps/LICENSE lib/standard_fonts/LICENSE_* lib/wasm/LICENSE_* lib/iccs/LICENSE
# 자체 검증(18개 페이지 + 14종 도구 + 오프라인 + 라이선스/문구 검사)
python3 test/verify.py
```

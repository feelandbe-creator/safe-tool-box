# 라이선스 고지 최종 대조 — 2026-12-31

- 대상: `workondevice.com` 배포 파일 (`feelandbe-creator/safe-tool-box` `main`, 캐시 버스팅 `20261231c`)
- 공개 고지 페이지: **https://workondevice.com/third-party-licenses.html** (제목 "오픈소스 · 제3자 라이선스 고지", `noindex` 없음, `sitemap.xml` 포함, 20개 HTML 푸터 6번째 링크, `sw.js` PRECACHE)
- 방법: `lib/` 아래 실제 배포 파일의 크기·SHA-256·머리말·버전 문자열을 다시 읽고, `third-party-licenses.html`(구성요소 표 13행 · 라이선스 전문 `<details>` 16개) · `about.html` 라이선스 표 · 도구 페이지 상표 안내와 1:1 대조했습니다.

## 1. 제3자 구성요소 최종 대조표 (13항목)

| # | 이름 | 버전 | 출처 | 라이선스 | 고지 위치 (공개) | 배포 파일 · 확인값 |
|---|---|---|---|---|---|---|
| 1 | pdf-lib | 1.17.1 | https://github.com/Hopding/pdf-lib | MIT (© 2019 Andrew Dillon) | third-party-licenses.html 1행 + 라이선스 전문(①) · about.html 라이선스 표 · `lib/pdf-lib.esm.min.js` 머리말 · `lib/licenses/pdf-lib-LICENSE.md` | `lib/pdf-lib.esm.min.js` 525,149 B · SHA-256 `99629f45a2359786…` |
| 2 | PDF.js (pdfjs-dist) 본체·워커 | 6.5.438 (build 0a4153349) | https://github.com/mozilla/pdf.js | Apache-2.0 (© 2024 Mozilla Foundation) | third-party-licenses.html 2행 + 전문(②) · about.html 표 · `lib/pdf.min.js`·`lib/pdf.worker.min.js` 머리말 `@licstart` · `lib/licenses/pdfjs-dist-LICENSE.txt` | `lib/pdf.min.js` 474,284 B `3a88402882cfa3e7…` · `lib/pdf.worker.min.js` 1,271,915 B `1e64c8240e54735e…` |
| 3 | tslib (pdf-lib 번들 내장) | 1.11.1 | https://github.com/Microsoft/tslib | Apache-2.0 (© Microsoft Corporation) | third-party-licenses.html 3행 + 전문 · about.html 각주 · `lib/pdf-lib.esm.min.js` 머리말 · `lib/licenses/tslib-LICENSE.txt` | pdf-lib 번들 안 |
| 4 | pako (pdf-lib 번들 내장) | 1.0.11 | https://github.com/nodeca/pako | **(MIT AND Zlib)** — 일반 코드 MIT(© 2014–2017 Vitaly Puzrin·Andrei Tuputcyn), `/lib/zlib` 포팅 Zlib(© 1995–2013 Jean-loup Gailly·Mark Adler 등) | third-party-licenses.html 4행 + 전문 · about.html 각주 · pdf-lib 머리말 · `lib/licenses/pako-LICENSE.txt` | pdf-lib 번들 안 |
| 5 | @pdf-lib/standard-fonts (pdf-lib 번들 내장) | 1.0.0 | https://github.com/Hopding/standard-fonts | MIT (© 2018 Andrew Dillon) | third-party-licenses.html 5행 + 전문 · about.html 각주 · pdf-lib 머리말 · `lib/licenses/pdf-lib-standard-fonts-LICENSE.txt` | pdf-lib 번들 안 |
| 6 | @pdf-lib/upng (pdf-lib 번들 내장) | 1.0.1 | https://github.com/Hopding/upng | MIT (© 2017 Photopea) | third-party-licenses.html 6행 + 전문 · about.html 각주 · pdf-lib 머리말 · `lib/licenses/pdf-lib-upng-LICENSE.txt` | pdf-lib 번들 안 |
| 7 | Adobe CMap 리소스 | — | PDF.js 배포본 `cmaps/` (© 1990–2009 Adobe Systems Incorporated) | BSD 계열 | third-party-licenses.html 7행 + 전문 · about.html 각주 · `lib/cmaps/LICENSE` | `lib/cmaps/` `.bcmap` 168개 + LICENSE |
| 8 | Foxit 표준 글꼴 (`Foxit*` 10종 `.pfb`) | — | PDF.js 배포본 `standard_fonts/` (© 2014 PDFium Authors) | BSD-3-Clause | third-party-licenses.html 8행 + 전문 · `lib/standard_fonts/LICENSE_FOXIT` | `lib/standard_fonts/Foxit*.pfb` 10개 |
| 9 | Liberation Sans (`LiberationSans-*` 4종 `.ttf`) | 1.07.4 | Red Hat, Inc. · 동일 사이트 대응 소스 `lib/sources/fonts-liberation_1.07.4.orig.tar.gz` | GPL v2 + Liberation 글꼴 예외 | third-party-licenses.html 9행 + 전문 · about.html 표·각주 · `lib/standard_fonts/LICENSE_LIBERATION` · 안내 `lib/licenses/LiberationSans-SOURCE.md` | `.ttf` 4개 · 소스 아카이브 2,937,949 B · SHA-256 `ad98b7498dc2992f…` |
| 10 | JBIG2 디코더 (WASM) | — | PDF.js 배포본 `wasm/` (© 2014 The PDFium Authors 등) | BSD-3-Clause (PDFium) · Apache-2.0 (PDF.js) | third-party-licenses.html 10행 + 전문 · `lib/wasm/LICENSE_JBIG2`·`LICENSE_PDFJS_JBIG2` | `lib/wasm/jbig2.wasm` · `jbig2_nowasm_fallback.js` |
| 11 | OpenJPEG (JPEG 2000 디코더, WASM) | — | https://github.com/uclouvain/openjpeg (© 2002–2014 UCL 등) | BSD-2-Clause | third-party-licenses.html 11행 + 전문 · `lib/wasm/LICENSE_OPENJPEG`·`LICENSE_PDFJS_OPENJPEG` | `lib/wasm/openjpeg.wasm` · `openjpeg_nowasm_fallback.js` |
| 12 | qcms (색 변환, WASM) | — | PDF.js 배포본 `wasm/` (© 2009–2024 Mozilla Corporation) | MIT | third-party-licenses.html 12행 + 전문 · `lib/wasm/LICENSE_QCMS`·`LICENSE_PDFJS_QCMS` | `lib/wasm/qcms_bg.wasm` |
| 13 | ICC 프로파일 (`CGATS001Compat-v2-micro.icc`) | — | PDF.js 배포본 `iccs/` | CC0 1.0 Universal | third-party-licenses.html 13행 + 전문 · `lib/iccs/LICENSE` | `lib/iccs/CGATS001Compat-v2-micro.icc` |

- **구성요소 13 / 13 이 third-party-licenses.html 표에 있음 · 라이선스 전문 `<details>` 16개**(위 13 + PDF.js/CMap/Foxit 등 원문 묶음) 모두 `<pre>` 원문 보유 · **누락 0건**.
- 파일 머리말 고지: `lib/pdf-lib.esm.min.js`(MIT 전문 + 번들 하위 구성요소 목록 + tslib Apache-2.0), `lib/pdf.min.js`·`lib/pdf.worker.min.js`(`@licstart` Apache-2.0 + Copyright 2024 Mozilla Foundation) 확인.
- 배포하지 않은 라이브러리(예: JSZip)는 third-party-licenses.html에 "사용하지 않습니다"로 명시 — 고지 대상 아님.

## 2. 글꼴

| 글꼴 | 배포 여부 | 라이선스 | 고지 위치 |
|---|---|---|---|
| Liberation Sans 1.07.4 (4종) | 배포(`lib/standard_fonts/`) | GPL v2 + 글꼴 예외 | third-party-licenses.html 9행 · about.html · `LICENSE_LIBERATION` · 대응 소스 `lib/sources/` |
| Foxit 표준 글꼴 10종 | 배포(`lib/standard_fonts/`) | BSD-3-Clause | third-party-licenses.html 8행 · `LICENSE_FOXIT` |
| 웹사이트 글꼴(Pretendard·Apple SD Gothic Neo·Noto Sans KR·Malgun Gothic 등) | **배포 안 함** — 방문 기기 시스템 글꼴 스택 | 해당 없음 | about.html 라이선스 표 |
| PDF 워터마크 글자 | 배포 안 함 — 저장할 때 기기의 시스템 글꼴로 캔버스에 그림 | 해당 없음 | about.html · third-party-licenses.html |

## 3. 자체 구현(제3자 아님) — 알고리즘·코드

| 구성 요소 | 배포 파일 | 라이선스 | 고지 위치 |
|---|---|---|---|
| HWPX → Markdown 변환기 | `js/hwpx-converter.js` · `js/hwpx-markdown.js` | 자체 제작(외부 라이브러리 없음 · 브라우저 내장 DecompressionStream·DOMParser) | about.html 표 · third-party-licenses.html "자체 구현" 목록 |
| HWP·HWPX → DOCX 변환 엔진 | `js/hwp-docx-engine.js` · `js/hwp-docx.js` | 자체 제작 | about.html · third-party-licenses.html |
| QR 코드 인코더 (ISO/IEC 18004) | `js/qr-encoder.js` | 자체 제작 | about.html · third-party-licenses.html · qr-generator.html DENSO WAVE 상표 고지 |
| 텍스트·JSON 비교(Diff)·무손실 JSON 파서 | `js/text-diff.js` | 자체 제작 | about.html · third-party-licenses.html |
| ZIP 묶기(STORE)·CRC-32 | `js/core.js` | 자체 제작(JSZip 미사용) | about.html · third-party-licenses.html |
| 이미지 가리기·압축·변환·선명화 | `js/image-*.js` | 자체 제작(Canvas·순수 JS) | about.html · third-party-licenses.html |
| PDF 도구 화면 로직(5종) | `js/pdf-merge.js`·`pdf-split.js`·`pdf-mask.js`·`pdf-watermark.js`·`pdf-pageedit.js` | 자체 제작(pdf-lib·PDF.js 호출) | about.html · third-party-licenses.html |
| CSV 복구·글자수 세기·사이트 공통 스크립트·스타일 | `js/csv-fix.js`·`text-clean.js`·`assets/site.js`·`assets/styles.css` | 자체 제작 | about.html · third-party-licenses.html |
| 로고·아이콘·가상 샘플 | `assets/` · `samples/` | 자체 제작(샘플은 가상 데이터) | about.html · third-party-licenses.html · `docs/asset-provenance.md` |
| 사운드 | 없음 | 사용 안 함 | about.html · third-party-licenses.html |

- 브라우저 내장 API(Canvas, File, TextDecoder/TextEncoder, DecompressionStream, DOMParser)는 브라우저 기능이며 배포 라이브러리가 아닙니다 — about.html 표에 기재.

## 4. 도구 페이지별 추가 고지

| 도구 페이지 | 추가 고지 |
|---|---|
| PDF 도구 5종 | Adobe·Acrobat·PDF 상표·비제휴 안내(알아두면 좋은 점) + 로컬 PDF 확장프로그램 배너 |
| `csv-fix.html` | Microsoft·Excel 상표·비제휴 안내 |
| `hwpx-markdown.html` | 한글과컴퓨터·OpenAI·Anthropic·Notion·Obsidian·GitHub 상표·비제휴 안내 |
| `hwp-docx.html` | 한컴·마이크로소프트 비제휴 안내 |
| `qr-generator.html` | DENSO WAVE INCORPORATED 등록상표 안내 — '알아두면 좋은 점' 첫 항목 + **본문 하단(푸터 바로 위, 20261231c)** |
| `third-party-licenses.html` | 13개 구성요소 표·전문 16종·일반 상표 고지·고지 정정 요청 |

## 5. 검증 명령 · 결과

```bash
# 13개 구성요소가 라이선스 페이지에 모두 있는지
for k in 'pdf-lib' 'PDF.js (pdfjs-dist)' 'tslib' 'pako' '@pdf-lib/standard-fonts' '@pdf-lib/upng' 'Adobe CMap' 'Foxit' 'Liberation Sans' 'JBIG2' 'OpenJPEG' 'qcms' 'ICC'; do
  grep -q "$k" third-party-licenses.html && echo "OK $k" || echo "MISSING $k"; done
grep -c '<details class="lic-details">' third-party-licenses.html   # 16
sha256sum lib/pdf-lib.esm.min.js lib/pdf.min.js lib/pdf.worker.min.js lib/sources/fonts-liberation_1.07.4.orig.tar.gz
```

- 2026-12-31 대조 결과: **13/13 OK · MISSING 0 · `<details>` 16 · `test/verify.py` 전수 통과(결과는 보고 참고)**.
- 상태 표기: **고지 대조 완료** · 라이브러리 코드·버전의 업스트림 동일성에 대한 독립 감사 아님 · 법적 의견 아님.

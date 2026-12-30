# 상표 사용 문구 점검 — 2026-12-31

대상: `workondevice.com` 배포 HTML 21개(`index`·`about`·`contact`·`privacy`·`404`·`third-party-licenses` + 도구 15종)의 **화면에 보이는 본문 텍스트**(`<body>` 안, `<script>`·`<style>`·`<svg>` 제거 후)에서 타사 이름·상표가 나오는 페이지를 자동 스캔하고, 제휴 아님 문구의 위치를 대조했습니다. 캐시 버스팅 `20261231a`.

## 1. 원칙

- 타사 이름·상표는 **기능 설명·파일 형식 안내에 필요한 최소한**으로만 쓰고(예: "PDF", "엑셀에서 안 깨지는 CSV", "HWPX → DOCX"), 로고·아이콘·브랜드 색을 빌려 쓰지 않습니다.
- **제휴·보증·공식 앱 아님** 문구를 홈·소개·문의에 두고, 상표가 나오는 도구 페이지에는 해당 상표의 권리자와 독립 도구임을 밝힙니다.
- 새 문구·이름은 특정 사이트를 떠올리게 하지 않도록 일반 기능 설명으로 씁니다.

## 2. 제휴 아님 · 상표 고지 위치 (공개 페이지)

| 위치 | 문구(화면 표시 그대로) |
|---|---|
| `about.html` `#notice` "제휴·보증 고지 (공식 앱 아님)" | "WorkOnDevice는 개인 운영자가 만든, 어떤 회사·기관·서비스와도 제휴·보증 관계가 없는 독립 도구입니다. 이 사이트에서 이름이 언급되거나 파일 형식·기능이 관련된 어떤 회사·기관·서비스와도 제휴·보증·공식 앱 관계가 없습니다 — 예: Google(AdSense·Chrome 웹스토어), GitHub, Cloudflare, NAVER(메일), 한글과컴퓨터(HWP·HWPX), Microsoft(Excel·Word), Adobe(PDF), Mozilla(PDF.js), OpenAI(ChatGPT), Anthropic(Claude), Notion, Obsidian, 각국 정부·공공기관." + "사이트에 표시되는 서비스·제품 이름과 상표는 각 권리자의 소유이며, 기능 설명을 위해 사실대로 언급할 목적으로만 사용합니다. 예: Adobe·Acrobat·PDF(Adobe Systems Incorporated), Microsoft·Excel·Word(Microsoft Corporation), 한글·HWP·HWPX(한글과컴퓨터), Google·Chrome·Android(Google LLC), Apple·iPhone·Safari(Apple Inc.), QR코드(DENSO WAVE INCORPORATED)는 각 권리자의 상표 또는 등록상표입니다. ChatGPT는 OpenAI의, Claude는 Anthropic의…" |
| `index.html` `#why` (안심 원리) | "WorkOnDevice는 Google·OpenAI·Anthropic·한글과컴퓨터·Microsoft·Adobe를 비롯한 어떤 회사·기관·서비스와도 제휴·보증 관계가 없는 독립 도구입니다. 제품 이름과 상표는 각 권리자의 소유이며 기능 설명을 위해 사실대로 표기합니다." |
| `contact.html` 운영 정보 표 "제휴 여부" | "어떤 회사·기관·서비스와도 제휴·보증·공식 앱 관계가 없습니다(독립 운영)" |
| PDF 도구 5종(`pdf-merge`·`pdf-mask`·`pdf-watermark`·`pdf-split`·`pdf-edit`) '알아두면 좋은 점' 첫 항목 | "상표 안내 — Adobe·Acrobat·PDF는 Adobe Systems Incorporated의 상표 또는 등록상표입니다. 이 도구는 Adobe와 제휴·보증 관계가 없는 독립 도구입니다." |
| `csv-fix.html` '알아두면 좋은 점' | "상표 안내 — Microsoft·Excel은 Microsoft Corporation의 상표 또는 등록상표입니다. 이 도구는 Microsoft와 제휴·보증 관계가 없는 독립 도구입니다." |
| `hwpx-markdown.html` '알아두면 좋은 점' | 한글과컴퓨터(HWP·HWPX)·OpenAI(ChatGPT)·Anthropic(Claude)·Notion·Obsidian·GitHub 관련 상표·비제휴 안내 |
| `hwp-docx.html` 본문 | 한컴·마이크로소프트와 제휴·보증 관계가 없는 독립 도구(상표는 각 사 소유) 안내 |
| `qr-generator.html` '알아두면 좋은 점' + **본문 하단(푸터 바로 위, 20261231a 추가)** | "상표 안내 — QR코드는 일본 및 여러 나라에서 DENSO WAVE INCORPORATED의 등록상표입니다. 상표권자의 안내"(https://www.qrcode.com/ko/faq.html) |
| `third-party-licenses.html` | 구성요소별 저작권자·출처·라이선스 + 일반 상표 고지 + "고지 정정 요청" 아래 DENSO WAVE 등록상표 안내 |
| `index.html` 크롬 확장프로그램 카드 | `Local PDF Shield (로컬 PDF 안심 편집기)` · `FocusOnDevice (집중 모드 · 웹페이지 메모)` — "Chrome 웹스토어"는 설치 경로를 사실대로 안내할 목적으로만 사용 |

## 3. 타사 이름이 화면에 나오는 페이지 목록 (2026-12-31 스캔)

| 타사 이름·상표 | 나오는 페이지 (본문 등장 횟수) | 쓰임 |
|---|---|---|
| Adobe · Acrobat | about(4) · index(1) · PDF 도구 5종(각 3) · third-party-licenses(10) | PDF 형식·상표 고지 |
| 한글과컴퓨터 · 한컴 | about(3) · hwp-docx(6) · hwpx-markdown(1) · index(1) · third-party-licenses(1) | HWP·HWPX 형식·상표 고지 |
| Microsoft · 마이크로소프트 | about(5) · csv-fix(3) · hwp-docx(6) · index(1) · third-party-licenses(11) | Excel·Word 형식·상표 고지 |
| Excel · 엑셀 | csv-fix(26) · about(5) · hwp-docx(2) · index(12) · 그 밖의 페이지(각 1~2) | "엑셀에서 안 깨지는 CSV" 등 기능 설명 · 상표 고지 |
| Word · 워드 | hwp-docx(17) · about(1) · index(3) · 404(1) | DOCX(워드 호환) 설명 |
| Google | about(9) · privacy(14) · index(2) · 도구 페이지(1~2) · third-party-licenses(4) | AdSense·Chrome 웹스토어·방문 통계 사실 안내 |
| Chrome · 크롬 | about(4) · index(5) · contact(1) · PDF 도구 5종(각 1) · third-party-licenses(1) · 그 밖의 페이지 | "Chrome 확장프로그램", "Chrome 웹스토어에서 설치" |
| GitHub | privacy(7) · about(3) · hwpx-markdown(1) | 로그인·호스팅 사실 안내 |
| Cloudflare | privacy(11) · about(5) · index(1) · image-mask(1) · pdf-mask(1) | 호스팅·통계 사실 안내 |
| NAVER · 네이버 | about(1) · privacy(1) · qr-generator(1) | 메일 안내·QR 예시 |
| Mozilla · PDF.js · pdf-lib | about · third-party-licenses · index(1) · pdf-edit/pdf-split/pdf-watermark(1~4) | 라이브러리 라이선스 안내 |
| OpenAI(ChatGPT) · Anthropic(Claude) | about(2) · hwpx-markdown(6) · index(1) | AI에 붙여넣기 설명 · 상표 고지 |
| Notion · Obsidian | about(3) | 상표 고지 |
| DENSO WAVE | qr-generator(2) · third-party-licenses(1) · about(1) | QR 상표 고지 |
| JSZip · Liberation · Foxit | third-party-licenses · about | 라이브러리 목록·라이선스 |

- 경쟁 도구 사이트 이름(iLovePDF·Smallpdf·Diffchecker 등)은 **화면에 0건**(2026-12-29 모방·복제 전수 점검 때 걷어냄).
- `robots.txt`·`sitemap.xml`·`README.md`·`CREDITS_AND_RIGHTS.md` 등 비화면 문서는 이 스캔 대상이 아닙니다.

## 4. 점검 결과

- 타사 이름이 나오는 **도구 페이지 10개**(PDF 도구 5종 · csv-fix · hwpx-markdown · hwp-docx · qr-generator · third-party-licenses)에 모두 해당 상표·비제휴 안내가 있습니다.
- 제휴 아님 문구가 **홈·소개·문의 3곳**에 모두 있습니다.
- 이번 수정(20261231a)에서 타사 이름을 새로 늘리거나 줄인 곳은 없습니다. 새로 추가한 문구는 QR 페이지 하단의 DENSO WAVE 상표 고지(기존 문장 병기)뿐입니다.
- 이 문서는 문구 점검이며 법적 의견이 아닙니다. 상표 등록부 직접 조회는 [trademark-registry-check-2026-12-31.md](trademark-registry-check-2026-12-31.md)에 분리해 기록했습니다.

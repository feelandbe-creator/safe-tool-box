# WorkOnDevice — 자산 제작 기록 (asset provenance)

작성일: 2026-12-31 (캐시 버스팅 `20261231f`) · 대상: `workondevice.com` 배포 파일 (`feelandbe-creator/safe-tool-box`, `main`)
목적: 로고·아이콘·샘플 파일마다 **제작 방식 · 제작일 · 원본 경로**를 남기고, 기록이 없는 항목은 숨기지 않고 `기록 없음`으로 적습니다.

## 0. 요약 (자산 목록 수 ↔ 기록 항목 수)

| 자산 묶음 | 목록 수 | 기록 항목 수 | 기록 없음 | 비고 |
|---|---:|---:|---:|---|
| 로고·파비콘·PWA 아이콘 (벡터 1 + PNG 3) | 4 | 4 | 0 | 2026-12-31 100% 자체 코드 기하학 SVG **5-B1 클래식 밸런스**(운영자 선택)로 교체 → PNG 3종은 이 SVG를 Chromium으로 렌더·LANCZOS 축소. 2026-12-25 AI 생성 시안 1안 기반 아이콘은 배포에서 제외 |
| 인라인 SVG 아이콘 (HTML 내) | 151개 인스턴스 · 고유 SVG 34종 · 고유 기본 도형 92개 | 34 (고유 SVG 기준) | 34 (개별 작성 일자만 기록 없음 — 제작 방식·원본 경로는 HTML 파일 자체) | 외부 아이콘 세트·아이콘 폰트·CDN 사용 0건. 2026-12-29 Lucide v1.96.0·Feather 4.29.2 대조 정확 일치 0건 |
| 가상 샘플 파일 (`samples/`) | 8 | 8 | 0 | 모두 직접 작성한 테스트 데이터(가상 이름·번호·금액·기관) |
| 기록용 미리보기 스크린샷 (`preview-*.png`) | 61 (저장소 루트) | 묶음 1 | 0 | `test/verify.py` 등 자체 캡처 산출물 · 사이트 기능에는 쓰이지 않음 |
| 제3자 라이브러리·글꼴 (`lib/`) | 13 구성요소 | 별도 문서 | 0 | [license-audit-2026-12-31.md](license-audit-2026-12-31.md) 참고 |
| 사운드(오디오) 자산 | 0 | — | — | 사용 안 함 |

- **출처가 불명확한 아이콘: 0건**. 2026-12-31 로고·파비콘·PWA 아이콘 4파일을 100% 자체 코드 SVG(5-B1)로 교체해 이전 AI 이미지 생성 시안 기반 아이콘은 배포에서 제외했습니다. 인라인 SVG는 모두 이 사이트 HTML 안에 직접 작성한 도형이며, 외부 파일·아이콘 세트에서 가져온 것이 없습니다.
- **기록 없음으로 남긴 항목**: 인라인 SVG 아이콘 34종의 **개별 작성 일자**(사이트 제작 기간 2026-12-19~2026-12-27 중 HTML을 쓰면서 함께 작성, 개별 일자 미기록). 제작 방식(자체 작성)과 원본 경로(해당 HTML 파일)는 기록되어 있습니다.

> **표 읽는 법 — '기록 없음 0건'은 목록 기입 상태입니다.** 위 표의 `기록 없음 0건`은 이 목록에 자산마다 제작 방식·제작일·원본 경로 칸이 비어 있지 않다는 뜻(목록 기입 완료)이며, 원본의 권리 관계가 확인·정리되었다는 뜻이 아닙니다. **원본 권리 확인 상태는 별도**로 [원본 증빙 확인표](source-evidence-followup-2026-12-31.md)에 적습니다(확인 / 부분 확인 / 미확인). 원본 파일·해시·재현 결과는 2026-12-31에 다시 계산했고, 배포에서 제외된 이전 2026-12-25 이미지 생성 시안의 당시 이용 조건과 인라인 SVG의 개별 작성 이력은 아직 `미확인`입니다.

## 1. 로고 · 파비콘 · PWA 아이콘

| 항목 | 제작 방식 | 제작일 | 원본 경로 · 근거 |
|---|---|---|---|
| 로고 시안 (현재) | **5-B1 클래식 밸런스** — 100% 자체 코드 기하학 SVG(64×64 뷰박스, 단일 흰 문서 + 대형 자물쇠, 도형 9개: `rect` 5 · `path` 4). 플랫 컬러 4색(`#2563eb` 배경 · `#ffffff` · `#dbeafe` 도그이어 · `#1d4ed8` 가로줄·자물쇠), 외부 이미지·AI 생성물·그라디언트 미사용. 파이썬 생성기 `work/wod-logo-original-v4/gen_svgs.py`로 후보 3종(5-B1·5-B2·5-B3)을 만들어 운영자(정준 님)가 **5-B1**을 선택 | 2026-12-31 | `work/wod-logo-original-v4/option-5b1-balanced.svg` (1,501 B · SHA-256 `931a5f07e1c4ce0e903ea7a9c0640ced7fdbcdcf6f3211a5d8af99606fcc8939`) · 후보 기록 `work/wod-logo-original-v4/MANIFEST.md` |
| 사이트 로고(`.logo-mark`) | 위 5-B1 SVG를 `assets/favicon.svg`로 **바이트 그대로** 배치(원본과 SHA-256 일치)해 21개 HTML에서 `<img>`로 사용 | 2026-12-31 | `assets/favicon.svg` (아래 표) · 21개 HTML의 `.logo-mark` |
| 파비콘 | `assets/favicon.svg` (위 5-B1 SVG와 같은 파일) | 2026-12-31 | `assets/favicon.svg` · `manifest.webmanifest` |
| PWA 아이콘 3종 | `assets/favicon.svg`를 Chromium(Playwright headless)으로 2048×2048 벡터 렌더 → SVG 배경색 `#2563eb`로 모서리까지 채운 전면(full-bleed) 마스터 합성 → Pillow `LANCZOS`로 512·192·180px 축소. 스크립트 `work/wod-logo-5b1/render_icons.py` | 2026-12-31 | `assets/icon-512.png` · `assets/icon-192.png` · `assets/apple-touch-icon.png` · 마스터 `work/wod-logo-5b1/master-2048-fullbleed.png` (53,946 B · SHA-256 `1405e51113bfe4fa514be8b8a5ff7af751d32a055ad732c6f6ca966b5e179e8c`) |
| (이전) 로고 1안 — 교체됨 | 2026-12-25 `media-generation`(AI 이미지 생성) 시안 3종 중 운영자 선택 1안(`icon-wod-1.png`)을 바탕으로 `assets/favicon.svg`를 작성하고 PNG 3종을 리샘플 → **2026-12-31 5-B1 교체로 배포 파일에서 제외**(기록만 보존) | 2026-12-25 (2026-12-31 교체) | `attachments/2026-12-25/icon-wod-1.png` · `icon-wod-2.png` · `icon-wod-3.png`(미사용) · 이전 해시는 [원본 증빙 확인표](source-evidence-followup-2026-12-31.md) |

### 파일 대조 (크기 · SHA-256 앞 16자)

| 파일 | 크기 | SHA-256 | 제작 방식 | 제작일 | 원본 경로 |
|---|---:|---|---|---|---|
| `assets/favicon.svg` | 1,501 B | `931a5f07e1c4ce0e…` | 자체 코드 SVG 5-B1(64×64, 단일 흰 문서·대형 자물쇠, 도형 9개, 플랫 컬러, 그라디언트·이미지·AI 생성물 0) — 후보 원본과 바이트 동일 | 2026-12-31 | `work/wod-logo-original-v4/option-5b1-balanced.svg` (SHA-256 일치) · `work/wod-logo-original-v4/gen_svgs.py` · 20261231f 배포 |
| `assets/icon-512.png` | 13,898 B | `d572f1362fb2a494…` | `favicon.svg`를 2048px로 렌더한 전면 배경(`#2563eb`) 마스터를 Pillow `LANCZOS`로 512px 축소 | 2026-12-31 | `assets/favicon.svg` · `work/wod-logo-5b1/render_icons.py` · `master-2048-fullbleed.png` |
| `assets/icon-192.png` | 5,267 B | `f08b22ccfc91153a…` | 같은 마스터를 Pillow `LANCZOS`로 192px 축소 | 2026-12-31 | `assets/favicon.svg` · `work/wod-logo-5b1/render_icons.py` · `master-2048-fullbleed.png` |
| `assets/apple-touch-icon.png` | 5,029 B | `6358203c9fd950a8…` | 같은 마스터를 Pillow `LANCZOS`로 180px 축소 | 2026-12-31 | `assets/favicon.svg` · `work/wod-logo-5b1/render_icons.py` · `master-2048-fullbleed.png` |
| `samples/sample-application.pdf` | 117,803 B | `601fa647298f9782…` | 가상 신청서 PDF(2쪽, 개인정보 없음) — Python으로 직접 작성한 테스트 데이터 | 2026-12-24 | `work/make_site_samples.py` |
| `samples/sample-notice.pdf` | 105,278 B | `7d4b1f56dec849c5…` | 가상 안내문 PDF(1쪽, 개인정보 없음) — 직접 작성한 테스트 데이터 | 2026-12-24 | `work/make_site_samples.py` |
| `samples/sample-id-card.png` | 35,631 B | `61fec4893c2884ba…` | 가상 신분증 이미지(모든 이름·번호 가상) — 직접 작성한 테스트 데이터 | 2026-12-24 | `work/make_site_samples.py` |
| `samples/sample-photo.jpg` | 113,490 B | `a96dad1f8a3319be…` | 가상 풍경 사진(JPG 1800×1200) — 직접 작성한 테스트 데이터 | 2026-12-24 | `work/make_site_samples.py` |
| `samples/sample-scan.jpg` | 28,845 B | `fe93d9a4fe02a3fb…` | 가상 문서 스캔(어둡고 흐린 스캔) — 직접 작성한 테스트 데이터 | 2026-12-24 | `work/make_site_samples.py` |
| `samples/sample-logo.png` | 6,170 B | `f3cc1a6278822fa0…` | 가상 로고(투명 PNG 600×450) — 직접 작성한 테스트 데이터 | 2026-12-24 | `work/make_site_samples.py` |
| `samples/sample.hwpx` | 1,436 B | `8a2555ce5364837e…` | HWPX 체험용 샘플(가상 문서) — 직접 작성한 테스트 데이터 | 2026-12-19 | `work/hwpx-src/sample/sample.hwpx`(SHA-256 일치) |
| `samples/sample.hwp` | 3,584 B | `5e12d0adb7633b14…` | HWP 5.0 체험용 샘플(가상 문서, 제목·본문·가로 병합 표) — 직접 작성한 테스트 데이터 | 2026-12-29 | `work/hwpd/gen_samples.py` → `work/hwpd/sample.hwp`(SHA-256 일치) |

> 2026-12-31 현재 배포 아이콘 4파일은 모두 `assets/favicon.svg`(5-B1 자체 코드 SVG)에서 나왔습니다. 세 PNG는 같은 2048px 마스터에서 각각 LANCZOS로 축소했고, SVG의 둥근 배경(rx 14/64)은 웹 표시용이며 PNG는 OS가 모서리를 마스킹하는 홈 화면 아이콘 규격에 맞춰 같은 브랜드 블루로 전면을 채웠습니다. 이전 2026-12-25 AI 생성 시안 1안 기반 아이콘(1,033 B `bf362cc7…` · 172,950 B `69ff8cc9…` · 22,889 B `faa04470…` · 20,026 B `6e0e51f1…`)은 배포에서 내렸고 기록은 [원본 증빙 확인표](source-evidence-followup-2026-12-31.md)에 남깁니다. 이 교체는 아이콘의 제작 방식을 자체 코드 SVG로 바꿨다는 사실 기록이며, 권리 관계가 완전히 정리됐거나 법적으로 안전하다는 판단은 아닙니다.

## 2. 인라인 SVG 아이콘 92개 기본 도형 — 고유 SVG 34종

- **인스턴스 151개** = 21개 HTML 본문에 들어 있는 `<svg>` 요소 수.
- **고유 SVG 34종** = 내부 마크업이 같은 아이콘을 묶은 수.
- **고유 기본 도형 92개** = 위 34종 안의 `<path>`·`<rect>`·`<circle>`·`<line>`·`<polyline>`·`<polygon>`·`<ellipse>` 요소를 문자열 기준으로 묶은 수(2026-12-29 모방·복제 전수 점검에서 대조한 "92종"과 같은 기준).
- 제작 방식: 모두 이 사이트 HTML 안에 직접 작성한 **stroke 기반 인라인 SVG**(`fill="none"`, `stroke="currentColor"`). 외부 아이콘 세트·아이콘 폰트·스프라이트·CDN 요청 0건.
- 원본 경로: 각 HTML 파일 자체(아래 표의 페이지). 별도 원본 이미지 파일 없음.
- 제작일: **기록 없음**(개별 아이콘 일자 미기록 — 사이트 HTML을 쓰면서 2026-12-19~12-27에 함께 작성).

| ID | 키(내부 마크업 해시) | 인스턴스 | 기본 도형 | 쓰이는 페이지 | 제작 방식 | 제작일 | 원본 경로 |
|---|---|---:|---:|---|---|---|---|
| I-01 | `svg-a0d505f6` | 21 | 4 | `404.html`, `about.html`, `contact.html`, `csv-fix.html`, `hwp-docx.html`, `hwpx-markdown.html`, `image-compress.html`, `image-convert.html`, `image-enhance.html`, `image-mask.html`, `index.html`, `pdf-edit.html`, `pdf-mask.html`, `pdf-merge.html`, `pdf-split.html`, `pdf-watermark.html`, `privacy.html`, `qr-generator.html`, `text-clean.html`, `text-diff.html`, `third-party-licenses.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-02 | `svg-6eee5e99` | 14 | 2 | `csv-fix.html`, `hwpx-markdown.html`, `image-compress.html`, `image-convert.html`, `image-enhance.html`, `image-mask.html`, `pdf-edit.html`, `pdf-mask.html`, `pdf-merge.html`, `pdf-split.html`, `pdf-watermark.html`, `qr-generator.html`, `text-clean.html`, `text-diff.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-03 | `svg-da821e75` | 10 | 4 | `image-mask.html`, `index.html`, `pdf-edit.html`, `pdf-mask.html`, `pdf-merge.html`, `pdf-split.html`, `pdf-watermark.html`, `text-clean.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-04 | `svg-2ec9a7ee` | 9 | 3 | `csv-fix.html`, `hwp-docx.html`, `hwpx-markdown.html`, `image-mask.html`, `index.html`, `text-clean.html`, `text-diff.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-05 | `svg-3e583904` | 9 | 3 | `hwp-docx.html`, `hwpx-markdown.html`, `index.html`, `pdf-edit.html`, `pdf-mask.html`, `pdf-merge.html`, `pdf-split.html`, `pdf-watermark.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-06 | `svg-583694f4` | 9 | 4 | `csv-fix.html`, `image-compress.html`, `image-convert.html`, `image-enhance.html`, `image-mask.html`, `index.html`, `text-clean.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-07 | `svg-8b5ca82f` | 9 | 4 | `csv-fix.html`, `hwpx-markdown.html`, `image-compress.html`, `image-convert.html`, `index.html`, `qr-generator.html`, `text-clean.html`, `text-diff.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-08 | `svg-9c6b674d` | 8 | 3 | `csv-fix.html`, `image-compress.html`, `index.html`, `pdf-edit.html`, `pdf-merge.html`, `pdf-split.html`, `pdf-watermark.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-09 | `svg-73bd5e17` | 7 | 4 | `image-compress.html`, `image-convert.html`, `image-enhance.html`, `image-mask.html`, `index.html`, `pdf-mask.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-10 | `svg-b5d19626` | 6 | 4 | `index.html`, `pdf-edit.html`, `pdf-mask.html`, `pdf-merge.html`, `pdf-watermark.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-11 | `svg-fde1df6a` | 6 | 5 | `image-convert.html`, `image-enhance.html`, `index.html`, `qr-generator.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-12 | `svg-b36082fe` | 5 | 3 | `pdf-edit.html`, `pdf-mask.html`, `pdf-merge.html`, `pdf-split.html`, `pdf-watermark.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-13 | `svg-7c37e419` | 4 | 6 | `hwpx-markdown.html`, `index.html`, `text-diff.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-14 | `svg-96271d1e` | 4 | 3 | `index.html`, `qr-generator.html`, `text-diff.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-15 | `svg-97f41958` | 4 | 5 | `index.html`, `pdf-split.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-16 | `svg-0b8de251` | 3 | 2 | `image-enhance.html`, `index.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-17 | `svg-b0e3c2ab` | 3 | 4 | `hwp-docx.html`, `index.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-18 | `svg-ff6e2494` | 3 | 7 | `index.html`, `qr-generator.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-19 | `svg-63238e87` | 2 | 3 | `hwp-docx.html`, `index.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-20 | `svg-05e92a51` | 1 | 3 | `image-enhance.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-21 | `svg-12dd70bb` | 1 | 5 | `hwp-docx.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-22 | `svg-18df75dd` | 1 | 4 | `hwp-docx.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-23 | `svg-249db606` | 1 | 4 | `index.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-24 | `svg-2c6338e2` | 1 | 2 | `index.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-25 | `svg-4e8553cb` | 1 | 3 | `pdf-mask.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-26 | `svg-83d93a2d` | 1 | 4 | `csv-fix.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-27 | `svg-9319029b` | 1 | 4 | `pdf-edit.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-28 | `svg-9b3f6b7a` | 1 | 4 | `pdf-watermark.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-29 | `svg-bf141710` | 1 | 3 | `hwpx-markdown.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-30 | `svg-c6c738f6` | 1 | 3 | `pdf-merge.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-31 | `svg-d33acfa9` | 1 | 3 | `image-enhance.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-32 | `svg-df038d4c` | 1 | 3 | `image-mask.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-33 | `svg-e78e6339` | 1 | 3 | `index.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |
| I-34 | `svg-f12474ce` | 1 | 2 | `qr-generator.html` | 자체 작성 인라인 SVG(stroke, currentColor) | 기록 없음 — 사이트 HTML 작성 시 함께 작성(2026-12-19~12-27) | 해당 HTML 파일 안(이 표의 페이지) |

## 3. 가상 샘플 파일 (`samples/` 8종)

- 모두 **직접 작성한 테스트 데이터**입니다. 사람 이름·주민번호·계좌번호·금액·기관·회사명은 전부 가상이며 실제 개인정보·실제 기관과 무관합니다.
- 생성 스크립트(`work/make_site_samples.py`·`work/hwpd/gen_samples.py`)와 산출물을 확인하고, 빈 작업 폴더에서 다시 실행해 재현 결과를 대조했습니다(2026-12-31). PNG·JPG 4종과 `sample.hwp`는 바이트 동일, PDF 2종은 크기·본문·렌더링 동일(파일 ID만 다름). 자세한 해시·결과는 [원본 증빙 확인표](source-evidence-followup-2026-12-31.md).

| 파일 | 만든 방법 | 생성일 | 생성 스크립트 / 원본 경로 |
|---|---|---|---|
| `samples/sample-application.pdf` | 가상 신청서 2쪽(Python으로 작성) | 2026-12-24 10:04 | `work/make_site_samples.py` |
| `samples/sample-notice.pdf` | 가상 안내문 1쪽 | 2026-12-24 10:04 | `work/make_site_samples.py` |
| `samples/sample-id-card.png` | 가상 신분증 이미지 | 2026-12-24 10:04 | `work/make_site_samples.py` |
| `samples/sample-photo.jpg` | 가상 풍경 사진 1800×1200 | 2026-12-24 10:04 | `work/make_site_samples.py` |
| `samples/sample-scan.jpg` | 가상의 어둡고 흐린 문서 스캔 | 2026-12-24 10:04 | `work/make_site_samples.py` |
| `samples/sample-logo.png` | 가상 로고(투명 PNG) | 2026-12-24 10:04 | `work/make_site_samples.py` |
| `samples/sample.hwpx` | 가상 사업 계획 문서(HWPX) | 2026-12-19 18:30 | `work/hwpx-src/sample/sample.hwpx` (SHA-256 `8a2555ce…` 일치) |
| `samples/sample.hwp` | 가상 문서(HWP 5.0, 제목·본문·가로 병합 표) | 2026-12-29 | `work/hwpd/gen_samples.py` → `work/hwpd/sample.hwp` (SHA-256 `5e12d0ad…` 일치) |

> `test/samples/`(비배포)의 검증용 샘플은 `test/make_fixtures.py`·`test/gen_hwp_samples.py`로 만든 테스트 데이터이며 사이트 배포 파일이 아닙니다.

## 4. 기록용 스크린샷 · 기타

| 자산 | 기록 |
|---|---|
| `preview-*.png` (저장소 루트) | `test/verify.py`와 화면 점검 스크립트가 캡처한 자체 화면 스크린샷. 사이트 기능에는 쓰지 않는 기록용. |
| `assets/site.js`, `assets/styles.css` | 자체 작성 코드(제3자 코드 아님). |
| `lib/**` | 제3자 라이브러리·글꼴 — [license-audit-2026-12-31.md](license-audit-2026-12-31.md) 참고. |
| 웹폰트 | 없음 — 방문 기기의 시스템 글꼴 스택만 사용(배포 글꼴 파일 없음). |

## 5. 검증 명령

```bash
# 인라인 SVG 수 · 고유 SVG · 고유 기본 도형(92)
python3 - <<'PY'
import re, glob
s=set(); u=set(); n=0
for f in glob.glob('*.html'):
    t=open(f,encoding='utf-8').read()
    for m in re.finditer(r'<svg\b[^>]*>(.*?)</svg>', t, re.S):
        n+=1; u.add(re.sub(r'\s+',' ',m.group(1)).strip())
        for e in re.findall(r'<(?:path|rect|circle|line|polyline|polygon|ellipse)\b[^>]*>', m.group(1)): s.add(re.sub(r'\s+',' ',e))
print('svg', n, 'unique', len(u), 'shapes', len(s))
PY
# 샘플·아이콘 파일 해시
sha256sum assets/favicon.svg assets/icon-192.png assets/icon-512.png assets/apple-touch-icon.png samples/*
```

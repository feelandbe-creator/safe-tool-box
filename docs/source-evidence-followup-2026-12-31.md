# WorkOnDevice 원본 증빙 확인표 — 2026-12-31

[자산 제작 목록](asset-provenance.md)은 배포 파일의 제작 방식·날짜·원본 경로를 기록한다. 아래는 그 기록과 별도로, 제3자가 확인 가능한 **원본 파일·생성 서비스·이용 조건** 증빙의 상태를 분리한 표다. 문서의 기록 수가 0건 누락이라는 말은 저작권 비침해나 독립 창작이 입증됐다는 뜻이 아니다.

- **2026-12-31 10:33~10:58 KST (피클 확인 작업)**: 작업 공간의 실제 파일을 찾아 크기·SHA-256을 다시 계산하고, 생성 스크립트를 빈 작업 폴더에서 재실행해 재현 여부를 확인했으며, 라이브 배포본(`https://workondevice.com/`)의 글꼴·라이선스·소스 파일을 내려받아 대조했다. 원본 파일·전체 증빙 표는 공개 저장소에 넣지 않고 운영자 비공개 위치에 둔다.
- **2026-12-31 (로고 5-B1 교체)**: 운영자가 고른 5-B1 클래식 밸런스 SVG(`work/wod-logo-original-v4/option-5b1-balanced.svg`, 1,501 B · SHA-256 `931a5f07e1c4ce0e903ea7a9c0640ced7fdbcdcf6f3211a5d8af99606fcc8939`)를 `assets/favicon.svg`로 그대로 배치하고, 이 SVG에서 `assets/icon-512.png` · `icon-192.png` · `apple-touch-icon.png`를 다시 렌더했습니다. 아래 표에서 2026-12-25 AI 생성 시안 1안 기반 아이콘은 "이전·교체됨"으로 표시했습니다.
- **이 문서나 PR 병합은 권리 확인 완료를 뜻하지 않는다.** 아래 "확인"은 파일 존재·해시 일치·재현 일치 같은 사실 확인이며, 법적 판단(비침해·등록 가능성·상업 이용 안전)이 아니다.

## 1. 이번에 확인한 사실

| 대상 | 확인 결과 (2026-12-31 KST) | 상태 |
|---|---|---|
| (이전·교체됨) 로고 시안 `attachments/2026-12-25/icon-wod-1.png` (작업 공간 경로, 비공개 보관) | 547,614 B · 1024×1024 RGB PNG · SHA-256 `1ef9529ff38e1b2a0127c2ad933da98a72646008c82399a9de114f507e83f49e`. 사본 `downloads/icon-wod-1.png` 해시 동일. 2026-12-25 17:22 KST에 피클 앱의 이미지 생성 기능으로 영문 텍스트 설명에서 생성되어 저장되었고, 같은 날 운영자가 1안으로 선택. 별도 입력 이미지·타사 소재를 넣었다는 기록 없음. **2026-12-31 배포 아이콘을 5-B1 자체 코드 SVG로 교체해 이 시안은 배포 파일에 쓰이지 않음** | 확인 (생성물 이용 조건은 미확인 · 배포 미사용) |
| (이전·미사용) 시안 2·3안 `icon-wod-2.png` · `icon-wod-3.png` | 792,386 B · SHA-256 `fe7764b0…557669` / 722,082 B · SHA-256 `2e9ce6f1…ea2db8`. 같은 시각에 같은 기능으로 생성. 배포 파일 없음 | 확인 (미사용) |
| 배포 PWA 아이콘 `assets/icon-512.png` · `icon-192.png` · `apple-touch-icon.png` (2026-12-31 5-B1) | 13,898 B `d572f136…1f4ecf7e` · 5,267 B `f08b22cc…a1e66518e` · 5,029 B `6358203c…7f439a8`. `assets/favicon.svg`(5-B1 SVG)를 Chromium(Playwright headless)으로 2048×2048 벡터 렌더 → SVG 배경색 `#2563eb`로 전면 합성한 마스터(`work/wod-logo-5b1/master-2048-fullbleed.png`, 53,946 B · SHA-256 `1405e511…b5e179e8c`)를 Pillow `LANCZOS`로 각 512·192·180px로 축소. 스크립트 `work/wod-logo-5b1/render_icons.py`(2,220 B · SHA-256 `786bdc9d…2bfe1ab4`) | 확인 (파생물 · 자체 코드 SVG에서 렌더) |
| (이전·교체됨) 배포 PWA 아이콘 `assets/icon-512.png` · `icon-192.png` · `apple-touch-icon.png` | 172,950 B `69ff8cc9…42ce1e` · 22,889 B `faa04470…aec951` · 20,026 B `6e0e51f1…642895`. `icon-wod-1.png`를 Pillow `LANCZOS`로 각 512·192·180px로 줄인 결과와 **픽셀 단위로 동일**(평균·최대 차이 0). 2026-12-25 적용 작업은 저장된 스크립트 파일 없이 실행한 리샘플 명령으로 만들었고, 위 리샘플을 다시 수행해 바이트 동일 결과를 확인했다 | 확인 (2026-12-31 교체로 배포 제외 · 기록 보존) |
| `work/make_pwa_icons.py` (작업 공간, 저장소 밖) | 2,014 B · SHA-256 `b3b13e32…fba54`. 2026-12-20에 **이전** 아이콘(방패·체크 SVG)을 만들던 스크립트로 `icon-wod-1.png`를 입력으로 쓰지 않는다. 현재 배포 아이콘의 생성 스크립트가 아니므로 [제작 기록](asset-provenance.md)의 해당 표기를 정정했다 | 확인 (현재 아이콘과 무관) |
| `assets/favicon.svg` | 1,501 B · SHA-256 `931a5f07e1c4ce0e903ea7a9c0640ced7fdbcdcf6f3211a5d8af99606fcc8939`. 2026-12-31 운영자가 고른 **5-B1 클래식 밸런스** 자체 코드 기하학 SVG(`work/wod-logo-original-v4/option-5b1-balanced.svg` · 도형 9개 · 플랫 컬러 · 외부 이미지·AI 생성물·그라디언트 0)를 바이트 그대로 배치 — 원본과 SHA-256 일치 | 확인 (자체 코드 SVG) |
| (이전·교체됨) `assets/favicon.svg` | 1,033 B · SHA-256 `bf362cc7…7e23d3`. 2026-12-25에 1안 도안을 보고 64×64 벡터로 다시 작성(커밋 `bffbb7e`). 외부 SVG·아이콘 세트 사용 기록 없음 | 확인 (자체 작성) |
| `samples/` 8종과 생성 스크립트 `work/make_site_samples.py`(9,579 B `ee3701a0…c4f16379`) · `work/hwpd/gen_samples.py`(28,959 B `b2ede5f1…41d402`) | 스크립트 실물과 SHA-256을 확인하고 빈 작업 폴더에서 재실행함. PNG·JPG 4종은 **바이트 동일**, PDF 2종(`sample-application.pdf`·`sample-notice.pdf`)은 크기·쪽수·본문·렌더링이 같고 trailer의 파일 ID만 다름(실행마다 달라지는 값). `sample.hwp`는 재실행 결과가 **바이트 동일**(`5e12d0ad…bed1ce`). `sample.hwpx`는 `work/hwpx-src/sample/sample.hwpx`와 SHA-256 일치(`8a2555ce…5df1d2`). 모두 가상 데이터 | 확인 (재현됨) |
| 인라인 SVG 아이콘 34종 · 사이트 코드 | 사이트는 2026-12-19 피클(AI)이 대화 안에서 만들며 첫 커밋을 남겼고, 2026-12-27까지 같은 방식으로 수정했다. 개별 SVG의 작성 일자·참고 자료는 기록 없음. Git 기록은 2026-12-19 첫 커밋부터이며 그 이전의 별도 저장소·템플릿 사용 기록은 확인되지 않음(없었다는 증명은 아님) | 부분 확인 (개별 이력 미확인) |
| 제3자 라이브러리·글꼴 | [라이선스 대조](license-audit-2026-12-31.md) 참고. `lib/` 아래 제3자 구성요소가 있으며, 자체 구현으로 분류한 코드·SVG·샘플과 구분한다 | 확인 |

## 2. 배포 글꼴 (Liberation Sans 1.07.4) 라이브 확인 — 2026-12-31 10:33~10:36 KST

`https://workondevice.com/` 라이브 응답을 받아 로컬 저장소(`main`, `20261231d`)와 대조했다. 모두 **HTTP 200**.

| 경로 | 크기 | SHA-256 (라이브 = 로컬) | 대조 |
|---|---:|---|---|
| `lib/standard_fonts/LiberationSans-Regular.ttf` | 139,512 B | `f8ace1f892b2bd9dc1792ba7f097fa7588f84fed48321480e04de5390828221f` | 문서 기록·저장소 값과 일치 |
| `lib/standard_fonts/LiberationSans-Bold.ttf` | 137,052 B | `361c61b82d575c5c35fd9157fda8b0194bcfcd0d88ea8521a4fb5dd53d33dddc` | 일치 |
| `lib/standard_fonts/LiberationSans-Italic.ttf` | 162,036 B | `832b4406dbef23628800d3aaad21048534ac84d7e3ad955be83b8172ed8ef512` | 일치 |
| `lib/standard_fonts/LiberationSans-BoldItalic.ttf` | 135,124 B | `a224075ac17495ad0a3af3bc0a419ac0704a8b3fd1095456201fb9b095fc281d` | 일치 |
| `lib/standard_fonts/LICENSE_LIBERATION` | 22,154 B | `d2c4d5b3e115a519cb58eb691aa64538397e2611f9ebe801392cf9667997e7dc` | 로컬과 일치 |
| `lib/sources/fonts-liberation_1.07.4.orig.tar.gz` | 2,937,949 B | `ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406` | 기록값(`LiberationSans-SOURCE.md`)과 일치 |
| `lib/licenses/LiberationSans-SOURCE.md` | 10,025 B | `c157ab07e259a8e7ef4be329f6fe9a9440c575358e88549377be88c6fd29df1a` | 로컬과 일치 |

- TTF 4개의 name 테이블 `Version 1.07.4`, 글리프 681개, 저작권 고지 동일 — 문서 기록과 일치.
- 같은 파일을 PDF.js 배포 패키지(`pdfjs-dist@6.5.438` `standard_fonts/`)에서 받아 SHA-256을 비교해 **바이트 동일**임을 확인했다(수정하지 않은 원본).
- PDF.js 버전: 라이브 `lib/pdf.min.js`·`lib/pdf.worker.min.js` 모두 로컬과 해시 일치(`3a884028…072440` · `1e64c824…2d2aa`), `pdfjsVersion = 6.5.438`. `lib/pdf-lib.esm.min.js`도 해시 일치(`99629f45…c09d42`).
- 라이브 `third-party-licenses.html`(HTTP 200)에 `lib/sources/fonts-liberation_1.07.4.orig.tar.gz` 링크 6곳, `lib/licenses/LiberationSans-SOURCE.md` 링크 5곳이 그대로 있어 안내 링크도 유효하다.
- 글꼴 파일은 변경되지 않았다 — 이번 확인으로 파일 수정이나 배포 변경은 하지 않았다.

## 3. 남은 미확인 — 증빙 보강이 필요한 항목

| 대상 | 아직 필요한 자료 |
|---|---|
| (배포 미사용) 이전 로고 시안 1안(2026-12-25 AI 생성 · 2026-12-31 교체) | 지금 배포 아이콘에는 쓰이지 않지만, 다시 쓰려면 이미지 생성 서비스의 **당시 적용** 이용 조건이 필요(현재 약관으로 대체하지 않고 별도 보관). 생성 기록: 어느 날(2026-12-25) 어느 기능(피클 앱 이미지 생성)으로 만들었다는 사실은 확인되지만, 계정 내 생성 이력·작업 ID 문서는 확보하지 못함 |
| 미사용 시안 2·3안 | 지속 보관 여부는 운영자 보관 정책에 따름 |
| 인라인 SVG 34종 | 개별 작성 일자·참고 자료. 현재 남은 기록은 최초 커밋(2026-12-19) 이후의 Git 이력뿐이며, 이것만으로 과거의 독립 창작을 증명하지는 않는다 |
| `samples/` PDF 2종 | 바이트 해시는 재실행마다 달라지므로(파일 ID) 재현 증빙은 "크기·본문·렌더링 동일"로 기록 |
| 상표 | [등록부 조회 기록](trademark-registry-check-2026-12-31.md)의 부분 유사 후보(09류 `Work On` 등)에 대한 법률 검토 |

**운영자 확인 요청 (비공개 보관):** 위 저장소 밖 파일들의 실제 보관 경로, SHA-256, 제작자/촬영자, 입력·참조 자료, 생성 서비스와 당시 약관 또는 계정 내 생성 기록. 작업 파일을 공개 저장소에 올릴 필요는 없으나, 운영자가 복구 가능한 비공개 위치에 원본과 증빙을 함께 보관한다. 외부 자료를 사용했다면 사용 허락 범위도 기록한다. 찾지 못한 자료는 추정해 보강하지 말고 '미확인'으로 남겨 사용 여부를 재평가한다.

상표명칭 직접 조회와 부분 유사 후보는 [등록부 조회 기록](trademark-registry-check-2026-12-31.md)에 있다. 정확한 이름 검색 결과 0건은 유사상표 또는 상업 이용 안전 판정이 아니다.

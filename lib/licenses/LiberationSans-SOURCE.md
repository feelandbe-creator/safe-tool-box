# Liberation Sans 1.07.4 — 라이선스 · 원본 소스 제공 안내

WorkOnDevice는 `lib/standard_fonts/`에 Liberation Sans 1.07.4 글꼴 파일 4개를 배포합니다.
이 문서는 그 글꼴의 버전·저작권·라이선스와 **외부 원본 소스 참고 경로**를 밝힙니다.

## 1. 배포 파일과 버전

| 파일 (`lib/standard_fonts/`) | 크기 | SHA-256 |
|---|---|---|
| `LiberationSans-Regular.ttf` | 139,512 B | `f8ace1f892b2bd9dc1792ba7f097fa7588f84fed48321480e04de5390828221f` |
| `LiberationSans-Bold.ttf` | 137,052 B | `361c61b82d575c5c35fd9157fda8b0194bcfcd0d88ea8521a4fb5dd53d33dddc` |
| `LiberationSans-Italic.ttf` | 162,036 B | `832b4406dbef23628800d3aaad21048534ac84d7e3ad955be83b8172ed8ef512` |
| `LiberationSans-BoldItalic.ttf` | 135,124 B | `a224075ac17495ad0a3af3bc0a419ac0704a8b3fd1095456201fb9b095fc281d` |

- **버전: 1.07.4** — 글꼴 파일의 name 테이블 `Version 1.07.4`(4개 파일 모두). PDF.js 6.5.438의 `external/standard_fonts/README.md`도 이 파일들을 "the unmodified upstream release of Liberation Sans **1.07.4**"로 명시합니다.
- **저작권 고지**: `Copyright (c) 2007 Red Hat, Inc. All rights reserved. LIBERATION is a trademark of Red Hat, Inc.` (글꼴 메타데이터: Original Designer Steve Matteson · Ascender Corporation, 2007)
- **라이선스**: **GNU General Public License v2 + Liberation 글꼴 예외(Liberation Font Exception)** — 전문은 `lib/standard_fonts/LICENSE_LIBERATION` (1.07.4 소스 배포본의 `License.txt`와 `COPYING`을 합친 원문 그대로). 라이선스 안내: https://fedoraproject.org/wiki/Licensing:LiberationFontLicense
- 참고: Liberation 2.00 이상은 SIL Open Font License 1.1이지만, 이 사이트의 파일은 그보다 앞선 **1.07.4(GPL v2 + 글꼴 예외)**입니다.

## 2. 배포 경로 (PDF.js 6.5.438 포함분)

- pdfjs-dist **6.5.438** (build `0a4153349`) npm 패키지의 `standard_fonts/` 폴더에 들어 있는 4개 파일과 **바이트 단위로 동일**합니다(SHA-256 위 표와 같음). 수정하지 않고 그대로 `lib/standard_fonts/`에 두고 사이트 도메인에서 로컬로 제공합니다.
- PDF.js 원본 저장소(빌드 `0a4153349`): https://github.com/mozilla/pdf.js/tree/0a4153349dc473ba950fc17941c5ca7eda43c1de/external/standard_fonts
- 해당 폴더의 라이선스 안내 README: https://github.com/mozilla/pdf.js/blob/0a4153349dc473ba950fc17941c5ca7eda43c1de/external/standard_fonts/README.md
- 쓰임: 사이트의 웹페이지 표시용 웹폰트가 아니라, PDF.js가 PDF를 열 때 **비내장(non-embedded) 표준 글꼴을 대신 그리는 로컬 글꼴 데이터**입니다(`js/core.js`의 `standardFontDataUrl: standard_fonts/`).

## 3. 외부 원본 소스 참고 경로

배포하는 글꼴 파일은 수정하지 않은 Liberation Sans 1.07.4 원본 바이너리이므로, 대응 소스(corresponding source)는 업스트림 1.07.4 소스 배포본 그대로입니다.

- **1.07.4 원본 소스 (FontForge `.sfd` + 빌드 스크립트 `Makefile`·`scripts/`)** — `liberation-fonts-1.07.4.tar.gz` (2,937,949 B, SHA-256 `ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406`)
  - Debian 소스 아카이브(2014-04-18 업스트림 배포본을 그대로 보존): https://deb.debian.org/debian/pool/main/f/fonts-liberation/fonts-liberation_1.07.4.orig.tar.gz
  - 들어 있는 라이선스 원문: `License.txt`(Liberation 라이선스·예외), `COPYING`(GPL v2 전문), `AUTHORS` — `lib/standard_fonts/LICENSE_LIBERATION`과 동일 내용입니다.
- **업스트림 저장소 (Liberation 1.07 계열)**: https://github.com/liberationfonts/liberation-1.7-fonts
  - 1.07.4 릴리스 커밋: https://github.com/liberationfonts/liberation-1.7-fonts/commit/dbeb786b4ede1eaec2ec5cb8d3b75d21641e2a35
  - 저장소 기본 브랜치는 이후 1.07.5로 갱신되어 있으므로, 1.07.4에 정확히 대응하는 소스는 위 소스 배포본을 기준으로 합니다.
- 라이선스 안내 페이지: https://fedoraproject.org/wiki/Licensing:LiberationFontLicense

## 4. 문서 삽입 예외와 글꼴 파일 재배포의 구분

- **문서 삽입 예외 (Liberation Font Exception (a))**: 이 글꼴을 사용해 만든 문서에 글꼴 전체 또는 변형하지 않은 부분을 삽입(embed)해도, 그 글꼴 때문에 문서 자체가 GPL v2 적용 대상이 되지는 않습니다. 즉 사용자가 이 도구로 만든 PDF는 글꼴 저작권 때문에 GPL이 되지 않습니다.
- **사이트의 글꼴 파일 재배포**: WorkOnDevice는 글꼴 파일 자체를 `lib/standard_fonts/`에 두고 웹사이트로 배포합니다. 문서 삽입 예외는 이 **재배포**를 면제하지 않으므로, GPL v2에 따라 저작권 고지·라이선스 전문(`lib/standard_fonts/LICENSE_LIBERATION`)과 외부 원본 소스 참고 경로(위 3절)를 함께 안내합니다. WorkOnDevice는 글꼴 파일을 수정하지 않았습니다.

## 5. 소스 제공 방식 검토 — 2026-12-29

현재 저장소에는 위 소스 아카이브가 없고 외부 링크만 있습니다. 이 링크 안내만으로 GPL v2 제3조 이행이 완료되었다고 단정하지 않습니다. 배포자는 바이너리에 대응하는 수정 가능한 전체 소스와 빌드 파일을 확보·대조한 후 같은 배포 위치에서 지속 제공하는 방식을 우선 검토해야 합니다. 외부 서버를 사용할 경우 제공 유지 약정 등 해당 방식의 충족 여부를 확인해야 합니다. 문서 삽입 예외는 글꼴 파일 자체의 배포 의무를 없애지 않습니다.

완료 조건: 위 아카이브 확보 → 해시와 버전/라이선스/빌드 파일 확인 → `lib/sources/` 등 같은 사이트에서 다운로드 제공 → 이 문서 및 공개 라이선스 페이지의 링크 갱신 → 배포 후 실제 다운로드 검증. 이번 문서 수정은 소스 배포 완료를 의미하지 않습니다.

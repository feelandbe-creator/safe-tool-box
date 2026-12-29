# Liberation Sans 1.07.4 — 라이선스 · 대응 소스 제공 안내

WorkOnDevice는 `lib/standard_fonts/`에 Liberation Sans 1.07.4 글꼴 파일 4개를 배포합니다.
이 문서는 그 글꼴의 버전·저작권·라이선스와 **대응 소스(corresponding source) 직접 제공 경로**를 밝힙니다.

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

## 3. 대응 소스 — 동일 사이트 `lib/sources/` 직접 제공 (2026-12-29 완료)

배포하는 글꼴 파일은 수정하지 않은 Liberation Sans 1.07.4 원본 바이너리이므로, 대응 소스는 업스트림 1.07.4 소스 배포본 그대로입니다. WorkOnDevice는 이 아카이브를 새로 내려받아 크기·해시·내부 파일을 대조한 뒤, **같은 사이트의 `lib/sources/`에서 직접 내려받을 수 있게** 두었습니다.

- **자체 제공 파일**: `lib/sources/fonts-liberation_1.07.4.orig.tar.gz`
  - 다운로드 URL: https://workondevice.com/lib/sources/fonts-liberation_1.07.4.orig.tar.gz
  - 크기: **2,937,949 B** (약 2.8 MiB) · SHA-256 `ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406`
  - 출처: Debian 소스 아카이브 https://deb.debian.org/debian/pool/main/f/fonts-liberation/fonts-liberation_1.07.4.orig.tar.gz (2014-04-18 업스트림 `liberation-fonts-1.07.4.tar.gz` 배포본을 그대로 보존). WorkOnDevice가 올린 파일은 이 주소에서 새로 내려받은 원본과 바이트 단위로 동일합니다(크기·SHA-256 일치).
  - 압축을 풀면 최상위 폴더는 `liberation-fonts-1.07.4/`이고, 다음이 들어 있습니다(총 28개 항목).
    - **글꼴 원본 소스(FontForge `.sfd`, 16개)**: `src/LiberationSans-{Regular,Bold,Italic,BoldItalic}.sfd` — 배포 중인 `lib/standard_fonts/LiberationSans-*.ttf` 4개의 대응 원본. 같은 계열의 `LiberationSansNarrow-*` · `LiberationSerif-*` · `LiberationMono-*` `.sfd` 12개도 함께 들어 있습니다.
    - **빌드 파일**: `Makefile`(`VER = 1.07.4`, `fontforge -script scripts/fontexport.pe -ttf ...`), `scripts/fontexport.pe`, `scripts/sfd2ttf.pe`, `scripts/ttf2sfd.pe`
    - **라이선스·고지 원문**: `License.txt`(Liberation 라이선스·예외), `COPYING`(GPL v2 전문), `AUTHORS`, `README`, `ChangeLog`, `TODO`
- **검증 기록 (2026-12-29)**
  - 내려받은 아카이브: HTTP 200 · 2,937,949 B · SHA-256 `ad98b749…a5406` — `lib/licenses/LiberationSans-SOURCE.md`·`CREDITS_AND_RIGHTS.md`에 기록된 값과 일치.
  - `License.txt` + `COPYING`은 `lib/standard_fonts/LICENSE_LIBERATION`과 같은 전문입니다(`LICENSE_LIBERATION`에는 사이에 구분선과 `The text of the GNU General Public License, version 2, referenced above:` 안내 한 줄만 추가).
  - `src/LiberationSans-{Regular,Bold,Italic,BoldItalic}.sfd` 4개 모두 헤더 `Version: 1.07.4`, `Copyright: Copyright (c) 2007 Red Hat, Inc. All rights reserved. LIBERATION is a trademark of Red Hat, Inc.`
  - 배포 중인 TTF 4개(name 테이블 `Version 1.07.4`, 글리프 681개)의 글리프 이름이 모두 대응 `.sfd`에 있습니다(대응 `.sfd`에는 TTF로 내보내지 않은 대체 글리프가 몇 개 더 있습니다).
  - 이 작업 환경에는 FontForge가 없어 `.sfd`에서 TTF를 다시 빌드해 바이트까지 비교하지는 않았습니다. 배포 파일은 업스트림 1.07.4 무수정 빌드(PDF.js 6.5.438 `standard_fonts/`와 바이트 동일)이며, WorkOnDevice는 글꼴 파일을 수정하지 않았습니다.
  - 아카이브 크기(2.8 MiB)는 GitHub 파일 한도(100 MB)보다 충분히 작아 저장소에 함께 둡니다. 서비스 워커 `sw.js`의 오프라인 미리 캐시(`PRECACHE`)에는 넣지 않았습니다(오프라인 첫 설치 용량을 늘리지 않기 위함이며, 온라인에서 같은 사이트 주소로 내려받을 수 있습니다).
- **업스트림 참고 링크 (같은 내용의 외부 원본)**
  - Debian 소스 아카이브: https://deb.debian.org/debian/pool/main/f/fonts-liberation/fonts-liberation_1.07.4.orig.tar.gz
  - 업스트림 저장소 (Liberation 1.07 계열): https://github.com/liberationfonts/liberation-1.7-fonts
    - 1.07.4 릴리스 커밋: https://github.com/liberationfonts/liberation-1.7-fonts/commit/dbeb786b4ede1eaec2ec5cb8d3b75d21641e2a35
    - 저장소 기본 브랜치는 이후 1.07.5로 갱신되어 있으므로, 1.07.4에 정확히 대응하는 소스는 위 소스 배포본을 기준으로 합니다.
  - PDF.js 6.5.438 배포본: https://github.com/mozilla/pdf.js/tree/0a4153349dc473ba950fc17941c5ca7eda43c1de/external/standard_fonts
  - 라이선스 안내 페이지: https://fedoraproject.org/wiki/Licensing:LiberationFontLicense

## 4. 문서 삽입 예외와 글꼴 파일 재배포의 구분

- **문서 삽입 예외 (Liberation Font Exception (a))**: 이 글꼴을 사용해 만든 문서에 글꼴 전체 또는 변형하지 않은 부분을 삽입(embed)해도, 그 글꼴 때문에 문서 자체가 GPL v2 적용 대상이 되지는 않습니다. 즉 사용자가 이 도구로 만든 PDF는 글꼴 저작권 때문에 GPL이 되지 않습니다.
- **사이트의 글꼴 파일 재배포**: WorkOnDevice는 글꼴 파일 자체를 `lib/standard_fonts/`에 두고 웹사이트로 배포합니다. 문서 삽입 예외는 이 **재배포**를 면제하지 않으므로, GPL v2에 따라 저작권 고지·라이선스 전문(`lib/standard_fonts/LICENSE_LIBERATION`)과 대응 소스(위 3절 `lib/sources/fonts-liberation_1.07.4.orig.tar.gz`)를 함께 안내합니다. WorkOnDevice는 글꼴 파일을 수정하지 않았습니다.

## 5. 소스 제공 조치 결과 — 2026-12-29 완료

- **이전 상태(2026-12-29 오전 검토)**: 저장소에는 소스 아카이브가 없고 외부 링크만 있어, 링크 안내만으로 GPL v2 제3조 이행이 완료되었다고 단정하지 않았습니다. 배포자는 대응 소스를 확보·대조한 뒤 같은 배포 위치에서 지속 제공하는 방식을 우선 검토해야 하며, 외부 서버만 쓸 경우 제공 유지 약정 등 충족 여부를 확인해야 한다고 기록했습니다. 문서 삽입 예외는 글꼴 파일 자체의 배포 의무를 없애지 않습니다.
- **조치(2026-12-29 완료)**:
  1. Debian 소스 아카이브에서 `fonts-liberation_1.07.4.orig.tar.gz`를 새로 내려받아 크기 2,937,949 B · SHA-256 `ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406`을 기록값과 대조했습니다.
  2. 압축을 풀어 버전 1.07.4(`Makefile` `VER = 1.07.4`, `.sfd` 헤더 `Version: 1.07.4`), 라이선스 원문(`License.txt`·`COPYING`), 빌드 파일(`Makefile`·`scripts/*.pe`), 배포 글꼴 4종의 대응 `.sfd`를 확인했습니다(위 3절 "검증 기록").
  3. 아카이브를 `lib/sources/fonts-liberation_1.07.4.orig.tar.gz`에 두어 같은 사이트(`https://workondevice.com/lib/sources/fonts-liberation_1.07.4.orig.tar.gz`)에서 직접 내려받을 수 있게 했습니다.
  4. `third-party-licenses.html`(목록 행·PDF.js 절 안내·전문 하단 `.lic-meta`)·`CREDITS_AND_RIGHTS.md`·`RIGHTS_REVIEW_2026-12-29.md`·`about.html`의 안내를 "동일 사이트 `lib/sources/` 직접 제공"으로 갱신했습니다.
  5. 커밋·푸시 뒤 GitHub Pages 배포(`built`)를 확인하고 라이브 URL에서 실제로 내려받아 HTTP 200 · 2,937,949 B · SHA-256 `ad98b749…a5406` 일치를 확인했습니다.
- **남은 참고**: 이 아카이브는 업스트림 원본 그대로이며 WorkOnDevice가 수정한 소스는 없습니다. 나중에 글꼴 파일을 수정하면 수정본 소스도 같은 위치에서 함께 제공해야 합니다.

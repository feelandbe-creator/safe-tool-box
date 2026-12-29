# 권리 위험 추가 점검 — 2026-12-29

기준 커밋: `9a074d7b29f75b9406aba2952ad0b510dd86c301`

## 수행 범위

추적 파일 332개의 경로·Git blob ID 목록을 확보하고 그중 코드·HTML·문서 등 텍스트 67개를 읽었습니다. 목록은 RIGHTS_INVENTORY.csv에 기록합니다. Git blob ID는 버전 식별자이며 권리 증명이 아닙니다. 바이너리의 전체 내용·출처, 모든 외부 코드와의 유사성, 공식 상표 등록부, 특허 청구항은 이번 점검으로 검증되지 않았습니다.

## 변경 사항

- QR코드 생성 페이지 및 제3자 라이선스 페이지에 DENSO WAVE 등록상표 안내를 추가했습니다.
- 기존 16종 라이선스 전문을 보존했습니다.
- Liberation Sans 소스의 외부 링크만으로 GPL v2 의무가 완료되었다는 인상을 정정하고 소스 동시 제공의 완료 조건을 기록했습니다.
- 후속 정리(병합 뒤): `CREDITS_AND_RIGHTS.md`의 QR 고지 문장에 상표권자 안내 링크·마침표를 보완하고, QR 생성 페이지 고지는 '알아두면 좋은 점' 목록 첫 항목으로, 라이선스 페이지 고지는 '고지 정정 요청' 아래 note-text로 옮겼습니다(문구·의미 변경 없음).
- 후속 조치(2026-12-29, Liberation Sans 소스 제공 완료): Debian 소스 아카이브에서 `fonts-liberation_1.07.4.orig.tar.gz`(2,937,949 B · SHA-256 `ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406`)를 새로 내려받아 크기·해시·내부 파일(버전 1.07.4 `.sfd` 16개·`Makefile`·`scripts/*.pe`·`License.txt`·`COPYING`)을 검증하고 `lib/sources/fonts-liberation_1.07.4.orig.tar.gz`로 같은 사이트에서 직접 제공하도록 했습니다. `third-party-licenses.html`·`about.html`·`CREDITS_AND_RIGHTS.md`·`lib/licenses/LiberationSans-SOURCE.md`의 링크와 상태를 "동일 사이트 `lib/sources/` 직접 제공"으로 갱신했습니다(라이선스 전문 `<details>` 16개·표 구성·문구 의미 변경 없음).

## 남은 조치와 완료 기준

1. **브랜드 선행조사**: WorkOnDevice, WORK ON DEVICE, 워크온디바이스, 워크 온 디바이스 및 로고. 한국 KIPRIS에서 제9·41·42류를 출발점으로 실제 지정상품/서비스와 유사군·호칭·관념을 조사하고 출원/등록/소멸 상태 및 검색 날짜를 보관합니다. 해외 대상은 해당국 등록부를 추가합니다. 일반 웹 검색에서 결과가 없다는 이유로 사용 가능 판정하지 않습니다.
2. **창작 증빙**: 코드 작성/수정 이력, 원본 이미지·도안, 참고 URL, AI 사용 서비스와 생성일·당시 이용약관, 외주 계약의 권리 귀속을 보관합니다. 확인되지 않은 기원을 '직접 제작'으로 새로 기록하지 않습니다.
3. **문제 제기 대응**: 기존 문의 채널로 URL·대상 파일·권리 근거를 받아 원본을 보존하고 대상 기능/자산을 검토합니다. 실제 문제가 확인되면 허락 확보 또는 대체·제거합니다. 고지문만으로 무허가 복제는 해소되지 않습니다.
4. **Liberation Sans 소스 제공 — 완료(2026-12-29)**: Debian 소스 아카이브에서 `fonts-liberation_1.07.4.orig.tar.gz`를 새로 내려받아 크기 2,937,949 B · SHA-256 `ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406`을 대조하고, 내부의 `.sfd` 원본 소스 16개(배포 TTF 4종의 대응 `.sfd` 포함)·`Makefile`·`scripts/`·`License.txt`·`COPYING`·버전 1.07.4를 확인한 뒤 `lib/sources/fonts-liberation_1.07.4.orig.tar.gz`에 두어 같은 사이트에서 지속 제공합니다. 커밋·푸시 후 라이브 URL에서 HTTP 200·바이트 크기·SHA-256 일치를 확인했습니다. (FontForge가 없는 환경이라 `.sfd`→TTF 재빌드 비교는 하지 않았으며, 글꼴 파일을 수정하면 수정본 소스도 함께 제공해야 합니다.)

## 근거

- https://www.qrcode.com/ko/faq.html
- https://www.nikoli.co.jp/ja/copyright/
- https://github.com/bryc/code/blob/master/jshash/PRNGs.md#mulberry32
- GPL v2 제3조: 저장소 내 라이선스 전문 및 https://opensource.org/license/gpl-2.0

본 기록은 한정된 기술·문서 점검이며 법률상 비침해, 상표 등록 가능성, 독립 창작 또는 분쟁 부재 보증이 아닙니다. 이번 변경은 게임/변환 알고리즘이나 저장 데이터 형식을 변경하지 않습니다.

# 푸터 운영자 실명·개인 메일 노출 축소 — 후보안 (2026-12-31)

> **이 문서는 후보안 정리만 합니다. 사이트 푸터·문의처는 이번 작업(20261231b)에서 바꾸지 않았습니다.**
> 현재 20개 HTML 푸터 저작권 줄: `© 2026 WorkOnDevice · 운영자 박정준 · 문의 j2doc@naver.com` (`contact.html`·`about.html`·`privacy.html`에도 같은 이름·메일 표시)

## 1. 현황

| 위치 | 지금 보이는 것 | 법정/고지 성격 |
|---|---|---|
| 20개 HTML 푸터 저작권 줄 | `© 2026 WorkOnDevice · 운영자 박정준 · 문의 j2doc@naver.com` | 정보통신망법상 사업자 정보 표시는 아님(개인 운영·비사업자 표기). 다만 **문의처** 역할 |
| `privacy.html` | 개인정보 처리방침(시행일·책임자/문의 메일 `j2doc@naver.com` 포함) | 개인정보보호법상 처리방침 고지 — **유지 필요** |
| `contact.html` | 운영 `WorkOnDevice` · 주소 `세종시 고운서길7 골드프라자` · 이메일 `j2doc@naver.com` | 문의 창구 |
| `about.html` `#notice` | 제휴·보증 고지 | 유지 |

## 2. 후보안

### 1안 — 법정 고지는 `privacy.html`에 유지 + 푸터에서 실명·개인 메일만 제거
- 푸터 저작권 줄을 `© 2026 WorkOnDevice`로 축소(이름·메일 삭제).
- 푸터의 기존 `문의` 링크(`contact.html`)와 `개인정보처리방침` 링크는 그대로 두어 문의 창구·법정 고지로 이동.
- 바꾸는 범위: 20개 HTML 푸터 저작권 줄 1곳(각 페이지) · `test/verify.py`의 푸터 문구 검사 1건 · README·CREDITS 기록.
- 유지: `privacy.html`(문의 메일 포함), `contact.html`, `about.html` 그대로.
- 장점: 개인 메일이 모든 페이지 하단에 반복 노출되지 않음. 단점: `contact.html`·`privacy.html`에는 이름·메일이 남음(문의·법정 고지 목적).

### 2안 — `WorkOnDevice 운영팀` + Cloudflare Email Routing `contact@workondevice.com`
- 푸터 저작권 줄을 `© 2026 WorkOnDevice · 운영팀 · 문의 contact@workondevice.com`으로 변경.
- `contact@workondevice.com`을 Cloudflare Email Routing으로 기존 `j2doc@naver.com`에 전달(도메인 DNS에 MX·라우팅 규칙 추가 필요).
- 바꾸는 범위: 위 1안의 범위 + Cloudflare Email Routing 설정(도메인 DNS 변경) + `privacy.html`·`contact.html`·`about.html`의 문의 메일을 `contact@workondevice.com`으로 정리할지 결정 필요.
- 유의: 도메인·DNS 설정 변경은 이번 작업 범위 밖(도메인·AdSense·계정 작업 금지 지시)이며, Cloudflare 계정 접근이 필요함. 개인 메일(`j2doc@naver.com`)은 `privacy.html`에만 남기거나 함께 바꿀 수 있음.

### 3안 — 문의 페이지/폼 링크만 두기
- 푸터 저작권 줄을 `© 2026 WorkOnDevice`로 줄이고, 푸터의 `문의` 링크(`contact.html`)만 남김(메일 주소 직접 노출 없음).
- `contact.html`에 문의 양식(또는 메일 링크 버튼)을 두어 주소를 한 번 더 거치게 함. 다만 정적 사이트에서는 실제 전송을 위해 외부 폼 서비스(외부 요청 발생) 또는 `mailto:` 링크가 필요해 "외부 요청 0건" 원칙과 충돌할 수 있음 → **`mailto:` 링크 한 곳(contact.html)만 두는 절충**이 현실적.
- 바꾸는 범위: 1안과 같고, `contact.html` 문의 메일 표기를 유지.

## 3. 권고 (참고)

- 지금 바로 적용 가능한 최소 변경은 **1안**입니다(도메인·DNS·계정 변경 없음, 법정 고지는 `privacy.html`에 그대로).
- `contact@workondevice.com` 주소를 쓰려면 **2안**이 깔끔하지만 Cloudflare Email Routing 설정과 운영자 결정이 필요합니다.
- 어느 안이든 `privacy.html`의 개인정보 처리방침(문의처)은 유지해야 합니다. 실제 적용은 운영자 확인 뒤 별도 작업으로 진행합니다.

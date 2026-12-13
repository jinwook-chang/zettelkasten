# AGENTS.md — Zettelkasten 카드 작성 가이드

이 문서는 사용자가 `tranquilmorn.ing` (Zettelkasten) 아카이브에 새 인용 카드를 만들거나 기존 카드에 인용문을 추가해 달라고 요청할 때 에이전트가 따라야 하는 기준과 절차를 정의합니다.

---

## 1. 작업 전 확인

1. **중복 출처 확인**: 먼저 `dist/cards/`와 `dist/generated-cards.js`에서 같은 책·글·영상·계정이 이미 등록되어 있는지 확인합니다.
   - 같은 출처가 이미 있으면 새 파일을 만들지 않고 기존 `.md` 파일 끝에 `## 인용문` 섹션을 추가합니다(예: `dist/cards/douglas-purchasing-power-and-credit.md`, `dist/cards/nick-land-meltdown.md`).
   - 필요하면 기존 카드의 `meta` / `metaEn`도 추가된 장·쪽수를 포함하도록 갱신합니다.
2. **현재 최대 `order` 확인**: 새 카드를 만들 때는 기존 모든 카드의 `order` 중 최댓값보다 1 큰 정수를 부여합니다.
   - 색인은 `registeredOn` 내림차순으로 정렬하고, 같은 날짜의 카드는 `order`가 큰(나중에 추가된) 항목이 먼저 노출됩니다.

---

## 2. 콘텐츠·편집 원칙

- **검증된 원문만 수록**: 인용 블록(`> ...`)에는 실제 원문 또는 출판된 영어 번역에서 확인한 텍스트만 적습니다. 기억에 의존해 문장을 지어내거나 임의로 고쳐 쓰지 않습니다.
- **앞뒤 문맥 보존 (필수 — 한 문장 단독 발췌 금지)**:
  - 도서·에세이·강연 인용문은 **절대 하이라이트 한 문장만 떼어놓거나 `[…]`로 앞뒤를 임의로 잘라 수록하지 않습니다.**
  - 반드시 실제 원문에서 **강조 문장이 포함된 문단 전체와 그 앞뒤로 이어지는 원문 문단(최소 앞 1문단 + 핵심 문단 + 뒤 1문단, 또는 이에 준하는 연속 문맥)**을 함께 싣습니다(예: `dist/cards/douglas-purchasing-power-and-credit.md`, `dist/cards/ted-chiang-catching-crumbs-from-the-table.md`, `dist/cards/hirsch-social-limits-to-growth.md`).
  - 장(chapter)이나 절(section)의 첫 문장이면 장·절 제목과 뒤이어 오는 연속 문단을 함께 싣습니다(예: `dist/cards/bohm-bawerk-time-preference.md`, `dist/cards/menger-utility-and-value.md`).
  - 생략(`[…]`)은 긴 문단 내부의 부차적 삽입구를 불가피하게 줄일 때만 최소한으로 사용하며, 앞뒤 문맥을 생략하는 용도로 쓰지 않습니다.
  - 원문 전체 확인이 어려워 앞뒤 문맥을 확보하지 못한 상태에서는 한 문장짜리 발췌로 임시 작성하지 말고, PDF·Internet Archive·Google Books·공식 아카이브 등에서 검증 가능한 원문을 끝까지 찾아 확보하거나 사용자에게 원문 확인을 요청합니다. 임의의 아카이브 해설을 인용 블록이나 한국어 번역에 섞지 않습니다.
- **영어·한국어 2개 언어만 본문에 표시**:
  - `> ` 인용 블록에는 **영어 원문**(또는 영어 출판/아카이브 번역)을, `### 한국어 번역`에는 **영어 발췌와 정확히 같은 범위의 한국어 번역**을 씁니다.
  - 원전이 독일어·프랑스어·그리스어 등 제3언어라도 카드 본문에 원어 섹션을 따로 두지 말고, `url` 및 `[이 대목 원문]` 링크로 원어판(또는 권위 있는 영문판)에 연결합니다.
- **하이라이트(`**...**`) 규칙**:
  - 영어 발췌(`> ...`)와 한국어 번역(`### 한국어 번역`) 각각에 **핵심 구절 1곳씩** `**강조할 구절**`로 감쌉니다.
  - 메인 인덱스(`tranquilmorn.ing` 3열 그리드)에는 바로 이 `**...**` 구절이 미리보기 텍스트로 노출되며 3줄에서 말줄임(`-webkit-line-clamp: 3`)됩니다. 너무 길지 않으면서 문장의 핵심이 드러나는 구절을 선택합니다.
  - **줄바꿈 금지**: `worker/github-highlights.js`는 줄바꿈이 없는 단일 구절만 하이라이트로 인정하므로, `**...**`는 반드시 **한 문단 안의 연속된 문자열**만 감쌉니다.
  - 한 카드에 `## 인용문`이 여러 개면 인덱스 카드에는 앞에서 최대 2개 인용문의 하이라이트가 세로로 함께 표시됩니다.

---

## 3. 파일 경로 및 네이밍

- 카드 파일: `dist/cards/<slug>.md`
- 슬러그 제약: 영문 소문자·숫자·하이픈만 허용 (`^[a-z0-9-]{1,80}$`, `worker/index.js` 검증 규칙).
- 권장 패턴: `<저자성>-<작품또는핵심주제>.md` (예: `hirsch-social-limits-to-growth.md`, `ted-chiang-catching-crumbs-from-the-table.md`).

---

## 4. Front Matter 스키마

> **중요 (파서 제약)**: `scripts/build-cards.mjs`는 front matter의 각 줄을 첫 번째 `: ` 기준으로 나눈 뒤 값에 `JSON.parse()`를 호출합니다. 따라서 **모든 값은 한 줄짜리 유효한 JSON 리터럴**이어야 합니다(문자열은 큰따옴표 `"..."`, `order`는 정수, `resetHighlights`는 한 줄 JSON 객체). YAML 멀티라인이나 따옴표 없는 문자열을 쓰면 빌드가 실패합니다.

```yaml
---
registeredOn: "YYYY-MM-DD"
kind: "book"
author: "한국어 저자명"
source: "한국어(또는 원제) 출처명"
cover: "표지 대표 제목"
image: "img/<slug>-studio.svg"
coverEdition: "판본명 · 출판사/스캔 출처 설명"
coverEditionUrl: "https://..."
meta: "출판연도 · 장·절·쪽수 · 원문 발췌"
url: "https://..."
titleEn: "English Title"
authorEn: "English Author"
metaEn: "Year · Ch. X · p. Y · Original excerpt"
order: 24
---
```

### 필드별 세부 규칙 및 `tranquilmorn.ing` UI 매핑

| 필드 | 필수 | 설명 및 화면 표시 위치 |
| --- | --- | --- |
| `registeredOn` | 필수 | 한국시간(`Asia/Seoul`) 기준 `"YYYY-MM-DD"`. 카드·상세 모달 하단에 `등록일 YYYY-MM-DD` / `Added YYYY-MM-DD`로 표시되며 목록 정렬 기준이 됨. |
| `kind` | 필수 | `"book"`(Books & essays, 세이지 리본), `"social"`(Posts, 살몬 리본), `"screen"`(Film & anime, 스카이 리본), `"other"`(Other, 피치 리본) 중 하나. |
| `author` | 필수 | 한국어 저자명. 공동 저자는 ` · `로 구분(예: `"폴 A. 바란 · 폴 M. 스위지"`). 저자가 없는 작품은 `""`. |
| `authorEn` | 권장 | 영문 저자명. 인덱스 카드 하단(`Author · Title`)과 상세 모달 메타에 `authorEn ?? author`로 우선 표시됨. |
| `source` | 필수 | 한국어 작품명(또는 원제). 같은 출처 묶기(`groupKey`)와 검색에 사용. |
| `titleEn` | 권장 | 영문 작품명. 인덱스 카드 하단과 상세 모달 `h2` 제목에 `titleEn || source`로 우선 표시됨. |
| `titleKo` | 선택 | `source`를 영문으로 적었을 때 한국어 검색을 지원하기 위한 한국어 제목. |
| `cover` | 권장 | 작품의 대표 원제/표지명(검색 대상). |
| `image` | 선택 | `dist/` 기준 상대 경로(`"img/..."`). 없으면 인덱스/상세에서 제목 텍스트 박스(`.art.generic`)로 렌더링됨. |
| `coverEdition` | 도서 권장 | 실제 표지 판본 설명. 상세 모달 표지 바로 아래 캡션/링크로 표시됨. |
| `coverEditionUrl` | 도서 권장 | `coverEdition`에 연결할 검증된 판본·스캔 페이지 `https://` URL. |
| `meta` / `metaEn` | 권장 | 연도·장·절·쪽수·번역 정보. 상세 모달에는 `metaEn ?? meta`가 `authorEn`과 ` · `로 이어져 링크 텍스트로 표시됨. |
| `url` | 권장 | 원문 출처 대표 `https://` URL. 가능하면 PDF `#page=N`이나 텍스트 프래그먼트 `#:~:text=...`로 정확한 위치를 가리킴. |
| `embed` | 선택 | X(Twitter) 게시물(`https://x.com/<handle>/status/<id>`) 또는 YouTube 영상(`https://www.youtube.com/watch?v=<id>`) 공식 임베드 URL. 설정 시 상세 모달 하단에 공식 임베드 플레이어가 표시됨. |
| `order` | 필수 | 정수. 새 카드는 기존 최댓값 `+ 1`. |
| `resetHighlights` | 선택 | `{"english-0":"...","korean-0":"..."}`. 편집 UI에서 `Reset to default`를 눌렀을 때 복원할 기본 하이라이트. |

---

## 5. Markdown 본문 구조

표준 카드 템플릿:

```markdown
# English Title (또는 대표 제목)

## 인용문

> 앞 문단 원문...
>
> 앞 문장... **색인과 상세 화면에서 강조할 핵심 구절** 뒤 문장...
>
> 뒤 문단 원문...

[이 대목 원문](https://...)

### 한국어 번역

앞 문단 한국어 번역...

앞 문장... **영어 강조 구절에 대응하는 한국어 핵심 구절** 뒤 문장...

뒤 문단 한국어 번역...
```

### 파서 관련 주의사항 (`scripts/build-cards.mjs`, `worker/github-highlights.js`)
- **연속된 blockquote 유지**: 인용문이 여러 문단일 때는 문단 사이 빈 줄에도 반드시 `>`를 적어 하나의 blockquote 블록으로 유지합니다(`> ` 뒤에 빈 줄만 두면 첫 문단만 파싱됨).
- **원문 링크 형식**: 반드시 `[이 대목 원문](https://...)` 형태로 단독 줄에 씁니다(`http://`는 파싱되지 않음).
- **하위 섹션 순서**: `## 인용문` 안에서 `> ...` → `[이 대목 원문](https://...)` → (선택) `### 번역 · 주석` → `### 한국어 번역` 순서를 지킵니다. `### 한국어 번역`은 섹션의 마지막에 두어야 끝까지 번역으로 수집됩니다.
- **인용 게시물(`kind: "social"`)**: X 인용 게시물 등 선행 게시물이 있는 경우 `## 인용문` 바로 아래에 `### 인용된 게시물` 블록을 둘 수 있습니다(`dist/cards/sama-hyperstitioning.md` 참고).
- **전문 번역이 있는 예외 카드**: 짧은 원문 전체를 통째로 싣는 경우 `### 한국어 번역` 대신 최상위 섹션 `## 한국어 번역 전문 (아카이브 번역)`을 사용할 수 있습니다(`dist/cards/nietzsche-madman.md` 참고). 이 경우 하이라이트 파트 ID는 `korean-0` 대신 `full-0`이 됩니다.

---

## 6. 표지·카드 이미지 제작 규칙 (`dist/img/`)

`tranquilmorn.ing`의 카드 상단(`.art`)은 **`aspect-ratio: 1.75` (`980 × 560`)** 비율과 통일된 스튜디오 매트 스타일을 사용합니다.

### 기술 제약
- **허용 확장자**: `scripts/build-worker.mjs`는 `.webp`와 `.svg`만 허용합니다. `.png`나 `.jpg`를 `dist/img/`에 직접 두면 빌드가 실패합니다.
- **권장 크기**: `980 × 560` (SVG는 `viewBox="0 0 980 560"`, WebP는 `980×560`).

### 유형별 비주얼 기준
1. **도서(`kind: "book"`) — 반드시 검증된 실제 출판사/판본 표지 스캔만 사용**
   - AI로 창작한 가짜 책 표지나 임의의 일러스트 표지는 사용하지 않습니다.
   - 출판사 공식 페이지, Internet Archive(`archive.org`), Google Books, Mises Institute, Penguin/Vintage 등 검증 가능한 출처에서 실제 표지 스캔을 확보하고, front matter의 `coverEdition`과 `coverEditionUrl`에 그 출처를 명시합니다.
   - **SVG 스튜디오 프레임 템플릿 활용**: [dist/img/baran-sweezy-monopoly-capital-studio.svg](dist/img/baran-sweezy-monopoly-capital-studio.svg) 또는 [dist/img/hirsch-social-limits-to-growth-studio.svg](dist/img/hirsch-social-limits-to-growth-studio.svg) 구조를 그대로 재사용합니다.
     - 캔버스 배경 `#e3e0d4`, 중앙 세로 패널 `rect x="319" y="58" width="342" height="444"` (`#e1e2dc`) + 그림자 필터.
     - 아이소메트릭 책 입체 틀의 책등·하단 색상을 실제 표지 대표 색상에 맞게 조정하고, 확보한 표지 JPEG를 base64 data URI(`xlink:href="data:image/jpeg;base64,..."`)로 삽입합니다.
     - 파일 크기가 과도해지지 않도록 삽입할 표지 이미지는 적정 해상도(예: 폭 ~220–440px JPEG)로 최적화합니다.
   - 기존 `.webp` 스튜디오 이미지와 동일한 3D 룩을 `980×560` `.webp`로 제작해도 됩니다.
   - 검증된 표지 스캔을 구할 수 없는 경우(예: 강연 녹취, 온라인 단독 글 등)에는 임의 표지를 만들지 말고 `image` 필드를 생략해 텍스트 폴백(`.art.generic`)을 사용합니다(`dist/cards/zizek-whither-left.md` 참고).
2. **소셜 게시물(`kind: "social"`)**
   - `dist/img/sama.webp`처럼 `980×560` `#e3e0d4` 배경 중앙에 깔끔한 종이 인덱스 카드 형태의 타이포그래피 패널을 배치하거나 `image`를 생략합니다.
3. **영화·애니메이션·강연(`kind: "screen"`)**
   - 공식 포스터/키비주얼을 `980×560` `#e3e0d4` 배경 중앙 세로 패널에 배치한 `.webp`(`dist/img/lain.webp` 참고)를 사용하거나, 강연 녹취처럼 시각 자료가 없으면 `image`를 생략합니다.

---

## 7. 빌드 및 검증 체크리스트

카드를 추가하거나 수정한 뒤에는 반드시 아래 순서로 검증합니다.

1. **빌드 실행**:
   ```sh
   npm run build
   ```
   - `dist/generated-cards.js`가 오류 없이 갱신되는지 확인합니다.
   - `dist/server/index.js` 생성 시 미지원 이미지 확장자나 파싱 오류가 없는지 확인합니다.
2. **테스트 및 린트 실행**:
   ```sh
   npm test
   npm run lint
   ```
3. **결과물 점검**:
   - 새로 추가한 카드가 `dist/generated-cards.js`에 정상 반영되었고 `quotes[i].text`(강조 구절), `quotes[i].excerpt`(전체 문맥), `quotes[i].translation`, `quotes[i].reference`가 의도대로 파싱되었는지 확인합니다.
   - 도서·에세이·강연 카드의 `excerpt`가 한 문장짜리 발췌나 앞뒤가 `[…]`로 잘린 단편이 아니라, 강조 문장이 속한 문단과 앞뒤 연속 문맥을 충분히 포함하고 있으며 `translation`이 정확히 같은 범위를 번역하고 있는지 확인합니다.
   - 영어/한국어 `**...**` 하이라이트가 각각 1개씩 정확히 대응하며 줄바꿈을 넘기지 않는지 확인합니다.
   - `url`, `[이 대목 원문]`, `coverEditionUrl`이 모두 유효한 `https://` 링크인지 확인합니다.
   - 커밋 대상에 `dist/cards/*.md`, `dist/img/*`(추가 시), 그리고 **`dist/generated-cards.js`**가 함께 포함되는지 확인합니다(`dist/server/`는 `.gitignore` 대상).

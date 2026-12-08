# Zettelkasten

문장과 출처를 모으는 개인 아카이브. 편집 원본은 [dist/cards](dist/cards)의 Markdown 파일입니다. 같은 출처에서 가져온 인용문은 해당 파일에 `## 인용문` 단락을 더해 기록합니다. Markdown 인용 블록에는 출처에서 확인한 원문 또는 출판된 번역의 발췌만 적습니다. 아카이브 해설을 인용문이나 한국어 번역에 섞지 않습니다. 하이라이트 문장만 떼지 말고, 앞뒤의 이어지는 원문 문단을 함께 싣고 같은 범위를 번역합니다. 장 첫 문장인 경우에는 그 장 제목과 뒤의 이어지는 문단으로 맥락을 보존합니다. 원문 발췌에서 색인과 상세 화면에서 강조할 구절만 `**강조할 구절**`로 표시합니다. 발췌 중 생략한 곳은 `[…]`로 표시합니다. `order`는 색인의 표시 순서를 결정합니다.

```sh
npm ci
npm run build
npm run lint
```

빌드가 갱신한 `dist/generated-cards.js`도 함께 커밋합니다. Sites의 배포 폴더는 `dist/`입니다. 브라우저에서 추가한 문장은 해당 브라우저에 저장됩니다.

English is the default reading language. Display only English and Korean text; other-language editions belong in source links, not in extra reading sections. Korean translations are kept alongside the source excerpts in the card Markdown. The archive displays English or Korean passages. When a source is in another language, its original-language edition remains accessible through the source link.

Public highlight changes are read from the Markdown on GitHub main. The Worker refreshes the live markers from GitHub after a short cache period and uses the deployed markers when the live source is unavailable. Changes to the passage text still require a normal site build and deployment.

To edit highlights from the public site, the owner can sign in via /signin-with-chatgpt?return_to=%2F. Set the Sites runtime secrets HIGHLIGHT_EDITOR_EMAIL to the site owner’s ChatGPT email and GITHUB_HIGHLIGHTS_TOKEN to a GitHub credential with Contents read/write access to jinwook-chang/zettelkasten only. Anonymous visitors can read the highlights. A successful edit updates the selected Markdown passage on GitHub. Personal highlights are no longer read or written.

카드 등록일은 한국시간 기준의 `registeredOn`(YYYY-MM-DD)으로 표시합니다. 브라우저에서 새로 만들면 그날을 기록합니다.

## GitHub 기준 빌드 및 배포

GitHub `main`의 앱 코드와 `dist/cards/*.md`가 편집 원본입니다. `npm run build`가 카드 색인과 Worker를 다시 생성하므로, 사이트 UI에서 하이라이트만 저장하는 커밋도 이후 배포에 포함됩니다. `dist/server/`는 빌드 결과라 커밋하지 않습니다.

GitHub Actions는 푸시와 PR에서 빌드·테스트·Worker 패키징을 검사합니다. 이 워크플로 자체는 배포하지 않습니다. 운영 전환 전에는 기존 ChatGPT Sites 배포와 도메인을 유지합니다.

### 별도 Cloudflare Worker 검증

1. Cloudflare Workers Builds에 이 저장소를 연결하고 빌드 명령을 `npm ci && npm run build && npm test`, 배포 명령을 `npx wrangler deploy`로 설정합니다. 테스트 브랜치를 먼저 연결하고 배포 명령은 `npx wrangler deploy --env staging`으로 설정한 다음 임시 주소에서 읽기·이미지를 확인합니다. `wrangler.jsonc`의 이름은 Cloudflare Worker 이름과 동일해야 합니다.
2. 편집에는 Cloudflare Access로 보호한 별도 호스트를 사용합니다. 소유자만 허용하고 Worker에 `ACCESS_ISSUER`(팀 URL), `ACCESS_AUDIENCE`(애플리케이션 AUD), `HIGHLIGHT_EDITOR_EMAIL`(비공개 환경 값)을 설정합니다. 앱은 Access JWT 서명·발급자·대상과 소유자 이메일을 확인합니다. 공개 읽기 호스트에서는 편집이 활성화되지 않아야 합니다.
3. 저장·삭제는 스테이징이 사용하는 GitHub `highlight-staging` 브랜치를 따로 만들어 검증합니다. `HIGHLIGHTS_GITHUB_BRANCH`를 지정하지 않은 운영 환경만 `main`에 씁니다. **읽기 전용 스테이징에는 GitHub 쓰기 토큰을 넣지 않습니다.** 운영용 쓰기 토큰은 소유자 인증 검증이 끝난 뒤 비공개 Worker Secret으로만 설정합니다. 현재 버전에서는 하이라이트 원본을 GitHub에서 읽고 쓰므로 이전 R2 데이터는 필수 이관 대상이 아닙니다.
4. 테스트 배포의 영어·한국어 카드와 표지, 소유자 로그인, 편집·삭제, 비로그인 편집 차단을 확인한 후에만 빌드 브랜치를 `main`으로 전환하고 운영 도메인을 연결합니다. 이전 ChatGPT Sites 배포는 롤백 경로로 남깁니다.
